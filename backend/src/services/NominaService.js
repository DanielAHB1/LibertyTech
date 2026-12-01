
const { getPool, sql } = require('../config/db');

// Tasas de deducción del trabajador.
const TASAS = Object.freeze({
  ISSS_TRABAJADOR: 0.03,
  AFP_TRABAJADOR: 0.0725,
  ISSS_TECHO_QUINCENAL: 500
});

// Tabla de retención quincenal actual.
const TABLA_ISR_QUINCENAL = Object.freeze([
  { hasta: 275.00, tasa: 0, exceso: 0, cuotaFija: 0 },
  { hasta: 447.62, tasa: 0.10, exceso: 275.00, cuotaFija: 8.83 },
  { hasta: 1019.05, tasa: 0.20, exceso: 447.62, cuotaFija: 30.00 },
  { hasta: Infinity, tasa: 0.30, exceso: 1019.05, cuotaFija: 144.28 }
]);

// Crea errores de validación HTTP 400.
function crearErrorValidacion(mensaje) {
  const error = new Error(mensaje);
  error.statusCode = 400;
  return error;
}

// Redondea los resultados a dos decimales.
function dinero(valor) {
  return Math.round((Number(valor) + Number.EPSILON) * 100) / 100;
}

// Verifica que el salario sea un número mayor que cero.
function validarNumeroPositivo(valor, nombre) {
  const numero = Number(valor);

  if (!Number.isFinite(numero) || numero <= 0) {
    throw crearErrorValidacion(
      `${nombre} debe ser un número mayor a cero.`
    );
  }

  return numero;
}

// Calcula el ISSS con el límite salarial quincenal.
function calcularISSS(salarioBruto) {
  return dinero(
    Math.min(Number(salarioBruto), TASAS.ISSS_TECHO_QUINCENAL) *
    TASAS.ISSS_TRABAJADOR
  );
}

// Calcula la cotización del AFP.
function calcularAFP(salarioBruto) {
  return dinero(Number(salarioBruto) * TASAS.AFP_TRABAJADOR);
}

// Calcula la retención de renta según el tramo correspondiente.
function calcularISRQuincenal(rentaGravada) {
  const base = dinero(Math.max(0, Number(rentaGravada) || 0));
  const tramo = TABLA_ISR_QUINCENAL.find(x => base <= x.hasta);

  if (!tramo || tramo.tasa === 0) {
    return 0;
  }

  return dinero(
    (base - tramo.exceso) * tramo.tasa + tramo.cuotaFija
  );
}

// Genera la boleta de pago de un empleado.
function calcularBoleta(empleado) {
  const salarioMensual = validarNumeroPositivo(
    empleado.salario_mensual,
    'salario_mensual'
  );

  const salarioBruto = dinero(salarioMensual / 2);
  const isss = calcularISSS(salarioBruto);
  const afp = calcularAFP(salarioBruto);

  const rentaGravada = dinero(
    Math.max(0, salarioBruto - isss - afp)
  );

  const isr = calcularISRQuincenal(rentaGravada);
  const totalDeducciones = dinero(isss + afp + isr);

  return {
    id_empleado: empleado.id_empleado,
    nombre: `${empleado.nombre || ''} ${empleado.apellido || ''}`.trim(),
    cargo: empleado.cargo,
    dui: empleado.dui,
    salario_mensual: dinero(salarioMensual),
    salario_bruto: salarioBruto,
    renta_gravada: rentaGravada,
    deducciones: {
      isss,
      afp,
      isr,
      total: totalDeducciones
    },
    salario_neto: dinero(salarioBruto - totalDeducciones)
  };
}

// Comprueba que la fecha exista y tenga el formato correcto.
function validarFecha(fecha, campo) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(fecha || ''))) {
    throw crearErrorValidacion(
      `${campo} debe tener formato YYYY-MM-DD.`
    );
  }

  const [y, m, d] = fecha.split('-').map(Number);
  const f = new Date(Date.UTC(y, m - 1, d));

  if (
    f.getUTCFullYear() !== y ||
    f.getUTCMonth() !== m - 1 ||
    f.getUTCDate() !== d
  ) {
    throw crearErrorValidacion(
      `${campo} no es una fecha válida.`
    );
  }
}

// Solo permite períodos del 1 al 15 o del 16 al último día del mes.
function validarPeriodo(datos) {
  const idSucursal = Number(datos.id_sucursal);

  if (!Number.isInteger(idSucursal) || idSucursal <= 0) {
    throw crearErrorValidacion(
      'id_sucursal debe ser un entero positivo.'
    );
  }

  validarFecha(datos.periodo_inicio, 'periodo_inicio');
  validarFecha(datos.periodo_fin, 'periodo_fin');
  validarFecha(datos.fecha_pago, 'fecha_pago');

  const inicio = new Date(`${datos.periodo_inicio}T00:00:00Z`);
  const fin = new Date(`${datos.periodo_fin}T00:00:00Z`);

  const anio = inicio.getUTCFullYear();
  const mes = inicio.getUTCMonth();
  const diaInicio = inicio.getUTCDate();
  const diaFin = fin.getUTCDate();

  const ultimoDia = new Date(
    Date.UTC(anio, mes + 1, 0)
  ).getUTCDate();

  const primeraQuincena =
    diaInicio === 1 &&
    diaFin === 15 &&
    fin.getUTCFullYear() === anio &&
    fin.getUTCMonth() === mes;

  const segundaQuincena =
    diaInicio === 16 &&
    diaFin === ultimoDia &&
    fin.getUTCFullYear() === anio &&
    fin.getUTCMonth() === mes;

  if (!primeraQuincena && !segundaQuincena) {
    throw crearErrorValidacion(
      'El período debe ser del día 1 al 15 o del 16 al último día del mismo mes.'
    );
  }

  if (datos.periodo_inicio > datos.periodo_fin) {
    throw crearErrorValidacion(
      'La fecha inicial no puede ser posterior a la fecha final.'
    );
  }

  if (datos.fecha_pago < datos.periodo_fin) {
    throw crearErrorValidacion(
      'La fecha de pago no puede ser anterior al fin del período.'
    );
  }

  return idSucursal;
}

// Genera la planilla y evita períodos superpuestos en la misma sucursal.
async function generarPlanilla(datos) {
  const idSucursal = validarPeriodo(datos);
  const pool = await getPool();

  const transaction = new sql.Transaction(pool);

  await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);

  try {
    const existente = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, idSucursal)
      .input('periodo_inicio', sql.Date, datos.periodo_inicio)
      .input('periodo_fin', sql.Date, datos.periodo_fin)
      .query(`
        SELECT TOP 1 id_planilla
        FROM Planilla WITH (UPDLOCK, HOLDLOCK)
        WHERE id_sucursal = @id_sucursal
          AND periodo_inicio <= @periodo_fin
          AND periodo_fin >= @periodo_inicio
      `);

    if (existente.recordset.length) {
      const error = new Error(
        'Ya existe una planilla que se cruza con ese período para esta sucursal.'
      );

      error.statusCode = 409;
      throw error;
    }

    // Solo se incluyen empleados activos de la sucursal.
    const empleadosResult = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, idSucursal)
      .query(`
        SELECT
          id_empleado,
          nombre,
          apellido,
          cargo,
          dui,
          salario_mensual
        FROM Empleado
        WHERE id_sucursal = @id_sucursal
          AND activo = 1
        ORDER BY id_empleado
      `);

    const empleados = empleadosResult.recordset;

    if (!empleados.length) {
      const error = new Error(
        'No existen empleados activos para esta sucursal.'
      );

      error.statusCode = 400;
      throw error;
    }

    // Calcula las boletas y el total neto de la planilla.
    const boletas = empleados.map(calcularBoleta);

    const totalNeto = dinero(
      boletas.reduce((suma, boleta) => suma + boleta.salario_neto, 0)
    );

    const totalBruto = dinero(
      boletas.reduce((suma, boleta) => suma + boleta.salario_bruto, 0)
    );

    const insert = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, idSucursal)
      .input('periodo_inicio', sql.Date, datos.periodo_inicio)
      .input('periodo_fin', sql.Date, datos.periodo_fin)
      .input('fecha_pago', sql.Date, datos.fecha_pago)
      .input('total', sql.Decimal(10, 2), totalNeto)
      .input('boletas_json', sql.NVarChar(sql.MAX), JSON.stringify(boletas))
      .query(`
        INSERT INTO Planilla (
          id_sucursal,
          periodo_inicio,
          periodo_fin,
          fecha_pago,
          total,
          boletas_json
        )
        OUTPUT INSERTED.id_planilla
        VALUES (
          @id_sucursal,
          @periodo_inicio,
          @periodo_fin,
          @fecha_pago,
          @total,
          @boletas_json
        )
      `);

    const idPlanilla = insert.recordset[0].id_planilla;

    // Conserva el detalle individual para consultas y futuros recálculos de ISR.
    for (const boleta of boletas) {
      await new sql.Request(transaction)
        .input('id_planilla', sql.Int, idPlanilla)
        .input('id_empleado', sql.Int, boleta.id_empleado)
        .input('salario_bruto', sql.Decimal(10, 2), boleta.salario_bruto)
        .input('renta_gravada', sql.Decimal(10, 2), boleta.renta_gravada)
        .input('isss', sql.Decimal(10, 2), boleta.deducciones.isss)
        .input('afp', sql.Decimal(10, 2), boleta.deducciones.afp)
        .input('isr', sql.Decimal(10, 2), boleta.deducciones.isr)
        .input('total_deducciones', sql.Decimal(10, 2), boleta.deducciones.total)
        .input('salario_neto', sql.Decimal(10, 2), boleta.salario_neto)
        .query(`INSERT INTO Detalle_Planilla (
          id_planilla, id_empleado, salario_bruto, renta_gravada,
          isss, afp, isr, total_deducciones, salario_neto
        ) VALUES (
          @id_planilla, @id_empleado, @salario_bruto, @renta_gravada,
          @isss, @afp, @isr, @total_deducciones, @salario_neto
        )`);
    }

    await transaction.commit();

    return {
      id_planilla: idPlanilla,
      id_sucursal: idSucursal,
      periodo_inicio: datos.periodo_inicio,
      periodo_fin: datos.periodo_fin,
      fecha_pago: datos.fecha_pago,
      significado_total: 'Total neto a pagar a los empleados',
      total_neto_a_pagar: totalNeto,
      total_salarios_brutos: totalBruto,
      cantidad_empleados: boletas.length,
      boletas
    };

  } catch (error) {
    try {
      await transaction.rollback();
    } catch (_) {}

    if (error.statusCode) {
      throw error;
    }

    if (error.number === 2601 || error.number === 2627) {
      const nuevoError = new Error(
        'Ya existe una planilla para ese período.'
      );

      nuevoError.statusCode = 409;
      throw nuevoError;
    }

    throw error;
  }
}

// Obtiene las planillas, opcionalmente filtradas por sucursal.
async function obtenerPlanillas(idSucursal) {
  const pool = await getPool();
  const request = pool.request();

  let query = `
    SELECT
      id_planilla,
      id_sucursal,
      periodo_inicio,
      periodo_fin,
      fecha_pago,
      total,
      boletas_json
    FROM Planilla
  `;

  if (idSucursal !== undefined) {
    const id = Number(idSucursal);

    if (!Number.isInteger(id) || id <= 0) {
      throw crearErrorValidacion(
        'id_sucursal debe ser un entero positivo.'
      );
    }

    request.input('id_sucursal', sql.Int, id);
    query += ' WHERE id_sucursal = @id_sucursal';
  }

  query += ' ORDER BY fecha_pago DESC, id_planilla DESC';

  const result = await request.query(query);

  return result.recordset.map(row => ({
    ...row,
    boletas: row.boletas_json
      ? JSON.parse(row.boletas_json)
      : []
  }));
}

// Busca una boleta dentro de una planilla ya generada.
async function obtenerBoletaIndividual(idPlanilla, idEmpleado) {
  const planillaId = Number(idPlanilla);
  const empleadoId = Number(idEmpleado);

  if (
    !Number.isInteger(planillaId) ||
    planillaId <= 0 ||
    !Number.isInteger(empleadoId) ||
    empleadoId <= 0
  ) {
    const error = crearErrorValidacion(
      'Los identificadores de planilla y empleado deben ser enteros positivos.'
    );

    throw error;
  }

  const pool = await getPool();

  const result = await pool.request()
    .input('id_planilla', sql.Int, planillaId)
    .query(`
      SELECT
        id_planilla,
        id_sucursal,
        periodo_inicio,
        periodo_fin,
        fecha_pago,
        total,
        boletas_json
      FROM Planilla
      WHERE id_planilla = @id_planilla
    `);

  if (!result.recordset.length) {
    const error = new Error(
      'La planilla solicitada no existe.'
    );

    error.statusCode = 404;
    throw error;
  }

  const row = result.recordset[0];

  const boletas = row.boletas_json
    ? JSON.parse(row.boletas_json)
    : [];

  const boleta = boletas.find(
    b => Number(b.id_empleado) === empleadoId
  );

  if (!boleta) {
    const error = new Error(
      'El empleado no tiene una boleta dentro de esta planilla.'
    );

    error.statusCode = 404;
    throw error;
  }

  return {
    id_planilla: row.id_planilla,
    id_sucursal: row.id_sucursal,
    periodo_inicio: row.periodo_inicio,
    periodo_fin: row.periodo_fin,
    fecha_pago: row.fecha_pago,
    boleta
  };
}

module.exports = {
  TASAS,
  TABLA_ISR_QUINCENAL,
  calcularISSS,
  calcularAFP,
  calcularISRQuincenal,
  calcularBoleta,
  validarPeriodo,
  generarPlanilla,
  obtenerPlanillas,
  obtenerBoletaIndividual
};

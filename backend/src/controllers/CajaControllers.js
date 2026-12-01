const { getPool, sql } = require('../config/db');
// Parte de este codigo esta hecho con ayuda de IA

// Helpers de validación 
const esEnteroPositivo = (valor) => {
  if (valor === undefined || valor === null || typeof valor === 'boolean') return false;
  if (typeof valor === 'string' && valor.trim() === '') return false;
  const num = Number(valor);
  return Number.isInteger(num) && num > 0;
};

const esMontoValido = (valor) => {
  if (valor === undefined || valor === null || typeof valor === 'boolean') return false;
  if (typeof valor === 'string' && valor.trim() === '') return false;
  const num = Number(valor);
  return Number.isFinite(num) && num >= 0;
};

// Extraer el JWT (req.usuario) 
const obtenerEmpleadoAutenticado = async (req, executor) => {
  if (!req.usuario) {
    return { error: { status: 401, mensaje: 'Debes iniciar sesión para continuar' } };
  }

  const idEmpleadoToken = req.usuario.id_empleado ?? req.usuario.id;
  if (!esEnteroPositivo(idEmpleadoToken)) {
    return { error: { status: 401, mensaje: 'Token inválido: identidad de empleado no encontrada' } };
  }

  const empRes = await new sql.Request(executor)
    .input('id_empleado', sql.Int, Number(idEmpleadoToken))
    .query(`
      SELECT id_empleado, id_sucursal, nombre, apellido, cargo
      FROM Empleado
      WHERE id_empleado = @id_empleado
    `);

  if (empRes.recordset.length === 0) {
    return { error: { status: 401, mensaje: 'El empleado autenticado no existe en el sistema' } };
  }

  const empBD = empRes.recordset[0];
  const rolEfectivo = req.usuario.rol || empBD.cargo;

  if (
    req.usuario.id_sucursal !== undefined &&
    Number(req.usuario.id_sucursal) !== empBD.id_sucursal
  ) {
    return {
      error: {
        status: 403,
        mensaje: 'La sucursal del token no coincide con la sucursal asignada al empleado',
      },
    };
  }

  return {
    empleado: {
      ...empBD,
      rol: rolEfectivo,
    },
  };
};

// 1. Obtener el historial de turnos de caja filtrado por la sucursal del token
const listarCajas = async (req, res) => {
  try {
    const pool = await getPool();
    const { empleado, error: authError } = await obtenerEmpleadoAutenticado(req, pool);
    if (authError) {
      return res.status(authError.status).json({ ok: false, mensaje: authError.mensaje });
    }

    const request = pool.request();
    request.input('id_sucursal', sql.Int, empleado.id_sucursal);

    let filtroEmpleado = '';
    if (empleado.rol !== 'GERENTE') {
      request.input('id_empleado', sql.Int, empleado.id_empleado);
      filtroEmpleado = 'AND c.id_empleado = @id_empleado';
    }

    const result = await request.query(`
      SELECT 
        c.*,
        s.nombre AS sucursal,
        CONCAT(e.nombre, ' ', e.apellido) AS cajero
      FROM Caja c
      INNER JOIN Sucursal s ON c.id_sucursal = s.id_sucursal
      INNER JOIN Empleado e ON c.id_empleado = e.id_empleado
      WHERE c.id_sucursal = @id_sucursal
      ${filtroEmpleado}
      ORDER BY c.id_caja DESC
    `);

    res.json({ ok: true, cajas: result.recordset });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al listar cajas', error: error.message });
  }
};

// 2. Consultar si existe una caja ABIERTA en la sucursal del usuario autenticado
const obtenerCajaActiva = async (req, res) => {
  try {
    const { id_sucursal } = req.params;

    if (!esEnteroPositivo(id_sucursal)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'El parámetro id_sucursal debe ser un número entero positivo',
      });
    }

    const pool = await getPool();
    const { empleado, error: authError } = await obtenerEmpleadoAutenticado(req, pool);
    if (authError) {
      return res.status(authError.status).json({ ok: false, mensaje: authError.mensaje });
    }

    if (Number(id_sucursal) !== empleado.id_sucursal) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar la caja de otra sucursal',
      });
    }

    const result = await pool
      .request()
      .input('id_sucursal', sql.Int, Number(id_sucursal))
      .query(`
        SELECT TOP 1 
          c.*,
          CONCAT(e.nombre, ' ', e.apellido) AS cajero
        FROM Caja c
        INNER JOIN Empleado e ON c.id_empleado = e.id_empleado
        WHERE c.id_sucursal = @id_sucursal AND c.estado = 'ABIERTA'
        ORDER BY c.id_caja DESC
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({
        ok: false,
        mensaje: 'No hay ninguna caja abierta en esta sucursal',
      });
    }

    res.json({ ok: true, caja: result.recordset[0] });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error consultando la caja', error: error.message });
  }
};

// 3. Apertura de caja validada con req.usuario y protegida contra concurrencia
const abrirCaja = async (req, res) => {
  const { id_sucursal, id_empleado, monto_inicial } = req.body;

  if (!esEnteroPositivo(id_sucursal)) {
    return res.status(400).json({
      ok: false,
      mensaje: 'id_sucursal es obligatorio y debe ser un entero positivo',
    });
  }

  if (id_empleado !== undefined && !esEnteroPositivo(id_empleado)) {
    return res.status(400).json({
      ok: false,
      mensaje: 'id_empleado debe ser un entero positivo válido',
    });
  }

  if (!esMontoValido(monto_inicial)) {
    return res.status(400).json({
      ok: false,
      mensaje: 'monto_inicial es obligatorio y debe ser un número válido mayor o igual a 0',
    });
  }

  let transaction;

  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    // Validar identidad del empleado contra req.usuario (JWT)
    const { empleado, error: authError } = await obtenerEmpleadoAutenticado(req, transaction);
    if (authError) {
      await transaction.rollback();
      return res.status(authError.status).json({ ok: false, mensaje: authError.mensaje });
    }

    if (id_empleado !== undefined && Number(id_empleado) !== empleado.id_empleado) {
      await transaction.rollback();
      return res.status(403).json({
        ok: false,
        mensaje: 'No puedes abrir una caja a nombre de otro empleado',
      });
    }

    if (Number(id_sucursal) !== empleado.id_sucursal) {
      await transaction.rollback();
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para abrir caja en otra sucursal',
      });
    }

    // Bloquear la sucursal serializa solicitudes simultáneas de apertura
    const sucRes = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, Number(id_sucursal))
      .query(`
        SELECT id_sucursal, nombre
        FROM Sucursal WITH (UPDLOCK, HOLDLOCK)
        WHERE id_sucursal = @id_sucursal
      `);

    if (sucRes.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({
        ok: false,
        mensaje: 'La sucursal especificada no existe',
      });
    }

    // Verificar con bloqueo que no exista ya una caja ABIERTA en esa sucursal
    const cajaAbierta = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, Number(id_sucursal))
      .query(`
        SELECT id_caja
        FROM Caja WITH (UPDLOCK, HOLDLOCK)
        WHERE id_sucursal = @id_sucursal AND estado = 'ABIERTA'
      `);

    if (cajaAbierta.recordset.length > 0) {
      await transaction.rollback();
      return res.status(400).json({
        ok: false,
        mensaje: `Ya existe una caja abierta (ID: ${cajaAbierta.recordset[0].id_caja}) en esta sucursal. Ciérrala antes de abrir una nueva.`,
      });
    }

    const montoInicialRedondeado = Number(Number(monto_inicial).toFixed(2));

    const result = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, empleado.id_sucursal)
      .input('id_empleado', sql.Int, empleado.id_empleado)
      .input('monto_inicial', sql.Decimal(10, 2), montoInicialRedondeado)
      .query(`
        INSERT INTO Caja (id_sucursal, id_empleado, monto_inicial, estado)
        OUTPUT INSERTED.*
        VALUES (@id_sucursal, @id_empleado, @monto_inicial, 'ABIERTA')
      `);

    await transaction.commit();

    res.status(201).json({
      ok: true,
      mensaje: 'Caja abierta exitosamente',
      caja: result.recordset[0],
    });
  } catch (error) {
    if (transaction && !transaction._aborted) {
      try {
        await transaction.rollback();
      } catch (_) {}
    }
    res.status(500).json({ ok: false, mensaje: 'Error al abrir la caja', error: error.message });
  }
};

// 4. Cierre y cuadre individual validando identidad con req.usuario y bloqueo coordinado con ventas
const cerrarCaja = async (req, res) => {
  const { id_caja } = req.params;
  const { efectivo_fisico, tarjeta_voucher, bitcoin_confirmado, id_empleado } = req.body;

  if (!esEnteroPositivo(id_caja)) {
    return res.status(400).json({
      ok: false,
      mensaje: 'El parámetro id_caja debe ser un número entero positivo',
    });
  }

  if (
    !esMontoValido(efectivo_fisico) ||
    !esMontoValido(tarjeta_voucher) ||
    !esMontoValido(bitcoin_confirmado)
  ) {
    return res.status(400).json({
      ok: false,
      mensaje:
        'efectivo_fisico, tarjeta_voucher y bitcoin_confirmado son obligatorios y deben ser números válidos >= 0',
    });
  }

  if (id_empleado !== undefined && !esEnteroPositivo(id_empleado)) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Si envías id_empleado, debe ser un entero positivo válido',
    });
  }

  let transaction;

  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    // Validar identidad del empleado contra req.usuario (JWT)
    const { empleado, error: authError } = await obtenerEmpleadoAutenticado(req, transaction);
    if (authError) {
      await transaction.rollback();
      return res.status(authError.status).json({ ok: false, mensaje: authError.mensaje });
    }

    if (id_empleado !== undefined && Number(id_empleado) !== empleado.id_empleado) {
      await transaction.rollback();
      return res.status(403).json({
        ok: false,
        mensaje: 'El id_empleado enviado no coincide con el usuario autenticado',
      });
    }

    // Bloquear la fila de Caja con UPDLOCK, HOLDLOCK
    // Si hay una venta en proceso sobre esta caja, espera a que termine antes de sumar Venta
    const cajaResult = await new sql.Request(transaction)
      .input('id_caja', sql.Int, Number(id_caja))
      .query(`
        SELECT *
        FROM Caja WITH (UPDLOCK, HOLDLOCK)
        WHERE id_caja = @id_caja
      `);

    if (cajaResult.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ ok: false, mensaje: 'Turno de caja no encontrado' });
    }

    const caja = cajaResult.recordset[0];
    if (caja.estado === 'CERRADA') {
      await transaction.rollback();
      return res.status(400).json({ ok: false, mensaje: 'Esta caja ya fue cerrada anteriormente' });
    }

    if (empleado.id_sucursal !== caja.id_sucursal) {
      await transaction.rollback();
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para cerrar la caja de otra sucursal',
      });
    }

    if (empleado.id_empleado !== caja.id_empleado && empleado.rol !== 'GERENTE') {
      await transaction.rollback();
      return res.status(403).json({
        ok: false,
        mensaje: 'Solo el cajero que abrió el turno o un GERENTE de la sucursal puede cerrar esta caja',
      });
    }

    // Calcular totales reales registrados en Venta durante este turno dentro de la transacción
    const ventasResult = await new sql.Request(transaction)
      .input('id_caja', sql.Int, Number(id_caja))
      .query(`
        SELECT
          ISNULL(SUM(CASE WHEN metodo_pago = 'EFECTIVO' THEN total ELSE 0 END), 0) AS ventas_efectivo,
          ISNULL(SUM(CASE WHEN metodo_pago = 'TARJETA' THEN total ELSE 0 END), 0) AS ventas_tarjeta,
          ISNULL(SUM(CASE WHEN metodo_pago = 'BITCOIN' THEN total ELSE 0 END), 0) AS ventas_bitcoin
        FROM Venta
        WHERE id_caja = @id_caja
      `);

    const { ventas_efectivo, ventas_tarjeta, ventas_bitcoin } = ventasResult.recordset[0];

    const montoInicial = Number(caja.monto_inicial);
    const sysEfectivo = Number(Number(ventas_efectivo).toFixed(2));
    const sysTarjeta = Number(Number(ventas_tarjeta).toFixed(2));
    const sysBitcoin = Number(Number(ventas_bitcoin).toFixed(2));

    const esperadoEfectivo = Number((montoInicial + sysEfectivo).toFixed(2));
    const esperadoTarjeta = sysTarjeta;
    const esperadoBitcoin = sysBitcoin;

    const repEfectivo = Number(Number(efectivo_fisico).toFixed(2));
    const repTarjeta = Number(Number(tarjeta_voucher).toFixed(2));
    const repBitcoin = Number(Number(bitcoin_confirmado).toFixed(2));

    // Diferencia individual por cada método de pago (sin compensación cruzada)
    const difEfectivo = Number((repEfectivo - esperadoEfectivo).toFixed(2));
    const difTarjeta = Number((repTarjeta - esperadoTarjeta).toFixed(2));
    const difBitcoin = Number((repBitcoin - esperadoBitcoin).toFixed(2));

    const estaCuadrada = difEfectivo === 0 && difTarjeta === 0 && difBitcoin === 0;
    const montoFinalReportado = Number((repEfectivo + repTarjeta + repBitcoin).toFixed(2));
    const diferenciaNeta = Number((difEfectivo + difTarjeta + difBitcoin).toFixed(2));

    const estadoMetodo = (dif) => (dif === 0 ? 'CUADRADO' : dif < 0 ? 'FALTANTE' : 'SOBRANTE');

    let mensajeCierre = 'Caja cerrada y cuadrada exactamente en todos los métodos de pago';
    if (!estaCuadrada && diferenciaNeta === 0) {
      mensajeCierre = 'Caja cerrada con diferencias compensadas entre métodos de pago (no cuadrada)';
    } else if (!estaCuadrada) {
      mensajeCierre = 'Caja cerrada con diferencias en el cuadre';
    }

    const updateResult = await new sql.Request(transaction)
      .input('id_caja', sql.Int, Number(id_caja))
      .input('total_efectivo', sql.Decimal(10, 2), sysEfectivo)
      .input('total_tarjeta', sql.Decimal(10, 2), sysTarjeta)
      .input('total_bitcoin', sql.Decimal(10, 2), sysBitcoin)
      .input('efectivo_reportado', sql.Decimal(10, 2), repEfectivo)
      .input('tarjeta_reportada', sql.Decimal(10, 2), repTarjeta)
      .input('bitcoin_reportado', sql.Decimal(10, 2), repBitcoin)
      .input('monto_final', sql.Decimal(10, 2), montoFinalReportado)
      .input('diferencia', sql.Decimal(10, 2), diferenciaNeta)
      .query(`
        UPDATE Caja
        SET 
          total_efectivo = @total_efectivo,
          total_tarjeta = @total_tarjeta,
          total_bitcoin = @total_bitcoin,
          efectivo_reportado = @efectivo_reportado,
          tarjeta_reportada = @tarjeta_reportada,
          bitcoin_reportado = @bitcoin_reportado,
          monto_final = @monto_final,
          diferencia = @diferencia,
          hora_cierre = SYSDATETIME(),
          estado = 'CERRADA'
        OUTPUT INSERTED.*
        WHERE id_caja = @id_caja
      `);

    await transaction.commit();

    res.json({
      ok: true,
      cuadrada: estaCuadrada,
      mensaje: mensajeCierre,
      caja: updateResult.recordset[0],
      desglose_cuadre: {
        efectivo: {
          esperado: esperadoEfectivo,
          reportado: repEfectivo,
          diferencia: difEfectivo,
          estado: estadoMetodo(difEfectivo),
        },
        tarjeta: {
          esperado: esperadoTarjeta,
          reportado: repTarjeta,
          diferencia: difTarjeta,
          estado: estadoMetodo(difTarjeta),
        },
        bitcoin_chivo: {
          esperado: esperadoBitcoin,
          reportado: repBitcoin,
          diferencia: difBitcoin,
          estado: estadoMetodo(difBitcoin),
        },
      },
    });
  } catch (error) {
    if (transaction && !transaction._aborted) {
      try {
        await transaction.rollback();
      } catch (_) {}
    }
    res.status(500).json({ ok: false, mensaje: 'Error al cerrar la caja', error: error.message });
  }
};

module.exports = {
  listarCajas,
  listarcajas: listarCajas,
  obtenerCajaActiva,
  cajaActiva: obtenerCajaActiva,
  abrirCaja,
  cerrarCaja,
};
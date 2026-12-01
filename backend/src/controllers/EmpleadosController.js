const { getPool, sql } = require('../config/db');

const CARGOS_VALIDOS = ['GERENTE', 'BARISTA', 'CAJERO'];

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.statusCode = 400;
  }
}

// Valida los datos recibidos al crear o actualizar un empleado.

function validarEmpleado(datos) {
  const {
    nombre,
    apellido,
    cargo,
    dui,
    salario_mensual,
    id_sucursal
  } = datos || {};

  if (typeof nombre !== 'string' || !nombre.trim()) {
    throw new ValidationError('El nombre es obligatorio.');
  }

  if (typeof apellido !== 'string' || !apellido.trim()) {
    throw new ValidationError('El apellido es obligatorio.');
  }

  const cargoOk = String(cargo || '').trim().toUpperCase();

  if (!CARGOS_VALIDOS.includes(cargoOk)) {
    throw new ValidationError(
      'El cargo debe ser GERENTE, BARISTA o CAJERO.'
    );
  }

  const duiOk = String(dui || '').trim();

  if (!/^\d{8}-\d$/.test(duiOk)) {
    throw new ValidationError(
      'El DUI debe tener el formato 00000000-0.'
    );
  }

  const salario = Number(salario_mensual);

  if (!Number.isFinite(salario) || salario <= 0) {
    throw new ValidationError(
      'El salario mensual debe ser un número mayor a cero.'
    );
  }

  const sucursal = Number(id_sucursal);

  if (!Number.isInteger(sucursal) || sucursal <= 0) {
    throw new ValidationError(
      'La sucursal debe ser un identificador válido.'
    );
  }

  return {
    nombre: nombre.trim(),
    apellido: apellido.trim(),
    cargo: cargoOk,
    dui: duiOk,
    salario_mensual: salario,
    id_sucursal: sucursal
  };
}

// Devuelve los errores de validación o los errores internos.

function responderError(res, error, operacion) {
  if (error.statusCode === 400) {
    return res.status(400).json({
      ok: false,
      mensaje: error.message
    });
  }

  console.error(`Error en ${operacion}:`, error);

  return res.status(500).json({
    ok: false,
    mensaje: 'Ocurrió un error interno al procesar la solicitud.'
  });
}

class EmpleadosController {

  // Lista los empleados y muestra su estado.
  
  async listar(req, res) {
    try {
      const pool = await getPool();

      const resultado = await pool.request().query(`
        SELECT
          e.id_empleado,
          e.id_sucursal,
          s.nombre AS nombre_sucursal,
          e.nombre,
          e.apellido,
          e.cargo,
          e.dui,
          e.salario_mensual,
          e.activo
        FROM Empleado e
        INNER JOIN Sucursal s
          ON e.id_sucursal = s.id_sucursal
        WHERE e.eliminado = 0
        ORDER BY e.id_empleado
      `);

      return res.status(200).json({
        ok: true,
        cantidad: resultado.recordset.length,
        empleados: resultado.recordset
      });

    } catch (error) {
      return responderError(res, error, 'listar empleados');
    }
  }

  // Obtiene los datos de un empleado por su ID.
  
  async obtenerUno(req, res) {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          ok: false,
          mensaje: 'El ID del empleado no es válido.'
        });
      }

      const pool = await getPool();

      const resultado = await pool.request()
        .input('id', sql.Int, id)
        .query(`
          SELECT
            e.id_empleado,
            e.id_sucursal,
            s.nombre AS nombre_sucursal,
            e.nombre,
            e.apellido,
            e.cargo,
            e.dui,
            e.salario_mensual,
            e.activo
          FROM Empleado e
          INNER JOIN Sucursal s
            ON e.id_sucursal = s.id_sucursal
          WHERE e.id_empleado = @id
            AND e.eliminado = 0
        `);

      if (!resultado.recordset.length) {
        return res.status(404).json({
          ok: false,
          mensaje: 'El empleado no existe.'
        });
      }

      return res.status(200).json({
        ok: true,
        empleado: resultado.recordset[0]
      });

    } catch (error) {
      return responderError(res, error, 'obtener empleado');
    }
  }

  // Registra un empleado nuevo.

  async crear(req, res) {
    try {
      const datos = validarEmpleado(req.body);
      const pool = await getPool();

      // Comprueba que la sucursal exista.

      const sucursal = await pool.request()
        .input('id_sucursal', sql.Int, datos.id_sucursal)
        .query(`
          SELECT id_sucursal
          FROM Sucursal
          WHERE id_sucursal = @id_sucursal
        `);

      if (!sucursal.recordset.length) {
        return res.status(409).json({
          ok: false,
          mensaje: 'La sucursal indicada no existe.'
        });
      }

      // Evita registrar dos empleados con el mismo DUI.

      const duiExistente = await pool.request()
        .input('dui', sql.NVarChar(10), datos.dui)
        .query(`
          SELECT id_empleado, eliminado
          FROM Empleado
          WHERE dui = @dui
        `);

      if (duiExistente.recordset.length) {
        return res.status(409).json({
          ok: false,
          mensaje: duiExistente.recordset[0].eliminado
            ? 'Ese DUI pertenece a un empleado eliminado; su registro se conserva por el historial.'
            : 'Ya existe un empleado registrado con ese DUI.'
        });
      }

      const resultado = await pool.request()
        .input('id_sucursal', sql.Int, datos.id_sucursal)
        .input('nombre', sql.NVarChar(100), datos.nombre)
        .input('apellido', sql.NVarChar(100), datos.apellido)
        .input('cargo', sql.NVarChar(30), datos.cargo)
        .input('dui', sql.NVarChar(10), datos.dui)
        .input('salario', sql.Decimal(10, 2), datos.salario_mensual)
        .query(`
          INSERT INTO Empleado (
            id_sucursal,
            nombre,
            apellido,
            cargo,
            dui,
            salario_mensual,
            activo
          )
          OUTPUT INSERTED.id_empleado
          VALUES (
            @id_sucursal,
            @nombre,
            @apellido,
            @cargo,
            @dui,
            @salario,
            1
          )
        `);

      return res.status(201).json({
        ok: true,
        mensaje: 'Empleado creado correctamente.',
        id_empleado: resultado.recordset[0].id_empleado
      });

    } catch (error) {
      if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({
          ok: false,
          mensaje: 'Ya existe un empleado registrado con ese DUI.'
        });
      }

      return responderError(res, error, 'crear empleado');
    }
  }

  // Actualiza los datos de un empleado existente.

  async actualizar(req, res) {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          ok: false,
          mensaje: 'El ID del empleado no es válido.'
        });
      }

      const datos = validarEmpleado(req.body);
      const pool = await getPool();

      const existe = await pool.request()
        .input('id', sql.Int, id)
        .query(`
          SELECT id_empleado
          FROM Empleado
          WHERE id_empleado = @id
            AND eliminado = 0
        `);

      if (!existe.recordset.length) {
        return res.status(404).json({
          ok: false,
          mensaje: 'El empleado no existe.'
        });
      }

      const sucursal = await pool.request()
        .input('sucursal', sql.Int, datos.id_sucursal)
        .query(`
          SELECT id_sucursal
          FROM Sucursal
          WHERE id_sucursal = @sucursal
        `);

      if (!sucursal.recordset.length) {
        return res.status(409).json({
          ok: false,
          mensaje: 'La sucursal indicada no existe.'
        });
      }

      const duiDuplicado = await pool.request()
        .input('dui', sql.NVarChar(10), datos.dui)
        .input('id', sql.Int, id)
        .query(`
          SELECT id_empleado
          FROM Empleado
          WHERE dui = @dui
            AND id_empleado <> @id
        `);

      if (duiDuplicado.recordset.length) {
        return res.status(409).json({
          ok: false,
          mensaje: 'El DUI pertenece a otro empleado.'
        });
      }

      await pool.request()
        .input('id', sql.Int, id)
        .input('sucursal', sql.Int, datos.id_sucursal)
        .input('nombre', sql.NVarChar(100), datos.nombre)
        .input('apellido', sql.NVarChar(100), datos.apellido)
        .input('cargo', sql.NVarChar(30), datos.cargo)
        .input('dui', sql.NVarChar(10), datos.dui)
        .input('salario', sql.Decimal(10, 2), datos.salario_mensual)
        .query(`
          UPDATE Empleado
          SET
            id_sucursal = @sucursal,
            nombre = @nombre,
            apellido = @apellido,
            cargo = @cargo,
            dui = @dui,
            salario_mensual = @salario
          WHERE id_empleado = @id
        `);

      return res.status(200).json({
        ok: true,
        mensaje: 'Empleado actualizado correctamente.'
      });

    } catch (error) {
      if (error.number === 2627 || error.number === 2601) {
        return res.status(409).json({
          ok: false,
          mensaje: 'El DUI pertenece a otro empleado.'
        });
      }

      return responderError(res, error, 'actualizar empleado');
    }
  }

  // Cambia el estado sin borrar el registro del empleado.

  async cambiarEstado(req, res) {
    try {
      const id = Number(req.params.id);
      const activo = req.body && req.body.activo;

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          ok: false,
          mensaje: 'El ID del empleado no es válido.'
        });
      }

      if (typeof activo !== 'boolean') {
        return res.status(400).json({
          ok: false,
          mensaje: 'Debes enviar activo como true o false.'
        });
      }

      const pool = await getPool();

      const resultado = await pool.request()
        .input('id', sql.Int, id)
        .input('activo', sql.Bit, activo)
        .query(`
          UPDATE Empleado
          SET activo = @activo
          WHERE id_empleado = @id
            AND eliminado = 0;

          SELECT @@ROWCOUNT AS afectados;
        `);

      if (!resultado.recordset[0].afectados) {
        return res.status(404).json({
          ok: false,
          mensaje: 'El empleado no existe.'
        });
      }

      return res.status(200).json({
        ok: true,
        mensaje: activo ? 'Empleado activado.' : 'Empleado desactivado.',
        activo
      });

    } catch (error) {
      return responderError(res, error, 'cambiar estado del empleado');
    }
  }

  // Elimina al empleado del sistema: lo oculta, lo desactiva y borra su usuario.
  // La fila se conserva para que ventas, cajas y planillas sigan a su nombre.

  async eliminar(req, res) {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        ok: false,
        mensaje: 'El ID del empleado no es válido.'
      });
    }

    if (req.usuario && Number(req.usuario.id_empleado) === id) {
      return res.status(400).json({
        ok: false,
        mensaje: 'No puedes eliminar tu propio usuario.'
      });
    }

    let transaccion;
    try {
      const pool = await getPool();
      transaccion = new sql.Transaction(pool);
      await transaccion.begin();

      const resultado = await new sql.Request(transaccion)
        .input('id', sql.Int, id)
        .query(`
          UPDATE Empleado
          SET activo = 0, eliminado = 1
          WHERE id_empleado = @id
            AND eliminado = 0;

          SELECT @@ROWCOUNT AS afectados;
        `);

      if (!resultado.recordset[0].afectados) {
        await transaccion.rollback();
        return res.status(404).json({
          ok: false,
          mensaje: 'El empleado no existe.'
        });
      }

      await new sql.Request(transaccion)
        .input('id', sql.Int, id)
        .query('DELETE FROM Usuario WHERE id_empleado = @id;');

      await transaccion.commit();

      return res.status(200).json({
        ok: true,
        mensaje: 'Empleado eliminado. Sus ventas, cajas y planillas se conservan a su nombre.'
      });

    } catch (error) {
      if (transaccion) {
        await transaccion.rollback().catch(() => {});
      }
      return responderError(res, error, 'eliminar empleado');
    }
  }
}

module.exports = new EmpleadosController();
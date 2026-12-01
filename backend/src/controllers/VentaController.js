const { getPool, sql } = require('../config/db');
const Inventariorecetas = require('../services/Inventariorecetas');
//Parte de este codigo fue hecgo con IA

// Helpers de validación estricta en servidor
const esEnteroPositivo = (valor) => {
  if (valor === undefined || valor === null || typeof valor === 'boolean') return false;
  if (typeof valor === 'string' && valor.trim() === '') return false;
  const num = Number(valor);
  return Number.isInteger(num) && num > 0;
};

// Formatos fiscales
const REGEX_NIT = /^(\d{4}-\d{6}-\d{3}-\d{1}|\d{8}-\d{1})$/;
const REGEX_NRC = /^\d{1,8}-\d{1}$/;

// 1. Mostrar ventas con control de permisos por sucursal y cargo (GET /api/ventas)
const MostrarVentas = async (req, res) => {
  try {
    const idEmpleadoRaw = req.query.id_empleado ?? req.headers['x-empleado-id'];
    const idSucursalRaw = req.query.id_sucursal;

    if (idSucursalRaw !== undefined && !esEnteroPositivo(idSucursalRaw)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'El parámetro id_sucursal debe ser un entero positivo',
      });
    }

    const pool = await getPool();
    const request = pool.request();
    const condiciones = [];

    if (idEmpleadoRaw !== undefined) {
      if (!esEnteroPositivo(idEmpleadoRaw)) {
        return res.status(400).json({
          ok: false,
          mensaje: 'El parámetro id_empleado debe ser un entero positivo',
        });
      }

      const empRes = await pool
        .request()
        .input('id_empleado', sql.Int, Number(idEmpleadoRaw))
        .query('SELECT id_empleado, id_sucursal, cargo FROM Empleado WHERE id_empleado = @id_empleado');

      if (empRes.recordset.length === 0) {
        return res.status(404).json({ ok: false, mensaje: 'El empleado solicitante no existe' });
      }

      const emp = empRes.recordset[0];

      if (idSucursalRaw !== undefined && Number(idSucursalRaw) !== emp.id_sucursal) {
        return res.status(403).json({
          ok: false,
          mensaje: 'No tienes permiso para consultar ventas de otra sucursal',
        });
      }

      // GERENTE ve todas las ventas de su sucursal; CAJERO y BARISTA solo sus propias ventas
      request.input('perm_sucursal', sql.Int, emp.id_sucursal);
      condiciones.push('v.id_sucursal = @perm_sucursal');

      if (emp.cargo !== 'GERENTE') {
        request.input('perm_empleado', sql.Int, emp.id_empleado);
        condiciones.push('v.id_empleado = @perm_empleado');
      }
    } else if (idSucursalRaw !== undefined) {
      request.input('filtro_sucursal', sql.Int, Number(idSucursalRaw));
      condiciones.push('v.id_sucursal = @filtro_sucursal');
    }

    const whereClause = condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const result = await request.query(`
      SELECT v.*, s.nombre AS sucursal, CONCAT(e.nombre, ' ', e.apellido) AS cajero
      FROM Venta v
      INNER JOIN Sucursal s ON v.id_sucursal = s.id_sucursal
      INNER JOIN Empleado e ON v.id_empleado = e.id_empleado
      ${whereClause}
      ORDER BY v.id_venta DESC
    `);

    const ventas = result.recordset.map((v) => ({
      ...v,
      detalle: JSON.parse(v.detalle_json),
    }));

    res.json({ ok: true, ventas });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al mostrar las ventas', error: error.message });
  }
};

// 2. Mostrar venta por ID con validación de permisos (GET /api/ventas/:id_venta)
const VentaId = async (req, res) => {
  try {
    const { id_venta } = req.params;
    const idEmpleadoRaw = req.query.id_empleado ?? req.headers['x-empleado-id'];

    if (!esEnteroPositivo(id_venta)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'El parámetro id_venta debe ser un entero positivo',
      });
    }

    const pool = await getPool();

    const result = await pool
      .request()
      .input('id_venta', sql.Int, Number(id_venta))
      .query(`
        SELECT v.*, s.nombre AS sucursal, s.direccion AS direccion_sucursal, CONCAT(e.nombre, ' ', e.apellido) AS cajero
        FROM Venta v
        INNER JOIN Sucursal s ON v.id_sucursal = s.id_sucursal
        INNER JOIN Empleado e ON v.id_empleado = e.id_empleado
        WHERE v.id_venta = @id_venta
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Venta no encontrada' });
    }

    const venta = result.recordset[0];

    if (idEmpleadoRaw !== undefined) {
      if (!esEnteroPositivo(idEmpleadoRaw)) {
        return res.status(400).json({
          ok: false,
          mensaje: 'El parámetro id_empleado debe ser un entero positivo',
        });
      }

      const empRes = await pool
        .request()
        .input('id_empleado', sql.Int, Number(idEmpleadoRaw))
        .query('SELECT id_empleado, id_sucursal, cargo FROM Empleado WHERE id_empleado = @id_empleado');

      if (empRes.recordset.length === 0) {
        return res.status(404).json({ ok: false, mensaje: 'El empleado solicitante no existe' });
      }

      const emp = empRes.recordset[0];

      if (venta.id_sucursal !== emp.id_sucursal) {
        return res.status(403).json({
          ok: false,
          mensaje: 'No tienes permiso para consultar comprobantes de otra sucursal',
        });
      }

      if (emp.cargo !== 'GERENTE' && venta.id_empleado !== emp.id_empleado) {
        return res.status(403).json({
          ok: false,
          mensaje: 'Solo un GERENTE o el empleado que emitió esta venta puede consultarla',
        });
      }
    }

    res.json({
      ok: true,
      venta: {
        ...venta,
        detalle: JSON.parse(venta.detalle_json),
      },
    });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener la venta', error: error.message });
  }
};

// 3. Registrar venta validando cantidades, identidad y datos fiscales CCF en servidor
const registrarVenta = async (req, res) => {
  const {
    id_sucursal,
    id_empleado,
    tipo_comprobante,
    nombre_cliente,
    nit,
    nrc,
    metodo_pago,
    items,
  } = req.body;

  if (!esEnteroPositivo(id_sucursal) || !esEnteroPositivo(id_empleado)) {
    return res.status(400).json({
      ok: false,
      mensaje: 'id_sucursal e id_empleado son obligatorios y deben ser enteros positivos',
    });
  }

  if (!['FCF', 'CCF'].includes(tipo_comprobante)) {
    return res.status(400).json({
      ok: false,
      mensaje: "tipo_comprobante debe ser 'FCF' o 'CCF'",
    });
  }

  if (!['EFECTIVO', 'TARJETA', 'BITCOIN'].includes(metodo_pago)) {
    return res.status(400).json({
      ok: false,
      mensaje: "metodo_pago debe ser 'EFECTIVO', 'TARJETA' o 'BITCOIN'",
    });
  }

  // Validación fiscal estricta desde el servidor
  const clienteLimpio = typeof nombre_cliente === 'string' ? nombre_cliente.trim() : '';
  const nitLimpio = typeof nit === 'string' ? nit.trim() : '';
  const nrcLimpio = typeof nrc === 'string' ? nrc.trim() : '';

  if (tipo_comprobante === 'CCF') {
    if (clienteLimpio.length < 3 || clienteLimpio.length > 150) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Para CCF, nombre_cliente es obligatorio y debe tener entre 3 y 150 caracteres',
      });
    }

    if (!REGEX_NIT.test(nitLimpio)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Para CCF, el NIT es obligatorio con formato XXXX-XXXXXX-XXX-X o XXXXXXXX-X',
      });
    }

    if (!REGEX_NRC.test(nrcLimpio)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Para CCF, el NRC es obligatorio con formato válido (ej. 310458-9)',
      });
    }
  } else {
    if (clienteLimpio.length > 150) {
      return res.status(400).json({
        ok: false,
        mensaje: 'nombre_cliente no puede exceder 150 caracteres',
      });
    }
    if (nitLimpio !== '' && !REGEX_NIT.test(nitLimpio)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Si envías NIT en FCF, debe cumplir el formato XXXX-XXXXXX-XXX-X o XXXXXXXX-X',
      });
    }
    if (nrcLimpio !== '' && !REGEX_NRC.test(nrcLimpio)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Si envías NRC en FCF, debe cumplir el formato válido (ej. 310458-9)',
      });
    }
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      ok: false,
      mensaje: 'El carrito debe contener al menos un producto',
    });
  }

  // Validar cantidades enteras positivas y consolidar ítems duplicados en el carrito
  const carritoConsolidado = new Map();
  for (const item of items) {
    if (!esEnteroPositivo(item?.id_producto) || !esEnteroPositivo(item?.cantidad)) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Cada ítem debe tener id_producto y cantidad como números enteros mayores a 0',
      });
    }
    const idProd = Number(item.id_producto);
    const cant = Number(item.cantidad);
    carritoConsolidado.set(idProd, (carritoConsolidado.get(idProd) || 0) + cant);
  }

  let transaction;

  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    // 1. Validar que el empleado exista y pertenezca a la sucursal
    const empRes = await new sql.Request(transaction)
      .input('id_empleado', sql.Int, Number(id_empleado))
      .query(`
        SELECT id_empleado, id_sucursal, nombre, apellido
        FROM Empleado
        WHERE id_empleado = @id_empleado
      `);

    if (empRes.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ ok: false, mensaje: 'El empleado especificado no existe' });
    }

    if (empRes.recordset[0].id_sucursal !== Number(id_sucursal)) {
      await transaction.rollback();
      return res.status(400).json({
        ok: false,
        mensaje: 'El empleado no pertenece a la sucursal donde se intenta facturar',
      });
    }

    // 2. Revisar si hay una caja abierta en esa sucursal
    const cajaRes = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, Number(id_sucursal))
      .query(`
        SELECT TOP 1 id_caja 
        FROM Caja 
        WHERE id_sucursal = @id_sucursal AND estado = 'ABIERTA'
        ORDER BY id_caja DESC
      `);

    if (cajaRes.recordset.length === 0) {
      await transaction.rollback();
      return res.status(400).json({
        ok: false,
        mensaje: 'No hay ninguna caja abierta en esta sucursal',
      });
    }
    const id_caja = cajaRes.recordset[0].id_caja;

    // 3. Validar productos y calcular precios/totales exclusivamente desde SQL Server
    let totalVenta = 0;
    const detalleProcesado = [];

    for (const [id_producto, cantidad] of carritoConsolidado.entries()) {
      const prodRes = await new sql.Request(transaction)
        .input("id_producto", sql.Int, item.id_producto)
        .input("id_sucursal", sql.Int, id_sucursal).query(`
          select id_producto, nombre, tipo, precio, activo 
          from Productos 
          where id_producto = @id_producto and id_sucursal = @id_sucursal
        `);

      if (prodRes.recordset.length === 0) {
        await transaction.rollback();
        return res.status(404).json({
          ok: false,
          mensaje: `El producto con ID ${id_producto} no existe en esta sucursal`,
        });
      }

      const producto = prodRes.recordset[0];
      if (!producto.activo) {
        await transaction.rollback();
        return res.status(400).json({
          ok: false,
          mensaje: `El producto "${producto.nombre}" se encuentra desactivado`,
        });
      }

      if (producto.tipo === "INSUMO") {
        await transaction.rollback();
        return res.status(400).json({
          ok: false,
          mensaje: `El producto '${producto.nombre}' es un INSUMO de bodega y no se puede vender`,
        });
      }

      const precio = Number(producto.precio);
      const subtotalLinea = Number((precio * cantidad).toFixed(2));
      totalVenta = Number((totalVenta + subtotalLinea).toFixed(2));

      detalleProcesado.push({
        id_producto: producto.id_producto,
        nombre: producto.nombre,
        tipo: producto.tipo,
        cantidad,
        precio,
        subtotal: subtotalLinea,
      });
    }

    // 4. Desglose del 13% de IVA
    const subtotalSinIva = Number((totalVenta / 1.13).toFixed(2));
    const iva13 = Number((totalVenta - subtotalSinIva).toFixed(2));

    // 5. Bloquear sucursal e incrementar correlativo atómicamente
    const sucRes = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, Number(id_sucursal))
      .query(`
        SELECT correlativo_fcf, correlativo_ccf 
        FROM Sucursal WITH (UPDLOCK, HOLDLOCK)
        WHERE id_sucursal = @id_sucursal
      `);

    const sucursal = sucRes.recordset[0];
    const nuevoCorrelativo =
      tipo_comprobante === 'FCF'
        ? Number(sucursal.correlativo_fcf) + 1
        : Number(sucursal.correlativo_ccf) + 1;

    const columnaCorrelativo = tipo_comprobante === 'FCF' ? 'correlativo_fcf' : 'correlativo_ccf';

    await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, Number(id_sucursal))
      .input('nuevoCorrelativo', sql.Int, nuevoCorrelativo)
      .query(`
        UPDATE Sucursal 
        SET ${columnaCorrelativo} = @nuevoCorrelativo 
        WHERE id_sucursal = @id_sucursal
      `);

    // 6. Guardar la venta en SQL Server
    const clienteFinal =
      tipo_comprobante === 'FCF'
        ? clienteLimpio || 'Consumidor Final'
        : clienteLimpio;

    const ventaRes = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, Number(id_sucursal))
      .input('id_empleado', sql.Int, Number(id_empleado))
      .input('id_caja', sql.Int, id_caja)
      .input('tipo_comprobante', sql.NVarChar(10), tipo_comprobante)
      .input('numero_correlativo', sql.Int, nuevoCorrelativo)
      .input('nombre_cliente', sql.NVarChar(150), clienteFinal)
      .input('nit', sql.NVarChar(17), nitLimpio || null)
      .input('nrc', sql.NVarChar(20), nrcLimpio || null)
      .input('metodo_pago', sql.NVarChar(20), metodo_pago)
      .input('subtotal', sql.Decimal(10, 2), subtotalSinIva)
      .input('iva_13', sql.Decimal(10, 2), iva13)
      .input('total', sql.Decimal(10, 2), totalVenta)
      .input('detalle_json', sql.NVarChar(sql.MAX), JSON.stringify(detalleProcesado))
      .query(`
        INSERT INTO Venta (
          id_sucursal, id_empleado, id_caja, tipo_comprobante, numero_correlativo,
          nombre_cliente, nit, nrc, metodo_pago, subtotal, iva_13, total, detalle_json
        )
        OUTPUT INSERTED.*
        VALUES (
          @id_sucursal, @id_empleado, @id_caja, @tipo_comprobante, @numero_correlativo,
          @nombre_cliente, @nit, @nrc, @metodo_pago, @subtotal, @iva_13, @total, @detalle_json
        )
      `);

    // 7. Sumar el monto al método de pago correspondiente en Caja
    const columnaPagoCaja =
      metodo_pago === 'EFECTIVO'
        ? 'total_efectivo'
        : metodo_pago === 'TARJETA'
          ? 'total_tarjeta'
          : 'total_bitcoin';

    await new sql.Request(transaction)
      .input('id_caja', sql.Int, id_caja)
      .input('monto', sql.Decimal(10, 2), totalVenta)
      .query(`
        UPDATE Caja 
        SET ${columnaPagoCaja} = ${columnaPagoCaja} + @monto 
        WHERE id_caja = @id_caja
      `);

    //descontar productos del inventario y registrar referencia en Kardex
    const productosParaDescontar = detalleProcesado.map((item) => ({
      productoId: item.id_producto,
      cantidad: item.cantidad,
    }));

    const resultadoInventario = await Inventariorecetas.descontarporventa(
      productosParaDescontar,
      transaction,
      `${tipo_comprobante} #${nuevoCorrelativo}`,
    );

    // 9. Único commit global
    await transaction.commit();

    const ventaCreada = ventaRes.recordset[0];
    res.status(201).json({
      ok: true,
      mensaje: `${tipo_comprobante} #${nuevoCorrelativo} generada correctamente`,
      venta: {
        ...ventaCreada,
        detalle: detalleProcesado,
      },
      inventario: resultadoInventario,
    });
  } catch (error) {
    if (transaction && !transaction._aborted) {
      try {
        await transaction.rollback();
      } catch (_) {}
    }

    const msm = error.message || 'Error al procesar la venta';
    const esErrorValidacion =
      msm.includes("invalido") ||
      msm.includes("no existe") ||
      msm.includes("desactivado") ||
      msm.includes("no tiene una receta") ||
      msm.includes("Tipo de producto no valido") ||
      msm.includes("Stock insuficiente");

    res.status(esErrorValidacion ? 400 : 500).json({
      ok: false,
      mensaje: msm,
    });
  }
};

module.exports = {
  MostrarVentas,
  VentaId,
  registrarVenta,
};
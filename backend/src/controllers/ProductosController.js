const { getPool, sql } = require('../config/db');

const TIPOS_VALIDOS = ['INSUMO', 'ELABORADO', 'REVENTA'];

const esNumeroNoNegativo = (valor) => {
  if (valor === undefined || valor === null || valor === '' || typeof valor === 'boolean') return false;
  const num = Number(valor);
  return Number.isFinite(num) && num >= 0;
};

const listarProductosVenta = async (req, res) => {
  const idSucursal = Number(req.query.id_sucursal ?? 1);
  const incluirTodos = String(req.query.todos || '') === '1';

  if (!Number.isInteger(idSucursal) || idSucursal <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'id_sucursal debe ser un entero positivo' });
  }

  try {
    const pool = await getPool();
    const request = pool.request().input('id_sucursal', sql.Int, idSucursal);

    const query = incluirTodos
      ? `
        SELECT id_producto, id_sucursal, nombre, tipo, precio, unidad, costo_unitario, stock_actual, stock_minimo, activo
        FROM Productos
        WHERE id_sucursal = @id_sucursal
        ORDER BY activo DESC, tipo ASC, nombre ASC`
      : `
        SELECT id_producto, nombre, tipo, precio, unidad, stock_actual
        FROM Productos
        WHERE id_sucursal = @id_sucursal AND activo = 1 AND tipo IN ('ELABORADO', 'REVENTA')
        ORDER BY tipo, nombre`;

    const result = await request.query(query);
    res.json({ ok: true, productos: result.recordset });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al listar los productos', error: error.message });
  }
};

const crearProducto = async (req, res) => {
  const {
    id_sucursal,
    nombre,
    tipo,
    precio = 0,
    unidad = 'unidad',
    costo_unitario = 0,
    stock_actual = 0,
    stock_minimo = 0,
  } = req.body || {};

  const sucursalNum = Number(id_sucursal);
  const tipoNorm = String(tipo || '').toUpperCase().trim();
  const nombreLimpio = String(nombre || '').trim();

  if (!Number.isInteger(sucursalNum) || sucursalNum <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'id_sucursal es obligatorio y debe ser válido.' });
  }
  if (!nombreLimpio || /^\d+$/.test(nombreLimpio)) {
    return res.status(400).json({ ok: false, mensaje: 'El nombre es obligatorio y no puede contener solo números.' });
  }
  if (!TIPOS_VALIDOS.includes(tipoNorm)) {
    return res.status(400).json({ ok: false, mensaje: 'El tipo debe ser INSUMO, ELABORADO o REVENTA.' });
  }

  if (
    !esNumeroNoNegativo(precio) ||
    !esNumeroNoNegativo(costo_unitario) ||
    !esNumeroNoNegativo(stock_actual) ||
    !esNumeroNoNegativo(stock_minimo)
  ) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Precio, costo unitario, stock actual y stock mínimo deben ser números finitos mayores o iguales a 0.',
    });
  }

  const precioNum = tipoNorm === 'INSUMO' ? 0 : Number(precio);
  const costoNum = Number(Number(costo_unitario).toFixed(4));
  const stockActNum = tipoNorm === 'ELABORADO' ? 0 : Number(stock_actual);
  const stockMinNum = tipoNorm === 'ELABORADO' ? 0 : Number(stock_minimo);

  let transaction;
  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const insertRes = await new sql.Request(transaction)
      .input('id_sucursal', sql.Int, sucursalNum)
      .input('nombre', sql.NVarChar(120), nombreLimpio)
      .input('tipo', sql.NVarChar(15), tipoNorm)
      .input('precio', sql.Decimal(10, 2), precioNum)
      .input('unidad', sql.NVarChar(15), String(unidad || 'unidad').trim())
      .input('costo_unitario', sql.Decimal(10, 4), costoNum)
      .input('stock_actual', sql.Decimal(12, 3), stockActNum)
      .input('stock_minimo', sql.Decimal(12, 3), stockMinNum)
      .query(`
        INSERT INTO Productos (id_sucursal, nombre, tipo, precio, unidad, costo_unitario, stock_actual, stock_minimo, activo)
        OUTPUT INSERTED.*
        VALUES (@id_sucursal, @nombre, @tipo, @precio, @unidad, @costo_unitario, @stock_actual, @stock_minimo, 1)
      `);

    const creado = insertRes.recordset[0];

    if (tipoNorm !== 'ELABORADO' && stockActNum > 0) {
      await new sql.Request(transaction)
        .input('id_sucursal', sql.Int, sucursalNum)
        .input('id_producto', sql.Int, creado.id_producto)
        .input('cantidad', sql.Decimal(12, 3), stockActNum)
        .input('stock_nuevo', sql.Decimal(12, 3), stockActNum)
        .query(`
          INSERT INTO Movimientos_Inventario (id_sucursal, id_producto, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, referencia)
          VALUES (@id_sucursal, @id_producto, N'ENTRADA', @cantidad, 0.000, @stock_nuevo, N'Stock inicial al crear artículo')
        `);
    }

    await transaction.commit();
    return res.status(201).json({ ok: true, producto: creado });
  } catch (error) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* ignore */ }
    }
    return res.status(500).json({ ok: false, mensaje: 'Error al crear el producto', error: error.message });
  }
};

const actualizarProducto = async (req, res) => {
  const idProducto = Number(req.params.id);
  if (!Number.isInteger(idProducto) || idProducto <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'ID de producto inválido.' });
  }

  const {
    nombre,
    tipo,
    precio = 0,
    unidad = 'unidad',
    costo_unitario = 0,
    stock_actual = 0,
    stock_minimo = 0,
  } = req.body || {};

  const nombreLimpio = String(nombre || '').trim();
  const tipoNorm = String(tipo || '').toUpperCase().trim();

  if (!nombreLimpio || /^\d+$/.test(nombreLimpio)) {
    return res.status(400).json({ ok: false, mensaje: 'El nombre es obligatorio y no puede contener solo números.' });
  }
  if (!TIPOS_VALIDOS.includes(tipoNorm)) {
    return res.status(400).json({ ok: false, mensaje: 'El tipo debe ser INSUMO, ELABORADO o REVENTA.' });
  }

  if (
    !esNumeroNoNegativo(precio) ||
    !esNumeroNoNegativo(costo_unitario) ||
    !esNumeroNoNegativo(stock_actual) ||
    !esNumeroNoNegativo(stock_minimo)
  ) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Precio, costo unitario, stock actual y stock mínimo deben ser números finitos mayores o iguales a 0.',
    });
  }

  const precioNum = tipoNorm === 'INSUMO' ? 0 : Number(precio);
  const costoNum = Number(Number(costo_unitario).toFixed(4));
  const stockActNum = tipoNorm === 'ELABORADO' ? 0 : Number(stock_actual);
  const stockMinNum = tipoNorm === 'ELABORADO' ? 0 : Number(stock_minimo);

  let transaction;
  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const actualRes = await new sql.Request(transaction)
      .input('id_producto', sql.Int, idProducto)
      .query(`
        SELECT id_producto, id_sucursal, tipo, stock_actual
        FROM Productos WITH (UPDLOCK, ROWLOCK)
        WHERE id_producto = @id_producto
      `);

    if (actualRes.recordset.length === 0) {
      await transaction.rollback();
      return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    }

    const actual = actualRes.recordset[0];
    const tipoActual = String(actual.tipo || '').toUpperCase();

    if (tipoNorm !== tipoActual) {
      const recetaCheck = await new sql.Request(transaction)
        .input('id_producto', sql.Int, idProducto)
        .query(`
          SELECT TOP 1 id_receta
          FROM Recetas
          WHERE id_producto_elaborado = @id_producto OR id_insumo = @id_producto
        `);

      if (recetaCheck.recordset.length > 0) {
        await transaction.rollback();
        return res.status(400).json({
          ok: false,
          mensaje: 'No se puede cambiar el tipo de un producto o insumo que está asociado a una receta.',
        });
      }
    }

    const stockAnterior = Number(actual.stock_actual);

    const updateRes = await new sql.Request(transaction)
      .input('id_producto', sql.Int, idProducto)
      .input('nombre', sql.NVarChar(120), nombreLimpio)
      .input('tipo', sql.NVarChar(15), tipoNorm)
      .input('precio', sql.Decimal(10, 2), precioNum)
      .input('unidad', sql.NVarChar(15), String(unidad || 'unidad').trim())
      .input('costo_unitario', sql.Decimal(10, 4), costoNum)
      .input('stock_actual', sql.Decimal(12, 3), stockActNum)
      .input('stock_minimo', sql.Decimal(12, 3), stockMinNum)
      .query(`
        UPDATE Productos
        SET nombre = @nombre,
            tipo = @tipo,
            precio = @precio,
            unidad = @unidad,
            costo_unitario = @costo_unitario,
            stock_actual = @stock_actual,
            stock_minimo = @stock_minimo
        OUTPUT INSERTED.*
        WHERE id_producto = @id_producto
      `);

    if (tipoNorm !== 'ELABORADO' && stockActNum !== stockAnterior) {
      const diferencia = Number((stockActNum - stockAnterior).toFixed(3));
      await new sql.Request(transaction)
        .input('id_sucursal', sql.Int, actual.id_sucursal)
        .input('id_producto', sql.Int, idProducto)
        .input('cantidad', sql.Decimal(12, 3), diferencia)
        .input('stock_anterior', sql.Decimal(12, 3), stockAnterior)
        .input('stock_nuevo', sql.Decimal(12, 3), stockActNum)
        .query(`
          INSERT INTO Movimientos_Inventario (id_sucursal, id_producto, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, referencia)
          VALUES (@id_sucursal, @id_producto, N'AJUSTE', @cantidad, @stock_anterior, @stock_nuevo, N'Ajuste manual en catálogo')
        `);
    }

    await transaction.commit();
    return res.status(200).json({ ok: true, producto: updateRes.recordset[0] });
  } catch (error) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* ignore */ }
    }
    return res.status(500).json({ ok: false, mensaje: 'Error al actualizar el producto', error: error.message });
  }
};

const cambiarEstadoProducto = async (req, res) => {
  const idProducto = Number(req.params.id);
  if (!Number.isInteger(idProducto) || idProducto <= 0) {
    return res.status(400).json({ ok: false, mensaje: 'ID de producto inválido.' });
  }

  if (typeof req.body?.activo !== 'boolean') {
    return res.status(400).json({ ok: false, mensaje: 'El campo "activo" debe ser booleano (true/false).' });
  }

  const activoBit = req.body.activo ? 1 : 0;

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('id_producto', sql.Int, idProducto)
      .input('activo', sql.Bit, activoBit)
      .query(`
        UPDATE Productos
        SET activo = @activo
        OUTPUT INSERTED.*
        WHERE id_producto = @id_producto
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Producto no encontrado.' });
    }

    return res.status(200).json({ ok: true, producto: result.recordset[0] });
  } catch (error) {
    return res.status(500).json({ ok: false, mensaje: 'Error al cambiar el estado del producto', error: error.message });
  }
};

module.exports = {
  listarProductosVenta,
  crearProducto,
  actualizarProducto,
  cambiarEstadoProducto,
};
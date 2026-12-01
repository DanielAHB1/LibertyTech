const { getPool, sql } = require('../config/db');

class Inventariorecetas {

    async descontarporventa(productosVendidos, externalTransaction = null) {
        const isExternalTx = Boolean(externalTransaction);
        const transaction = externalTransaction || new sql.Transaction(await getPool());

        try {
            if (!isExternalTx) {
                await transaction.begin();
            }

            const descuentosProductos = new Map();
            const descuentosReventa = [];
            const resumenDescuentos = [];

            for (const producto of productosVendidos) {
                const productoId = Number(producto.productoId);
                const cantidadVendida = Number(producto.cantidad);

                if (!Number.isInteger(productoId) || productoId <= 0 || Number.isNaN(cantidadVendida) || cantidadVendida <= 0) {
                    throw new Error(`Producto de venta invalido: productoId=${producto.productoId}, cantidad=${producto.cantidad}`);
                }

                const reqProducto = new sql.Request(transaction);
                reqProducto.input('productoId', sql.Int, productoId);

                const prodResult = await reqProducto.query(`
                    SELECT id_producto, id_sucursal, nombre, tipo, unidad, costo_unitario, stock_actual, stock_minimo
                    FROM Productos
                    WHERE id_producto = @productoId
                `);

                if (prodResult.recordset.length === 0) {
                    throw new Error(`El producto con Id ${productoId} no existe en Productos`);
                }

                const prodBD = prodResult.recordset[0];
                const tipoProducto = String(prodBD.tipo || '').toUpperCase();

                if (tipoProducto === 'ELABORADO') {
                    const reqReceta = new sql.Request(transaction);
                    reqReceta.input('idProductoElaborado', sql.Int, prodBD.id_producto);

                    const recetaResult = await reqReceta.query(`
                        SELECT r.id_insumo, r.cantidad_requerida, i.nombre AS insumo_nombre, i.unidad
                        FROM Recetas r
                        INNER JOIN Productos i ON i.id_producto = r.id_insumo
                        WHERE r.id_producto_elaborado = @idProductoElaborado
                    `);

                    if (recetaResult.recordset.length === 0) {
                        throw new Error(`El producto elaborado "${prodBD.nombre}" no tiene una receta registrada`);
                    }

                    const ingredientesAplicados = [];

                    for (const ing of recetaResult.recordset) {
                        const totalCantvendida = Number(ing.cantidad_requerida) * cantidadVendida;
                        const acumuladoActual = descuentosProductos.get(ing.id_insumo) || 0;

                        descuentosProductos.set(ing.id_insumo, acumuladoActual + totalCantvendida);

                        ingredientesAplicados.push({
                            insumoId: ing.id_insumo,
                            insumo: ing.insumo_nombre,
                            descontado: totalCantvendida,
                            unidad: ing.unidad
                        });
                    }

                    resumenDescuentos.push({
                        productoId: prodBD.id_producto,
                        producto: prodBD.nombre,
                        tipo: 'ELABORADO',
                        cantidadVendida,
                        ingredientesDescontados: ingredientesAplicados
                    });

                } else if (tipoProducto === 'REVENTA') {
                    descuentosReventa.push({
                        productoId: prodBD.id_producto,
                        nombre: prodBD.nombre,
                        cantidadVendida,
                        unidad: prodBD.unidad || 'unidad'
                    });

                    resumenDescuentos.push({
                        productoId: prodBD.id_producto,
                        producto: prodBD.nombre,
                        tipo: 'REVENTA',
                        cantidadVendida,
                        descontadoDirecto: cantidadVendida
                    });

                } else {
                    throw new Error(`Tipo de producto no valido ("${prodBD.tipo}") en "${prodBD.nombre}"`);
                }
            }

            for (const [insumoId, cantidadADescontar] of descuentosProductos.entries()) {
                const reqLeerInsumo = new sql.Request(transaction);
                reqLeerInsumo.input('insumoId', sql.Int, insumoId);

                const insumoActuales = await reqLeerInsumo.query(`
                    SELECT id_producto, nombre, stock_actual, stock_minimo, unidad
                    FROM Productos WITH (UPDLOCK, ROWLOCK)
                    WHERE id_producto = @insumoId
                `);

                const insumo = insumoActuales.recordset[0];
                const nuevoStock = Number(insumo.stock_actual) - cantidadADescontar;

                if (nuevoStock < 0) {
                    throw new Error(`Stock insuficiente para el pedido "${insumo.nombre}". Disponible: ${insumo.stock_actual} ${insumo.unidad}, requerido: ${cantidadADescontar} ${insumo.unidad}`);
                }

                const reqUpdateInsumo = new sql.Request(transaction);
                reqUpdateInsumo.input('nuevoStock', sql.Decimal(12, 3), nuevoStock);
                reqUpdateInsumo.input('insumoId', sql.Int, insumoId);

                await reqUpdateInsumo.query(`
                    UPDATE Productos
                    SET stock_actual = @nuevoStock
                    WHERE id_producto = @insumoId
                `);
            }

            for (const rev of descuentosReventa) {
                const reqLeerRev = new sql.Request(transaction);
                reqLeerRev.input('productoId', sql.Int, rev.productoId);

                const revActualres = await reqLeerRev.query(`
                    SELECT id_producto, nombre, stock_actual, stock_minimo, unidad
                    FROM Productos WITH (UPDLOCK, ROWLOCK)
                    WHERE id_producto = @productoId
                `);

                const prodRev = revActualres.recordset[0];
                const nuevoStock = Number(prodRev.stock_actual) - rev.cantidadVendida;

                if (nuevoStock < 0) {
                    throw new Error(`Stock insuficiente para el producto de reventa: "${prodRev.nombre}" Disponible: ${prodRev.stock_actual}, requerido: ${rev.cantidadVendida}`);
                }

                const reqUpdaterev = new sql.Request(transaction);
                reqUpdaterev.input('nuevoStock', sql.Decimal(12, 3), nuevoStock);
                reqUpdaterev.input('productoId', sql.Int, rev.productoId);

                await reqUpdaterev.query(`
                    UPDATE Productos
                    SET stock_actual = @nuevoStock
                    WHERE id_producto = @productoId
                `);
            }

            const alertas = await this.obtenerAlertasStockMinimo(transaction);

            if (!isExternalTx) {
                await transaction.commit();
            }

            return {
                mensaje: 'Inventario actualizado correctamente',
                resumenDescuentos,
                alertaStockMinimo: alertas
            };

        } catch (error) {
            if (!isExternalTx && transaction._aborted === false) {
                await transaction.rollback();
            }

            throw error;
        }
    }

    async obtenerEstadoInventario(executor = null, idSucursal = null) {
        const pool = executor ? null : await getPool();
        const filtroSucursal = idSucursal ? 'AND id_sucursal = @idSucursal' : '';

        const reqInsumos = executor ? new sql.Request(executor) : new sql.Request(pool);
        if (idSucursal) reqInsumos.input('idSucursal', sql.Int, idSucursal);

        const insumoRes = await reqInsumos.query(`
            SELECT
                id_producto,
                id_sucursal,
                nombre,
                costo_unitario,
                stock_actual,
                stock_minimo,
                unidad,
                CASE WHEN stock_actual <= stock_minimo THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END AS alerta_stock_minimo
            FROM Productos
            WHERE tipo = N'INSUMO' ${filtroSucursal}
            ORDER BY nombre ASC
        `);

        const reqReventa = executor ? new sql.Request(executor) : new sql.Request(pool);
        if (idSucursal) reqReventa.input('idSucursal', sql.Int, idSucursal);

        const reventaRes = await reqReventa.query(`
            SELECT
                id_producto,
                id_sucursal,
                nombre,
                precio,
                costo_unitario,
                stock_actual,
                stock_minimo,
                unidad,
                CASE WHEN stock_actual <= stock_minimo THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END AS alerta_stock_minimo
            FROM Productos
            WHERE tipo = N'REVENTA' ${filtroSucursal}
            ORDER BY nombre ASC
        `);

        return {
            insumos: insumoRes.recordset,
            productosReventa: reventaRes.recordset
        };
    }

    async obtenerAlertasStockMinimo(executor = null, idSucursal = null) {
        const pool = executor ? null : await getPool();
        const filtroSucursal = idSucursal ? 'AND id_sucursal = @idSucursal' : '';

        const reqInsumosAlerta = executor ? new sql.Request(executor) : new sql.Request(pool);
        if (idSucursal) reqInsumosAlerta.input('idSucursal', sql.Int, idSucursal);

        const insumoAlerta = await reqInsumosAlerta.query(`
            SELECT
                id_producto,
                id_sucursal,
                nombre,
                N'INSUMO' AS categoria,
                stock_actual,
                stock_minimo,
                unidad
            FROM Productos
            WHERE tipo = N'INSUMO' AND stock_actual <= stock_minimo ${filtroSucursal}
        `);

        const reqReventaAlerta = executor ? new sql.Request(executor) : new sql.Request(pool);
        if (idSucursal) reqReventaAlerta.input('idSucursal', sql.Int, idSucursal);

        const revenaAlerta = await reqReventaAlerta.query(`
            SELECT
                id_producto,
                id_sucursal,
                nombre,
                N'REVENTA' AS categoria,
                stock_actual,
                stock_minimo,
                ISNULL(unidad, N'unidad') AS unidad
            FROM Productos
            WHERE tipo = N'REVENTA' AND stock_actual <= stock_minimo ${filtroSucursal}
        `);

        return [...insumoAlerta.recordset, ...revenaAlerta.recordset];
    }

    // Registra insumos nuevos conservando 4 decimales en costo_unitario
    async crearInsumo(datos) {
        const { id_sucursal, nombre, unidad, costo_unitario, stock_actual, stock_minimo } = datos;
        const pool = await getPool();

        const result = await pool.request()
            .input('id_sucursal', sql.Int, id_sucursal || 1)
            .input('nombre', sql.NVarChar(150), nombre)
            .input('unidad', sql.NVarChar(50), unidad)
            .input('costo_unitario', sql.Decimal(10, 4), Number(costo_unitario || 0))
            .input('stock_actual', sql.Decimal(12, 3), stock_actual || 0)
            .input('stock_minimo', sql.Decimal(12, 3), stock_minimo || 0)
            .query(`
                INSERT INTO Productos (id_sucursal, nombre, tipo, precio, unidad, costo_unitario, stock_actual, stock_minimo)
                OUTPUT INSERTED.*
                VALUES (@id_sucursal, @nombre, 'INSUMO', 0.00, @unidad, @costo_unitario, @stock_actual, @stock_minimo)
            `);

        return result.recordset[0];
    }

    // Lista los productos elaborados del menú
    async obtenerProductosElaborados(idSucursal = null) {
        const pool = await getPool();
        const request = pool.request();
        const filtroSucursal = idSucursal ? 'AND id_sucursal = @idSucursal' : '';

        if (idSucursal) {
            request.input('idSucursal', sql.Int, idSucursal);
        }

        const result = await request.query(`
            SELECT id_producto, id_sucursal, nombre, precio, costo_unitario
            FROM Productos
            WHERE tipo = 'ELABORADO' ${filtroSucursal}
            ORDER BY id_producto ASC
        `);

        return result.recordset;
    }

    // Consulta los ingredientes de una receta por id del producto elaborado
    async obtenerReceta(idProducto) {
        const pool = await getPool();
        const result = await pool.request()
            .input('id_producto', sql.Int, idProducto)
            .query(`
                SELECT r.id_receta, r.id_producto_elaborado, r.id_insumo, r.cantidad_requerida, p.nombre, p.unidad, p.id_sucursal
                FROM Recetas r
                INNER JOIN Productos p ON r.id_insumo = p.id_producto
                WHERE r.id_producto_elaborado = @id_producto
            `);

        return result.recordset;
    }

    // Asociar o actualizar un insumo dentro de una receta validando misma sucursal
    async guardarInsumoreceta(datos) {
        const { id_producto_elaborado, id_insumo, cantidad_requerida } = datos;
        const pool = await getPool();

        const validacion = await pool.request()
            .input('id_producto_elaborado', sql.Int, id_producto_elaborado)
            .input('id_insumo', sql.Int, id_insumo)
            .query(`
                SELECT id_producto, id_sucursal, tipo, nombre
                FROM Productos
                WHERE id_producto IN (@id_producto_elaborado, @id_insumo)
            `);

        const elaborado = validacion.recordset.find(
            (p) => Number(p.id_producto) === Number(id_producto_elaborado)
        );
        const insumo = validacion.recordset.find(
            (p) => Number(p.id_producto) === Number(id_insumo)
        );

        if (!elaborado) {
            throw new Error(`El producto elaborado con ID ${id_producto_elaborado} no existe.`);
        }
        if (!insumo) {
            throw new Error(`El insumo con ID ${id_insumo} no existe.`);
        }
        if (String(elaborado.tipo).toUpperCase() !== 'ELABORADO') {
            throw new Error(`El producto "${elaborado.nombre}" debe ser de tipo ELABORADO.`);
        }
        if (String(insumo.tipo).toUpperCase() !== 'INSUMO') {
            throw new Error(`El artículo "${insumo.nombre}" debe ser de tipo INSUMO.`);
        }
        if (Number(elaborado.id_sucursal) !== Number(insumo.id_sucursal)) {
            throw new Error(
                `El insumo "${insumo.nombre}" (Sucursal ${insumo.id_sucursal}) y el producto "${elaborado.nombre}" (Sucursal ${elaborado.id_sucursal}) deben pertenecer a la misma sucursal.`
            );
        }

        await pool.request()
            .input('id_producto_elaborado', sql.Int, id_producto_elaborado)
            .input('id_insumo', sql.Int, id_insumo)
            .input('cantidad_requerida', sql.Decimal(12, 3), cantidad_requerida)
            .query(`
                IF EXISTS (
                    SELECT 1 FROM Recetas
                    WHERE id_producto_elaborado = @id_producto_elaborado AND id_insumo = @id_insumo
                )
                    UPDATE Recetas
                    SET cantidad_requerida = @cantidad_requerida
                    WHERE id_producto_elaborado = @id_producto_elaborado AND id_insumo = @id_insumo
                ELSE
                    INSERT INTO Recetas (id_producto_elaborado, id_insumo, cantidad_requerida)
                    VALUES (@id_producto_elaborado, @id_insumo, @cantidad_requerida)
            `);

        return { ok: true };
    }

    // Eliminar un ingrediente de una receta
    async eliminarInsumoReceta(idReceta) {
        const pool = await getPool();
        await pool.request()
            .input('id_receta', sql.Int, idReceta)
            .query('DELETE FROM Recetas WHERE id_receta = @id_receta');

        return { ok: true };
    }
}

module.exports = new Inventariorecetas();
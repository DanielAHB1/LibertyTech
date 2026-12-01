//para conexion al server sql
const { getPool, sql } = require('../config/db');

class Inventariorecetas {

    async descontarporventa(productosVendidos, externalTransaction = null, referenciaVenta = null) {
        const isExternalTx = Boolean(externalTransaction);
        const transaction = externalTransaction || new sql.Transaction(await getPool());

        try {
            if (!isExternalTx) {
                await transaction.begin();
            }

            //funcion para revisa los productos del pedido y cuenta el total que se requiere de cada producto
            //luego verificara que este la cantidad disponible de lo que necesite cada producto
            const descuentosProductos = new Map();
            const descuentosReventa = []; //arreglo que guardara los productos de reventa y se descontaran del stock

            const resumenDescuentos = [];
            //arreglo que guardara el total de los productos que se utilizaron para el pedido y de los que se realizo reventa.
            //(quedan registrados cada uno de los items procesados en la misma venta)

            for (const producto of productosVendidos) {

                const productoId = Number(producto.productoId);

                const cantidadVendida = Number(producto.cantidad);

                //verificara que el id del producto sea un numero entero y que la cantidad vendida sea mayor a cero
                if (!Number.isInteger(productoId) || productoId <= 0 || Number.isNaN(cantidadVendida) || cantidadVendida <= 0) {

                    throw new Error(`Producto de venta invalido: productoId=${producto.productoId}, cantidad=${producto.cantidad}`);
                    //mostrara el error si el id o la cantidad del item en el pedido no son validos
                }

                const reqProducto = new sql.Request(transaction);
                reqProducto.input('productoId', sql.Int, productoId);

                const prodResult = await reqProducto.query(`
                    SELECT id_producto, id_sucursal, nombre, tipo, unidad, costo_unitario, stock_actual, stock_minimo, activo
                    FROM Productos
                    WHERE id_producto = @productoId
                `);

                //confirmara si no se encuentra ningun producto con ese id
                if (prodResult.recordset.length === 0) {
                    //mostrara error si el producto no existe en la tabla de productos
                    throw new Error(`El producto con Id ${productoId} no existe en Productos`);
                }

                const prodBD = prodResult.recordset[0];
                if (prodBD.activo === false || prodBD.activo === 0) {
                    throw new Error(`El producto "${prodBD.nombre}" esta desactivado`);
                }

                const tipoProducto = String(prodBD.tipo || '').toUpperCase();

                if (tipoProducto === 'ELABORADO') {
                    const reqReceta = new sql.Request(transaction);
                    reqReceta.input('idProductoElaborado', sql.Int, prodBD.id_producto);

                    //une la tabla de recetas con la de productos
                    const recetaResult = await reqReceta.query(`
                        SELECT r.id_insumo, r.cantidad_requerida, i.nombre AS insumo_nombre, i.unidad, i.id_sucursal AS insumo_sucursal, i.activo AS insumo_activo
                        FROM Recetas r
                        INNER JOIN Productos i ON i.id_producto = r.id_insumo
                        WHERE r.id_producto_elaborado = @idProductoElaborado
                    `);

                    //verifica que el producto elaborado tenga al menos un ingrediente en su receta
                    if (recetaResult.recordset.length === 0) {

                        throw new Error(`El producto elaborado "${prodBD.nombre}" no tiene una receta registrada`);
                        //muestra error si el producto no tiene receta, debe de tener receta para poder descontar productos del stock
                    }

                    const ingredientesAplicados = []; //guardara el total de los ingredientes aplicados en el producto elaborado

                    //recorre cada ingrediente de la receta del producto
                    for (const ing of recetaResult.recordset) {
                        if (ing.insumo_activo === false || ing.insumo_activo === 0) {
                            throw new Error(`El insumo "${ing.insumo_nombre}" esta desactivado`);
                        }

                        //calcula la cantidad total segun las unidades que se vendieron
                        const totalCantvendida = Number(ing.cantidad_requerida) * cantidadVendida;
                        const acumuladoActual = descuentosProductos.get(ing.id_insumo) || 0;

                        //suma lo acumulado en la funcion map que acumula varios productos que utilizan el mismo insumo
                        descuentosProductos.set(ing.id_insumo, acumuladoActual + totalCantvendida);

                        //agrega ingredientes al arreglo de ingredientes aplicados:
                        ingredientesAplicados.push({
                            insumoId: ing.id_insumo,
                            insumo: ing.insumo_nombre,
                            descontado: totalCantvendida,
                            unidad: ing.unidad
                        });

                    }

                    //agrega el resumen del producto elaborado al arreglo
                    resumenDescuentos.push({
                        productoId: prodBD.id_producto,
                        producto: prodBD.nombre,
                        tipo: 'ELABORADO',
                        cantidadVendida,
                        ingredientesDescontados: ingredientesAplicados
                    });

                } else if (tipoProducto === 'REVENTA') {

                    //si es reventa, lo guardara para descontarlo directamente de su propio stock
                    descuentosReventa.push({
                        productoId: prodBD.id_producto,
                        nombre: prodBD.nombre,
                        cantidadVendida,
                        unidad: prodBD.unidad || 'unidad'
                    });

                    resumenDescuentos.push({
                        //agregara el producto de reventa al resumen general de la venta
                        productoId: prodBD.id_producto,
                        producto: prodBD.nombre,
                        tipo: 'REVENTA',
                        cantidadVendida,
                        descontadoDirecto: cantidadVendida
                    });

                } else {

                    throw new Error(`Tipo de producto no valido ("${prodBD.tipo}") en "${prodBD.nombre}"`);
                    //mostrara un error si no es del tipo elaborado o no es de reventa
                }
            }

            for (const [insumoId, cantidadADescontar] of descuentosProductos.entries()) {

                const reqLeerInsumo = new sql.Request(transaction);
                reqLeerInsumo.input('insumoId', sql.Int, insumoId);

                const insumoActuales = await reqLeerInsumo.query(`
                    SELECT id_producto, id_sucursal, nombre, stock_actual, stock_minimo, unidad
                    FROM Productos WITH (UPDLOCK, ROWLOCK)
                    WHERE id_producto = @insumoId
                `);

                const insumo = insumoActuales.recordset[0];
                if (!insumo) {
                    throw new Error(`El insumo con Id ${insumoId} no existe en Productos`);
                }

                const stockAnterior = Number(insumo.stock_actual);
                const nuevoStock = stockAnterior - cantidadADescontar;

                //Si el nuevo stock queda "negativo", no alcanza la cantidad disponible para realizar el pedido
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

                await this._registrarMovimiento(transaction, {
                    id_sucursal: insumo.id_sucursal,
                    id_producto: insumo.id_producto,
                    tipo_movimiento: 'VENTA',
                    cantidad: cantidadADescontar,
                    stock_anterior: stockAnterior,
                    stock_nuevo: nuevoStock,
                    referencia: referenciaVenta || 'Descuento por venta'
                });
            }

            for (const rev of descuentosReventa) {
                //crea una request dentro de la transaccion para consultar el producto de reventa
                const reqLeerRev = new sql.Request(transaction);
                reqLeerRev.input('productoId', sql.Int, rev.productoId);

                const revActualres = await reqLeerRev.query(`
                    SELECT id_producto, id_sucursal, nombre, stock_actual, stock_minimo, unidad
                    FROM Productos WITH (UPDLOCK, ROWLOCK)
                    WHERE id_producto = @productoId
                `);

                //tomara el registro actual del producto de reventa:
                const prodRev = revActualres.recordset[0];
                if (!prodRev) {
                    throw new Error(`El producto de reventa con Id ${rev.productoId} no existe en Productos`);
                }

                const stockAnterior = Number(prodRev.stock_actual);
                const nuevoStock = stockAnterior - rev.cantidadVendida;

                //si el nuevo stock es menor que cero, mostrara error por falta de stock disponible:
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

                await this._registrarMovimiento(transaction, {
                    id_sucursal: prodRev.id_sucursal,
                    id_producto: prodRev.id_producto,
                    tipo_movimiento: 'VENTA',
                    cantidad: rev.cantidadVendida,
                    stock_anterior: stockAnterior,
                    stock_nuevo: nuevoStock,
                    referencia: referenciaVenta || 'Descuento por venta (reventa)'
                });
            }

            //consulta que productos quedaron con bajo stock minimo
            const alertas = await this.obtenerAlertasStockMinimo(transaction);

            if (!isExternalTx) {
                await transaction.commit();
            }

            //muestra mensaje de inventario actualizado, resumen de descuentos de los productos y alerta de stock minimo
            return {
                mensaje: 'Inventario actualizado correctamente',
                resumenDescuentos,
                alertaStockMinimo: alertas
            };

        } catch (error) {
            //si la transaccion no fue abortada todavia, revertira todos los cambios hechos
            if (!isExternalTx && transaction && !transaction._aborted) {
                try {
                    await transaction.rollback();
                } catch (_) {
                    // evita ocultar el error original si la transaccion ya finalizo
                }
            }

            throw error;
        }
    }

    async _registrarMovimiento(executor, { id_sucursal, id_producto, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, referencia = null }) {
        const reqMov = new sql.Request(executor);
        reqMov.input('id_sucursal', sql.Int, Number(id_sucursal));
        reqMov.input('id_producto', sql.Int, Number(id_producto));
        reqMov.input('tipo_movimiento', sql.NVarChar(20), tipo_movimiento);
        reqMov.input('cantidad', sql.Decimal(12, 3), Number(cantidad));
        reqMov.input('stock_anterior', sql.Decimal(12, 3), Number(stock_anterior));
        reqMov.input('stock_nuevo', sql.Decimal(12, 3), Number(stock_nuevo));
        reqMov.input('referencia', sql.NVarChar(150), referencia);

        await reqMov.query(`
            INSERT INTO Movimientos_Inventario (
                id_sucursal, id_producto, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, referencia
            )
            VALUES (
                @id_sucursal, @id_producto, @tipo_movimiento, @cantidad, @stock_anterior, @stock_nuevo, @referencia
            )
        `);
    }

    async obtenerEstadoInventario(executor = null, idSucursal = null) {
        const pool = executor ? null : await getPool();
        const filtroSucursal = idSucursal !== null && idSucursal !== undefined ? ' AND id_sucursal = @id_sucursal' : '';

        const reqInsumos = executor ? new sql.Request(executor) : new sql.Request(pool);
        if (filtroSucursal) reqInsumos.input('id_sucursal', sql.Int, Number(idSucursal));

        //consulta los insumos activos y marca si estan en alerta de stock minimo
        const insumoRes = await reqInsumos.query(`
            SELECT
                id_producto,
                id_sucursal,
                nombre,
                stock_actual,
                stock_minimo,
                unidad,
                costo_unitario,
                activo,
                CASE WHEN stock_actual <= stock_minimo THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END AS alerta_stock_minimo
            FROM Productos
            WHERE tipo = N'INSUMO' AND activo = 1${filtroSucursal}
            ORDER BY nombre ASC
        `);

        const reqReventa = executor ? new sql.Request(executor) : new sql.Request(pool);
        if (filtroSucursal) reqReventa.input('id_sucursal', sql.Int, Number(idSucursal));

        const reventaRes = await reqReventa.query(`
            SELECT
                id_producto,
                id_sucursal,
                nombre,
                precio,
                stock_actual,
                stock_minimo,
                unidad,
                costo_unitario,
                activo,
                CASE WHEN stock_actual <= stock_minimo THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END AS alerta_stock_minimo
            FROM Productos
            WHERE tipo = N'REVENTA' AND activo = 1${filtroSucursal}
            ORDER BY nombre ASC
        `);

        return {
            insumos: insumoRes.recordset,
            productosReventa: reventaRes.recordset
        };
    }

    async obtenerAlertasStockMinimo(executor = null, idSucursal = null) {
        const pool = executor ? null : await getPool();
        const filtroSucursal = idSucursal !== null && idSucursal !== undefined ? ' AND id_sucursal = @id_sucursal' : '';

        const reqInsumosAlerta = executor ? new sql.Request(executor) : new sql.Request(pool);
        if (filtroSucursal) reqInsumosAlerta.input('id_sucursal', sql.Int, Number(idSucursal));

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
            WHERE tipo = N'INSUMO' AND activo = 1 AND stock_actual <= stock_minimo${filtroSucursal}
        `);

        const reqReventaAlerta = executor ? new sql.Request(executor) : new sql.Request(pool); //funcion que genera la alertas segun el stock
        if (filtroSucursal) reqReventaAlerta.input('id_sucursal', sql.Int, Number(idSucursal));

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
            WHERE tipo = N'REVENTA' AND activo = 1 AND stock_actual <= stock_minimo${filtroSucursal}
        `);

        return [...insumoAlerta.recordset, ...revenaAlerta.recordset];
    }

    async obtenerMovimientosInventario(idSucursal = null) {
        const pool = await getPool();
        const req = pool.request();
        let whereSucursal = '';

        if (idSucursal !== null && idSucursal !== undefined) {
            req.input('id_sucursal', sql.Int, Number(idSucursal));
            whereSucursal = ' WHERE m.id_sucursal = @id_sucursal';
        }

        const result = await req.query(`
            SELECT
                m.id_movimiento,
                m.id_sucursal,
                s.nombre AS sucursal_nombre,
                m.id_producto,
                p.nombre AS producto_nombre,
                p.tipo AS producto_tipo,
                p.unidad,
                m.tipo_movimiento,
                m.cantidad,
                m.stock_anterior,
                m.stock_nuevo,
                m.referencia,
                m.fecha
            FROM Movimientos_Inventario m
            INNER JOIN Productos p ON p.id_producto = m.id_producto
            INNER JOIN Sucursal s ON s.id_sucursal = m.id_sucursal
            ${whereSucursal}
            ORDER BY m.fecha DESC, m.id_movimiento DESC
        `);

        return result.recordset;
    }

    //funcion que registra los insumos nuevos
    async crearInsumo(datos) {
        const { id_sucursal, nombre, unidad, costo_unitario, stock_actual, stock_minimo } = datos;
        if (!nombre || !String(nombre).trim() || !unidad || !String(unidad).trim()) {
            throw new Error('El nombre y la unidad del insumo son obligatorios');
        }

        const pool = await getPool();

        const result = await pool.request()
            .input('id_sucursal', sql.Int, id_sucursal || 1)
            .input('nombre', sql.NVarChar(120), String(nombre).trim())
            .input('unidad', sql.NVarChar(15), String(unidad).trim())
            .input('costo_unitario', sql.Decimal(10, 4), costo_unitario ?? 0)
            .input('stock_actual', sql.Decimal(12, 3), stock_actual ?? 0)
            .input('stock_minimo', sql.Decimal(12, 3), stock_minimo ?? 0)
            .query(`
                INSERT INTO Productos (id_sucursal, nombre, tipo, precio, unidad, costo_unitario, stock_actual, stock_minimo, activo)
                OUTPUT INSERTED.*
                VALUES (@id_sucursal, @nombre, N'INSUMO', 0.00, @unidad, @costo_unitario, @stock_actual, @stock_minimo, 1)
            `);

        return result.recordset[0];
    }

    //funcion para listar los productos elaborados del menu:
    async obtenerProductosElaborados(idSucursal = null) {
        const pool = await getPool();
        const req = pool.request();
        let filtroSucursal = '';

        if (idSucursal !== null && idSucursal !== undefined) {
            req.input('id_sucursal', sql.Int, Number(idSucursal));
            filtroSucursal = ' AND id_sucursal = @id_sucursal';
        }

        const result = await req.query(`
            SELECT id_producto, id_sucursal, nombre, precio, unidad, costo_unitario, stock_actual, stock_minimo, activo
            FROM Productos
            WHERE tipo = N'ELABORADO' AND activo = 1${filtroSucursal}
            ORDER BY id_producto ASC
        `);

        return result.recordset;
    }

    async crearProductoCatalogo(datos) {
        const { id_sucursal, nombre, tipo, precio, unidad, costo_unitario, stock_actual, stock_minimo } = datos;
        const tipoNormalizado = String(tipo || '').toUpperCase();

        if (!['ELABORADO', 'REVENTA'].includes(tipoNormalizado)) {
            throw new Error('El tipo de producto debe ser ELABORADO o REVENTA');
        }
        if (!nombre || !String(nombre).trim()) {
            throw new Error('El nombre del producto es obligatorio');
        }

        const pool = await getPool();
        const result = await pool.request()
            .input('id_sucursal', sql.Int, id_sucursal || 1)
            .input('nombre', sql.NVarChar(120), String(nombre).trim())
            .input('tipo', sql.NVarChar(15), tipoNormalizado)
            .input('precio', sql.Decimal(10, 2), precio ?? 0)
            .input('unidad', sql.NVarChar(15), unidad ? String(unidad).trim() : 'unidad')
            .input('costo_unitario', sql.Decimal(10, 4), costo_unitario ?? 0)
            .input('stock_actual', sql.Decimal(12, 3), stock_actual ?? 0)
            .input('stock_minimo', sql.Decimal(12, 3), stock_minimo ?? 0)
            .query(`
                INSERT INTO Productos (id_sucursal, nombre, tipo, precio, unidad, costo_unitario, stock_actual, stock_minimo, activo)
                OUTPUT INSERTED.*
                VALUES (@id_sucursal, @nombre, @tipo, @precio, @unidad, @costo_unitario, @stock_actual, @stock_minimo, 1)
            `);

        return result.recordset[0];
    }

    async actualizarProducto(idProducto, datos) {
        const id = Number(idProducto);
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error('ID de producto invalido');
        }

        const pool = await getPool();
        const actualRes = await pool.request()
            .input('id_producto', sql.Int, id)
            .query(`SELECT * FROM Productos WHERE id_producto = @id_producto`);

        if (actualRes.recordset.length === 0) {
            throw new Error(`El producto con Id ${id} no existe`);
        }

        const actual = actualRes.recordset[0];
        const nombre = datos.nombre !== undefined ? String(datos.nombre).trim() : actual.nombre;
        if (!nombre) {
            throw new Error('El nombre del producto no puede quedar vacio');
        }

        const result = await pool.request()
            .input('id_producto', sql.Int, id)
            .input('nombre', sql.NVarChar(120), nombre)
            .input('precio', sql.Decimal(10, 2), datos.precio ?? actual.precio)
            .input('unidad', sql.NVarChar(15), datos.unidad ? String(datos.unidad).trim() : actual.unidad)
            .input('costo_unitario', sql.Decimal(10, 4), datos.costo_unitario ?? actual.costo_unitario)
            .input('stock_minimo', sql.Decimal(12, 3), datos.stock_minimo ?? actual.stock_minimo)
            .query(`
                UPDATE Productos
                SET nombre = @nombre,
                    precio = @precio,
                    unidad = @unidad,
                    costo_unitario = @costo_unitario,
                    stock_minimo = @stock_minimo
                OUTPUT INSERTED.*
                WHERE id_producto = @id_producto
            `);

        return result.recordset[0];
    }

    async desactivarProducto(idProducto) {
        const id = Number(idProducto);
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error('ID de producto invalido');
        }

        const pool = await getPool();
        const result = await pool.request()
            .input('id_producto', sql.Int, id)
            .query(`
                UPDATE Productos
                SET activo = 0
                OUTPUT INSERTED.*
                WHERE id_producto = @id_producto
            `);

        if (result.recordset.length === 0) {
            throw new Error(`El producto con Id ${id} no existe`);
        }

        return result.recordset[0];
    }

    //para consultar los ingredientes de una receta por id de los productos elaborados:

    async obtenerReceta(idProducto) {
        const pool = await getPool();
        const result = await pool.request()
            .input('id_producto', sql.Int, idProducto)
            .query(`
                SELECT r.id_receta, r.id_producto_elaborado, r.id_insumo, r.cantidad_requerida, p.nombre, p.unidad
                FROM Recetas r
                INNER JOIN Productos p ON r.id_insumo = p.id_producto
                WHERE r.id_producto_elaborado = @id_producto AND p.activo = 1
            `);

        return result.recordset;
    }

    //asociar o actualizar un insumo dentro de una receta:

    async guardarInsumoreceta(datos) {
        const { id_producto_elaborado, id_insumo, cantidad_requerida } = datos;
        const idElaborado = Number(id_producto_elaborado);
        const idInsumo = Number(id_insumo);
        const cantidad = Number(cantidad_requerida);

        if (!Number.isInteger(idElaborado) || idElaborado <= 0 || !Number.isInteger(idInsumo) || idInsumo <= 0 || Number.isNaN(cantidad) || cantidad <= 0) {
            throw new Error('Datos de receta invalidos: verifica producto elaborado, insumo y cantidad requerida (> 0)');
        }

        const pool = await getPool();

        const prodCheck = await pool.request()
            .input('idElaborado', sql.Int, idElaborado)
            .input('idInsumo', sql.Int, idInsumo)
            .query(`
                SELECT id_producto, id_sucursal, nombre, tipo, activo
                FROM Productos
                WHERE id_producto IN (@idElaborado, @idInsumo)
            `);

        const elaborado = prodCheck.recordset.find((p) => p.id_producto === idElaborado);
        const insumo = prodCheck.recordset.find((p) => p.id_producto === idInsumo);

        if (!elaborado) {
            throw new Error(`El producto elaborado con Id ${idElaborado} no existe`);
        }
        if (!insumo) {
            throw new Error(`El insumo con Id ${idInsumo} no existe`);
        }
        if (elaborado.activo === false || elaborado.activo === 0 || insumo.activo === false || insumo.activo === 0) {
            throw new Error('No se puede asociar un producto desactivado a la receta');
        }
        if (String(elaborado.tipo).toUpperCase() !== 'ELABORADO') {
            throw new Error(`El producto "${elaborado.nombre}" debe ser de tipo ELABORADO`);
        }
        if (String(insumo.tipo).toUpperCase() !== 'INSUMO') {
            throw new Error(`El ingrediente "${insumo.nombre}" debe ser de tipo INSUMO`);
        }
        if (elaborado.id_sucursal !== insumo.id_sucursal) {
            throw new Error('El producto elaborado y el insumo deben pertenecer a la misma sucursal');
        }

        await pool.request()
            .input('id_producto_elaborado', sql.Int, idElaborado)
            .input('id_insumo', sql.Int, idInsumo)
            .input('cantidad_requerida', sql.Decimal(10, 3), cantidad)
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

    //para eliminar un ingrediente de una receta:
    async eliminarInsumoReceta(idReceta) {
        const id = Number(idReceta);
        if (!Number.isInteger(id) || id <= 0) {
            throw new Error('ID de receta invalido');
        }

        const pool = await getPool();
        await pool.request()
            .input('id_receta', sql.Int, id)
            .query('DELETE FROM Recetas WHERE id_receta = @id_receta');

        return { ok: true };

    }

}

module.exports = new Inventariorecetas(); //instancia de inventario para usarla en otros archivos
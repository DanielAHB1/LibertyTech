const { getPool, sql } = require('../config/db');
const Inventariorecetas = require('./Inventariorecetas');

class ComprasyProveedores {
    async registrarCompra(datosCompra) {
        const {
            id_proveedor,
            id_sucursal = 1,
            numero_factura,
            fecha_compra,
            dias_credito,
            estado_pago = 'PENDIENTE',
            items
        } = datosCompra;

        const sucursalId = Number(id_sucursal);
        if (!Number.isInteger(sucursalId) || sucursalId <= 0) {
            throw new Error('El "id_sucursal" debe ser un número entero válido');
        }

        if (!id_proveedor || !numero_factura || !Array.isArray(items) || items.length === 0) {
            throw new Error('Datos de compra invalidos: se requiere "id_proveedor", "numero_factura" y al menos un item en "items"');
        }

        const estadoNormalizado = String(estado_pago).toUpperCase();
        if (!['PENDIENTE', 'PAGADA'].includes(estadoNormalizado)) {
            throw new Error('Estado de pago invalido: debe de ser PENDIENTE O PAGADA');
        }

        const pool = await getPool();
        const transaction = new sql.Transaction(pool);
        let txStarted = false;

        try {
            await transaction.begin();
            txStarted = true;

            const reqProv = new sql.Request(transaction);
            reqProv.input('id_proveedor', sql.Int, Number(id_proveedor));
            const provResult = await reqProv.query(`
                SELECT id_proveedor, empresa, dias_credito
                FROM Proveedores
                WHERE id_proveedor = @id_proveedor
            `);

            if (provResult.recordset.length === 0) {
                throw new Error(`El proveedor con Id ${id_proveedor} no existe`);
            }

            const proveedor = provResult.recordset[0];
            let montoTotal = 0;
            const itemsNormalizados = [];

            for (const item of items) {
                const productoId = Number(item.id_producto ?? item.id_insumo ?? item.productoId);
                const cantidad = Number(item.cantidad);
                const costoUnitario = Number(Number(item.costo_unitario ?? item.costoUnitario).toFixed(4));

                if (
                    !Number.isInteger(productoId) || productoId <= 0 ||
                    Number.isNaN(cantidad) || cantidad <= 0 ||
                    Number.isNaN(costoUnitario) || costoUnitario < 0
                ) {
                    throw crearError(`Item de compra inválido: productoId=${productoId}, cantidad=${cantidad}, costo=${costoUnitario}`, 400);
                }

                const subtotal = Number((cantidad * costoUnitario).toFixed(2));
                montoTotal = Number((montoTotal + subtotal).toFixed(2));

                itemsNormalizados.push({
                    productoId,
                    cantidad,
                    costoUnitario,
                    subtotal
                });
            }

            const fechaEmision = fecha_compra ? new Date(fecha_compra) : new Date();
            const creditoDias = dias_credito !== undefined && dias_credito !== ''
                ? Number(dias_credito)
                : Number(proveedor.dias_credito || 0);
            const fechaVencimiento = new Date(fechaEmision);
            fechaVencimiento.setDate(fechaVencimiento.getDate() + (Number.isNaN(creditoDias) ? 0 : creditoDias));

            const reqCompra = new sql.Request(transaction);
            reqCompra.input('id_sucursal', sql.Int, sucursalId);
            reqCompra.input('numero_factura', sql.NVarChar(50), String(numero_factura).trim());
            reqCompra.input('fecha_compra', sql.Date, fechaEmision);
            reqCompra.input('fecha_vencimiento', sql.Date, fechaVencimiento);
            reqCompra.input('estado_pago', sql.NVarChar(15), estadoNormalizado);
            reqCompra.input('total', sql.Decimal(10, 2), montoTotal);

            // Nota: si tu tabla Compras aún no tiene columna id_sucursal, quita id_sucursal de este INSERT
            const compraInsert = await reqCompra.query(`
                INSERT INTO Compras (id_sucursal, numero_factura, fecha_compra, fecha_vencimiento, estado_pago, total)
                OUTPUT INSERTED.*
                VALUES (@id_sucursal, @numero_factura, @fecha_compra, @fecha_vencimiento, @estado_pago, @total)
            `);

            const compraCreada = compraInsert.recordset[0];

            const reqRelacion = new sql.Request(transaction);
            reqRelacion.input('id_proveedor', sql.Int, Number(id_proveedor));
            reqRelacion.input('id_compra', sql.Int, compraCreada.id_compra);

            await reqRelacion.query(`
                INSERT INTO Proveedor_Compras (id_proveedor, id_compra)
                VALUES (@id_proveedor, @id_compra)
            `);

            // Guarda el detalle histórico de cada línea de la factura si existe tabla Detalle_Compras
            for (const det of itemsNormalizados) {
                const reqDet = new sql.Request(transaction);
                reqDet.input('id_compra', sql.Int, compraCreada.id_compra);
                reqDet.input('id_producto', sql.Int, det.productoId);
                reqDet.input('cantidad', sql.Decimal(12, 3), det.cantidad);
                reqDet.input('costo_unitario', sql.Decimal(10, 4), det.costoUnitario);
                reqDet.input('subtotal', sql.Decimal(10, 2), det.subtotal);

                await reqDet.query(`
                    IF OBJECT_ID(N'Detalle_Compras', N'U') IS NOT NULL
                    BEGIN
                        INSERT INTO Detalle_Compras (id_compra, id_producto, cantidad, costo_unitario, subtotal)
                        VALUES (@id_compra, @id_producto, @cantidad, @costo_unitario, @subtotal)
                    END
                `);
            }

            const resultadoInventario = await this.sumarInventarioEnTransaccion(
                itemsNormalizados,
                sucursalId,
                compraCreada.id_compra,
                compraCreada.numero_factura,
                transaction
            );

            await transaction.commit();

            return {
                mensaje: 'Compra registrada e inventario actualizado correctamente',
                proveedor: {
                    id_proveedor: proveedor.id_proveedor,
                    empresa: proveedor.empresa
                },
                compra: {
                    ...compraCreada,
                    id_sucursal: compraCreada.id_sucursal ?? sucursalId,
                    detalle: itemsNormalizados
                },
                inventario: resultadoInventario
            };
        } catch (error) {
            if (txStarted) {
                try {
                    await transaction.rollback();
                } catch (_) {
                    // conserva el error original
                }
            }
            throw error;
        }
    }

    async sumarInventarioEnTransaccion(itemsNormalizados, idSucursal, idCompra, numeroFactura, transaction) {
        const actualizados = [];

        for (const item of itemsNormalizados) {
            const reqLeer = new sql.Request(transaction);
            reqLeer.input('productoId', sql.Int, item.productoId);

            const prodRes = await reqLeer.query(`
                SELECT id_producto, id_sucursal, nombre, tipo, stock_actual, unidad, activo
                FROM Productos WITH (UPDLOCK, ROWLOCK)
                WHERE id_producto = @productoId
            `);

            if (prodRes.recordset.length === 0) {
                throw crearError(`El producto con Id ${item.productoId} no existe en Productos`, 404);
            }

            const prodActual = prodRes.recordset[0];
            if (prodActual.activo === false || prodActual.activo === 0) {
                throw new Error(`El producto "${prodActual.nombre}" esta desactivado y no puede comprarse`);
            }

            const tipoNorm = String(prodActual.tipo || '').toUpperCase();
            if (!['INSUMO', 'REVENTA'].includes(tipoNorm)) {
                throw new Error(`Solo se pueden comprar insumos o productos de reventa activos. "${prodActual.nombre}" es de tipo "${prodActual.tipo}"`);
            }

            if (idSucursal && prodActual.id_sucursal && Number(prodActual.id_sucursal) !== Number(idSucursal)) {
                throw new Error(`El producto "${prodActual.nombre}" pertenece a otra sucursal`);
            }

            const stockAnterior = Number(prodActual.stock_actual);
            const nuevoStock = Number((stockAnterior + item.cantidad).toFixed(3));
            const sucursalMovimiento = prodActual.id_sucursal ?? idSucursal;

            const reqUpdate = new sql.Request(transaction);
            reqUpdate.input('nuevoStock', sql.Decimal(12, 3), nuevoStock);
            reqUpdate.input('costoUnitario', sql.Decimal(10, 4), item.costoUnitario);
            reqUpdate.input('idCompra', sql.Int, idCompra);
            reqUpdate.input('productoId', sql.Int, item.productoId);

            await reqUpdate.query(`
                UPDATE Productos
                SET stock_actual = @nuevoStock,
                    costo_unitario = @costoUnitario,
                    id_compra = @idCompra
                WHERE id_producto = @productoId
            `);

            if (typeof Inventariorecetas._registrarMovimiento === 'function') {
                await Inventariorecetas._registrarMovimiento(transaction, {
                    id_sucursal: sucursalMovimiento,
                    id_producto: item.productoId,
                    tipo_movimiento: 'COMPRA',
                    cantidad: item.cantidad,
                    stock_anterior: stockAnterior,
                    stock_nuevo: nuevoStock,
                    referencia: `Compra #${idCompra} (Factura ${numeroFactura})`
                });
            }

            actualizados.push({
                productoId: item.productoId,
                nombre: prodActual.nombre,
                tipo: tipoNorm,
                cantidadSumada: item.cantidad,
                stockAnterior,
                nuevoStock,
                unidad: prodActual.unidad
            });
        }

        const alertas = typeof Inventariorecetas.obtenerAlertasStockMinimo === 'function'
            ? await Inventariorecetas.obtenerAlertasStockMinimo(transaction, idSucursal)
            : [];

        return {
            id_sucursal: idSucursal,
            itemsActualizados: actualizados,
            alertaStockMinimo: alertas
        };
    }

    async listarCompras() {
        const pool = await getPool();
        const result = await pool.request().query(`
            SELECT
                c.id_compra,
                c.numero_factura,
                c.fecha_compra,
                c.fecha_vencimiento,
                c.estado_pago,
                c.total,
                p.id_proveedor,
                p.empresa AS proveedor_empresa,
                p.nit AS proveedor_nit
            FROM Compras c
            LEFT JOIN Proveedor_Compras pc ON pc.id_compra = c.id_compra
            LEFT JOIN Proveedores p ON p.id_proveedor = pc.id_proveedor
            ORDER BY c.id_compra DESC
        `);
        return result.recordset;
    }

    async listarCuentasPorPagar() {
        const pool = await getPool();
        const result = await pool.request().query(`
            SELECT
                c.id_compra,
                c.numero_factura,
                c.fecha_compra,
                c.fecha_vencimiento,
                c.estado_pago,
                c.total AS monto_pendiente,
                p.id_proveedor,
                p.empresa AS proveedor_empresa,
                p.telefono AS proveedor_telefono,
                p.dias_credito
            FROM Compras c
            LEFT JOIN Proveedor_Compras pc ON pc.id_compra = c.id_compra
            LEFT JOIN Proveedores p ON p.id_proveedor = pc.id_proveedor
            WHERE c.estado_pago = N'PENDIENTE'
            ORDER BY c.fecha_vencimiento ASC, c.id_compra DESC
        `);
        return result.recordset;
    }

    async marcarCompraPagada(idCompra) {
        const compraId = Number(idCompra);
        if (!Number.isInteger(compraId) || compraId <= 0) {
            throw crearError('El id_compra debe ser un número entero válido', 400);
        }

        const pool = await getPool();
        const result = await pool.request()
            .input('id_compra', sql.Int, compraId)
            .query(`
                UPDATE Compras
                SET estado_pago = N'PAGADA'
                OUTPUT INSERTED.*
                WHERE id_compra = @id_compra
            `);

        if (result.recordset.length === 0) {
            throw crearError(`La compra con Id ${compraId} no existe`, 404);
        }

        return result.recordset[0];
    }

    async listarProveedores() {
        const pool = await getPool();
        const result = await pool.request().query(`
            SELECT id_proveedor, empresa, telefono, nrc, nit, dias_credito
            FROM Proveedores
            ORDER BY id_proveedor DESC
        `);
        return result.recordset;
    }

    async crearProveedor(datosProveedor) {
        const { empresa, telefono = null, nrc = null, nit, dias_credito = 0 } = datosProveedor;

        if (!empresa || !nit) {
            throw crearError('Los campos "empresa" y "nit" son obligatorios para registrar un proveedor', 400);
        }

        // Valida días de crédito
        const diasNum = Number(dias_credito ?? 0);
        if (!Number.isInteger(diasNum) || diasNum < 0) {
            throw crearError('Los "dias_credito" deben ser un número entero mayor o igual a 0', 400);
        }

        const pool = await getPool();
        const result = await pool.request()
            .input('empresa', sql.NVarChar(150), String(empresa).trim())
            .input('telefono', sql.NVarChar(20), telefono || null)
            .input('nrc', sql.NVarChar(20), nrc || null)
            .input('nit', sql.NVarChar(17), String(nit).trim())
            .input('dias_credito', sql.Int, diasNum)
            .query(`
                INSERT INTO Proveedores (empresa, telefono, nrc, nit, dias_credito)
                OUTPUT INSERTED.*
                VALUES (@empresa, @telefono, @nrc, @nit, @dias_credito)
            `);

        return result.recordset[0];
    }

    async actualizarProveedor(idProveedor, datosProveedor) {
        const provId = Number(idProveedor);
        if (!Number.isInteger(provId) || provId <= 0) {
            throw crearError('El id_proveedor debe ser un número entero válido', 400);
        }

        const { empresa, telefono = null, nrc = null, nit, dias_credito = 0 } = datosProveedor;
        if (!empresa || !nit) {
            throw crearError('Los campos "empresa" y "nit" son obligatorios para actualizar un proveedor', 400);
        }

        // Valida días de crédito
        const diasNum = Number(dias_credito ?? 0);
        if (!Number.isInteger(diasNum) || diasNum < 0) {
            throw crearError('Los "dias_credito" deben ser un número entero mayor o igual a 0', 400);
        }

        const pool = await getPool();
        const result = await pool.request()
            .input('id_proveedor', sql.Int, provId)
            .input('empresa', sql.NVarChar(150), String(empresa).trim())
            .input('telefono', sql.NVarChar(20), telefono || null)
            .input('nrc', sql.NVarChar(20), nrc || null)
            .input('nit', sql.NVarChar(17), String(nit).trim())
            .input('dias_credito', sql.Int, diasNum)
            .query(`
                UPDATE Proveedores
                SET empresa = @empresa,
                    telefono = @telefono,
                    nrc = @nrc,
                    nit = @nit,
                    dias_credito = @dias_credito
                OUTPUT INSERTED.*
                WHERE id_proveedor = @id_proveedor
            `);

        if (result.recordset.length === 0) {
            throw crearError(`El proveedor con Id ${provId} no existe`, 404);
        }

        return result.recordset[0];
    }

    async eliminarProveedor(idProveedor) {
        const provId = Number(idProveedor);
        if (!Number.isInteger(provId) || provId <= 0) {
            throw crearError('El id_proveedor debe ser un número entero válido', 400);
        }

        const pool = await getPool();

        const comprasProv = await pool.request()
            .input('id_proveedor', sql.Int, provId)
            .query(`
                SELECT COUNT(*) AS total_compras
                FROM Proveedor_Compras
                WHERE id_proveedor = @id_proveedor
            `);

        if (Number(comprasProv.recordset[0].total_compras) > 0) {
            throw crearError('No se puede eliminar el proveedor porque tiene compras registradas', 409);
        }

        const result = await pool.request()
            .input('id_proveedor', sql.Int, provId)
            .query(`
                DELETE FROM Proveedores
                OUTPUT DELETED.*
                WHERE id_proveedor = @id_proveedor
            `);

        if (result.recordset.length === 0) {
            throw crearError(`El proveedor con Id ${provId} no existe`, 404);
        }

        return { eliminado: true, proveedor: result.recordset[0] };
    }
}

module.exports = new ComprasyProveedores();
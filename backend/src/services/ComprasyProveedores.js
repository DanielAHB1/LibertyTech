const { getPool, sql} = require('../config/db');
const Inventariorecetas = require('./Inventariorecetas');

// Helper para devolver códigos HTTP claros (400/404/409) en validaciones
function crearError(mensaje, statusCode = 400) {
    const err = new Error(mensaje);
    err.statusCode = statusCode;
    return err;
}

class ComprasyProveedores{

    //para registrar una compra completa dentro de una sola transaccion (compra, detalle de compra, inventario y cuenta total por pagar)
    async registrarCompra(datosCompra){

        //
        const{
            id_proveedor,
            id_sucursal = 1, 
            numero_factura,
            fecha_compra,
            dias_credito,
            estado_pago = 'PENDIENTE',
            items
        } = datosCompra;
        
        //condicional para validar que haya al menos un producto
        if(!id_proveedor || !numero_factura || !Array.isArray(items) || items.length === 0) {
            throw crearError('Datos de compra invalidos: se requiere "id_proveedor", "numero_factura" y al menos un item en "items"', 400); 
        }

        //valida que estado_pago cumpla con el check de la tabla compras
        const estadoNormalizado = String(estado_pago).toLocaleUpperCase();
        if(!['PENDIENTE', 'PAGADA'].includes(estadoNormalizado)){
            throw crearError('Estado de pago invalido: debe de ser PENDIENTE O PAGADA', 400); 
        }

        // para validar la fecha de compra y días de crédito
        const fechaEmisionValidacion = fecha_compra ? new Date(fecha_compra) : new Date();
        if (Number.isNaN(fechaEmisionValidacion.getTime())) {
            throw crearError('La "fecha_compra" proporcionada no es válida', 400);
        }
        if (dias_credito !== undefined && dias_credito !== null && dias_credito !== '') {
            const diasNum = Number(dias_credito);
            if (!Number.isInteger(diasNum) || diasNum < 0) {
                throw crearError('Los "dias_credito" deben ser un número entero mayor o igual a 0', 400);
            }
        }

        //abre una transaccion explicita:
        const pool = await getPool();
        const transaction = new sql.Transaction(pool); // [CORREGIDO] sql.Transaction con T mayúscula

        try {
            await transaction.begin();

            //funcion para verificar que el proveedor exista y lee sus dias de dias_credito
            const reqProv = new sql.Request(transaction);
            reqProv.input('id_proveedor', sql.Int, Number(id_proveedor));
            const provResult = await reqProv.query(`
                SELECT id_proveedor, empresa, dias_credito
                FROM proveedores
                WHERE id_proveedor = @id_proveedor
                `);

                if(provResult.recordset.length === 0){
                    throw crearError(`El proveedor con Id ${id_proveedor} no existe`, 404);
                }

                const proveedor = provResult.recordset[0];

                // Para evitar registrar repetidamente la misma factura del mismo proveedor
                const facturaLimpia = String(numero_factura).trim();
                const reqDup = new sql.Request(transaction);
                reqDup.input('id_proveedor', sql.Int, Number(id_proveedor));
                reqDup.input('numero_factura', sql.NVarChar(50), facturaLimpia);
                const dupResult = await reqDup.query(`
                    SELECT c.id_compra
                    FROM Compras c
                    INNER JOIN Proveedor_Compras pc ON pc.id_compra = c.id_compra
                    WHERE pc.id_proveedor = @id_proveedor
                      AND c.numero_factura = @numero_factura
                `);
                if (dupResult.recordset.length > 0) {
                    throw crearError(`La factura "${facturaLimpia}" ya fue registrada para este proveedor`, 409);
                }

                let montoTotal = 0;
                const itemsNormalizados = [];

                //valida cada renglon y calcula los subtotales y totales en el backend
                for(const item of items){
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

            //calcula la fecha de cimpra y vencimiento (para seguimiento de la cuenta por pagar):
            const fechaEmision = fecha_compra ? new Date(fecha_compra) : new Date();
            const creditoDias = dias_credito !== undefined && dias_credito !== ''
            ? Number(dias_credito)
            : Number(proveedor.dias_credito || 0);
            const fechaVencimiento = new Date(fechaEmision);
            fechaVencimiento.setDate(fechaVencimiento.getDate() + (Number.isNaN(creditoDias) ? 0 : creditoDias));

            // Inserta los encabezados (proveedores, numero de factura, cuando se hizo la compra, etc) de la compra y recupera la fila creada
            const reqCompra = new sql.Request(transaction);
            reqCompra.input('numero_factura', sql.NVarChar(50), facturaLimpia);
            reqCompra.input('fecha_compra', sql.Date, fechaEmision);
            reqCompra.input('fecha_vencimiento', sql.Date, fechaVencimiento);
            reqCompra.input('estado_pago', sql.NVarChar(15), estadoNormalizado);
            reqCompra.input('total', sql.Decimal(10, 2), montoTotal);

            const compraInsert = await reqCompra.query(`
                INSERT INTO Compras (numero_factura, fecha_compra, fecha_vencimiento, estado_pago, total)
                OUTPUT INSERTED.*
                VALUES (@numero_factura, @fecha_compra, @fecha_vencimiento, @estado_pago, @total)
            `);

            const compraCreada = compraInsert.recordset[0];

        //registra la relacion entre el proveedor realiza una venta y la compra que se realiza, en la tabla proveedor_compras
        const reqRelacion = new sql.Request(transaction);
        reqRelacion.input('id_proveedor', sql.Int, Number(id_proveedor));
        reqRelacion.input('id_compra', sql.Int, compraCreada.id_compra);

        await reqRelacion.query(`
                INSERT INTO Proveedor_Compras (id_proveedor, id_compra)
                VALUES (@id_proveedor, @id_compra)
            `);

        // Suma existencias en Productos dentro de la misma transacción 
        //(se suma al stock actual para reabastecer a lo que este disponible)

            const resultadoInventario = await this.sumarInventarioEnTransaccion(
                itemsNormalizados,
                Number(id_sucursal),
                compraCreada.id_compra,
                transaction
            );

            // Confirma todo si no hubo ningún error al realizar la transaccion
            await transaction.commit();

            return {
                mensaje: 'Compra registrada e inventario actualizado correctamente',
                proveedor: {
                    id_proveedor: proveedor.id_proveedor,
                    empresa: proveedor.empresa
                },
                compra: compraCreada,
                inventario: resultadoInventario
            };

        } catch (error) {
            // Revierte todos los cambios si ocurre cualquier fallo al insertarlos
            if (transaction._aborted === false) {
                await transaction.rollback();
            }
            throw error;
        }
    }

    // Suma existencias en Productos si se cumple la condicion en inventariorecetas y se actualiza el stock y lo muuestra
    async sumarInventarioEnTransaccion(itemsNormalizados, idSucursal, idCompra, transaction) {
        if (typeof Inventariorecetas.aumentarPorCompra === 'function') {
            return await Inventariorecetas.aumentarPorCompra(itemsNormalizados, transaction, {
                idSucursal,
                idCompra
            });
        }

        const actualizados = [];

        for (const item of itemsNormalizados) {
            const reqLeer = new sql.Request(transaction);
            reqLeer.input('productoId', sql.Int, item.productoId);

            // Bloquea la fila mientras se calcula y actualiza el nuevo stock
            const prodRes = await reqLeer.query(`
                SELECT id_producto, nombre, tipo, stock_actual, unidad, id_sucursal
                FROM Productos WITH (UPDLOCK, ROWLOCK) 
                WHERE id_producto = @productoId
            `);

            if (prodRes.recordset.length === 0) {
                throw crearError(`El producto con Id ${item.productoId} no existe en Productos`, 404);
            }

            const prodActual = prodRes.recordset[0];

            // Para comprobar que el insumo/producto pertenezca a la sucursal de la compra
            if (Number(prodActual.id_sucursal) !== Number(idSucursal)) {
                throw crearError(
                    `El producto "${prodActual.nombre}" (Id ${item.productoId}) no pertenece a la sucursal ${idSucursal}`,
                    400
                );
            }

            const nuevoStock = Number((Number(prodActual.stock_actual) + item.cantidad).toFixed(3));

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

            actualizados.push({
                productoId: item.productoId,
                nombre: prodActual.nombre,
                tipo: prodActual.tipo,
                cantidadSumada: item.cantidad,
                costoUnitario: item.costoUnitario,
                subtotal: item.subtotal,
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

    // Lista el historial de compras con información del proveedor en especifico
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

    // Lista las cuentas por pagar (compras que estan en PENDIENTE)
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

    // Actualiza el estado de pago de una compra a PAGADA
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

    // CRUD de proveedores: crea, consulta, acutaliza y elimina proveedores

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

        // Verifica si el proveedor tiene compras asociadas para evitar error de llave foránea y conservar historial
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
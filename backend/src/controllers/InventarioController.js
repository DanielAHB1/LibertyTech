const Inventariorecetas = require('../services/Inventariorecetas');

class InventarioController {

    async consultarEstado(req, res) {
        try {
            const idSucursal = req.query.id_sucursal ? Number(req.query.id_sucursal) : null;
            if (req.query.id_sucursal && (!Number.isInteger(idSucursal) || idSucursal <= 0)) {
                return res.status(400).json({ ok: false, mensaje: 'id_sucursal debe ser un entero positivo' });
            }

            const estado = await Inventariorecetas.obtenerEstadoInventario(null, idSucursal);
            const alertas = await Inventariorecetas.obtenerAlertasStockMinimo(null, idSucursal);

            return res.status(200).json({
                ok: true,
                ...estado,
                alertasStockMinimo: alertas
            });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al consultar el inventario',
                detalle: error.message
            });
        }
    }

    async consultarAlertas(req, res) {
        try {
            const idSucursal = req.query.id_sucursal ? Number(req.query.id_sucursal) : null;
            if (req.query.id_sucursal && (!Number.isInteger(idSucursal) || idSucursal <= 0)) {
                return res.status(400).json({ ok: false, mensaje: 'id_sucursal debe ser un entero positivo' });
            }
            const alertasStockMinimo = await Inventariorecetas.obtenerAlertasStockMinimo(null, idSucursal);
            return res.status(200).json({ ok: true, alertasStockMinimo });
        } catch (error) {
            return res.status(500).json({ ok: false, mensaje: 'Error al consultar alertas', detalle: error.message });
        }
    }

    async consultarMovimientos(req, res) {
        try {
            const idSucursal = req.query.id_sucursal ? Number(req.query.id_sucursal) : null;
            if (req.query.id_sucursal && (!Number.isInteger(idSucursal) || idSucursal <= 0)) {
                return res.status(400).json({ ok: false, mensaje: 'id_sucursal debe ser un entero positivo' });
            }

            const movimientos = await Inventariorecetas.obtenerMovimientosInventario(idSucursal);
            return res.status(200).json({ ok: true, movimientos });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al consultar el historial de movimientos',
                detalle: error.message
            });
        }
    }

    async descontarVenta(req, res) {
        try {
            const { productosVendidos, referencia } = req.body;
            if (!Array.isArray(productosVendidos) || productosVendidos.length === 0) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'Debes enviar una lista de "productosVendidos"'
                });
            }

            const resultado = await Inventariorecetas.descontarporventa(
                productosVendidos,
                null,
                referencia || 'Salida directa desde inventario'
            );
            return res.status(200).json({ ok: true, ...resultado });
        } catch (error) {
            const msm = error.message || 'Error procesando el descuento';
            const esErrorValidacion =
                msm.includes('invalido') ||
                msm.includes('no existe') ||
                msm.includes('desactivado') ||
                msm.includes('no tiene una receta') ||
                msm.includes('Tipo de producto no valido') ||
                msm.includes('Stock insuficiente') ||
                msm.includes('otra sucursal') ||
                msm.includes('de tipo INSUMO');

            return res.status(esErrorValidacion ? 400 : 500).json({
                ok: false,
                mensaje: msm
            });
        }
    }

    async crearInsumo(req, res) {
        try {
            const { nombre, unidad, costo_unitario = 0, stock_actual = 0, stock_minimo = 0 } = req.body;
            if (!nombre || !unidad) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'Los campos "nombre" y "unidad" son obligatorios para poder registrar un insumo'
                });
            }

            const valores = [costo_unitario, stock_actual, stock_minimo].map(Number);
            if (valores.some((v) => !Number.isFinite(v) || v < 0)) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'Costo unitario, stock actual y stock mínimo deben ser números finitos mayores o iguales a 0.'
                });
            }

            const insumoCreado = await Inventariorecetas.crearInsumo(req.body);
            return res.status(201).json({ ok: true, insumo: insumoCreado });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al registrar el insumo',
                detalle: error.message
            });
        }
    }

    async obtenerProductosElaborados(req, res) {
        try {
            const idSucursal = req.query.id_sucursal ? Number(req.query.id_sucursal) : null;
            if (req.query.id_sucursal && (!Number.isInteger(idSucursal) || idSucursal <= 0)) {
                return res.status(400).json({ ok: false, mensaje: 'id_sucursal debe ser un entero positivo' });
            }

            const productos = await Inventariorecetas.obtenerProductosElaborados(idSucursal);
            return res.status(200).json({ ok: true, elaborados: productos });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al obtener productos elaborados',
                detalle: error.message
            });
        }
    }

    async obtenerReceta(req, res) {
        try {
            const { idProducto } = req.params;
            if (!idProducto) {
                return res.status(400).json({ ok: false, mensaje: 'Falta el idProducto' });
            }
            const idSucursal = req.query.id_sucursal ? Number(req.query.id_sucursal) : null;
            if (req.query.id_sucursal && (!Number.isInteger(idSucursal) || idSucursal <= 0)) {
                return res.status(400).json({ ok: false, mensaje: 'id_sucursal debe ser un entero positivo' });
            }

            const receta = await Inventariorecetas.obtenerReceta(idProducto, idSucursal);
            return res.status(200).json({ ok: true, ingredientes: receta });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al obtener la receta',
                detalle: error.message
            });
        }
    }

    async guardarInsumoreceta(req, res) {
        try {
            const { id_producto_elaborado, id_insumo, cantidad_requerida } = req.body;
            const cantNum = Number(cantidad_requerida);
            const idElabNum = Number(id_producto_elaborado);
            const idInsNum = Number(id_insumo);

            if (
                !Number.isInteger(idElabNum) || idElabNum <= 0 ||
                !Number.isInteger(idInsNum) || idInsNum <= 0 ||
                !Number.isFinite(cantNum) || cantNum <= 0
            ) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'Debes enviar IDs enteros válidos y una "cantidad_requerida" finita mayor a 0.'
                });
            }

            const resultado = await Inventariorecetas.guardarInsumoreceta({
                id_producto_elaborado: idElabNum,
                id_insumo: idInsNum,
                cantidad_requerida: cantNum
            });

            return res.status(200).json({ ok: true, ...resultado });
        } catch (error) {
            const msm = error.message || 'Error al guardar el ingrediente en la receta.';
            const esValidacion =
                msm.includes('no existe') ||
                msm.includes('misma sucursal') ||
                msm.includes('debe ser de tipo') ||
                msm.includes('desactivado');

            return res.status(esValidacion ? 400 : 500).json({ ok: false, mensaje: msm });
        }
    }

    async eliminarInsumoReceta(req, res) {
        try {
            const { idReceta } = req.params;
            await Inventariorecetas.eliminarInsumoReceta(idReceta);
            return res.status(200).json({ ok: true, mensaje: 'Ingrediente eliminado de la receta' });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al eliminar ingrediente de la receta',
                detalle: error.message
            });
        }
    }
}

module.exports = new InventarioController();
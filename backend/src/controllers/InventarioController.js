const Inventariorecetas = require('../services/Inventariorecetas');

class InventarioController {
    _parseIdSucursal(req) {
        const raw = req.query.id_sucursal ?? req.query.sucursalId;
        if (raw === undefined || raw === null || String(raw).trim() === '') {
            return { valido: true, valor: null };
        }
        const parsed = Number(raw);
        if (!Number.isInteger(parsed) || parsed <= 0) {
            return { valido: false, valor: null };
        }
        return { valido: true, valor: parsed };
    }

    async obtenerEstadoInventario(req, res) {
        try {
            const { valido, valor: idSucursal } = this._parseIdSucursal(req);
            if (!valido) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El parámetro "id_sucursal" debe ser un número entero válido.'
                });
            }

            const estado = await Inventariorecetas.obtenerEstadoInventario(null, idSucursal);
            return res.status(200).json({ ok: true, ...estado });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al obtener el estado del inventario',
                detalle: error.message
            });
        }
    }

    async obtenerAlertas(req, res) {
        try {
            const { valido, valor: idSucursal } = this._parseIdSucursal(req);
            if (!valido) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El parámetro "id_sucursal" debe ser un número entero válido.'
                });
            }

            const alertas = await Inventariorecetas.obtenerAlertasStockMinimo(null, idSucursal);
            return res.status(200).json({ ok: true, alertasStockMinimo: alertas });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al obtener las alertas de stock minimo',
                detalle: error.message
            });
        }
    }

    async obtenerMovimientos(req, res) {
        try {
            const { valido, valor: idSucursal } = this._parseIdSucursal(req);
            if (!valido) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El parámetro "id_sucursal" debe ser un número entero válido.'
                });
            }

            const movimientos = await Inventariorecetas.obtenerMovimientosInventario(idSucursal);
            return res.status(200).json({ ok: true, movimientos });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al obtener el historial de movimientos',
                detalle: error.message
            });
        }
    }

    async crearInsumo(req, res) {
        try {
            const { nombre, unidad } = req.body;
            if (!nombre || !unidad) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'Los campos "nombre" y "unidad" son obligatorios para poder registrar un insumo'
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
            const { valido, valor: idSucursal } = this._parseIdSucursal(req);
            if (!valido) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El parámetro "id_sucursal" debe ser un número entero válido.'
                });
            }

            const elaborados = await Inventariorecetas.obtenerProductosElaborados(idSucursal);
            return res.status(200).json({ ok: true, elaborados });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al obtener los productos elaborados',
                detalle: error.message
            });
        }
    }

    async crearProductoCatalogo(req, res) {
        try {
            const creado = await Inventariorecetas.crearProductoCatalogo(req.body);
            return res.status(201).json({ ok: true, producto: creado });
        } catch (error) {
            return res.status(400).json({
                ok: false,
                mensaje: error.message || 'Error al crear el producto.'
            });
        }
    }

    async actualizarProducto(req, res) {
        try {
            const actualizado = await Inventariorecetas.actualizarProducto(req.params.idProducto, req.body);
            return res.status(200).json({ ok: true, producto: actualizado });
        } catch (error) {
            return res.status(400).json({
                ok: false,
                mensaje: error.message || 'Error al actualizar el producto.'
            });
        }
    }

    async desactivarProducto(req, res) {
        try {
            const desactivado = await Inventariorecetas.desactivarProducto(req.params.idProducto);
            return res.status(200).json({ ok: true, producto: desactivado });
        } catch (error) {
            return res.status(400).json({
                ok: false,
                mensaje: error.message || 'Error al desactivar el producto.'
            });
        }
    }

    async obtenerReceta(req, res) {
        try {
            const idProducto = Number(req.params.idProducto);
            if (!Number.isInteger(idProducto) || idProducto <= 0) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El parámetro "idProducto" debe ser un número entero válido.'
                });
            }

            const sucursalParam = req.query.id_sucursal ?? req.query.sucursalId;
            const idSucursal = sucursalParam !== undefined ? Number(sucursalParam) : null;

            if (idSucursal !== null && (!Number.isInteger(idSucursal) || idSucursal <= 0)) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El parámetro "id_sucursal" debe ser un número entero válido.'
                });
            }

            const ingredientes = await Inventariorecetas.obtenerReceta(idProducto, idSucursal);
            return res.status(200).json({ ok: true, ingredientes });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al obtener la receta del producto.',
                detalle: error.message
            });
        }
    }

    async guardarInsumoreceta(req, res) {
        try {
            const { id_producto_elaborado, id_insumo, cantidad_requerida } = req.body;
            if (!id_producto_elaborado || !id_insumo || cantidad_requerida === undefined || Number(cantidad_requerida) <= 0) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'Debes enviar "id_producto_elaborado", "id_insumo" y una "cantidad_requerida" mayor a 0.'
                });
            }

            const resultado = await Inventariorecetas.guardarInsumoreceta({
                id_producto_elaborado: Number(id_producto_elaborado),
                id_insumo: Number(id_insumo),
                cantidad_requerida: Number(cantidad_requerida)
            });

            return res.status(200).json({ ok: true, ...resultado });
        } catch (error) {
            const msm = error.message || 'Error al guardar el ingrediente en la receta.';
            const esValidacion =
                msm.includes('no existe') ||
                msm.includes('misma sucursal') ||
                msm.includes('debe ser de tipo') ||
                msm.includes('desactivado') ||
                msm.includes('invalidos');

            return res.status(esValidacion ? 400 : 500).json({ ok: false, mensaje: msm });
        }
    }

    async eliminarInsumoReceta(req, res) {
        try {
            const idReceta = Number(req.params.idReceta);
            if (!Number.isInteger(idReceta) || idReceta <= 0) {
                return res.status(400).json({
                    ok: false,
                    mensaje: 'El parámetro "idReceta" debe ser un número entero válido.'
                });
            }

            const resultado = await Inventariorecetas.eliminarInsumoReceta(idReceta);
            return res.status(200).json({ ok: true, ...resultado });
        } catch (error) {
            return res.status(500).json({
                ok: false,
                mensaje: 'Error al eliminar el ingrediente de la receta.',
                detalle: error.message
            });
        }
    }
}

module.exports = new InventarioController();
const ComprasyProveedores = require('../services/ComprasyProveedores');
const ComprasService = require('../services/ComprasyProveedores');

class ComprasController{

    //post/api/compras para registrar una compra a un proveedor

    async registrarCompra(req, res){
        try{
            const resultado = await ComprasService.registrarCompra(req.body);
            return res.status(201).json({ok: true, ...resultado});
        } catch (error){
            const msg = error.message || 'Error al registrar la compra';

            //por si hay un dato repetido:
            const esDuplicado = error.number === 2627 || error.number === 2601;
            const Validacion = 
            esDuplicado ||
            msg.includes('invalidos') ||
            msg.includes('invalido') ||
            msg.includes('no existe');

            return res.status(Validacion ? 400 : 500).json({
                ok: false,
                mensaje: esDuplicado ? 'Ya existe un registro duplicado con esos datos unicos' : msg
            });
        }
    }

    //get/api/compras para mostrar las compras realizadas a algun proveedor

    async listarCompras(req, res){
        try{
            const compras = await ComprasyProveedores.listarCompras();
            return res.status(200).json({ok: true, compras});
        } catch (error) {
            return res.status(500).json({ok: false, mensaje: 'error al obtener las compras', detalle: error.message});
        }
    }

    //get/api/cuentas por pagar:
    async listarCuentasPorPagar(req, res){
        try {
            const cuentasPorPagar = await ComprasService.listarCuentasPorPagar();
            return res.status(200).json({ ok: true, cuentasPorPagar });
        } catch (error) {
            return res.status(500).json({ ok: false, mensaje: 'Error al obtener las cuentas por pagar', detalle: error.message });
        }
    }

    // patch /api/compras/:idCompra/pagar  para actualizar la compra en pendiente a pagada
    async marcarCompraPagada(req, res) {
        try {
            const compra = await ComprasService.marcarCompraPagada(req.params.idCompra);
            return res.status(200).json({ ok: true, mensaje: 'Compra marcada como PAGADA', compra });
        } catch (error) {
            const msg = error.message || 'Error al actualizar estado de pago';
            const esValidacion = msg.includes('válido') || msg.includes('no existe');
            return res.status(esValidacion ? 400 : 500).json({ ok: false, mensaje: msg });
        }
    }

    // get /api/proveedores para ver los proveedores
    async listarProveedores(req, res) {
        try {
            const proveedores = await ComprasService.listarProveedores();
            return res.status(200).json({ ok: true, proveedores });
        } catch (error) {
            return res.status(500).json({ ok: false, mensaje: 'Error al obtener proveedores', detalle: error.message });
        }
    }

    // post /api/proveedores para añadir un proveedor
    async crearProveedor(req, res) {
        try {
            const proveedor = await ComprasService.crearProveedor(req.body);
            return res.status(201).json({ ok: true, proveedor });
        } catch (error) {
            const esDuplicado = error.number === 2627 || error.number === 2601;
            const msg = esDuplicado ? 'Ya existe un proveedor con ese NIT' : (error.message || 'Error al crear proveedor');
            const esValidacion = esDuplicado || msg.includes('obligatorios');
            return res.status(esValidacion ? 400 : 500).json({ ok: false, mensaje: msg });
        }
    }

    // put /api/proveedores/:idProveedor mostrara el id del proveedor
    async actualizarProveedor(req, res) {
        try {
            const proveedor = await ComprasService.actualizarProveedor(req.params.idProveedor, req.body);
            return res.status(200).json({ ok: true, proveedor });
        } catch (error) {
            const esDuplicado = error.number === 2627 || error.number === 2601;
            const msg = esDuplicado ? 'Ya existe otro proveedor con ese NIT' : (error.message || 'Error al actualizar proveedor');
            const esValidacion = esDuplicado || msg.includes('obligatorios') || msg.includes('válido') || msg.includes('no existe');
            return res.status(esValidacion ? 400 : 500).json({ ok: false, mensaje: msg });
        }
    }

    // delete /api/proveedores/:idProveedor para eliminar un id del proveedor
    async eliminarProveedor(req, res) {
        try {
            const resultado = await ComprasService.eliminarProveedor(req.params.idProveedor);
            return res.status(200).json({ ok: true, ...resultado });
        } catch (error) {
            const msg = error.message || 'Error al eliminar proveedor';
            const esValidacion = msg.includes('válido') || msg.includes('no existe') || msg.includes('compras registradas');
            return res.status(esValidacion ? 400 : 500).json({ ok: false, mensaje: msg });
        }
    }
}

module.exports = new ComprasController();
    
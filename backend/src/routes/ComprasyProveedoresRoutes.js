const express = require('express');
const router = express.Router();
const ComprasController = require('../controllers/ComprasController');
const { verificarToken, permitirRoles } = require('../middlewares/auth');

const soloGerente = [verificarToken, permitirRoles('GERENTE')];

//de compras y cuentas por pagar:
router.post('/compras', (req, res) => ComprasController.registrarCompra(req, res));
router.get('/compras', (req, res) => ComprasController.listarCompras(req, res));
router.get('/cuentas-por-pagar', (req, res) => ComprasController.listarCuentasPorPagar(req, res));
router.patch('/compras/:idCompra/pagar', (req, res) => ComprasController.marcarCompraPagada(req, res));

//para proveedores:
router.get('/proveedores', (req, res) => ComprasController.listarProveedores(req, res));
router.post('/proveedores', (req, res) => ComprasController.crearProveedor(req, res));
router.put('/proveedores/:idProveedor', (req, res) => ComprasController.actualizarProveedor(req, res));
router.delete('/proveedores/:idProveedor', (req, res) => ComprasController.eliminarProveedor(req, res)); 

module.exports = router;
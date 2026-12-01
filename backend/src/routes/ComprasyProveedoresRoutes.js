const express = require('express');
const router = express.Router();
const ComprasController = require('../controllers/ComprasController');
const { verificarToken, permitirRoles } = require('../middlewares/auth');

const soloGerente = [verificarToken, permitirRoles('GERENTE')];

//de compras y cuentas por pagar:
router.post('/compras', soloGerente, (req, rest)=> ComprasController.registrarCompra(req, rest));
router.get('/compras', soloGerente, (req, rest)=> ComprasController.listarCompras(req, rest));
router.get('/cuentas-por-pagar', soloGerente, (req, rest)=> ComprasController.listarCuentasPorPagar(req, rest));
router.post('/compras/:idCompra/pagar', soloGerente, (req, rest)=> ComprasController.marcarCompraPagada(req, rest));

//para proveedores:
router.get('/proveedores', soloGerente, (req, rest)=> ComprasController.listarProveedores(req, rest));
router.post('/proveedores', soloGerente, (req, rest)=> ComprasController.crearProveedor(req, rest));
router.get('/proveedores/:idProveedor', soloGerente, (req, rest)=> ComprasController.actualizarProveedor(req, rest));
router.post('/proveedores/:idProveedor', soloGerente, (req, rest)=> ComprasController.eliminarProveedor(req, rest));

module.exports = router;
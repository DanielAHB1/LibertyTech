const express = require('express');
const router = express.Router();
const ComprasController = require('../controllers/ComprasController');

//de compras y cuentas por pagar:
router.post('/compras', (req, rest)=> ComprasController.registrarCompra(req, rest));
router.get('/compras', (req, rest)=> ComprasController.listarCompras(req, rest));
router.get('/cuentas-por-pagar', (req, rest)=> ComprasController.listarCuentasPorPagar(req, rest));
router.post('/compras/:idCompra/pagar', (req, rest)=> ComprasController.marcarCompraPagada(req, rest));

//para proveedores:
router.get('/proveedores', (req, rest)=> ComprasController.listarProveedores(req, rest));
router.post('/proveedores', (req, rest)=> ComprasController.crearProveedor(req, rest));
router.get('/proveedores/:idProveedor', (req, rest)=> ComprasController.actualizarProveedor(req, rest));
router.post('/proveedores/:idProveedor', (req, rest)=> ComprasController.eliminarProveedor(req, rest));

module.exports = router;
const express = require('express');
const router = express.Router();
const ComprasController = require('../controllers/ComprasController');
const { verificarToken, permitirRoles } = require('../middlewares/auth');

const soloGerente = [verificarToken, permitirRoles('GERENTE')];

// Compras y cuentas por pagar
router.post('/compras', soloGerente, (req, res) => ComprasController.registrarCompra(req, res));
router.get('/compras', soloGerente, (req, res) => ComprasController.listarCompras(req, res));
router.get('/cuentas-por-pagar', soloGerente, (req, res) => ComprasController.listarCuentasPorPagar(req, res));
router.post('/compras/:idCompra/pagar', soloGerente, (req, res) => ComprasController.marcarCompraPagada(req, res));

// Proveedores
router.get('/proveedores', soloGerente, (req, res) => ComprasController.listarProveedores(req, res));
router.post('/proveedores', soloGerente, (req, res) => ComprasController.crearProveedor(req, res));
router.get('/proveedores/:idProveedor', soloGerente, (req, res) => ComprasController.actualizarProveedor(req, res));
router.post('/proveedores/:idProveedor', soloGerente, (req, res) => ComprasController.eliminarProveedor(req, res));

module.exports = router;
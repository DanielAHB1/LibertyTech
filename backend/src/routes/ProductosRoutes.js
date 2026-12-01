const express = require('express');
const router = express.Router();
const {
  listarProductosVenta,
  crearProducto,
  actualizarProducto,
  cambiarEstadoProducto,
} = require('../controllers/ProductosController');
const { verificarToken, permitirRoles } = require('../middlewares/auth');

const soloGerente = [verificarToken, permitirRoles('GERENTE')];

router.get('/', listarProductosVenta);
router.post('/', soloGerente, crearProducto);
router.put('/:id', soloGerente, actualizarProducto);
router.patch('/:id/estado', soloGerente, cambiarEstadoProducto);

module.exports = router;
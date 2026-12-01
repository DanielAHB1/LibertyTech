const express = require('express');
const router = express.Router();
const {
  listarProductosVenta,
  crearProducto,
  actualizarProducto,
  cambiarEstadoProducto,
} = require('../controllers/ProductosController');

router.get('/', listarProductosVenta);
router.post('/', crearProducto);
router.put('/:id', actualizarProducto);
router.patch('/:id/estado', cambiarEstadoProducto);

module.exports = router;
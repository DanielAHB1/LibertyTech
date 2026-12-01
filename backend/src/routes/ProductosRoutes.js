const express = require('express');
const router = express.Router();
const {
  listarProductosVenta,
  crearProducto,
  actualizarProducto,
  cambiarEstadoProducto,
} = require('../controllers/ProductosController');
const {
  verificarToken,
  permitirRoles,
  restringirSucursal,
} = require('../middlewares/auth');

const soloGerente = [verificarToken, permitirRoles('GERENTE')];

const permitirCatalogoPorRol = (req, res, next) => {
  const rol = req.usuario?.rol;
  const rolesPermitidos = ['GERENTE', 'CAJERO', 'BARISTA'];

  if (!rolesPermitidos.includes(rol)) {
    return res.status(403).json({
      ok: false,
      mensaje: 'No tienes permiso para consultar Productos.',
    });
  }

  // El catálogo completo incluye costos y se reserva a quienes pueden
  // acceder al módulo de Inventario.
  if (String(req.query.todos || '') === '1' && rol === 'CAJERO') {
    return res.status(403).json({
      ok: false,
      mensaje: 'No tienes permiso para consultar el catálogo completo.',
    });
  }

  return next();
};

router.get(
  '/',
  verificarToken,
  permitirCatalogoPorRol,
  restringirSucursal,
  listarProductosVenta
);
router.post('/', soloGerente, crearProducto);
router.put('/:id', soloGerente, actualizarProducto);
router.patch('/:id/estado', soloGerente, cambiarEstadoProducto);

module.exports = router;
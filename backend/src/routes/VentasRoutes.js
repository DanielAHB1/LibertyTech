const express = require('express');
const router = express.Router();
const {
  MostrarVentas,
  VentaId,
  registrarVenta,
} = require('../controllers/VentaController');
const { permitirRoles } = require('../middlewares/auth');

const puedenConsultar = permitirRoles('GERENTE', 'CAJERO', 'BARISTA');
const puedenVender = permitirRoles('GERENTE', 'CAJERO');

router.get('/', puedenConsultar, MostrarVentas);
router.get('/:id_venta', puedenConsultar, VentaId);
router.post('/', puedenVender, registrarVenta);

module.exports = router;
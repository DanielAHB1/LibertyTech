const express = require('express');
const { verificarToken, permitirRoles, restringirSucursal } = require('../middlewares/auth');
const router = express.Router();
const {
  listarCajas,
  cajaActiva,
  abrirCaja,
  cerrarCaja,
} = require('../controllers/CajaControllers');

router.get('/', verificarToken, permitirRoles('GERENTE'), listarCajas);
router.get(
  '/activa/:id_sucursal',
  verificarToken,
  permitirRoles('GERENTE', 'CAJERO'),
  restringirSucursal,
  cajaActiva
);
router.post('/abrir', verificarToken, permitirRoles('GERENTE', 'CAJERO'), restringirSucursal, abrirCaja);
router.put('/cerrar/:id_caja', verificarToken, permitirRoles('GERENTE', 'CAJERO'), cerrarCaja);

module.exports = router;
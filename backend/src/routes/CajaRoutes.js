const express = require('express');
const { verificarToken, permitirRoles } = require('../middlewares/auth');
const router = express.Router();
const {
  listarcajas,
  cajaActiva,
  abrirCaja,
  cerrarCaja,
} = require('../controllers/CajaControllers');

router.get('/', listarcajas);
router.get('/activa/:id_sucursal', cajaActiva);
router.post('/abrir', verificarToken, permitirRoles('GERENTE', 'CAJERO'), abrirCaja);
router.put('/cerrar/:id_caja', verificarToken, permitirRoles('GERENTE', 'CAJERO'), cerrarCaja);

module.exports = router;
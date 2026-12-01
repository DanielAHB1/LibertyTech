const express = require('express');
const router = express.Router();
const { listarSucursales } = require('../controllers/SucursalesController');
const { verificarToken, permitirRoles } = require('../middlewares/auth');

router.get('/', verificarToken, permitirRoles('GERENTE'), listarSucursales);

module.exports = router;

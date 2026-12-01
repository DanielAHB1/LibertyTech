const express = require('express');
const router = express.Router();
const { listarSucursales } = require('../controllers/SucursalesController');

router.get('/', listarSucursales);

module.exports = router;

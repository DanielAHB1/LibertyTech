const express = require('express');
const router = express.Router();

const NominaController = require('../controllers/NominaController');

// Rutas para generar y consultar planillas.

router.post('/generar', (req, res) =>
  NominaController.generar(req, res)
);

router.get('/', (req, res) =>
  NominaController.listar(req, res)
);

// Ruta para consultar una boleta individual.

router.get('/:idPlanilla/empleado/:idEmpleado/boleta', (req, res) =>
  NominaController.obtenerBoleta(req, res)
);

module.exports = router;
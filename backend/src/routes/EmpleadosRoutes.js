const express = require('express');
const router = express.Router();

const EmpleadosController = require('../controllers/EmpleadosController');

// Rutas para administrar empleados.

router.get('/', (req, res) =>
  EmpleadosController.listar(req, res)
);

router.get('/:id', (req, res) =>
  EmpleadosController.obtenerUno(req, res)
);

router.post('/', (req, res) =>
  EmpleadosController.crear(req, res)
);

router.put('/:id', (req, res) =>
  EmpleadosController.actualizar(req, res)
);

// Ruta para activar o desactivar un empleado.

router.patch('/:id/estado', (req, res) =>
  EmpleadosController.cambiarEstado(req, res)
);

// Esta ruta desactiva el empleado, no lo elimina físicamente.

router.delete('/:id', (req, res) =>
  EmpleadosController.eliminar(req, res)
);

module.exports = router;
const NominaService = require('../services/NominaService');

class NominaController {
  
  // Genera una nueva planilla.

  async generar(req, res) {
    try {
      const {
        id_sucursal,
        periodo_inicio,
        periodo_fin,
        fecha_pago
      } = req.body || {};

      if (!id_sucursal || !periodo_inicio || !periodo_fin || !fecha_pago) {
        return res.status(400).json({
          ok: false,
          mensaje: 'Debes enviar id_sucursal, periodo_inicio, periodo_fin y fecha_pago.'
        });
      }

      const planilla = await NominaService.generarPlanilla({
        id_sucursal,
        periodo_inicio,
        periodo_fin,
        fecha_pago
      });

      return res.status(201).json({
        ok: true,
        mensaje: 'Planilla generada correctamente.',
        planilla
      });

    } catch (error) {
      const status = error.statusCode || 500;

      if (status === 500) {
        console.error('Error al generar nómina:', error);
      }

      return res.status(status).json({
        ok: false,
        mensaje: status === 500
          ? 'No fue posible generar la planilla por un error interno.'
          : error.message
      });
    }
  }

  // Consulta todas las planillas o las de una sucursal específica.

  async listar(req, res) {
    try {
      const planillas = await NominaService.obtenerPlanillas(
        req.query.id_sucursal
      );

      return res.status(200).json({
        ok: true,
        cantidad: planillas.length,
        planillas
      });

    } catch (error) {
      const status = error.statusCode ||
        (error.message.includes('id_sucursal') ? 400 : 500);

      if (status === 500) {
        console.error('Error al consultar nómina:', error);
      }

      return res.status(status).json({
        ok: false,
        mensaje: status === 500
          ? 'No fue posible consultar las planillas.'
          : error.message
      });
    }
  }

  // Consulta la boleta de un empleado dentro de una planilla.

  async obtenerBoleta(req, res) {
    try {
      const resultado = await NominaService.obtenerBoletaIndividual(
        req.params.idPlanilla,
        req.params.idEmpleado
      );

      return res.status(200).json({
        ok: true,
        ...resultado
      });

    } catch (error) {
      const status = error.statusCode || 500;

      if (status === 500) {
        console.error('Error al consultar boleta:', error);
      }

      return res.status(status).json({
        ok: false,
        mensaje: status === 500
          ? 'No fue posible consultar la boleta.'
          : error.message
      });
    }
  }
}

module.exports = new NominaController();
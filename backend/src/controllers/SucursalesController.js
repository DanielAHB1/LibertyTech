const { getPool } = require('../config/db');

// GET /api/sucursales  lista de sucursales para los selectores del frontend
const listarSucursales = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .query('SELECT id_sucursal, nombre, direccion, telefono FROM Sucursal ORDER BY id_sucursal');
    res.json({ ok: true, sucursales: result.recordset });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al listar las sucursales', error: error.message });
  }
};

module.exports = { listarSucursales };

const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');

const verificarClave = (clave, claveGuardada) => clave === claveGuardada;

// POST /api/auth/login

const login = async (req, res) => {
  const { usuario, clave } = req.body || {};

  if (typeof usuario !== 'string' || !usuario.trim() || typeof clave !== 'string' || !clave) {
    return res.status(400).json({
      ok: false,
      mensaje: 'Debes enviar usuario y contraseña'
    });
  }

  const secreto = process.env.JWT_SECRET;

  if (!secreto) {
    return res.status(500).json({
      ok: false,
      mensaje: 'Falta configurar JWT_SECRET en el archivo .env del backend'
    });
  }

  try {
    const pool = await getPool();

    const result = await pool
      .request()
      .input('usuario', sql.NVarChar(50), usuario.trim())
      .query(`
        SELECT
          u.id_usuario,
          u.clave_hash,
          u.activo,
          e.id_empleado,
          e.id_sucursal,
          e.nombre,
          e.apellido,
          e.cargo,
          e.activo AS empleado_activo,
          s.nombre AS sucursal
        FROM Usuario u
        INNER JOIN Empleado e ON u.id_empleado = e.id_empleado
        INNER JOIN Sucursal s ON e.id_sucursal = s.id_sucursal
        WHERE u.usuario = @usuario
      `);

    const encontrado = result.recordset[0];

    // Comprueba las credenciales.

    if (!encontrado || !verificarClave(clave, encontrado.clave_hash)) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Usuario o contraseña incorrectos'
      });
    }

    // Comprueba que el usuario y el empleado estén activos.

    if (!encontrado.activo || !encontrado.empleado_activo) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No puedes iniciar sesión porque tu usuario o empleado está desactivado'
      });
    }

    const datosUsuario = {
      id_usuario: encontrado.id_usuario,
      id_empleado: encontrado.id_empleado,
      id_sucursal: encontrado.id_sucursal,
      nombre: `${encontrado.nombre} ${encontrado.apellido}`,
      rol: encontrado.cargo,
      sucursal: encontrado.sucursal
    };

    const token = jwt.sign(datosUsuario, secreto, {
      expiresIn: process.env.JWT_EXPIRES || '8h'
    });

    return res.json({
      ok: true,
      mensaje: 'Inicio de sesión correcto',
      token,
      usuario: datosUsuario
    });

  } catch (error) {
    return res.status(500).json({
      ok: false,
      mensaje: 'Error al iniciar sesión',
      error: error.message
    });
  }
};

// GET /api/auth/perfil

const perfil = (req, res) => {
  res.json({
    ok: true,
    usuario: req.usuario
  });
};

module.exports = { login, perfil };
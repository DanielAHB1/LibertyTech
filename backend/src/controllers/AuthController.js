const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');
const { hashPassword, verifyPassword } = require('../services/passwordService');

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

    // Verifica hashes scrypt y permite migrar claves antiguas en texto plano.
    const credenciales = encontrado
      ? await verifyPassword(clave, encontrado.clave_hash)
      : { valid: false, needsRehash: false };

    if (!credenciales.valid) {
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

    // La migración ocurre después de validar que la cuenta sigue activa.
    if (credenciales.needsRehash) {
      const nuevoHash = await hashPassword(clave);
      const actualizacion = await pool
        .request()
        .input('id_usuario', sql.Int, encontrado.id_usuario)
        .input('hash_anterior', sql.NVarChar(255), encontrado.clave_hash)
        .input('hash_nuevo', sql.NVarChar(255), nuevoHash)
        .query(`
          UPDATE Usuario
          SET clave_hash = @hash_nuevo
          WHERE id_usuario = @id_usuario
            AND clave_hash = @hash_anterior
        `);

      // Si otra solicitud migró la clave primero, valida el valor actual.
      if (actualizacion.rowsAffected?.[0] === 0) {
        const claveActual = await pool
          .request()
          .input('id_usuario', sql.Int, encontrado.id_usuario)
          .query('SELECT clave_hash FROM Usuario WHERE id_usuario = @id_usuario');
        const hashActual = claveActual.recordset[0]?.clave_hash;
        const sigueVigente = hashActual
          ? await verifyPassword(clave, hashActual)
          : { valid: false };

        if (!sigueVigente.valid) {
          return res.status(401).json({
            ok: false,
            mensaje: 'Usuario o contraseña incorrectos'
          });
        }
      }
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
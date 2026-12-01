const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');

// Las contraseñas se guardan con hash scrypt (módulo crypto incluido en Node).
// Formato guardado en la BD: scrypt$<salt>$<hash>
const verificarClave = (clave, claveGuardada) => {
  const [algoritmo, salt, hashGuardado] = String(claveGuardada).split('$');
  if (algoritmo !== 'scrypt' || !salt || !hashGuardado) return false;

  const hashGuardadoBuffer = Buffer.from(hashGuardado, 'hex');
  const hashCalculado = crypto.scryptSync(clave, salt, hashGuardadoBuffer.length);
  // timingSafeEqual compara sin revelar información por el tiempo de respuesta
  return crypto.timingSafeEqual(hashCalculado, hashGuardadoBuffer);
};

// POST /api/auth/login  body: { usuario, clave }
const login = async (req, res) => {
  const { usuario, clave } = req.body || {};

  if (typeof usuario !== 'string' || !usuario.trim() || typeof clave !== 'string' || !clave) {
    return res.status(400).json({ ok: false, mensaje: 'Debes enviar usuario y contraseña' });
  }

  const secreto = process.env.JWT_SECRET;
  if (!secreto) {
    return res.status(500).json({
      ok: false,
      mensaje: 'Falta configurar JWT_SECRET en el archivo .env del backend',
    });
  }

  try {
    const pool = await getPool();
    const result = await pool
      .request()
      .input('usuario', sql.NVarChar(50), usuario.trim())
      .query(`
        SELECT u.id_usuario, u.clave_hash, u.activo,
               e.id_empleado, e.id_sucursal, e.nombre, e.apellido, e.cargo,
               s.nombre AS sucursal
        FROM Usuario u
        INNER JOIN Empleado e ON u.id_empleado = e.id_empleado
        INNER JOIN Sucursal s ON e.id_sucursal = s.id_sucursal
        WHERE u.usuario = @usuario`);

    const encontrado = result.recordset[0];

    // Mismo mensaje si el usuario no existe o si la clave es incorrecta
    if (!encontrado || !verificarClave(clave, encontrado.clave_hash)) {
      return res.status(401).json({ ok: false, mensaje: 'Usuario o contraseña incorrectos' });
    }

    if (!encontrado.activo) {
      return res.status(403).json({ ok: false, mensaje: 'El usuario está desactivado' });
    }

    // Datos que viajan dentro del token y que el frontend guarda en la sesión
    const datosUsuario = {
      id_usuario: encontrado.id_usuario,
      id_empleado: encontrado.id_empleado,
      id_sucursal: encontrado.id_sucursal,
      nombre: `${encontrado.nombre} ${encontrado.apellido}`,
      rol: encontrado.cargo,
      sucursal: encontrado.sucursal,
    };

    const token = jwt.sign(datosUsuario, secreto, {
      expiresIn: process.env.JWT_EXPIRES || '8h',
    });

    res.json({ ok: true, mensaje: 'Inicio de sesión correcto', token, usuario: datosUsuario });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al iniciar sesión', error: error.message });
  }
};

// GET /api/auth/perfil  (requiere token) devuelve el usuario de la sesión
const perfil = (req, res) => {
  res.json({ ok: true, usuario: req.usuario });
};

module.exports = { login, perfil };

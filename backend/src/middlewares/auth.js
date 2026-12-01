
const jwt = require('jsonwebtoken');
const { getPool, sql } = require('../config/db');

// Verifica el token y comprueba que el usuario y el empleado sigan activos.
const verificarToken = async (req, res, next) => {
  const secreto = process.env.JWT_SECRET;

  if (!secreto) {
    return res.status(500).json({
      ok: false,
      mensaje: 'Falta configurar JWT_SECRET en el archivo .env del backend',
    });
  }

  const encabezado = req.headers.authorization || '';
  const [tipo, token] = encabezado.split(' ');

  if (tipo !== 'Bearer' || !token) {
    return res.status(401).json({
      ok: false,
      mensaje: 'Debes iniciar sesión para continuar',
    });
  }

  try {
    const datosToken = jwt.verify(token, secreto);

    const pool = await getPool();

    const resultado = await pool.request()
      .input('id_usuario', sql.Int, datosToken.id_usuario)
      .input('id_empleado', sql.Int, datosToken.id_empleado)
      .query(`
        SELECT
          u.activo AS usuario_activo,
          e.activo AS empleado_activo
        FROM Usuario u
        INNER JOIN Empleado e
          ON u.id_empleado = e.id_empleado
        WHERE u.id_usuario = @id_usuario
          AND e.id_empleado = @id_empleado
      `);

    const cuenta = resultado.recordset[0];

    if (!cuenta || !cuenta.usuario_activo || !cuenta.empleado_activo) {
      return res.status(403).json({
        ok: false,
        mensaje: 'Tu usuario o empleado está desactivado. No puedes continuar.',
      });
    }

    req.usuario = datosToken;
    return next();

  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        ok: false,
        mensaje: 'Tu sesión expiró, inicia sesión de nuevo',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        ok: false,
        mensaje: 'Token inválido',
      });
    }

    return res.status(500).json({
      ok: false,
      mensaje: 'Error al verificar la sesión',
      error: error.message,
    });
  }
};

// Limita el acceso según el rol.
const permitirRoles = (...roles) => (req, res, next) => {
  if (!req.usuario || !roles.includes(req.usuario.rol)) {
    return res.status(403).json({
      ok: false,
      mensaje: 'No tienes permiso para realizar esta acción',
    });
  }

  next();
};

// Restringe las consultas a la sucursal del usuario.
const restringirSucursal = (req, res, next) => {
  if (!req.usuario || req.usuario.rol === 'GERENTE') return next();

  const pedida = req.query.id_sucursal ?? req.body?.id_sucursal;

  if (
    pedida !== undefined &&
    pedida !== '' &&
    Number(pedida) !== Number(req.usuario.id_sucursal)
  ) {
    return res.status(403).json({
      ok: false,
      mensaje: 'Solo puedes consultar la información de tu sucursal',
    });
  }

  next();
};

module.exports = {
  verificarToken,
  permitirRoles,
  restringirSucursal,
};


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
    const idUsuario = Number(datosToken.id_usuario);
    const idEmpleado = Number(datosToken.id_empleado);

    if (
      !Number.isInteger(idUsuario) || idUsuario <= 0 ||
      !Number.isInteger(idEmpleado) || idEmpleado <= 0
    ) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Token inválido: identidad de usuario o empleado no encontrada',
      });
    }

    const pool = await getPool();

    const resultado = await pool.request()
      .input('id_usuario', sql.Int, idUsuario)
      .input('id_empleado', sql.Int, idEmpleado)
      .query(`
        SELECT
          u.id_usuario,
          u.id_empleado,
          u.activo AS usuario_activo,
          e.activo AS empleado_activo,
          e.id_sucursal,
          e.cargo AS rol_actual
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

    // El rol y la sucursal se refrescan desde la base para invalidar permisos
    // antiguos cuando cambia el cargo o la sucursal del empleado.
    req.usuario = {
      ...datosToken,
      id_usuario: Number(cuenta.id_usuario),
      id_empleado: Number(cuenta.id_empleado),
      id_sucursal: Number(cuenta.id_sucursal),
      rol: String(cuenta.rol_actual || '').trim().toUpperCase(),
    };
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

    if (error.name === 'NotBeforeError') {
      return res.status(401).json({
        ok: false,
        mensaje: 'Token inválido',
      });
    }

    console.error('Error al verificar la sesión:', error.message);
    return res.status(503).json({
      ok: false,
      mensaje: 'No se pudo validar la sesión. Intenta de nuevo más tarde.',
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
  if (!req.usuario) {
    return res.status(401).json({
      ok: false,
      mensaje: 'Debes iniciar sesión para continuar',
    });
  }

  if (req.usuario.rol === 'GERENTE') return next();

  const sucursalUsuario = Number(req.usuario.id_sucursal);
  if (!Number.isInteger(sucursalUsuario) || sucursalUsuario <= 0) {
    return res.status(403).json({
      ok: false,
      mensaje: 'Tu usuario no tiene una sucursal válida asignada',
    });
  }

  const candidatos = [
    req.params?.id_sucursal,
    req.query?.id_sucursal,
    req.query?.sucursalId,
    req.body?.id_sucursal,
  ];
  const pedida = candidatos.find((valor) =>
    valor !== undefined && valor !== null && valor !== ''
  );

  if (pedida !== undefined && Number(pedida) !== sucursalUsuario) {
    return res.status(403).json({
      ok: false,
      mensaje: 'Solo puedes consultar la información de tu sucursal',
    });
  }

  req.sucursalAutorizada = sucursalUsuario;

  if (req.method === 'GET' || req.method === 'HEAD') {
    Object.defineProperty(req, 'query', {
      configurable: true,
      enumerable: true,
      writable: true,
      value: { ...req.query, id_sucursal: String(sucursalUsuario) },
    });
  } else {
    req.body = {
      ...(req.body || {}),
      id_sucursal: sucursalUsuario,
    };
  }

  next();
};

module.exports = {
  verificarToken,
  permitirRoles,
  restringirSucursal,
};

const jwt = require('jsonwebtoken');

// Middleware de autenticación (JWT)
// verificarToken: exige el encabezado "Authorization: Bearer <token>".
// Si el token es válido, guarda los datos del usuario en req.usuario.
const verificarToken = (req, res, next) => {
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
    return res.status(401).json({ ok: false, mensaje: 'Debes iniciar sesión para continuar' });
  }

  try {
    req.usuario = jwt.verify(token, secreto);
    next();
  } catch (error) {
    const mensaje =
      error.name === 'TokenExpiredError'
        ? 'Tu sesión expiró, inicia sesión de nuevo'
        : 'Token inválido';
    return res.status(401).json({ ok: false, mensaje });
  }
};

// permitirRoles: se usa después de verificarToken para limitar una ruta por rol.
// Ejemplo: router.post('/', verificarToken, permitirRoles('GERENTE'), controlador)
const permitirRoles = (...roles) => (req, res, next) => {
  if (!req.usuario || !roles.includes(req.usuario.rol)) {
    return res.status(403).json({ ok: false, mensaje: 'No tienes permiso para realizar esta acción' });
  }
  next();
};

const restringirSucursal = (req, res, next) => {
  if (!req.usuario || req.usuario.rol === 'GERENTE') return next();

  const pedida = req.query.id_sucursal ?? req.body?.id_sucursal;
  if (pedida !== undefined && pedida !== '' && Number(pedida) !== Number(req.usuario.id_sucursal)) {
    return res.status(403).json({ ok: false, mensaje: 'Solo puedes consultar la información de tu sucursal' });
  }
  next();
};

module.exports = { verificarToken, permitirRoles, restringirSucursal };

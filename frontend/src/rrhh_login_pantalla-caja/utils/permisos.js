// Pantallas permitidas por rol (el rol viene del cargo del empleado en la BD).
// "inicio" es la pantalla a la que entra el usuario después de iniciar sesión.
export const PERMISOS = {
  GERENTE: {
    inicio: "/rrhh/empleados",
    rutas: ["/rrhh", "/caja", "/pos", "/ventas", "/inventario", "/compras"],
  },
  CAJERO: {
    inicio: "/caja/apertura",
    rutas: ["/caja", "/pos", "/ventas"],
  },
  BARISTA: {
    inicio: "/inventario",
    rutas: ["/inventario", "/pos", "/ventas"],
  },
};

export const normalizarRol = (rol) => String(rol || "").trim().toUpperCase();

// Pantalla de inicio del usuario según su rol
export function rutaInicio(usuario) {
  return PERMISOS[normalizarRol(usuario?.rol)]?.inicio || "/login";
}

// ¿El usuario puede entrar a esta ruta?
export function puedeEntrar(usuario, ruta) {
  const permiso = PERMISOS[normalizarRol(usuario?.rol)];
  if (!permiso || !ruta) return false;
  return permiso.rutas.some((r) => ruta === r || ruta.startsWith(`${r}/`));
}

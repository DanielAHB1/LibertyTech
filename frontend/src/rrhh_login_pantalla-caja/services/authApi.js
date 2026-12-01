import { solicitud, CLAVE_TOKEN } from "./http.js";

// Inicia sesión y guarda el token para las siguientes peticiones
export async function iniciarSesion(usuario, clave) {
  const datos = await solicitud("/auth/login", {
    metodo: "POST",
    cuerpo: { usuario, clave },
  });
  if (datos.token) sessionStorage.setItem(CLAVE_TOKEN, datos.token);
  return { token: datos.token, usuario: datos.usuario };
}

// Devuelve los datos del usuario con sesión activa (requiere token)
export async function obtenerPerfil() {
  const datos = await solicitud("/auth/perfil");
  return datos.usuario;
}

// Borra el token guardado
export function cerrarSesion() {
  sessionStorage.removeItem(CLAVE_TOKEN);
}

// Indica si hay un token guardado
export function haySesion() {
  return Boolean(sessionStorage.getItem(CLAVE_TOKEN));
}

// Lista de sucursales para los selectores
export async function obtenerSucursales() {
  const datos = await solicitud("/sucursales");
  return datos.sucursales || [];
}

import { solicitud } from "./http.js";

export async function iniciarSesion(usuario, clave) {
  const datos = await solicitud("/auth/login", { metodo: "POST", cuerpo: { usuario, clave } });
  return { token: datos.token, usuario: datos.usuario };
}

export async function obtenerSucursales() {
  const datos = await solicitud("/sucursales");
  return datos.sucursales || [];
}
import { solicitud } from "../rrhh_login_pantalla-caja/services/http.js";

export const ventasService = {
  // Lista las ventas que el usuario puede ver según su rol.
  async obtenerVentas() {
    const data = await solicitud("/ventas");
    return data.ventas || [];
  },

  // Consulta una venta con su detalle de productos.
  async obtenerVenta(idVenta) {
    const data = await solicitud(`/ventas/${idVenta}`);
    return data.venta;
  },
};

import { solicitud } from "../rrhh_login_pantalla-caja/services/http.js";

export const posService = {
  // Consulta los productos disponibles de una sucursal.
  async obtenerProductos(idSucursal = 1) {
    if (!Number.isInteger(idSucursal) || idSucursal <= 0) {
      throw new Error("La sucursal seleccionada no es válida");
    }

    const data = await solicitud(`/productos?id_sucursal=${idSucursal}`);
    return data.productos || [];
  },

  // Consulta si existe una caja abierta en la sucursal.
  async obtenerCajaActiva(idSucursal = 1) {
    if (!Number.isInteger(idSucursal) || idSucursal <= 0) {
      throw new Error("La sucursal seleccionada no es válida");
    }

    try {
      const data = await solicitud(`/caja/activa/${idSucursal}`);
      return data.caja || null;
    } catch (error) {
      if (error.estado === 404) return null;
      throw error;
    }
  },

  // Envía una venta usando el contrato existente del backend.
  // Este método solo se ejecutará cuando integremos el cobro.
  async registrarVenta({
    idSucursal,
    idEmpleado,
    tipoComprobante,
    nombreCliente,
    nit,
    nrc,
    metodoPago,
    pedido,
  }) {
    if (
      !Number.isInteger(idSucursal) ||
      idSucursal <= 0 ||
      !Number.isInteger(idEmpleado) ||
      idEmpleado <= 0
    ) {
      throw new Error(
        "Se necesita un empleado y una sucursal válidos.",
      );
    }

    if (!Array.isArray(pedido) || pedido.length === 0) {
      throw new Error("El pedido no puede estar vacío.");
    }

    // La API recibe identificadores y cantidades, no precios.
    const items = pedido.map((item) => ({
      id_producto: item.id_producto,
      cantidad: item.cantidad,
    }));

    // Reutiliza el cliente HTTP existente y su token de sesión.
    return solicitud("/ventas", {
      metodo: "POST",
      cuerpo: {
        id_sucursal: idSucursal,
        id_empleado: idEmpleado,
        tipo_comprobante: tipoComprobante,
        nombre_cliente:
          tipoComprobante === "CCF"
            ? nombreCliente.trim()
            : "Consumidor Final",
        nit: tipoComprobante === "CCF" ? nit.trim() : null,
        nrc: tipoComprobante === "CCF" ? nrc.trim() : null,
        metodo_pago: metodoPago,
        items,
      },
    });
  },
};

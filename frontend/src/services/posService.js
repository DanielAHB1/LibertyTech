import { solicitud } from "../rrhh_login_pantalla-caja/services/http.js";

const API_BASE = "/api/productos";

export const posService = {
  // Consulta los productos disponibles de una sucursal.
  async obtenerProductos(idSucursal = 1) {
    if (!Number.isInteger(idSucursal) || idSucursal <= 0) {
      throw new Error("La sucursal seleccionada no es válida");
    }

    const response = await fetch(
      `${API_BASE}?id_sucursal=${idSucursal}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
      },
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.mensaje ||
          `Error HTTP ${response.status} al cargar productos`,
      );
    }

    return data.productos || [];
  },

  // Consulta si existe una caja abierta en la sucursal.
  async obtenerCajaActiva(idSucursal = 1) {
    if (!Number.isInteger(idSucursal) || idSucursal <= 0) {
      throw new Error("La sucursal seleccionada no es válida");
    }

    const response = await fetch(
      `/api/caja/activa/${idSucursal}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
      },
    );

    const data = await response.json().catch(() => ({}));

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(
        data.mensaje || "Error al consultar la caja",
      );
    }

    return data.caja;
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

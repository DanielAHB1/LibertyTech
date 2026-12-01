import { CLAVE_TOKEN } from '../rrhh_login_pantalla-caja/services/http.js';

const API_INVENTARIO = '/api/inventario';
const API_PRODUCTOS = '/api/productos';

const conToken = (headers) => {
  const token = sessionStorage.getItem(CLAVE_TOKEN);
  return token ? { ...headers, Authorization: `Bearer ${token}` } : headers;
};

const procesarRespuesta = async (response, mensajeErrorDefault) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detalle = data.detalle || data.error ? ` (${data.detalle || data.error})` : '';
    throw new Error(`${data.mensaje || mensajeErrorDefault}${detalle}`);
  }
  return data;
};

const querySucursal = (idSucursal, extra = '') => {
  const params = new URLSearchParams();
  if (idSucursal) params.set('id_sucursal', idSucursal);
  if (extra) {
    const [k, v] = extra.split('=');
    params.set(k, v);
  }
  const str = params.toString();
  return str ? `?${str}` : '';
};

export const inventarioService = {
  // GET /api/inventario/estado?id_sucursal=1
  async obtenerEstado(idSucursal) {
    const response = await fetch(`${API_INVENTARIO}/estado${querySucursal(idSucursal)}`, {
      method: 'GET',
      headers: conToken({ Accept: 'application/json' }),
    });
    const data = await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al consultar el inventario`
    );
    return {
      insumos: data.insumos || [],
      productosReventa: data.productosReventa || [],
    };
  },

  // GET /api/inventario/alertas?id_sucursal=1
  async obtenerAlertas(idSucursal) {
    const response = await fetch(`${API_INVENTARIO}/alertas${querySucursal(idSucursal)}`, {
      method: 'GET',
      headers: conToken({ Accept: 'application/json' }),
    });
    const data = await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al consultar alertas de stock`
    );
    return data.alertasStockMinimo || [];
  },

  // GET /api/inventario/movimientos?id_sucursal=1
  async obtenerMovimientos(idSucursal) {
    const response = await fetch(`${API_INVENTARIO}/movimientos${querySucursal(idSucursal)}`, {
      method: 'GET',
      headers: conToken({ Accept: 'application/json' }),
    });
    const data = await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al consultar el historial de movimientos`
    );
    return data.movimientos || [];
  },

  // GET /api/productos?id_sucursal=1&todos=1 (activos e inactivos de la sucursal)
  async obtenerCatalogoCompleto(idSucursal) {
    const response = await fetch(`${API_PRODUCTOS}${querySucursal(idSucursal, 'todos=1')}`, {
      method: 'GET',
      headers: conToken({ Accept: 'application/json' }),
    });
    const data = await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al cargar el catálogo de productos`
    );
    return data.productos || [];
  },

  // POST /api/productos (crea INSUMO, ELABORADO o REVENTA)
  async crearProducto(producto) {
    const response = await fetch(API_PRODUCTOS, {
      method: 'POST',
      headers: conToken({
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }),
      body: JSON.stringify(producto),
    });
    return await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al registrar el artículo`
    );
  },

  // PUT /api/productos/:id
  async actualizarProducto(idProducto, producto) {
    const response = await fetch(`${API_PRODUCTOS}/${idProducto}`, {
      method: 'PUT',
      headers: conToken({
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }),
      body: JSON.stringify(producto),
    });
    return await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al actualizar el artículo`
    );
  },

  // PATCH /api/productos/:id/estado
  async cambiarEstadoProducto(idProducto, activo) {
    const response = await fetch(`${API_PRODUCTOS}/${idProducto}/estado`, {
      method: 'PATCH',
      headers: conToken({
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }),
      body: JSON.stringify({ activo }),
    });
    return await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al cambiar el estado del artículo`
    );
  },

  // GET /api/inventario/elaborados?id_sucursal=1
  async obtenerProductosElaborados(idSucursal) {
    const response = await fetch(`${API_INVENTARIO}/elaborados${querySucursal(idSucursal)}`, {
      method: 'GET',
      headers: conToken({ Accept: 'application/json' }),
    });
    const data = await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al cargar el menú elaborado`
    );
    return data.elaborados || [];
  },

  // GET /api/inventario/recetas/:idProducto
  async obtenerReceta(idProducto) {
    const response = await fetch(`${API_INVENTARIO}/recetas/${idProducto}`, {
      method: 'GET',
      headers: conToken({ Accept: 'application/json' }),
    });
    const data = await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al consultar la receta`
    );
    return data.ingredientes || [];
  },

  // POST /api/inventario/recetas/insumo
  async guardarInsumoReceta(item) {
    const response = await fetch(`${API_INVENTARIO}/recetas/insumo`, {
      method: 'POST',
      headers: conToken({
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }),
      body: JSON.stringify(item),
    });
    return await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al guardar el ingrediente en la receta`
    );
  },

  // DELETE /api/inventario/recetas/insumo/:idReceta
  async eliminarInsumoReceta(idReceta) {
    const response = await fetch(`${API_INVENTARIO}/recetas/insumo/${idReceta}`, {
      method: 'DELETE',
      headers: conToken({ Accept: 'application/json' }),
    });
    return await procesarRespuesta(
      response,
      `Error HTTP ${response.status} al eliminar el ingrediente`
    );
  },
};

import test from "node:test";
import assert from "node:assert/strict";
import { posService } from "../src/services/posService.js";

// Simula el token sin iniciar sesión realmente.
Object.defineProperty(globalThis, "sessionStorage", {
  configurable: true,
  value: {
    getItem: (clave) =>
      clave === "origenes_token" ? "token-de-prueba" : null,
  },
});

// Crea respuestas HTTP simuladas para las pruebas.
function respuestaHTTP(estado, datos) {
  return {
    ok: estado >= 200 && estado < 300,
    status: estado,
    json: async () => datos,
  };
}

// Datos mínimos de una venta de prueba.
const ventaBase = {
  idSucursal: 1,
  idEmpleado: 2,
  tipoComprobante: "FCF",
  nombreCliente: "",
  nit: "",
  nrc: "",
  metodoPago: "EFECTIVO",
  pedido: [
    {
      id_producto: 14,
      nombre: "Latte Grande",
      precio: 3.75,
      cantidad: 2,
    },
  ],
};

test("FCF: envía los campos correctos sin precios del cliente", async (t) => {
  let solicitudRecibida;

  t.mock.method(globalThis, "fetch", async (ruta, opciones) => {
    solicitudRecibida = { ruta, opciones };

    return respuestaHTTP(201, {
      ok: true,
      venta: { id_venta: 10 },
    });
  });

  const resultado = await posService.registrarVenta(ventaBase);

  assert.equal(solicitudRecibida.ruta, "/api/ventas");
  assert.equal(solicitudRecibida.opciones.method, "POST");
  assert.equal(
    solicitudRecibida.opciones.headers.Authorization,
    "Bearer token-de-prueba",
  );

  assert.deepEqual(
    JSON.parse(solicitudRecibida.opciones.body),
    {
      id_sucursal: 1,
      id_empleado: 2,
      tipo_comprobante: "FCF",
      nombre_cliente: "Consumidor Final",
      nit: null,
      nrc: null,
      metodo_pago: "EFECTIVO",
      items: [
        { id_producto: 14, cantidad: 2 },
      ],
    },
  );

  assert.equal(resultado.venta.id_venta, 10);
});

test("CCF: envía los datos fiscales del cliente", async (t) => {
  let cuerpoEnviado;

  t.mock.method(globalThis, "fetch", async (_, opciones) => {
    cuerpoEnviado = JSON.parse(opciones.body);

    return respuestaHTTP(201, {
      ok: true,
      venta: { id_venta: 11 },
    });
  });

  await posService.registrarVenta({
    ...ventaBase,
    tipoComprobante: "CCF",
    nombreCliente: " Empresa de prueba ",
    nit: " 0614-010101-101-1 ",
    nrc: " 123456-7 ",
    metodoPago: "TARJETA",
  });

  assert.equal(cuerpoEnviado.tipo_comprobante, "CCF");
  assert.equal(cuerpoEnviado.nombre_cliente, "Empresa de prueba");
  assert.equal(cuerpoEnviado.nit, "0614-010101-101-1");
  assert.equal(cuerpoEnviado.nrc, "123456-7");
  assert.equal(cuerpoEnviado.metodo_pago, "TARJETA");
});

test("Rechaza un pedido vacío", async () => {
  await assert.rejects(
    posService.registrarVenta({
      ...ventaBase,
      pedido: [],
    }),
    /El pedido no puede estar vacío/,
  );
});

test("Rechaza un empleado inválido", async () => {
  await assert.rejects(
    posService.registrarVenta({
      ...ventaBase,
      idEmpleado: 0,
    }),
    /empleado y una sucursal válidos/,
  );
});

test("Conserva el mensaje de stock insuficiente del servidor", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    respuestaHTTP(400, {
      ok: false,
      mensaje: "Stock insuficiente",
    }),
  );

  await assert.rejects(
    posService.registrarVenta(ventaBase),
    /Stock insuficiente/,
  );
});

test("Consulta el catálogo de la sucursal solicitada", async (t) => {
  let rutaConsultada;

  t.mock.method(globalThis, "fetch", async (ruta) => {
    rutaConsultada = ruta;

    return respuestaHTTP(200, {
      ok: true,
      productos: [
        { id_producto: 14, nombre: "Latte Grande" },
      ],
    });
  });

  const productos = await posService.obtenerProductos(2);

  assert.equal(rutaConsultada, "/api/productos?id_sucursal=2");
  assert.equal(productos.length, 1);
  assert.equal(productos[0].id_producto, 14);
});

test("Devuelve null cuando no existe caja abierta", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    respuestaHTTP(404, {
      ok: false,
      mensaje: "No hay caja abierta",
    }),
  );

  const caja = await posService.obtenerCajaActiva(1);

  assert.equal(caja, null);
});

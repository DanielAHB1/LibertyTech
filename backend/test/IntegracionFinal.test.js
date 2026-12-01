const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const Module = require('node:module');

// SQL simulado: registra las consultas y comprueba la frontera transaccional.
let consultas, commits, rollbacks, producto, duplicada, fallarDetalle;
class Transaction {
  constructor() { this._aborted = false; }
  async begin() {}
  async commit() { commits++; }
  async rollback() { rollbacks++; }
}
class Request {
  constructor() { this.params = {}; }
  input(k, _tipo, valor) { this.params[k] = valor; return this; }
  async query(q) {
    consultas.push({ q, params: this.params });
    if (/FROM Sucursal WHERE/i.test(q)) return { recordset: [{ id_sucursal: 1 }] };
    if (/FROM proveedores WITH/i.test(q)) return { recordset: [{ id_proveedor: 1, empresa: 'Prueba', dias_credito: 0 }] };
    if (/INNER JOIN Proveedor_Compras/i.test(q)) return { recordset: duplicada ? [{ id_compra: 3 }] : [] };
    if (/INSERT INTO Compras /i.test(q)) return { recordset: [{ id_compra: 3 }] };
    if (/FROM Productos WITH/i.test(q)) return { recordset: [producto] };
    if (/FROM Empleado\s+WHERE/i.test(q)) return { recordset: [{ id_empleado: 2, nombre: 'Prueba', salario_mensual: 800 }] };
    if (/INSERT INTO Planilla\s*\(/i.test(q)) return { recordset: [{ id_planilla: 7 }] };
    if (fallarDetalle && /INSERT INTO Detalle_(Compra|Planilla)/i.test(q)) throw new Error('Fallo de detalle simulado');
    return { recordset: [] };
  }
}
const dbPath = require.resolve('../src/config/db');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {
  getPool: async () => ({ request: () => new Request() }), sql: { Transaction, Request, Int: 0, NVarChar: () => 0, Decimal: () => 0, Date: 0, MAX: -1, ISOLATION_LEVEL: { SERIALIZABLE: 1 } }
} };
const compras = require('../src/services/ComprasyProveedores');
const inventario = require('../src/services/Inventariorecetas');
const controller = require('../src/controllers/InventarioController');
const nomina = require('../src/services/NominaService');
const { hashPassword, verifyPassword } = require('../src/services/passwordService');
const datosCompra = { id_proveedor: 1, id_sucursal: 1, numero_factura: 'TEST-001', items: [{ id_producto: 1, cantidad: 2, costo_unitario: 1 }] };
const periodo = { id_sucursal: 1, periodo_inicio: '2026-11-16', periodo_fin: '2026-11-30', fecha_pago: '2026-11-30' };
const reiniciar = () => {
  consultas = []; commits = 0; rollbacks = 0; duplicada = false; fallarDetalle = false;
  producto = { id_producto: 1, id_sucursal: 1, nombre: 'Insumo', tipo: 'INSUMO', activo: true, stock_actual: 10, unidad: 'g' };
};
test('Compra válida guarda factura, detalle y entrada de Kardex antes de confirmar', async () => {
  reiniciar();
  const r = await compras.registrarCompra(datosCompra);
  assert.equal(r.inventario.itemsActualizados[0].nuevoStock, 12);
  assert.equal(commits, 1);
  assert.ok(consultas.some(({q, params}) => /INSERT INTO Detalle_Compra/.test(q) && params.id_compra === 3));
  assert.ok(consultas.some(({q, params}) => /INSERT INTO Movimientos_Inventario/.test(q) && params.stock_anterior === 10 && params.stock_nuevo === 12));
});
test('Compra rechaza duplicados, otra sucursal, elaborados, desactivados e Infinity', async () => {
  reiniciar(); duplicada = true;
  await assert.rejects(compras.registrarCompra(datosCompra), e => e.statusCode === 409);
  for (const campos of [{ id_sucursal: 2 }, { tipo: 'ELABORADO' }, { activo: false }]) {
    reiniciar(); Object.assign(producto, campos);
    await assert.rejects(compras.registrarCompra(datosCompra), e => e.statusCode === 400);
    assert.equal(commits, 0); assert.equal(rollbacks, 1);
  }
  reiniciar();
  await assert.rejects(compras.registrarCompra({ ...datosCompra, items: [{ id_producto: 1, cantidad: Infinity, costo_unitario: 1 }] }), e => e.statusCode === 400);
});
test('Error de detalle de compra revierte la transacción', async () => {
  reiniciar(); fallarDetalle = true;
  await assert.rejects(compras.registrarCompra(datosCompra), /Fallo de detalle/);
  assert.equal(commits, 0); assert.equal(rollbacks, 1);
});
test('Nómina guarda detalle individual antes del commit y revierte ante fallo', async () => {
  reiniciar();
  const r = await nomina.generarPlanilla(periodo);
  assert.equal(r.id_planilla, 7); assert.equal(commits, 1);
  assert.ok(consultas.some(({q, params}) => /INSERT INTO Detalle_Planilla/.test(q) && params.id_planilla === 7 && params.id_empleado === 2));
  reiniciar(); fallarDetalle = true;
  await assert.rejects(nomina.generarPlanilla(periodo), /Fallo de detalle/);
  assert.equal(commits, 0); assert.equal(rollbacks, 1);
});
test('Inventario conserva contratos JSON esperados por el frontend', async () => {
  const cambios = { obtenerEstadoInventario: async () => ({ insumos: [1], productosReventa: [] }), obtenerAlertasStockMinimo: async () => [2], obtenerMovimientosInventario: async () => [3], obtenerProductosElaborados: async () => [4], obtenerReceta: async () => [5] };
  const originales = Object.fromEntries(Object.keys(cambios).map(k => [k, inventario[k]]));
  Object.assign(inventario, cambios);
  try {
    for (const [metodo, propiedad, valor] of [['consultarEstado','insumos',1],['consultarAlertas','alertasStockMinimo',2],['consultarMovimientos','movimientos',3],['obtenerProductosElaborados','elaborados',4],['obtenerReceta','ingredientes',5]]) {
      let body;
      const res = { status(n) { assert.equal(n, 200); return this; }, json(x) { body = x; return this; } };
      await controller[metodo]({ query: { id_sucursal: 1 }, params: { idProducto: 4 } }, res);
      assert.deepEqual(body[propiedad], [valor]);
    }
  } finally { Object.assign(inventario, originales); }
});
test('Rutas de inventario llaman métodos existentes y compras no bloquea el login global', async () => {
  const originalLoad = Module._load;
  const rutas = [];
  const token = () => {};
  const role = () => () => {};
  const router = Object.fromEntries(['use','get','post','put','patch','delete'].map(m => [m, (...args) => rutas.push({ m, args })]));
  Module._load = function(name, ...args) {
    if (name === 'express') return { Router: () => router };
    if (name.endsWith('/middlewares/auth')) return { verificarToken: token, permitirRoles: role, restringirSucursal: () => {} };
    return originalLoad.call(this, name, ...args);
  };
  try {
    require('../src/routes/InventarioRoutes');
    for (const path of ['/estado','/alertas','/movimientos']) {
      const handler = rutas.find(r => r.m === 'get' && r.args[0] === path).args.at(-1);
      reiniciar();
      let status;
      await handler({ query: { id_sucursal: 1 } }, { status(n) { status=n; return this; }, json() {} });
      assert.equal(status, 200);
    }
    assert.equal(rutas.filter(r => String(r.args[0]).startsWith('/productos')).length, 0);
    rutas.length = 0;
    require('../src/routes/ComprasyProveedoresRoutes');
    assert.equal(rutas.length, 8);
    assert.ok(rutas.every(r => r.m !== 'use' && r.args[1][0] === token));
  } finally { Module._load = originalLoad; }
});
test('Contraseña scrypt antigua se verifica y requiere actualización, sin aceptar clave errónea', async () => {
  const clave = 'clave-ficticia-de-prueba';
  const salt = crypto.randomBytes(16).toString('hex');
  const derivada = crypto.scryptSync(clave, salt, 64).toString('hex');
  const antigua = `scrypt$${salt}$${derivada}`;
  assert.deepEqual(await verifyPassword(clave, antigua), { valid: true, needsRehash: true });
  assert.deepEqual(await verifyPassword('otra', antigua), { valid: false, needsRehash: false });
  assert.deepEqual(await verifyPassword(clave, await hashPassword(clave)), { valid: true, needsRehash: false });
});

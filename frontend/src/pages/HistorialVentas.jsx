import { useMemo, useState } from "react";
import { useSesion } from "../rrhh_login_pantalla-caja/context/SesionContext.jsx";
import { useCargaAsync } from "../rrhh_login_pantalla-caja/hooks/useCargaAsync.js";
import { ventasService } from "../services/ventasService.js";
import { aDinero, aFechaHora } from "../rrhh_login_pantalla-caja/utils/formato.js";
import EncabezadoPagina from "../rrhh_login_pantalla-caja/components/EncabezadoPagina.jsx";
import "./HistorialVentas.css";
import { Cargando, ErrorCarga, Vacio } from "../rrhh_login_pantalla-caja/components/Estados.jsx";

const METODOS = { EFECTIVO: "Efectivo", TARJETA: "Tarjeta", BITCOIN: "Bitcoin / Chivo" };
const COMPROBANTES = { FCF: "Factura", CCF: "Crédito fiscal" };
const NOMBRE_COMPROBANTE = { FCF: "Factura de Consumidor Final", CCF: "Comprobante de Crédito Fiscal" };

const consultarVentas = () => ventasService.obtenerVentas();

// Suma importes en centavos para evitar errores de redondeo.
const sumar = (lista) => lista.reduce((total, v) => total + Math.round(Number(v.total) * 100), 0) / 100;

const fechaLocal = (f) => (f ? new Date(f).toISOString().slice(0, 10) : "");

export default function HistorialVentas() {
  const { usuario } = useSesion();
  const rol = String(usuario?.rol || "").toUpperCase();
  const { datos: ventas, cargando, error, cargar } = useCargaAsync(consultarVentas, []);

  const [busqueda, setBusqueda] = useState("");
  const [metodo, setMetodo] = useState("");
  const [comprobante, setComprobante] = useState("");
  const [fecha, setFecha] = useState("");
  const [seleccionada, setSeleccionada] = useState(null);
  const [factura, setFactura] = useState(null);
  const [preparando, setPreparando] = useState(false);

  // Consulta la venta completa (incluye la dirección de la sucursal) y abre la impresión.
  async function imprimirFactura(venta) {
    setPreparando(true);
    let completa = venta;
    try {
      completa = { ...venta, ...(await ventasService.obtenerVenta(venta.id_venta)) };
    } catch {
      // Si falla la consulta, se imprime con los datos de la lista.
    }
    setPreparando(false);
    setFactura(completa);
    setTimeout(() => {
      window.print();
      setFactura(null);
    }, 100);
  }

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return ventas.filter((v) => {
      if (metodo && v.metodo_pago !== metodo) return false;
      if (comprobante && v.tipo_comprobante !== comprobante) return false;
      if (fecha && fechaLocal(v.fecha) !== fecha) return false;
      if (!q) return true;
      const texto = `${v.numero_correlativo} ${v.cajero} ${v.nombre_cliente} ${v.nit || ""}`.toLowerCase();
      return texto.includes(q);
    });
  }, [ventas, busqueda, metodo, comprobante, fecha]);

  const resumen = useMemo(() => ({
    total: sumar(filtradas),
    efectivo: sumar(filtradas.filter((v) => v.metodo_pago === "EFECTIVO")),
    tarjeta: sumar(filtradas.filter((v) => v.metodo_pago === "TARJETA")),
    bitcoin: sumar(filtradas.filter((v) => v.metodo_pago === "BITCOIN")),
  }), [filtradas]);

  const descripcion = rol === "CAJERO"
    ? "Ventas que registraste en tu sucursal."
    : `Todas las ventas registradas en ${usuario?.sucursal || "tu sucursal"}.`;

  const hayFiltros = busqueda || metodo || comprobante || fecha;
  const limpiar = () => { setBusqueda(""); setMetodo(""); setComprobante(""); setFecha(""); };

  return (
    <div className="o7-pagina">
      <EncabezadoPagina seccion="Ventas" titulo="Historial de ventas" descripcion={descripcion}>
        <button type="button" className="o7-btn o7-btn--secundario" onClick={cargar} disabled={cargando}>
          {cargando ? "Actualizando..." : "Actualizar"}
        </button>
      </EncabezadoPagina>

      <dl className="o7-datos">
        <div><dt>Ventas</dt><dd>{filtradas.length}</dd></div>
        <div><dt>Total vendido</dt><dd>{aDinero(resumen.total)}</dd></div>
        <div><dt>Efectivo</dt><dd>{aDinero(resumen.efectivo)}</dd></div>
        <div><dt>Tarjeta</dt><dd>{aDinero(resumen.tarjeta)}</dd></div>
        <div><dt>Bitcoin / Chivo</dt><dd>{aDinero(resumen.bitcoin)}</dd></div>
      </dl>

      <div className="o7-filtros">
        <input type="search" placeholder="Buscar por correlativo, cajero, cliente o NIT" aria-label="Buscar venta"
          value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <input type="date" aria-label="Filtrar por fecha" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <select aria-label="Filtrar por método de pago" value={metodo} onChange={(e) => setMetodo(e.target.value)}>
          <option value="">Todos los métodos</option>
          {Object.entries(METODOS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
        </select>
        <select aria-label="Filtrar por comprobante" value={comprobante} onChange={(e) => setComprobante(e.target.value)}>
          <option value="">Todos los comprobantes</option>
          {Object.entries(COMPROBANTES).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
        </select>
        {hayFiltros && <button type="button" className="o7-btn o7-btn--fantasma" onClick={limpiar}>Limpiar filtros</button>}
      </div>

      {cargando && ventas.length === 0 ? <Cargando texto="Cargando ventas..." /> :
        error ? <ErrorCarga texto={error} onReintentar={cargar} /> :
          filtradas.length === 0 ? (
            hayFiltros
              ? <Vacio titulo="Sin resultados" texto="Ninguna venta coincide con los filtros seleccionados." />
              : <Vacio titulo="Aún no hay ventas" texto="Las ventas cobradas en el punto de venta aparecerán aquí." />
          ) : (
            <div className="o7-tarjeta o7-tarjeta--tabla">
              <table className="o7-tabla">
                <thead>
                  <tr>
                    <th>Comprobante</th><th>Fecha y hora</th><th>Cajero</th><th>Cliente</th>
                    <th>Pago</th><th className="num">Total</th><th />
                  </tr>
                </thead>
                <tbody>
                  {filtradas.map((v) => (
                    <tr key={v.id_venta}>
                      <td data-label="Comprobante">
                        <span className="o7-chip">{v.tipo_comprobante}</span> N.º {v.numero_correlativo}
                      </td>
                      <td data-label="Fecha">{aFechaHora(v.fecha)}</td>
                      <td data-label="Cajero">{v.cajero}</td>
                      <td data-label="Cliente">{v.nombre_cliente}</td>
                      <td data-label="Pago">{METODOS[v.metodo_pago] || v.metodo_pago}</td>
                      <td data-label="Total" className="num"><strong>{aDinero(v.total)}</strong></td>
                      <td className="o7-tabla__acciones">
                        <button type="button" className="o7-btn o7-btn--fantasma" onClick={() => setSeleccionada(v)}>Ver detalle</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

      {seleccionada && (
        <div className="o7-modal" role="dialog" aria-modal="true" aria-labelledby="hv-titulo"
          onClick={(e) => { if (e.target === e.currentTarget) setSeleccionada(null); }}>
          <div className="o7-modal__caja">
            <h3 id="hv-titulo">
              {COMPROBANTES[seleccionada.tipo_comprobante] || seleccionada.tipo_comprobante} N.º {seleccionada.numero_correlativo}
            </h3>
            <p className="o7-texto-suave">
              Venta #{seleccionada.id_venta} · {aFechaHora(seleccionada.fecha)} · {seleccionada.sucursal}
            </p>
            <dl className="o7-datos o7-datos--compacto">
              <div><dt>Cajero</dt><dd>{seleccionada.cajero}</dd></div>
              <div><dt>Método de pago</dt><dd>{METODOS[seleccionada.metodo_pago] || seleccionada.metodo_pago}</dd></div>
              <div><dt>Cliente</dt><dd>{seleccionada.nombre_cliente}</dd></div>
              {seleccionada.tipo_comprobante === "CCF" && (
                <>
                  <div><dt>NIT</dt><dd>{seleccionada.nit || "—"}</dd></div>
                  <div><dt>NRC</dt><dd>{seleccionada.nrc || "—"}</dd></div>
                </>
              )}
            </dl>
            <table className="o7-tabla">
              <thead><tr><th>Producto</th><th className="num">Cant.</th><th className="num">Precio</th><th className="num">Subtotal</th></tr></thead>
              <tbody>
                {(seleccionada.detalle || []).map((linea, i) => (
                  <tr key={`${linea.id_producto}-${i}`}>
                    <td data-label="Producto">{linea.nombre}</td>
                    <td data-label="Cantidad" className="num">{linea.cantidad}</td>
                    <td data-label="Precio" className="num">{aDinero(linea.precio)}</td>
                    <td data-label="Subtotal" className="num">{aDinero(linea.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="o7-datos o7-datos--compacto">
              <div><dt>Subtotal sin IVA</dt><dd>{aDinero(seleccionada.subtotal)}</dd></div>
              <div><dt>IVA (13 %)</dt><dd>{aDinero(seleccionada.iva_13)}</dd></div>
              <div><dt>Total</dt><dd><strong>{aDinero(seleccionada.total)}</strong></dd></div>
            </dl>
            <div className="o7-fila-acciones">
              <button type="button" className="o7-btn o7-btn--secundario" onClick={() => setSeleccionada(null)}>Cerrar</button>
              <button type="button" className="o7-btn o7-btn--primario" onClick={() => imprimirFactura(seleccionada)} disabled={preparando}>
                {preparando ? "Preparando..." : "Imprimir factura"}
              </button>
            </div>
          </div>
        </div>
      )}
      <p className="o7-texto-suave">Las ventas registradas no se pueden editar ni eliminar.</p>

      {factura && (
        <section className="hv-factura" aria-hidden="true">
          <header className="hv-factura__encabezado">
            <div>
              <h2>Orígenes SV</h2>
              <p>{factura.sucursal}</p>
              {factura.direccion_sucursal && <p>{factura.direccion_sucursal}</p>}
            </div>
            <div className="hv-factura__tipo">
              <strong>{NOMBRE_COMPROBANTE[factura.tipo_comprobante] || factura.tipo_comprobante}</strong>
              <span>N.º {factura.numero_correlativo}</span>
            </div>
          </header>
          <dl className="hv-factura__datos">
            <div><dt>Fecha y hora</dt><dd>{aFechaHora(factura.fecha)}</dd></div>
            <div><dt>Cliente</dt><dd>{factura.nombre_cliente}</dd></div>
            {factura.tipo_comprobante === "CCF" && (
              <>
                <div><dt>NIT</dt><dd>{factura.nit || "—"}</dd></div>
                <div><dt>NRC</dt><dd>{factura.nrc || "—"}</dd></div>
              </>
            )}
            <div><dt>Atendió</dt><dd>{factura.cajero}</dd></div>
            <div><dt>Método de pago</dt><dd>{METODOS[factura.metodo_pago] || factura.metodo_pago}</dd></div>
          </dl>
          <table className="hv-factura__tabla">
            <thead><tr><th>Cant.</th><th>Descripción</th><th>Precio unit.</th><th>Subtotal</th></tr></thead>
            <tbody>
              {(factura.detalle || []).map((linea, i) => (
                <tr key={`${linea.id_producto}-${i}`}>
                  <td>{linea.cantidad}</td>
                  <td>{linea.nombre}</td>
                  <td>{aDinero(linea.precio)}</td>
                  <td>{aDinero(linea.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="hv-factura__totales">
            <div><dt>Subtotal sin IVA</dt><dd>{aDinero(factura.subtotal)}</dd></div>
            <div><dt>IVA (13 %)</dt><dd>{aDinero(factura.iva_13)}</dd></div>
            <div className="hv-factura__total"><dt>Total</dt><dd>{aDinero(factura.total)}</dd></div>
          </dl>
          <p className="hv-factura__nota">Venta #{factura.id_venta} · Reimpresión desde el historial de ventas.</p>
          <p className="hv-factura__nota">Comprobante académico. No constituye un DTE autorizado.</p>
        </section>
      )}
    </div>
  );
}

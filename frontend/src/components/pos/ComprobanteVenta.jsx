import "./ComprobanteVenta.css";

function ComprobanteVenta({ venta }) {
  // No muestra comprobantes sin una venta registrada.
  if (!venta) {
    return null;
  }

  const formatearDinero = (valor) => {
    const numero = Number(valor);
    return Number.isFinite(numero)
      ? `$${numero.toFixed(2)}`
      : "No disponible";
  };

  const tipoComprobante =
    venta.tipo_comprobante === "CCF"
      ? "Comprobante de Crédito Fiscal"
      : "Factura de Consumidor Final";

  const mediosPago = {
    EFECTIVO: "Efectivo",
    TARJETA: "Tarjeta",
    BITCOIN: "Bitcoin / Chivo",
  };

  const metodoPago =
    mediosPago[venta.metodo_pago] || venta.metodo_pago;

  // Abre las opciones de impresión y guardado como PDF.
  function imprimirComprobante() {
    window.print();
  }

  return (
    <section
      className="pos-comprobante"
      aria-labelledby="pos-comprobante-titulo"
    >
      <div className="pos-comprobante__encabezado">
        <p>Orígenes SV</p>
        <h2 id="pos-comprobante-titulo">
          Venta registrada
        </h2>
        <span>{tipoComprobante}</span>
      </div>

      <div className="pos-comprobante__datos">
        <p>
          <strong>Correlativo:</strong>{" "}
          #{venta.numero_correlativo}
        </p>
        <p>
          <strong>Venta:</strong> #{venta.id_venta}
        </p>
        <p>
          <strong>Sucursal:</strong>{" "}
          {venta.id_sucursal}
        </p>
        <p>
          <strong>Cliente:</strong>{" "}
          {venta.nombre_cliente}
        </p>
        <p>
          <strong>Método de pago:</strong>{" "}
          {metodoPago}
        </p>

        {venta.tipo_comprobante === "CCF" && (
          <>
            <p>
              <strong>NIT:</strong> {venta.nit}
            </p>
            <p>
              <strong>NRC:</strong> {venta.nrc}
            </p>
          </>
        )}
      </div>

      <h3>Detalle del pedido</h3>

      <ul className="pos-comprobante__productos">
        {(venta.detalle || []).map((item, indice) => (
          <li key={`${item.id_producto}-${indice}`}>
            <div>
              <strong>{item.nombre}</strong>
              <span>
                {item.cantidad} ×{" "}
                {formatearDinero(item.precio)}
              </span>
            </div>

            <strong>
              {formatearDinero(item.subtotal)}
            </strong>
          </li>
        ))}
      </ul>

      <div className="pos-comprobante__totales">
        <div>
          <span>Subtotal sin IVA</span>
          <span>{formatearDinero(venta.subtotal)}</span>
        </div>

        <div>
          <span>IVA (13 %)</span>
          <span>{formatearDinero(venta.iva_13)}</span>
        </div>

        <div className="pos-comprobante__total">
          <strong>Total cobrado</strong>
          <strong>{formatearDinero(venta.total)}</strong>
        </div>
      </div>

      <p className="pos-comprobante__nota">
        Importes y correlativo devueltos por el servidor.
      </p>

      <p className="pos-comprobante__nota">
        Comprobante académico. No constituye un DTE autorizado.
      </p>

      <div className="pos-comprobante__acciones">
        <button
          type="button"
          className="pos-comprobante__imprimir"
          onClick={imprimirComprobante}
        >
          Imprimir / Guardar PDF
        </button>
      </div>
    </section>
  );
}

export default ComprobanteVenta;

import { useState } from "react";
import "./FormularioCobro.css";

function FormularioCobro({ total, mensajeCobro, cobroDisponible }) {
  // Guarda las opciones seleccionadas para realizar el cobro.
  const [metodoPago, setMetodoPago] = useState("EFECTIVO");
  const [tipoComprobante, setTipoComprobante] = useState("FCF");

  // Guarda los datos del cliente cuando solicita CCF.
  const [nombreCliente, setNombreCliente] = useState("");
  const [nit, setNit] = useState("");
  const [nrc, setNrc] = useState("");

  return (
    <section className="pos-cobro" aria-labelledby="pos-cobro-titulo">
      <h2 id="pos-cobro-titulo">Cobrar pedido</h2>

      {/* Muestra el importe que pagará el cliente. */}
      <div className="pos-cobro__total">
        <span>Total a pagar</span>
        <strong>${total.toFixed(2)}</strong>
      </div>

      {/* Diferencia visualmente los pedidos listos de los pendientes. */}
      <p
        className={`pos-cobro__estado ${
          cobroDisponible
            ? "pos-cobro__estado--listo"
            : "pos-cobro__estado--pendiente"
        }`}
        role="status"
      >
        {mensajeCobro}
      </p>

      {/* Permite elegir cómo pagará el cliente. */}
      <label htmlFor="pos-metodo-pago">Método de pago</label>
      <select
        id="pos-metodo-pago"
        value={metodoPago}
        onChange={(evento) => setMetodoPago(evento.target.value)}
      >
        <option value="EFECTIVO">Efectivo</option>
        <option value="TARJETA">Tarjeta</option>
        <option value="BITCOIN">Bitcoin / Chivo</option>
      </select>

      {/* Selecciona el tipo de comprobante de la venta. */}
      <label htmlFor="pos-tipo-comprobante">Tipo de comprobante</label>
      <select
        id="pos-tipo-comprobante"
        value={tipoComprobante}
        onChange={(evento) => setTipoComprobante(evento.target.value)}
      >
        <option value="FCF">Factura de Consumidor Final</option>
        <option value="CCF">Comprobante de Crédito Fiscal</option>
      </select>

      {/* Solicita los datos fiscales únicamente cuando se elige CCF. */}
      {tipoComprobante === "CCF" && (
        <div className="pos-cobro__cliente">
          <label htmlFor="pos-nombre-cliente">Nombre del cliente</label>
          <input
            id="pos-nombre-cliente"
            type="text"
            value={nombreCliente}
            onChange={(evento) => setNombreCliente(evento.target.value)}
            required
          />

          <label htmlFor="pos-nit">NIT</label>
          <input
            id="pos-nit"
            type="text"
            value={nit}
            onChange={(evento) => setNit(evento.target.value)}
            required
          />

          <label htmlFor="pos-nrc">NRC</label>
          <input
            id="pos-nrc"
            type="text"
            value={nrc}
            onChange={(evento) => setNrc(evento.target.value)}
            required
          />
        </div>
      )}

      {/* Mantiene el registro deshabilitado hasta completar la integración. */}
      <button
        type="button"
        className="pos-cobro__confirmar"
        disabled
        aria-describedby="pos-cobro-aviso"
      >
        Confirmar cobro
      </button>

      <p id="pos-cobro-aviso" className="pos-cobro__aviso">
        El registro de ventas estará disponible cuando se complete la
        integración con el inventario.
      </p>
    </section>
  );
}

export default FormularioCobro;

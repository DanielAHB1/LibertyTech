import { useState } from "react";
import "./FormularioCobro.css";

function FormularioCobro({
  pedido,
  total,
  mensajeCobro,
  cobroDisponible,
  registroDisponible,
  procesandoVenta,
  errorVenta,
  onConfirmar,
}) {
  const [metodoPago, setMetodoPago] = useState("EFECTIVO");
  const [tipoComprobante, setTipoComprobante] = useState("FCF");

  const [nombreCliente, setNombreCliente] = useState("");
  const [nit, setNit] = useState("");
  const [nrc, setNrc] = useState("");

  const [revision, setRevision] = useState(null);

  // Detecta cambios en productos, cantidades o precios.
  const detallePedido = pedido.map((item) => [
    item.id_producto,
    item.nombre,
    item.cantidad,
    Math.round(Number(item.precio) * 100),
  ]);

  // Detecta también cualquier cambio en los datos del cobro.
  const firmaActual = JSON.stringify([
    detallePedido,
    total,
    metodoPago,
    tipoComprobante,
    nombreCliente.trim(),
    nit.trim(),
    nrc.trim(),
    cobroDisponible,
  ]);

  const revisionVigente =
    revision === firmaActual && cobroDisponible;

  // Verifica la información sin enviar ninguna venta.
  function revisarCobro(evento) {
    evento.preventDefault();

    if (!cobroDisponible || procesandoVenta) {
      return;
    }

    setRevision(firmaActual);
  }

  // Solicita el registro solo si la revisión sigue vigente.
  function confirmarCobro() {
    if (
      !revisionVigente ||
      !registroDisponible ||
      procesandoVenta
    ) {
      return;
    }

    onConfirmar({
      metodoPago,
      tipoComprobante,
      nombreCliente:
        tipoComprobante === "CCF"
          ? nombreCliente.trim()
          : "Consumidor Final",
      nit: tipoComprobante === "CCF" ? nit.trim() : "",
      nrc: tipoComprobante === "CCF" ? nrc.trim() : "",
    });
  }

  return (
    <section
      className="pos-cobro"
      aria-labelledby="pos-cobro-titulo"
    >
      <h2 id="pos-cobro-titulo">Cobrar pedido</h2>

      <div className="pos-cobro__total">
        <span>Total a pagar</span>
        <strong>${total.toFixed(2)}</strong>
      </div>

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

      <form
        className="pos-cobro__form"
        onSubmit={revisarCobro}
      >
        <label htmlFor="pos-metodo-pago">
          Método de pago
        </label>

        <select
          id="pos-metodo-pago"
          value={metodoPago}
          disabled={procesandoVenta}
          onChange={(evento) =>
            setMetodoPago(evento.target.value)
          }
        >
          <option value="EFECTIVO">Efectivo</option>
          <option value="TARJETA">Tarjeta</option>
          <option value="BITCOIN">Bitcoin / Chivo</option>
        </select>

        <label htmlFor="pos-tipo-comprobante">
          Tipo de comprobante
        </label>

        <select
          id="pos-tipo-comprobante"
          value={tipoComprobante}
          disabled={procesandoVenta}
          onChange={(evento) =>
            setTipoComprobante(evento.target.value)
          }
        >
          <option value="FCF">
            Factura de Consumidor Final
          </option>
          <option value="CCF">
            Comprobante de Crédito Fiscal
          </option>
        </select>

        {tipoComprobante === "CCF" && (
          <div className="pos-cobro__cliente">
            <label htmlFor="pos-nombre-cliente">
              Nombre del cliente
            </label>

            <input
              id="pos-nombre-cliente"
              type="text"
              value={nombreCliente}
              disabled={procesandoVenta}
              onChange={(evento) =>
                setNombreCliente(evento.target.value)
              }
              required
            />

            <label htmlFor="pos-nit">NIT</label>

            <input
              id="pos-nit"
              type="text"
              value={nit}
              disabled={procesandoVenta}
              onChange={(evento) =>
                setNit(evento.target.value)
              }
              required
            />

            <label htmlFor="pos-nrc">NRC</label>

            <input
              id="pos-nrc"
              type="text"
              value={nrc}
              disabled={procesandoVenta}
              onChange={(evento) =>
                setNrc(evento.target.value)
              }
              required
            />
          </div>
        )}

        <button
          type="submit"
          className="pos-cobro__revisar"
          disabled={!cobroDisponible || procesandoVenta}
        >
          Revisar datos del cobro
        </button>
      </form>

      {/* La revisión desaparece cuando cambian sus datos. */}
      {revisionVigente && (
        <div
          className="pos-cobro__revision"
          role="status"
        >
          <strong>Datos revisados correctamente</strong>

          <p>
            Método de pago:{" "}
            {metodoPago === "EFECTIVO"
              ? "Efectivo"
              : metodoPago === "TARJETA"
                ? "Tarjeta"
                : "Bitcoin / Chivo"}
          </p>

          <p>
            Comprobante:{" "}
            {tipoComprobante === "FCF"
              ? "Factura de Consumidor Final"
              : "Comprobante de Crédito Fiscal"}
          </p>

          {tipoComprobante === "CCF" && (
            <>
              <p>Cliente: {nombreCliente.trim()}</p>
              <p>NIT: {nit.trim()}</p>
              <p>NRC: {nrc.trim()}</p>
            </>
          )}

          <p>Productos revisados: {pedido.length}</p>
          <p>Total revisado: ${total.toFixed(2)}</p>

          <small>
            Esta revisión no registra una venta ni modifica
            el inventario.
          </small>
        </div>
      )}

      {errorVenta && (
        <p className="pos-cobro__aviso" role="alert">
          {errorVenta}
        </p>
      )}

      {/* Continúa bloqueado hasta completar las pruebas reales. */}
      <button
        type="button"
        className="pos-cobro__confirmar"
        onClick={confirmarCobro}
        disabled={
          !revisionVigente ||
          !registroDisponible ||
          procesandoVenta
        }
        aria-describedby="pos-cobro-aviso"
      >
        {procesandoVenta
          ? "Procesando venta..."
          : "Confirmar cobro"}
      </button>

      <p
        id="pos-cobro-aviso"
        className="pos-cobro__aviso"
      >
        {registroDisponible
          ? "Confirma únicamente después de revisar el pedido."
          : "El registro de ventas permanece deshabilitado hasta completar las pruebas de autenticación e inventario."}
      </p>
    </section>
  );
}

export default FormularioCobro;

import { useState } from "react";
import "./ResumenPedido.css";

function ResumenPedido({ pedido, onEliminar, onCambiarCantidad, onVaciar }) {
  const [confirmarVaciado, setConfirmarVaciado] = useState(false);

  // Calcula los importes en centavos para evitar errores decimales.
  const totalCentavos = pedido.reduce(
    (total, item) =>
      total + Math.round(Number(item.precio) * 100) * item.cantidad,
    0,
  );

  // Los precios del catálogo ya incluyen IVA del 13 %.
  const subtotalSinIvaCentavos = Math.round(totalCentavos / 1.13);
  const ivaCentavos = totalCentavos - subtotalSinIvaCentavos;

  const mostrarDinero = (centavos) => (centavos / 100).toFixed(2);

  return (
    <aside className="pos-pedido" aria-label="Resumen del pedido">
      <h2>Pedido actual</h2>

      {pedido.length === 0 ? (
        <p>Tu pedido está vacío.</p>
      ) : (
        <ul className="pos-pedido__lista">
          {pedido.map((item) => (
            <li className="pos-pedido__item" key={item.id_producto}>
              <div>
                <strong>{item.nombre}</strong>
                <p>
                  {item.cantidad} × ${Number(item.precio).toFixed(2)}
                </p>

                {/* Permite cambiar unidades sin bajar de una. */}
                <div className="pos-pedido__cantidad">
                  <button
                    type="button"
                    aria-label={`Disminuir cantidad de ${item.nombre}`}
                    disabled={item.cantidad === 1}
                    onClick={() => onCambiarCantidad(item.id_producto, -1)}
                  >
                    −
                  </button>

                  <span>{item.cantidad}</span>

                  <button
                    type="button"
                    aria-label={`Aumentar cantidad de ${item.nombre}`}
                    onClick={() => onCambiarCantidad(item.id_producto, 1)}
                  >
                    +
                  </button>
                </div>
              </div>

              <strong>
                ${(Number(item.precio) * item.cantidad).toFixed(2)}
              </strong>

              <button
                type="button"
                className="pos-pedido__eliminar"
                onClick={() => onEliminar(item.id_producto)}
                aria-label={`Eliminar ${item.nombre} del pedido`}
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Desglose informativo calculado sobre precios con IVA incluido. */}
      <div className="pos-pedido__desglose">
        <div>
          <span>Subtotal sin IVA</span>
          <span>${mostrarDinero(subtotalSinIvaCentavos)}</span>
        </div>
        <div>
          <span>IVA (13 %)</span>
          <span>${mostrarDinero(ivaCentavos)}</span>
        </div>
      </div>

      <div className="pos-pedido__total">
        <span>Total del pedido (IVA incluido)</span>
        <strong>${mostrarDinero(totalCentavos)}</strong>
      </div>

      <p className="pos-pedido__nota">
        El servidor validará los importes definitivos al registrar la venta.
      </p>

      {/* Pide confirmación antes de eliminar el pedido completo. */}
      {pedido.length > 0 && (
        <div className="pos-pedido__vaciar">
          {confirmarVaciado ? (
            <div className="pos-pedido__confirmacion">
              <p>¿Estás seguro de vaciar todo el pedido?</p>

              <button
                type="button"
                onClick={() => {
                  onVaciar();
                  setConfirmarVaciado(false);
                }}
              >
                Sí, vaciar
              </button>

              <button
                type="button"
                onClick={() => setConfirmarVaciado(false)}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmarVaciado(true)}
            >
              Vaciar pedido
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

export default ResumenPedido;

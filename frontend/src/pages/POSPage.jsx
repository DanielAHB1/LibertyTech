import { useEffect, useRef, useState } from "react";
import { useSesion } from "../rrhh_login_pantalla-caja/context/SesionContext.jsx";
import { posService } from "../services/posService";
import ProductoCard from "../components/pos/ProductoCard";
import ResumenPedido from "../components/pos/ResumenPedido";
import DetalleProducto from "../components/pos/DetalleProducto";
import FormularioCobro from "../components/pos/FormularioCobro";
import ComprobanteVenta from "../components/pos/ComprobanteVenta";
import "./POSPage.css";

// Se activará después de probar Login, ventas e inventario.
const REGISTRO_VENTAS_HABILITADO = true;

function POSContenido({ idSucursal, idEmpleado, puedeCobrar }) {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [pedido, setPedido] = useState([]);

  const [estadoCaja, setEstadoCaja] = useState({
    caja: null,
    cargando: puedeCobrar,
    error: "",
  });

  // Controla el resultado de registrar una venta.
  const [procesandoVenta, setProcesandoVenta] = useState(false);
  const [errorVenta, setErrorVenta] = useState("");
  const [ventaRegistrada, setVentaRegistrada] = useState(null);

  // Evita dos solicitudes simultáneas desde el mismo POS.
  const envioEnCurso = useRef(false);

  useEffect(() => {
    let activo = true;

    async function cargarProductos() {
      try {
        const datos = await posService.obtenerProductos(idSucursal);
        if (activo) setProductos(datos);
      } catch (err) {
        if (activo) setError(err.message);
      } finally {
        if (activo) setCargando(false);
      }
    }

    cargarProductos();

    return () => {
      activo = false;
    };
  }, [idSucursal]);

  useEffect(() => {
    if (!puedeCobrar) return;

    let activo = true;

    async function cargarCaja() {
      try {
        const caja = await posService.obtenerCajaActiva(idSucursal);

        if (activo) {
          setEstadoCaja({ caja, cargando: false, error: "" });
        }
      } catch (err) {
        if (activo) {
          setEstadoCaja({
            caja: null,
            cargando: false,
            error: err.message,
          });
        }
      }
    }

    cargarCaja();

    return () => {
      activo = false;
    };
  }, [idSucursal, puedeCobrar]);

  // Retira resultados anteriores al comenzar un nuevo pedido.
  function limpiarResultadoAnterior() {
    setVentaRegistrada(null);
    setErrorVenta("");
  }

  function agregarAlPedido(producto, cantidad) {
    if (procesandoVenta) return;

    limpiarResultadoAnterior();

    setPedido((actual) => {
      const existente = actual.find(
        (item) => item.id_producto === producto.id_producto,
      );

      if (existente) {
        return actual.map((item) =>
          item.id_producto === producto.id_producto
            ? { ...item, cantidad: item.cantidad + cantidad }
            : item,
        );
      }

      return [...actual, { ...producto, cantidad }];
    });

    setProductoSeleccionado(null);
  }

  function eliminarDelPedido(idProducto) {
    if (procesandoVenta) return;

    limpiarResultadoAnterior();

    setPedido((actual) =>
      actual.filter((item) => item.id_producto !== idProducto),
    );
  }

  function cambiarCantidadPedido(idProducto, cambio) {
    if (procesandoVenta) return;

    limpiarResultadoAnterior();

    setPedido((actual) =>
      actual.map((item) =>
        item.id_producto === idProducto
          ? {
              ...item,
              cantidad: Math.max(1, item.cantidad + cambio),
            }
          : item,
      ),
    );
  }

  function vaciarPedido() {
    if (procesandoVenta) return;

    limpiarResultadoAnterior();
    setPedido([]);
  }

  const totalCentavos = pedido.reduce(
    (total, item) =>
      total + Math.round(Number(item.precio) * 100) * item.cantidad,
    0,
  );

  const totalPedido = totalCentavos / 100;

  const cobroDisponible =
    !estadoCaja.cargando &&
    !estadoCaja.error &&
    Boolean(estadoCaja.caja) &&
    pedido.length > 0 &&
    puedeCobrar;

  const empleadoValido =
    Number.isInteger(idEmpleado) && idEmpleado > 0;

  const registroDisponible =
    REGISTRO_VENTAS_HABILITADO && empleadoValido;

  let mensajeCobro = "Pedido listo para preparar el cobro.";

  if (!puedeCobrar) {
    mensajeCobro = "Tu rol puede tomar pedidos; el cobro lo realiza el cajero.";
  } else if (estadoCaja.cargando) {
    mensajeCobro = "Verificando el estado de la caja...";
  } else if (estadoCaja.error) {
    mensajeCobro = "No se pudo verificar la caja.";
  } else if (!estadoCaja.caja) {
    mensajeCobro = "No hay una caja abierta para realizar ventas.";
  } else if (pedido.length === 0) {
    mensajeCobro = "Agrega productos al pedido para continuar.";
  }

  // Preparado para registrar una venta; el envío sigue desactivado.
  async function confirmarVenta(datosCobro) {
    if (
      !registroDisponible ||
      !cobroDisponible ||
      envioEnCurso.current
    ) {
      return;
    }

    envioEnCurso.current = true;
    setProcesandoVenta(true);
    setErrorVenta("");

    try {
      const respuesta = await posService.registrarVenta({
        idSucursal,
        idEmpleado,
        ...datosCobro,
        pedido: pedido.map((item) => ({
          id_producto: item.id_producto,
          cantidad: item.cantidad,
        })),
      });

      // Nunca muestra una factura sin confirmación del servidor.
      if (
        respuesta?.ok !== true ||
        !respuesta.venta?.id_venta
      ) {
        throw new Error(
          "No se pudo verificar el comprobante. Consulta el historial de ventas antes de intentar nuevamente.",
        );
      }

      setVentaRegistrada(respuesta.venta);
      setPedido([]);
      setProductoSeleccionado(null);
    } catch (err) {
      // Una falla de red no garantiza que la venta fue rechazada.
      setErrorVenta(
        `${err.message || "No se pudo verificar la venta."} ` +
          "Comprueba el historial antes de volver a cobrar.",
      );
    } finally {
      envioEnCurso.current = false;
      setProcesandoVenta(false);
    }
  }

  return (
    <main className="pos-page">
      <header className="pos-page__header">
        <p className="pos-page__eyebrow">Orígenes SV</p>
        <h1 className="pos-page__title">Punto de venta</h1>

        <p className="pos-page__description">
          Sucursal #{idSucursal}. Selecciona los productos
          para comenzar una venta.
        </p>

        {estadoCaja.cargando && (
          <p className="pos-page__caja">
            Consultando estado de caja...
          </p>
        )}

        {estadoCaja.error && (
          <p
            className="pos-page__caja pos-page__caja--error"
            role="alert"
          >
            Error al consultar caja: {estadoCaja.error}
          </p>
        )}

        {!estadoCaja.cargando && !estadoCaja.error && (
          <p
            className={`pos-page__caja ${
              estadoCaja.caja
                ? "pos-page__caja--abierta"
                : "pos-page__caja--cerrada"
            }`}
          >
            {estadoCaja.caja
              ? `Caja #${estadoCaja.caja.id_caja} abierta — ${estadoCaja.caja.cajero}`
              : "No hay una caja abierta para esta sucursal."}
          </p>
        )}
      </header>

      <section className="pos-catalogo">
        <h2>Productos disponibles</h2>

        <p>
          Unidades en el pedido:{" "}
          {pedido.reduce(
            (total, item) => total + item.cantidad,
            0,
          )}
        </p>

        {cargando && <p>Cargando productos...</p>}

        {error && (
          <p role="alert">
            No se pudieron cargar los productos: {error}
          </p>
        )}

        {!cargando && !error && productos.length === 0 && (
          <p>No hay productos disponibles para esta sucursal.</p>
        )}

        {!cargando && !error && (
          <>
            <div className="pos-productos">
              {productos.map((producto) => (
                <ProductoCard
                  key={producto.id_producto}
                  producto={producto}
                  onSeleccionar={() =>
                    setProductoSeleccionado(producto)
                  }
                />
              ))}
            </div>

            {productoSeleccionado && (
              <DetalleProducto
                producto={productoSeleccionado}
                onCerrar={() => setProductoSeleccionado(null)}
                onAgregar={agregarAlPedido}
              />
            )}
          </>
        )}
      </section>

      <div className="pos-venta">
        <ResumenPedido
          pedido={pedido}
          onEliminar={eliminarDelPedido}
          onCambiarCantidad={cambiarCantidadPedido}
          onVaciar={vaciarPedido}
        />

        <FormularioCobro
          pedido={pedido}
          total={totalPedido}
          mensajeCobro={mensajeCobro}
          cobroDisponible={cobroDisponible}
          registroDisponible={registroDisponible}
          procesandoVenta={procesandoVenta}
          errorVenta={errorVenta}
          onConfirmar={confirmarVenta}
        />
      </div>

      {/* Solo aparece tras recibir una venta real confirmada. */}
      {ventaRegistrada && (
        <ComprobanteVenta venta={ventaRegistrada} />
      )}
    </main>
  );
}

export default function POSPage() {
  const { usuario } = useSesion();
  const idSucursal = Number(usuario?.id_sucursal);
  const idEmpleado = Number(usuario?.id_empleado);
  const puedeCobrar = ["GERENTE", "CAJERO"].includes(
    String(usuario?.rol).toUpperCase()
  );

  if (!Number.isInteger(idSucursal) || idSucursal <= 0) {
    return (
      <main className="pos-page">
        <header className="pos-page__header">
          <h1 className="pos-page__title">Punto de venta</h1>
          <p role="alert">
            Tu usuario no tiene una sucursal válida asignada.
            Contacta al encargado de autenticación.
          </p>
        </header>
      </main>
    );
  }

  // Reinicia el pedido si cambia el empleado o la sucursal.
  return (
    <POSContenido
      key={`${idSucursal}-${idEmpleado}`}
      idSucursal={idSucursal}
      idEmpleado={idEmpleado}
      puedeCobrar={puedeCobrar}
    />
  );
}

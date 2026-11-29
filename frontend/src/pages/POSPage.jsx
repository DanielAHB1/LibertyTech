import { useEffect, useState } from "react";
import { posService } from "../services/posService";
import ProductoCard from "../components/pos/ProductoCard";
import ResumenPedido from "../components/pos/ResumenPedido";
import DetalleProducto from "../components/pos/DetalleProducto";
import FormularioCobro from "../components/pos/FormularioCobro";
import "./POSPage.css";

function POSPage() {
  // Guarda los productos y el estado de la consulta.
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  // Guarda el producto seleccionado y el pedido actual.
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [pedido, setPedido] = useState([]);

  // Guarda el resultado de la consulta de caja.
  const [estadoCaja, setEstadoCaja] = useState({
    caja: null,
    cargando: true,
    error: "",
  });

  // Carga el catálogo de la sucursal.
  useEffect(() => {
    let activo = true;

    async function cargarProductos() {
      try {
        const datos = await posService.obtenerProductos(1);

        if (activo) {
          setProductos(datos);
        }
      } catch (err) {
        if (activo) {
          setError(err.message);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    cargarProductos();

    return () => {
      activo = false;
    };
  }, []);

  // Consulta la caja abierta al iniciar el POS.
  useEffect(() => {
    let activo = true;

    async function cargarCaja() {
      try {
        const caja = await posService.obtenerCajaActiva(1);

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
  }, []);

  // Agrega un producto o aumenta su cantidad.
  function agregarAlPedido(producto, cantidad) {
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

  // Retira un producto completo del pedido.
  function eliminarDelPedido(idProducto) {
    setPedido((actual) =>
      actual.filter((item) => item.id_producto !== idProducto),
    );
  }

  // Cambia unidades sin permitir cantidades menores que uno.
  function cambiarCantidadPedido(idProducto, cambio) {
    setPedido((actual) =>
      actual.map((item) =>
        item.id_producto === idProducto
          ? { ...item, cantidad: Math.max(1, item.cantidad + cambio) }
          : item,
      ),
    );
  }

  // Vacía el pedido actual.
  function vaciarPedido() {
    setPedido([]);
  }

  // Calcula el importe del pedido con IVA incluido.
  const totalPedido = pedido.reduce(
    (total, item) => total + Number(item.precio) * item.cantidad,
    0,
  );

  // Exige una caja abierta y al menos un producto.
  const cobroDisponible =
    !estadoCaja.cargando &&
    !estadoCaja.error &&
    Boolean(estadoCaja.caja) &&
    pedido.length > 0;

  let mensajeCobro = "Pedido listo para preparar el cobro.";

  if (estadoCaja.cargando) {
    mensajeCobro = "Verificando el estado de la caja...";
  } else if (estadoCaja.error) {
    mensajeCobro = "No se pudo verificar la caja.";
  } else if (!estadoCaja.caja) {
    mensajeCobro = "No hay una caja abierta para realizar ventas.";
  } else if (pedido.length === 0) {
    mensajeCobro = "Agrega productos al pedido para continuar.";
  }

  return (
    <main className="pos-page">
      <header className="pos-page__header">
        <p className="pos-page__eyebrow">Orígenes SV</p>
        <h1 className="pos-page__title">Punto de venta</h1>

        <p className="pos-page__description">
          Selecciona los productos para comenzar una venta.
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

        {/* Comparte el carrito para validar la revisión completa. */}
        <FormularioCobro
          pedido={pedido}
          total={totalPedido}
          mensajeCobro={mensajeCobro}
          cobroDisponible={cobroDisponible}
        />
      </div>
    </main>
  );
}

export default POSPage;

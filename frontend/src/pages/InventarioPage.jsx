import { useState, useEffect, useMemo } from 'react';
import {
  Container,
  Row,
  Col,
  Card,
  CardBody,
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Alert,
  Table,
  Badge,
  Spinner,
  ButtonGroup,
  InputGroup,
  InputGroupText,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from 'reactstrap';
import { inventarioService } from '../services/inventarioService';
import { useSesion } from '../rrhh_login_pantalla-caja/context/SesionContext.jsx';

const InventarioPage = () => {
  const { usuario } = useSesion();

  // Estados principales de datos
  const [insumos, setInsumos] = useState([]);
  const [productosReventa, setProductosReventa] = useState([]);
  const [elaborados, setElaborados] = useState([]);
  const [catalogoCompleto, setCatalogoCompleto] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [alertasBackend, setAlertasBackend] = useState([]);

  // Estados de interfaz y filtros
  const [sucursalActiva, setSucursalActiva] = useState(() => {
    const idSucursal = Number(usuario?.id_sucursal);
    return Number.isInteger(idSucursal) && idSucursal > 0 ? idSucursal : 1;
  });
  const [seccionTabla, setSeccionTabla] = useState('BODEGA'); // BODEGA | CATALOGO | KARDEX
  const [filtroTabla, setFiltroTabla] = useState('TODOS');
  const [filtroEstadoCatalogo, setFiltroEstadoCatalogo] = useState('ACTIVOS'); // ACTIVOS | INACTIVOS | TODOS
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [cargandoReceta, setCargandoReceta] = useState(false);
  const [guardandoArticulo, setGuardandoArticulo] = useState(false);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [guardandoReceta, setGuardandoReceta] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  // Formulario de creación (Insumo, Elaborado o Reventa)
  const [nuevoArticulo, setNuevoArticulo] = useState({
    tipo: 'INSUMO',
    nombre: '',
    unidad: 'g',
    precio: '',
    costo_unitario: '',
    stock_actual: '',
    stock_minimo: '',
  });

  // Modal de edición de producto/insumo
  const [modalEditarAbierto, setModalEditarAbierto] = useState(false);
  const [articuloEditando, setArticuloEditando] = useState(null);

  // Gestor de recetas
  const [productoSeleccionado, setProductoSeleccionado] = useState('');
  const [recetaActual, setRecetaActual] = useState([]);
  const [ingredienteForm, setIngredienteForm] = useState({
    id_insumo: '',
    cantidad_requerida: '',
  });

  // Consulta al backend cada vez que cambia la sucursal activa
  useEffect(() => {
    let activo = true;

    Promise.all([
      inventarioService.obtenerEstado(sucursalActiva),
      inventarioService.obtenerProductosElaborados(sucursalActiva),
      inventarioService.obtenerAlertas(sucursalActiva),
      inventarioService.obtenerCatalogoCompleto(sucursalActiva),
      inventarioService.obtenerMovimientos(sucursalActiva),
    ])
      .then(([estadoData, listaElaborados, alertasData, catalogoData, movimientosData]) => {
        if (!activo) return;
        setInsumos(estadoData.insumos);
        setProductosReventa(estadoData.productosReventa);
        setElaborados(listaElaborados);
        setAlertasBackend(alertasData);
        setCatalogoCompleto(catalogoData);
        setMovimientos(movimientosData);
      })
      .catch((error) => {
        if (!activo) return;
        setMensajeError(error.message);
      })
      .finally(() => {
        if (!activo) return;
        setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [sucursalActiva]);

  // Aislamiento por sucursal activa
  const insumosSucursal = useMemo(
    () =>
      insumos.filter(
        (ins) => ins.id_sucursal == null || Number(ins.id_sucursal) === Number(sucursalActiva)
      ),
    [insumos, sucursalActiva]
  );

  const reventaSucursal = useMemo(
    () =>
      productosReventa.filter(
        (rev) => rev.id_sucursal == null || Number(rev.id_sucursal) === Number(sucursalActiva)
      ),
    [productosReventa, sucursalActiva]
  );

  const elaboradosSucursal = useMemo(
    () =>
      elaborados.filter(
        (elab) => elab.id_sucursal == null || Number(elab.id_sucursal) === Number(sucursalActiva)
      ),
    [elaborados, sucursalActiva]
  );

  // Cálculo derivado de Stock Mínimo filtrado por sucursal activa
  const alertasVisuales = useMemo(() => {
    const inventarioSucursal = [
      ...insumosSucursal.map((item) => ({ ...item, tipo: 'INSUMO' })),
      ...reventaSucursal.map((item) => ({ ...item, tipo: 'REVENTA' })),
    ];

    const criticos = inventarioSucursal.filter(
      (item) => Number(item.stock_actual) <= Number(item.stock_minimo)
    );

    if (criticos.length === 0 && inventarioSucursal.length === 0 && alertasBackend.length > 0) {
      return alertasBackend.filter(
        (alerta) =>
          alerta.id_sucursal == null || Number(alerta.id_sucursal) === Number(sucursalActiva)
      );
    }

    return criticos;
  }, [insumosSucursal, reventaSucursal, alertasBackend, sucursalActiva]);

  // Cambiar de sucursal limpiando la selección previa de receta
  const handleCambiarSucursal = (nuevaSucursal) => {
    if (nuevaSucursal === sucursalActiva) return;
    setCargando(true);
    setMensajeError('');
    setSucursalActiva(nuevaSucursal);
    setProductoSeleccionado('');
    setRecetaActual([]);
    setIngredienteForm({ id_insumo: '', cantidad_requerida: '' });
  };

  // Recarga manual o después de mutaciones
  const cargarTodoElInventario = async () => {
    setCargando(true);
    setMensajeError('');
    try {
      const [estadoData, listaElaborados, alertasData, catalogoData, movimientosData] =
        await Promise.all([
          inventarioService.obtenerEstado(sucursalActiva),
          inventarioService.obtenerProductosElaborados(sucursalActiva),
          inventarioService.obtenerAlertas(sucursalActiva),
          inventarioService.obtenerCatalogoCompleto(sucursalActiva),
          inventarioService.obtenerMovimientos(sucursalActiva),
        ]);

      setInsumos(estadoData.insumos);
      setProductosReventa(estadoData.productosReventa);
      setElaborados(listaElaborados);
      setAlertasBackend(alertasData);
      setCatalogoCompleto(catalogoData);
      setMovimientos(movimientosData);
    } catch (error) {
      setMensajeError(error.message);
    } finally {
      setCargando(false);
    }
  };

  // Consultar receta al elegir un producto del menú
  const handleSeleccionarProducto = async (idProducto) => {
    setProductoSeleccionado(idProducto);
    setIngredienteForm({ id_insumo: '', cantidad_requerida: '' });
    if (!idProducto) {
      setRecetaActual([]);
      return;
    }

    setCargandoReceta(true);
    try {
      const lista = await inventarioService.obtenerReceta(idProducto);
      setRecetaActual(lista);
    } catch (error) {
      setMensajeError(error.message);
    } finally {
      setCargandoReceta(false);
    }
  };

  // Crear producto o insumo
  const handleCrearArticulo = async (e) => {
    e.preventDefault();
    setMensajeError('');
    setMensajeExito('');

    if (!nuevoArticulo.nombre.trim()) {
      setMensajeError('Escribe el nombre del producto o insumo.');
      return;
    }

    setGuardandoArticulo(true);
    try {
      const esInsumo = nuevoArticulo.tipo === 'INSUMO';
      const esElaborado = nuevoArticulo.tipo === 'ELABORADO';

      const payload = {
        id_sucursal: Number(sucursalActiva),
        tipo: nuevoArticulo.tipo,
        nombre: nuevoArticulo.nombre.trim(),
        unidad: esElaborado ? 'unidad' : nuevoArticulo.unidad,
        precio: esInsumo ? 0 : Number(nuevoArticulo.precio || 0),
        costo_unitario: Number(Number(nuevoArticulo.costo_unitario || 0).toFixed(4)),
        stock_actual: esElaborado ? 0 : Number(nuevoArticulo.stock_actual || 0),
        stock_minimo: esElaborado ? 0 : Number(nuevoArticulo.stock_minimo || 0),
      };

      await inventarioService.crearProducto(payload);
      setMensajeExito(`${payload.tipo} "${payload.nombre}" registrado en Sucursal 0${sucursalActiva}.`);

      setNuevoArticulo({
        tipo: nuevoArticulo.tipo,
        nombre: '',
        unidad: nuevoArticulo.tipo === 'INSUMO' ? 'g' : 'unidad',
        precio: '',
        costo_unitario: '',
        stock_actual: '',
        stock_minimo: '',
      });

      await cargarTodoElInventario();
    } catch (error) {
      setMensajeError(error.message);
    } finally {
      setGuardandoArticulo(false);
    }
  };

  // Abrir modal de edición
  const abrirModalEditar = (item) => {
    setArticuloEditando({
      id_producto: item.id_producto,
      tipo: item.tipo,
      nombre: item.nombre,
      unidad: item.unidad || 'unidad',
      precio: Number(item.precio || 0),
      costo_unitario: Number(item.costo_unitario || 0),
      stock_actual: Number(item.stock_actual || 0),
      stock_minimo: Number(item.stock_minimo || 0),
    });
    setModalEditarAbierto(true);
  };

  // Guardar cambios de edición
  const handleGuardarEdicion = async (e) => {
    e.preventDefault();
    if (!articuloEditando) return;
    setMensajeError('');
    setMensajeExito('');
    setGuardandoEdicion(true);

    try {
      const esInsumo = articuloEditando.tipo === 'INSUMO';
      const esElaborado = articuloEditando.tipo === 'ELABORADO';

      await inventarioService.actualizarProducto(articuloEditando.id_producto, {
        nombre: articuloEditando.nombre.trim(),
        tipo: articuloEditando.tipo,
        unidad: esElaborado ? 'unidad' : articuloEditando.unidad,
        precio: esInsumo ? 0 : Number(articuloEditando.precio || 0),
        costo_unitario: Number(Number(articuloEditando.costo_unitario || 0).toFixed(4)),
        stock_actual: esElaborado ? 0 : Number(articuloEditando.stock_actual || 0),
        stock_minimo: esElaborado ? 0 : Number(articuloEditando.stock_minimo || 0),
      });

      setModalEditarAbierto(false);
      setArticuloEditando(null);
      setMensajeExito('Artículo actualizado correctamente.');
      await cargarTodoElInventario();
    } catch (error) {
      setMensajeError(error.message);
    } finally {
      setGuardandoEdicion(false);
    }
  };

  // Activar o desactivar producto/insumo
  const handleToggleEstado = async (item) => {
    setMensajeError('');
    setMensajeExito('');
    const nuevoEstado = !item.activo;

    try {
      await inventarioService.cambiarEstadoProducto(item.id_producto, nuevoEstado);
      setMensajeExito(
        `"${item.nombre}" fue ${nuevoEstado ? 'reactivado' : 'desactivado'} correctamente.`
      );
      if (!nuevoEstado && Number(productoSeleccionado) === Number(item.id_producto)) {
        setProductoSeleccionado('');
        setRecetaActual([]);
      }
      await cargarTodoElInventario();
    } catch (error) {
      setMensajeError(error.message);
    }
  };

  // Vincular o actualizar ingrediente en la receta
  const handleGuardarIngrediente = async (e) => {
    e.preventDefault();
    setMensajeError('');
    setMensajeExito('');

    if (
      !productoSeleccionado ||
      !ingredienteForm.id_insumo ||
      Number(ingredienteForm.cantidad_requerida) <= 0
    ) {
      setMensajeError('Elige un producto, un insumo y una cantidad mayor a 0.');
      return;
    }

    const insumoValidoSucursal = insumosSucursal.some(
      (ins) => Number(ins.id_producto) === Number(ingredienteForm.id_insumo)
    );

    if (!insumoValidoSucursal) {
      setMensajeError('El ingrediente seleccionado no pertenece a la sucursal activa.');
      return;
    }

    setGuardandoReceta(true);
    try {
      await inventarioService.guardarInsumoReceta({
        id_producto_elaborado: Number(productoSeleccionado),
        id_insumo: Number(ingredienteForm.id_insumo),
        cantidad_requerida: Number(ingredienteForm.cantidad_requerida),
      });
      setMensajeExito('Receta actualizada correctamente.');
      setIngredienteForm({ id_insumo: '', cantidad_requerida: '' });

      const recetaActualizada = await inventarioService.obtenerReceta(productoSeleccionado);
      setRecetaActual(recetaActualizada);
    } catch (error) {
      setMensajeError(error.message);
    } finally {
      setGuardandoReceta(false);
    }
  };

  // Eliminar ingrediente de una receta
  const handleEliminarIngrediente = async (idReceta) => {
    setMensajeError('');
    setMensajeExito('');
    try {
      await inventarioService.eliminarInsumoReceta(idReceta);
      setMensajeExito('Ingrediente quitado de la receta.');
      setRecetaActual((prev) => prev.filter((item) => item.id_receta !== idReceta));
    } catch (error) {
      setMensajeError(error.message);
    }
  };

  const productoActivoObj = elaboradosSucursal.find(
    (p) => Number(p.id_producto) === Number(productoSeleccionado)
  );

  // Filtrado tabla Bodega
  let listaTablaBodega = [
    ...insumosSucursal.map((i) => ({ ...i, tipo: 'INSUMO' })),
    ...reventaSucursal.map((r) => ({ ...r, tipo: 'REVENTA' })),
  ];

  if (filtroTabla !== 'TODOS') {
    listaTablaBodega = listaTablaBodega.filter((item) => item.tipo === filtroTabla);
  }
  if (busqueda.trim() !== '') {
    const termino = busqueda.toLowerCase();
    listaTablaBodega = listaTablaBodega.filter((item) =>
      item.nombre.toLowerCase().includes(termino)
    );
  }

  // Filtrado tabla Catálogo completo
  let listaCatalogoFiltrada = [...catalogoCompleto];
  if (filtroEstadoCatalogo === 'ACTIVOS') {
    listaCatalogoFiltrada = listaCatalogoFiltrada.filter((item) => Boolean(item.activo));
  } else if (filtroEstadoCatalogo === 'INACTIVOS') {
    listaCatalogoFiltrada = listaCatalogoFiltrada.filter((item) => !item.activo);
  }
  if (filtroTabla !== 'TODOS') {
    listaCatalogoFiltrada = listaCatalogoFiltrada.filter((item) => item.tipo === filtroTabla);
  }
  if (busqueda.trim() !== '') {
    const termino = busqueda.toLowerCase();
    listaCatalogoFiltrada = listaCatalogoFiltrada.filter((item) =>
      item.nombre.toLowerCase().includes(termino)
    );
  }

  // Filtrado historial movimientos
  const movimientosFiltrados =
    busqueda.trim() === ''
      ? movimientos
      : movimientos.filter(
          (m) =>
            m.producto_nombre?.toLowerCase().includes(busqueda.toLowerCase()) ||
            m.referencia?.toLowerCase().includes(busqueda.toLowerCase())
        );

  const nombreSucursalTexto =
    sucursalActiva === 1
      ? 'Av. Escalón, San Salvador'
      : 'Blvd. Santa Elena, Antiguo Cuscatlán';

  return (
    <div className="kafe-page-bg">
      {/* Trazo curvo decorativo en Terracota Suave */}
      <svg className="kafe-wave-deco" viewBox="0 0 200 800" preserveAspectRatio="none">
        <path
          d="M180,0 C190,140 40,180 50,300 C60,420 190,460 175,600 C160,720 40,760 10,800"
          fill="none"
          stroke="#C76A4A"
          strokeWidth="36"
          strokeLinecap="round"
        />
      </svg>

      <div className="kafe-content-layer">
        {/* ENCABEZADO CON PALETA CAFÉ DE OTOÑO */}
        <Container className="pt-4 pb-3">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-4">
            <div className="d-flex flex-wrap align-items-center gap-4">
              <div className="kafe-stamp">
                <span style={{ fontSize: '1.5rem', lineHeight: 1 }}>☕</span>
                <div
                  className="font-kafe-display fw-bold mt-1"
                  style={{ fontSize: '0.92rem', color: '#4a3326' }}
                >
                  LIBERTYTECH
                </div>
                <div className="kafe-stamp-divider" />
                <span
                  style={{
                    fontSize: '0.52rem',
                    fontWeight: 700,
                    letterSpacing: '0.8px',
                    color: '#5b1e2d',
                  }}
                >
                  CAFETERÍA &amp; RESTAURANTE
                </span>
              </div>

              <div>
                <h1
                  className="font-kafe-display fw-bold mb-2"
                  style={{
                    fontSize: 'clamp(1.75rem, 3.2vw, 2.35rem)',
                    color: '#4a3326',
                    lineHeight: 1.05,
                  }}
                >
                  INVENTARIO Y <span style={{ color: '#5b1e2d' }}>RECETARIO</span>
                </h1>

                <div className="d-flex flex-column gap-2">
                  <div
                    className="d-flex align-items-center gap-2 small fw-semibold"
                    style={{ color: '#4a3326' }}
                  >
                    <span className="kafe-icon-badge">📍</span>
                    <span>{nombreSucursalTexto}</span>
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="kafe-icon-badge">📋</span>
                    <span className="kafe-pill-banner">
                      Control de bodega, catálogo de productos, recetas y Kardex
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className="d-flex align-items-center gap-3 bg-white p-3 rounded-4 border"
              style={{ borderColor: '#dccab3' }}
            >
              <div className="kafe-punto-circle">
                <span style={{ fontSize: '0.62rem', fontWeight: 700, letterSpacing: '1px' }}>
                  SUCURSAL
                </span>
                <span
                  className="font-kafe-display fw-bold"
                  style={{ fontSize: '2rem', lineHeight: 1 }}
                >
                  0{sucursalActiva}
                </span>
              </div>

              <div className="d-flex flex-column gap-2">
                <Input
                  id="selectSucursal"
                  type="select"
                  bsSize="sm"
                  className="kafe-input fw-semibold"
                  style={{ width: '175px' }}
                  value={sucursalActiva}
                  disabled={usuario?.rol !== 'GERENTE'}
                  onChange={(e) => handleCambiarSucursal(Number(e.target.value))}
                >
                  <option value={1}>01 - Escalón</option>
                  <option value={2}>02 - Santa Elena</option>
                </Input>

                <Button
                  size="sm"
                  className="btn-kafe-primary"
                  onClick={cargarTodoElInventario}
                  disabled={cargando}
                >
                  {cargando ? <Spinner size="sm" /> : '↻ Actualizar Bodega'}
                </Button>
              </div>
            </div>
          </div>
        </Container>

        <Container className="mt-2">
          {/* TARJETA DE 4 INDICADORES CLAVE POR SUCURSAL */}
          <Card className="kafe-card mb-4">
            <CardBody className="py-3 px-4">
              <Row className="text-center g-3">
                <Col xs={6} md={3} className="border-end" style={{ borderColor: '#dccab3' }}>
                  <div className="small fw-bold text-uppercase" style={{ color: '#4a3326' }}>
                    Insumos Base
                  </div>
                  <div className="font-kafe-display fs-2 fw-bold" style={{ color: '#5b1e2d' }}>
                    {insumosSucursal.length}
                  </div>
                </Col>
                <Col xs={6} md={3} className="border-end" style={{ borderColor: '#dccab3' }}>
                  <div className="small fw-bold text-uppercase" style={{ color: '#4a3326' }}>
                    Prod. Reventa
                  </div>
                  <div className="font-kafe-display fs-2 fw-bold" style={{ color: '#5b1e2d' }}>
                    {reventaSucursal.length}
                  </div>
                </Col>
                <Col xs={6} md={3} className="border-end" style={{ borderColor: '#dccab3' }}>
                  <div className="small fw-bold text-uppercase" style={{ color: '#4a3326' }}>
                    Menú Elaborado
                  </div>
                  <div className="font-kafe-display fs-2 fw-bold" style={{ color: '#5b1e2d' }}>
                    {elaboradosSucursal.length}
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="small fw-bold text-uppercase" style={{ color: '#4a3326' }}>
                    Stock Crítico
                  </div>
                  <div
                    className="font-kafe-display fs-2 fw-bold"
                    style={{ color: alertasVisuales.length > 0 ? '#c76a4a' : '#5b1e2d' }}
                  >
                    {alertasVisuales.length}
                  </div>
                </Col>
              </Row>
            </CardBody>
          </Card>

          {/* ALERTA AUTOMÁTICA DE STOCK MÍNIMO */}
          {alertasVisuales.length > 0 && (
            <Alert
              className="bg-white rounded-4 mb-4 shadow-sm"
              style={{ border: '2px solid #c76a4a', color: '#4a3326' }}
            >
              <div className="d-flex flex-wrap justify-content-between align-items-center mb-2">
                <strong style={{ color: '#5b1e2d' }}>
                  ⚠️ Alerta de Stock Mínimo ({alertasVisuales.length} artículos por agotarse)
                </strong>
                <Badge color="none" className="badge-oto-terracota rounded-pill">
                  Reabastecer
                </Badge>
              </div>
              <div className="d-flex flex-wrap gap-2">
                {alertasVisuales.map((alerta) => (
                  <div
                    key={alerta.id_producto}
                    className="rounded-3 px-3 py-1 d-inline-flex align-items-center gap-2 small"
                    style={{ backgroundColor: '#f3ede3', border: '1px solid #dccab3' }}
                  >
                    <span>
                      <strong>{alerta.nombre}:</strong>{' '}
                      <span className="fw-bold" style={{ color: '#5b1e2d' }}>
                        {alerta.stock_actual} / {alerta.stock_minimo} {alerta.unidad}
                      </span>
                    </span>
                    <Button
                      size="sm"
                      className="btn-kafe-primary py-0 px-2"
                      style={{ fontSize: '0.72rem' }}
                      onClick={() => abrirModalEditar(alerta)}
                    >
                      Ajustar stock
                    </Button>
                  </div>
                ))}
              </div>
            </Alert>
          )}

          {/* NOTIFICACIONES */}
          {mensajeError && (
            <Alert
              color="none"
              className="alert-oto-error rounded-3"
              toggle={() => setMensajeError('')}
            >
              <strong>Aviso:</strong> {mensajeError}
            </Alert>
          )}
          {mensajeExito && (
            <Alert
              color="none"
              className="bg-white rounded-3 shadow-sm"
              style={{ border: '1.5px solid #c76a4a', color: '#4a3326' }}
              toggle={() => setMensajeExito('')}
            >
              <strong style={{ color: '#5b1e2d' }}>✓ Listo:</strong> {mensajeExito}
            </Alert>
          )}

          {/* SECCIÓN DE DOS COLUMNAS: CREACIÓN DE PRODUCTOS/INSUMOS Y RECETARIO */}
          <Row className="g-4 mb-4">
            {/* COLUMNA IZQUIERDA: 1. NUEVO PRODUCTO O INSUMO */}
            <Col lg={5}>
              <Card id="form-nuevo-insumo" className="kafe-card h-100">
                <CardBody className="p-4">
                  <div
                    className="d-flex justify-content-between align-items-center pb-3 mb-3 border-bottom"
                    style={{ borderColor: '#dccab3' }}
                  >
                    <div className="d-flex align-items-center gap-2">
                      <span className="kafe-icon-badge">🫘</span>
                      <h4 className="font-kafe-display fw-bold mb-0" style={{ color: '#4a3326' }}>
                        1. Nuevo Producto / Insumo
                      </h4>
                    </div>
                    <span
                      className="kafe-pill-banner"
                      style={{ fontSize: '0.7rem', padding: '3px 10px' }}
                    >
                      Sucursal 0{sucursalActiva}
                    </span>
                  </div>

                  <Form onSubmit={handleCrearArticulo}>
                    <Row>
                      <Col sm={5}>
                        <FormGroup>
                          <Label for="tipoArticulo" className="small fw-bold" style={{ color: '#4a3326' }}>
                            Tipo
                          </Label>
                          <Input
                            id="tipoArticulo"
                            type="select"
                            className="kafe-input fw-semibold"
                            value={nuevoArticulo.tipo}
                            onChange={(e) => {
                              const tipoSel = e.target.value;
                              setNuevoArticulo({
                                ...nuevoArticulo,
                                tipo: tipoSel,
                                unidad: tipoSel === 'INSUMO' ? 'g' : 'unidad',
                              });
                            }}
                          >
                            <option value="INSUMO">Insumo Bodega</option>
                            <option value="ELABORADO">Menú Elaborado</option>
                            <option value="REVENTA">Prod. Reventa</option>
                          </Input>
                        </FormGroup>
                      </Col>

                      <Col sm={7}>
                        <FormGroup>
                          <Label for="nombreArticulo" className="small fw-bold" style={{ color: '#4a3326' }}>
                            Nombre
                          </Label>
                          <Input
                            id="nombreArticulo"
                            type="text"
                            className="kafe-input"
                            placeholder="Ej. Café en grano, Latte..."
                            value={nuevoArticulo.nombre}
                            onChange={(e) =>
                              setNuevoArticulo({ ...nuevoArticulo, nombre: e.target.value })
                            }
                            required
                          />
                        </FormGroup>
                      </Col>
                    </Row>

                    <Row>
                      {nuevoArticulo.tipo !== 'ELABORADO' && (
                        <Col sm={6}>
                          <FormGroup>
                            <Label for="unidadArticulo" className="small fw-bold" style={{ color: '#4a3326' }}>
                              Unidad
                            </Label>
                            <Input
                              id="unidadArticulo"
                              type="select"
                              className="kafe-input"
                              value={nuevoArticulo.unidad}
                              onChange={(e) =>
                                setNuevoArticulo({ ...nuevoArticulo, unidad: e.target.value })
                              }
                            >
                              <option value="g">Gramos (g)</option>
                              <option value="ml">Mililitros (ml)</option>
                              <option value="unidad">Unidad</option>
                            </Input>
                          </FormGroup>
                        </Col>
                      )}

                      {nuevoArticulo.tipo !== 'INSUMO' && (
                        <Col sm={nuevoArticulo.tipo === 'ELABORADO' ? 6 : 6}>
                          <FormGroup>
                            <Label for="precioVenta" className="small fw-bold" style={{ color: '#4a3326' }}>
                              Precio Venta
                            </Label>
                            <InputGroup>
                              <InputGroupText
                                className="fw-bold"
                                style={{
                                  backgroundColor: '#dccab3',
                                  borderColor: '#dccab3',
                                  color: '#4a3326',
                                }}
                              >
                                $
                              </InputGroupText>
                              <Input
                                id="precioVenta"
                                type="number"
                                step="0.01"
                                min="0"
                                className="kafe-input"
                                placeholder="0.00"
                                value={nuevoArticulo.precio}
                                onChange={(e) =>
                                  setNuevoArticulo({ ...nuevoArticulo, precio: e.target.value })
                                }
                                required
                              />
                            </InputGroup>
                          </FormGroup>
                        </Col>
                      )}

                      <Col sm={nuevoArticulo.tipo === 'REVENTA' ? 12 : 6}>
                        <FormGroup>
                          <Label for="costoUnitario" className="small fw-bold" style={{ color: '#4a3326' }}>
                            Costo Unitario (4 dec.)
                          </Label>
                          <InputGroup>
                            <InputGroupText
                              className="fw-bold"
                              style={{
                                backgroundColor: '#dccab3',
                                borderColor: '#dccab3',
                                color: '#4a3326',
                              }}
                            >
                              $
                            </InputGroupText>
                            <Input
                              id="costoUnitario"
                              type="number"
                              step="0.0001"
                              min="0"
                              className="kafe-input"
                              placeholder="0.0000"
                              value={nuevoArticulo.costo_unitario}
                              onChange={(e) =>
                                setNuevoArticulo({
                                  ...nuevoArticulo,
                                  costo_unitario: e.target.value,
                                })
                              }
                              required
                            />
                          </InputGroup>
                        </FormGroup>
                      </Col>
                    </Row>

                    {nuevoArticulo.tipo !== 'ELABORADO' && (
                      <Row>
                        <Col sm={6}>
                          <FormGroup>
                            <Label for="stockActual" className="small fw-bold" style={{ color: '#4a3326' }}>
                              Stock Inicial
                            </Label>
                            <Input
                              id="stockActual"
                              type="number"
                              step="0.001"
                              min="0"
                              className="kafe-input"
                              placeholder="0"
                              value={nuevoArticulo.stock_actual}
                              onChange={(e) =>
                                setNuevoArticulo({
                                  ...nuevoArticulo,
                                  stock_actual: e.target.value,
                                })
                              }
                              required
                            />
                          </FormGroup>
                        </Col>

                        <Col sm={6}>
                          <FormGroup>
                            <Label for="stockMinimo" className="small fw-bold" style={{ color: '#4a3326' }}>
                              Stock Mínimo
                            </Label>
                            <Input
                              id="stockMinimo"
                              type="number"
                              step="0.001"
                              min="0"
                              className="kafe-input"
                              placeholder="0"
                              value={nuevoArticulo.stock_minimo}
                              onChange={(e) =>
                                setNuevoArticulo({
                                  ...nuevoArticulo,
                                  stock_minimo: e.target.value,
                                })
                              }
                              required
                            />
                          </FormGroup>
                        </Col>
                      </Row>
                    )}

                    <Button
                      type="submit"
                      block
                      disabled={guardandoArticulo}
                      className="btn-kafe-primary mt-2 py-2"
                    >
                      {guardandoArticulo ? <Spinner size="sm" /> : '+ Guardar en Catálogo'}
                    </Button>
                  </Form>
                </CardBody>
              </Card>
            </Col>

            {/* COLUMNA DERECHA: 2. MENÚ Y RECETAS */}
            <Col lg={7}>
              <Card className="kafe-card h-100">
                <CardBody className="p-4">
                  <div
                    className="d-flex flex-wrap justify-content-between align-items-center pb-3 mb-3 border-bottom"
                    style={{ borderColor: '#dccab3' }}
                  >
                    <div className="d-flex align-items-center gap-2">
                      <span className="kafe-icon-badge">☕</span>
                      <h4 className="font-kafe-display fw-bold mb-0" style={{ color: '#4a3326' }}>
                        2. Menú y Recetas
                      </h4>
                    </div>
                    <span className="small fw-semibold" style={{ color: '#4a3326' }}>
                      {elaboradosSucursal.length} productos preparados activos
                    </span>
                  </div>

                  <Form onSubmit={handleGuardarIngrediente}>
                    <FormGroup>
                      <Label for="selectElaborado" className="small fw-bold" style={{ color: '#4a3326' }}>
                        Elige un producto del menú:
                      </Label>
                      <Input
                        id="selectElaborado"
                        type="select"
                        className="kafe-input fw-semibold"
                        value={productoSeleccionado}
                        onChange={(e) => handleSeleccionarProducto(e.target.value)}
                      >
                        <option value="">-- Seleccionar bebida o platillo --</option>
                        {elaboradosSucursal.map((prod) => (
                          <option key={prod.id_producto} value={prod.id_producto}>
                            {prod.nombre} — ${Number(prod.precio || 0).toFixed(2)}
                          </option>
                        ))}
                      </Input>
                    </FormGroup>

                    {productoSeleccionado ? (
                      <>
                        <Row className="g-2 align-items-end mb-3">
                          <Col md={6}>
                            <Label for="selectInsumo" className="small fw-bold" style={{ color: '#4a3326' }}>
                              Ingrediente (Sucursal 0{sucursalActiva})
                            </Label>
                            <Input
                              id="selectInsumo"
                              type="select"
                              className="kafe-input"
                              value={ingredienteForm.id_insumo}
                              onChange={(e) =>
                                setIngredienteForm({
                                  ...ingredienteForm,
                                  id_insumo: e.target.value,
                                })
                              }
                              required
                            >
                              <option value="">-- Elegir insumo --</option>
                              {insumosSucursal.map((ins) => (
                                <option key={ins.id_producto} value={ins.id_producto}>
                                  {ins.nombre} ({ins.unidad})
                                </option>
                              ))}
                            </Input>
                          </Col>

                          <Col md={3}>
                            <Label for="cantReq" className="small fw-bold" style={{ color: '#4a3326' }}>
                              Cantidad
                            </Label>
                            <Input
                              id="cantReq"
                              type="number"
                              step="0.001"
                              min="0.001"
                              className="kafe-input"
                              placeholder="Ej. 18"
                              value={ingredienteForm.cantidad_requerida}
                              onChange={(e) =>
                                setIngredienteForm({
                                  ...ingredienteForm,
                                  cantidad_requerida: e.target.value,
                                })
                              }
                              required
                            />
                          </Col>

                          <Col md={3}>
                            <Button
                              type="submit"
                              block
                              disabled={guardandoReceta}
                              className="btn-kafe-primary"
                            >
                              {guardandoReceta ? <Spinner size="sm" /> : '+ Agregar'}
                            </Button>
                          </Col>
                        </Row>

                        <div
                          className="p-3 rounded-3"
                          style={{ backgroundColor: '#f3ede3', border: '1px solid #dccab3' }}
                        >
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <span className="font-kafe-display fw-bold" style={{ color: '#4a3326' }}>
                              Fórmula: {productoActivoObj?.nombre}
                            </span>
                            <span
                              className="kafe-pill-banner"
                              style={{ fontSize: '0.7rem', padding: '2px 10px' }}
                            >
                              {recetaActual.length} ingredientes
                            </span>
                          </div>

                          {cargandoReceta ? (
                            <div className="text-center py-3">
                              <Spinner size="sm" style={{ color: '#5b1e2d' }} />
                            </div>
                          ) : recetaActual.length === 0 ? (
                            <p className="small mb-0 text-center py-2" style={{ color: '#4a3326' }}>
                              Este producto aún no tiene ingredientes asignados.
                            </p>
                          ) : (
                            <div
                              className="bg-white rounded-3 px-3 py-1 border"
                              style={{ borderColor: '#dccab3' }}
                            >
                              {recetaActual.map((item) => {
                                const infoInsumo = insumosSucursal.find(
                                  (i) => Number(i.id_producto) === Number(item.id_insumo)
                                );
                                const nombreMostrar =
                                  item.nombre || infoInsumo?.nombre || `Insumo #${item.id_insumo}`;
                                const unidadMostrar = item.unidad || infoInsumo?.unidad || '';

                                return (
                                  <div
                                    key={item.id_receta || item.id_insumo}
                                    className="kafe-recipe-row d-flex justify-content-between align-items-center small"
                                  >
                                    <span className="fw-semibold" style={{ color: '#4a3326' }}>
                                      {nombreMostrar}
                                    </span>
                                    <div className="d-flex align-items-center gap-3">
                                      <span className="fw-bold" style={{ color: '#5b1e2d' }}>
                                        {item.cantidad_requerida} {unidadMostrar}
                                      </span>
                                      {item.id_receta && (
                                        <Button
                                          size="sm"
                                          className="btn-kafe-outline py-0 px-2"
                                          type="button"
                                          onClick={() => handleEliminarIngrediente(item.id_receta)}
                                        >
                                          Quitar
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div
                        className="text-center py-5 rounded-3 small"
                        style={{
                          backgroundColor: '#f3ede3',
                          border: '1px dashed #c76a4a',
                          color: '#4a3326',
                        }}
                      >
                        Selecciona un producto arriba (por ejemplo <strong>Latte Grande</strong>)
                        para ver o editar sus ingredientes.
                      </div>
                    )}
                  </Form>
                </CardBody>
              </Card>
            </Col>
          </Row>

          {/* SECCIÓN 3: BODEGA, GESTIÓN DE CATÁLOGO (EDITAR/DESACTIVAR) E HISTORIAL DE MOVIMIENTOS */}
          <Card className="kafe-card">
            <CardBody className="p-4">
              {/* Selector de vista inferior */}
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 pb-3 mb-3 border-bottom" style={{ borderColor: '#dccab3' }}>
                <ButtonGroup size="sm">
                  <Button
                    className={seccionTabla === 'BODEGA' ? 'btn-kafe-primary' : 'btn-kafe-outline'}
                    onClick={() => {
                      setSeccionTabla('BODEGA');
                      setFiltroTabla('TODOS');
                    }}
                  >
                    📦 Existencias en Bodega
                  </Button>
                  <Button
                    className={seccionTabla === 'CATALOGO' ? 'btn-kafe-primary' : 'btn-kafe-outline'}
                    onClick={() => {
                      setSeccionTabla('CATALOGO');
                      setFiltroTabla('TODOS');
                    }}
                  >
                    ✏️ Editar / Desactivar Catálogo
                  </Button>
                  <Button
                    className={seccionTabla === 'KARDEX' ? 'btn-kafe-primary' : 'btn-kafe-outline'}
                    onClick={() => setSeccionTabla('KARDEX')}
                  >
                    📜 Historial de Movimientos ({movimientos.length})
                  </Button>
                </ButtonGroup>

                <div className="d-flex flex-wrap align-items-center gap-2">
                  <Input
                    type="search"
                    bsSize="sm"
                    className="kafe-input"
                    placeholder="Buscar artículo o referencia..."
                    style={{ width: '215px' }}
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />

                  {seccionTabla !== 'KARDEX' && (
                    <ButtonGroup size="sm">
                      <Button
                        className={filtroTabla === 'TODOS' ? 'btn-kafe-primary' : 'btn-kafe-outline'}
                        onClick={() => setFiltroTabla('TODOS')}
                      >
                        Todos
                      </Button>
                      <Button
                        className={filtroTabla === 'INSUMO' ? 'btn-kafe-primary' : 'btn-kafe-outline'}
                        onClick={() => setFiltroTabla('INSUMO')}
                      >
                        Insumos
                      </Button>
                      {seccionTabla === 'CATALOGO' && (
                        <Button
                          className={filtroTabla === 'ELABORADO' ? 'btn-kafe-primary' : 'btn-kafe-outline'}
                          onClick={() => setFiltroTabla('ELABORADO')}
                        >
                          Elaborados
                        </Button>
                      )}
                      <Button
                        className={filtroTabla === 'REVENTA' ? 'btn-kafe-primary' : 'btn-kafe-outline'}
                        onClick={() => setFiltroTabla('REVENTA')}
                      >
                        Reventa
                      </Button>
                    </ButtonGroup>
                  )}

                  {seccionTabla === 'CATALOGO' && (
                    <Input
                      type="select"
                      bsSize="sm"
                      className="kafe-input fw-semibold"
                      style={{ width: '130px' }}
                      value={filtroEstadoCatalogo}
                      onChange={(e) => setFiltroEstadoCatalogo(e.target.value)}
                    >
                      <option value="ACTIVOS">Solo Activos</option>
                      <option value="INACTIVOS">Desactivados</option>
                      <option value="TODOS">Todos</option>
                    </Input>
                  )}
                </div>
              </div>

              {cargando ? (
                <div className="text-center py-4">
                  <Spinner style={{ color: '#5b1e2d' }} />
                </div>
              ) : seccionTabla === 'BODEGA' ? (
                /* TABLA 3A: EXISTENCIAS EN BODEGA */
                <Table responsive hover className="kafe-table mb-0 align-middle">
                  <thead>
                    <tr>
                      <th className="py-3 ps-3">ID</th>
                      <th className="py-3">Producto / Insumo</th>
                      <th className="py-3">Tipo</th>
                      <th className="py-3">Costo Unit.</th>
                      <th className="py-3">Stock Actual</th>
                      <th className="py-3">Stock Mínimo</th>
                      <th className="py-3">Estado</th>
                      <th className="py-3 pe-3 text-end">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listaTablaBodega.map((item) => {
                      const esCritico =
                        Number(item.stock_actual) <= Number(item.stock_minimo);

                      return (
                        <tr
                          key={item.id_producto}
                          className={esCritico ? 'kafe-row-critico' : 'bg-white'}
                        >
                          <td className="ps-3 fw-bold" style={{ color: '#5b1e2d' }}>
                            #{item.id_producto}
                          </td>
                          <td className="fw-semibold">{item.nombre}</td>
                          <td>
                            <Badge
                              color="none"
                              className={
                                item.tipo === 'INSUMO' ? 'badge-oto-cafe' : 'badge-oto-arena'
                              }
                            >
                              {item.tipo}
                            </Badge>
                          </td>
                          <td>${Number(item.costo_unitario || 0).toFixed(4)}</td>
                          <td className="fw-bold">
                            {item.stock_actual} {item.unidad}
                          </td>
                          <td>
                            {item.stock_minimo} {item.unidad}
                          </td>
                          <td>
                            <Badge
                              color="none"
                              className={
                                esCritico ? 'badge-oto-terracota' : 'badge-oto-crema'
                              }
                            >
                              {esCritico ? 'Bajo Stock' : 'Disponible'}
                            </Badge>
                          </td>
                          <td className="pe-3 text-end">
                            <Button
                              size="sm"
                              className="btn-kafe-outline py-0 px-2"
                              onClick={() => abrirModalEditar(item)}
                            >
                              Editar
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              ) : seccionTabla === 'CATALOGO' ? (
                /* TABLA 3B: GESTIÓN DE CATÁLOGO (EDITAR Y DESACTIVAR) */
                <Table responsive hover className="kafe-table mb-0 align-middle">
                  <thead>
                    <tr>
                      <th className="py-3 ps-3">ID</th>
                      <th className="py-3">Nombre</th>
                      <th className="py-3">Tipo</th>
                      <th className="py-3">Precio Venta</th>
                      <th className="py-3">Costo Unit.</th>
                      <th className="py-3">Stock</th>
                      <th className="py-3">Estado</th>
                      <th className="py-3 pe-3 text-end">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listaCatalogoFiltrada.map((item) => (
                      <tr key={item.id_producto} className="bg-white">
                        <td className="ps-3 fw-bold" style={{ color: '#5b1e2d' }}>
                          #{item.id_producto}
                        </td>
                        <td className="fw-semibold">{item.nombre}</td>
                        <td>
                          <Badge
                            color="none"
                            className={
                              item.tipo === 'INSUMO'
                                ? 'badge-oto-cafe'
                                : item.tipo === 'ELABORADO'
                                  ? 'badge-oto-terracota'
                                  : 'badge-oto-arena'
                            }
                          >
                            {item.tipo}
                          </Badge>
                        </td>
                        <td>
                          {item.tipo === 'INSUMO'
                            ? '—'
                            : `$${Number(item.precio || 0).toFixed(2)}`}
                        </td>
                        <td>${Number(item.costo_unitario || 0).toFixed(4)}</td>
                        <td>
                          {item.tipo === 'ELABORADO'
                            ? 'Por receta'
                            : `${item.stock_actual} ${item.unidad}`}
                        </td>
                        <td>
                          <Badge
                            color="none"
                            className={item.activo ? 'badge-oto-crema' : 'badge-oto-cafe'}
                          >
                            {item.activo ? 'Activo' : 'Desactivado'}
                          </Badge>
                        </td>
                        <td className="pe-3 text-end">
                          <div className="d-inline-flex gap-2">
                            <Button
                              size="sm"
                              className="btn-kafe-outline py-0 px-2"
                              onClick={() => abrirModalEditar(item)}
                            >
                              Editar
                            </Button>
                            <Button
                              size="sm"
                              className={
                                item.activo
                                  ? 'btn-kafe-primary py-0 px-2'
                                  : 'btn-kafe-outline py-0 px-2'
                              }
                              onClick={() => handleToggleEstado(item)}
                            >
                              {item.activo ? 'Desactivar' : 'Reactivar'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                /* TABLA 3C: HISTORIAL DE MOVIMIENTOS (KARDEX) */
                <Table responsive hover className="kafe-table mb-0 align-middle">
                  <thead>
                    <tr>
                      <th className="py-3 ps-3">Fecha y Hora</th>
                      <th className="py-3">Artículo</th>
                      <th className="py-3">Movimiento</th>
                      <th className="py-3">Cantidad</th>
                      <th className="py-3">Stock Ant. → Nuevo</th>
                      <th className="py-3 pe-3">Referencia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {movimientosFiltrados.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-4 small">
                          Aún no hay movimientos registrados en Sucursal 0{sucursalActiva}.
                        </td>
                      </tr>
                    ) : (
                      movimientosFiltrados.map((mov) => {
                        const cantNum = Number(mov.cantidad);
                        const esSalida = cantNum < 0;

                        return (
                          <tr key={mov.id_movimiento} className="bg-white">
                            <td className="ps-3 small">
                              {new Date(mov.fecha).toLocaleString('es-SV')}
                            </td>
                            <td className="fw-semibold">{mov.producto_nombre}</td>
                            <td>
                              <Badge
                                color="none"
                                className={
                                  mov.tipo_movimiento === 'VENTA'
                                    ? 'badge-oto-terracota'
                                    : mov.tipo_movimiento === 'ENTRADA'
                                      ? 'badge-oto-crema'
                                      : 'badge-oto-arena'
                                }
                              >
                                {mov.tipo_movimiento}
                              </Badge>
                            </td>
                            <td
                              className="fw-bold"
                              style={{ color: esSalida ? '#5b1e2d' : '#4a3326' }}
                            >
                              {esSalida ? cantNum : `+${cantNum}`} {mov.unidad}
                            </td>
                            <td className="small">
                              {mov.stock_anterior} → <strong>{mov.stock_nuevo}</strong> {mov.unidad}
                            </td>
                            <td className="pe-3 small">{mov.referencia || '—'}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </Table>
              )}
            </CardBody>
          </Card>
        </Container>
      </div>

      {/* MODAL PARA EDITAR PRODUCTO O INSUMO */}
      <Modal
        isOpen={modalEditarAbierto}
        toggle={() => setModalEditarAbierto(false)}
        centered
      >
        <ModalHeader
          toggle={() => setModalEditarAbierto(false)}
          style={{ backgroundColor: '#f3ede3', color: '#4a3326', borderColor: '#dccab3' }}
        >
          <span className="font-kafe-display fw-bold">
            Editar {articuloEditando?.tipo} #{articuloEditando?.id_producto}
          </span>
        </ModalHeader>
        {articuloEditando && (
          <Form onSubmit={handleGuardarEdicion}>
            <ModalBody style={{ backgroundColor: '#ffffff', color: '#4a3326' }}>
              <FormGroup>
                <Label className="small fw-bold">Nombre</Label>
                <Input
                  type="text"
                  className="kafe-input"
                  value={articuloEditando.nombre}
                  onChange={(e) =>
                    setArticuloEditando({ ...articuloEditando, nombre: e.target.value })
                  }
                  required
                />
              </FormGroup>

              <Row>
                {articuloEditando.tipo !== 'INSUMO' && (
                  <Col sm={6}>
                    <FormGroup>
                      <Label className="small fw-bold">Precio Venta ($)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        className="kafe-input"
                        value={articuloEditando.precio}
                        onChange={(e) =>
                          setArticuloEditando({ ...articuloEditando, precio: e.target.value })
                        }
                        required
                      />
                    </FormGroup>
                  </Col>
                )}

                <Col sm={articuloEditando.tipo === 'INSUMO' ? 12 : 6}>
                  <FormGroup>
                    <Label className="small fw-bold">Costo Unitario (4 decimales)</Label>
                    <Input
                      type="number"
                      step="0.0001"
                      min="0"
                      className="kafe-input"
                      value={articuloEditando.costo_unitario}
                      onChange={(e) =>
                        setArticuloEditando({
                          ...articuloEditando,
                          costo_unitario: e.target.value,
                        })
                      }
                      required
                    />
                  </FormGroup>
                </Col>
              </Row>

              {articuloEditando.tipo !== 'ELABORADO' && (
                <Row>
                  <Col sm={4}>
                    <FormGroup>
                      <Label className="small fw-bold">Unidad</Label>
                      <Input
                        type="select"
                        className="kafe-input"
                        value={articuloEditando.unidad}
                        onChange={(e) =>
                          setArticuloEditando({ ...articuloEditando, unidad: e.target.value })
                        }
                      >
                        <option value="g">g</option>
                        <option value="ml">ml</option>
                        <option value="unidad">unidad</option>
                      </Input>
                    </FormGroup>
                  </Col>
                  <Col sm={4}>
                    <FormGroup>
                      <Label className="small fw-bold">Stock Actual</Label>
                      <Input
                        type="number"
                        step="0.001"
                        min="0"
                        className="kafe-input"
                        value={articuloEditando.stock_actual}
                        onChange={(e) =>
                          setArticuloEditando({
                            ...articuloEditando,
                            stock_actual: e.target.value,
                          })
                        }
                        required
                      />
                    </FormGroup>
                  </Col>
                  <Col sm={4}>
                    <FormGroup>
                      <Label className="small fw-bold">Stock Mínimo</Label>
                      <Input
                        type="number"
                        step="0.001"
                        min="0"
                        className="kafe-input"
                        value={articuloEditando.stock_minimo}
                        onChange={(e) =>
                          setArticuloEditando({
                            ...articuloEditando,
                            stock_minimo: e.target.value,
                          })
                        }
                        required
                      />
                    </FormGroup>
                  </Col>
                </Row>
              )}
            </ModalBody>
            <ModalFooter style={{ backgroundColor: '#f3ede3', borderColor: '#dccab3' }}>
              <Button
                type="button"
                className="btn-kafe-outline"
                onClick={() => setModalEditarAbierto(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" className="btn-kafe-primary" disabled={guardandoEdicion}>
                {guardandoEdicion ? <Spinner size="sm" /> : 'Guardar Cambios'}
              </Button>
            </ModalFooter>
          </Form>
        )}
      </Modal>
    </div>
  );
};

export default InventarioPage;
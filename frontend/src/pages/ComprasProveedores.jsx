import { useEffect, useState } from 'react';
import axios from 'axios';
import { CLAVE_TOKEN } from '../rrhh_login_pantalla-caja/services/http.js';

const API_URL = '/api';

// Paleta "Café de Otoño"
const PALETA = {
    granate: '#5B1E2D',
    terracota: '#C76A4A',
    arena: '#DCCAB3',
    crema: '#F3EDE3',
    cafeOscuro: '#4A3326',
    blancoSuave: '#FAF7F2',
    arenaClara: '#EFE5D8',
    exitoFondo: '#E3EFE6',
    exitoTexto: '#24472D',
    errorFondo: '#F6E3E6',
    errorTexto: '#5B1E2D'
};

axios.interceptors.request.use((config) => {
    const token = sessionStorage.getItem(CLAVE_TOKEN);
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

// Une insumos y productos de reventa y deja solo los de la sucursal indicada.
// Si el backend ya filtra por sucursal, este filtro no estorba;
// si los registros no traen id_sucursal, se dejan pasar.
const filtrarPorSucursal = (data, idSucursal) => {
    const lista = [
        ...(data?.insumos || []),
        ...(data?.productosReventa || [])
    ];
    return lista.filter(
        (p) =>
            Number(p.id_sucursal) === Number(idSucursal)
    );
};

// Pide el inventario de una sucursal específica
const pedirProductos = async (idSucursal) => {
    const res = await axios
        .get(`${API_URL}/inventario/estado`, { params: { id_sucursal: idSucursal } });
    return filtrarPorSucursal(res.data, idSucursal);
};

export default function ModuloComprasProveedores() {
    // Para saber qué pestaña está abierta
    const [tab, setTab] = useState('compra');

    // Catálogos y listados traídos desde el backend
    const [proveedores, setProveedores] = useState([]);
    const [productos, setProductos] = useState([]);
    const [compras, setCompras] = useState([]);
    const [cuentasPorPagar, setCuentasPorPagar] = useState([]);

    // Mensajes de feedback (de éxito o error)
    const [mensaje, setMensaje] = useState(null);
    const [cargando, setCargando] = useState(true);

    // Estado de la factura realizada por la compra
    const [formCompra, setFormCompra] = useState({
        id_proveedor: '',
        id_sucursal: 1,
        numero_factura: '',
        fecha_compra: new Date().toISOString().split('T')[0],
        dias_credito: '',
        estado_pago: 'PENDIENTE'
    });

    // Productos a comprar
    const [items, setItems] = useState([
        { id_producto: '', cantidad: '', costo_unitario: '' }
    ]);

    // Estado para crear y editar un proveedor
    const [editandoId, setEditandoId] = useState(null);
    const [formProveedor, setFormProveedor] = useState({
        empresa: '',
        telefono: '',
        nrc: '',
        nit: '',
        dias_credito: 15
    });

    // Estilo para inputs y selects en cuadrícula
    const estiloCampo = {
        width: '100%',
        padding: '9px 11px',
        marginTop: '5px',
        borderRadius: '8px',
        border: `1px solid ${PALETA.arena}`,
        backgroundColor: PALETA.blancoSuave,
        color: PALETA.cafeOscuro,
        boxSizing: 'border-box'
    };

    // Estilo para inputs colocados en fila
    const estiloInputInline = {
        padding: '8px 10px',
        borderRadius: '8px',
        border: `1px solid ${PALETA.arena}`,
        backgroundColor: PALETA.blancoSuave,
        color: PALETA.cafeOscuro,
        boxSizing: 'border-box'
    };

    const estiloBotonPrimario = {
        padding: '9px 15px',
        borderRadius: '8px',
        border: 'none',
        backgroundColor: PALETA.granate,
        color: PALETA.crema,
        fontWeight: '600',
        cursor: 'pointer'
    };

    const estiloBotonSecundario = {
        padding: '9px 15px',
        borderRadius: '8px',
        border: `1px solid ${PALETA.terracota}`,
        backgroundColor: PALETA.terracota,
        color: PALETA.crema,
        fontWeight: '600',
        cursor: 'pointer'
    };

    const estiloBotonSuave = {
        padding: '8px 13px',
        borderRadius: '8px',
        border: `1px solid ${PALETA.arena}`,
        backgroundColor: PALETA.arenaClara,
        color: PALETA.cafeOscuro,
        fontWeight: '600',
        cursor: 'pointer'
    };

    const estiloTarjeta = {
        backgroundColor: PALETA.blancoSuave,
        borderRadius: '14px',
        border: `1px solid ${PALETA.arena}`,
        padding: '18px 20px'
    };

    const cambiarPestana = (nuevaTab) => {
        setMensaje(null);
        setTab(nuevaTab);
    };

    // Recarga todo (botón "Actualizar Datos" y después de guardar)
    const cargarDatos = async () => {
        setCargando(true);
        try {
            const [resProv, resCompras, resCxp, listaProd] = await Promise.all([
                axios.get(`${API_URL}/proveedores`),
                axios.get(`${API_URL}/compras`),
                axios.get(`${API_URL}/cuentas-por-pagar`),
                pedirProductos(formCompra.id_sucursal)
            ]);

            setProveedores(resProv.data.proveedores || []);
            setCompras(resCompras.data.compras || []);
            setCuentasPorPagar(resCxp.data.cuentasPorPagar || []);
            setProductos(listaProd);
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'Error al cargar datos iniciales'
            });
        } finally {
            setCargando(false);
        }
    };

    // Carga inicial: proveedores, compras y cuentas por pagar
    useEffect(() => {
        let activo = true;

        Promise.all([
            axios.get(`${API_URL}/proveedores`),
            axios.get(`${API_URL}/compras`),
            axios.get(`${API_URL}/cuentas-por-pagar`)
        ])
            .then(([resProv, resCompras, resCxp]) => {
                if (!activo) return;
                setProveedores(resProv.data.proveedores || []);
                setCompras(resCompras.data.compras || []);
                setCuentasPorPagar(resCxp.data.cuentasPorPagar || []);
            })
            .catch((err) => {
                if (!activo) return;
                setMensaje({
                    tipo: 'error',
                    texto: err.response?.data?.mensaje || 'Error al cargar datos iniciales'
                });
            })
            .finally(() => {
                if (activo) setCargando(false);
            });

        return () => {
            activo = false;
        };
    }, []);

    // Productos: se cargan al inicio y cada vez que cambia la sucursal
    useEffect(() => {
        let activo = true;

        pedirProductos(formCompra.id_sucursal).then((lista) => {
            if (!activo) return;
            setProductos(lista);
            // Si una línea tenía un producto que no existe en esta sucursal, se limpia
            setItems((prev) =>
                prev.map((it) =>
                    lista.some((p) => String(p.id_producto) === String(it.id_producto))
                        ? it
                        : { ...it, id_producto: '' }
                )
            );
        }).catch((err) => {
            if (!activo) return;
            setProductos([]);
            setItems([{ id_producto: '', cantidad: '', costo_unitario: '' }]);
            setMensaje({ tipo: 'error', texto: err.response?.data?.mensaje || 'No se pudo cargar el inventario de la sucursal.' });
        });

        return () => {
            activo = false;
        };
    }, [formCompra.id_sucursal]);

    // Agrega una nueva fila de insumo/producto al formulario de compra
    const agregarLinea = () => {
        setItems((prev) => [...prev, { id_producto: '', cantidad: '', costo_unitario: '' }]);
    };

    // Quita una fila si hay más de una
    const eliminarLinea = (index) => {
        if (items.length === 1) return;
        setItems((prev) => prev.filter((_, i) => i !== index));
    };

    // Actualiza un campo de una fila específica (sin mutar el estado)
    const cambiarLinea = (index, campo, valor) => {
        setItems((prev) =>
            prev.map((it, i) => (i === index ? { ...it, [campo]: valor } : it))
        );
    };

    // Calcula el total en la interfaz
    const totalCalculado = items.reduce((acc, item) => {
        const cant = Number(item.cantidad) || 0;
        const costo = Number(item.costo_unitario) || 0;
        return acc + cant * costo;
    }, 0);

    // Métricas superiores del panel
    const montoPendienteTotal = cuentasPorPagar.reduce(
        (acc, cxp) => acc + (Number(cxp.monto_pendiente) || 0),
        0
    );

    const sucursalActivaTexto =
        Number(formCompra.id_sucursal) === 1
            ? '01 - Escalón'
            : '02 - Santa Elena';

    const sucursalUbicacionTexto =
        Number(formCompra.id_sucursal) === 1
            ? 'Av. Escalón, San Salvador'
            : 'Santa Elena, Antiguo Cuscatlán';

    // Envía la compra al backend para guardar + sumar stock + crear cuenta por pagar
    const handleGuardarCompra = async (e) => {
        e.preventDefault();
        setMensaje(null);

        if (!formCompra.id_proveedor || !formCompra.numero_factura.trim()) {
            setMensaje({ tipo: 'error', texto: 'Selecciona un proveedor y escribe el número de factura.' });
            return;
        }

        const idSucursal = Number(formCompra.id_sucursal);

        // Si Detalle_Compras no tiene la columna id_sucursal, quita esa línea
        const itemsLimpios = items.map((i) => ({
            id_producto: Number(i.id_producto),
            id_sucursal: idSucursal,
            cantidad: Number(i.cantidad),
            costo_unitario: Number(i.costo_unitario)
        }));

        if (itemsLimpios.some((i) => !i.id_producto || i.cantidad <= 0 || i.costo_unitario < 0)) {
            setMensaje({ tipo: 'error', texto: 'Revisa los ítems: producto válido, cantidad > 0 y costo >= 0.' });
            return;
        }

        setCargando(true);
        try {
            const payload = {
                ...formCompra,
                id_proveedor: Number(formCompra.id_proveedor),
                id_sucursal: idSucursal,
                dias_credito: formCompra.dias_credito === '' ? undefined : Number(formCompra.dias_credito),
                items: itemsLimpios
            };

            const res = await axios.post(`${API_URL}/compras`, payload);
            setMensaje({ tipo: 'exito', texto: res.data.mensaje || 'Compra registrada con éxito.' });

            // Reinicia la factura y refresca el historial y las cuentas por pagar
            setFormCompra({
                ...formCompra,
                numero_factura: '',
                dias_credito: ''
            });
            setItems([{ id_producto: '', cantidad: '', costo_unitario: '' }]);
            await cargarDatos();
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'No se pudo registrar la compra.'
            });
        } finally {
            setCargando(false);
        }
    };

    // Marca una compra PENDIENTE como PAGADA
    const handleMarcarPagada = async (idCompra) => {
        setMensaje(null);
        setCargando(true);
        try {
            const res = await axios.patch(`${API_URL}/compras/${idCompra}/pagar`);
            setMensaje({ tipo: 'exito', texto: res.data.mensaje || 'Compra actualizada a PAGADA.' });
            await cargarDatos();
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'Error al actualizar estado de pago.'
            });
        } finally {
            setCargando(false);
        }
    };

    // Guarda un proveedor (actualiza al proveedor o crea uno nuevo)
    const handleGuardarProveedor = async (e) => {
        e.preventDefault();
        setMensaje(null);

        if (!formProveedor.empresa.trim() || !formProveedor.nit.trim()) {
            setMensaje({ tipo: 'error', texto: 'La empresa y el NIT son obligatorios.' });
            return;
        }

        setCargando(true);
        try {
            if (editandoId) {
                await axios.put(`${API_URL}/proveedores/${editandoId}`, formProveedor);
                setMensaje({ tipo: 'exito', texto: 'Proveedor actualizado correctamente.' });
            } else {
                await axios.post(`${API_URL}/proveedores`, formProveedor);
                setMensaje({ tipo: 'exito', texto: 'Proveedor registrado correctamente.' });
            }

            setEditandoId(null);
            setFormProveedor({ empresa: '', telefono: '', nrc: '', nit: '', dias_credito: 15 });
            await cargarDatos();
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'Error al guardar proveedor.'
            });
        } finally {
            setCargando(false);
        }
    };

    // Carga los datos de un proveedor en el formulario para editarlo
    const iniciarEdicionProveedor = (prov) => {
        setMensaje(null);
        setEditandoId(prov.id_proveedor);
        setFormProveedor({
            empresa: prov.empresa || '',
            telefono: prov.telefono || '',
            nrc: prov.nrc || '',
            nit: prov.nit || '',
            dias_credito: prov.dias_credito ?? 0
        });
        setTab('proveedores');
    };

    // Elimina un proveedor si no tiene compras asociadas
    const handleEliminarProveedor = async (idProveedor) => {
        setMensaje(null);
        setCargando(true);
        try {
            await axios.delete(`${API_URL}/proveedores/${idProveedor}`);
            setMensaje({ tipo: 'exito', texto: 'Proveedor eliminado.' });
            if (editandoId === idProveedor) {
                setEditandoId(null);
                setFormProveedor({ empresa: '', telefono: '', nrc: '', nit: '', dias_credito: 15 });
            }
            await cargarDatos();
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'No se pudo eliminar el proveedor.'
            });
        } finally {
            setCargando(false);
        }
    };

    const estiloPestana = (activa) => ({
        padding: '8px 14px',
        borderRadius: '8px',
        border: `1px solid ${activa ? PALETA.granate : PALETA.arena}`,
        backgroundColor: activa ? PALETA.granate : PALETA.arenaClara,
        color: activa ? PALETA.crema : PALETA.cafeOscuro,
        fontWeight: '600',
        fontSize: '13px',
        cursor: 'pointer'
    });

    const estiloTabla = {
        width: '100%',
        borderCollapse: 'collapse',
        backgroundColor: PALETA.blancoSuave,
        color: PALETA.cafeOscuro,
        border: `1px solid ${PALETA.arena}`
    };

    const estiloEncabezadoTabla = {
        backgroundColor: PALETA.cafeOscuro,
        color: PALETA.crema,
        textAlign: 'left'
    };

    return (
        <div
            style={{
                padding: '22px',
                maxWidth: '1220px',
                margin: '14px auto',
                backgroundColor: PALETA.crema,
                color: PALETA.cafeOscuro,
                borderRadius: '16px',
                border: `1px solid ${PALETA.arena}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '16px'
            }}
        >
            {/* ENCABEZADO SUPERIOR: Marca izquierda + Sucursal/Acción derecha */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '16px',
                    flexWrap: 'wrap'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <div
                        style={{
                            width: '86px',
                            height: '86px',
                            borderRadius: '50%',
                            backgroundColor: PALETA.blancoSuave,
                            border: `2px solid ${PALETA.arena}`,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            textAlign: 'center',
                            padding: '6px',
                            boxSizing: 'border-box'
                        }}
                    >
                        <span style={{ fontSize: '10px', fontWeight: '800', color: PALETA.cafeOscuro, letterSpacing: '0.4px' }}>
                            LIBERTYTECH
                        </span>
                        <span style={{ fontSize: '8px', color: PALETA.terracota, fontWeight: '700', marginTop: '2px' }}>
                            ORÍGENES SV
                        </span>
                    </div>

                    <div>
                        <h2 style={{ margin: 0, fontSize: '28px', fontWeight: '800', color: PALETA.cafeOscuro, letterSpacing: '0.3px' }}>
                            COMPRAS Y PROVEEDORES
                        </h2>
                        <div style={{ fontSize: '13px', color: PALETA.terracota, marginTop: '3px', fontWeight: '600' }}>
                            {sucursalUbicacionTexto}
                        </div>
                        <div style={{ marginTop: '7px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <span
                                style={{
                                    backgroundColor: PALETA.granate,
                                    color: PALETA.crema,
                                    padding: '4px 12px',
                                    borderRadius: '8px',
                                    fontSize: '12px',
                                    fontWeight: '600'
                                }}
                            >
                                Facturación, abastecimiento y cuentas por pagar
                            </span>
                        </div>
                    </div>
                </div>

                {/* Tarjeta derecha de sucursal y actualización */}
                <div
                    style={{
                        ...estiloTarjeta,
                        padding: '12px 16px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '14px'
                    }}
                >
                    <div style={{ textAlign: 'center', paddingRight: '10px', borderRight: `1px solid ${PALETA.arena}` }}>
                        <div style={{ fontSize: '9px', fontWeight: '700', color: PALETA.terracota, letterSpacing: '0.6px' }}>
                            SUCURSAL
                        </div>
                        <div style={{ fontSize: '26px', fontWeight: '800', color: PALETA.granate, lineHeight: 1.1 }}>
                            {Number(formCompra.id_sucursal) === 1 ? '01' : '02'}
                        </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <select
                            aria-label="Seleccionar sucursal"
                            style={{ ...estiloInputInline, fontWeight: '600' }}
                            value={formCompra.id_sucursal}
                            onChange={(e) => {
                                setFormCompra({ ...formCompra, id_sucursal: Number(e.target.value) });
                                setProductos([]);
                                setItems([{ id_producto: '', cantidad: '', costo_unitario: '' }]);
                            }}
                        >
                            <option value={1}>01 - Escalón</option>
                            <option value={2}>02 - Santa Elena</option>
                        </select>

                        <button
                            type="button"
                            style={estiloBotonPrimario}
                            onClick={cargarDatos}
                            disabled={cargando}
                        >
                            {cargando ? 'Actualizando...' : 'Actualizar Datos'}
                        </button>
                    </div>
                </div>
            </div>

            {/* BARRA DE 4 MÉTRICAS */}
            <div
                style={{
                    ...estiloTarjeta,
                    padding: '16px 12px',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                    gap: '12px',
                    textAlign: 'center'
                }}
            >
                <div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: PALETA.cafeOscuro, letterSpacing: '0.5px' }}>
                        COMPRAS REGISTRADAS
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: PALETA.cafeOscuro, marginTop: '4px' }}>
                        {compras.length}
                    </div>
                </div>

                <div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: PALETA.cafeOscuro, letterSpacing: '0.5px' }}>
                        CUENTAS PENDIENTES
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: PALETA.granate, marginTop: '4px' }}>
                        {cuentasPorPagar.length}
                    </div>
                </div>

                <div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: PALETA.cafeOscuro, letterSpacing: '0.5px' }}>
                        MONTO POR PAGAR
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: PALETA.cafeOscuro, marginTop: '4px' }}>
                        ${montoPendienteTotal.toFixed(2)}
                    </div>
                </div>

                <div>
                    <div style={{ fontSize: '11px', fontWeight: '700', color: PALETA.cafeOscuro, letterSpacing: '0.5px' }}>
                        PROVEEDORES
                    </div>
                    <div style={{ fontSize: '28px', fontWeight: '800', color: PALETA.terracota, marginTop: '4px' }}>
                        {proveedores.length}
                    </div>
                </div>
            </div>

            {/* BANNER DE ALERTA DE CUENTAS POR PAGAR */}
            <div
                style={{
                    backgroundColor: PALETA.blancoSuave,
                    border: `1px solid ${PALETA.terracota}`,
                    borderRadius: '12px',
                    padding: '12px 16px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    flexWrap: 'wrap'
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: '700', color: PALETA.terracota, fontSize: '13px' }}>
                        Cuentas por Pagar ({cuentasPorPagar.length} pendientes):
                    </span>
                    {cuentasPorPagar.length === 0 ? (
                        <span style={{ fontSize: '13px', color: PALETA.cafeOscuro }}>
                            Todo al día por el momento.
                        </span>
                    ) : (
                        cuentasPorPagar.slice(0, 2).map((cxp) => (
                            <span
                                key={cxp.id_compra}
                                style={{
                                    backgroundColor: PALETA.arenaClara,
                                    borderRadius: '8px',
                                    padding: '4px 10px',
                                    fontSize: '12px',
                                    fontWeight: '600',
                                    color: PALETA.cafeOscuro
                                }}
                            >
                                {cxp.numero_factura} · {cxp.proveedor_empresa}:{' '}
                                <strong style={{ color: PALETA.granate }}>
                                    ${Number(cxp.monto_pendiente).toFixed(2)}
                                </strong>
                            </span>
                        ))
                    )}
                </div>

                <button
                    type="button"
                    style={estiloBotonSecundario}
                    onClick={() => cambiarPestana('historial')}
                >
                    Ver Cuentas
                </button>
            </div>

            {/* NAVEGACIÓN DE PESTAÑAS */}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="button" style={estiloPestana(tab === 'compra')} onClick={() => cambiarPestana('compra')}>
                    Registrar Compra
                </button>
                <button type="button" style={estiloPestana(tab === 'historial')} onClick={() => cambiarPestana('historial')}>
                    Historial y Cuentas por Pagar
                </button>
                <button type="button" style={estiloPestana(tab === 'proveedores')} onClick={() => cambiarPestana('proveedores')}>
                    Proveedores
                </button>
            </div>

            {/* ALERTA DE ÉXITO O ERROR */}
            {mensaje && (
                <div
                    style={{
                        padding: '12px 16px',
                        borderRadius: '10px',
                        border: `1px solid ${mensaje.tipo === 'exito' ? PALETA.exitoTexto : PALETA.granate}`,
                        backgroundColor: mensaje.tipo === 'exito' ? PALETA.exitoFondo : PALETA.errorFondo,
                        color: mensaje.tipo === 'exito' ? PALETA.exitoTexto : PALETA.errorTexto,
                        fontWeight: '600'
                    }}
                >
                    {mensaje.texto}
                </div>
            )}

            {/* ZONA INFERIOR DISTRIBUIDA EN 2 COLUMNAS */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
                    gap: '18px',
                    alignItems: 'start'
                }}
            >
                {/* COLUMNA IZQUIERDA: 1. NUEVA FACTURA DE COMPRA */}
                <form onSubmit={handleGuardarCompra} style={estiloTarjeta}>
                    <div
                        style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '14px',
                            borderBottom: `1px solid ${PALETA.arena}`,
                            paddingBottom: '10px'
                        }}
                    >
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: PALETA.granate }}>
                            1. NUEVA FACTURA DE COMPRA
                        </h3>
                        <span
                            style={{
                                backgroundColor: PALETA.arenaClara,
                                color: PALETA.cafeOscuro,
                                padding: '3px 9px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: '700'
                            }}
                        >
                            {sucursalActivaTexto}
                        </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: '12px' }}>
                        <label style={{ fontSize: '13px', fontWeight: '600' }}>
                            Proveedor:
                            <select
                                style={estiloCampo}
                                value={formCompra.id_proveedor}
                                onChange={(e) => setFormCompra({ ...formCompra, id_proveedor: e.target.value })}
                                required
                            >
                                <option value="">-- Selecciona --</option>
                                {proveedores.map((p) => (
                                    <option key={p.id_proveedor} value={p.id_proveedor}>
                                        {p.empresa} ({p.dias_credito}d crédito)
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label style={{ fontSize: '13px', fontWeight: '600' }}>
                            N° Factura / Documento:
                            <input
                                type="text"
                                style={estiloCampo}
                                placeholder="FAC-PROV-003"
                                value={formCompra.numero_factura}
                                onChange={(e) => setFormCompra({ ...formCompra, numero_factura: e.target.value })}
                                required
                            />
                        </label>

                        <label style={{ fontSize: '13px', fontWeight: '600' }}>
                            Fecha de Compra:
                            <input
                                type="date"
                                style={estiloCampo}
                                value={formCompra.fecha_compra}
                                onChange={(e) => setFormCompra({ ...formCompra, fecha_compra: e.target.value })}
                            />
                        </label>

                        <label style={{ fontSize: '13px', fontWeight: '600' }}>
                            Días de Crédito (opcional):
                            <input
                                type="number"
                                min="0"
                                style={estiloCampo}
                                placeholder="Usa el del proveedor"
                                value={formCompra.dias_credito}
                                onChange={(e) => setFormCompra({ ...formCompra, dias_credito: e.target.value })}
                            />
                        </label>

                        <label style={{ fontSize: '13px', fontWeight: '600' }}>
                            Estado de Pago:
                            <select
                                style={estiloCampo}
                                value={formCompra.estado_pago}
                                onChange={(e) => setFormCompra({ ...formCompra, estado_pago: e.target.value })}
                            >
                                <option value="PENDIENTE">PENDIENTE</option>
                                <option value="PAGADA">PAGADA</option>
                            </select>
                        </label>
                    </div>

                    <h4 style={{ margin: '16px 0 10px', fontSize: '14px', fontWeight: '700', color: PALETA.cafeOscuro }}>
                        Detalle de Insumos / Productos
                    </h4>

                    {productos.length === 0 && !cargando && (
                        <div style={{ fontSize: '12px', color: PALETA.terracota, marginBottom: '8px', fontWeight: '600' }}>
                            No hay productos o insumos disponibles para {sucursalActivaTexto}.
                        </div>
                    )}

                    {items.map((item, idx) => {
                        const subtotal = ((Number(item.cantidad) || 0) * (Number(item.costo_unitario) || 0)).toFixed(2);
                        return (
                            <div
                                key={idx}
                                style={{
                                    display: 'flex',
                                    gap: '8px',
                                    marginBottom: '8px',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    backgroundColor: PALETA.arenaClara,
                                    padding: '8px',
                                    borderRadius: '8px'
                                }}
                            >
                                <select
                                    style={{ ...estiloInputInline, flex: '1 1 170px' }}
                                    value={item.id_producto}
                                    onChange={(e) => cambiarLinea(idx, 'id_producto', e.target.value)}
                                    required
                                >
                                    <option value="">-- Producto / Insumo --</option>
                                    {productos.filter((prod) => Number(prod.id_sucursal) === Number(formCompra.id_sucursal)).map((prod) => (
                                        <option key={prod.id_producto} value={prod.id_producto}>
                                            #{prod.id_producto} - {prod.nombre} ({prod.unidad})
                                        </option>
                                    ))}
                                </select>

                                <input
                                    type="number"
                                    step="0.001"
                                    min="0.001"
                                    style={{ ...estiloInputInline, width: '105px' }}
                                    placeholder="Cantidad"
                                    value={item.cantidad}
                                    onChange={(e) => cambiarLinea(idx, 'cantidad', e.target.value)}
                                    required
                                />

                                <input
                                    type="number"
                                    step="0.0001"
                                    min="0"
                                    style={{ ...estiloInputInline, width: '115px' }}
                                    placeholder="Costo unit."
                                    value={item.costo_unitario}
                                    onChange={(e) => cambiarLinea(idx, 'costo_unitario', e.target.value)}
                                    required
                                />

                                <span style={{ fontSize: '12px', fontWeight: '700', color: PALETA.granate }}>
                                    ${subtotal}
                                </span>

                                {items.length > 1 && (
                                    <button type="button" style={estiloBotonSuave} onClick={() => eliminarLinea(idx)}>
                                        Quitar
                                    </button>
                                )}
                            </div>
                        );
                    })}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '12px' }}>
                        <button type="button" style={estiloBotonSecundario} onClick={agregarLinea}>
                            + Agregar línea
                        </button>

                        <div
                            style={{
                                padding: '8px 14px',
                                borderRadius: '8px',
                                backgroundColor: PALETA.arena,
                                color: PALETA.cafeOscuro,
                                fontWeight: '800',
                                fontSize: '14px'
                            }}
                        >
                            Total: ${totalCalculado.toFixed(2)}
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={cargando}
                        style={{ ...estiloBotonPrimario, width: '100%', marginTop: '14px' }}
                    >
                        {cargando ? 'Guardando...' : 'Registrar Compra'}
                    </button>
                </form>

                {/* COLUMNA DERECHA: 2. PROVEEDORES / HISTORIAL Y CUENTAS POR PAGAR */}
                <div style={estiloTarjeta}>
                    {tab === 'proveedores' && (
                        <div>
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: '14px',
                                    borderBottom: `1px solid ${PALETA.arena}`,
                                    paddingBottom: '10px'
                                }}
                            >
                                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: PALETA.granate }}>
                                    2. {editandoId ? `EDITAR PROVEEDOR #${editandoId}` : 'GESTIÓN DE PROVEEDORES'}
                                </h3>
                                <span style={{ fontSize: '12px', fontWeight: '700', color: PALETA.terracota }}>
                                    {proveedores.length} registrados
                                </span>
                            </div>

                            <form
                                onSubmit={handleGuardarProveedor}
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                                    gap: '8px',
                                    marginBottom: '16px'
                                }}
                            >
                                <input
                                    type="text"
                                    style={estiloInputInline}
                                    placeholder="Empresa *"
                                    value={formProveedor.empresa}
                                    onChange={(e) => setFormProveedor({ ...formProveedor, empresa: e.target.value })}
                                    required
                                />
                                <input
                                    type="text"
                                    style={estiloInputInline}
                                    placeholder="NIT *"
                                    value={formProveedor.nit}
                                    onChange={(e) => setFormProveedor({ ...formProveedor, nit: e.target.value })}
                                    required
                                />
                                <input
                                    type="text"
                                    style={estiloInputInline}
                                    placeholder="NRC"
                                    value={formProveedor.nrc}
                                    onChange={(e) => setFormProveedor({ ...formProveedor, nrc: e.target.value })}
                                />
                                <input
                                    type="text"
                                    style={estiloInputInline}
                                    placeholder="Teléfono"
                                    value={formProveedor.telefono}
                                    onChange={(e) => setFormProveedor({ ...formProveedor, telefono: e.target.value })}
                                />
                                <input
                                    type="number"
                                    min="0"
                                    style={estiloInputInline}
                                    placeholder="Días crédito"
                                    value={formProveedor.dias_credito}
                                    onChange={(e) => setFormProveedor({ ...formProveedor, dias_credito: e.target.value })}
                                />

                                <div style={{ display: 'flex', gap: '6px', gridColumn: '1 / -1' }}>
                                    <button type="submit" disabled={cargando} style={estiloBotonPrimario}>
                                        {editandoId ? 'Actualizar' : 'Guardar'}
                                    </button>
                                    {editandoId && (
                                        <button
                                            type="button"
                                            style={estiloBotonSuave}
                                            onClick={() => {
                                                setEditandoId(null);
                                                setFormProveedor({ empresa: '', telefono: '', nrc: '', nit: '', dias_credito: 15 });
                                            }}
                                        >
                                            Cancelar
                                        </button>
                                    )}
                                </div>
                            </form>

                            <div style={{ overflowX: 'auto' }}>
                                <table cellPadding="7" style={estiloTabla}>
                                    <thead>
                                        <tr style={estiloEncabezadoTabla}>
                                            <th>Empresa</th>
                                            <th>NIT</th>
                                            <th>Crédito</th>
                                            <th>Acciones</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {proveedores.map((prov) => (
                                            <tr key={prov.id_proveedor} style={{ borderBottom: `1px solid ${PALETA.arena}` }}>
                                                <td style={{ fontWeight: '600' }}>{prov.empresa}</td>
                                                <td>{prov.nit}</td>
                                                <td>{prov.dias_credito}d</td>
                                                <td>
                                                    <button
                                                        type="button"
                                                        disabled={cargando}
                                                        style={{ ...estiloBotonSecundario, padding: '5px 9px', fontSize: '12px', marginRight: '5px' }}
                                                        onClick={() => iniciarEdicionProveedor(prov)}
                                                    >
                                                        Editar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={cargando}
                                                        style={{ ...estiloBotonSuave, padding: '5px 9px', fontSize: '12px' }}
                                                        onClick={() => handleEliminarProveedor(prov.id_proveedor)}
                                                    >
                                                        Eliminar
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {tab === 'historial' && (
                        <div>
                            <h3 style={{ marginTop: 0, fontSize: '16px', fontWeight: '800', color: PALETA.granate }}>
                                2. CUENTAS POR PAGAR (PENDIENTES)
                            </h3>

                            <div style={{ overflowX: 'auto', marginBottom: '18px' }}>
                                <table cellPadding="7" style={estiloTabla}>
                                    <thead>
                                        <tr style={estiloEncabezadoTabla}>
                                            <th>Factura</th>
                                            <th>Proveedor</th>
                                            <th>Vence</th>
                                            <th>Pendiente</th>
                                            <th>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {cuentasPorPagar.length === 0 ? (
                                            <tr>
                                                <td colSpan="5">No hay cuentas por pagar pendientes.</td>
                                            </tr>
                                        ) : (
                                            cuentasPorPagar.map((cxp) => (
                                                <tr key={cxp.id_compra} style={{ borderBottom: `1px solid ${PALETA.arena}` }}>
                                                    <td>{cxp.numero_factura}</td>
                                                    <td>{cxp.proveedor_empresa}</td>
                                                    <td>{String(cxp.fecha_vencimiento).slice(0, 10)}</td>
                                                    <td style={{ fontWeight: '700' }}>
                                                        ${Number(cxp.monto_pendiente).toFixed(2)}
                                                    </td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            disabled={cargando}
                                                            style={{ ...estiloBotonPrimario, padding: '5px 10px', fontSize: '12px' }}
                                                            onClick={() => handleMarcarPagada(cxp.id_compra)}
                                                        >
                                                            Marcar PAGADA
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <h3 style={{ fontSize: '15px', fontWeight: '800', color: PALETA.cafeOscuro }}>
                                HISTORIAL GENERAL DE COMPRAS
                            </h3>

                            <div style={{ overflowX: 'auto' }}>
                                <table cellPadding="7" style={estiloTabla}>
                                    <thead>
                                        <tr style={estiloEncabezadoTabla}>
                                            <th>Factura</th>
                                            <th>Sucursal</th>
                                            <th>Detalle</th>
                                            <th>Proveedor</th>
                                            <th>Fecha</th>
                                            <th>Estado</th>
                                            <th>Total</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {compras.map((c) => (
                                            <tr key={c.id_compra} style={{ borderBottom: `1px solid ${PALETA.arena}` }}>
                                                <td>{c.numero_factura}</td>
                                                <td>{c.id_sucursal ?? 'Sin registro'}</td>
                                                <td>{c.detalle?.length ? (
                                                    <details>
                                                        <summary>Ver productos</summary>
                                                        {c.detalle.map((d, i) => (
                                                            <div key={i}>{d.nombre_producto}: {d.cantidad} {d.unidad} × ${Number(d.costo_unitario).toFixed(4)}</div>
                                                        ))}
                                                    </details>
                                                ) : 'Sin detalle histórico'}</td>
                                                <td>{c.proveedor_empresa || '-'}</td>
                                                <td>{String(c.fecha_compra).slice(0, 10)}</td>
                                                <td
                                                    style={{
                                                        fontWeight: '700',
                                                        color: c.estado_pago === 'PAGADA' ? PALETA.exitoTexto : PALETA.terracota
                                                    }}
                                                >
                                                    {c.estado_pago}
                                                </td>
                                                <td>${Number(c.total).toFixed(2)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {tab === 'compra' && (
                        <div>
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    marginBottom: '12px',
                                    borderBottom: `1px solid ${PALETA.arena}`,
                                    paddingBottom: '10px'
                                }}
                            >
                                <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '800', color: PALETA.granate }}>
                                    2. RESUMEN RÁPIDO · PROVEEDORES
                                </h3>
                                <button
                                    type="button"
                                    style={estiloBotonSuave}
                                    onClick={() => cambiarPestana('proveedores')}
                                >
                                    Administrar todos
                                </button>
                            </div>

                            <div style={{ overflowX: 'auto' }}>
                                <table cellPadding="7" style={estiloTabla}>
                                    <thead>
                                        <tr style={estiloEncabezadoTabla}>
                                            <th>Empresa</th>
                                            <th>NIT</th>
                                            <th>Crédito</th>
                                            <th>Editar</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {proveedores.length === 0 ? (
                                            <tr>
                                                <td colSpan="4">Aún no hay proveedores cargados.</td>
                                            </tr>
                                        ) : (
                                            proveedores.map((prov) => (
                                                <tr key={prov.id_proveedor} style={{ borderBottom: `1px solid ${PALETA.arena}` }}>
                                                    <td style={{ fontWeight: '600' }}>{prov.empresa}</td>
                                                    <td>{prov.nit}</td>
                                                    <td>{prov.dias_credito}d</td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            style={{ ...estiloBotonSecundario, padding: '5px 9px', fontSize: '12px' }}
                                                            onClick={() => iniciarEdicionProveedor(prov)}
                                                        >
                                                            Editar
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
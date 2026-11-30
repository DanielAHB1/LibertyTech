import { useEffect, useState } from 'react';
import axios from 'axios';

// Ajusta la URL base según el puerto de tu backend
const API_URL = 'http://localhost:3000/api';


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
    const [cargando, setCargando] = useState(false);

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

    // Estilo de inputs y selects
    const estiloCampo = {
        width: '100%',
        padding: '8px 10px',
        marginTop: '4px',
        borderRadius: '6px',
        border: `1px solid ${PALETA.arena}`,
        backgroundColor: PALETA.blancoSuave,
        color: PALETA.cafeOscuro,
        boxSizing: 'border-box'
    };

    const estiloInputInline = {
        padding: '8px 10px',
        borderRadius: '6px',
        border: `1px solid ${PALETA.arena}`,
        backgroundColor: PALETA.blancoSuave,
        color: PALETA.cafeOscuro
    };

    const estiloBotonPrimario = {
        padding: '8px 14px',
        borderRadius: '6px',
        border: 'none',
        backgroundColor: PALETA.granate,
        color: PALETA.crema,
        fontWeight: '600',
        cursor: 'pointer'
    };

    const estiloBotonSecundario = {
        padding: '8px 14px',
        borderRadius: '6px',
        border: `1px solid ${PALETA.terracota}`,
        backgroundColor: PALETA.terracota,
        color: PALETA.crema,
        fontWeight: '600',
        cursor: 'pointer'
    };

    const estiloBotonSuave = {
        padding: '7px 12px',
        borderRadius: '6px',
        border: `1px solid ${PALETA.cafeOscuro}`,
        backgroundColor: PALETA.arena,
        color: PALETA.cafeOscuro,
        fontWeight: '600',
        cursor: 'pointer'
    };

    // Mostrar proveedores, productos, compras y cuentas por pagar
    const cargarDatos = async () => {
        try {
            const [resProv, resInv, resCompras, resCxp] = await Promise.all([
                axios.get(`${API_URL}/proveedores`),
                axios.get(`${API_URL}/inventario/estado`).catch(() => ({ data: {} })),
                axios.get(`${API_URL}/compras`),
                axios.get(`${API_URL}/cuentas-por-pagar`)
            ]);

            setProveedores(resProv.data.proveedores || []);
            setCompras(resCompras.data.compras || []);
            setCuentasPorPagar(resCxp.data.cuentasPorPagar || []);

            // Combina insumos y productos de reventa del endpoint de inventario si está disponible
            const listaInv = [
                ...(resInv.data.insumos || []),
                ...(resInv.data.productosReventa || [])
            ];
            setProductos(listaInv);
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'Error al cargar datos iniciales'
            });
        }
    };

    useEffect(() => {
        cargarDatos();
    }, []);

    // Agrega una nueva fila de insumo/producto al formulario de compra
    const agregarLinea = () => {
        setItems([...items, { id_producto: '', cantidad: '', costo_unitario: '' }]);
    };

    // Quita una fila si hay más de una
    const eliminarLinea = (index) => {
        if (items.length === 1) return;
        setItems(items.filter((_, i) => i !== index));
    };

    // Actualiza un campo de una fila específica
    const cambiarLinea = (index, campo, valor) => {
        const copia = [...items];
        copia[index][campo] = valor;
        setItems(copia);
    };

    // Calcula el total en la interfaz
    const totalCalculado = items.reduce((acc, item) => {
        const cant = Number(item.cantidad) || 0;
        const costo = Number(item.costo_unitario) || 0;
        return acc + cant * costo;
    }, 0);

    // Envía la compra al backend para guardar + sumar stock + crear cuenta por pagar
    const handleGuardarCompra = async (e) => {
        e.preventDefault();
        setMensaje(null);

        if (!formCompra.id_proveedor || !formCompra.numero_factura.trim()) {
            setMensaje({ tipo: 'error', texto: 'Selecciona un proveedor y escribe el número de factura.' });
            return;
        }

        const itemsLimpios = items.map((i) => ({
            id_producto: Number(i.id_producto),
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
                id_sucursal: Number(formCompra.id_sucursal),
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
        try {
            const res = await axios.patch(`${API_URL}/compras/${idCompra}/pagar`);
            setMensaje({ tipo: 'exito', texto: res.data.mensaje || 'Compra actualizada a PAGADA.' });
            await cargarDatos();
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'Error al actualizar estado de pago.'
            });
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
        setEditandoId(prov.id_proveedor);
        setFormProveedor({
            empresa: prov.empresa || '',
            telefono: prov.telefono || '',
            nrc: prov.nrc || '',
            nit: prov.nit || '',
            dias_credito: prov.dias_credito ?? 0
        });
    };

    // Elimina un proveedor si no tiene compras asociadas
    const handleEliminarProveedor = async (idProveedor) => {
        setMensaje(null);
        try {
            await axios.delete(`${API_URL}/proveedores/${idProveedor}`);
            setMensaje({ tipo: 'exito', texto: 'Proveedor eliminado.' });
            await cargarDatos();
        } catch (err) {
            setMensaje({
                tipo: 'error',
                texto: err.response?.data?.mensaje || 'No se pudo eliminar el proveedor.'
            });
        }
    };

    const estiloPestana = (activa) => ({
        padding: '9px 16px',
        borderRadius: '8px',
        border: `1px solid ${activa ? PALETA.granate : PALETA.arena}`,
        backgroundColor: activa ? PALETA.granate : PALETA.arena,
        color: activa ? PALETA.crema : PALETA.cafeOscuro,
        fontWeight: '600',
        cursor: 'pointer'
    });

    const estiloTabla = {
        width: '100%',
        borderCollapse: 'collapse',
        marginBottom: '24px',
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
                padding: '24px',
                maxWidth: '1100px',
                margin: '16px auto',
                backgroundColor: PALETA.crema,
                color: PALETA.cafeOscuro,
                borderRadius: '12px',
                border: `1px solid ${PALETA.arena}`
            }}
        >
            <h2 style={{ marginTop: 0, color: PALETA.granate }}>
                Módulo de Compras y Proveedores — Orígenes SV
            </h2>

            {/* Navegación entre vistas del módulo */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '18px', flexWrap: 'wrap' }}>
                <button type="button" style={estiloPestana(tab === 'compra')} onClick={() => setTab('compra')}>
                    Registrar Compra
                </button>
                <button type="button" style={estiloPestana(tab === 'historial')} onClick={() => setTab('historial')}>
                    Historial y Cuentas por Pagar
                </button>
                <button type="button" style={estiloPestana(tab === 'proveedores')} onClick={() => setTab('proveedores')}>
                    Proveedores
                </button>
            </div>

            {/* Alerta de éxito o error */}
            {mensaje && (
                <div
                    style={{
                        padding: '12px',
                        marginBottom: '18px',
                        borderRadius: '8px',
                        border: `1px solid ${mensaje.tipo === 'exito' ? PALETA.exitoTexto : PALETA.granate}`,
                        backgroundColor: mensaje.tipo === 'exito' ? PALETA.exitoFondo : PALETA.errorFondo,
                        color: mensaje.tipo === 'exito' ? PALETA.exitoTexto : PALETA.errorTexto,
                        fontWeight: '500'
                    }}
                >
                    {mensaje.texto}
                </div>
            )}

            {/* 1. FORMULARIO DE COMPRA */}
            {tab === 'compra' && (
                <form
                    onSubmit={handleGuardarCompra}
                    style={{
                        backgroundColor: PALETA.blancoSuave,
                        padding: '18px',
                        borderRadius: '10px',
                        border: `1px solid ${PALETA.arena}`
                    }}
                >
                    <h3 style={{ marginTop: 0, color: PALETA.cafeOscuro }}>Nueva Factura de Compra</h3>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                        <label style={{ fontWeight: '500' }}>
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

                        <label style={{ fontWeight: '500' }}>
                            Sucursal:
                            <select
                                style={estiloCampo}
                                value={formCompra.id_sucursal}
                                onChange={(e) => setFormCompra({ ...formCompra, id_sucursal: e.target.value })}
                            >
                                <option value={1}>Sucursal Escalón (1)</option>
                                <option value={2}>Sucursal Santa Elena (2)</option>
                            </select>
                        </label>

                        <label style={{ fontWeight: '500' }}>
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

                        <label style={{ fontWeight: '500' }}>
                            Fecha de Compra:
                            <input
                                type="date"
                                style={estiloCampo}
                                value={formCompra.fecha_compra}
                                onChange={(e) => setFormCompra({ ...formCompra, fecha_compra: e.target.value })}
                            />
                        </label>

                        <label style={{ fontWeight: '500' }}>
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

                        <label style={{ fontWeight: '500' }}>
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

                    <h4 style={{ marginTop: '20px', color: PALETA.cafeOscuro }}>Detalle de Insumos / Productos</h4>
                    {items.map((item, idx) => {
                        const subtotal = ((Number(item.cantidad) || 0) * (Number(item.costo_unitario) || 0)).toFixed(2);
                        return (
                            <div
                                key={idx}
                                style={{
                                    display: 'flex',
                                    gap: '8px',
                                    marginBottom: '10px',
                                    alignItems: 'center',
                                    flexWrap: 'wrap'
                                }}
                            >
                                <select
                                    style={estiloInputInline}
                                    value={item.id_producto}
                                    onChange={(e) => cambiarLinea(idx, 'id_producto', e.target.value)}
                                    required
                                >
                                    <option value="">-- Producto / Insumo --</option>
                                    {productos.map((prod) => (
                                        <option key={prod.id_producto} value={prod.id_producto}>
                                            #{prod.id_producto} - {prod.nombre} ({prod.unidad})
                                        </option>
                                    ))}
                                </select>

                                <input
                                    type="number"
                                    step="0.001"
                                    min="0.001"
                                    style={{ ...estiloInputInline, width: '130px' }}
                                    placeholder="Cantidad"
                                    value={item.cantidad}
                                    onChange={(e) => cambiarLinea(idx, 'cantidad', e.target.value)}
                                    required
                                />

                                <input
                                    type="number"
                                    step="0.0001"
                                    min="0"
                                    style={{ ...estiloInputInline, width: '140px' }}
                                    placeholder="Costo unitario"
                                    value={item.costo_unitario}
                                    onChange={(e) => cambiarLinea(idx, 'costo_unitario', e.target.value)}
                                    required
                                />

                                <span style={{ fontWeight: '600', color: PALETA.granate }}>Subtotal: ${subtotal}</span>

                                {items.length > 1 && (
                                    <button type="button" style={estiloBotonSuave} onClick={() => eliminarLinea(idx)}>
                                        Quitar
                                    </button>
                                )}
                            </div>
                        );
                    })}

                    <button type="button" style={estiloBotonSecundario} onClick={agregarLinea}>
                        + Agregar línea
                    </button>

                    <div
                        style={{
                            marginTop: '16px',
                            padding: '10px 14px',
                            borderRadius: '8px',
                            backgroundColor: PALETA.arena,
                            color: PALETA.cafeOscuro
                        }}
                    >
                        <strong>Total de la compra: ${totalCalculado.toFixed(2)}</strong>
                    </div>

                    <button type="submit" disabled={cargando} style={{ ...estiloBotonPrimario, marginTop: '14px' }}>
                        {cargando ? 'Guardando...' : 'Registrar Compra'}
                    </button>
                </form>
            )}

            {/* 2. HISTORIAL DE COMPRAS Y CUENTAS POR PAGAR */}
            {tab === 'historial' && (
                <div>
                    <h3 style={{ color: PALETA.cafeOscuro }}>Cuentas por Pagar (Pendientes)</h3>
                    <table border="1" cellPadding="8" style={estiloTabla}>
                        <thead>
                            <tr style={estiloEncabezadoTabla}>
                                <th>Factura</th>
                                <th>Proveedor</th>
                                <th>Emisión</th>
                                <th>Vencimiento</th>
                                <th>Monto Pendiente</th>
                                <th>Acción</th>
                            </tr>
                        </thead>
                        <tbody>
                            {cuentasPorPagar.length === 0 ? (
                                <tr>
                                    <td colSpan="6">No hay cuentas por pagar pendientes.</td>
                                </tr>
                            ) : (
                                cuentasPorPagar.map((cxp) => (
                                    <tr key={cxp.id_compra}>
                                        <td>{cxp.numero_factura}</td>
                                        <td>{cxp.proveedor_empresa}</td>
                                        <td>{String(cxp.fecha_compra).slice(0, 10)}</td>
                                        <td>{String(cxp.fecha_vencimiento).slice(0, 10)}</td>
                                        <td>${Number(cxp.monto_pendiente).toFixed(2)}</td>
                                        <td>
                                            <button
                                                type="button"
                                                style={estiloBotonPrimario}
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

                    <h3 style={{ color: PALETA.cafeOscuro }}>Historial General de Compras</h3>
                    <table border="1" cellPadding="8" style={estiloTabla}>
                        <thead>
                            <tr style={estiloEncabezadoTabla}>
                                <th>ID</th>
                                <th>Factura</th>
                                <th>Proveedor</th>
                                <th>Fecha</th>
                                <th>Vencimiento</th>
                                <th>Estado</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {compras.map((c) => (
                                <tr key={c.id_compra}>
                                    <td>{c.id_compra}</td>
                                    <td>{c.numero_factura}</td>
                                    <td>{c.proveedor_empresa || '-'}</td>
                                    <td>{String(c.fecha_compra).slice(0, 10)}</td>
                                    <td>{String(c.fecha_vencimiento).slice(0, 10)}</td>
                                    <td style={{ fontWeight: '600', color: c.estado_pago === 'PAGADA' ? PALETA.exitoTexto : PALETA.terracota }}>
                                        {c.estado_pago}
                                    </td>
                                    <td>${Number(c.total).toFixed(2)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* 3. CRUD DE LOS PROVEEDORES */}
            {tab === 'proveedores' && (
                <div>
                    <h3 style={{ color: PALETA.cafeOscuro }}>
                        {editandoId ? `Editar Proveedor #${editandoId}` : 'Registrar Proveedor'}
                    </h3>
                    <form
                        onSubmit={handleGuardarProveedor}
                        style={{
                            display: 'flex',
                            gap: '8px',
                            flexWrap: 'wrap',
                            marginBottom: '20px',
                            backgroundColor: PALETA.blancoSuave,
                            padding: '14px',
                            borderRadius: '10px',
                            border: `1px solid ${PALETA.arena}`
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
                            style={{ ...estiloInputInline, width: '120px' }}
                            placeholder="Días crédito"
                            value={formProveedor.dias_credito}
                            onChange={(e) => setFormProveedor({ ...formProveedor, dias_credito: e.target.value })}
                        />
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
                    </form>

                    <table border="1" cellPadding="8" style={estiloTabla}>
                        <thead>
                            <tr style={estiloEncabezadoTabla}>
                                <th>ID</th>
                                <th>Empresa</th>
                                <th>NIT</th>
                                <th>NRC</th>
                                <th>Teléfono</th>
                                <th>Días Crédito</th>
                                <th>Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {proveedores.map((prov) => (
                                <tr key={prov.id_proveedor}>
                                    <td>{prov.id_proveedor}</td>
                                    <td>{prov.empresa}</td>
                                    <td>{prov.nit}</td>
                                    <td>{prov.nrc || '-'}</td>
                                    <td>{prov.telefono || '-'}</td>
                                    <td>{prov.dias_credito}</td>
                                    <td>
                                        <button
                                            type="button"
                                            style={{ ...estiloBotonSecundario, marginRight: '6px' }}
                                            onClick={() => iniciarEdicionProveedor(prov)}
                                        >
                                            Editar
                                        </button>
                                        <button
                                            type="button"
                                            style={estiloBotonSuave}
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
            )}
        </div>
    );
}
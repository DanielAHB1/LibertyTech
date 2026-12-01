import { useCargaAsync } from "../hooks/useCargaAsync.js";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { obtenerEmpleados, cambiarEstadoEmpleado, eliminarEmpleado } from "../services/rrhhApi.js";
import { useSesion } from "../context/SesionContext.jsx";
import { obtenerSucursales } from "../services/authApi.js";
import { useNotificaciones } from "../hooks/useNotificaciones.js";
import { aDinero, CARGOS } from "../utils/formato.js";
import EncabezadoPagina from "../components/EncabezadoPagina.jsx";
import { Cargando, ErrorCarga, Vacio } from "../components/Estados.jsx";

function empleadoActivo(empleado) {
    return empleado.activo !== false && Number(empleado.activo) !== 0;
}

export default function Empleados() {
    const avisar = useNotificaciones();
    const { usuario } = useSesion();
    const [sucursales, setSucursales] = useState([]);
    const [filtros, setFiltros] = useState({ id_sucursal: "", cargo: "", estado: "" });
    const [busqueda, setBusqueda] = useState("");
    const [porCambiarEstado, setPorCambiarEstado] = useState(null);
    const [actualizandoEstado, setActualizandoEstado] = useState(false);
    const [porEliminar, setPorEliminar] = useState(null);
    const [eliminando, setEliminando] = useState(false);

    useEffect(() => {
        obtenerSucursales().then(setSucursales).catch(() => setSucursales([]));
    }, []);

    const consulta = useCallback(
        () => obtenerEmpleados({ id_sucursal: filtros.id_sucursal, cargo: filtros.cargo }),
        [filtros.id_sucursal, filtros.cargo]
    );
    const { datos: empleados, cargando, error, cargar } = useCargaAsync(consulta, []);

    const visibles = useMemo(() => {
        const porEstado = empleados.filter((e) => {
            const activo = empleadoActivo(e);
            return filtros.estado === "activos" ? activo :
                filtros.estado === "inactivos" ? !activo : true;
        });
        const q = busqueda.trim().toLowerCase();
        if (!q) return porEstado;
        return porEstado.filter((e) => `${e.nombre} ${e.apellido} ${e.dui}`.toLowerCase().includes(q));
    }, [empleados, busqueda, filtros.estado]);

    const nombreSucursal = (id) => sucursales.find((s) => String(s.id_sucursal) === String(id))?.nombre || `Sucursal ${id}`;

    async function confirmarCambioEstado() {
        if (!porCambiarEstado) return;
        const activo = !empleadoActivo(porCambiarEstado);
        setActualizandoEstado(true);
        try {
            const respuesta = await cambiarEstadoEmpleado(porCambiarEstado.id_empleado, activo);
            avisar.exito(respuesta.mensaje || (activo ? "Empleado activado" : "Empleado desactivado"));
            setPorCambiarEstado(null);
            cargar();
        } catch (e) {
            avisar.error(e.message);
        } finally {
            setActualizandoEstado(false);
        }
    }

    async function confirmarEliminar() {
        if (!porEliminar) return;
        setEliminando(true);
        try {
            const respuesta = await eliminarEmpleado(porEliminar.id_empleado);
            avisar.exito(respuesta.mensaje || "Empleado eliminado");
            setPorEliminar(null);
            cargar();
        } catch (e) {
            avisar.error(e.message);
        } finally {
            setEliminando(false);
        }
    }

    return (
        <div className="o7-pagina">
            <EncabezadoPagina seccion="Recursos humanos" titulo="Empleados" descripcion="Personal registrado por sucursal y puesto.">
                <Link to="/rrhh/empleados/nuevo" className="o7-btn o7-btn--primario">+ Nuevo empleado</Link>
            </EncabezadoPagina>

            <div className="o7-filtros">
                <input type="search" placeholder="Buscar por nombre o DUI" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
                <select value={filtros.id_sucursal} onChange={(e) => setFiltros({ ...filtros, id_sucursal: e.target.value })}>
                    <option value="">Todas las sucursales</option>
                    {sucursales.map((s) => <option key={s.id_sucursal} value={s.id_sucursal}>{s.nombre}</option>)}
                </select>
                <select value={filtros.cargo} onChange={(e) => setFiltros({ ...filtros, cargo: e.target.value })}>
                    <option value="">Todos los puestos</option>
                    {CARGOS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <select aria-label="Filtrar por estado" value={filtros.estado}
                    onChange={(e) => setFiltros({ ...filtros, estado: e.target.value })}>
                    <option value="">Todos los estados</option>
                    <option value="activos">Activos</option>
                    <option value="inactivos">Inactivos</option>
                </select>
            </div>

            {cargando ? <Cargando texto="Cargando empleados..." /> :
                error ? <ErrorCarga texto={error} onReintentar={cargar} /> :
                    visibles.length === 0 ? (
                        <Vacio titulo="Sin empleados para mostrar" texto="No hay registros con los filtros seleccionados." />
                    ) : (
                        <div className="o7-tarjeta o7-tarjeta--tabla">
                            <table className="o7-tabla">
                                <thead><tr><th>Empleado</th><th>DUI</th><th>Puesto</th><th>Sucursal</th><th>Estado</th><th className="num">Salario mensual</th><th /></tr></thead>
                                <tbody>
                                    {visibles.map((e) => {
                                        const activo = empleadoActivo(e);
                                        return (
                                            <tr key={e.id_empleado}>
                                                <td data-label="Empleado"><strong>{e.nombre} {e.apellido}</strong></td>
                                                <td data-label="DUI">{e.dui}</td>
                                                <td data-label="Puesto"><span className="o7-chip">{e.cargo}</span></td>
                                                <td data-label="Sucursal">{e.sucursal || nombreSucursal(e.id_sucursal)}</td>
                                                <td data-label="Estado"><span className={`o7-chip ${activo ? "o7-chip--exito" : ""}`}>{activo ? "Activo" : "Inactivo"}</span></td>
                                                <td data-label="Salario" className="num">{aDinero(e.salario_mensual)}</td>
                                                <td className="o7-tabla__acciones">
                                                    <Link to={`/rrhh/empleados/${e.id_empleado}/editar`} className="o7-btn o7-btn--fantasma">Editar</Link>
                                                    <button type="button"
                                                        className={`o7-btn ${activo ? "o7-btn--peligro-suave" : "o7-btn--secundario"}`}
                                                        onClick={() => setPorCambiarEstado(e)}>
                                                        {activo ? "Desactivar" : "Activar"}
                                                    </button>
                                                    {Number(usuario?.id_empleado) !== Number(e.id_empleado) && (
                                                        <button type="button" className="o7-btn o7-btn--peligro"
                                                            onClick={() => setPorEliminar(e)}>
                                                            Eliminar
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

            {porCambiarEstado && (
                <div className="o7-modal" role="dialog" aria-modal="true">
                    <div className="o7-modal__caja">
                        <h3>¿{empleadoActivo(porCambiarEstado) ? "Desactivar" : "Activar"} a {porCambiarEstado.nombre} {porCambiarEstado.apellido}?</h3>
                        <p className="o7-texto-suave">
                            {empleadoActivo(porCambiarEstado)
                                ? "El empleado se excluirá de las planillas nuevas. Sus datos y planillas anteriores se conservan."
                                : "El empleado volverá a incluirse en las planillas nuevas. Su historial se conserva."}
                        </p>
                        <div className="o7-fila-acciones">
                            <button type="button" className="o7-btn o7-btn--secundario" onClick={() => setPorCambiarEstado(null)} disabled={actualizandoEstado}>Cancelar</button>
                            <button type="button" className="o7-btn o7-btn--primario" onClick={confirmarCambioEstado} disabled={actualizandoEstado}>
                                {actualizandoEstado ? "Guardando..." : (empleadoActivo(porCambiarEstado) ? "Desactivar" : "Activar")}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {porEliminar && (
                <div className="o7-modal" role="dialog" aria-modal="true">
                    <div className="o7-modal__caja">
                        <h3>¿Eliminar a {porEliminar.nombre} {porEliminar.apellido}?</h3>
                        <p className="o7-texto-suave">
                            Desaparecerá de la lista de empleados y se borrará su usuario, así que ya no podrá iniciar sesión.
                            Sus ventas, facturas, cajas y planillas se conservan a su nombre. Esta acción no se puede deshacer.
                        </p>
                        <div className="o7-fila-acciones">
                            <button type="button" className="o7-btn o7-btn--secundario" onClick={() => setPorEliminar(null)} disabled={eliminando}>Cancelar</button>
                            <button type="button" className="o7-btn o7-btn--peligro" onClick={confirmarEliminar} disabled={eliminando}>
                                {eliminando ? "Eliminando..." : "Eliminar"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
import { ErrorApi, solicitud } from "./http.js";

const consulta = (filtros = {}) => {
  const p = new URLSearchParams();
  Object.entries(filtros).forEach(([k, v]) => v !== "" && v != null && p.append(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

// ---------- EMPLEADOS ----------

export async function obtenerEmpleados(filtros = {}) {
  const { estado, ...filtrosApi } = filtros;
  const d = await solicitud(`/empleados${consulta(filtrosApi)}`);
  let lista = d.empleados ?? [];
  if (filtros.id_sucursal) lista = lista.filter((e) => String(e.id_sucursal) === String(filtros.id_sucursal));
  if (filtros.cargo) lista = lista.filter((e) => e.cargo === filtros.cargo);
  if (estado === "activos") lista = lista.filter((e) => e.activo !== false && Number(e.activo) !== 0);
  if (estado === "inactivos") lista = lista.filter((e) => e.activo === false || Number(e.activo) === 0);
  return lista;
}

export async function obtenerEmpleado(id) {
  const d = await solicitud(`/empleados/${id}`);
  return d.empleado;
}

export const crearEmpleado = (e) => solicitud("/empleados", { metodo: "POST", cuerpo: e });
export const actualizarEmpleado = (id, e) => solicitud(`/empleados/${id}`, { metodo: "PUT", cuerpo: e });
export const eliminarEmpleado = (id) => solicitud(`/empleados/${id}`, { metodo: "DELETE" });
export const cambiarEstadoEmpleado = (id, activo) =>
  solicitud(`/empleados/${id}/estado`, { metodo: "PATCH", cuerpo: { activo } });

// ---------- NÓMINA ----------

function adaptarBoleta(b) {
  const deducciones = b.deducciones ?? {};
  return {
    ...b,
    nombre: b.nombre ?? "",
    apellido: b.apellido ?? "",
    cargo: b.cargo ?? "",
    dui: b.dui ?? "",
    // El servicio actual usa objetos anidados; el seed inicial guarda campos planos.
    salario_quincenal: b.salario_bruto ?? b.salario_quincenal ?? null,
    isss: deducciones.isss ?? b.isss ?? null,
    afp: deducciones.afp ?? b.afp ?? null,
    renta: deducciones.isr ?? b.isr ?? b.renta ?? null,
    total_descuentos: deducciones.total ?? b.total_deducciones ?? b.total_descuentos ?? null,
    liquido: b.salario_neto ?? b.liquido ?? null,
  };
}

function adaptarPlanilla(p) {
  const boletas = p.boletas ?? (p.boletas_json ? JSON.parse(p.boletas_json) : []);
  return { ...p, boletas: boletas.map(adaptarBoleta) };
}

export async function obtenerPlanillas(filtros = {}) {
  const d = await solicitud(`/nomina${consulta(filtros)}`);
  return (d.planillas ?? []).map(adaptarPlanilla);
}

export const generarPlanilla = (datos) => solicitud("/nomina/generar", { metodo: "POST", cuerpo: datos });


export async function obtenerPlanilla(id) {
  const planillas = await obtenerPlanillas();
  const planilla = planillas.find((p) => String(p.id_planilla) === String(id));
  if (!planilla) throw new ErrorApi("La planilla solicitada no existe.", 404);
  const { boletas = [], ...cabecera } = planilla;
  return { planilla: cabecera, boletas };
}

export async function obtenerBoleta(idPlanilla, idEmpleado) {
  const d = await solicitud(`/nomina/${idPlanilla}/empleado/${idEmpleado}/boleta`);
  return {
    planilla: {
      id_planilla: d.id_planilla,
      id_sucursal: d.id_sucursal,
      periodo_inicio: d.periodo_inicio,
      periodo_fin: d.periodo_fin,
      fecha_pago: d.fecha_pago,
    },
    boleta: adaptarBoleta(d.boleta ?? {}),
  };
}

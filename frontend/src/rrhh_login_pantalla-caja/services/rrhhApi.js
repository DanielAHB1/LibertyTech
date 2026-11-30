import { ErrorApi, solicitud } from "./http.js";

const consulta = (filtros = {}) => {
  const p = new URLSearchParams();
  Object.entries(filtros).forEach(([k, v]) => v !== "" && v != null && p.append(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

// ---------- EMPLEADOS ----------

export async function obtenerEmpleados(filtros = {}) {
  const d = await solicitud(`/empleados${consulta(filtros)}`);
  let lista = d.empleados ?? [];
  if (filtros.id_sucursal) lista = lista.filter((e) => String(e.id_sucursal) === String(filtros.id_sucursal));
  if (filtros.cargo) lista = lista.filter((e) => e.cargo === filtros.cargo);
  return lista;
}

export async function obtenerEmpleado(id) {
  const d = await solicitud(`/empleados/${id}`);
  return d.empleado;
}

export const crearEmpleado = (e) => solicitud("/empleados", { metodo: "POST", cuerpo: e });
export const actualizarEmpleado = (id, e) => solicitud(`/empleados/${id}`, { metodo: "PUT", cuerpo: e });
export const eliminarEmpleado = (id) => solicitud(`/empleados/${id}`, { metodo: "DELETE" });

// ---------- NÓMINA ----------

function adaptarBoleta(b) {
  const deducciones = b.deducciones ?? {};
  return {
    ...b,
    nombre: b.nombre ?? "",
    apellido: b.apellido ?? "",
    cargo: b.cargo ?? "",
    dui: b.dui ?? "",
    salario_quincenal: b.salario_bruto ?? 0,
    isss: deducciones.isss ?? 0,
    afp: deducciones.afp ?? 0,
    renta: deducciones.isr ?? 0,
    total_descuentos: deducciones.total ?? 0,
    liquido: b.salario_neto ?? 0,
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

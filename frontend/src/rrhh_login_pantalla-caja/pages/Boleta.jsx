import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { obtenerBoleta } from "../services/rrhhApi.js";
import { aDinero, aFecha } from "../utils/formato.js";
import { Cargando, ErrorCarga, Vacio } from "../components/Estados.jsx";

export default function Boleta() {
  const { id, idEmpleado } = useParams();
  const [estado, setEstado] = useState({ clave: "", datos: null, error: "" });
  const clave = `${id}:${idEmpleado}`;

  useEffect(() => {
    let vigente = true;
    obtenerBoleta(id, idEmpleado)
      .then((resultado) => {
        if (vigente) setEstado({ clave, datos: resultado, error: "" });
      })
      .catch((e) => {
        if (vigente) setEstado({ clave, datos: null, error: e.message });
      });
    return () => {
      vigente = false;
    };
  }, [id, idEmpleado, clave]);

  const datos = estado.clave === clave ? estado.datos : null;
  const error = estado.clave === clave ? estado.error : "";
  if (error) return <div className="o7-pagina"><ErrorCarga texto={error} /></div>;
  if (!datos) return <div className="o7-pagina"><Cargando texto="Cargando boleta..." /></div>;

  const { planilla = {}, boleta: b } = datos;
  if (!b) return <div className="o7-pagina"><Vacio titulo="Boleta no encontrada" texto="El empleado no pertenece a esta planilla." /></div>;

  const totalDescuentos = b.total_descuentos ?? null;

  return (
    <div className="o7-pagina">
      <div className="o7-no-imprimir o7-fila-acciones o7-fila-acciones--inicio">
        <Link to={`/rrhh/planillas/${id}`} className="o7-volver">← Planilla #{id}</Link>
        <button type="button" className="o7-btn o7-btn--secundario" onClick={() => window.print()}>Imprimir boleta</button>
      </div>
      <article className="o7-boleta">
        <header className="o7-boleta__cabecera">
          <div>
            <span className="o7-eyebrow o7-eyebrow--claro">Boleta de pago</span>
            <h1>Orígenes SV</h1>
            <p>{planilla.sucursal || `Sucursal ${planilla.id_sucursal ?? ""}`}</p>
          </div>
          <dl>
            <div><dt>Planilla</dt><dd>#{planilla.id_planilla ?? id}</dd></div>
            <div><dt>Período</dt><dd>{aFecha(planilla.periodo_inicio)} – {aFecha(planilla.periodo_fin)}</dd></div>
            <div><dt>Fecha de pago</dt><dd>{aFecha(planilla.fecha_pago)}</dd></div>
          </dl>
        </header>
        <section className="o7-boleta__empleado">
          <div><span>Empleado</span><strong>{b.nombre} {b.apellido}</strong></div>
          <div><span>DUI</span><strong>{b.dui || "—"}</strong></div>
          <div><span>Puesto</span><strong>{b.cargo}</strong></div>
        </section>
        <section className="o7-boleta__cuerpo">
          <div>
            <h3>Ingresos</h3>
            <p><span>Salario quincenal</span><strong>{aDinero(b.salario_quincenal)}</strong></p>
          </div>
          <div>
            <h3>Descuentos</h3>
            <p><span>ISSS (3 %)</span><strong>{aDinero(b.isss)}</strong></p>
            <p><span>AFP (7.25 %)</span><strong>{aDinero(b.afp)}</strong></p>
            <p><span>Impuesto sobre la renta</span><strong>{aDinero(b.renta)}</strong></p>
            {totalDescuentos !== null && <p className="o7-boleta__subtotal"><span>Total descuentos</span><strong>{aDinero(totalDescuentos)}</strong></p>}
          </div>
        </section>
        <footer className="o7-boleta__total">
          <span>Líquido a recibir</span>
          <strong>{aDinero(b.liquido)}</strong>
        </footer>
        <div className="o7-boleta__firmas">
          <div>Firma del empleado</div>
          <div>Recursos humanos</div>
        </div>
      </article>
    </div>
  );
}

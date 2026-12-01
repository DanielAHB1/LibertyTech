import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useSesion } from "../context/SesionContext.jsx";
import { puedeEntrar } from "../utils/permisos.js";

const MENU = [
  {
    grupo: "Ventas", items: [
      { a: "/pos", texto: "Punto de venta" },
      { a: "/ventas/historial", texto: "Historial de ventas" },
    ]
  },
  {
    grupo: "Inventario y compras", items: [
      { a: "/inventario", texto: "Inventario" },
      { a: "/compras", texto: "Compras y proveedores" },
    ]
  },
  {
    grupo: "Caja", items: [
      { a: "/caja/apertura", texto: "Apertura de caja" },
      { a: "/caja/cierre", texto: "Cierre y cuadre" },
    ]
  },
  {
    grupo: "Recursos humanos", items: [
      { a: "/rrhh/empleados", texto: "Empleados" },
      { a: "/rrhh/planillas", texto: "Planillas y boletas" },
    ]
  },
];

export default function Layout() {
  const { usuario, salir } = useSesion();
  const navegar = useNavigate();
  const [abierto, setAbierto] = useState(false);
  // Solo muestra las opciones que corresponden al rol del usuario
  const menu = MENU
    .map((g) => ({ ...g, items: g.items.filter((i) => puedeEntrar(usuario, i.a)) }))
    .filter((g) => g.items.length > 0);
  const iniciales = (usuario?.nombre || "?").split(" ").map((p) => p[0]).slice(0, 2).join("");

  return (
    <div className="o7-app">
      <aside className={`o7-sidebar ${abierto ? "o7-sidebar--abierto" : ""}`}>
        <div className="o7-marca">
          <span className="o7-marca__sello">O</span>
          <div>
            <strong>Orígenes</strong>
            <small>ERP · POS</small>
          </div>
        </div>
        <nav>
          {menu.map((g) => (
            <div key={g.grupo} className="o7-nav__grupo">
              <span>{g.grupo}</span>
              {g.items.map((i) => (
                <NavLink key={i.a} to={i.a} onClick={() => setAbierto(false)}
                  className={({ isActive }) => `o7-nav__link ${isActive ? "o7-nav__link--activo" : ""}`}>
                  {i.texto}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="o7-usuario">
          <span className="o7-avatar">{iniciales}</span>
          <div>
            <strong>{usuario?.nombre}</strong>
            <small>{usuario?.rol} · {usuario?.sucursal || `Sucursal ${usuario?.id_sucursal ?? ""}`}</small>
          </div>
          <button type="button" className="o7-salir" onClick={() => { salir(); navegar("/login"); }}>Salir</button>
        </div>
      </aside>
      {abierto && <div className="o7-velo" onClick={() => setAbierto(false)} />}
      <main className="o7-contenido">
        <button type="button" className="o7-menu-movil" onClick={() => setAbierto(true)} aria-label="Abrir menú">☰ Menú</button>
        <Outlet />
      </main>
    </div>
  );
}
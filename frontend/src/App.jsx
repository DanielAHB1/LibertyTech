
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import InventarioPage from "./pages/InventarioPage";
import POSPage from "./pages/POSPage";
import ComprasProveedores from "./pages/ComprasProveedores";
import HistorialVentas from "./pages/HistorialVentas";
import { SesionProvider } from "./rrhh_login_pantalla-caja/context/SesionProvider.jsx";
import RutaProtegida from "./rrhh_login_pantalla-caja/components/RutaProtegida.jsx";
import Layout from "./rrhh_login_pantalla-caja/components/Layout.jsx";
import { NotificacionesProvider } from "./rrhh_login_pantalla-caja/components/Notificaciones.jsx";
import Login from "./rrhh_login_pantalla-caja/pages/Login.jsx";
import AperturaCaja from "./rrhh_login_pantalla-caja/pages/AperturaCaja.jsx";
import CierreCaja from "./rrhh_login_pantalla-caja/pages/CierreCaja.jsx";
import Empleados from "./rrhh_login_pantalla-caja/pages/Empleados.jsx";
import EmpleadoForm from "./rrhh_login_pantalla-caja/pages/EmpleadoForm.jsx";
import Planillas from "./rrhh_login_pantalla-caja/pages/Planillas.jsx";
import PlanillaDetalle from "./rrhh_login_pantalla-caja/pages/PlanillaDetalle.jsx";
import Boleta from "./rrhh_login_pantalla-caja/pages/Boleta.jsx";
import "./rrhh_login_pantalla-caja/styles/rrhh_login_pantalla-caja.css";

function App() {
  return (
    <BrowserRouter>
      <SesionProvider>
        <NotificacionesProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />

            {/* Todas las secciones protegidas comparten el menú y la sesión. */}
            <Route
              element={
                <RutaProtegida>
                  <Layout />
                </RutaProtegida>
              }
            >
              <Route path="/pos" element={<POSPage />} />
              <Route path="/ventas/historial" element={<HistorialVentas />} />
              <Route path="/inventario" element={<InventarioPage />} />
              <Route path="/compras" element={<ComprasProveedores />} />
              <Route path="/caja/apertura" element={<AperturaCaja />} />
              <Route path="/caja/cierre" element={<CierreCaja />} />
              <Route path="/rrhh/empleados" element={<Empleados />} />
              <Route path="/rrhh/empleados/nuevo" element={<EmpleadoForm />} />
              <Route path="/rrhh/empleados/:id/editar" element={<EmpleadoForm />} />
              <Route path="/rrhh/planillas" element={<Planillas />} />
              <Route path="/rrhh/planillas/:id" element={<PlanillaDetalle />} />
              <Route
                path="/rrhh/planillas/:id/boleta/:idEmpleado"
                element={<Boleta />}
              />
            </Route>

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </NotificacionesProvider>
      </SesionProvider>
    </BrowserRouter>
  );
}

export default App;


import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import InventarioPage from "./pages/InventarioPage";
import POSPage from "./pages/POSPage";
import RRHH from "./rrhh_login_pantalla-caja/RRHH";
import { SesionProvider } from "./rrhh_login_pantalla-caja/context/SesionProvider.jsx";
import RutaProtegida from "./rrhh_login_pantalla-caja/components/RutaProtegida.jsx";

function App() {
  return (
    <BrowserRouter>
      {/* Comparte la misma sesión entre los módulos. */}
      <SesionProvider>
        <Routes>
          <Route
            path="/"
            element={<Navigate to="/inventario" replace />}
          />

          <Route path="/inventario" element={<InventarioPage />} />

          {/* El cajero debe iniciar sesión para acceder al POS. */}
          <Route
            path="/pos"
            element={
              <RutaProtegida>
                <POSPage />
              </RutaProtegida>
            }
          />

          {/* Conserva las rutas de Login, Caja y RRHH. */}
          <Route path="/*" element={<RRHH />} />
        </Routes>
      </SesionProvider>
    </BrowserRouter>
  );
}

export default App;

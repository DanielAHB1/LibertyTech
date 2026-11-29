
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import InventarioPage from "./pages/InventarioPage";
import POSPage from "./pages/POSPage";
import RRHH from "./rrhh_login_pantalla-caja/RRHH";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Redirige la página principal al inventario. */}
        <Route path="/" element={<Navigate to="/inventario" replace />} />

        {/* Mantiene las pantallas de inventario y punto de venta. */}
        <Route path="/inventario" element={<InventarioPage />} />
        <Route path="/pos" element={<POSPage />} />

        {/* Conserva las rutas internas del módulo de RRHH y login. */}
        <Route path="/*" element={<RRHH />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

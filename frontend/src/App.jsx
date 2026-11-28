import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import InventarioPage from './pages/InventarioPage';
import RRHH from './rrhh_login_pantalla-caja/RRHH';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/inventario" replace />} />
        <Route path="/inventario" element={<InventarioPage />} />
        <Route path="/*" element={<RRHH />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
import { Navigate, useLocation } from "react-router-dom";
import { useSesion } from "../context/SesionContext.jsx";
import { normalizarRol, puedeEntrar, rutaInicio } from "../utils/permisos.js";

// Si no se envía, se usan los permisos de utils/permisos.js según la ruta.
export default function RutaProtegida({ children, roles }) {
  const { usuario } = useSesion();
  const ubicacion = useLocation();

  if (!usuario) return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;

  const permitido = roles
    ? roles.includes(normalizarRol(usuario.rol))
    : puedeEntrar(usuario, ubicacion.pathname);

  // Si intenta entrar a una pantalla que no le corresponde, vuelve a la suya
  if (!permitido) return <Navigate to={rutaInicio(usuario)} replace />;

  return children;
}

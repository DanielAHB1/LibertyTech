import { useContext } from "react";
import { NotificacionesContext } from "../context/NotificacionesContext.js";

export function useNotificaciones() {
  const c = useContext(NotificacionesContext);
  if (!c) throw new Error("Notificaciones debe usarse dentro de <NotificacionesProvider>");
  return c;
}

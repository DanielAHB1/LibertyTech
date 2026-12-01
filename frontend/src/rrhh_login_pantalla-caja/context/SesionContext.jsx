import { useContext } from "react";
import { SesionContext } from "./Sesion.js";

// Se conserva esta ruta de importación para los consumidores de useSesion, incluido POS.
export const useSesion = () => useContext(SesionContext);

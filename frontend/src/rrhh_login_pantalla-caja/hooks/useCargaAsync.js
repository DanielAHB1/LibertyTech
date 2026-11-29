import { useCallback, useEffect, useRef, useState } from "react";

export function useCargaAsync(consulta, inicial) {
    const [estado, setEstado] = useState({ consulta: null, datos: inicial, error: "", cargando: true });
    const solicitudActual = useRef(0);

    const consultar = useCallback(async () => {
        const solicitud = ++solicitudActual.current;
        try {
            const datos = await consulta();
            if (solicitud !== solicitudActual.current) return;
            setEstado({ consulta, datos, error: "", cargando: false });
        } catch (e) {
            if (solicitud !== solicitudActual.current) return;
            setEstado((anterior) => ({ ...anterior, consulta, error: e.message, cargando: false }));
        }
    }, [consulta]);

    useEffect(() => {
        void consultar();
        return () => { solicitudActual.current += 1; };
    }, [consultar]);

    const cargar = useCallback(async () => {
        setEstado((anterior) => ({ ...anterior, cargando: true, error: "" }));
        await consultar();
    }, [consultar]);

    const setDatos = useCallback((datos) => {
        solicitudActual.current += 1;
        setEstado({ consulta, datos, error: "", cargando: false });
    }, [consulta]);

    const pendiente = estado.consulta !== consulta || estado.cargando;
    return { datos: estado.datos, error: pendiente ? "" : estado.error, cargando: pendiente, cargar, setDatos };
}

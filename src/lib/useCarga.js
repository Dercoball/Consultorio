import { useCallback, useEffect, useRef, useState } from 'react';
import { EVENTO_ENVIADOS } from './sinSenal';

const ESPERA_MS = 20000; // con señal muy mala una lectura puede colgarse

/**
 * Carga datos y dice en qué va: 'cargando', 'listo' o 'error'. Así una pantalla nunca
 * confunde "no se pudo leer" (o "todavía no llega") con "no hay registros".
 * `leer` debe venir de useCallback; al cambiar (otra semana, otro día) se vuelve a cargar.
 */
export const useCarga = (leer) => {
  const [carga, setCarga] = useState({ leer: null, datos: null, error: false });
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    try {
      const datos = await Promise.race([
        leer(),
        new Promise((_, no) => { setTimeout(() => no(new Error('La lectura tardó demasiado')), ESPERA_MS); }),
      ]);
      // Si ya se pidió otra semana, esta respuesta llegó tarde y no se usa
      if (mio === turno.current) setCarga({ leer, datos, error: false });
    } catch (e) {
      console.error(e);
      // Se conserva lo último leído de esta misma semana o día, marcado como error
      if (mio === turno.current) setCarga(c => ({ leer, datos: c.leer === leer ? c.datos : null, error: true }));
    }
  }, [leer]);

  useEffect(() => {
    recargar();
    return () => { turno.current++; }; // eslint-disable-line react-hooks/exhaustive-deps -- es un contador, no un nodo
  }, [recargar]);

  // Al volver la señal, o al enviarse lo guardado en el teléfono, se actualiza solo
  useEffect(() => {
    window.addEventListener('online', recargar);
    window.addEventListener(EVENTO_ENVIADOS, recargar);
    return () => {
      window.removeEventListener('online', recargar);
      window.removeEventListener(EVENTO_ENVIADOS, recargar);
    };
  }, [recargar]);

  const vigente = carga.leer === leer;
  return {
    datos: vigente ? carga.datos : null,
    estado: !vigente ? 'cargando' : carga.error ? 'error' : 'listo',
    recargar,
  };
};

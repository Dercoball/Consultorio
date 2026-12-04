import React, { useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { porEnviar, alCambiarCola, enviarPorEnviar, cambiarFolio, descartar, EVENTO_ENVIADOS } from '../lib/sinSenal';

/**
 * Registros guardados en el teléfono por falta de señal. Se envían solos al volver la
 * señal (al abrir la app, al regresar a ella y cada 20 s); el aviso solo aparece si hay alguno.
 */
export default function PorEnviar({ onNotify }) {
  const [cola, setCola] = useState(porEnviar);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => alCambiarCola(() => setCola(porEnviar())), []);

  useEffect(() => {
    const intentar = () => { enviarPorEnviar(); };
    const alVolver = () => { if (document.visibilityState === 'visible') intentar(); };
    const alEnviar = (e) => onNotify?.(`Llegó la señal: ${e.detail} ${e.detail === 1 ? 'registro enviado' : 'registros enviados'}.`);
    intentar();
    window.addEventListener('online', intentar);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener(EVENTO_ENVIADOS, alEnviar);
    const reloj = setInterval(() => { if (porEnviar().length) intentar(); }, 20000);
    return () => {
      window.removeEventListener('online', intentar);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener(EVENTO_ENVIADOS, alEnviar);
      clearInterval(reloj);
    };
  }, [onNotify]);

  if (!cola.length) return null;

  const enviarYa = async () => {
    setEnviando(true);
    const n = await enviarPorEnviar();
    setEnviando(false);
    if (!n && porEnviar().some(x => !x.error)) onNotify?.('Todavía no hay señal. Se enviarán solos en cuanto haya.', 'error');
  };

  const corregirFolio = (item) => {
    const nuevo = window.prompt(`El folio ${item.datos.folio} ya existe. Escribe el folio correcto de ${item.datos.paciente}:`, item.datos.folio);
    if (nuevo && nuevo.trim()) cambiarFolio(item.id, nuevo.trim().toUpperCase());
  };

  const conError = cola.filter(x => x.error);
  return (
    <section className="panel por-enviar" aria-live="polite">
      <div className="por-enviar-bar">
        <CloudOff size={18} aria-hidden="true" />
        <span>
          <strong>{cola.length} {cola.length === 1 ? 'registro guardado' : 'registros guardados'} en el teléfono.</strong>{' '}
          Se envían solos cuando haya señal; no cierres sesión.
        </span>
        <button type="button" className="btn btn-sm" onClick={enviarYa} disabled={enviando}>
          <RefreshCw size={14} aria-hidden="true" /> {enviando ? 'Enviando…' : 'Enviar ya'}
        </button>
      </div>
      {conError.length > 0 && (
        <ul className="por-enviar-errores">
          {conError.map(x => (
            <li key={x.id}>
              <span><strong className="num">{x.datos.folio}</strong> · {x.datos.paciente}: {x.error}</span>
              <span className="por-enviar-acciones">
                <button type="button" className="btn btn-sm" onClick={() => corregirFolio(x)}>Cambiar folio</button>
                <button type="button" className="btn btn-sm" onClick={() => {
                  if (window.confirm(`¿Descartar a ${x.datos.paciente}? No se va a guardar.`)) descartar(x.id);
                }}>Descartar</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

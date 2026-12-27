import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

const archivoDe = (html) => html.match(/src="[^"]*(assets\/index-[^"]+\.js)"/)?.[1];
const CADA = 30 * 60 * 1000;

/**
 * Avisa cuando se publicó una versión nueva. En el teléfono la página se queda abierta días y
 * seguiría con los errores ya corregidos. No recarga sola: podría haber una captura a medias.
 */
export default function AvisoVersion() {
  const [hayNueva, setHayNueva] = useState(false);

  useEffect(() => {
    if (!import.meta.env.PROD) return undefined;
    const actual = archivoDe(document.documentElement.outerHTML);
    const revisar = async () => {
      if (document.visibilityState !== 'visible' || navigator.onLine === false) return;
      try {
        const res = await fetch('./', { cache: 'no-store' });
        const publicada = res.ok && archivoDe(await res.text());
        if (actual && publicada && publicada !== actual) setHayNueva(true);
      } catch { /* sin señal: se revisa después */ }
    };
    revisar();
    document.addEventListener('visibilitychange', revisar);
    const reloj = setInterval(revisar, CADA);
    return () => {
      document.removeEventListener('visibilitychange', revisar);
      clearInterval(reloj);
    };
  }, []);

  if (!hayNueva) return null;
  return (
    <section className="panel por-enviar" role="status">
      <div className="por-enviar-bar">
        <RefreshCw size={18} aria-hidden="true" />
        <span><strong>Hay una versión nueva de la app.</strong> Guarda lo que estés capturando y actualiza.</span>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => window.location.reload()}>Actualizar</button>
      </div>
    </section>
  );
}

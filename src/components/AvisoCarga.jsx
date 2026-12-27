import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

/** "Cargando…" o "no se pudo leer", para no mostrar una lista vacía o un total en $0 que no es cierto. */
export default function AvisoCarga({ estado, que, onReintentar }) {
  if (estado === 'listo') return null;
  if (estado === 'cargando') {
    return <section className="panel"><div className="empty" role="status">Cargando {que}…</div></section>;
  }
  return (
    <div className="alert alert-danger payroll-alert" role="alert">
      <AlertTriangle size={16} />
      <div>
        <strong>No se pudo leer {que}</strong>
        No significa que esté vacío: falló la conexión. Lo capturado no se perdió.{' '}
        <button type="button" className="btn btn-sm" onClick={onReintentar}><RefreshCw size={14} aria-hidden="true" /> Reintentar</button>
      </div>
    </div>
  );
}

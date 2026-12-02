import React from 'react';
import { Check, AlertCircle, Pencil, X, Users } from 'lucide-react';

/**
 * Lista de pacientes dictados de una vez, para revisarlos y guardarlos juntos.
 * Los que tienen aviso (les falta algo) no se guardan: se corrigen en el formulario.
 * Va dentro del formulario de captura: todos los botones son type="button".
 */
export default function LoteDictado({ filas, tipo, tipos, onTipo, medicos, medico, onMedico, guardando, onGuardar, onCorregir, onQuitar, onDescartar }) {
  const listos = filas.filter(f => !f.faltan.length && !f.errorGuardar).length;
  const conAviso = filas.length - listos;

  return (
    // Enter aquí no debe guardar el formulario de abajo
    <section className="lote" aria-labelledby="lote-titulo" onKeyDown={(e) => { if (e.key === 'Enter') e.stopPropagation(); }}>
      <div className="lote-bar">
        <h3 className="lote-titulo" id="lote-titulo">
          <Users size={16} aria-hidden="true" />
          {filas.length} {filas.length === 1 ? 'paciente dictado' : 'pacientes dictados'}
        </h3>
        {medicos && (
          <label className="lote-tipo">
            <span className="muted">Médico si no se dijo:</span>
            <select className="form-select sm" value={medico} onChange={(e) => onMedico(e.target.value)}>
              <option value="">Elige al médico…</option>
              {medicos.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
        )}
        <label className="lote-tipo">
          <span className="muted">Tipo de pago si no se dijo:</span>
          <select className="form-select sm" value={tipo} onChange={(e) => onTipo(e.target.value)}>
            {tipos.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </label>
      </div>

      <ol className="lote-lista">
        {filas.map(f => {
          const aviso = f.errorGuardar || (f.faltan.length ? `Falta: ${f.faltan.join(', ')}` : '');
          return (
            <li key={f.id} className={`lote-fila ${aviso ? 'has-aviso' : ''}`}>
              <span className="lote-estado" aria-hidden="true">
                {aviso ? <AlertCircle size={16} /> : <Check size={16} />}
              </span>
              <div className="lote-datos">
                <div><strong className="num">{f.folio}</strong> · <strong>{f.paciente}</strong></div>
                <div className="muted">{f.detalle}</div>
                {aviso && <div className="lote-aviso">{aviso}</div>}
                <details className="lote-dicho">
                  <summary>Lo que se dictó</summary>
                  <span>“{f.texto}”</span>
                </details>
              </div>
              <span className="lote-total num">{f.total}</span>
              <span className="lote-acciones">
                <button type="button" className="btn btn-sm" onClick={() => onCorregir(f.id)} title="Pasarlo al formulario para corregirlo">
                  <Pencil size={13} aria-hidden="true" /> Corregir
                </button>
                <button type="button" className="btn-icon" onClick={() => onQuitar(f.id)} aria-label={`Quitar a ${f.paciente} de la lista`} title="Quitar de la lista">
                  <X size={15} />
                </button>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="lote-pie">
        <span className="muted">
          {conAviso
            ? `${listos} listos; ${conAviso} con aviso no se guardan hasta corregirlos.`
            : 'Todos listos. Revisa los datos antes de guardar.'}
        </span>
        <button type="button" className="btn" onClick={onDescartar} disabled={guardando}>Descartar lista</button>
        <button type="button" className="btn btn-primary" onClick={onGuardar} disabled={guardando || !listos}>
          {guardando ? 'Guardando…' : !listos ? 'Nada listo para guardar' : listos === filas.length ? `Guardar todos (${listos})` : `Guardar los ${listos} listos`}
        </button>
      </div>
    </section>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { dictadoDisponible, crearReconocedor } from '../lib/dictado';

const ERRORES = {
  'not-allowed': 'Permite el uso del micrófono en el navegador para dictar.',
  'service-not-allowed': 'Permite el uso del micrófono en el navegador para dictar.',
  'no-speech': 'No se escuchó nada. Intenta de nuevo, más cerca del micrófono.',
  'audio-capture': 'No se encontró un micrófono.',
  network: 'El dictado necesita internet.',
};

/**
 * Botón de dictado: escucha mientras está activo y, al terminar, entrega el texto a
 * `onTexto(texto)`, que devuelve los nombres de los campos que se llenaron.
 */
export default function DictadoButton({ onTexto }) {
  const [escuchando, setEscuchando] = useState(false);
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState('');
  const recRef = useRef(null);
  const finalRef = useRef('');

  useEffect(() => () => recRef.current?.abort(), []);

  if (!dictadoDisponible()) return null;

  const terminar = () => recRef.current?.stop();

  const empezar = () => {
    finalRef.current = '';
    setTexto('');
    setAviso('');
    const rec = crearReconocedor();
    rec.onresult = (e) => {
      let provisional = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalRef.current += ` ${r[0].transcript}`;
        else provisional += ` ${r[0].transcript}`;
      }
      setTexto((finalRef.current + provisional).trim());
    };
    rec.onerror = (e) => { if (e.error !== 'aborted') setAviso(ERRORES[e.error] || 'No se pudo usar el dictado.'); };
    rec.onend = () => {
      setEscuchando(false);
      recRef.current = null;
      const dicho = finalRef.current.trim();
      if (!dicho) return;
      const llenos = onTexto(dicho) || [];
      setAviso(llenos.length
        ? `Se llenó: ${llenos.join(', ')}. Revisa antes de guardar.`
        : 'No reconocí ningún dato. Usa palabras como "paciente", "diagnóstico", "34 años".');
    };
    recRef.current = rec;
    try {
      rec.start();
      setEscuchando(true);
    } catch {
      setAviso('No se pudo iniciar el dictado.');
    }
  };

  return (
    <div className={`dictado ${escuchando ? 'is-on' : ''}`}>
      <button type="button" className={`btn ${escuchando ? 'btn-primary' : ''} dictado-btn`}
        onClick={escuchando ? terminar : empezar} aria-pressed={escuchando}>
        {escuchando ? <Square size={14} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
        {escuchando ? 'Terminar dictado' : 'Dictar'}
      </button>
      <div className="dictado-texto" aria-live="polite">
        {texto
          ? <span className={escuchando ? '' : 'muted'}>“{texto}”</span>
          : escuchando
            ? <span className="muted">Escuchando… di los datos y toca Terminar.</span>
            : <span className="form-hint">Ejemplo: “paciente Juan Pérez, masculino, 34 años, diagnóstico faringitis, primera vez, sutura 5 puntos”.</span>}
        {aviso && !escuchando && <span className="dictado-aviso">{aviso}</span>}
      </div>
    </div>
  );
}

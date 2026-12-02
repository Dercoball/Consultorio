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
  const [aviso, setAviso] = useState(''); // lo que se entendió o el error
  const [avisoError, setAvisoError] = useState(false);
  const btnRef = useRef(null);
  const recRef = useRef(null);
  const finalRef = useRef('');
  // La versión más reciente de onTexto (con los diagnósticos y médicos ya cargados)
  const onTextoRef = useRef(onTexto);
  useEffect(() => { onTextoRef.current = onTexto; });

  // Al cerrar el formulario a media grabación: se corta sin llenar nada
  useEffect(() => () => {
    const rec = recRef.current;
    if (!rec) return;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    rec.abort();
  }, []);

  // Alt+G (grabar) empieza o termina el dictado (solo en el formulario donde se está trabajando)
  useEffect(() => {
    const onKey = (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || (e.key.toLowerCase() !== 'g' && e.code !== 'KeyG')) return; // en Mac Alt+G escribe ©
      const btn = btnRef.current;
      if (!btn) return;
      const foco = document.activeElement;
      const enEsteForm = btn.closest('form')?.contains(foco);
      const sinForm = (!foco || foco === document.body) && document.querySelectorAll('.dictado-btn').length === 1;
      if (!enEsteForm && !sinForm) return;
      e.preventDefault();
      btn.click();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!dictadoDisponible()) return null;

  const avisar = (msg, esError = false) => { setAviso(msg); setAvisoError(esError); };

  const terminar = () => recRef.current?.stop();

  const empezar = () => {
    finalRef.current = '';
    setTexto('');
    avisar('');
    const rec = crearReconocedor();
    rec.onresult = (e) => {
      // Se rearma todo el texto en cada evento. Chrome en Android repite lo ya dicho
      // en cada resultado ("paciente Juan", "paciente Juan Pérez"): se queda el más completo.
      const finales = [];
      let provisional = '';
      for (let i = 0; i < e.results.length; i++) {
        const t = e.results[i][0].transcript.trim();
        if (!t) continue;
        if (!e.results[i].isFinal) { provisional += ` ${t}`; continue; }
        const prev = finales[finales.length - 1]?.toLowerCase();
        if (prev && t.toLowerCase().startsWith(prev)) finales[finales.length - 1] = t;
        else if (!prev || !prev.startsWith(t.toLowerCase())) finales.push(t);
      }
      finalRef.current = finales.join(' ');
      setTexto(`${finalRef.current}${provisional}`.trim());
    };
    rec.onerror = (e) => { if (e.error !== 'aborted') avisar(ERRORES[e.error] || 'No se pudo usar el dictado.', true); };
    rec.onend = () => {
      setEscuchando(false);
      recRef.current = null;
      const dicho = finalRef.current.trim();
      if (!dicho) return;
      const llenos = onTextoRef.current(dicho) || [];
      if (llenos.length) avisar(`Entendí: ${llenos.join(' · ')}. Revisa antes de guardar.`);
      else avisar('No reconocí ningún dato. Usa palabras como "paciente", "diagnóstico", "34 años".', true);
    };
    recRef.current = rec;
    try {
      rec.start();
      setEscuchando(true);
    } catch {
      avisar('No se pudo iniciar el dictado.', true);
    }
  };

  return (
    <div className={`dictado ${escuchando ? 'is-on' : ''}`}>
      <button ref={btnRef} type="button" className={`btn ${escuchando ? 'btn-primary' : ''} dictado-btn`}
        onClick={escuchando ? terminar : empezar} aria-pressed={escuchando} aria-keyshortcuts="Alt+G" title="Alt+G">
        {escuchando ? <Square size={14} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
        {escuchando ? 'Terminar dictado' : 'Dictar'}
      </button>
      <div className="dictado-texto" aria-live="polite">
        {texto
          ? <span className={escuchando ? '' : 'muted'}>“{texto}”</span>
          : escuchando
            ? <span className="muted">Escuchando… di los datos y toca Terminar.</span>
            : <span className="form-hint">Ejemplo: “paciente Juan Pérez, masculino, 34 años, diagnóstico faringitis, primera vez, sutura 5 puntos”. Si te equivocas, repite el dato. Alt+G para dictar.</span>}
        {aviso && !escuchando && <span className={`dictado-aviso ${avisoError ? 'is-error' : ''}`}>{aviso}</span>}
      </div>
    </div>
  );
}

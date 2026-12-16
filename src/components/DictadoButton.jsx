import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { dictadoDisponible, crearReconocedor } from '../lib/dictado';

const IPHONE = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
// Pantalla táctil: los atajos de teclado (Alt+G) no aplican
const TACTIL = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

const ERRORES = {
  // En iPhone el dictado del navegador depende del Dictado del teclado (Siri)
  'not-allowed': IPHONE
    ? 'El iPhone no dejó usar el micrófono. Ve a Ajustes › Apps › Safari › Micrófono y elige "Permitir"; luego recarga la página.'
    : 'Permite el uso del micrófono en el navegador para dictar.',
  'service-not-allowed': IPHONE
    ? 'Activa el dictado del iPhone: Ajustes › General › Teclado › "Activar Dictado". Luego recarga la página e intenta de nuevo.'
    : 'Permite el uso del micrófono en el navegador para dictar.',
  'no-speech': 'No se escuchó nada. Intenta de nuevo, más cerca del micrófono.',
  'audio-capture': 'No se encontró un micrófono.',
  network: 'Sin señal el botón de dictar no funciona. Mientras, toca un campo y usa el micrófono del teclado.',
};

/**
 * Botón de dictado: escucha mientras está activo y, al terminar, entrega el texto a
 * `onTexto(texto)`, que devuelve los nombres de los campos que se llenaron.
 */
export default function DictadoButton({ onTexto, revisando = false }) {
  const [escuchando, setEscuchando] = useState(false);
  const [texto, setTexto] = useState('');
  const [aviso, setAviso] = useState(''); // lo que se entendió o el error
  const [avisoError, setAvisoError] = useState(false);
  const [pensando, setPensando] = useState(false); // esperando a que se interprete lo dictado
  const btnRef = useRef(null);
  const recRef = useRef(null);
  const baseRef = useRef(''); // lo dictado en las sesiones anteriores del mismo dictado
  const seguirRef = useRef(false); // false cuando se toca Terminar o hay un error
  const errorRef = useRef(false);
  // La versión más reciente de onTexto (con los diagnósticos y médicos ya cargados)
  const onTextoRef = useRef(onTexto);
  useEffect(() => { onTextoRef.current = onTexto; });

  // Al cerrar el formulario a media grabación: se corta sin llenar nada
  useEffect(() => () => {
    seguirRef.current = false;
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

  const terminar = () => { seguirRef.current = false; recRef.current?.stop(); };

  const terminarTodo = () => {
    setEscuchando(false);
    recRef.current = null;
    seguirRef.current = false;
    const dicho = baseRef.current.trim();
    if (!dicho) {
      if (!errorRef.current) avisar(ERRORES['no-speech'], true);
      return;
    }
    setPensando(true);
    avisar('');
    // onTexto puede tardar (la IA): mientras, se muestra "Interpretando…"
    Promise.resolve()
      .then(() => onTextoRef.current(dicho))
      .then((llenos = []) => {
        if (llenos.length) avisar(`Entendí: ${llenos.join(' · ')}. Revisa antes de guardar.`);
        else avisar('No reconocí ningún dato. Usa palabras como "paciente", "diagnóstico", "34 años".', true);
      })
      .catch(() => avisar('No se pudo interpretar el dictado. Intenta de nuevo.', true))
      .finally(() => setPensando(false));
  };

  // Una sesión del reconocedor. El navegador corta solo tras un silencio: si en esa sesión
  // se dijo algo, se abre otra para seguir dictando (varios pacientes); si no, se termina.
  const sesion = () => {
    let finalSesion = '';
    let todoSesion = '';
    const rec = crearReconocedor();
    rec.onresult = (e) => {
      // Se rearma el texto de la sesión en cada evento. Chrome en Android repite lo ya dicho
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
      finalSesion = finales.join(' ');
      todoSesion = `${finalSesion}${provisional}`.trim();
      setTexto(`${baseRef.current} ${todoSesion}`.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'aborted' || e.error === 'no-speech') return;
      seguirRef.current = false;
      errorRef.current = true;
      // El código del error ayuda a saber qué pasó si ella manda captura
      avisar(ERRORES[e.error] || `No se pudo usar el dictado (${e.error || 'error desconocido'}).`, true);
    };
    rec.onend = () => {
      // Safari en iPhone a veces no marca nada como final: se usa también lo provisional
      const dichoSesion = (finalSesion || todoSesion).trim();
      if (dichoSesion) baseRef.current = `${baseRef.current} ${dichoSesion}`.trim();
      if (seguirRef.current && dichoSesion) {
        try { recRef.current = sesion(); return; } catch { /* no se pudo seguir: se termina */ }
      }
      terminarTodo();
    };
    rec.start();
    return rec;
  };

  const empezar = () => {
    baseRef.current = '';
    errorRef.current = false;
    seguirRef.current = true;
    setTexto('');
    avisar('');
    try {
      recRef.current = sesion();
      setEscuchando(true);
    } catch {
      seguirRef.current = false;
      avisar('No se pudo iniciar el dictado.', true);
    }
  };

  return (
    <div className={`dictado ${escuchando ? 'is-on' : ''}`}>
      <button ref={btnRef} type="button" className={`btn ${escuchando ? 'btn-primary' : ''} dictado-btn`}
        onClick={escuchando ? terminar : empezar} disabled={pensando} aria-pressed={escuchando} aria-keyshortcuts="Alt+G" title={TACTIL ? undefined : 'Alt+G'}>
        {escuchando ? <Square size={14} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
        {escuchando ? 'Terminar dictado' : 'Dictar'}
      </button>
      <div className="dictado-texto" aria-live="polite">
        {texto
          ? <span className={escuchando ? '' : 'muted'}>“{texto}”</span>
          : escuchando
            ? <span className="muted">Escuchando… di los datos y toca Terminar. Para varios pacientes, empieza cada uno con “folio”.</span>
            : <span className="form-hint">Ejemplo: “paciente Juan Pérez, masculino, 34 años, diagnóstico faringitis, primera vez, sutura 5 puntos”. Si te equivocas, di “no, perdón” y el dato correcto.{TACTIL ? '' : ' Alt+G para dictar.'}</span>}
        {pensando && <span className="dictado-aviso">Interpretando lo dictado…</span>}
        {aviso && !escuchando && !pensando && <span className={`dictado-aviso ${avisoError ? 'is-error' : ''}`}>{aviso}</span>}
        {revisando && !escuchando && <span className="dictado-ia">Revisando con IA… puedes seguir; si corrige algo te aviso.</span>}
        <details className="dictado-ayuda">
          <summary>¿Qué puedo decir?</summary>
          <ul>
            <li><b>paciente</b> y el nombre completo</li>
            <li><b>masculino / femenino</b> (u hombre / mujer)</li>
            <li>la edad: <b>34 años</b>, <b>3 meses</b></li>
            <li><b>diagnóstico</b> y cuál; varios con <b>más</b>: “otitis más fiebre”</li>
            <li><b>primera vez</b> o <b>subsecuente</b></li>
            <li><b>doctor</b> o <b>doctora</b> y el apellido</li>
            <li>tipo: <b>consulta nocturna</b>, <b>corta estancia</b>, <b>ingreso hospitalario</b>…</li>
            <li><b>sutura 5 puntos</b>, <b>2 días de hospitalización</b></li>
            <li>procedimientos: <b>férula</b>, <b>certificado médico</b>, <b>lavado ocular</b>, <b>sonda Foley</b>…</li>
            <li><b>folio</b> y el número, o <b>sin folio</b></li>
            <li><b>fecha 15 12 26</b>, <b>fecha 15 de diciembre</b> o <b>fecha ayer</b>; se queda para los siguientes</li>
          </ul>
          <p>Si se te pasa decir “folio”, “paciente” o “fecha”, igual se entiende: “407 Pablo Zacarías 15 12 26 55 años masculino…”.</p>
          <p><b>Varios pacientes de una vez:</b> empieza cada uno con “folio” y su número (o “sin folio”, o “siguiente paciente”). Al terminar verás la lista para guardarlos todos juntos.</p>
          <p><b>Si te equivocas, corrígete hablando:</b> “sutura 5 puntos, no no, ponle 3”, “diagnóstico faringitis, perdón, otitis”, “34 años, digo 43”. Sirven “no, perdón”, “corrígelo”, “mejor”, “más bien”, “quise decir”, “cámbialo a”, “ponle”…</p>
          <p><b>Para quitar algo:</b> “quítale la sutura”, “ya no lleva certificado médico”, “sin hospitalización”.</p>
          <p>El orden no importa; si repites un dato se queda el último. Puedes dictar por partes.</p>
        </details>
      </div>
    </div>
  );
}

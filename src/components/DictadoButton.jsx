import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { dictadoDisponible, crearReconocedor, textoDeResultados } from '../lib/dictado';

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
  // En iPhone no es que falte: otra app lo tiene (llamada, nota de voz) o Safari aún no lo suelta
  'audio-capture': IPHONE
    ? 'El micrófono no respondió, así que no se escuchó nada de lo que dijiste. Cierra llamadas o notas de voz de WhatsApp y toca Dictar otra vez; si sigue igual, recarga la página.'
    : 'No se encontró un micrófono.',
  network: 'Sin señal el botón de dictar no funciona. Mientras, toca un campo y usa el micrófono del teclado.',
};

// Cuando el micrófono no responde se vuelve a intentar solo, esperando un poco más cada vez (ms)
const REINTENTOS = [400, 1200];
const ESPERA_CIERRE = 3000; // Safari a veces no avisa que terminó: se cierra con lo que haya

/** Apaga el reconocedor sin que avise nada más. */
const soltar = (rec) => {
  if (!rec) return;
  rec.onstart = null;
  rec.onresult = null;
  rec.onerror = null;
  rec.onend = null;
  try { rec.abort(); } catch { /* ya estaba apagado */ }
};

const enLista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l.at(-1)}` : l[0]);

/**
 * Botón de dictado: escucha mientras está activo y, al terminar, entrega el texto a
 * `onTexto(texto)`, que devuelve los nombres de los campos que se llenaron.
 * `sueltos`: palabras que no se supo dónde poner; `faltan`: datos obligatorios aún vacíos.
 */
export default function DictadoButton({ onTexto, revisando = false, sueltos = [], faltan = [] }) {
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
  const [preparando, setPreparando] = useState(false); // reintentando el micrófono: aún no escucha
  const intentosRef = useRef(0);
  const esperaRef = useRef(null); // reintento o cierre pendiente
  const cortadoRef = useRef(false); // el micrófono falló a medio dictado
  // La versión más reciente de onTexto (con los diagnósticos y médicos ya cargados)
  const onTextoRef = useRef(onTexto);
  useEffect(() => { onTextoRef.current = onTexto; });

  // Al cerrar el formulario a media grabación: se corta sin llenar nada
  useEffect(() => () => {
    seguirRef.current = false;
    clearTimeout(esperaRef.current);
    soltar(recRef.current);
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

  const terminar = () => {
    seguirRef.current = false;
    clearTimeout(esperaRef.current);
    const rec = recRef.current;
    if (!rec) { terminarTodo(); return; } // entre un intento y otro
    rec.stop();
    esperaRef.current = setTimeout(() => {
      if (recRef.current !== rec) return;
      const cerrar = rec.onend;
      soltar(rec);
      cerrar?.();
    }, ESPERA_CIERRE);
  };

  const terminarTodo = () => {
    clearTimeout(esperaRef.current);
    setEscuchando(false);
    setPreparando(false);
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
        const corte = cortadoRef.current ? 'El micrófono se cortó a la mitad: revisa si faltó algo. ' : '';
        if (llenos.length) avisar(`${corte}Entendí: ${llenos.join(' · ')}. Revisa antes de guardar.`);
        else avisar(`${corte}Sí te escuché, pero no supe a qué campo va. Di antes “paciente”, “diagnóstico” o “edad”.`, true);
      })
      .catch(() => avisar('No se pudo interpretar el dictado. Intenta de nuevo.', true))
      .finally(() => setPensando(false));
  };

  const terminarSinMicrofono = () => {
    errorRef.current = true;
    cortadoRef.current = Boolean(baseRef.current);
    avisar(ERRORES['audio-capture'], true);
    terminarTodo();
  };

  // Una sesión del reconocedor. El navegador corta solo tras un silencio: si en esa sesión
  // se dijo algo, se abre otra para seguir dictando (varios pacientes); si no, se termina.
  const sesion = () => {
    let dichoSesion = '';
    let reintentar = false;
    const rec = crearReconocedor();
    rec.onstart = () => setPreparando(false);
    rec.onresult = (e) => {
      dichoSesion = textoDeResultados(e.results);
      if (dichoSesion) intentosRef.current = 0;
      setTexto(`${baseRef.current} ${dichoSesion}`.trim());
    };
    rec.onerror = (e) => {
      if (e.error === 'aborted' || e.error === 'no-speech') return;
      if (e.error === 'audio-capture' && seguirRef.current && intentosRef.current < REINTENTOS.length) {
        reintentar = true;
        return;
      }
      cortadoRef.current = Boolean(baseRef.current || dichoSesion);
      seguirRef.current = false;
      errorRef.current = true;
      // El código del error ayuda a saber qué pasó si ella manda captura
      avisar(ERRORES[e.error] || `No se pudo usar el dictado (${e.error || 'error desconocido'}).`, true);
    };
    rec.onend = () => {
      if (dichoSesion) baseRef.current = `${baseRef.current} ${dichoSesion}`.trim();
      if (seguirRef.current && reintentar) {
        recRef.current = null;
        setPreparando(true);
        esperaRef.current = setTimeout(() => {
          try { recRef.current = sesion(); } catch { terminarSinMicrofono(); }
        }, REINTENTOS[intentosRef.current++]);
        return;
      }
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
    cortadoRef.current = false;
    intentosRef.current = 0;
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

  const listo = Boolean(texto) && !escuchando && !pensando;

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
          : preparando
            ? <span className="muted">El micrófono no respondió; intentando de nuevo. Espera a que diga “Escuchando” para hablar.</span>
            : escuchando
            ? <span className="muted">Escuchando… di los datos y toca Terminar. Para varios pacientes, empieza cada uno con “folio”.</span>
            : <span className="form-hint">Ejemplo: “paciente Juan Pérez, masculino, 34 años, diagnóstico faringitis, primera vez, sutura 5 puntos”. Si te equivocas, di “no, perdón” y el dato correcto.{TACTIL ? '' : ' Alt+G para dictar.'}</span>}
        {pensando && <span className="dictado-aviso">Interpretando lo dictado…</span>}
        {aviso && !escuchando && !pensando && <span className={`dictado-aviso ${avisoError ? 'is-error' : ''}`}>{aviso}</span>}
        {listo && !revisando && sueltos.length > 0 && <span className="dictado-falta">No supe dónde poner: {sueltos.map(s => `“${s}”`).join(', ')}.</span>}
        {listo && !revisando && faltan.length > 0 && <span className="dictado-falta">Falta: <strong>{enLista(faltan)}</strong>. Escríbelo o toca Dictar y di solo eso.</span>}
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
            <li>tipo: <b>consulta general</b>, <b>consulta nocturna</b>, <b>corta estancia</b>, <b>ingreso hospitalario</b>…</li>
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

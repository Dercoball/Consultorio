import { useId, useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';

// Campo de texto con lista de sugerencias propia (reemplaza a <datalist>,
// que el navegador dibuja a su manera y no respeta el diseño de la app).
// Busca sin acentos ni "Dr./Dra." y con todas las palabras en cualquier orden.

const normalize = (s) => String(s || '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/\b(dra?|dr)\.?\s+/g, '')
  .replace(/\s+/g, ' ')
  .trim();

/**
 * options: [{ value, hint? }]
 * separator: si se indica (p. ej. '+'), sugiere solo para el último tramo del texto.
 */
export default function Combobox({
  id, inputRef, value, onChange, options, separator = null,
  className = '', onBlur, onFocus, onKeyDown, ...inputProps
}) {
  const listId = useId();
  const ownRef = useRef(null);
  const listRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const setRefs = (el) => {
    ownRef.current = el;
    if (typeof inputRef === 'function') inputRef(el);
    else if (inputRef) inputRef.current = el;
  };

  const cut = separator ? value.lastIndexOf(separator) : -1;
  const prefix = cut >= 0 ? value.slice(0, cut + 1) : '';
  const query = normalize(cut >= 0 ? value.slice(cut + 1) : value);

  const filtered = useMemo(() => {
    if (!query) return options;
    const words = query.split(' ');
    return options.filter(o => {
      const n = normalize(o.value);
      return words.every(w => n.includes(w));
    });
  }, [options, query]);

  const visible = open && filtered.length > 0;

  useEffect(() => { setActive(-1); }, [query]);

  // La lista se abre en la capa superior (popover) para que ningún panel con
  // overflow la recorte; se coloca bajo el campo, o encima si no cabe.
  useLayoutEffect(() => {
    const list = listRef.current;
    const input = ownRef.current;
    if (!visible || !list || !input) return;
    try { if (!list.matches(':popover-open')) list.showPopover(); } catch { /* sin soporte: queda como absoluta */ }
    const place = () => {
      // En pantallas grandes la app usa zoom en <html> (index.css): las medidas de
      // getBoundingClientRect vienen ya escaladas y hay que pasarlas a px de CSS
      const z = list.currentCSSZoom || Number(getComputedStyle(document.documentElement).zoom) || 1;
      const b = input.getBoundingClientRect();
      const r = { left: b.left / z, top: b.top / z, bottom: b.bottom / z, width: b.width / z };
      const vw = window.innerWidth / z;
      const vh = window.innerHeight / z;
      list.style.minWidth = `${Math.min(r.width, vw - 16)}px`;
      list.style.left = `${Math.max(8, Math.min(r.left, vw - list.offsetWidth - 8))}px`;
      const below = vh - r.bottom - 8;
      const fitsBelow = below >= Math.min(list.scrollHeight, 300) || below >= r.top - 8;
      list.style.maxHeight = `${Math.min(300, Math.max(120, (fitsBelow ? below : r.top - 8) - 4))}px`;
      list.style.top = fitsBelow ? `${r.bottom + 4}px` : `${Math.max(8, r.top - 4 - list.offsetHeight)}px`;
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [visible, filtered.length]);

  useEffect(() => {
    if (!visible || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [active, visible]);

  const choose = (opt) => {
    onChange(prefix ? `${prefix.trimEnd()} ${opt.value}` : opt.value);
    setOpen(false);
    setActive(-1);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) { setOpen(true); setActive(e.key === 'ArrowDown' ? 0 : filtered.length - 1); return; }
      const n = filtered.length;
      if (!n) return;
      setActive(i => (e.key === 'ArrowDown' ? (i + 1) % n : (i <= 0 ? n - 1 : i - 1)));
      return;
    }
    if (e.key === 'Enter' && visible && active >= 0) {
      e.preventDefault();
      e.stopPropagation();
      choose(filtered[active]);
      return;
    }
    if (e.key === 'Escape' && visible) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      return;
    }
    if (e.key === 'Tab') setOpen(false);
    onKeyDown?.(e);
  };

  return (
    <div className={`combo ${visible ? 'is-open' : ''}`}>
      <input
        id={id}
        ref={setRefs}
        className={`form-input combo-input ${className}`}
        value={value}
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onMouseDown={() => setOpen(true)}
        onKeyDown={handleKeyDown}
        onFocus={onFocus}
        onBlur={(e) => { setOpen(false); onBlur?.(e); }}
        {...inputProps}
      />
      {options.length > 0 && (
        <button type="button" className="combo-toggle" tabIndex={-1} aria-label="Mostrar opciones"
          onMouseDown={(e) => { e.preventDefault(); ownRef.current?.focus(); setOpen(o => !o); }}>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      )}
      {visible && (
        <ul id={listId} ref={listRef} className="combo-list" role="listbox" popover="manual">
          {filtered.map((o, i) => (
            <li key={o.value} id={`${listId}-${i}`} role="option" aria-selected={i === active}
              className={`combo-option ${i === active ? 'is-active' : ''} ${normalize(o.value) === query ? 'is-current' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); choose(o); }}
              onMouseMove={() => setActive(i)}>
              <span className="combo-value">{o.value}</span>
              {o.hint && <span className="combo-hint">{o.hint}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

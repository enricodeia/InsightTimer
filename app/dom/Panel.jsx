/**
 * Panel.jsx — the inspector (press C).
 *
 * Built like a 3D tool's property panel rather than a list of sliders:
 *
 *   · Directions: named concept versions of the hero you can save, pick and play
 *   · tabs, so ~300 values are never one endless column
 *   · every numeric is a drag-to-scrub field — press and pull sideways, hold
 *     Shift for fine, Alt for coarse, double-click to type, arrows to nudge
 *   · a changed value is marked with a dot; clicking the dot restores the default
 *   · a search box that cuts across every tab at once
 *   · the intro transport lives on top: play, scrub, jump to a phase
 *
 * Everything is generated from schema.js, so a new knob needs no work here.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SECTIONS, TABS, DEFAULTS, FIELDS } from '../schema.js';
import { useStore, get, set, patch } from '../store.js';
import {
  BUILTIN_VARIANTS, readVariants, writeVariants, captureVariant, applyVariant,
  allVariants, newId
} from '../variants.js';
import { DEFAULT_WORDS, DEFAULT_WHEEL_WORDS } from '../data.js';
import { cubicBezier } from '../lib/ease.js';
import { fileToDataURL, fileToObjectURL } from '../three/environment.js';

const B = 'it-ins';

export default function Panel ({ transport, fps, focusWord }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('hero');
  const [q, setQ] = useState('');
  const [flash, setFlash] = useState('');
  const pasteRef = useRef();
  const [pasting, setPasting] = useState(false);
  const showButton = useStore(st => st.panelButton);

  useEffect(() => {
    const onKey = e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') { if (e.key === 'Escape') e.target.blur(); return; }
      const k = e.key.toLowerCase();
      if (k === 'c') { setOpen(o => !o); e.preventDefault(); }
      else if (k === 'escape') setOpen(false);
      else if (k === 'g') set('showGuides', !get().showGuides);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => { document.documentElement.classList.toggle('it-has-panel', open); }, [open]);

  const say = useCallback(msg => { setFlash(msg); setTimeout(() => setFlash(''), 1500); }, []);
  const copy = (text, msg) => navigator.clipboard?.writeText(text).then(() => say(msg), () => say('Copy blocked'));

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return null;
    return FIELDS.filter(f =>
      f.label.toLowerCase().includes(needle) ||
      f.key.toLowerCase().includes(needle) ||
      f.section.toLowerCase().includes(needle));
  }, [q]);

  if (!open) {
    // no chrome for the tool itself: the person driving this knows about C
    return showButton
      ? <button className="it-ins__open" onClick={() => setOpen(true)}><kbd>C</kbd> controls</button>
      : null;
  }

  return (
    <aside className={B} onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>
      <header className={`${B}__head`}>
        <span className={`${B}__brand`}><i /> Insight Timer</span>
        <span className={`${B}__meta`}>
          {focusWord && <em>{focusWord}</em>}
          <span className={`${B}__fps`}>{fps}</span>
        </span>
        <button className={`${B}__icon`} onClick={() => setOpen(false)} aria-label="Close">&#215;</button>
      </header>

      <Directions transport={transport} say={say} />
      <Transport transport={transport} />

      <nav className={`${B}__tabs`}>
        {TABS.map(t => (
          <button key={t.id} className={`${B}__tab`} data-on={tab === t.id && !results}
                  onClick={() => { setQ(''); setTab(t.id); }}>{t.label}</button>
        ))}
      </nav>

      <div className={`${B}__search`}>
        <svg viewBox="0 0 14 14" aria-hidden><circle cx="6" cy="6" r="4.2" /><path d="M9.2 9.2 12.4 12.4" /></svg>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Search ${FIELDS.length} properties`} spellCheck="false" />
        {q && <button onClick={() => setQ('')} aria-label="Clear">&#215;</button>}
      </div>

      <div className={`${B}__body`}>
        {results
          ? (results.length
              ? results.map(f => <Row key={f.key} field={f} showSection />)
              : <p className={`${B}__empty`}>Nothing matches “{q}”.</p>)
          : SECTIONS.filter(s => s.tab === tab).map(s => <Group key={s.id} section={s} />)}
      </div>

      <footer className={`${B}__foot`}>
        <div className={`${B}__actions`}>
          <button className="it-mini" onClick={() => copy(JSON.stringify(useStore.getState().diff(), null, 2), 'Config copied')}>Copy</button>
          <button className="it-mini" onClick={() => copy(location.href, 'Link copied')}>Link</button>
          <button className="it-mini" onClick={() => setPasting(v => !v)}>Paste</button>
          <button className="it-mini it-mini--ghost" onClick={() => { useStore.getState().reset(); say('Reset'); }}>Reset</button>
        </div>
        {pasting && (
          <div className={`${B}__paste`}>
            <textarea ref={pasteRef} placeholder="Paste a config JSON" spellCheck="false" />
            <button className="it-mini" onClick={() => {
              try { patch({ ...DEFAULTS, ...JSON.parse(pasteRef.current.value) }); setPasting(false); say('Applied'); }
              catch { say('Invalid JSON'); }
            }}>Apply</button>
          </div>
        )}
        <p className={`${B}__hint`}>{flash || 'C panel · G guides · R replay · drag a number to scrub'}</p>
      </footer>
    </aside>
  );
}

/* ----------------------------------------------------------------- directions */

/**
 * A direction is a whole concept for the hero, not a tweak: pick one and the
 * scene becomes it; press ▶ and it plays from the preloader through the intro
 * to the resting state. Yours are saved in this browser and exportable as JSON.
 */
function Directions ({ transport, say }) {
  const [user, setUser] = useState(readVariants);
  const [sel, setSel] = useState(BUILTIN_VARIANTS[0].id);
  const [open, setOpen] = useState(true);
  const [renaming, setRenaming] = useState(null);
  const fileRef = useRef();
  const list = allVariants(user);
  const cur = list.find(v => v.id === sel) || list[0];
  const persist = next => { setUser(next); writeVariants(next); };

  const pick = v => { setSel(v.id); applyVariant(v); say(v.name); };

  const create = (from) => {
    const base = from || { name: 'Direction', note: '' };
    const v = { ...captureVariant(nextName(list, base.name), base.note || '') };
    persist([...user, v]);
    setSel(v.id);
    setRenaming(v.id);
    say('Direction saved');
  };

  const update = () => {
    if (!cur || cur.builtin) return say('Built-ins are read-only — duplicate first');
    persist(user.map(v => v.id === cur.id ? { ...v, config: useStore.getState().diff() } : v));
    say(`${cur.name} updated`);
  };

  const duplicate = () => {
    if (!cur) return;
    const v = { id: newId(), name: nextName(list, cur.name), note: cur.note, config: { ...cur.config } };
    persist([...user, v]); setSel(v.id); setRenaming(v.id);
  };

  const remove = v => {
    persist(user.filter(x => x.id !== v.id));
    if (sel === v.id) setSel(BUILTIN_VARIANTS[0].id);
  };

  const rename = (v, name, note) => {
    persist(user.map(x => x.id === v.id ? { ...x, name: name || x.name, note } : x));
    setRenaming(null);
  };

  const exportAll = () => {
    const blob = JSON.stringify(user, null, 2);
    navigator.clipboard?.writeText(blob).then(() => say('Directions copied'), () => say('Copy blocked'));
  };

  const importAll = async file => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error('shape');
      const clean = parsed.filter(v => v && v.name).map(v => ({ ...v, id: v.id || newId(), builtin: false }));
      persist([...user, ...clean]);
      say(`${clean.length} imported`);
    } catch (_) { say('Not a directions file'); }
  };

  return (
    <section className={`${B}__dirs`} data-open={open}>
      <button className={`${B}__legend ${B}__legend--top`} onClick={() => setOpen(o => !o)}>
        <i className={`${B}__chev`} />Directions<em>{list.length}</em>
      </button>
      {open && <>
        <div className={`${B}__grid`}>
          {list.map(v => (
            <article key={v.id} className="it-dir" data-on={v.id === sel} data-mine={!v.builtin}>
              {renaming === v.id
                ? <RenameForm v={v} onDone={(n, note) => rename(v, n, note)} />
                : <>
                    <button className="it-dir__hit" onClick={() => pick(v)}>
                      <b>{v.name}</b>
                      <span>{v.note || '—'}</span>
                    </button>
                    <button className="it-dir__play" title="Play this direction"
                            onClick={() => { setSel(v.id); transport.playVariant(v); say(`▶ ${v.name}`); }}>▶</button>
                    {!v.builtin && <span className="it-dir__tools">
                      <i onClick={() => setRenaming(v.id)} title="Rename">✎</i>
                      <i onClick={() => remove(v)} title="Delete">×</i>
                    </span>}
                  </>}
            </article>
          ))}
        </div>
        <div className={`${B}__dirbar`}>
          <button className="it-mini" onClick={() => create()}>+ New from current</button>
          <button className="it-mini" onClick={duplicate}>Duplicate</button>
          <button className="it-mini" onClick={update} disabled={!cur || cur.builtin}>Update</button>
          <button className="it-mini it-mini--ghost" onClick={exportAll}>Export</button>
          <button className="it-mini it-mini--ghost" onClick={() => fileRef.current?.click()}>Import</button>
          <input ref={fileRef} type="file" accept="application/json" hidden
                 onChange={e => { importAll(e.target.files[0]); e.target.value = ''; }} />
        </div>
      </>}
    </section>
  );
}

function RenameForm ({ v, onDone }) {
  const n = useRef(); const d = useRef();
  return (
    <form className="it-dir__form" onSubmit={e => { e.preventDefault(); onDone(n.current.value.trim(), d.current.value.trim()); }}>
      <input ref={n} defaultValue={v.name} autoFocus placeholder="name" spellCheck="false"
             onKeyDown={e => { if (e.key === 'Escape') onDone(v.name, v.note); }} />
      <input ref={d} defaultValue={v.note} placeholder="what the idea is" spellCheck="false" />
      <button className="it-mini" type="submit">Save</button>
    </form>
  );
}

function nextName (list, base) {
  const stem = String(base || 'Direction').replace(/\s\d+$/, '');
  const taken = new Set(list.map(v => v.name));
  if (!taken.has(stem)) return stem;
  let i = 2;
  while (taken.has(`${stem} ${i}`)) i++;
  return `${stem} ${i}`;
}

/* ------------------------------------------------------------------ transport */

function Transport ({ transport }) {
  const [, force] = useState(0);
  useEffect(() => { const id = setInterval(() => force(v => v + 1), 120); return () => clearInterval(id); }, []);
  const t = transport.current;
  const dur = t?.duration() || 1;
  const time = t?.time() || 0;
  const paused = t ? t.paused() : true;
  return (
    <div className={`${B}__transport`}>
      <button className="it-mini it-mini--sq" onClick={() => paused ? transport.play() : transport.pause()}>
        {paused ? '▶' : '❚❚'}
      </button>
      <button className="it-mini it-mini--sq" onClick={() => transport.restart()} title="Replay (R)">↺</button>
      <button className="it-mini it-mini--sq" onClick={() => transport.playAll()} title="Play from the preloader">⏮</button>
      <input className={`${B}__scrub`} type="range" min={0} max={dur} step={0.01} value={time}
             onChange={e => transport.seek(Number(e.target.value))} />
      <span className={`${B}__time`}>{time.toFixed(2)}</span>
      <div className={`${B}__labels`}>
        {['pre', 'type', 'bowl', 'exit', 'open', 'nav'].map(l => (
          <button key={l} className="it-chip it-chip--sm" onClick={() => transport.seekLabel(l)}>{l}</button>
        ))}
        {['login', 'signup'].map(s => (
          <button key={s} className="it-chip it-chip--sm" onClick={() => transport.screen(s)}>{s}</button>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------- group */

function Group ({ section }) {
  const [open, setOpen] = useState(section.open);
  return (
    <section className={`${B}__group`} data-open={open}>
      <button className={`${B}__legend`} onClick={() => setOpen(o => !o)}>
        <i className={`${B}__chev`} />{section.label}
      </button>
      {open && <div className={`${B}__rows`}>
        {section.fields.map(f => <Row key={f.key} field={f} />)}
        {section.id === 'intro' && <EaseCurve />}
      </div>}
    </section>
  );
}

/* ----------------------------------------------------------------------- row */

function Row ({ field: f, showSection }) {
  const value = useStore(s => s[f.key]);
  const dirty = !Object.is(value, DEFAULTS[f.key]);
  const wide = f.type === 'textarea' || f.type === 'file';
  return (
    <div className={`it-row ${wide ? 'it-row--wide' : ''}`} title={f.hint || ''}>
      <span className="it-row__label">
        <button className="it-row__dot" data-on={dirty} onClick={() => set(f.key, DEFAULTS[f.key])}
                title={dirty ? 'Reset to default' : ''} />
        {f.label}
        {showSection && <em>{f.section}</em>}
      </span>
      <span className="it-row__ctl">
        <Control field={f} value={value} />
      </span>
    </div>
  );
}

function Control ({ field: f, value }) {
  switch (f.type) {
    case 'range': return <NumField field={f} value={value} />;
    case 'toggle': return (
      <button type="button" role="switch" aria-checked={!!value} data-on={!!value}
              className="it-switch" onClick={() => set(f.key, !value)}><i /></button>
    );
    case 'select': return (
      <select className="it-select" value={value} onChange={e => set(f.key, e.target.value)}>
        {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    );
    case 'color': return (
      <span className="it-colour">
        <span className="it-colour__sw" style={{ background: value }}>
          <input type="color" value={value} onChange={e => set(f.key, e.target.value)} />
        </span>
        <input className="it-colour__hex" value={value} spellCheck="false"
               onChange={e => /^#[0-9a-f]{6}$/i.test(e.target.value) && set(f.key, e.target.value.toLowerCase())} />
      </span>
    );
    case 'text': return (
      <input className="it-text" value={value ?? ''} spellCheck="false" onChange={e => set(f.key, e.target.value)} />
    );
    case 'textarea': return (
      <textarea className="it-area" rows={f.rows || 6} spellCheck="false"
                value={value ?? (f.key === 'words' ? DEFAULT_WORDS : DEFAULT_WHEEL_WORDS)}
                onChange={e => set(f.key, e.target.value)} />
    );
    case 'file': return <FileField field={f} value={value} />;
    default: return null;
  }
}

/* ----------------------------------------------------------------- numerics */

function NumField ({ field: f, value }) {
  const ref = useRef();
  const drag = useRef(null);
  const [editing, setEditing] = useState(false);
  const dec = String(f.step).split('.')[1]?.length ?? 0;
  const pct = ((value - f.min) / (f.max - f.min)) * 100;

  const commit = v => set(f.key, Number(Math.min(f.max, Math.max(f.min, v)).toFixed(dec)));

  const onDown = e => {
    if (editing || e.button !== 0) return;
    drag.current = { x: e.clientX, v: value, moved: false };
    ref.current.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onMove = e => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    if (Math.abs(dx) > 2) d.moved = true;
    const speed = (f.max - f.min) / 260 * (e.shiftKey ? 0.15 : e.altKey ? 4 : 1);
    commit(d.v + dx * speed);
  };
  const onUp = e => {
    const d = drag.current;
    drag.current = null;
    ref.current?.releasePointerCapture?.(e.pointerId);
    if (d && !d.moved) setEditing(true);
  };
  const onKey = e => {
    const mult = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowUp') { commit(value + f.step * mult); e.preventDefault(); }
    else if (e.key === 'ArrowDown') { commit(value - f.step * mult); e.preventDefault(); }
  };

  if (editing) {
    return (
      <input className="it-num it-num--edit" autoFocus type="number" defaultValue={value}
             min={f.min} max={f.max} step={f.step}
             onBlur={e => { commit(Number(e.target.value)); setEditing(false); }}
             onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setEditing(false); }} />
    );
  }

  return (
    <span className="it-num" ref={ref} tabIndex={0}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onKeyDown={onKey}>
      <b>{Number(value).toFixed(dec)}</b>
      {f.unit && <i>{f.unit}</i>}
      <u style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </span>
  );
}

/* --------------------------------------------------------------------- file */

function FileField ({ field: f, value }) {
  const [name, setName] = useState('');
  const isVideo = f.key === 'videoFile';
  const take = async file => {
    if (!file) return;
    setName(file.name);
    if (isVideo) {
      // a blob URL, not base64: an mp4 as a data URL would be tens of megabytes
      const prev = get()[f.key];
      if (prev?.startsWith?.('blob:')) URL.revokeObjectURL(prev);
      set(f.key, fileToObjectURL(file));
      set('bowlDisplay', get().bowlDisplay);
    } else {
      set(f.key, await fileToDataURL(file));
      set('envMode', 'marble');
    }
  };
  const clear = e => {
    e.preventDefault();
    const prev = get()[f.key];
    if (prev?.startsWith?.('blob:')) URL.revokeObjectURL(prev);
    set(f.key, null); setName('');
    if (!isVideo) set('envMode', 'studio');
  };
  return (
    <label className="it-file"
           onDragOver={e => { e.preventDefault(); e.currentTarget.dataset.over = 'true'; }}
           onDragLeave={e => { e.currentTarget.dataset.over = 'false'; }}
           onDrop={e => { e.preventDefault(); e.currentTarget.dataset.over = 'false'; take(e.dataTransfer.files[0]); }}>
      <input type="file" accept={isVideo ? 'video/*' : 'image/*'} onChange={e => take(e.target.files[0])} />
      <span>{name || (value ? 'loaded' : isVideo ? 'drop an mp4 or click' : 'drop a 360 or click')}</span>
      {value && <i onClick={clear}>&#215;</i>}
    </label>
  );
}

/* --------------------------------------------------------------- ease curve */

function EaseCurve () {
  const a = useStore(s => s.ease1x), b = useStore(s => s.ease1y);
  const c = useStore(s => s.ease2x), d = useStore(s => s.ease2y);
  const path = useMemo(() => {
    const f = cubicBezier(a, b, c, d);
    const n = 44;
    return Array.from({ length: n + 1 }, (_, i) => {
      const x = i / n;
      return `${i ? 'L' : 'M'}${(x * 100).toFixed(1)} ${(100 - f(x) * 100).toFixed(1)}`;
    }).join(' ');
  }, [a, b, c, d]);
  return (
    <div className="it-ease">
      <svg viewBox="-6 -26 112 152" preserveAspectRatio="none">
        <rect x="0" y="0" width="100" height="100" />
        <path d={path} />
      </svg>
      <span>cubic-bezier({a}, {b}, {c}, {d})</span>
    </div>
  );
}

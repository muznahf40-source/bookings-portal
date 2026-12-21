import { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';

// Every photo on the public site. Path is where the file lives; the file name is the key.
const WEB = ['about', 'class-audience', 'class-brushes', 'class-model-front', 'class-model-profile', 'class-table', 'class-teaching-wide', 'class-teaching', 'hero-cut', 'hero',
  'look-01', 'look-02', 'look-03', 'look-04', 'look-05', 'look-06', 'look-07', 'look-08', 'look-09', 'look-10', 'look-11', 'look-12', 'look-13', 'look-14', 'look-15', 'look-16',
  'solo-brush-cheek', 'solo-chair', 'solo-flatlay', 'solo-floor', 'solo-laptop', 'solo-palette'].map((n) => ({ file: n + '.jpg', path: '/assets/photos/web/' + n + '.jpg' }));
const TILES = ['bridal', 'events', 'hair', 'lessons', 'weddings', 'muznah-brushes', 'work-close', 'work-wide'].map((n) => ({ file: n + '.jpg', path: '/next/media/' + n + '.jpg' }));
const PHOTOS = [...WEB, ...TILES];

const FRAMES = [
  { label: 'Tall', ratio: '4 / 5', w: 150 },
  { label: 'Wide', ratio: '16 / 10', w: 230 },
  { label: 'Square', ratio: '1 / 1', w: 150 },
];

const box = { background: 'var(--paper)', border: '1px solid var(--line)', borderRadius: 3, padding: 14 };
const mono = { fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--ink-soft)' };

export default function PhotoEditor() {
  const [rows, setRows] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [missingTable, setMissingTable] = useState(false);
  const [sel, setSel] = useState(null);
  const [x, setX] = useState(50);
  const [y, setY] = useState(30);
  const [zoom, setZoom] = useState(1);
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);

  useEffect(() => {
    supabase.from('photo_overrides').select('*').then(({ data, error }) => {
      if (error) { setMissingTable(true); setLoaded(true); return; }
      const m = {};
      (data || []).forEach((r) => { m[r.file] = r; });
      setRows(m);
      setLoaded(true);
    });
  }, []);

  function choose(p) {
    const r = rows[p.file];
    setSel(p);
    setX(r && r.x != null ? Number(r.x) : 50);
    setY(r && r.y != null ? Number(r.y) : 30);
    setZoom(r && r.zoom ? Number(r.zoom) : 1);
    setUrl(r && r.url ? r.url : '');
    setMsg('');
  }

  const src = sel ? (url || sel.path) : '';

  function place(e) {
    const b = e.currentTarget.getBoundingClientRect();
    setX(Math.max(0, Math.min(100, Math.round(((e.clientX - b.left) / b.width) * 100))));
    setY(Math.max(0, Math.min(100, Math.round(((e.clientY - b.top) / b.height) * 100))));
    setMsg('');
  }

  async function save() {
    if (!sel) return;
    setBusy(true);
    const row = { file: sel.file, x, y, zoom, url: url || null, updated_at: new Date().toISOString() };
    const { error } = await supabase.from('photo_overrides').upsert(row);
    setBusy(false);
    if (error) { setMsg('Could not save: ' + error.message); return; }
    setRows({ ...rows, [sel.file]: row });
    setMsg('Saved. Refresh your website to see it.');
  }

  async function reset() {
    if (!sel) return;
    setBusy(true);
    await supabase.from('photo_overrides').delete().eq('file', sel.file);
    setBusy(false);
    const next = { ...rows }; delete next[sel.file];
    setRows(next);
    setX(50); setY(30); setZoom(1); setUrl('');
    setMsg('Back to the original photo and framing.');
  }

  async function swap(e) {
    const f = e.target.files && e.target.files[0];
    if (!f || !sel) return;
    setBusy(true);
    const path = 'site/' + Date.now() + '-' + f.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const up = await supabase.storage.from('portfolio-uploads').upload(path, f);
    if (up.error) { setBusy(false); setMsg('Upload failed: ' + up.error.message); return; }
    const pub = supabase.storage.from('portfolio-uploads').getPublicUrl(path);
    setUrl(pub.data.publicUrl);
    setBusy(false);
    setMsg('New photo added. Place the focus point, then press Save.');
    e.target.value = '';
  }

  if (!loaded) return <div style={mono}>Loading photos…</div>;

  if (missingTable) {
    return (
      <div style={box}>
        <div style={{ fontWeight: 600, marginBottom: 6 }}>One setup step first</div>
        <div style={{ fontSize: 13, lineHeight: 1.5 }}>
          Photo editing needs a small table in your database. Open Supabase, go to SQL Editor, paste the contents of <code>supabase/photo_overrides.sql</code> from the project, and press Run. Then reload this page.
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ ...mono, marginBottom: 10 }}>
        Pick a photo. Click on the image where the face is, and the site keeps that spot in view in every frame. Photos with a dot have your changes.
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 8, marginBottom: 16 }}>
        {PHOTOS.map((p) => {
          const r = rows[p.file];
          return (
            <button key={p.file} type="button" onClick={() => choose(p)} title={p.file}
              style={{ position: 'relative', aspectRatio: '1 / 1', padding: 0, border: sel && sel.file === p.file ? '2px solid var(--rose)' : '1px solid var(--line)', background: 'var(--paper)', cursor: 'pointer', overflow: 'hidden' }}>
              <img src={(r && r.url) || p.path} alt={p.file} loading="lazy"
                style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: r && r.x != null ? r.x + '% ' + r.y + '%' : '50% 30%', display: 'block' }} />
              {r && <span style={{ position: 'absolute', top: 5, right: 5, width: 9, height: 9, borderRadius: '50%', background: 'var(--rose)', border: '1px solid #fff' }} />}
            </button>
          );
        })}
      </div>

      {sel && (
        <div style={box}>
          <div style={{ fontWeight: 600, marginBottom: 10 }}>{sel.file}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22, alignItems: 'flex-start' }}>
            <div>
              <div style={{ ...mono, marginBottom: 6 }}>Click where the face is</div>
              <div onClick={place} style={{ position: 'relative', display: 'inline-block', cursor: 'crosshair', lineHeight: 0 }}>
                <img src={src} alt="" draggable={false} style={{ maxWidth: 300, maxHeight: 380, display: 'block' }} />
                <span style={{ position: 'absolute', left: x + '%', top: y + '%', width: 26, height: 26, marginLeft: -13, marginTop: -13, borderRadius: '50%', border: '2px solid #fff', boxShadow: '0 0 0 2px var(--rose)', pointerEvents: 'none' }} />
              </div>
            </div>
            <div>
              <div style={{ ...mono, marginBottom: 6 }}>How it will look</div>
              <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end' }}>
                {FRAMES.map((f) => (
                  <div key={f.label}>
                    <div style={{ width: f.w, aspectRatio: f.ratio, overflow: 'hidden', background: '#ddd' }}>
                      <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: x + '% ' + y + '%', scale: String(zoom), transformOrigin: x + '% ' + y + '%', display: 'block' }} />
                    </div>
                    <div style={{ ...mono, marginTop: 4 }}>{f.label}</div>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 14 }}>
                <label style={mono}>Zoom in: {zoom.toFixed(2)}x</label>
                <input type="range" min="1" max="2" step="0.05" value={zoom} onChange={(e) => { setZoom(Number(e.target.value)); setMsg(''); }} style={{ display: 'block', width: 260 }} />
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14, alignItems: 'center' }}>
            <button className="mbt-btn-primary" onClick={save} disabled={busy}>{busy ? 'Working…' : 'Save'}</button>
            <button className="mbt-btn-ghost" type="button" onClick={() => picker.current && picker.current.click()} disabled={busy}>Use a different photo</button>
            <input ref={picker} type="file" accept="image/*" onChange={swap} style={{ display: 'none' }} />
            <button className="mbt-btn-ghost" type="button" onClick={reset} disabled={busy}>Reset to original</button>
            {msg && <span style={{ ...mono, color: 'var(--ink)' }}>{msg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

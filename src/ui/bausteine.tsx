import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { zahl } from '../daten/import';
import { gueltig } from '../core/zeit';
export const Karte = ({ titel, text, children }: { titel?: string; text?: ReactNode; children?: ReactNode }) => <section className="karte">{titel && <h2>{titel}</h2>}{text && <p className="leise">{text}</p>}{children}</section>;
const alsText = (x: number, punkt = true) => x === 0 ? '0' : x.toLocaleString('de-DE', { maximumFractionDigits: 6, useGrouping: punkt });
function Rahmen({ name, hilfe, breit, children }: { name: string; hilfe?: string; breit?: boolean; children: ReactNode }) { return <label className={'feld' + (breit ? ' breit' : '')}>{name}{children}{hilfe && <small>{hilfe}</small>}</label>; }
export function Zahl({ name, wert, setze, einheit = '€', hilfe, breit, min = 0, max = 1e9 }: { name: string; wert: number; setze: (x: number) => void; einheit?: string; hilfe?: string; breit?: boolean; min?: number; max?: number }) {
  const [t, st] = useState(alsText(wert, !!einheit)), an = useRef(false);
  useEffect(() => { if (!an.current) st(alsText(wert, !!einheit)); }, [wert]);
  const n = t.trim() === '' ? 0 : zahl(t), ok = Number.isFinite(n) && n >= min && n <= max;
  return <Rahmen {...{ name, hilfe, breit }}><span className={'in' + (ok ? '' : ' falsch')}><input inputMode="decimal" value={t} aria-invalid={!ok} onFocus={e => { an.current = true; e.target.select(); }} onBlur={() => { an.current = false; st(alsText(ok ? n : wert, !!einheit)); }}
    onChange={e => { st(e.target.value); const x = e.target.value.trim() === '' ? 0 : zahl(e.target.value); if (Number.isFinite(x) && x >= min && x <= max) setze(x); }} /><i>{einheit}</i></span></Rahmen>;
}
export function Text({ name, wert, setze, hilfe, breit, art = 'text' }: { name: string; wert: string; setze: (x: string) => void; hilfe?: string; breit?: boolean; art?: string }) {
  return <Rahmen {...{ name, hilfe, breit }}><span className="in"><input type={art} value={wert} autoComplete={art === 'password' ? 'off' : undefined} onChange={e => setze(e.target.value)} /></span></Rahmen>;
}
export function MonatFeld({ name, wert, setze, hilfe }: { name: string; wert: string; setze: (x: string) => void; hilfe?: string }) {
  return <Rahmen {...{ name, hilfe }}><span className="in"><input type="month" value={wert} onChange={e => { if (gueltig(e.target.value)) setze(e.target.value); }} /></span></Rahmen>;
}
export function Auswahl<T extends string>({ name, wert, setze, optionen, hilfe, breit }: { name: string; wert: T; setze: (x: T) => void; optionen: Record<T, string>; hilfe?: string; breit?: boolean }) {
  return <Rahmen {...{ name, hilfe, breit }}><span className="in"><select value={wert} onChange={e => setze(e.target.value as T)}>{(Object.entries(optionen) as [T, string][]).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></span></Rahmen>;
}
export const Schalter = ({ name, an, setze }: { name: string; an: boolean; setze: (x: boolean) => void }) => <label className="schalter"><input type="checkbox" checked={an} onChange={e => setze(e.target.checked)} />{name}</label>;
export function Wahl<T extends string | number>({ wert, setze, optionen, name }: { wert: T; setze: (x: T) => void; optionen: [T, string][]; name: string }) {
  return <div className="wahl" role="group" aria-label={name}>{optionen.map(([k, v]) => <button key={k} type="button" aria-pressed={k === wert} onClick={() => setze(k)}>{v}</button>)}</div>;
}

export interface Serie { name: string; farbe: string; werte: number[]; gestrichelt?: boolean }
/** Liniendiagramm mit Fadenkreuz. Werte sind auch per Tastatur (Pfeiltasten) und als Tabelle erreichbar. */
export function Linien({ x, serien, titel, format, marken = [], hoehe = 220, tabelle = 12 }: { x: string[]; serien: Serie[]; titel: string; format: (n: number) => string; marken?: { i: number; text: string }[]; hoehe?: number; tabelle?: number }) {
  const box = useRef<HTMLDivElement>(null), [b, sb] = useState(340), [i, si] = useState<number | null>(null), id = useId();
  useEffect(() => { const o = new ResizeObserver(e => sb(Math.max(240, e[0].contentRect.width))); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  const alle = serien.flatMap(s => s.werte).filter(Number.isFinite); if (!alle.length || x.length < 2) return null;
  const roh0 = Math.min(0, ...alle), roh1 = Math.max(...alle), pos = Math.min(...alle) > 0 && (Math.max(...alle) - Math.min(...alle)) < Math.max(...alle) * 0.35 ? Math.min(...alle) : roh0;
  const sp = (roh1 - pos) || 1, p10 = 10 ** Math.floor(Math.log10(sp / 3)), st = [1, 2, 2.5, 5, 10].map(k => k * p10).find(k => sp / k <= 4)!;
  const u = Math.floor(pos / st) * st, o = Math.max(u + st, Math.ceil(roh1 / st) * st), L = 54, R = 10, O = marken.length ? 22 : 10, U = 24, w = b - L - R, h = hoehe - O - U;
  const X = (k: number) => L + k / (x.length - 1) * w, Y = (v: number) => O + (1 - (v - u) / (o - u)) * h;
  const striche: number[] = []; for (let v = u; v <= o + st / 1e3; v += st) striche.push(v);
  const n = Math.max(1, Math.min(x.length - 1, 6, Math.floor(w / (Math.max(...x.map(t => t.length)) * 10.5 + 12)))), xt = [...new Set(Array.from({ length: n + 1 }, (_, k) => Math.round(k / n * (x.length - 1))))];
  const zeig = (cx: number) => { const r = box.current!.getBoundingClientRect(); si(Math.max(0, Math.min(x.length - 1, Math.round((cx - r.left - L) / w * (x.length - 1))))); };
  return <div>
    {serien.length > 1 && <div className="legende">{serien.map(s => <span key={s.name}><svg width="20" height="10" aria-hidden="true"><path d="M1 5H19" stroke={s.farbe} strokeWidth="2.5" strokeDasharray={s.gestrichelt ? '5 3' : undefined} /></svg> {s.name}</span>)}</div>}
    <div className="grafik" ref={box} tabIndex={0} role="group" aria-label={`${titel}. Mit den Pfeiltasten Werte ablesen.`} onPointerMove={e => zeig(e.clientX)} onPointerDown={e => zeig(e.clientX)} onPointerLeave={() => si(null)} onBlur={() => si(null)}
      onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); si(k => Math.max(0, Math.min(x.length - 1, (k ?? 0) + (e.key === 'ArrowRight' ? 1 : -1)))); } }}>
      <svg height={hoehe} viewBox={`0 0 ${b} ${hoehe}`} aria-hidden="true">
        {striche.map(v => <g key={v}><path d={`M${L} ${Y(v)}H${b - R}`} stroke="var(--linie)" strokeWidth={Math.abs(v) < st / 100 ? 1.5 : 1} /><text x={L - 8} y={Y(v) + 4} textAnchor="end">{format(Math.abs(v) < st / 100 ? 0 : v)}</text></g>)}
        {xt.map((k, z) => <text key={k} x={X(k)} y={hoehe - 5} textAnchor={z === 0 ? 'start' : z === xt.length - 1 ? 'end' : 'middle'}>{x[k]}</text>)}
        {marken.filter(m => m.i >= 0 && m.i < x.length).map(m => <g key={m.text + m.i}><path d={`M${X(m.i)} ${O}V${O + h}`} stroke="var(--leise)" strokeDasharray="3 3" /><text x={X(m.i)} y={13} textAnchor={m.i > x.length * .8 ? 'end' : m.i < x.length * .2 ? 'start' : 'middle'}>{m.text}</text></g>)}
        {serien.map(s => <path key={s.name} d={s.werte.map((v, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(v).toFixed(1)}`).join('')} fill="none" stroke={s.farbe} strokeWidth="2" strokeLinejoin="round" strokeDasharray={s.gestrichelt ? '6 4' : undefined} />)}
        {i !== null && <g><path d={`M${X(i)} ${O}V${O + h}`} stroke="var(--text)" />{serien.map(s => <circle key={s.name} cx={X(i)} cy={Y(s.werte[i])} r="4.5" fill={s.farbe} stroke="var(--karte)" strokeWidth="2" />)}</g>}
      </svg>
      {i !== null && <div className="tipp zahl" role="status" style={X(i) > b / 2 ? { right: b - X(i) + 10 } : { left: X(i) + 10 }}><b>{x[i]}</b>{serien.map(s => <div key={s.name}><span className="punkt" style={{ background: s.farbe }} />{serien.length > 1 ? s.name + ': ' : ''}{format(s.werte[i])}</div>)}</div>}
    </div>
    <details><summary id={id}>Werte als Tabelle</summary><div className="rolle"><table aria-labelledby={id}><thead><tr><th> </th>{serien.map(s => <th key={s.name}>{s.name}</th>)}</tr></thead><tbody>{x.map((t, k) => ({ t, k })).filter(({ k }) => k % tabelle === 0 || k === x.length - 1).map(({ t, k }) => <tr key={k}><td>{t}</td>{serien.map(s => <td key={s.name} className="zahl">{format(s.werte[k])}</td>)}</tr>)}</tbody></table></div></details>
  </div>;
}
export function Stapel({ teile }: { teile: { name: string; wert: number; farbe: string; text: string }[] }) {
  const t = teile.filter(x => x.wert > 0), s = t.reduce((a, x) => a + x.wert, 0); if (!s) return null;
  return <><div className="stapel" aria-hidden="true">{t.map(x => <i key={x.name} title={`${x.name}: ${x.text}`} style={{ flex: x.wert / s, background: x.farbe }} />)}</div>
    {t.map(x => <div className="zeile" key={x.name}><span><span className="punkt" style={{ background: x.farbe }} />{x.name}</span><span className="zahl">{x.text} <span className="leise">· {Math.round(x.wert / s * 100)} %</span></span></div>)}</>;
}

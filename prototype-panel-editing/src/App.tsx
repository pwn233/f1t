/*
  PROTOTYPE, throwaway. Answers "How should panel editing feel?" for
  "Prototype: panel editing and resize interaction" (https://github.com/pwn233/f1t/issues/11).

  Three interaction variants, switchable via ?variant=A|B|C and the floating bar:
    A  Edit mode, drag by the ⠿ handle, free resize from the bottom-right grip (snaps to grid)
    B  Edit mode, drag anywhere on the panel, same grip
    C  Like A on desktop; on touch widths, no grip: S / M / L size buttons instead
  Also switchable: phone column count (1 or 2). State lives in memory only.
*/
import { useEffect, useMemo, useState } from 'react'
import { Responsive, useContainerWidth } from 'react-grid-layout'
import type { Layout, LayoutItem, ResizeHandleAxis } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'
import { S } from './series'

type Bp = 'xl' | 'lg' | 'md' | 'sm'
const BREAKPOINTS: Record<Bp, number> = { xl: 1400, lg: 1000, md: 600, sm: 0 }
const VARIANTS = ['A', 'B', 'C'] as const
type Variant = (typeof VARIANTS)[number]
const VNAME: Record<Variant, string> = { A: 'Handle + grip', B: 'Drag whole panel + grip', C: 'Handle + S/M/L on touch' }

type PanelDef = { id: string; title: string; unit?: string; kind: 'summary' | 'map' | 'chart' | 'empty' | 'details'; key?: keyof typeof S; minH: number }
const PANELS: PanelDef[] = [
  { id: 'summary', title: 'Summary', kind: 'summary', minH: 2 },
  { id: 'map', title: 'Route map', kind: 'map', minH: 2 },
  { id: 'spd', title: 'Speed', unit: 'km/h', kind: 'chart', key: 'spd', minH: 1 },
  { id: 'hr', title: 'Heart rate', unit: 'bpm', kind: 'chart', key: 'hr', minH: 1 },
  { id: 'alt', title: 'Elevation', unit: 'm', kind: 'chart', key: 'alt', minH: 1 },
  { id: 'pwr', title: 'Power', unit: 'W', kind: 'empty', minH: 1 },
  { id: 'cad', title: 'Cadence', unit: 'rpm', kind: 'empty', minH: 1 },
  { id: 'tmp', title: 'Temperature', unit: '°C', kind: 'chart', key: 'tmp', minH: 1 },
  { id: 'grd', title: 'Grade', unit: '%', kind: 'empty', minH: 1 },
  { id: 'det', title: 'Details', kind: 'details', minH: 2 },
]
const byId = Object.fromEntries(PANELS.map(p => [p.id, p]))

// default size per panel as [w, h] at a given column count
function defSize(id: string, cols: number): [number, number] {
  const half = Math.max(1, Math.floor(cols / 2))
  const third = Math.max(1, Math.floor(cols / 3))
  switch (id) {
    case 'summary': return [cols >= 4 ? half : cols, 3]
    case 'map': return [cols >= 4 ? half : cols, 4]
    case 'det': return [cols, 3]
    case 'tmp': case 'grd': case 'pwr': case 'cad': return [cols >= 4 ? third : Math.min(cols, 1), 2]
    default: return [cols >= 4 ? half : cols, 2]
  }
}
// size presets S/M/L (used by the ⋯ menu everywhere and by variant C on touch)
function preset(size: 'S' | 'M' | 'L', id: string, cols: number): [number, number] {
  const minH = byId[id].minH
  if (size === 'S') return [1, Math.max(minH, 2)]
  if (size === 'M') return [Math.min(cols, 2), Math.max(minH, 3)]
  return [Math.min(cols, 4), Math.max(minH, 4)]
}
function pack(ids: string[], cols: number): LayoutItem[] {
  let x = 0, y = 0, rowH = 0
  return ids.map(id => {
    const [w, h] = defSize(id, cols)
    if (x + w > cols) { x = 0; y += rowH; rowH = 0 }
    const it: LayoutItem = { i: id, x, y, w, h, minW: 1, minH: byId[id].minH, maxH: 8 }
    x += w; rowH = Math.max(rowH, h)
    return it
  })
}

function Chart({ k }: { k: keyof typeof S }) {
  const a = S[k] as readonly number[]
  const lo = Math.min(...a), hi = Math.max(...a)
  const pts = a.map((v, i) => `${(i / (a.length - 1) * 300).toFixed(1)},${(58 - (v - lo) / (hi - lo || 1) * 54).toFixed(1)}`).join(' ')
  return <svg className="ch" viewBox="0 0 300 60" preserveAspectRatio="none"><polyline points={pts} fill="none" stroke="#222" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>
}
function track() {
  const p: string[] = []
  for (let t = 0; t <= 1.001; t += 0.01) { const a = t * Math.PI * 2, r = 60 + 18 * Math.sin(a * 3) + 8 * Math.sin(a * 7); p.push(`${(150 + r * Math.cos(a) * 1.6).toFixed(1)},${(90 + r * Math.sin(a) * 0.9).toFixed(1)}`) }
  return p.join(' ')
}
function Body({ p }: { p: PanelDef }) {
  if (p.kind === 'chart' && p.key) return <Chart k={p.key} />
  if (p.kind === 'empty') return <div className="empty">No {p.title.toLowerCase()} data in this file</div>
  if (p.kind === 'map') return <div className="map"><svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid meet"><polyline points={track()} fill="none" stroke="#222" strokeWidth="3" strokeLinejoin="round" /></svg></div>
  if (p.kind === 'summary') return <div className="stats">{[['Distance', '47.14 km'], ['Moving', '1:48:29'], ['Elapsed', '2:54:31'], ['Avg speed', '26.1 km/h'], ['Max speed', '40.2 km/h'], ['Ascent', '7 m'], ['Avg HR', '170 bpm'], ['Max HR', '193 bpm'], ['Avg temp', '28 °C']].map(([k, v]) => <div className="stat" key={k}><div className="k">{k}</div><div className="v">{v}</div></div>)}</div>
  return <div className="note">▸ Laps · 1 lap<br />▾ Device · M1PRO · firmware 1.24<br />▸ Raw messages · record 6509 · event 22</div>
}

type Menu = { id: string; x: number; y: number } | null

export default function App() {
  const q = new URLSearchParams(location.search)
  const [variant, setVariant] = useState<Variant>((VARIANTS as readonly string[]).includes(q.get('variant') ?? '') ? (q.get('variant') as Variant) : 'A')
  const [phoneCols, setPhoneCols] = useState(q.get('phoneCols') === '1' ? 1 : 2)
  const [edit, setEdit] = useState(q.get('edit') === '1')
  const [hidden, setHidden] = useState<string[]>([])
  const [menu, setMenu] = useState<Menu>(null)
  const [showHidden, setShowHidden] = useState(false)
  const [showDebug, setShowDebug] = useState(false)
  const { width, containerRef, mounted } = useContainerWidth()
  const cols: Record<Bp, number> = useMemo(() => ({ xl: 6, lg: 4, md: 2, sm: phoneCols }), [phoneCols])
  const visibleIds = PANELS.map(p => p.id).filter(id => !hidden.includes(id))
  const fresh = (): Record<Bp, Layout> => ({ xl: pack(visibleIds, 6), lg: pack(visibleIds, 4), md: pack(visibleIds, 2), sm: pack(visibleIds, phoneCols) })
  const [layouts, setLayouts] = useState<Record<Bp, Layout>>(fresh)
  useEffect(() => { setLayouts(fresh()) /* reset when phone cols change */ }, [phoneCols]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const p = new URLSearchParams({ variant, phoneCols: String(phoneCols) }); history.replaceState(null, '', '?' + p) }, [variant, phoneCols])

  const bp: Bp = width >= BREAKPOINTS.xl ? 'xl' : width >= BREAKPOINTS.lg ? 'lg' : width >= BREAKPOINTS.md ? 'md' : 'sm'
  const touch = bp === 'sm' || bp === 'md' || matchMedia('(pointer: coarse)').matches
  const presetsMode = variant === 'C' && touch
  const curCols = cols[bp]
  const cur = layouts[bp] ?? []

  const updateItem = (id: string, f: (it: LayoutItem) => LayoutItem) => setLayouts(L => ({ ...L, [bp]: (L[bp] ?? []).map(it => it.i === id ? f(it) : it) }))
  const setSize = (id: string, s: 'S' | 'M' | 'L') => { const [w, h] = preset(s, id, curCols); updateItem(id, it => ({ ...it, w, h, x: Math.min(it.x, curCols - w) })) }
  const move = (id: string, dir: -1 | 1) => {
    // reorder in reading order, then re-flow this breakpoint
    const order = [...cur].sort((a, b) => a.y - b.y || a.x - b.x).map(it => it.i)
    const i = order.indexOf(id), j = i + dir
    if (j < 0 || j >= order.length) return
    ;[order[i], order[j]] = [order[j], order[i]]
    const sizes = Object.fromEntries(cur.map(it => [it.i, [it.w, it.h]]))
    let x = 0, y = 0, rowH = 0
    const next = order.map(oid => { const [w, h] = sizes[oid]; if (x + w > curCols) { x = 0; y += rowH; rowH = 0 } const it = { ...cur.find(c => c.i === oid)!, x, y }; x += w; rowH = Math.max(rowH, h); return it })
    setLayouts(L => ({ ...L, [bp]: next }))
  }
  const hide = (id: string) => { setHidden(h => [...h, id]); setLayouts(L => Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.filter(it => it.i !== id)])) as unknown as Record<Bp, Layout>) }
  const show = (id: string) => {
    setHidden(h => h.filter(x => x !== id))
    setLayouts(L => Object.fromEntries(Object.entries(L).map(([k, v]) => { const c = cols[k as Bp]; const [w, h] = defSize(id, c); const maxY = v.reduce((m, it) => Math.max(m, it.y + it.h), 0); return [k, [...v, { i: id, x: 0, y: maxY, w, h, minW: 1, minH: byId[id].minH, maxH: 8 }]] })) as unknown as Record<Bp, Layout>)
  }
  const reset = () => { setHidden([]); setLayouts({ xl: pack(PANELS.map(p => p.id), 6), lg: pack(PANELS.map(p => p.id), 4), md: pack(PANELS.map(p => p.id), 2), sm: pack(PANELS.map(p => p.id), phoneCols) }) }

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement).closest('input,textarea,[contenteditable]')) return; const i = VARIANTS.indexOf(variant); if (e.key === 'ArrowRight') setVariant(VARIANTS[(i + 1) % 3]); if (e.key === 'ArrowLeft') setVariant(VARIANTS[(i + 2) % 3]); if (e.key === 'Escape') setMenu(null) }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [variant])

  const grip = (axis: ResizeHandleAxis, ref: React.Ref<HTMLElement>) => <span ref={ref as React.Ref<HTMLSpanElement>} className={`grip react-resizable-handle react-resizable-handle-${axis}`} aria-label="Drag to resize"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M18 6 L6 18 M18 11 L11 18 M18 16 L16 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></span>

  const menuBody = menu && (() => {
    const it = cur.find(c => c.i === menu.id)
    return <>
      <h4>{byId[menu.id].title}</h4>
      <button onClick={() => { move(menu.id, -1); setMenu(null) }}>↑ Move earlier</button>
      <button onClick={() => { move(menu.id, 1); setMenu(null) }}>↓ Move later</button>
      <h4>Size {it ? `(now ${it.w}×${it.h})` : ''}</h4>
      <div className="seg">{(['S', 'M', 'L'] as const).map(s => <button key={s} onClick={() => { setSize(menu.id, s); setMenu(null) }}>{s}</button>)}</div>
      <button onClick={() => { hide(menu.id); setMenu(null) }}>◌ Hide panel</button>
    </>
  })()

  return (
    <>
      <header className="bar">
        <span className="word">f1t</span><span className="note">panel editing prototype</span><span className="sp" />
        <button className={edit ? 'pri' : ''} onClick={() => { setEdit(e => !e); setMenu(null) }}>{edit ? 'Done' : 'Edit'}</button>
        <button className="icon" title="Settings">⚙</button>
      </header>
      <div className="filecard"><span className="dot">A</span><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 500 }}>26 Dec · Ride · 47.1 km</div><div className="note" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>ROCKBROSM1PRO5E3C5-20261226183040.fit</div></div></div>
      {edit && !touch && <div className="toolbar">Editing layout · {variant === 'B' ? 'drag a panel' : 'drag ⠿'} to move · drag ◢ to resize · ⋯ for size / hide<span className="sp" /><button onClick={() => setShowHidden(true)}>Hidden ({hidden.length})</button><button onClick={reset}>Reset</button></div>}
      <div className={`wrap ${edit ? 'editing' : ''} ${edit && variant === 'B' ? 'whole' : ''}`} ref={containerRef}>
        {mounted && <Responsive
          width={width}
          breakpoints={BREAKPOINTS}
          cols={cols}
          layouts={layouts}
          margin={[10, 10]}
          containerPadding={[10, 10]}
          rowHeight={72}
          dragConfig={{ enabled: edit, handle: variant === 'B' ? undefined : '.drag-handle', cancel: '.no-drag', threshold: 4, enableUserSelectHack: false }}
          resizeConfig={{ enabled: edit && !presetsMode, handles: ['se'], handleComponent: grip, enableUserSelectHack: false }}
          onLayoutChange={(_l, all) => setLayouts(all as Record<Bp, Layout>)}
        >
          {visibleIds.map(id => {
            const p = byId[id]
            const it = cur.find(c => c.i === id)
            return <div key={id}>
              <section className="panel">
                <div className="ph">
                  {edit && variant !== 'B' && <span className="drag-handle" aria-label="Drag to move">⠿</span>}
                  <span>{p.title}{p.unit && <span className="u"> {p.unit}</span>}</span>
                  <span className="sp" />
                  {edit && presetsMode && <span className="sizes no-drag">{(['S', 'M', 'L'] as const).map(s => <button key={s} onClick={() => setSize(id, s)}>{s}</button>)}</span>}
                  {edit && <button className="icon no-drag" style={{ minHeight: 32, width: 32 }} onClick={e => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ id, x: Math.min(r.right - 220, innerWidth - 230), y: r.bottom + 4 }) }}>⋯</button>}
                  {edit && it && <span className="note">{it.w}×{it.h}</span>}
                </div>
                <div className="pb"><Body p={p} /></div>
              </section>
            </div>
          })}
        </Responsive>}
        <div style={{ margin: '4px 12px' }}><button onClick={() => setShowDebug(d => !d)} style={{ minHeight: 30, fontSize: 11 }}>{showDebug ? 'Hide' : 'Show'} state</button></div>
        {showDebug && <div className="debug">{`breakpoint ${bp} · ${curCols} cols · width ${Math.round(width)}px · variant ${variant} · edit ${edit} · touch ${touch}\nhidden: ${hidden.join(', ') || 'none'}\nlayout[${bp}]: ${cur.map(it => `${it.i} ${it.x},${it.y} ${it.w}×${it.h}`).join(' | ')}`}</div>}
      </div>

      {edit && touch && <div className="dock"><button onClick={reset}>Reset</button><button onClick={() => setShowHidden(true)}>Hidden ({hidden.length})</button><span className="sp" /><button className="pri" onClick={() => { setEdit(false); setMenu(null) }}>Done</button></div>}

      {menu && (touch
        ? <><div className="scrim" onClick={() => setMenu(null)} /><div className="sheet"><div className="grab" />{menuBody}</div></>
        : <><div className="scrim" style={{ background: 'transparent' }} onClick={() => setMenu(null)} /><div className="pop" style={{ left: menu.x, top: menu.y }}>{menuBody}</div></>)}

      {showHidden && (() => {
        const body = <><h4>Hidden panels</h4>{hidden.length === 0 && <div className="note" style={{ padding: 6 }}>No hidden panels.</div>}{hidden.map(id => <button key={id} onClick={() => { show(id); setShowHidden(false) }}>＋ {byId[id].title}</button>)}</>
        return touch
          ? <><div className="scrim" onClick={() => setShowHidden(false)} /><div className="sheet"><div className="grab" />{body}</div></>
          : <><div className="scrim" style={{ background: 'transparent' }} onClick={() => setShowHidden(false)} /><div className="pop" style={{ right: 16, top: 150 }}>{body}</div></>
      })()}

      {import.meta.env.DEV && <div className="proto">
        <button onClick={() => setVariant(VARIANTS[(VARIANTS.indexOf(variant) + 2) % 3])}>←</button>
        <span className="lbl">{variant} · {VNAME[variant]}</span>
        <button onClick={() => setVariant(VARIANTS[(VARIANTS.indexOf(variant) + 1) % 3])}>→</button>
        <button className={phoneCols === 1 ? 'on' : ''} onClick={() => setPhoneCols(1)}>Phone 1 col</button>
        <button className={phoneCols === 2 ? 'on' : ''} onClick={() => setPhoneCols(2)}>2 cols</button>
      </div>}
    </>
  )
}

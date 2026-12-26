import { powerSetOf } from '../../powers/powerSet';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Simulation } from '../../sim/simulation';
import { SPEEDS } from '../../sim/simulation';
import { Renderer } from '../../rendering/renderer';
import { GLBackend, cachedProbe, loseGL } from '../../rendering/gl/backend';
import { setCarriedView, takeCarriedView, worldKey } from './carry';
import { frameGuard } from './frameGuard';
import { pickBackend } from '../../rendering/gl/pick';
import { InputHandler } from '../input';
import { getAtlas, Icon } from '../shared';
import { POWER_BY_ID, applyPower, endStroke, undo, isPlacingPower } from '../../powers/powers';
import type { Prefs } from '../screens/SettingsScreen';
import { store } from '../App';
import { TopBar } from './TopBar';
import { FrameReadout } from './FrameReadout';
import { Dock } from './Dock';
import { Inspector, type Selection } from '../panels/Inspector';
import { HistoryPanel } from '../panels/HistoryPanel';
import { StatsPanel } from '../panels/StatsPanel';
import { LawsPanel } from '../panels/LawsPanel';
import { MenuPanel } from '../panels/MenuPanel';
import { favoritePosition } from '../../sim/favorites';
import type { Favorite } from '../../sim/types';
import { OverlayPanel } from '../panels/OverlayPanel';
import { CivListPanel } from '../panels/CivListPanel';
import { FeedPanel, PostCard } from '../panels/FeedPanel';
import { postFor, type FeedPost } from '../../history/feed';
import { stripAccepts, stripMs } from '../../history/newsStrip';
import type { HistoryEvent } from '../../sim/types';
import { TILE } from '../../rendering/camera';
import { within } from '../../rendering/overrides';
import { sound } from '../audio';
import { Tutorial } from './Tutorial';
import { scenarioObjectives } from '../../scenarios/scenarios';
import { savePrefs } from '../screens/SettingsScreen';
import { BUDGET_MS, QualityGuard, deviceClass, shouldTick } from '../../rendering/quality';
import { placedLine, showsPersonPicker } from './founders';
import { pushToast, toastMs, type Toast } from './toasts';
import type { Placing } from '../../population/bands';
import { brushRingFor, handFor, hoverHand, PRESS_SECONDS } from '../../rendering/handPose';
import { playGrab } from './grab';

export type Sheet = 'none' | 'inspect' | 'history' | 'stats' | 'laws' | 'menu' | 'overlays' | 'civs' | 'feed';

export function Game({ sim, prefs, exit, replaceSim }: { sim: Simulation; prefs: Prefs; exit: () => void; replaceSim: (s: Simulation) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  // Settings → Renderer: WebGL draws the ground, close chunks and overlay on a GL canvas under the 2D one
  const backend = useMemo(() => pickBackend(prefs.renderer, cachedProbe()), [prefs.renderer]);
  const renderer = useRef<Renderer | null>(null);
  const [speed, setSpeed] = useState(1);
  const [tool, setTool] = useState('inspect');
  const [brushSize, setBrushSize] = useState(2);
  // the Humans tool: what a tap places, and who the last tap brought
  const [placing, setPlacing] = useState<Placing>('one');
  const [placed, setPlaced] = useState('');
  const [sheet, setSheet] = useState<Sheet>('none');
  const [selection, setSelection] = useState<Selection | null>(null);
  const [following, setFollowing] = useState<Selection | null>(null);
  const followRef = useRef<Selection | null>(null);
  followRef.current = following;
  useEffect(() => { setFollowing(null); }, [sim]); // a loaded or branched world: ids belong to another history
  // round 10: Escape closes the open sheet (WCAG 2.1.2 / expected dialog behaviour), unless the player is typing
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== 'Escape' || (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT'))) return;
      setSheet((s) => { if (s !== 'none' && renderer.current) renderer.current.selection = null; return 'none'; });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const [, setUi] = useState(0);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [ticker, setTicker] = useState<FeedPost | null>(null);
  const [tutorial, setTutorial] = useState(!prefs.tutorialSeen);
  const [objectivesDone, setObjectivesDone] = useState<string[]>([]);
  const stateRef = useRef({ speed, tool, brushSize, selection, lastPaint: -1, sheet, placing });
  const qualityRef = useRef(prefs.quality);
  qualityRef.current = prefs.quality;
  stateRef.current = { ...stateRef.current, speed, tool, brushSize, selection, sheet, placing };
  const objectives = useMemo(() => scenarioObjectives(sim.w.meta.scenario), [sim]);
  sound.enabled = prefs.sound;

  const toast = (text: string, warn = false) => {
    setToasts((t) => pushToast(t, text, warn, performance.now()));
    setTimeout(() => setToasts((t) => t.filter((x) => x.until > performance.now())), toastMs(text) + 50);
  };

  // renderer + loop + input
  useEffect(() => {
    const canvas = canvasRef.current!;
    // a failed WebGL2 context (or program) leaves the map on Canvas; the 2D canvas is then opaque, as before
    const glCanvas = backend === 'webgl' ? glRef.current : null;
    const gl = glCanvas ? GLBackend.create(glCanvas, getAtlas()) : null;
    const r = new Renderer(canvas, sim, getAtlas(), { gl });
    renderer.current = r;
    r.showLabels = prefs.labels;
    // round 10 second addendum: the name of a disaster without a place stands below the top HUD
    const hudTop = () => {
      r.topInset = Math.max(0, document.querySelector('.hud-top')?.getBoundingClientRect().bottom ?? 0);
      // the frame-rate readout sits just below the HUD (styles.css .frame-readout)
      document.documentElement.style.setProperty('--hud-bottom', `${r.topInset}px`);
    };
    const resize = () => {
      r.resize(window.innerWidth, window.innerHeight, Math.min(3, window.devicePixelRatio || 1));
      // the GL canvas matches the 2D canvas pixel for pixel (its drawing buffer is the frame's device px)
      if (glCanvas) {
        glCanvas.width = canvas.width;
        glCanvas.height = canvas.height;
        glCanvas.style.width = canvas.style.width;
        glCanvas.style.height = canvas.style.height;
      }
      hudTop();
    };
    resize();
    const hudObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(hudTop) : null;
    const hudEl = document.querySelector('.hud-top');
    if (hudObserver && hudEl) hudObserver.observe(hudEl);
    // messages, hints and the news strip sit just above the dock, however tall it is now (styles.css --dock-h)
    const dockEl = document.querySelector('.dock');
    const dockObserver = dockEl && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => document.documentElement.style.setProperty('--dock-h', `${Math.round(dockEl.getBoundingClientRect().height)}px`)) : null;
    if (dockEl) dockObserver?.observe(dockEl);
    r.cam.fitWorld(sim.w.map.w, sim.w.map.h);
    // a renderer switch of the same world (Settings between two mounts) keeps the view; anything else opens the whole world
    const carry = takeCarriedView(worldKey(sim.w.meta), backend);
    if (carry) {
      r.cam.x = carry.x;
      r.cam.y = carry.y;
      r.cam.zoom = carry.zoom;
    }
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    const selectAt = (sx: number, sy: number) => {
      const [tx, ty] = r.cam.screenToTile(sx, sy);
      // round 9: up close, a tap on one of the real people drawn opens that person
      const pid = r.personAt(sx, sy);
      const sel: Selection | null = pid !== null ? { kind: 'person', id: pid } : pickEntity(sim, tx, ty);
      setSelection(sel);
      r.selection = sel && sel.kind !== 'tile' && sel.kind !== 'civ' ? { kind: sel.kind, id: sel.id } : null;
      // god hand task 3: with no tool in use, the hand grabs what the tap selects (rendering only; never saved)
      playGrab(sim, stateRef.current.tool, sel, tx, ty);
      if (sel) {
        setSheet('inspect');
        if (sel.kind === 'civ') r.overlay.focusCiv = sel.id;
      }
      sound.play('click');
    };
    const applyAt = (sx: number, sy: number) => {
      const st = stateRef.current;
      const p = POWER_BY_ID[st.tool];
      if (!p) return;
      const [tx, ty] = r.cam.screenToTile(sx, sy);
      const civSel = st.selection?.kind === 'civ' ? st.selection.id : st.selection?.kind === 'settlement' ? sim.w.settlements.get(st.selection.id)?.civId ?? 0 : 0;
      const person = showsPersonPicker(st.tool) ? st.placing : undefined, before = sim.w.ids.person ?? 0, lastEvent = sim.w.ids.event;
      const msg = applyPower(sim, p.id, tx, ty, p.kind === 'brush' ? st.brushSize : 1, { selectedCiv: civSel, person });
      if (msg) toast(msg, true);
      else sound.play(p.destructive ? 'boom' : 'power');
      if (person && !msg) setPlaced(placedLine(sim, before));
      // what the power did, in the words of the event it caused (the strip is hidden while a power is in hand)
      const told = person ? undefined : sim.w.events.filter((e) => e.id > lastEvent).sort((a, b) => b.importance - a.importance)[0];
      if (told) toast(told.title);
    };
    const input = new InputHandler(canvas, r.cam, {
      toolKind: () => {
        const p = POWER_BY_ID[stateRef.current.tool];
        return p ? p.kind : 'none';
      },
      onTap: (sx, sy) => {
        const p = POWER_BY_ID[stateRef.current.tool];
        if (p && p.kind === 'tap') {
          applyAt(sx, sy);
          r.handPress = PRESS_SECONDS; // the finger presses on the hover hand (mouse only: touch shows none)
        } else selectAt(sx, sy);
      },
      onLongPress: (sx, sy) => selectAt(sx, sy),
      onPaint: (sx, sy, first) => {
        const st = stateRef.current;
        const p = POWER_BY_ID[st.tool];
        if (!p) return;
        const [tx, ty] = r.cam.screenToTile(sx, sy);
        const key = ty * sim.w.map.w + tx;
        if (first) {
          undo.begin();
          stateRef.current.lastPaint = -1;
        }
        if (!p.continuous && key === stateRef.current.lastPaint) return;
        stateRef.current.lastPaint = key;
        applyAt(sx, sy);
      },
      onStrokeEnd: (cancelled) => {
        undo.end();
        if (cancelled) undo.undo(sim); // undo re-derives rivers itself
        else endStroke(sim, stateRef.current.tool);
      },
      onHover: (sx, sy, visible, fine = false) => {
        const [tx, ty] = r.cam.screenToTile(sx, sy);
        // the ring's radius and visibility: one rule shared with a tool switch (handPose.ts brushRingFor)
        const ring = brushRingFor(stateRef.current.tool, stateRef.current.brushSize, visible);
        r.brush = { x: tx, y: ty, r: ring.r, color: ring.color, visible: ring.visible };
        // god hand task 2: every tool shows the hand on a mouse (touch never does); the pose and ring are the tool's
        const hh = hoverHand(stateRef.current.tool, stateRef.current.brushSize, visible, fine);
        r.hand = { x: tx, y: ty, visible: hh.visible, pose: hh.pose, ring: hh.ring };
      },
      onCamera: (panned) => { if (panned) setFollowing(null); }, // dragging the map stops following; zooming does not
    });
    let stripShownAt = -Infinity;
    const unsub = sim.onEvent((e) => {
      // a world-level story appears as a post in its own medium, paced so the strip is not always on (newsStrip.ts)
      const now = performance.now();
      if (stripAccepts(e, now, stripShownAt)) { stripShownAt = now; setTicker(postFor(sim, e)); }
      if (e.importance >= 4) sound.play('event');
    });
    let last = performance.now();
    let uiTimer = 0;
    let raf = 0;
    let saveTimer = 0;
    let faulted = false;
    // Graphics quality, Auto: the guard reads the renderer's own frame time (not the presented rAF interval)
    const guard = new QualityGuard(BUDGET_MS[deviceClass(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches)]);
    // a draw that throws is reported once; the HUD and autosave below it keep running
    const drawSafely = frameGuard((err) => {
      toast(`The map could not be drawn (${err instanceof Error ? err.message : String(err)}). The world keeps running and autosaving.`, true);
      console.error(err);
    });
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      try {
        if (!faulted) sim.advance(dt * 1000, SPEEDS[st.speed], 9);
      } catch (err) {
        // never freeze silently, and never autosave a world in an inconsistent state
        faulted = true;
        st.speed = 0;
        setSpeed(0);
        toast(`The simulation stopped on an error and was paused (${err instanceof Error ? err.message : String(err)}). Your autosaves are untouched.`, true);
        console.error(err);
      }
      // round 9: follow camera
      const f = followRef.current;
      if (f) {
        const pos = favoritePosition(sim.w, { kind: f.kind as Favorite['kind'], id: f.id, label: '' });
        if (!pos) setFollowing(null);
        else {
          const k = Math.min(1, dt * 6);
          r.cam.x += ((pos.x + 0.5) * TILE - r.cam.x) * k;
          r.cam.y += ((pos.y + 0.5) * TILE - r.cam.y) * k;
        }
      }
      // quality ticks only while the game runs and the tab is visible: a pause or a hidden tab is not over or under budget
      const mode = qualityRef.current;
      if (shouldTick(mode, st.speed, document.visibilityState === 'visible')) r.quality = guard.tick(performance.now(), r.stats.p95());
      else {
        guard.idle();
        r.quality = mode === 'auto' ? guard.level : mode;
      }
      // the loop is rescheduled even when a frame throws, so the game never freezes
      try {
        drawSafely(() => r.frame(dt));
      } finally {
        raf = requestAnimationFrame(loop);
      }
      uiTimer += dt;
      if (uiTimer > 0.25) {
        uiTimer = 0;
        setUi((x) => x + 1);
      }
      saveTimer += dt;
      if (!faulted && prefs.autosaveMinutes > 0 && saveTimer > prefs.autosaveMinutes * 60 && store.available && st.speed > 0) {
        saveTimer = 0;
        sim.syncRng();
        store.autosave(sim.w, r.thumbnail()).catch((e) => toast(`Autosave did not complete. ${e instanceof Error ? e.message : String(e)}`, true));
      }
    };
    // the first frame waits for the sprite overrides, for at most 2 s (code sprites stand in for any still loading)
    let alive = true;
    void within(getAtlas().overridesReady, 2000).then(() => {
      if (alive) raf = requestAnimationFrame(loop);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      input.dispose();
      unsub();
      window.removeEventListener('resize', resize);
      hudObserver?.disconnect();
      dockObserver?.disconnect();
      document.documentElement.style.removeProperty('--dock-h');
      window.removeEventListener('orientationchange', resize);
      setCarriedView({ world: worldKey(sim.w.meta), x: r.cam.x, y: r.cam.y, zoom: r.cam.zoom, backend });
      gl?.dispose();
    };
  }, [sim, backend]);

  // the GL context goes with its backend (a switch or an unmount); a new sim keeps the canvas, so keeps the context
  useEffect(() => {
    const el = backend === 'webgl' ? glRef.current : null;
    return () => loseGL(el);
  }, [backend]);

  useEffect(() => {
    if (renderer.current) renderer.current.showLabels = prefs.labels;
  }, [prefs.labels]);
  useEffect(() => {
    if (renderer.current) renderer.current.handColour = prefs.hand;
  }, [prefs.hand, sim]);

  // reduce motion (setting or OS): the map's ambient animation slows to a crawl, people and traffic stop
  useEffect(() => {
    const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    const apply = () => { if (renderer.current) renderer.current.reduceMotion = prefs.reduceMotion || !!mq?.matches; };
    apply();
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [prefs.reduceMotion, sim]);

  // ticker auto-hide
  useEffect(() => {
    if (!ticker) return;
    const t = setTimeout(() => setTicker(null), stripMs(`${ticker.headline ?? ''} ${ticker.text}`));
    return () => clearTimeout(t);
  }, [ticker]);

  // scenario objectives (checked a few times per second via UI refresh)
  useEffect(() => {
    for (const o of objectives) {
      if (!objectivesDone.includes(o.id) && o.check(sim)) {
        setObjectivesDone((d) => [...d, o.id]);
        toast(`Objective met: ${o.label}`);
      }
    }
  });

  /** Select from a panel: the inspector, the map outline and the nation focus all follow. */
  const select = (s: Selection | null) => {
    setSelection(s);
    const r = renderer.current;
    if (!r) return;
    r.selection = s && s.kind !== 'tile' && s.kind !== 'civ' ? { kind: s.kind, id: s.id } : null;
    if (s?.kind === 'civ') r.overlay.focusCiv = s.id;
  };

  const focusOn = (x: number, y: number, zoomIn = true) => {
    const r = renderer.current;
    if (!r || x < 0) return;
    setFollowing(null); // a jump elsewhere ends following, or the camera would drift straight back
    r.cam.x = (x + 0.5) * TILE;
    r.cam.y = (y + 0.5) * TILE;
    if (zoomIn) r.cam.zoom = Math.max(r.cam.zoom, 2.2);
    r.highlight = { x, y, t: 3 };
  };

  const r = renderer.current;
  const pickTool = (id: string) => {
    setTool(id);
    // a keyboard or dock switch moves no pointer: the hand and the brush ring keep the pointer's hover state and take the new
    // tool's pose, radius and visibility at once (the same rule onHover uses)
    if (r) {
      const hh = handFor(id, stateRef.current.brushSize);
      r.hand.pose = hh.pose;
      r.hand.ring = hh.ring;
      const ring = brushRingFor(id, stateRef.current.brushSize, r.hand.visible);
      r.brush.r = ring.r;
      r.brush.color = ring.color;
      r.brush.visible = ring.visible;
    }
  };

  return (
    <div>
      {backend === 'webgl' && <canvas key="gl" ref={glRef} class="canvas gl" aria-hidden="true" />}
      {/* keyed on the backend: a 2D context's alpha is fixed when it is created, so a switch needs a new canvas */}
      <canvas key={backend} ref={canvasRef} class="canvas" aria-label="World map" />
      <TopBar sim={sim} speed={speed} setSpeed={setSpeed} openSheet={(s) => setSheet(sheet === s ? 'none' : s)} sheet={sheet} objectives={objectives} done={objectivesDone} />
      {prefs.showFps && <FrameReadout renderer={renderer} mode={prefs.quality} />}
      {/* no headline over the map while a power is in hand: a tap meant for the map opened the feed (it is all in the feed) */}
      {ticker && prefs.newspaper && sheet !== 'feed' && tool === 'inspect' && (
        <div class="ticker feed-strip" role="status" onClick={() => { focusOn(ticker.x, ticker.y, false); setSheet('feed'); }}>
          <PostCard post={{ ...ticker, replies: ticker.replies.slice(0, 1) }} sim={sim} focus={(x, y) => focusOn(x, y)} />
        </div>
      )}
      {powerSetOf(sim.w.meta.settings) === 'none' ? (
        <div class="observer-badge" role="status">Observer mode: history unfolds on its own (no god powers)</div>
      ) : (
      <Dock
        settings={sim.w.meta.settings}
        noPeople={sim.w.civs.size === 0 && sim.w.bands.size === 0}
        tool={tool}
        setTool={pickTool}
        brushSize={brushSize}
        setBrushSize={setBrushSize}
        openLaws={() => setSheet('laws')}
        canUndo={undo.canUndo}
        placing={placing}
        setPlacing={setPlacing}
        placed={placed}
        onUndo={() => {
          if (undo.undo(sim)) {
            toast('Undid the last terrain edit');
          }
        }}
      />
      )}
      <div class="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} class={'toast' + (t.warn ? ' warn' : '')}>
            {t.text}
          </div>
        ))}
      </div>
      {sheet === 'inspect' && selection && <Inspector sim={sim} sel={selection} setSel={select} close={() => { setSheet('none'); if (r) r.selection = null; }} focus={focusOn} follow={setFollowing} following={following} />}
      {sheet === 'history' && <HistoryPanel sim={sim} close={() => setSheet('none')} focus={focusOn} selectedCiv={selection?.kind === 'civ' ? selection.id : 0} openCiv={(id) => { setSelection({ kind: 'civ', id }); setSheet('inspect'); }} />}
      {sheet === 'stats' && <StatsPanel sim={sim} close={() => setSheet('none')} />}
      {sheet === 'feed' && <FeedPanel sim={sim} close={() => setSheet('none')} focus={focusOn} selectedCiv={selection?.kind === 'civ' ? selection.id : 0} />}
      {sheet === 'laws' && <LawsPanel sim={sim} close={() => setSheet('none')} />}
      {sheet === 'overlays' && r && <OverlayPanel renderer={r} close={() => setSheet('none')} />}
      {sheet === 'civs' && <CivListPanel sim={sim} close={() => setSheet('none')} open={(id) => { setSelection({ kind: 'civ', id }); setSheet('inspect'); const civ = sim.w.civs.get(id); const cap = civ ? sim.w.settlements.get(civ.capital) : undefined; if (cap) focusOn(cap.x, cap.y, false); }} />}
      {sheet === 'menu' && r && <MenuPanel sim={sim} renderer={r} close={() => setSheet('none')} exit={exit} toast={toast} replaceSim={replaceSim} openFavorite={(f) => { const pos = favoritePosition(sim.w, f); if (pos) focusOn(pos.x, pos.y); select({ kind: f.kind, id: f.id }); setSheet('inspect'); }} />}
      {tutorial && (
        <Tutorial
          set={powerSetOf(sim.w.meta.settings)}
          done={() => {
            setTutorial(false);
            prefs.tutorialSeen = true;
            savePrefs(prefs);
          }}
        />
      )}
      {/* the placing panel has its own line */}
      {tool !== 'inspect' && POWER_BY_ID[tool] && !showsPersonPicker(tool) && (
        <div class="hint" style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: 'calc(var(--dock-h, 142px) + 8px)', zIndex: 11 }}>
          {POWER_BY_ID[tool].kind === 'brush' ? 'Drag with one finger to paint · two fingers move the map' : 'Tap the map to use · drag to move'}
        </div>
      )}
      <span hidden>
        <Icon id="ico.info" size={1} />
      </span>
    </div>
  );
}

/** Find the most relevant entity at a tile. */
export function pickEntity(sim: Simulation, tx: number, ty: number): Selection | null {
  const w = sim.w;
  const m = w.map;
  if (!m.inBounds(tx, ty)) return null;
  for (const a of w.armies.values()) if ((a.x - tx - 0.5) ** 2 + (a.y - ty - 0.5) ** 2 < 1.5) return { kind: 'army', id: a.id };
  for (const b of w.bands.values()) if ((b.x - tx - 0.5) ** 2 + (b.y - ty - 0.5) ** 2 < 2) return { kind: 'band', id: b.id };
  const sid = m.settle[m.idx(tx, ty)];
  if (sid && w.settlements.has(sid)) return { kind: 'settlement', id: sid };
  for (const h of w.herds.values()) if ((h.x - tx - 0.5) ** 2 + (h.y - ty - 0.5) ** 2 < 1.2) return { kind: 'herd', id: h.id };
  return { kind: 'tile', id: m.idx(tx, ty) };
}

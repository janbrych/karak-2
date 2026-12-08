/**
 * Zvuky a hudba (krok 5.11) – všechno se generuje v prohlížeči přes Web Audio API,
 * žádné zvukové soubory se nestahují (žádná licence, nulová velikost).
 *
 * Prohlížeč pustí zvuk až po první akci uživatele (klik / klávesa) – `unlock()` se volá z posluchače v `main.tsx`.
 */

export type Sfx =
  | "click" | "step" | "reveal" | "dice" | "hit" | "monster" | "win" | "loss" | "draw"
  | "chest" | "pickup" | "spell" | "burn" | "spore" | "turn" | "fall" | "victory" | "defeat";

const PREFS = "sezeru.zvuk";
/** `volume` 0–1 – celková hlasitost (vylepšení 10). */
type Prefs = { sfx: boolean; music: boolean; volume: number };

function loadPrefs(): Prefs {
  try { return { sfx: true, music: true, volume: 1, ...JSON.parse(localStorage.getItem(PREFS) ?? "{}") }; }
  catch { return { sfx: true, music: true, volume: 1 }; }
}

let ctx: AudioContext | null = null;
let master: GainNode, sfxBus: GainNode, musicBus: GainNode;
let prefs = loadPrefs();
let noiseBuf: AudioBuffer | null = null;
const listeners = new Set<() => void>();
const MASTER = 0.7; // hlasitost při posuvníku na maximu

export const soundPrefs = () => prefs;
export function onPrefs(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function setPrefs(p: Partial<Prefs>) {
  prefs = { ...prefs, ...p };
  localStorage.setItem(PREFS, JSON.stringify(prefs));
  if (ctx) {
    master.gain.setTargetAtTime(MASTER * prefs.volume, ctx.currentTime, 0.05);
    sfxBus.gain.setTargetAtTime(prefs.sfx ? 1 : 0, ctx.currentTime, 0.05);
    musicBus.gain.setTargetAtTime(prefs.music ? 0.55 : 0, ctx.currentTime, 0.4);
    if (prefs.music) music.start();
  }
  listeners.forEach((f) => f());
}

/** Vytvoří AudioContext – jde jen po akci uživatele. */
export function unlock() {
  if (ctx) { if (ctx.state === "suspended") void ctx.resume(); return; }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = MASTER * prefs.volume;
  const comp = ctx.createDynamicsCompressor(); // ať se souběžné zvuky nepřebíjejí
  master.connect(comp).connect(ctx.destination);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = prefs.sfx ? 1 : 0;
  sfxBus.connect(master);
  musicBus = ctx.createGain();
  musicBus.gain.value = prefs.music ? 0.55 : 0;
  musicBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (prefs.music) music.start();
}

// ------------------------------------------------------------------ stavebnice zvuků

/** Tón s obálkou (rychlý náběh, exponenciální dozvuk). */
function tone(freq: number, t: number, dur: number, opts: { type?: OscillatorType; vol?: number; slide?: number; bus?: AudioNode } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = opts.type ?? "sine";
  o.frequency.setValueAtTime(freq, t);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * opts.slide), t + dur);
  const v = opts.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(opts.bus ?? sfxBus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Šum přes filtr – kroky, kámen, oheň, kostky. */
function noise(t: number, dur: number, opts: { freq?: number; q?: number; type?: BiquadFilterType; vol?: number; sweep?: number; bus?: AudioNode } = {}) {
  if (!ctx || !noiseBuf) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = opts.type ?? "bandpass";
  f.frequency.setValueAtTime(opts.freq ?? 1200, t);
  if (opts.sweep) f.frequency.exponentialRampToValueAtTime(opts.sweep, t + dur);
  f.Q.value = opts.q ?? 1;
  const g = ctx.createGain();
  const v = opts.vol ?? 0.3;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(opts.bus ?? sfxBus);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

const PENTA = [0, 3, 5, 7, 10]; // moll pentatonika – tajemná, nikdy neladí falešně
const note = (base: number, step: number) => base * 2 ** ((PENTA[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

const RECIPES: Record<Sfx, (t: number) => void> = {
  click: (t) => tone(1400, t, 0.04, { type: "triangle", vol: 0.08 }),
  step: (t) => { noise(t, 0.09, { freq: 300, q: 0.8, vol: 0.18 }); noise(t + 0.22, 0.08, { freq: 260, q: 0.8, vol: 0.14 }); },
  reveal: (t) => {
    // kamenné sloupky vyjíždějí: řada cvaků od hlubokých k vyšším
    for (let i = 0; i < 9; i++) noise(t + i * 0.045 + Math.random() * 0.02, 0.06, { freq: 500 + i * 120, q: 4, vol: 0.12 });
    tone(110, t, 0.5, { type: "triangle", vol: 0.12, slide: 0.7 });
  },
  dice: (t) => {
    // kutálení: náhodné cvaky, pak dva dopady (sedí na ROLL_TIME 1,35 s)
    for (let i = 0; i < 14; i++) { const k = i / 14; noise(t + k * k * 1.1 + Math.random() * 0.03, 0.03, { freq: 2200 + Math.random() * 1500, q: 6, vol: 0.14 * (1 - k * 0.5) }); }
    noise(t + 1.2, 0.07, { freq: 900, q: 3, vol: 0.22 });
    noise(t + 1.32, 0.06, { freq: 1100, q: 3, vol: 0.18 });
  },
  hit: (t) => { tone(160, t, 0.25, { type: "square", vol: 0.12, slide: 0.4 }); noise(t, 0.15, { freq: 700, q: 0.7, vol: 0.25 }); },
  monster: (t) => {
    tone(70, t, 0.9, { type: "sawtooth", vol: 0.12, slide: 0.8 });
    tone(73, t + 0.05, 0.9, { type: "sawtooth", vol: 0.1, slide: 0.75 });
    noise(t, 0.8, { freq: 400, q: 2, vol: 0.12, sweep: 150 });
  },
  win: (t) => [0, 2, 4, 5].forEach((s, i) => tone(note(392, s + 5), t + i * 0.09, 0.4, { type: "triangle", vol: 0.16 })),
  draw: (t) => { tone(330, t, 0.25, { type: "triangle", vol: 0.12 }); tone(311, t + 0.15, 0.35, { type: "triangle", vol: 0.12 }); },
  loss: (t) => [3, 2, 0].forEach((s, i) => tone(note(196, s), t + i * 0.14, 0.45, { type: "sawtooth", vol: 0.08 })),
  chest: (t) => {
    noise(t, 0.35, { freq: 500, q: 8, vol: 0.12, sweep: 900 }); // vrznutí víka
    [0, 2, 4, 7].forEach((s, i) => tone(note(784, s), t + 0.3 + i * 0.07, 0.6, { vol: 0.1 }));
  },
  pickup: (t) => { tone(880, t, 0.15, { type: "triangle", vol: 0.12 }); tone(1320, t + 0.07, 0.25, { type: "triangle", vol: 0.1 }); },
  spell: (t) => { for (let i = 0; i < 8; i++) tone(note(660, i * 2), t + i * 0.04, 0.5, { vol: 0.06 }); noise(t, 0.6, { freq: 4000, q: 2, vol: 0.05, sweep: 8000 }); },
  burn: (t) => { noise(t, 0.9, { type: "lowpass", freq: 600, vol: 0.25, sweep: 2500 }); noise(t + 0.1, 0.7, { freq: 3000, q: 1, vol: 0.06 }); },
  spore: (t) => { tone(220, t, 1.2, { vol: 0.08, slide: 0.94 }); tone(233, t, 1.2, { vol: 0.07, slide: 0.94 }); noise(t, 1, { freq: 2500, q: 10, vol: 0.04, sweep: 1200 }); },
  turn: (t) => { tone(note(523, 0), t, 0.35, { type: "triangle", vol: 0.14 }); tone(note(523, 2), t + 0.12, 0.5, { type: "triangle", vol: 0.14 }); },
  fall: (t) => { tone(300, t, 1, { type: "triangle", vol: 0.14, slide: 0.25 }); noise(t + 0.8, 0.2, { freq: 200, vol: 0.2 }); },
  victory: (t) => [0, 2, 4, 5, 7, 9].forEach((s, i) => tone(note(392, s + 5), t + i * 0.13, 0.9, { type: "triangle", vol: 0.14 })),
  defeat: (t) => [4, 3, 1, 0, -2].forEach((s, i) => tone(note(196, s), t + i * 0.3, 1.1, { type: "sawtooth", vol: 0.07 })),
};

/** Zahraje zvuk (volitelně se zpožděním v sekundách). Bez povoleného zvuku nedělá nic. */
export function play(sfx: Sfx, delay = 0) {
  if (!ctx || !prefs.sfx) return;
  RECIPES[sfx](ctx.currentTime + delay);
}

// ------------------------------------------------------------------ hudba: tichý ambient

/**
 * Hudba na pozadí: hluboký dron (dva rozladěné oscilátory přes pomalu dýchající filtr), vítr ze šumu
 * a občas zvon z moll pentatoniky. Nikdy se neopakuje stejně.
 */
const music = (() => {
  let running = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  function start() {
    if (!ctx || running) return;
    running = true;
    const t = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 380;
    filter.Q.value = 3;
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start(t);
    const drone = ctx.createGain();
    drone.gain.setValueAtTime(0.0001, t);
    drone.gain.exponentialRampToValueAtTime(0.12, t + 4);
    filter.connect(drone).connect(musicBus);
    for (const [f, type] of [[55, "sawtooth"], [55.4, "sawtooth"], [82.4, "triangle"]] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.connect(filter);
      o.start(t);
    }
    // vítr
    if (noiseBuf) {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf;
      s.loop = true;
      const wf = ctx.createBiquadFilter();
      wf.type = "bandpass";
      wf.frequency.value = 500;
      wf.Q.value = 0.6;
      const wl = ctx.createOscillator();
      const wlg = ctx.createGain();
      wl.frequency.value = 0.08;
      wlg.gain.value = 300;
      wl.connect(wlg).connect(wf.frequency);
      wl.start(t);
      const wg = ctx.createGain();
      wg.gain.value = 0.035;
      s.connect(wf).connect(wg).connect(musicBus);
      s.start(t);
    }
    bells();
  }
  function bells() {
    if (!ctx) return;
    const t = ctx.currentTime + 0.1;
    const base = 220;
    const n = 1 + Math.floor(Math.random() * 3);
    let step = Math.floor(Math.random() * 7);
    for (let i = 0; i < n; i++) {
      tone(note(base, step), t + i * 0.9, 3.5, { vol: 0.05, bus: musicBus });
      tone(note(base, step) * 2.01, t + i * 0.9, 2, { vol: 0.012, bus: musicBus }); // kovový podtón
      step += [-2, -1, 1, 2][Math.floor(Math.random() * 4)];
    }
    timer = setTimeout(bells, 6000 + Math.random() * 9000);
  }
  return { start, stop: () => { if (timer) clearTimeout(timer); } };
})();

import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal, flushSync } from 'react-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { AnimatePresence, motion } from 'motion/react';
import figureUrl from './assets/figure.json?url';
import guideUrl from './assets/guide.bin?url';
import soundUrl from './assets/soundtrack.mp3';
import portrait from './assets/portrait.webp';
import stillDark from './assets/still-dark.webp';
import stillLight from './assets/still-light.webp';
import circleUrl from './assets/profile-circle.webp';
import worldUrl from './assets/world.webp';
import citiesUrl from './assets/cities.bin?url';
import instagram from './assets/icons/instagram.svg';
import github from './assets/icons/github.svg';
import discord from './assets/icons/discord.svg';

gsap.registerPlugin(ScrollTrigger);

/* This file runs twice: once while the site is built, to write every word into the HTML (vite.config.js), and then in the browser. The first time there is no window. */
const BROWSER = typeof window !== 'undefined', SEARCH = BROWSER ? location.search : '';
const media = (q) => (BROWSER ? window.matchMedia(q) : { matches: false });
const REDUCED = media('(prefers-reduced-motion: reduce)').matches;
const FINE = media('(hover: hover) and (pointer: fine)').matches;
/* How much this device is asked to do: low, mid or high. ?perf=low, mid or high sets it by hand, and high then never gives anything up. low also makes the glass solid (index.css). */
const ASKED = /[?&]perf=(low|mid|high)/.exec(SEARCH)?.[1], PERF = ASKED || (BROWSER && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || navigator.connection?.saveData) ? 'low' : FINE ? 'high' : 'mid');
if (BROWSER) document.documentElement.dataset.perf = PERF;
/* One way of moving for everything that Motion moves: a quick spring for what you press, a soft one for what is large, and fades(seconds, wait) for what only appears or goes.
   GSAP moves everything that hangs on the scroll, and never the same thing. The curve for CSS is --arrive in index.css. */
const spring = (stiffness, damping) => (REDUCED ? { duration: 0 } : { type: 'spring', stiffness, damping }), SPRING = spring(380, 34), SOFT = spring(210, 27);
const fades = (duration = 0.2, delay = 0) => (REDUCED ? { duration: 0 } : { duration, delay });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* What the cursor, the background and (later) every section tell each other. */
const world = {
  x: 0, y: 0, seen: false, moved: 0, speed: 0,       // pointer, in px
  section: 0, inside: 0,                             // 2.4 = 40% of the way from section 2 to 3
  step: 0,                                           // in Now: 1.5 = halfway from the second orbit to the third
  trip: { x: 0, d: 0, bend: 0.019, front: -1, edge: 0 },      // in Journey: where you are (1.5 = the first year), years travelled, how the road bends, how far ahead it is laid, 1 = at the edge of the world
  city: { x: 0, hour: 12, tones: [0, 1, 0, 0], sun: [0, 0, 0.1], moon: -1, word: 0, grow: 0, floors: 2, now: false, cam: { x: 0, y: 0, z: 1 } },   // in Noida: how far through the day, its hour, how much night, day, dawn and gold there is, where the sun or moon stands, the camera
  sun: { off: 0, held: false, x: 0 },                // the hand that moves the sun there: by how many hours, and where it is, in px
  arc: { x: 0, cam: 0, gx: -1, zoom: 1, yaw: 0, pitch: 0, bow: 0, clap: 0, pace: 0, work: [0, 0, 0, 0, 0, 0, 0] },      // in Principles: see arcIn. pace: how fast the guide walks there
  put: { v: 0, lean: [0, 0] },                       // the stone that is out of line: 1 = the visitor has put it right; and how far the pointer leans the camera
  map: { x: 0, look: [0, 0], zoom: 1, tilt: 1, curl: 0, spin: 0, fold: 1, at: [0, 0], walk: 0, pace: 0, stand: [0, 0, 0], away: 0, yaw: 0, dent: [0, 0, 0, 1], sewn: 0 },       // in Where to next: see mapIn. spin and pace are kept up while it is on the screen.
  globe: { held: false, dx: 0, v: 0 },               // the hand that spins it
  roll: 0,                                           // in Photos: 2.5 = the third photo is right in front of you
  shots: null,                                       // the places on the page where the photos come together: elements
  now: { x: 0, g: 0, un: 0, line: 0, still: 0, held: false, dx: 0, v: 0 },        // in Now: which orbit is out (0 to 4), how far the ring has tilted into the orbits, how far they have unrolled into the line of Hell yeah, where the words are, and the hand that spins them
  mood: { x: 0, loud: 0, noise: 0, calm: 0, twist: 0, lit: [0, 0, 0], edge: 0 },        // in Hell yeah: how far through it is (0 to 3), and what the line is doing. twist: three strands have become one; lit: which of them glow; edge: how far it has become the top of the first photo
  yeah: null,                                        // where the guide stands there, in px: { end, damn }
  wind: 0,                                           // scroll speed
  rings: [],                                         // ripples: { x, y, t, power }
  playing: false,                                    // the soundtrack is on
  beat: 0,                                           // how loud the low notes are, 0 when silent
  count: 0,                                          // beats since the soundtrack began
  show: null,                                        // the thing on Home that the guide points at: an element
  touched: 0,                                        // when the visitor last did anything
  foot: null,                                        // where the guide stands: { x, y } in px
  look: null,                                        // the photo being looked at and its four colours: { box, story, tones }
  cut: false,                                        // the theme is changing at the waterline: no fading
  swell: 0,                                          // the push the background feels as the page fills
  real: 1,                                           // how much of the figure on Home is still a photo
  glass: 1,                                          // how much of the mirror is still there; it comes apart into grains as it goes to 0
  open: 0,                                           // the mirror on Home: 0 = the small round one, 1 = it fills the page and you are inside it
  veil: 0,                                           // how far the picture in it steps back behind the words
  read: 0,                                           // which of the four big lines is being read, 0 to 3
  end: { x: -1, hill: null, stars: [], hers: null, quiet: null, calm: null, names: null, over: -1, look: null, sent: 0, hop: 0 },      // in Contact: how far through it is; in px: the top of the hill, the five stars (x, y, size, light), your name, and the small texts the dust and the sky keep clear of; which link is pointed at and where; 0 to 1 while a hello is on its way
  call: null,                                        // the icon the dust flies to: { el, power }
  say: null,                                         // say(text): he says something
  lost: false,                                       // the world map could not be loaded
  plain: false,                                      // no particles on this device: the last letter is solid
  flat: false,                                       // this device draws no 3D at all: three.js stays unloaded, the guide stays away
  mirror: null,                                      // the round photo: { el, wet }, wet = where something touched it
  sing: null,                                        // the music pulls the letters of the name up: 1 = not at all
  pat: null,                                         // the guide pats the letter: { x, y, h, t }
  word: null,                                        // the letter made of dust: { el, em, spots, solid }
  pour: null,                                        // pour({ x, y }) changes the theme
  opened: false, skip: false, glance: null,                       // a photo is open; the next step back in the browser's history was only to close it; glance() looks again at what is under the pointer
  turn: null, hold: null,                            // turn(3) scrolls to the fourth photo; hold(true) keeps the page where it is
  go: null,                                          // go('noida') scrolls there
};
/* What only a browser can draw or work: left out of the HTML that is written while the site is built, and there from the first moment after. `hold` keeps its place until then. */
const never = () => () => {}, useBrowser = () => useSyncExternalStore(never, () => true, () => false);
const Later = ({ hold = null, children }) => (useBrowser() ? children : hold);
export const ripple = (x, y, power = 1) => {
  world.rings.unshift({ x, y, t: performance.now() / 1000, power });
  world.rings.length = Math.min(world.rings.length, 3);
};

/* ---------------------------------------------------------------------------
   The way in. There is no loading screen: the page starts as loose dust, the
   same state it falls into when nobody moves. As the real files arrive, the
   dust writes the name letter by letter and stops at the last one, which stays
   unfinished. Then everything gathers around it, and that is already the hero.
   Scrolling, pressing or typing hurries it along; a second visit skips it.
--------------------------------------------------------------------------- */
const ALWAYS = SEARCH.includes('intro');              // it plays once a visit; ?intro plays it on every reload
const PATIENCE = 5;                                   // seconds: whatever has not arrived by then is not waited for
const PARTS = { name: 0.15, figure: 0.27, photo: 0.12, mirror: 0.1, guide: 0.36 };        // what is being loaded, and its share
const intro = {
  on: BROWSER && document.documentElement.dataset.intro === 'wait',      // decided in index.html, before anything is drawn
  pace: BROWSER && 'again' in document.documentElement.dataset ? 2.2 : 1,  // for someone who has seen it before it is a short one
  got: new Set(), shown: 0, rush: 1,                  // shown follows what has really loaded, 0 to 1
  built: [0, 0, 0, 0], set: [1, 1, 1, 1], last: 1,    // dust in T, a, r, u; how solid each is; dust in the n
  since: Infinity, later: [],                         // seconds since the hero began to gather
  after(seconds, run) { this.since >= seconds ? run() : this.later.push([seconds, run]); },
};
const loaded = (part) => { intro.got.add(part); };
if (intro.on) {
  Object.assign(intro, { since: -1, last: 0, set: [0, 0, 0, 0] });
  const born = performance.now(), hurry = (e) => { if (e.type !== 'keydown' || !e.repeat) intro.rush = 4; }, events = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
  events.forEach((n) => addEventListener(n, hurry, { passive: true }));
  const tick = (time, ms) => {
    const dt = Math.min(ms, 50) / 1000 * intro.pace, waited = (performance.now() - born) / 1000;
    if (scrollY > innerHeight * 0.4 && intro.since < 0) { intro.shown = 1; intro.set.fill(1); }          // the browser brought someone back to where they were
    let goal = waited > PATIENCE || intro.rush > 1 ? 1 : 0; if (!goal) for (const n of intro.got) goal += PARTS[n]; if (!intro.got.has('name') && waited < PATIENCE) goal = 0;
    intro.shown = Math.min(1, Math.max(intro.shown, Math.min(goal + 1e-6, intro.shown + dt / 2.5 * intro.rush)));
    for (let i = 0; i < 4; i++) {
      const was = intro.built[i]; intro.built[i] = clamp((intro.shown - i * 0.17) / 0.32);
      if (was < 1 && intro.built[i] >= 1 && !world.plain) { const b = document.querySelectorAll('[data-slot]')[i]?.getBoundingClientRect(); if (b) ripple(b.left + b.width / 2, b.top + b.height * 0.6, 0.35); }
      if (intro.built[i] >= 1) intro.set[i] = Math.min(1, intro.set[i] + dt / 0.5 * intro.rush);
    }
    intro.last = clamp((intro.shown - 0.68) / 0.32);
    if (intro.since < 0 && intro.shown >= 1) { intro.since = 0; world.touched = performance.now() / 1000; document.documentElement.dataset.intro = 'in'; try { sessionStorage.setItem('came-in', '1'); localStorage.setItem('came-before', '1'); } catch { /* storage is blocked */ } }
    if (intro.since < 0) return;
    intro.since += dt * intro.rush;
    intro.later = intro.later.filter(([s, run]) => { if (intro.since < s) return true; run(); return false; });
    if (intro.since > 5) { intro.on = false; intro.since = Infinity; intro.later.forEach(([, run]) => run()); delete document.documentElement.dataset.intro; gsap.ticker.remove(tick); events.forEach((n) => removeEventListener(n, hurry)); }
  };
  gsap.ticker.add(tick);
}

/* ---------------------------------------------------------------------------
   Sections. `shape` is the formation the particles take, x/y/size where it
   stands on a wide screen, tall where it stands on a phone, glow where light falls. fit: on a phone, half its width fills the screen. low: on a phone on its side.
--------------------------------------------------------------------------- */
const SECTIONS = [
  { id: 'home', x: 0.24, y: -0.035, size: 1.53, tall: [0, 0.3, 1.05], glow: [0.62, 0.42] },
  { id: 'now', x: 0.45, y: 0.06, size: 0.97, tall: [0, 0.16, 0.6], glow: [0.75, 0.5] },
  { id: 'energy', x: 0, y: -0.38, size: 1, tall: [0, 0.38, 0.8], glow: [0.5, 0.7] },
  { id: 'photos', x: 0, y: 0, size: 1, tall: [0, 0, 1], glow: [0.2, 0.3] },
  { id: 'journey', x: 0.3, y: FINE ? 0.12 : 0.2, size: 1, tall: [0, 0.5, 0.8], glow: [0.66, 0.5] },
  { id: 'noida', x: 0, y: FINE ? -0.86 : -0.6, size: FINE ? 0.9 : 0.72, tall: [0, -0.12, 1], fit: 1.12, glow: [0.7, 0.45] },
  { id: 'principles', x: 0, y: FINE ? -0.1 : 0, size: 1, tall: [0, 0.32, 1], fit: 0.93, low: [0, -0.25, 1.46], glow: [0.5, 0.56] },
  { id: 'next', x: 0, y: 0, size: 1, tall: [0, 0, 1], glow: [0.6, 0.62] },
  { id: 'contact', x: 0, y: 0, size: 1, tall: [0, 0, 1], glow: [0.66, 0.5] },
];

/* What has my attention now. Each entry is one orbit; the words in `on` ride along it. Change, add or remove entries here. */
const NOW = [
  { doing: 'rebuilding', line: 'My personal website. Starting fresh, to create something that feels like a personalized experience.', on: ['React', 'Vite', 'Tailwind', 'GSAP', 'ScrollTrigger', 'Lenis'] },
  { doing: 'experimenting', line: 'With AI. Turning ideas into practical products, and building programs that automate work.', on: ['AI-assisted development', 'AI tools', 'automation'] },
  { doing: 'becoming', line: 'More independent, capable and confident, by staying consistent.', on: ['fitness', 'skincare', 'grooming', 'self-discipline', 'learning'] },
  { doing: 'exploring', line: 'Still exploring, because I am way too young.', on: ['new technologies', 'design inspiration', 'automotive culture', 'ideas worth trying'] },
];
/* Journey: the line that opens the road, then the years that stand on it. A year that is over is solid. The year we are in is still being written, so its
   last digit stays dust until New Year. The last line is the year ahead: it rises on the horizon, and the road does not reach it.
   year, title, text, and what it was like (one of SCENES). A new year can do without the last word */
const SCENES = ['horizon', 'rain', 'needles', 'drawing', 'noise', 'light', 'towers'];
const OPENING = 'Life made me grow up early, but curiosity keeps me young.', YEARS = [
  ['2023', 'Learning responsibility.', 'Some lessons arrived quietly, and I wasn’t ready, to be honest. Others changed everything. I was growing faster than I realised.', 'rain'],
  ['2024', 'Curiosity found a direction.', 'Discovered programming, and it felt natural. Responsibilities came too, and with them a chance to show what I can do. I did my best.', 'needles'],
  ['2025', 'Ideas met reality.', 'Stepped into professional work: real projects, real clients, real responsibility.', 'drawing'],
  ['2026', 'Less noise. More intention.', 'Focused on React, Motion, design systems, and products that keep improving after launch. AI automation and programs made my life easier.', 'noise'],
  ['2027', 'Looking forward.', 'The world is evolving, and so am I.', 'light'],
], GAP = 5.2, NEAR = 0.35, LANE = 0.74, THIS_YEAR = new Date().getFullYear(), SCENE = [0, ...YEARS.map(([, , , like], n) => (like ? SCENES.indexOf(like) : n === YEARS.length - 1 ? 5 : 2)), 6];                                // the distance between two years on the road, and how near a year is when you stop at it, half the width of the road
/* Where the road ends: the edge of the world, a long curve far ahead. The road, the horizon and the last year all measure from it. */
const FAR_Z = -2.3, RIM_X = 0.4, EDGE = `
float rimAt(){ return uAspect<.9 ? 0. : ${RIM_X}; } float rimWide(){ return 1.9*uAspect+.6; }
float edge(float x){ x = (x-rimAt())/rimWide(); return -.5-.34*x*x; }`;
/* The city in Noida. Three rows of towers; block() gives the left side, right side and height of one. GX and GY are the size of a window. */
const GX = 0.022, GY = 0.03, SITE = 5, CITY = `
float ch(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
float rowWide(int l){ return l==0 ? ${(8 * GX).toFixed(3)} : l==1 ? .152 : .108; }
vec3 block(int l, float i){
  float w = rowWide(l), x = i*w, r = ch(i*3.+float(l)*97.), s = ch(i*3.+1.+float(l)*97.), t = ch(i*3.+2.+float(l)*97.);
  float under = step(abs(x+w*.5), .9);                                                     // where the word goes, the towers are tall enough and close together
  if (l==0) return vec3(x+(r*(1.-under)>.7?${GX}:0.), x+w-(s*(1.-under)>.75?${2 * GX}:${GX}), i==${SITE}. ? .3 : ${GY}*floor(mix(.24+.5*t, .78+.18*t, under)/${GY}));
  if (l==1) return vec3(x+mix(.012+.02*r, .002, under), x+w-mix(.012+.02*s, .003, under), max(.46+.72*pow(t,1.7), under*(.8+.06*s)));
  return vec3(x+.004*r, x+w-.01-.012*s, .4+.44*t);
}
float rise(int l, float i, float g){ float d = .1*float(l)+.35*ch(i*7.+float(l)); return smoothstep(d, d+.5, g); }`;
/* Principles: an arcade that is built while you walk on it, one arch for each principle, and every arch goes up the way its principle says.
   at: where on the scroll it stands. work: when its stones arrive. walk: when the guide crosses it, on slabs laid just before his step. say: when the words come in and leave. All measured from `at`.
   turn: how the camera gets there: to the side, up or down, and how much closer (or further away). rest: where it may stop, so that nothing is left halfway.
   After the last one the next arch has already begun, in dust. */
const BAY = 2, SPAN_R = 0.74, RING_R = 0.9, CURVE = -0.42, DECK = 0.6, PIVOT = 0.1, SLOW = 5, WAITS = -0.8;                         // from one arch to the next, the arch inside and outside, where it starts to curve, the walkway, what the camera pulls back from, the arch whose last stone takes its time, where the guide waits until he can cross
const CREED = 'Not rules carved in stone. Just what I keep coming back to.', CODA = 'They change a little every time I build something new.', RULES = [
  { title: 'Build before\ncertainty.', text: 'Confidence follows shipping. The first version isn’t there to impress anyone; it only exists so version two can.', at: 1.5, turn: [0.24, 0, 0], work: [-0.9, 0.4], walk: [-0.88, -0.25], say: [-0.3, -0.12, 0.26, 0.4] },
  { title: 'Consistency\nover motivation.', text: 'I’d rather trust small things repeated for years, the quiet kind of work that slowly becomes who I am.', at: 2.5, turn: [0.66, 0, -0.16], work: [-0.66, 0.18], walk: [0, 0.24], say: [-0.3, -0.12, 0.26, 0.4] },
  { title: 'Self-respect\nover applause.', text: 'I’d rather keep a promise to myself than win a moment of approval. Respect built in private doesn’t fade when the room changes.', at: 3.5, turn: [-0.52, -0.06, -0.06], work: [-0.66, -0.12], walk: [-0.3, -0.04], say: [-0.3, -0.12, 0.26, 0.4] },
  { title: 'Support, not\ndependence.', text: 'I want people in my corner, not carrying my weight. Help is welcome. Leaning on it is a habit I’d rather not build.', at: 4.5, turn: [0.34, -0.42, 0.06], work: [-0.72, 0.1], walk: [-0.32, -0.1], say: [0, 0.14, 0.22, 0.36] },
  { title: 'The small details\nare the work.', text: 'Most people won’t notice the spacing, the easing, the one pixel. I will.', at: 5.5, turn: [0.3, 0, 0], work: [-0.86, 0.16], walk: [-0.2, 0.02], say: [-0.2, -0.04, 0.26, 0.4] },
  { title: 'Meaningful,\nslowly.', text: 'I’d rather build something real slowly than pretend I have it figured out.', at: 6.65, turn: [0.5, 0.3, -0.12], work: [-0.66, 0.42], walk: [-0.05, 0.12], say: [-0.3, -0.12, 0.34, 0.46] },
], CODA_AT = 8.5, BEATS = 9, ARC_RESTS = [[-1, 0.62], ...RULES.map((r) => [r.at + r.say[1], r.at + r.say[2]]), [5.1, 5.19], [7.56, 7.72], [CODA_AT - 0.14, BEATS + 1]];
/* Everything the arcade needs to know, from how far you have scrolled: where the camera is, how close, how far each arch has got, and where the guide walks. */
function arcIn(x, W, H) {
  const tall = W / H < 0.9, bump = (a, b) => Math.sin(Math.PI * ease(x, a, b)); let cam = tall ? -0.3 : -0.45, gx = -1, zoom = 1;
  cam -= cam * ease(x, 0.62, 1.2);
  RULES.forEach(({ at, walk }, n) => { gx += (n ? (n === SLOW ? 0.32 : -WAITS) : 1) * ease(x, at + walk[0], at + walk[1]); if (!n) return; cam += BAY * ease(x, at - 0.88, at - 0.32); gx += (BAY + WAITS) * ease(x, at - 0.94, at - 0.36); zoom -= 0.1 * bump(at - 0.88, at - 0.32); });
  const away = clamp((x - 7.12) / 1.16), back = ease(away, 0, 0.46) * (1 - ease(away, 0.6, 1));                      // before the last arch the camera steps back, and you see all of it
  cam += BAY * ease(away, 0.3, 1) - (tall ? 1.7 : 2.9) * back; gx += 1.84 * ease(x, 7.1, 8.05); zoom *= (tall ? 0.3 : 0.35) ** back;
  // the camera: it turns until you look back along everything that stands already, looks up, looks down, or goes up close to the one stone that is not quite right
  let yaw = 0, pitch = 0; RULES.forEach(({ at, turn: [a, b, c] }, n) => { const last = RULES[n - 1], on = bump(last ? Math.max(at - 0.9, last.at + last.say[2] - 0.03) : at - 0.9, at - 0.14); yaw += a * on; pitch += b * on; zoom *= 1 + c * on; });
  const d = RULES[4].at, close = REDUCED ? 0 : ease(x, d - 0.66, d - 0.44) * (1 - ease(x, d - 0.3, d - 0.08)); cam += (tall ? 0.42 : 0.4) * close; zoom *= 1 + (tall ? 0.9 : 1.15) * close; yaw -= 0.16 * close;
  yaw += (tall ? 0.5 : 0.74) * back; pitch += 0.1 * back;
  const v = x - RULES[2].at;
  return { x, cam, gx, zoom, yaw, pitch, bow: 0.11 * Math.max(0, 1 - zoom), clap: ease(v, -0.5, -0.3) * (1 - ease(v, -0.02, 0.16)), work: [...RULES.map((r) => (REDUCED ? +(x >= r.at) : clamp((x - r.at - r.work[0]) / (r.work[1] - r.work[0])))), REDUCED ? +(x >= CODA_AT) : clamp((x - 7.5) / 0.7)] };
}
/* A point of the arcade, as the camera sees it. The same as eye() in the shaders. */
const inArc = (x, y, z = 0) => {
  const { cam, zoom, bow, yaw, pitch } = world.arc; let X = (x - cam) * zoom, Y = (y - PIVOT) * zoom - bow * X * X, Z = (z + 0.3) * zoom;
  [X, Z] = [X * Math.cos(yaw) - Z * Math.sin(yaw), Z * Math.cos(yaw) + X * Math.sin(yaw)]; [Y, Z] = [Y * Math.cos(pitch) - Z * Math.sin(pitch), Z * Math.cos(pitch) + Y * Math.sin(pitch)]; return [X, Y + PIVOT, Z - 0.3 * zoom];
};
const EYE = `
uniform vec2 uEye;                   // Principles: how far the camera has turned to the side, and up or down
vec3 eye(vec3 p){
  p = vec3((p.x-uArc.x)*uArc.y, (p.y-${PIVOT})*uArc.y, (p.z+.3)*uArc.y); p.y -= uArc.z*p.x*p.x; vec2 c = cos(uEye), s = sin(uEye);
  p.xz = vec2(p.x*c.x-p.z*s.x, p.z*c.x+p.x*s.x); p.yz = vec2(p.y*c.y-p.z*s.y, p.z*c.y+p.y*s.y); return vec3(p.x, p.y+${PIVOT}, p.z-.3*uArc.y);
}`;
/* Where to next: a paper map of the world. Only the part that has been walked is drawn; the rest is dust. At first the road could go anywhere. He walks it, leaves marks in the paper, passes the edge of what is known, and there the map goes on under his feet.
   At the end the paper closes into a globe, is sewn together, and the road runs on: it leaves the globe and writes the "&" of Contact.
   The words are Tarun's own. say: when they come in and leave, along the scroll. big: set large. rest: set small under it. */
const NEXT = [
  { say: [-0.1, 0.15, 0.78, 0.96], big: 'I’m not entirely sure where the road leads, and that’s part of the excitement.' },
  { say: [1.08, 1.26, 1.86, 2.02], big: 'There’s a lot left to learn out there.', rest: 'We may never be perfect, but that doesn’t mean we should stop trying. We may never reach number one, but we can always strive for it.' },
  { say: [2.12, 2.3, 2.9, 3.06], big: 'I believe in giving things what they deserve, not merely what we feel like giving.', rest: 'Effort, commitment and results should mean something.' },
  { say: [3.16, 3.32, 4.78, 4.92], big: 'I want to keep', huge: true, after: ' learning, exploring, creating,' },
  { say: [5, 5.16, 5.52, 5.66], big: 'experiencing the world and pushing beyond what I currently know.' },
  { say: [5.84, 6.02, 6.6, 6.76], big: 'There’s still so much to discover, so much to build, and so much room to grow.' },
  { say: [7.44, 7.72, 8.5, 8.62], big: 'I’m not done becoming.', last: 'Not even close.' },
], NEXTS = 8.6;
/* The map is cut through the Atlantic, so the road can run east from home to its edge. Everything on it is measured from MID, in radians. GLOBE: how big the globe is.
   ROAD: longitude and latitude. The first part is on the map; after the edge it comes home the other way round, through London and Europe. WALK: where on the scroll he is how far. */
const MID = 153, GLOBE = 0.74, SOUTH = -56, NORTH = 80, rad = (d) => d * Math.PI / 180, ROAD = [[77.4, 28.5], [87, 13], [98, -6], [122, -20], [156, -30], [205, -1], [238, 9], [262, 14], [286, 12], [310, 20], [333, 36], [346, 45.8], [359.9, 51.5], [376, 48.7], [389, 41.5], [405, 36.5], [422, 33], [437.4, 28.5]], EDGE_AT = 10;
const WALK = [[0.72, 0], [2.1, 0.197], [3.1, 0.305], [3.62, 0.354], [4.2, 0.546], [4.7, 0.827], [5.2, 1.045], [7.5, 1.045], [8.45, 1.4]];
const MAP_RESTS = [[-1, 0.62], [1.3, 1.84], [2.34, 2.88], [3.5, 3.74], [4.08, 4.28], [4.58, 4.76], [5.2, 5.5], [6.06, 6.56], [7.78, NEXTS + 1]];      // where the scroll may come to rest
/* How the camera goes along: [where on the scroll, how far it turns, how much flatter it looks over the paper, how much closer it is]. Between two of them it moves without a stop. */
const SHOTS = [[0.62, 0, 0, 1], [1.34, -0.34, 0.02, 1.04], [1.84, -0.24, 0.02, 1.04], [2.36, 0.34, -0.22, 1.14], [2.86, 0.22, -0.22, 1.14], [3.46, -0.3, 0.06, 0.94], [3.74, -0.2, 0.06, 0.94], [4.06, 0.3, 0.06, 0.94], [4.28, 0.22, 0.06, 0.94], [4.56, -0.26, 0.06, 0.94], [4.76, -0.16, 0.06, 0.94], [5.2, 0.5, 0.08, 1.12], [5.5, 0.4, 0.08, 1.12]];
const shotAt = (x) => { const k = SHOTS.findIndex(([at]) => at > x); if (k < 1) return SHOTS.at(k).slice(1); const a = SHOTS[k - 1], b = SHOTS[k], e = ease(x, a[0], b[0]); return [1, 2, 3].map((n) => mix(a[n], b[n], e)); };
const POPS = [{ text: 'learning,', at: 3.62, walk: 0.354, up: 13 }, { text: 'exploring,', at: 4.16, walk: 0.546, up: 11 }, { text: 'creating,', at: 4.66, walk: 0.827, up: 16 }];      // the words that stand up from the paper as he comes by
/* The road as many small steps: [longitude, latitude, how far along]. 1 is the edge of the paper. */
const PATH = (() => {
  const out = [], n = ROAD.length, at = (i) => ROAD[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map((q) => rad(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) - (q ? 0 : MID)))); }
  out.push([rad(ROAD[n - 1][0] - MID), rad(ROAD[n - 1][1])]);
  let sum = 0; out.forEach((p, i) => { if (i) sum += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); p[2] = sum; }); const edge = out[EDGE_AT * 24][2]; out.forEach((p) => { p[2] /= edge; });
  return out;
})();
const FAR = 1.045;                                   // how far he goes over the edge of the paper
const onPath = (s) => { let i = PATH.findIndex((p) => p[2] >= s); if (i < 1) i = i < 0 ? PATH.length - 1 : 1; const a = PATH[i - 1], b = PATH[i], t = clamp((s - a[2]) / (b[2] - a[2])); return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };
/* Everything the map needs to know, from how far you have scrolled: what the camera looks at, how close and how steeply, how far the paper has curled, how far he has walked. */
function mapIn(x, W, H) {
  const A = W / H, tall = A < 0.9, low = !FINE && A > 1.75, k = WALK.findIndex(([at]) => at > x), walk = k < 0 ? WALK.at(-1)[1] : !k ? 0 : mix(WALK[k - 1][1], WALK[k][1], (x - WALK[k - 1][0]) / (WALK[k][0] - WALK[k - 1][0]));
  const go = ease(x, 0.6, 1.4), back = ease(x, 5.4, 6), curl = ease(x, 6.72, 7.62), [lon, lat] = onPath(Math.min(walk, FAR)), whole = Math.min(A * (tall ? 2.2 : 1.7) / (2 * Math.PI * GLOBE), 0.7), globe = tall ? Math.min(0.41, A * 0.8) : low ? 0.57 : Math.min(0.66, A * 0.54 - 0.1);
  const near = tall ? 1.4 : low ? 1.9 : 1.75, zoom = Math.exp(mix(mix(mix(Math.log(near * 0.86), Math.log(near), go), Math.log(whole), back), Math.log(globe / GLOBE), curl));
  const lead = (tall ? 0.02 : -0.16) * (1 - go) + (tall ? 0.06 : 0.1) * go;                                           // he starts right of the middle, where the words are not, and later sees a little ahead
  const [turnTo, flat, close] = REDUCED ? [0, 0, 1] : shotAt(x), own = (1 - back) * (tall ? 0.7 : 1), hug = ease(x, 1.98, 2.34) * (1 - ease(x, 2.9, 3.4)), deep = REDUCED ? 0 : (0.05 + 0.15 * hug) * ease(x, -0.2, 0.2) * (1 - ease(x, 5.5, 5.9));
  return { x, look: [mix(lon + lead, 0, back), mix(mix(lat, rad(8), 0.45 - (low ? 0.45 : 0.33) * hug), rad(12), back)], zoom: zoom * mix(1, close, 1 - back), tilt: mix(mix(1.1 + flat * own, tall ? 0.42 : 0.72, back), -0.44, curl), curl, yaw: turnTo * own, dent: [lon, lat, deep, 15], sewn: ease(x, 7.36, 7.8), turn: -Math.PI * ease(x, 6.8, 7.7) - rad(66) * ease(x, 7.5, 8.5), at: [mix(tall ? -0.36 * A * back : 0, tall ? 0 : 0.46 * A, ease(x, 6.95, 7.75)), mix(mix(tall ? -0.28 : low ? -0.24 + 0.08 * hug : -0.44, tall ? -0.12 : low ? -0.18 : -0.3, back), tall ? 0.28 : low ? 0 : -0.13, curl)], walk,
    stand: POPS.map((p) => (REDUCED ? +(x >= p.at - 0.4) : ease(x, p.at - 0.44, p.at - 0.1))), away: tall ? ease(x, 5.42, 5.7) : ease(x, 6.42, 6.72), top: globe };
}
/* A point on the paper, on the globe, or anywhere in between: longitude and latitude from MID. The same as surf() in the shaders. */
function onMap(lon, lat) {
  const { look, zoom, tilt, curl, spin, at } = world.map, c = Math.max(curl, 1e-3), R = GLOBE / c, free = 1 - ease(c, 0, 0.5); let x = R * Math.cos(lat * c) * Math.sin(lon * c), y = R * Math.sin(lat * c), z = R * (Math.cos(lat * c) * Math.cos(lon * c) - 1) + GLOBE * c * c;
  const { dent, yaw } = world.map, turn = yaw * free; z -= dent[2] * Math.exp(-((lon - dent[0]) ** 2 + (lat - dent[1]) ** 2) * dent[3]);
  x -= look[0] * GLOBE * free; y -= look[1] * GLOBE * free; [x, y] = [x * Math.cos(turn) - y * Math.sin(turn), y * Math.cos(turn) + x * Math.sin(turn)]; [x, z] = [x * Math.cos(spin) + z * Math.sin(spin), z * Math.cos(spin) - x * Math.sin(spin)]; x *= zoom; y *= zoom; z *= zoom;
  return [x + at[0], y * Math.cos(tilt) + z * Math.sin(tilt) + at[1], z * Math.cos(tilt) - y * Math.sin(tilt)];
}
/* The other way round: which place on the flat paper is under a point of the screen. x and y as in the shaders: -1 to 1 from bottom to top. */
function underPoint(px, py, [ux, uy, k0]) {
  const { look, zoom, tilt, at, yaw } = world.map, k = zoom * k0, down = 3 * Math.cos(tilt) - py * Math.sin(tilt), Y = (3 * py - 3 * (at[1] * k0 + uy)) / (Math.max(down, 0.2) * k), d = 3 + Y * k * Math.sin(tilt), X = (px * d / 3 - ux - at[0] * k0) / k;
  return [(X * Math.cos(yaw) + Y * Math.sin(yaw)) / GLOBE + look[0], (Y * Math.cos(yaw) - X * Math.sin(yaw)) / GLOBE + look[1]];
}
const SURF = `
uniform vec4 uMap, uBend, uFold, uDent;     // what the camera looks at, how close, how steeply; curl, spin, where it stands; how far it is folded, how much of it you see, how far the camera has turned; where he stands, and how far the paper gives way under him
vec3 bow;                            // which way the surface faces there
vec3 turned(vec3 p, bool place){
  p.xz = vec2(p.x*cos(uBend.y)+p.z*sin(uBend.y), p.z*cos(uBend.y)-p.x*sin(uBend.y)); if (place) p *= uMap.z;
  p.yz = vec2(p.y*cos(uMap.w)+p.z*sin(uMap.w), p.z*cos(uMap.w)-p.y*sin(uMap.w)); if (place) p.xy += uBend.zw; return p;
}
vec3 flat1(vec2 at, float up){       // before it is turned towards you
  float c = max(uBend.x, 1e-3), R = ${GLOBE}/c, a = at.x*c, b = at.y*c; bow = vec3(cos(b)*sin(a), sin(b), cos(b)*cos(a));
  vec3 p = bow*(R+up); p.z += ${GLOBE}*c*c-R; p.xy -= uMap.xy*${GLOBE}*(1.-smoothstep(0., .5, c));
  float saw = abs(fract(at.x/1.5707963+.25)*2.-1.)-.5; p.x *= 1.-.42*uFold.x; p.z += saw*.5*uFold.x; vec2 to = at-uDent.xy; p.z -= uDent.z*exp(-dot(to, to)*uDent.w);
  float t = uFold.z*(1.-smoothstep(0., .5, c)); p.xy = vec2(p.x*cos(t)-p.y*sin(t), p.y*cos(t)+p.x*sin(t)); return p;
}
vec3 surf(vec2 at, float up){ vec3 p = turned(flat1(at, up), true); bow = turned(bow, false); return p; }`;
/* Photos and their stories, in the order they pass. To add one: run tools/photo.py on the picture, then add a line here.
   file, name, what is in it (for people who cannot see it), the story, width divided by height (the tool prints it), and how it comes
   out of the photo before it (one of HOW; left out, the dust drifts across) */
const HOW = ['drift', 'gate', 'road', 'bloom', 'petals', 'metro', 'wings', 'lamps', 'cube', 'honeycomb', 'dusk', 'horizon'];
const LARGE = import.meta.glob('./assets/photos/*.webp', { eager: true, import: 'default', query: '?url' }), SMALL = import.meta.glob('./assets/photos/small/*.webp', { eager: true, import: 'default', query: '?url' });
const PHOTOS = [
  ['10-rippled-clouds', 'Rippled clouds', 'Rippled clouds with the sun behind them', 'I took this on the way somewhere, just because it was beautiful.', 0.462],
  ['07-zoo-gate', 'Zoo gate', 'Me leaning on the gate of the National Zoological Park', 'My first outing after I started earning.', 1, 'gate'],
  ['05-yamuna-expressway', 'Yamuna Expressway', 'Me from behind beside the Yamuna Expressway', 'My first trip to my hometown after getting my driving licence. I hadn’t been there in two years, and nobody knew I was coming. No maps. I knew the way.', 1.333, 'road'],
  ['03-flower-bed', 'Flower bed', 'A bed of flowers in every colour', 'A flower festival in Noida, 2026.', 1.41, 'bloom'],
  ['02-flower-temple', 'Flower temple', 'A model of Kedarnath temple and a trident, both covered in flowers', 'The same festival. This is Kedarnath temple, made from flowers.', 1.372, 'petals'],
  ['01-purana-qila-mosque', 'Purana Qila mosque', 'Me in front of the red stone mosque at Purana Qila, late in the day', 'My first metro ride, and a solo day trip to Delhi. I won’t be taking the metro again.', 1.333, 'metro'],
  ['09-butterfly-backdrop', 'Butterfly backdrop', 'My patterned shirt in front of a wall with butterfly wings', 'My favourite photo in this outfit. I have plenty of outfits. This is the coolest one, so it’s the only one here.', 0.974, 'wings'],
  ['08-delicious-burger', 'Delicious Burger', 'A dark restaurant with hanging lamps and a sign that says Delicious Burger', 'Lunch alone at McDonald’s. A random click.', 2.165, 'lamps'],
  ['04-bhagavad-gita-and-cubes', 'Bhagavad Gita and cubes', 'My open hand beside puzzle cubes and two copies of the Bhagavad Gita', 'I was reading and solving cubes, then took this on my phone.', 1.333, 'cube'],
  ['11-guess-the-place', 'Guess the place', 'Me on a brown velvet sofa with my arms crossed, next to a glass lamp, in a room with a golden honeycomb wall', 'No one can guess what place this is.', 1.4, 'honeycomb'],
  ['06-red-sunset-city', 'Red sunset', 'The last red line of a sunset over a dark city', 'A random shot from the office. It looked way too good.', 1.988, 'dusk'],
].map(([file, name, alt, story, ratio, how = 'drift']) => ({ ratio, how: HOW.indexOf(how), large: LARGE[`./assets/photos/${file}.webp`], small: SMALL[`./assets/photos/small/${file}.webp`], name, alt, story }));

const ORBIT = `
#define ORBITS ${NOW.length}
uniform float uStep, uTurn[ORBITS]; uniform vec4 uSet;      // uSet: how far they are tilted away from you, how far to the side, how far they have unrolled, half the length of the line they become
float front(float a){ return (fract(a/6.2831853+.75)-.5)*6.2831853; }        // the same place, counted from the point nearest to you
// orbit n, f around it from the front, "up" above it. A new one peels off the outermost; the ones before it draw in around him. Unrolled, it opens at the back and lies down as one straight line.
vec3 orbit(int n, float f, float out1, float up){
  float rad = pow(.7, max(uStep-float(n), 0.)), c = max(1.-uSet.z, .001), len = mix(rad, uSet.w/3.14159265, uSet.z), b = f*c;
  vec3 p = vec3(sin(b)*(len/c+out1*rad), (1.-cos(b))*len/c-rad*(1.-uSet.z)-cos(b)*out1*rad, up*mix(rad, 1., uSet.z));
  p.yz = vec2(p.y*cos(uSet.x)+p.z*sin(uSet.x), p.z*cos(uSet.x)-p.y*sin(uSet.x));
  return vec3(p.x*cos(uSet.y)-p.y*sin(uSet.y), p.x*sin(uSet.y)+p.y*cos(uSet.y), p.z);
}`;

/* Contact. The globe falls apart, and its dust writes the end of his name and lies down where yours will be. LAST: how long that takes to scroll.
   The words are Tarun's own. */
const EM = 10, LAST = 4.1, REACH = [
  ['Instagram', 'https://www.instagram.com/solo.ktarun/', 'Frames, moments and behind the scenes', instagram],
  ['GitHub', 'https://github.com/solo-ktarun', 'Code, experiments and open work', github],
  ['Discord', 'https://discord.com/users/941023352443797637', 'Say hello, directly', discord],
], arrives = (k) => 2.9 + k * 0.16;
const END_RESTS = [[-1, 0.08], [1.02, 1.12], [2.42, 2.56], [3.72, LAST + 1]];      // where the scroll may come to rest
/* On the way into Contact the globe sinks and grows, until its top is the hill you stand on and home is right under his feet. hill: that top in px, and how round it is. */
function sink(m, x, W, H) {
  const { hill } = world.end, A = W / H, go = ease(x, -0.6, 1.05), home = ease(x, -0.3, 1.25); if (!hill) return;
  m.zoom = Math.exp(mix(Math.log(m.zoom), Math.log(hill[2] / H * 2 / GLOBE), go)); m.at = [mix(m.at[0], (hill[0] / W * 2 - 1) * A, go), mix(m.at[1] + m.top, 1 - hill[1] / H * 2, go) - m.zoom * GLOBE]; m.top = m.zoom * GLOBE;
  m.tilt = mix(m.tilt, rad(90 - ROAD[0][1]), home); m.home = home;
}
/* Noida. The hour there, and when its sun really rises and sets today (all in hours, Indian time). */
const noidaHour = () => { const d = new Date(Date.now() + 5.5 * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60; };
const DAY = (() => {
  const n = (Date.now() / 864e5 + 0.23) % 365.2422, b = 2 * Math.PI * (n - 80) / 365.2422, tilt = 0.4091 * Math.sin(b), lat = 28.54 * Math.PI / 180;
  const half = Math.acos((-0.01454 - Math.sin(lat) * Math.sin(tilt)) / (Math.cos(lat) * Math.cos(tilt))) * 12 / Math.PI, noon = 12.34 - (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
  return { rise: noon - half, set: noon + half, noon, moon: ((Date.now() / 864e5 - 10962.76) / 29.530588) % 1 };       // moon: 0 = new, 0.5 = full
})();
/* The scroll through one day: how far through the section, and the hour it is there. It ends at the real hour. */
const hourAt = (x) => {
  const now = noidaHour(), evening = 21.4, end = now > evening ? now : now + 24;
  const keys = [[0, DAY.rise - 0.35], [0.5, DAY.rise + 0.75], [1.15, DAY.noon], [1.6, DAY.set - 1.8], [1.92, DAY.set - 0.15], [2.2, DAY.set + 1.1], [2.95, evening], [3.45, end]];
  const k = keys.findIndex(([at]) => at > x); if (k < 0) return end; if (!k) return keys[0][1];
  return mix(keys[k - 1][1], keys[k][1], (x - keys[k - 1][0]) / (keys[k][0] - keys[k - 1][0]));
};
const timeOf = (h) => { const m = Math.floor(h * 60 + 0.001) % 1440, hh = Math.floor(m / 60); return `${hh % 12 || 12}:${String(m % 60).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; };
/* The same numbers as ch() in the shaders, to know how high a roof is. */
const luck = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return (n) => { f[0] = n + Math.fround(0.37); let v = (Math.imul(u[0], 747796405) + 2891336453) >>> 0; v = Math.imul(((v >>> ((v >>> 28) + 4)) ^ v) >>> 0, 277803737) >>> 0; return ((v >>> 22 ^ v) >>> 0) / 4294967295; }; })();
/* The one window that never goes dark, and the roof above it. */
const LAMP = { x: 20.5 * GX, roof: [2 * 8 * GX + 0.07, GY * Math.floor((0.78 + 0.18 * luck(8)) / GY)] };
/* The camera in Noida: along the street, up close to the windows, and back until the whole city is there. x and y are what it looks at, z how close it is. */
function cityCam(x, A) {
  const [, gy, size] = plainly(SECTIONS[CITY_AT], A), tall = A < 0.9, low = !FINE && A > 1.75, from = low ? 1.4 : 1, most = tall ? 4 : low ? 4.6 : 3.5;           // on a phone held sideways it never goes back all the way, or the word would be too small
  const z = from * (most / from) ** (REDUCED ? +(x > 1 && x < 2) : ease(x, 0.84, 1.3) * (1 - (tall ? ease(x, 1.72, 2.3) : ease(x, 1.74, 2.6)))), k = (1 - from / z) / (1 - from / most), on = size * most, wide = mix(tall ? -0.55 : -0.85, 0, REDUCED ? 1 : ease(x, -0.6, 2.4));
  const at = LAMP.x - (tall ? 0.04 : low ? 0.42 : 0.3) * A / on + 0.05 * (x - 1.5), up = LAMP.roof[1] - ((tall ? 0.44 : low ? 0.12 : 0.17) - gy) / on;
  return { x: mix(wide, at, k), y: up * k, z };
}
/* Everything the sky and the city need to know, from how far you have scrolled. */
function dayIn(x, W, H) {
  const A = W / H, tall = A < 0.9, [, gy, size] = plainly(SECTIONS[CITY_AT], A), hour = (hourAt(x) + world.sun.off + 48) % 24, sunny = hour > DAY.rise && hour < DAY.set;
  const t = sunny ? 6 + 12 * (hour - DAY.rise) / (DAY.set - DAY.rise) : (18 + 12 * ((hour - DAY.set + 24) % 24) / (24 - DAY.set + DAY.rise)) % 24;   // the same day, stretched to run from 6 to 18
  const day = ease(t, 5.7, 7.6) * (1 - ease(t, 16.2, 17.9)), dawn = ease(t, 4.8, 5.9) * (1 - ease(t, 6.5, 8.2)), gold = ease(t, 15.4, 17) * (1 - ease(t, 18, 19.3)), night = 1 - ease(t, 5, 6.3) * (1 - ease(t, 17.6, 19.2)), sum = day + dawn + gold + night;
  const a = sunny ? (t - 6) / 12 : ((t + 6) % 24) / 12, low = gy + size * 0.16, high = tall ? 0.72 : FINE ? 0.54 : 0.6, up = Math.sin(a * Math.PI);
  const r = (sunny ? 0.095 + 0.075 * (1 - up) : 0.085) * (tall ? 0.8 : FINE ? 1 : 0.85);
  return { x, hour, tones: [night, day, dawn, gold].map((v) => v / sum), sun: [tall ? mix(-0.74, 0.74, a) * A : mix(-0.12, 0.82, a) * A, low + (high - low) * up ** 0.7, r], up: ease(a, 0, 0.05) * (1 - ease(a, 0.95, 1)),
    moon: sunny ? -1 : DAY.moon, word: ease(x, 2.6, 3), grow: ease(x, -0.75, 0.3), floors: mix(2, 12, ease(x, 0.6, 2.1)), now: x >= 3.45 && Math.abs(world.sun.off) < 0.02, cam: cityCam(x, A) };
}

/* ---------------------------------------------------------------------------
   The field: one set of particles for the whole site. They are never replaced,
   only asked to stand somewhere else.
--------------------------------------------------------------------------- */
// how much of the figure on Home is the photo: whole at the top, dust from the waist down, and dust again wherever the pointer touches him
const COVER = `
uniform float uReal, uLine;
float cover(vec2 at, vec2 q, vec4 ptr, float t){
  float edge = uLine-.05*sin(t*.4)-.03*sin(at.x*17.+t*.7)-.02*sin(at.x*41.-t*.5)+(1.-uReal)*.62;
  float c = smoothstep(edge-.15, edge+.12, at.y);
  return c*(1.-(1.-smoothstep(.05,.24,length(q-ptr.xy)))*ptr.z);
}`;

// the mirror's edge is liquid: it is never quite still, and it reaches for the pointer
const RIM = `
uniform vec3 uPull;                  // which way the pointer is, and how strongly it draws the edge
float rim(vec2 n, float t){
  float a = atan(n.y, n.x), d = 1.-dot(n, uPull.xy);
  return 1.+.006*sin(a*3.+t*.8)+.004*sin(a*5.-t*1.1)+.1*exp(-d*7.)*uPull.z;
}`;

const VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec3 aP;
layout(location=1) in vec2 aT;
layout(location=2) in vec2 aL;       // a spot inside the unfinished letter, or x = -1
layout(location=3) in vec2 aW;       // a place in the world, from -1 to 1
layout(location=4) in vec4 aS;       // Contact: a grain's place in the name that was there and in the one that is; y = -1 is on the line under it, x how far along
uniform float uTime, uAspect, uPx, uMix, uInside, uWind, uDark, uDim, uStill, uBeat, uDrift, uTint;
uniform int uFrom, uTo;
uniform vec3 uA, uB;                 // where each shape stands: x, y, size
uniform vec4 uPtr;                   // x, y, presence, rest
uniform vec4 uRing[3];               // x, y, age, power
uniform vec4 uPat;                   // where the guide pats the letter: x, y, his size, strength
uniform vec3 uInk, uAccent, uPal[4];
uniform vec4 uTrip;                  // Journey: distance travelled, bend of the road, where the finished road ends, 1 = at the edge of the world
${EDGE}
uniform vec3 uOrb, uCam; uniform vec4 uSky, uCity;             // Noida: the sun or moon (x, y, size, phase, or -1 for the sun); how much night, how far the towers have risen, half its width, how high the sun is above the roofs
${CITY}
uniform vec4 uArc;                   // Principles: where the camera is, how close, how far the horizon bends, the applause
${EYE}
uniform vec4 uLook, uStory;          // the photo being looked at and its story: centre, half width, half height
uniform vec3 uFoot;                  // x, y, half a stride
uniform vec4 uWord;                  // the letter: x, baseline, size, how much of it is dust
uniform float uSing;                 // how far the music pulls the letter up
uniform vec4 uMirror;                // the round photo: x, y, radius, how much of its ring is there
uniform vec4 uBuild, uSlots;         // on the way in: how far T, a, r and u have got (1 = written, 2 = solid), and where each begins
uniform vec3 uMood;                  // Hell yeah: loud, noise, calm
uniform vec4 uRope, uEdge;           // the three strands: how bright each is, how far they have twisted into one; the top of the first photo: middle, height, half its width, how far the line has become it
uniform float uKnown, uDawn;         // the figure has loaded; how bright the dust is
uniform float uPass, uGift;          // 1 while drawing that ring, 2 the first letters; how high the dust flies from the figure's phone
uniform vec4 uStar[5], uHers, uCall, uQuiet; uniform vec2 uEnd; uniform float uPick;     // Contact: the stars, him first, then you, then the links (x, y, size, light); your name (x, baseline, size, how far it has been written); the link the dust flies to (x, y, strength, size); where the dust keeps clear of small text (centre, half size); how much of the globe has fallen apart, a hello on its way, and to which star
uniform float uFew;                  // grains in a word are larger when there are fewer of them
uniform float uHem;                  // under this height he thins out, so the words stay clear
out vec4 vC;
const float TAU = 6.2831853;
// integer hash: sin()-based ones line up in visible streaks on some phones
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
// the same for whole numbers: exact on every device, so the page can work out where a roof is
float hw(float n){ uint v=uint(n)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
${COVER}
${RIM}
${ORBIT}
vec2 rot(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(v.x*c-v.y*s, v.x*s+v.y*c); }

${SURF}
float orb = 0.;                         // 1 = part of the sun or moon, which has a colour of its own
float bold = 0.;                        // 1 = part of a name
/* The sky turns slowly around a point high up, and has a band of light across it. */
vec3 sky8(vec4 r, float id){
  float t = uTime*.014*(1.-uStill), a = r.y*TAU+t; vec2 at = uStar[0].xy, v = vec2(cos(a), sin(a))*sqrt(r.z)*(uAspect+1.1), b = vec2((r.z*2.-1.)*(uAspect+1.2), (h(id+70.)+h(id+73.)+h(id+74.)-1.5)*.4+.34);
  bool band = h(id+72.) < .55; b = rot(b, .5+t); vec2 q = at+(band ? b : v);
  return vec3(q, (band ? .16+.6*pow(r.w, 3.) : .2+.85*pow(r.w, 6.))*(.7+.3*sin(uTime*(.5+r.w)+id)));
}
/* The two of you and the three links are stars, and the dust between them draws the lines. */
vec3 chart(vec4 r, float id){
  float e = h(id+70.), k = h(id+71.); vec4 c = uStar[0];
  if (h(id+75.) < .58) {
    int n = int(h(id+76.)*5.); vec4 s = uStar[n]; float a = e*TAU+uTime*.1*(1.-uStill), l = pow(k, 2.4); vec2 o = vec2(cos(a), sin(a))*(n>1 ? 1.05+l*.5 : l);
    if (n<2 && h(id+77.) < .5) { float f = k*2.-1.; f *= abs(f); o = (e<.5 ? vec2(f, 0.) : vec2(0., f))*3.2; l = abs(f); }        // the light of a bright star has four points
    return vec3(s.xy+o*s.z, clamp(s.w, 0., 1.)*(n>1 ? (.5+.4*(1.-l))*smoothstep(-.8, -.45, uAspect<.9 ? -o.y : o.y) : 1.-.8*l));      // it leaves room for the name of the link
  }
  int n = 1+int(h(id+76.)*4.); vec4 s = uStar[n]; vec2 d = s.xy-c.xy; float L = length(d)+1e-4, t = mix((c.z*1.5)/L, 1.-s.z*(n>1 ? 1.35 : 1.6)/L, fract(e+uTime*.016*(1.-uStill)*(n==1 ? -1. : 1.))*clamp(s.w, 0., 1.));
  float run = n==1 ? 1.-uEnd.y*3. : (uEnd.y-.3)*3., hot = uEnd.y > 0. && (n==1 || float(n) == uPick) ? exp(-pow((t-run)*9., 2.)) : 0.;
  return vec3(c.xy+d*t+vec2(-d.y, d.x)/L*((k-.5)*.007+.02*L*sin(t*3.14159)*sin(uTime*.4*(1.-uStill)+float(n)*2.)), (.5+.3*k)*smoothstep(0., .12, s.w)+hot);
}
/* Where the rest of the dust belongs: in a letter of your name, or in the sky. z is its light. */
vec3 seat(vec2 s, vec4 r, float id){ return s.y > -.98 ? vec3(uHers.xy+s*${EM.toFixed(1)}*uHers.z, .66+.34*r.z) : sky8(r, id); }
// returns position; w carries how much of the accent colour it holds
vec4 shape(int k, vec4 r, float id, out float light){
  light = .55; vec3 p = vec3(0.); float hot = 0.;
  if (k==0) {                                      // him
    p = aP*1.6384*uKnown*(1.+.1*uInside); p.y -= .05*uInside;             // he comes a step closer as you scroll
    p.xz = rot(p.xz, (sin(uTime*.25)*.28 + uPtr.x*.12)*.35);              // the photo has to match
    p.x += .004*sin(uTime*1.3+p.y*9.);
    light = .22+mix(1.-aT.x, aT.x, uDark)*.85+aT.y*.2;
    hot = aT.y*step(.45, r.z);
  } else if (k==8) {                               // contact: the globe's dust goes up into the sky. One grain in six draws the stars and the lines, some write your name, the rest is the sky
    vec3 ball = surf(aW*vec2(3.14159265,1.57079633), .01+.05*r.w*r.w), U = uFrom==8 ? uA : uB; float from8 = mix(r.w, .5-aW.y*.5, .8)*.62, go = smoothstep(from8, from8+.38, uEnd.x);
    vec2 q = vec2((r.y*2.-1.)*(uAspect+.05), r.z*2.-1.); float lit = (.08+.5*pow(r.w, 4.))*(.65+.35*sin(uTime*(.6+r.w)+id)), warm = step(.8, h(id+5.));
    if (r.x < .84) {
      if (gl_VertexID%6==0) { vec3 a = chart(r, id); q = a.xy; lit = a.z; }
      else {
        float m = smoothstep(r.w*.35, r.w*.35+.65, uHers.w); vec3 a = seat(aS.xy, r, id), b = seat(aS.zw, r, id); float fly = sin(m*3.14159)*step(.001, length(a.xy-b.xy)), loose = step(.95, h(id+11.))*mix(step(-.98, aS.y), step(-.98, aS.w), m); q = mix(a.xy, b.xy, m)+fly*(vec2(h(id+31.), h(id+32.))-.3)*.2; lit = mix(a.z, b.z, m)+fly*.2;
        if (uCall.z > .01 && h(id+61.) > .86) {    // some of it is always on its way to the link you point at, but not over its name
          float c = uStill>.5 ? r.x : fract(uTime*.42+r.x), f = c*c*(3.-2.*c), a2 = (h(id+63.)*4.-.43)*(uAspect < .9 ? -1. : 1.); vec2 to = uCall.xy+vec2(cos(a2), sin(a2))*uCall.w, way = mix(q, to, f); way.y += sin(f*3.14159)*(.03+.1*r.y); q = mix(q, way, uCall.z); lit = mix(lit, (1.-.3*f)*smoothstep(0.,.08,c)*(1.-smoothstep(.86,1.,c)), uCall.z);
        }
        q += loose*(vec2(h(id+41.), h(id+42.))-.4)*uHers.z*.5; lit *= 1.-.55*loose; vec2 by = abs(q-uQuiet.xy)-uQuiet.zw; lit *= mix(.12, 1., smoothstep(-.01, .05, max(by.x, by.y)));
      }
      q += .0018*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7)); warm = step(.38, r.y); bold = go;
    }
    p = mix(ball, vec3((q-U.xy)/U.z, 0.), go); { float a8 = aW.x*3.14159+go*5.+r.w; p.xy += sin(go*3.14159)*vec2(cos(a8)*(.3+.3*r.z), .1+.16*r.y+sin(a8)*.09); }      // it winds off the globe
    light = mix((.3+.4*smoothstep(-.2,.5,bow.z))*step(aW.y, .9), lit, go); hot = mix(step(.72, r.w), warm, go);
  } else if (k==1) {                               // now: orbits around him, one for each thing that has his attention
    int n = int(r.x*float(ORBITS)); float late1 = max(uStep-float(n), 0.), a = r.y*TAU+uTurn[n], face = 1.-smoothstep(0., 1., uSet.x);
    p = orbit(n, front(a), (r.z-.5)*(r.z-.5)*(r.z-.5)*mix(.16, .42, max(face, uSet.z))+face*(.014*sin(a*3.+uTime*.8)+.009*sin(a*5.-uTime*1.1)), (h(id+3.)-.5)*.012);
    float near1 = max(smoothstep(-.7, .7, p.z/pow(.7, late1)), .8*uSet.z), now1 = max(1.-smoothstep(.2, .8, late1), uSet.z), pulse = pow(1.-fract(uTime*.22+late1*.2), 5.)*(1.-uSet.z);
    light = mix(.16, .42, near1)+now1*.42*near1+pulse*.16; hot = step(mix(.93, .3, now1), r.w);
  } else if (k==2) {                               // energy: what matters becomes one loud line. The rest is noise, and is allowed to drop
    float loud = uMood.x, noise = uMood.y, calm = uMood.z, x = (fract(r.y+uTurn[int(r.x*float(ORBITS))]/TAU+.75)*2.-1.)*(uAspect+.25);      // every grain stays where the orbit left it
    float low = uAspect<.9 ? step(.5, h(id+15.))*loud : 0., v = x+low*2.1;      // on a tall screen the line splits in two, one for each word
    float wave = (sin(v*2.4+uTime*.9)*.11+sin(v*5.3-uTime*1.4)*.05)*(1.+.55*loud)*(1.-calm)-low*.68;
    float s3 = float(gl_VertexID%3), lit3 = s3<.5 ? uRope.x : s3<1.5 ? uRope.y : uRope.z, turn3 = x*3.2-uTime*1.1+s3*2.0944, amp = mix(.17, .022, loud)*(1.-calm);      // the same three strands as in strandAt()
    float y3 = mix(wave*.45+(1.-s3)*.2+.035*sin(x*(2.1+.6*s3)+uTime*(.8+.3*s3)+s3*1.7), wave+sin(turn3)*amp, uRope.w);
    vec3 sig = vec3(x, y3+(r.z-.5)*mix(mix(.04,.05,loud), .007, calm), cos(turn3)*amp*uRope.w+(r.w-.5)*.1*(1.-calm));
    if (uEdge.w > 0.) { vec3 U2 = uFrom==2 ? uA : uB; sig = mix(sig, vec3((uEdge.xy-U2.xy)/U2.z+vec2(x/(uAspect+.25)*uEdge.z/U2.z, (r.z-.5)*.008), 0.), uEdge.w); }
    float spark = step(.86, h(id+13.))*loud, up = fract(uTime*(.45+.4*r.w)+r.z);
    sig.y += spark*up*(1.-up)*4.*(.1+.42*r.w*r.w); sig.x += spark*(up-.5)*(r.z-.5)*.3;
    vec3 noi = vec3(x*1.1, (r.z-.5)*1.7+.25, (r.w-.5)*1.6);
    noi.xy += (.06+.05*noise)*vec2(sin(uTime*(3.+5.*noise)+id), cos(uTime*(2.6+6.*noise)+id*1.7))*(1.-uStill);
    float fall = smoothstep(r.w*.45, r.w*.45+.55, calm); noi.y -= fall*fall*2.8;
    float on = mix(step(.42, r.x), 1., smoothstep(r.x*.6, r.x*.6+.4, loud))*(1.-smoothstep(r.w*.4, r.w*.4+.6, noise));
    p = mix(noi, sig, on); light = mix((.34+.26*noise)*(1.-fall), mix(mix(.34,.92,lit3),.95,max(loud,calm))*(1.-spark*up*.7)*(1.-calm*.35), on); hot = on*max(loud*step(.12, r.z), lit3*(1.-loud)*step(.25, r.z));
  } else if (k==3) {                               // photos: you travel through the dust, from one to the next
    float z = 1.9-fract(r.z - uInside*3. - uTime*.006)*4.6; vec2 far = vec2(r.x*2.-1., r.y*2.-1.);
    p = vec3(far*vec2(uAspect,1.)*(1.15+.62*max(0.,-z)), z);
    p.xy += .02*vec2(sin(uTime*.4+id), cos(uTime*.35+id*1.3));
    light = .5*smoothstep(-2.7,-1.2,z)*(1.-smoothstep(1.2,1.9,z)); hot = step(.95, r.w);
  } else if (k==4) {                               // journey: a road that is only there as far as he has walked. Further ahead it is still loose dust
    float lane = r.x<.36 ? -1. : r.x<.72 ? 1. : 0., post = step(.88, r.z)*abs(lane);
    float along = lane==0. ? (floor(r.y*13.)+r.w*.42)/13. : post>.5 ? (floor(r.y*9.)+.5)/9. : r.y;
    float z = 1.7-mod(along*7.5-uTrip.x, 7.5), back = 1.7-z, loose = smoothstep(uTrip.z, uTrip.z-mix(4.8,2.4,uTrip.w), z), out2 = uTrip.w*(lane==0. ? smoothstep(0.,.14,loose) : smoothstep(.12+.3*r.w, .5+.3*r.w, loose)); loose *= loose;
    p = vec3(lane*mix(${LANE},${LANE + 0.17},post)*(uAspect<.9?.72:1.)+uTrip.y*back*back*(uAspect<.9?.72:1.)+(r.w-.5)*mix(.03,.012,post)*(1.-step(lane*lane,.5)*.2), -.62+(h(id+3.)-.5)*.012+post*h(id+5.)*.42, z);
    p += loose*((vec3(h(id+21.),h(id+22.),h(id+23.))-.5)*vec3(2.8,1.2,1.4)+vec3(.05*sin(uTime*.4+id),.3+.05*cos(uTime*.35+id*1.3),0.));
    float run = fract(z*.13+uTime*.11+.4); run = exp(-pow((run-.5)*9.,2.))*(1.-loose);                                   // a light runs ahead along it
    light = (.75*smoothstep(-5.8,-2.5,z)+.12)*(1.-loose*.45)+run*.3; hot = max(post, step(abs(lane),.5));
    if (out2 > 0.) {                               // the road ends, and what was loose becomes the edge of the world, slowly turning, with first light above it
      float u = fract(h(id+31.)+uTime*.0035)*2.-1., v = h(id+32.), part = h(id+33.), lit = 1.-smoothstep(.1,.75,abs(u));
      vec3 rim = vec3(rimAt()+u*rimWide(), 0., ${FAR_Z.toFixed(2)}); rim.y = edge(rim.x);
      if (part < .5) rim.y += (v-.6)*.014; else if (part < .82) rim.y += pow(v,2.6)*.62*(.25+.75*lit); else { float t = pow(v,1.6); rim.z = mix(rim.z, .4, t); rim.y = mix(rim.y, -.62, t); rim.x *= mix(1.,.8,t); }
      p = mix(p, rim, out2); p.y += sin(out2*3.14159)*.14*r.w;
      light = mix(light, part<.5 ? .55+.6*lit : part<.82 ? (.15+.8*lit)*(1.-v*.7) : .2, out2); hot = mix(hot, part<.82 ? step(h(id+34.), .12+.88*lit) : 0., out2);
    }
    light *= uAspect<.9 ? 1.-smoothstep(.7,1.2,z)*(1.-out2) : smoothstep(mix(-.74,-.5,out2)*uAspect, mix(-.56,-.2,out2)*uAspect, p.x*3./(3.-p.z));              // fades out before it reaches the words
  } else if (k==5) {                               // noida: the sun or the moon, the outlines of the towers, the mist they stand in, and stars at night
    vec3 U = uFrom==5 ? uA : uB; float night = uCity.x;
    if (r.x<.17) {
      float a = r.y*TAU, far = step(.86, r.w), q = sqrt(r.z)+far*pow(h(id+31.),2.)*.7; vec2 u = vec2(cos(a), sin(a))*q;
      light = far>.5 ? .35 : .95;
      if (uSky.w>=0.) { float limb = sqrt(max(1.-u.y*u.y, 0.))*cos(TAU*uSky.w); light *= mix(.12, .72+.28*h(floor(u.x*3.+2.)*7.+floor(u.y*3.)), uSky.w<.5 ? step(limb, u.x) : step(u.x, -limb)); }
      p = vec3((uSky.xy+u*uSky.z-U.xy)/U.z, 0.); light *= uCity.w; hot = 1.; orb = uFrom==5 ? 1.-smoothstep(.1,.6,uMix) : smoothstep(.3,.9,uMix);
    } else if (r.x<.52) {
      int l = r.z<.62 ? 0 : 1; float near1 = l==0 ? 1. : uCam.z/(1.+(uCam.z-1.)*.72), mid = l==0 ? uCam.x : uCam.x*.8, i = floor((mid+(r.y*2.-1.)*uCity.z*near1)/rowWide(l)); vec3 b = block(l, i); float H = b.z*rise(l, i, uCity.y), W = b.y-b.x, s = h(id+41.)*(2.*H+W);
      p = vec3(s<H ? vec2(b.x, s) : s<H+W ? vec2(b.x+s-H, H) : vec2(b.y, s-H-W), 0.); p.xy += (r.zw-.5)*.006; p.xy = uCam.xy+(p.xy-vec2(mid, uCam.y))/near1;
      light = (l==0 ? .5 : .3)*smoothstep(0.,.25,p.y); hot = step(.93, r.w);
    } else if (r.x<.74) {
      float low = step(.45, r.w); p = vec3((r.y*2.-1.)*uCity.z, low>.5 ? .004*(r.z-.5) : pow(r.z,2.5)*.17, 0.); p.x += uCam.x+.02*sin(uTime*.15+id)*(1.-low);
      light = low>.5 ? .6 : .34*(1.-r.z*.6); hot = step(.9, h(id+5.));
    } else {
      vec2 at = vec2((r.y*2.-1.)*(uAspect+.05), mix(clamp(U.y+U.z*.5, -.45, .3), 1., sqrt(r.z))); p = vec3((at-U.xy)/U.z, 0.);
      light = night*(.16+.6*pow(r.w,3.))*(.65+.35*sin(uTime*(.6+r.w)+id)); hot = step(.8, h(id+5.));
    }
  } else if (k==6) {                               // principles: mist under the arcade, grains that trickle down where stone was laid, applause, and stars
    vec3 U = uFrom==6 ? uA : uB; float cam = uArc.x, zoom = uArc.y, wide = uAspect/U.z;
    if (r.x<.46) {
      float z = (h(id+31.)-.5)*1.8, w = (wide+.4)*(3.-z)/3., y = pow(r.z, 2.4);
      p = vec3(mod((r.y*2.-1.)*w-cam*zoom+uTime*.02*(1.+r.w)+w, 2.*w)-w, (-.97+y*.46+.015*sin(uTime*.3+id)-U.y)/U.z, z); light = .52*(1.-y*.8); hot = step(.92, r.w);
    } else if (r.x<.6) {
      float c = fract(uTime*(.05+.06*r.w)+r.z), n = floor(cam/2.+.5)-floor(h(id+31.)*2.); p = vec3(2.*n+(r.y<.5 ? -.72 : .72)+(r.w-.5)*.03, mix(.4, -2.3, c*c), -.6*h(id+32.));
      light = n<-.5 ? 0. : .5*smoothstep(0., .1, c)*(1.-c); hot = step(.7, r.w); p = eye(p);
    } else {
      vec2 at = vec2((r.y*2.-1.)*(uAspect+.05), mix(U.y+.45*U.z, 1.05, sqrt(r.z))); p = vec3((at-U.xy)/U.z, 0.); light = .1+.5*pow(r.w, 4.)*(.65+.35*sin(uTime*(.6+r.w)+id)); hot = step(.85, h(id+5.));
      float t = fract(uTime*(.3+.25*r.w)+r.z), lean = (h(id+34.)-.5)*1.7, high = .55+.75*r.y*r.y, on = smoothstep(h(id+35.)*.6, h(id+35.)*.6+.4, uArc.w);   // the applause goes up around him, and is gone
      vec3 cheer = vec3(4.+(floor(h(id+33.)*7.)-3.)*.42+sin(lean)*high*t, .62+cos(lean)*high*t*1.5-1.35*t*t, (h(id+36.)-.5)*.7); cheer = eye(cheer);
      p = mix(p, cheer, on); light = mix(light, 1.1*(1.-t)*smoothstep(0., .06, t), on); hot = mix(hot, step(.3, h(id+5.)), on);
    }
  } else {                                         // next: every grain is a city, a coast or a piece of land
    p = surf(aW*vec2(3.14159265,1.57079633), .01+.05*r.w*r.w); light = (.3+.4*smoothstep(-.2,.5,bow.z))*step(-.622-step(.6, uBend.x), aW.y)*step(aW.y, .889+step(.6, uBend.x)); hot = step(.72, r.w);
  }
  return vec4(p, hot);
}

void main(){
  float id = float(gl_VertexID);
  vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43));
  float la, lb;
  vec4 a = shape(uFrom, r, id, la), b = shape(uTo, r, id, lb);
  // on a phone, lift the finished picture rather than the scene, so the road keeps its horizon
  bool narrow = uAspect<.9;
  a.xyz *= uA.z; b.xyz *= uB.z;
  a.xy += uA.xy*(narrow ? 1.-a.z/3. : 1.); b.xy += uB.xy*(narrow ? 1.-b.z/3. : 1.);
  float m = smoothstep(r.w*.45, r.w*.45+.55, uMix), arc = sin(m*3.14159);
  vec3 p = mix(a.xyz, b.xyz, m);
  float tie = uFrom==1 ? .22 : 1.; p += arc*(r.xyz-.5)*vec3(.55,.45,.8)*tie;            // travel loosely, arrive exactly
  p.y += arc*.12*tie;
  float light = mix(la, lb, m), hot = mix(a.w, b.w, m);

  // one in seven never joins in: this dust is on every screen
  float built = uPass<.5 && aL.x>-.5 && uFrom==0 ? uWord.w*(1.-smoothstep(0.,.3,uMix)) : 0.;
  float dust = step(.86, h(id+9.))*(1.-step(.001,built))*(1.-min(uPass,1.));
  vec3 free = vec3((r.x*2.-1.)*(uAspect+.5), 0., (r.z-.6)*2.2);
  free.x += .05*sin(uTime*.2+id); free.y = mod(r.y*2.8+uTime*.012*(1.+r.w)+uWind*.0, 2.8)-1.4;
  p = mix(p, free, dust); light = mix(light, .4, dust); hot = mix(hot, step(.8,r.w), dust);

  // nobody has moved for a while: everything drifts apart, except what he is standing on
  vec2 at = p.xy*3./(3.-p.z);
  float keep = max(dust, (1.-smoothstep(uFoot.z, uFoot.z*1.7, abs(at.x-uFoot.x)))*step(at.y, uFoot.y+.03)*((uMix<.5 ? uFrom : uTo)==7 ? smoothstep(uFoot.y-.07, uFoot.y-.03, at.y) : 1.));
  float apart = smoothstep(r.x*.5, r.x*.5+.5, uDrift)*(1.-keep);
  p += apart*((vec3(r.y, r.z, h(id+6.))-.5)*vec3(uAspect*1.5, 1.7, 1.2)+.06*vec3(sin(uTime*.35+id), cos(uTime*.3+id*1.3), 0.));
  light *= 1.-apart*.2;

  p.y += uWind*(.06+r.x*.22)*(uFrom==2 ? 1.-.92*uMood.z : 1.);                      // scrolling is weather, but not where it is quiet
  float d = 3.-p.z; vec2 q = p.xy*3./d;

  // half of it gathers round the photo being looked at, thick at its edge and thinner further out
  if (uTint > .004) {
    float e = r.y*2.-1., out1 = pow(h(id+9.),2.4)*.36-.13*min(uLook.z,uLook.w), sgn = r.x<.5 ? 1. : -1., bend = (r.w-.5)*out1*1.6;
    vec2 spot = h(id+8.)*(uLook.z+uLook.w) < uLook.z ? vec2(e*uLook.z+bend, sgn*(uLook.w+out1)) : vec2(sgn*(uLook.z+out1), e*uLook.w+bend);
    spot += .012*vec2(sin(uTime*.5+id), cos(uTime*.45+id*1.7));
    float on = step(h(id+2.), .5)*(1.-dust)*smoothstep(r.w*.4, r.w*.4+.6, uTint);
    q = mix(q, uLook.xy+spot, on); d = mix(d, 3.2, on); light = mix(light, .5-out1, on);
    vec2 by = abs(q-uStory.xy)-uStory.zw; light *= mix(1., smoothstep(-.02, .09, max(by.x,by.y)), uTint*(1.-dust));     // the story stays easy to read
  }

  if (uFrom==0) light *= mix(1., smoothstep(uHem, uHem+.42, q.y), (1.-m)*(1.-dust));

  if (uFrom==0 && aL.x<-.5) {
    float c = cover((q-uA.xy)/uA.z, q, uPtr, uTime)*(1.-m)*(1.-dust)*(1.-uDrift);
    light *= mix(1., .05+.55*aT.y*step(.55,r.y), c);
  }

  // the last letter of the name: he builds it out of his own dust, and it never quite gets finished
  if (built > 0.) {
    float c = uStill>.5 ? .5 : fract(uTime*.04+r.x), fly = smoothstep(0., .1+.06*r.y, c), gone = smoothstep(.955, 1., c);
    vec2 spot = uWord.xy+aL*uWord.z*vec2(1.,uSing)+.0016*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7));
    vec2 way = mix(q, spot, fly); way.y += sin(fly*3.14159)*(.05+.13*r.z)-gone*.05;
    q = mix(q, way, built);
    light = mix(light, (.62+.3*r.w+.5*sin(fly*3.14159))*(1.-gone)*smoothstep(0.,.012,c), built); hot = mix(hot, step(.3, r.y), built);
  }

  // the ring around the round photo. Its dust comes out of the figure and goes back into it, and some of it flies over from his phone
  if (uPass>1.5) {                                 // the way in: loose dust writes the first four letters
    int n = gl_VertexID&3; float b = uBuild[n], on = smoothstep(r.w*.5, r.w*.5+.5, min(b,1.)), fly = sin(on*3.14159);
    vec2 from = vec2((r.x*2.-1.)*(uAspect+.15), (r.y*2.-1.)*1.12), spot = vec2(uSlots[n], uWord.y)+aL*uWord.z+.0016*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7)), way = spot-from;
    q = mix(from, spot, on)+vec2(-way.y, way.x)*fly*(r.z-.35)*.3;
    light = (.6+.3*r.z+.35*fly)*smoothstep(0.,.2,on)*(1.-clamp(b-1.,0.,1.)); hot = step(.3, r.y);
  } else if (uPass>.5) {
    float on = smoothstep(r.w*.45, r.w*.45+.55, uMirror.w), far = pow(r.z, 4.5), a = r.y*TAU+uTime*(.09-.06*far);
    vec2 n = vec2(cos(a), sin(a)), spot = uMirror.xy+n*(rim(n, uTime)+.035+far*.36+uBeat*.09*r.w)*uMirror.z;
    float turn = .5+.5*cos(a-.75-.5*sin(uTime*.16)), lit = (.3+.7*turn*turn)*mix(1.05, .5, far), warm = step(.42, r.x);
    if (h(id+12.) > .84 && uGift > .5) {
      float c = uStill>.5 ? .7 : fract(uTime*.045+r.x), fly = smoothstep(0., .3+.22*r.y, c);
      vec2 way = mix(uA.xy+vec2(.075,.4)*uA.z, spot, fly); way.y += sin(fly*3.14159)*(.15+.13*r.w)*uGift;
      spot = way; lit = mix(.95, lit, smoothstep(.8,1.,fly))*smoothstep(0.,.03,c)*(1.-smoothstep(.93,1.,c)); warm = 1.;
    }
    q = mix(q, spot, on)+sin(on*3.14159)*(r.xz-.5)*.3;
    light = lit*smoothstep(0.,.3,on); hot = warm;
  }

  // the pointer: nearby particles lean away; if it rests, they come to look
  vec2 to = q-uPtr.xy; float dist = length(to)+1e-4;
  float near = exp(-dist*dist*22.)*uPtr.z;
  q += to/dist*near*.085*(1.-uPtr.w);
  float curious = uPtr.w*uPtr.z*step(h(id+4.), .5)*(1.-smoothstep(.25,.62,dist));
  float oa = atan(to.y,to.x)+uTime*(.5+r.x*.5);
  q = mix(q, uPtr.xy+vec2(cos(oa),sin(oa))*(.085+r.y*.05), curious*.92);
  light += near*.6+curious*.35; hot = clamp(hot+near*1.4+curious, 0., 1.);

  // ripples: from a press, a tap or the theme switch
  for (int i=0;i<3;i++) {
    vec2 v = q-uRing[i].xy; float l = length(v)+1e-4, front = uRing[i].z*1.5;
    float w = exp(-pow((l-front)*7.,2.))*uRing[i].w*exp(-uRing[i].z*1.3);
    q += v/l*w*(uPass>1.5 ? .015 : .12); light += w*.8; hot = clamp(hot+w, 0., 1.);
  }

  vec2 pv = q-uPat.xy; float pat = exp(-dot(pv,pv)/(uPat.z*uPat.z+1e-6)*9.)*uPat.w;
  q += normalize(pv+1e-4)*pat*uPat.z*.07; light += pat*1.1; hot = clamp(hot+pat*1.5, 0., 1.);

  light *= 1.+uBeat*.7;                            // the music, when it plays
  gl_Position = d<.15 ? vec4(3.) : vec4(q.x/uAspect, q.y, 0., 1.);
  gl_PointSize = max((1.05+light*1.75)*mix(1., uFew, bold*(1.-dust))*mix(1.12,1.,uDark)*(1.+uBeat*.35)*uPx*clamp(3./d,.45,2.6), 1.);
  vec3 tone = mix(mix(mix(uInk, uAccent, clamp(hot,0.,1.)), uOrb, orb*(1.-dust)), uPal[int(h(id+7.)*3.99)], uTint);
  light *= 1.+uTint*.2;
  vC = vec4(tone, clamp(clamp(light,0.,1.)*mix(uDim, 1., clamp(near+curious,0.,1.))*mix(1.45,1.,uDark)*uDawn, 0., 1.));
}`;

const FRAG = `#version 300 es
precision highp float; precision highp int;
in vec4 vC; out vec4 o; uniform float uDark;
void main(){ float l = length(gl_PointCoord-.5), a = vC.a*(1.-smoothstep(.32,.5,l)); if (a<.01) discard; o = vec4(vC.rgb*a, a*mix(1.,.6,uDark)); }`;

/* The photo itself, printed in grains that thin out where he turns to dust. */
const PORTRAIT = [290, 60, 930, 1260].map((v, i) => (i % 2 ? 890 - v : v - 585) / 1640);   // left, top, right, bottom of the cut-out, in the figure's own units
const PHOTO_VERT = `#version 300 es
in vec2 aC; uniform vec3 uA; uniform vec4 uBox; uniform float uAspect, uInside; out vec2 vT, vAt, vQ;
void main(){ vT = aC; vAt = mix(uBox.xy, uBox.zw, aC); vQ = vec2(vAt.x*(1.+.1*uInside), vAt.y*(1.+.1*uInside)-.05*uInside)*uA.z+uA.xy; gl_Position = vec4(vQ.x/uAspect, vQ.y, 0., 1.); }`;
const PHOTO_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vT, vAt, vQ; out vec4 o; uniform sampler2D uTex; uniform vec4 uPtr; uniform float uTime, uDark, uGrain;
${COVER}
float h(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  vec4 c = texture(uTex, vT);
  float part = c.a*cover(vAt, vQ, uPtr, uTime), solid = smoothstep(.72,1.,part), dot0 = 0.;
  vec2 g = gl_FragCoord.xy/uGrain, cell = floor(g);
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {        // scattered round grains, not a grid
    vec2 n = cell+vec2(x,y); float a = h(n), r = .62*step(h(n+7.), part*1.15)*(.55+.45*a);
    dot0 = max(dot0, 1.-smoothstep(r-.16, r, length(g-n-vec2(h(n+3.), h(n+5.)))));
  }
  float a = max(solid, dot0*step(.02,part)*smoothstep(.0,.3,c.a));
  vec3 rgb = c.rgb; float l = dot(rgb, vec3(.3,.59,.11));
  rgb = mix(vec3(l), rgb, 1.22)*mix(1.12, 1.24, uDark); rgb *= mix(vec3(1.), vec3(1.06,1.,.92), uDark);
  o = vec4(min(rgb,1.)*a, a);
}`;

/* The round photo is a mirror, and its glass is liquid: it bends the picture at the edge, and whatever touches it makes rings.
   On scroll it comes apart into grains, like the figure. */
const MIRROR_VERT = `#version 300 es
in vec2 aC; uniform vec4 uMirror; uniform float uAspect; out vec2 vP;
void main(){ vP = (aC*2.-1.)*vec2(1.,-1.)*1.18; vec2 q = uMirror.xy+vP*uMirror.z; gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); }`;
const MIRROR_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform float uTime, uDark, uGrain, uReal, uSoft; uniform vec4 uOpen, uShade; uniform vec3 uBg; uniform vec2 uLean; uniform vec3 uAccent; uniform vec4 uDrop[5];
// uOpen: how far it is open, how much more of the picture is seen then, and which part. uShade: where the words are, and how far the picture steps back there
${RIM}
float h(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  float r = length(vP); vec2 n = vP/max(r,1e-4); float e = r/rim(n, uTime);
  if (e > 1.) discard;
  vec2 bend = vec2(0.); float shine = 0.;
  for (int i=0;i<5;i++) {                                   // rings on the water: x, y, age, strength
    vec2 v = vP-uDrop[i].xy; float l = length(v)+1e-4, front = uDrop[i].z*.8;
    float w = sin((l-front)*19.)*exp(-pow((l-front)*4.2,2.))*uDrop[i].w*exp(-uDrop[i].z*1.35)*smoothstep(0.,.12,uDrop[i].z);
    bend += v/l*w; shine += w*dot(v/l, vec2(-.5,.86));
  }
  float lens = smoothstep(.7, 1., e); lens *= lens;
  vec2 at = vP*(1.+.27*lens)+bend*.075+uLean;
  vec2 spread = vec2(at.x,-at.y)*.393*mix(1., uOpen.y, uOpen.x)+vec2(uOpen.z, uOpen.w)*uOpen.x, more = spread*.02*(lens+length(bend)*.5);
  vec3 c = vec3(texture(uTex, .5+spread-more).r, texture(uTex, .5+spread).g, texture(uTex, .5+spread+more).b);      // written out: picking a colour by number comes out grey on some graphics drivers
  if (uOpen.x > .01) {                                      // seen this large it needs the blur of the moment itself, along the way he moved, and some film grain
    vec3 m = vec3(0.); for (int i=-3;i<=3;i++) m += texture(uTex, .5+spread+vec2(float(i)*.0065, float(i)*.0012)).rgb; c = mix(c, m/7., uOpen.x) + (h(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.055*uOpen.x;
  }
  float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.25)*mix(1.2, 1.24, uDark)*mix(vec3(1.), vec3(1.06,1.,.92), uDark);
  c *= 1.-mix(.3, .42, uDark)*smoothstep(.55, 1., e);                        // the glass is thick at the edge
  c += mix(uAccent, vec3(1.), .25)*lens*.2;
  vec2 L = vec2(-.55,.835); float up = max(dot(n,L),0.), dn = max(dot(n,-L),0.);
  float line = smoothstep(.93,.968,e)*(1.-smoothstep(.975,1.,e)), wide = smoothstep(.8,.93,e)*(1.-smoothstep(.93,.99,e));
  c += line*(pow(up,3.)*.95+.1)*vec3(1.)+line*pow(dn,4.)*mix(uAccent,vec3(1.),.45)*.75+wide*(pow(up,7.)*.3+pow(dn,9.)*.18);
  c += shine*mix(vec3(1.), uAccent, .35)*.55;
  c = mix(c, uBg, uShade.z*mix(.34, .9, smoothstep(-.34, .4, dot(vP, uShade.xy))));
  float part = smoothstep(0., .3, uReal*1.36-.36*e-.0), solid = smoothstep(.72,1.,part), dot0 = 0.;
  if (part < .999) {
    vec2 g = gl_FragCoord.xy/uGrain, cell = floor(g);
    for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 m = cell+vec2(x,y); float a = h(m), q = .62*step(h(m+7.), part*1.15)*(.55+.45*a); dot0 = max(dot0, 1.-smoothstep(q-.16, q, length(g-m-vec2(h(m+3.), h(m+5.))))); }
  }
  float a = max(solid, dot0*step(.02,part))*(1.-smoothstep(1.-uSoft, 1., e));
  o = vec4(clamp(c,0.,1.)*a, a);
}`;

/* Contact, the stars: a night with the shutter left open. Every star draws an arc around the one that does not move. */
const TRAIL_VERT = `#version 300 es
precision highp float; precision highp int; uniform vec4 uPole, uCalm, uNote; uniform float uAspect, uTime, uLong, uWide, uCount; out vec4 vT;
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_InstanceID), t = float(gl_VertexID/2)/40., s = float(gl_VertexID%2)*2.-1., k = h(id+4.), R = uPole.z*2.1+(uAspect+1.15)*pow((id+h(id+.3))/uCount, .85), a = h(id+2.)*6.2831853+uTime+(t-.5)*uLong*(.3+1.1*h(id+3.));
  vec2 p = uPole.xy+vec2(cos(a), sin(a))*(R+s*uWide*(.55+1.5*k*k*k)), by = abs(p-uCalm.xy)-uCalm.zw, by2 = abs(p-uNote.xy)-uNote.zw;
  vT = vec4(s, t, (.14+.62*pow(k, 2.6))*mix(.22, 1., smoothstep(-.03, .22, min(max(by.x, by.y), max(by2.x, by2.y)))), step(.62, h(id+5.))); gl_Position = vec4(p.x/uAspect, p.y, 0., 1.);
}`;
const TRAIL_FRAG = `#version 300 es
precision highp float; precision highp int; in vec4 vT; out vec4 o; uniform vec3 uInk, uHot; uniform float uOn;
void main(){ float a = (1.-smoothstep(.35, 1., abs(vT.x)))*smoothstep(0., .35, vT.y)*(1.-smoothstep(.94, 1., vT.y))*vT.z*uOn; o = vec4(mix(uInk, uHot, vT.w)*a, a); }`;
const rgb = (hex) => { const h = hex.trim().slice(1), n = h.length < 6 ? 1 : 2; return [0, 1, 2].map((i) => parseInt(h.slice(i * n, i * n + n).repeat(3 - n), 16) / 255); }, css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
/* Every colour is a token in index.css, and the canvases read them there. They need both themes, because they fade from one to the other, and they look again at every change of theme. */
const probes = {}, stale = new Set();
const paint = (...names) => {
  let got = null; stale.add(() => { got = null; });
  const read = (theme) => { const el = probes[theme] ??= document.body.appendChild(Object.assign(document.createElement('i'), { hidden: true })); el.dataset.theme = theme; const style = getComputedStyle(el), all = names.map((n) => rgb(style.getPropertyValue(n))); return names.length > 1 ? all : all[0]; };
  return { get light() { return (got ??= { light: read('light'), dark: read('dark') }).light; }, get dark() { return (got ??= { light: read('light'), dark: read('dark') }).dark; } };
};
/* A photo in Photos: the dust flies in, takes on the colours of its own spot in the picture and settles into it. On the way out it bursts
   towards you. uForm: 0 = loose, 1 = in place. uRim: the grains that never make it all the way and hang around the edges. */
const SHOT_VERT = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uTex; uniform vec4 uBox, uCut, uStory; uniform vec2 uGrid; uniform vec3 uInk; uniform float uAspect, uForm, uOut, uDot, uSpeck, uTime, uRim, uPour; out vec4 vC;
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_VertexID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43));
  vec2 uv = (vec2(mod(id, uGrid.x), floor(id/uGrid.x))+.5+(r.xy-.5)*.9)/uGrid, side = vec2(1.,-1.), stray = vec2(0.); float gone = 0.;
  if (uRim > .5) {
    float sgn = r.x<.5 ? 0. : 1., by = h(id+3.1), off = pow(r.z,2.4)*.3; gone = off;
    bool flat_ = by*(uBox.z+uBox.w) < uBox.z; uv = flat_ ? vec2(r.y, abs(sgn-r.w*.09)) : vec2(abs(sgn-r.w*.09), r.y);
    stray = (flat_ ? vec2((r.w-.5)*1.5, 1.-sgn*2.) : vec2(sgn*2.-1., (r.w-.5)*1.5))*(off-.14*min(uBox.z,uBox.w))+.01*vec2(sin(uTime*.5+id), cos(uTime*.43+id*1.7));
  }
  vec2 home = uBox.xy+(uv*2.-1.)*side*uBox.zw+stray;
  float f = smoothstep(r.z*.5, r.z*.5+.5, uForm), arc = sin(f*3.14159);
  vec2 far = mix(vec2((r.x*2.-1.)*(uAspect+.3), (r.w*2.-1.)*1.25), uBox.xy+(home-uBox.xy)*(1.9+r.w*2.2)+(r.xy-.5)*.7, uOut), way = home-far;
  vec2 q = mix(far, home, f)+vec2(-way.y, way.x)*arc*(r.w-.4)*.35*(1.-uOut)+.004*vec2(sin(uTime*1.3+id), cos(uTime*1.1+id*1.7))*(1.-f);
  if (uPour > .5 && uRim < .5) {      // the first one pours down from the line of Hell yeah, row by row
    f = smoothstep(uv.y*.5+r.z*.1, uv.y*.5+r.z*.1+.4, uForm); q = vec2(home.x+(r.x-.5)*.05*(1.-f)+sin(f*3.14159)*(r.w-.5)*.06, mix(uBox.y+uBox.w, home.y, f*f*(1.2-.2*f)));
  }
  vec2 near = abs(q-uStory.xy)-uStory.zw; float clear = mix(1., smoothstep(-.02, .07, max(near.x, near.y)), uRim);
  vec3 c = textureLod(uTex, uCut.xy+uv*uCut.zw, 2.).rgb; float l = dot(c, vec3(.3,.59,.11));
  vC = vec4(mix(uInk, mix(vec3(l), c, 1.15), mix(smoothstep(.3, .9, f), 1., uOut)), smoothstep(.02, .3, f)*mix(.35+.65*smoothstep(.2,.8,f), .85, uOut)*(1.-smoothstep(.06, .3, gone)*.8)*clear);
  gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uRim > .5 ? uSpeck*(.6+r.w*.9) : mix(uSpeck*(.7+r.w), uDot, f*f*f), 1.);
}`;
const SHOT_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec4 vC; out vec4 o;
void main(){ float a = vC.a*(1.-smoothstep(.36,.5,length(gl_PointCoord-.5))); if (a<.01) discard; o = vec4(vC.rgb*a, a); }`;
/* Which two of n photos (or years) the scroll is between, and how far it is from the one to the other. */
/* A section draws itself while it is near, and for a second longer. So whoever jumps far away does not leave half of it standing on the screen. */
const nearby = (at, reach = 1.1) => { let until = -1; return (time) => { if (Math.abs(world.section - at) <= reach) until = time + 1; return time < until; }; };
const turnAt = (roll, n = PHOTOS.length) => { const b = clamp(Math.round(roll), 1, n - 1); return { a: b - 1, b, go: REDUCED ? +(roll >= b) : clamp((roll - b + TURN) / (TURN * 2)) }; };
/* One photo turns into the next: the same grains, on their way from their place in the one to their place in the other. uGo: how far.
   uHow: the way they go fits the photo they are going to (see HOW). Some need the grains more than once. */
const SHEETS = { [HOW.indexOf('road')]: 2, [HOW.indexOf('metro')]: 3, [HOW.indexOf('cube')]: 2 }, TURN = 0.27;          // TURN: how much of the scroll around a border is spent changing
const MORPH_VERT = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D uTex, uNext; uniform vec4 uBox, uCut, uBox2, uCut2; uniform vec2 uGrid; uniform float uAspect, uGo, uHow, uShore, uSpeck, uTime; out vec4 vC;
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
float pop(float x){ return 1.-pow(1.-x, 3.); }
vec2 spin(vec2 v, float a){ return vec2(v.x*cos(a)-v.y*sin(a), v.x*sin(a)+v.y*cos(a)); }
vec2 comb(vec2 p){ vec2 s = vec2(1., 1.7320508), a = (floor(p/s)+.5)*s, b = (floor((p-s*.5)/s)+1.)*s; return dot(p-a,p-a) < dot(p-b,p-b) ? a : b; }        // the middle of the cell of the honeycomb this is in
void main(){
  float all_ = uGrid.x*uGrid.y, id = mod(float(gl_VertexID), all_); float sheet = floor(float(gl_VertexID)/all_); bool late = sheet > .5; int how = int(uHow+.5);
  vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43)); vec2 uv = (vec2(mod(id, uGrid.x), floor(id/uGrid.x))+.5+(r.xy-.5)*.9)/uGrid, side = vec2(1.,-1.), l = (uv*2.-1.)*side;
  vec2 a = uBox.xy+l*uBox.zw, b = uBox2.xy+l*uBox2.zw, q; float f = 0., tone = 0., lit = 1., big = 1., show = 1., TAU = 6.2831853;
  vec4 box = mix(uBox, uBox2, smoothstep(.1, .9, uGo)); vec3 tint = vec3(-1.);
  if (how == 1) {                                  // two leaves of a gate swing open, and close again as the other photo
    f = smoothstep(r.z*.12+.1*(1.-abs(l.x)), .8+r.z*.12+.08*(1.-abs(l.x)), uGo); float turn = f*3.14159, hinge = sign(l.x), x = (l.x-hinge)*box.z, deep = -x*hinge*sin(turn), near = 1./(1.-deep*.32);
    q = box.xy+vec2(hinge*box.z+x*abs(cos(turn)), l.y*box.w)*vec2(1., near); q.x += hinge*deep*.22; tone = smoothstep(.47, .53, f); lit = 1.-.35*sin(turn);
  } else if (how == 2) {                           // the road rushes past, out of the place where it disappears
    vec2 end = uBox2.xy+(vec2(.21,.21)*2.-1.)*side*uBox2.zw;
    if (!late) { f = smoothstep(r.z*.2, r.z*.2+.6, uGo); q = end+(a-end)*(1.+f*f*(5.+r.w*3.)); show = 1.-smoothstep(.55, 1., f); big = 1.+f*2.2; }
    else { f = smoothstep(.12+r.z*.26, .74+r.z*.26, uGo); q = end+(b-end)*f*f*(1.+.5*(1.-f))+vec2(0., .02)*sin(f*3.14159)*(r.w-.5); show = smoothstep(.02, .22, f); big = mix(.3, 1., f); tone = 1.; }
  } else if (how == 3) {                           // buds, that open one after the other
    vec2 n = vec2(floor(8.*uBox2.z/uBox2.w+.5), 8.), c = floor(uv*n); float k = c.x*31.+c.y*7.; vec2 heart = uBox2.xy+(((c+.5+(vec2(h(k), h(k+.5))-.5)*.5)/n)*2.-1.)*side*uBox2.zw, v = b-heart;
    f = clamp((uGo-h(k+.9)*.22-(1.-uv.y)*.14)/.62, 0., 1.); float in1 = smoothstep(r.z*.12, .4+r.z*.06, f), open = pop(clamp((f-.42)/.58, 0., 1.)), petal = .72+.5*cos(5.*atan(v.y, v.x)+k);
    q = mix(mix(a, heart+v*.16, in1)+vec2(0., .1*sin(in1*3.14159)*r.w), heart+spin(v, (1.-open)*2.4)*mix(petal*1.25, 1., open)*max(open, .16), step(.42, f)); tone = smoothstep(.3, .46, f); lit = 1.+.25*sin(open*3.14159);
  } else if (how == 4) {                           // the flowers are picked up, and build it from the ground
    float at = (1.-uv.y)*.44+r.z*.12; f = smoothstep(at, at+.43, uGo); float fly = sin(f*3.14159);
    q = mix(a, b, f)+fly*vec2((r.w-.5)*.75+.05*sin(f*17.+id), .16+.42*r.y); tone = smoothstep(.72, .98, f); big = 1.+.35*fly;
  } else if (how == 5) {                           // a metro passes: one photo leaves in it, the next one stops here
    float car = 2.*uBox2.z+.14, run = uBox.x+uBox.z+.14-uBox2.x+uBox2.z+2.*car, go = run*smoothstep(0., 1., uGo), speed = sin(uGo*3.14159); speed *= speed;
    q = late ? b+vec2(run-go-(sheet > 1.5 ? car*(r.y < .5 ? 1. : 2.) : 0.), 0.) : a-vec2(go, 0.); if (sheet > 1.5) show = smoothstep(.04, .2, uGo)*(1.-smoothstep(.6, .84, uGo));
    q.x += (r.w-.5)*speed*1.3; q.y = mix(q.y, box.y+(floor((q.y-box.y)/box.w*11.)+.5+(r.z-.5)*.28)*box.w/11., smoothstep(.25, .8, speed)); tone = late ? 1. : 0.; lit = 1.+.3*speed; big = 1.-.3*speed;
  } else if (how == 6) {                           // two wings close, and beat open again
    float g = clamp(uGo*1.16-abs(l.x)*.1-r.z*.06, 0., 1.), shut = smoothstep(0., .38, g), open = smoothstep(.42, .6, g)-.5*sin(clamp((g-.6)/.24, 0., 1.)*3.14159)+.0, w = g < .42 ? 1.-.94*shut : .06+.94*open;
    q = box.xy+l*box.zw*vec2(w, 1.); q.y += abs(l.x)*box.z*(1.-w)*.55+.07*(1.-w); q += .02*(1.-w)*vec2(sin(id), cos(id*1.7)); tone = smoothstep(.38, .44, g); lit = 1.-.3*(1.-w);
  } else if (how == 7) {                           // it gets dark, and the lamps are switched on, the brightest first
    f = smoothstep(r.z*.12, .4+r.z*.14, uGo); q = mix(a, b, f)-vec2(0., .1*sin(f*3.14159)*r.w); tone = f;
    float lum = dot(textureLod(uNext, uCut2.xy+uv*uCut2.zw, 3.).rgb, vec3(.3,.59,.11)), at = .5+.34*(1.-smoothstep(.02, .55, lum)), on = smoothstep(at, at+.1, uGo), flash = on*(1.-smoothstep(at+.05, at+.2, uGo));
    lit = mix(1.-.86*f, 1.+flash*1.2, on); big = 1.+flash*2.4*smoothstep(.25, .7, lum); show = mix(1.-.45*f, 1., on);
  } else if (how == 8) {                           // a cube: its three rows are turned, one after the other
    float row = min(floor(uv.y*3.), 2.), way = row == 1. ? -1. : 1., turn = smoothstep(.06+row*.25, .4+row*.25, uGo), busy = smoothstep(0., .08, uGo)*(1.-smoothstep(.9, 1., uGo)), angle = way*(turn-(late ? 1. : 0.))*1.5707963;
    vec2 tile = (vec2(min(floor(uv.x*3.), 2.), row)+.5)/3.; vec2 m = mix(tile, uv, 1.-.07*busy); m = (m*2.-1.)*side*box.zw;
    vec3 p = vec3(m.x*cos(angle)+box.z*sin(angle), m.y, box.z*cos(angle)-m.x*sin(angle)-box.z); float near = 1./(1.-p.z*.34);
    q = box.xy+p.xy*near; tone = late ? 1. : 0.; show = smoothstep(.02, .3, cos(angle)); lit = mix(.45, 1., cos(angle));
  } else if (how == 9) {                           // the cells of a honeycomb, each turned the wrong way, until they find out where they belong
    vec2 wide = vec2(uBox2.z/uBox2.w, 1.)*3.4, at = l*wide, c = comb(at), v = (at-c)/wide; float k = c.x*13.+c.y*57.+400., turns = floor(1.+h(k)*2.9)*(h(k+.3) < .5 ? -1. : 1.);
    float t0 = h(k+.7)*.2, away = smoothstep(t0, t0+.26, uGo), back = smoothstep(.3+t0, .5+t0, uGo), right = pop(clamp((uGo-.56-h(k+.9)*.26)/.18, 0., 1.)); vec2 mid = c/wide;
    vec2 rel = v*box.zw; rel = back > 0. ? spin(rel, turns*TAU/6.*2.*(1.-right))*mix(.9*back, 1., right) : rel*(1.-away); q = box.xy+mid*box.zw+rel+(r.xy-.5)*.02*away*(1.-back);
    tone = step(.0001, back); lit = 1.+.25*sin(right*3.14159); show = mix(1., .85, away*(1.-back));
  } else if (how == 10) {                          // everything sinks to the horizon, glows there, and night comes up out of it
    float low = uBox2.y+(.84*2.-1.)*-uBox2.w, down = smoothstep(r.z*.14+(1.-uv.y)*.08, .4+r.z*.1+(1.-uv.y)*.04, uGo), off = abs(uv.y-.84), up = smoothstep(.46+off*.16+r.z*.08, .74+off*.18+r.z*.08, uGo); vec2 line = vec2(uBox2.x+(r.x*2.-1.)*uBox2.z*(1.+.35*r.y), low+(r.w-.5)*.02);
    q = mix(mix(a, line, vec2(down, down*down)), b, up); tone = up; tint = mix(textureLod(uTex, uCut.xy+uv*uCut.zw, 2.).rgb, textureLod(uNext, uCut2.xy+vec2(uv.x, .8+.07*r.y)*uCut2.zw, 2.).rgb*1.25, down); lit = 1.+.3*down*(1.-up);
  } else if (how == 11) {                          // the sunset runs out to both sides and becomes the horizon of the road
    float low = uBox.y-(.84*2.-1.)*uBox.w, off = abs(uv.y-.84), down = smoothstep(r.z*.1+(1.-off)*.0+off*.06, .34+r.z*.08+off*.06, uGo), out1 = smoothstep(.22+r.w*.12, .62+r.w*.14, uGo); float x = (r.x*2.-1.)*(uAspect+.08);
    q = vec2(mix(a.x, x, out1), mix(mix(a.y, low, down*down), uShore, out1)+(r.y-.5)*.012*down+pow(r.y, 9.)*.14*out1); tone = 0.; tint = mix(textureLod(uTex, uCut.xy+uv*uCut.zw, 2.).rgb, textureLod(uTex, uCut.xy+vec2(uv.x, .8+.07*r.y)*uCut.zw, 2.).rgb*1.35, down);
    show = (1.-smoothstep(.72+r.z*.1, .9+r.z*.1, uGo))*mix(1., .75, out1); big = mix(mix(1., .7+.4*r.w, down), .34+.3*r.w, out1); lit = 1.+.35*out1;
  } else {                                         // the dust drifts across, from one side to the other
    float at = uv.x*.3+r.z*.16; f = smoothstep(at, at+.5, uGo); float fly = sin(f*3.14159); vec2 way = b-a;
    q = mix(a, b, f)+fly*vec2(.16+.3*(r.w-.3), .2*sin(uv.y*7.+f*4.)*(.4+r.y))+fly*vec2(-way.y, way.x)*(r.w-.5)*.4; tone = smoothstep(.35, .75, f);
  }
  vec3 c0 = textureLod(uTex, uCut.xy+uv*uCut.zw, 2.).rgb, c1 = textureLod(uNext, uCut2.xy+uv*uCut2.zw, 2.).rgb; vec3 c = tint.x >= 0. ? (how == 11 ? tint : mix(tint, c1, tone)) : mix(c0, c1, tone);
  c = mix(vec3(dot(c, vec3(.3,.59,.11))), c, 1.15)*lit;
  vec2 cell = mix(uBox.zw, uBox2.zw, smoothstep(.1, .9, uGo))/uGrid; float busy = smoothstep(0., .14, uGo)*(1.-smoothstep(.84, 1., uGo));
  vC = vec4(clamp(c, 0., 1.), show*mix(1., .92, busy)); gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uSpeck*sqrt(cell.x*cell.y)*mix(1.62, 1.3*(.72+.56*r.w), busy)*big, 1.);
}`;
const PRINT_VERT = `#version 300 es
uniform vec4 uBox; uniform float uAspect; out vec2 vT;
void main(){ vT = vec2(gl_VertexID&1, gl_VertexID>>1); vec2 q = uBox.xy+(vT*2.-1.)*vec2(1.,-1.)*uBox.zw; gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); }`;
const PRINT_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vT; out vec4 o; uniform sampler2D uTex; uniform vec4 uBox, uCut; uniform vec2 uLean; uniform float uGrain, uSolid;
float h(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float cloud(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
void main(){
  vec2 at = vT*2.*uBox.zw, side = min(at, 2.*uBox.zw-at); float deep = min(uBox.z, uBox.w)*.17, edge = min(side.x, side.y);
  float torn = cloud(at*9.+3.)*.6+cloud(at*23.)*.4, keep = smoothstep(0., .55, edge/deep-torn*.62), all_ = min(keep, uSolid*1.35-torn*.35);
  float a = clamp((all_*1.45-h(floor(gl_FragCoord.xy/uGrain)))/.45, 0., 1.); if (a < .01) discard;
  o = vec4(texture(uTex, uCut.xy+(.5+(vT-.5)*.975+uLean)*uCut.zw).rgb*a, a);
}`;

/* The words that ride on the orbits in Now: a strip of type standing on each one. It appears out of grains, and rises where the pointer passes. */
const SPAN = 180;
const WORDS_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA; uniform vec4 uPtr; uniform float uAspect, uTall, uWind, uBeat; uniform int uN; out vec2 vP; out float vNear, vHot;
${ORBIT}
vec3 put(float f, float up){ vec3 p = orbit(uN, f, 0., up); vNear = max(p.z/pow(.7, max(uStep-float(uN), 0.)), .8*uSet.z); p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.); p.y += uWind*.1; return vec3(p.xy*3./(3.-p.z), p.z); }
void main(){
  float f = (float(gl_VertexID>>1)/${SPAN}.*2.-1.)*3.14159265, side = float(gl_VertexID&1), u = (f-1.5707963-uTurn[uN])/6.2831853;
  vec2 v = put(f, .022).xy-uPtr.xy; vHot = exp(-dot(v,v)*16.)*uPtr.z*smoothstep(0., .5, vNear);        // under the pointer the words stand up, larger and lit
  vec2 q = put(f, (side-.24)*uTall*(1.+.42*vHot)+.022).xy; q.y += vHot*.03+uBeat*.012*sin(u*90.);
  vP = vec2(u, 1.-side); gl_Position = vec4(q.x/uAspect, q.y, 0., 1.);
}`;
const WORDS_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; in float vNear, vHot; out vec4 o; uniform sampler2D uTex; uniform float uOn, uGrain, uDim1; uniform vec3 uText, uLit;
float h(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  float t = texture(uTex, vP).r; if (t < .01) discard;
  float a = t*mix(.05, 1., smoothstep(-.35, .55, vNear))*mix(uDim1, 1., min(vHot*1.6, 1.));
  a *= uOn > .995 ? 1. : smoothstep(0., .25, uOn*1.25-h(floor(gl_FragCoord.xy/uGrain)));
  o = vec4(mix(uText, uLit, min(vHot*1.5, 1.))*a, a);
}`;
/* A year on the road, in letters of dust as tall as a gate. uAt: where it stands and how big its type is. uForm: 0 = loose dust, 1 = the year.
   uGone: it bursts as you walk through. uWet: its reflection on the road. uOpen: from here on the digits are unfinished; grains keep arriving and keep falling off.
   uHow: every year comes together the way it felt. 0 settles quietly from above, 1 comes along many winding ways that get straight, 2 is an outline before it is filled in,
   3 runs in by itself, row by row, 4 rises over the edge of the world. */
const YEAR_VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 aS; uniform vec3 uA, uInk, uHot; uniform vec4 uAt, uPtr; uniform vec4 uNextAt; uniform float uFloor, uForm, uGone, uHow, uOpen, uWide, uYaw, uAspect, uPx, uTime, uWet; out vec4 vC;
${EDGE}
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_VertexID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43));
  int how = int(uHow+.5); float wild = step(uOpen, aS.x), c = fract(uTime*.045+r.x);
  float turn = how==0 ? clamp(aS.y*1.3,0.,1.)*.8+r.z*.2 : how==1 ? clamp(aS.x/uWide+.5,0.,1.)*.55+r.z*.45 : how==2 ? (gl_VertexID%3==0 ? r.z*.3 : .6+r.z*.4) : how==3 ? clamp(aS.x/uWide+.5,0.,1.)*.8+h(floor(aS.y*26.))*.2 : r.z;
  float f = smoothstep(turn*.6, turn*.6+.4, uForm)*mix(1., smoothstep(0.,.12+.08*r.y,c)*(1.-smoothstep(.97,1.,c)), wild);
  vec3 spot = vec3(aS*uAt.w, 0.); spot.z = spot.x*uYaw+(r.w-.5)*.05; spot.xy += (.002+.004*wild)*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7));
  vec3 cloud = vec3((r.x-.5)*3.2, r.y*r.y*1.2, (r.w-.35)*1.7), from = cloud;
  if (wild < .5 && how==0) from = spot+vec3((r.x-.5)*.16+.05*sin(uTime*.7+id), .4+r.y*.9, (r.w-.5)*.4);
  if (wild < .5 && how==3) from = vec3(spot.x+.9+r.x*1.3, (floor(aS.y*26.)+.5)/26.*uAt.w, spot.z);
  float loft = wild>.5 || how==2 || how==4 ? .12 : 0., g = how==4 ? smoothstep(r.z*.2, r.z*.2+.5, uGone) : smoothstep(r.z*.5, r.z*.5+.5, uGone), seen = 1.;
  vec3 p = mix(from, spot, f); p.y += sin(f*3.14159)*loft*r.w;
  if (wild < .5 && how==1) { float k = 1.-f; p = spot+vec3(-2.6*k*(.6+.4*r.x), .55*k*sin(k*7.+r.y*6.28)+.25*k, k*(r.w-.3)*.9); }       // many winding ways, and all of them get straight
  if (how==4) { p = mix(p, vec3(rimAt()+(r.x*2.-1.)*rimWide()*1.25-uAt.x, mix(edge(0.), uFloor, smoothstep(.42, 1., uGone))-uAt.y, ${FAR_Z.toFixed(2)}-uAt.z), g*g); }           // it falls on the horizon, and the horizon sinks to the ground of the city
  else if (h(id+9.) < .7) { p = mix(p, vec3(aS*uNextAt.w, 0.)+uNextAt.xyz-uAt.xyz, g)+vec3((r.x-.5)*1.1, .16+.5*r.y, 0.)*sin(g*3.14159); }          // most of its dust runs ahead, and the next year is made of it
  else { p = mix(p, cloud+vec3(0.,0.,1.1*r.y), g); p.y += sin(g*3.14159)*.12*r.w; f *= 1.-g; }
  p = mix(p, vec3(p.x+(r.x-.5)*.05, -p.y*.6-(r.y-.3)*.03, p.z), uWet)+uAt.xyz;
  if (how==4) seen = max(smoothstep(-.02,.04,p.y-edge(p.x)), smoothstep(.3,.5,uGone));                                 // what is still behind the horizon
  p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.);
  float d = 3.-p.z; vec2 q = p.xy*3./max(d,.05), to = q-uPtr.xy; float near = exp(-dot(to,to)*22.)*uPtr.z; q += to/(length(to)+1e-4)*near*.08;
  float a = mix(.25, 1., f)*seen*smoothstep(-4.9,-3.6,p.z)*(1.-smoothstep(1.7,2.45,p.z))*smoothstep(0.,.12,uForm)*(how==4 ? 1. : 1.-smoothstep(.88,1.,uGone))*mix(1., .2, uWet);
  vC = vec4(mix(uInk, uHot, max(wild*step(.25,r.y), clamp(near*1.5+(1.-f)*step(.6,r.y),0.,1.))), a);
  gl_Position = d < .2 ? vec4(2.,2.,2.,1.) : vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uPx*(1.7+r.w*.9+near)*clamp(3./d,.45,3.2), 1.);
}`;
/* The strokes that go with the years: a few hundred short lines, always the same ones, and in every year they do what that year was about (form).
   0 lie on the horizon. 1 fall like rain, most of them quietly and a few that hit the road. 2 are needles that look around, then find one direction.
   3 are the lines a year is drawn with before it is solid. 4 are noise, until one straight line is left. 5 are first light. 6 become the towers of Noida. */
const STROKE_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA, uB, uInk, uHot; uniform vec4 uAt, uPtr; uniform float uFrom, uTo, uMix, uAgo, uNow, uWalk, uCount, uAspect, uPx, uTime, uOn, uWide, uTall, uYaw, uHalf, uUp, uCamX; uniform float uCuts[5]; out vec4 vC; out vec2 vT;
${EDGE}
${CITY}
const float PI = 3.14159265;
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
vec2 look(vec3 p){ p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.); return p.xy*3./max(3.-p.z, .3); }
vec2 page(vec2 e){ return look(uAt.xyz+vec3(e*uAt.w, e.x*uAt.w*uYaw)); }           // on the year itself, in em
void form(int k, float x0, float id, vec4 r, out vec4 l, out vec2 c){              // x0: 0 to 1 while this is the year you are at. l: both ends. c: how bright, how much accent
  l = vec4(0.); c = vec2(0.);
  if (k==0) {
    float u = (id+.5)/uCount*2.-1., w = rimWide(), x = rimAt()+u*w, n = w/uCount*.8; l = vec4(look(vec3(x-n, edge(x-n), ${FAR_Z.toFixed(2)})), look(vec3(x+n, edge(x+n), ${FAR_Z.toFixed(2)})));
    c = vec2((.12+.5*(1.-smoothstep(.05,.6,abs(u))))*(.7+.3*sin(uTime*.7+id*.21)), step(r.x, .6));
  } else if (k==1) {
    float heavy = step(.91, r.z), z = 1.3-mod(r.y*6.-uWalk, 6.), x = (h(id+7.)*2.-1.)*3.6, y = 1.9-fract(r.w*9.+uTime*mix(.06+.05*r.x, .4, heavy))*3., len = mix(.02+.035*r.x, .24, heavy), hit = clamp((-.62-y)/.44, 0., 1.);
    if (hit > 0.) { float w = .02+hit*mix(.05, .26, heavy); l = vec4(look(vec3(x-w, -.62, z)), look(vec3(x+w, -.62, z))); } else l = vec4(look(vec3(x, max(y, -.62), z)), look(vec3(x, max(y, -.62)+len, z)));
    c = vec2(mix(.42, 1., heavy)*(1.-hit)*smoothstep(-4.6, -2.6, z)*(1.-smoothstep(.7, 1.3, z)), heavy);
  } else if (k==2) {
    float cols = ceil(sqrt(uCount*uAspect*2./1.5)), rows = ceil(uCount/cols); vec2 at = vec2(-uAspect, -.5)+(vec2(mod(id, cols), floor(id/cols))+.5+(r.xy-.5)*.5)/vec2(cols, rows)*vec2(2.*uAspect, 1.5), end = look(vec3(rimAt(), -.5, ${FAR_Z.toFixed(2)})), to = uPtr.xy-at;
    float found = smoothstep(r.z*.4, r.z*.4+.6, clamp((x0-.14)/.3, 0., 1.)), a = sin(at.x*1.7+uTime*.35+sin(at.y*2.1-uTime*.23)*2.)*2.4+r.w*1.1, near = exp(-dot(to,to)*2.2)*uPtr.z*(1.-found), run = fract(r.w+uTime*.07);
    vec2 way = normalize(mix(normalize(mix(vec2(cos(a), sin(a)), to/(length(to)+1e-3), near)+1e-4), normalize(end-at), found)+1e-4); at = mix(at, end, found*run*.5);
    float n = (.017+.013*r.x)*(1.+near*.6)*mix(1., .35+1.5*smoothstep(0., 1.4, distance(at, end)), found); l = vec4(at-way*n, at+way*n); c = vec2(mix(.5+.4*near, .8*sin(run*PI), found)*smoothstep(.06, .3, distance(at, end)), -1.);
  } else if (k==3) {
    float line = mod(id, 13.), n = floor(uCount/13.), t0 = floor(id/13.)/n, t1 = t0+.7/n, W = uWide*.5, grown = clamp((clamp((x0+.04)/.32, 0., 1.)-line*.04)/.5, 0., 1.); vec2 a, b;
    if (line < 4.) { float y = line==0. ? 0. : line==1. ? uTall : line==2. ? uTall*.5 : uTall+.16, o = line==3. ? 0. : .42; a = vec2(mix(-W-o, W+o, t0), y); b = vec2(mix(-W-o, W+o, t1), y); }
    else if (line < 9.) { float x = uCuts[int(line)-4]; a = vec2(x, mix(-.12, uTall+.22, t0)); b = vec2(x, mix(-.12, uTall+.22, t1)); }
    else if (line < 11.) { bool last = line==10.; vec2 m = last ? vec2((uCuts[3]+uCuts[4])*.5-.02, uTall*.32) : vec2((uCuts[1]+uCuts[2])*.5, uTall*.5); float o = uTall*(last ? .36 : .56); a = m+o*vec2(sin(t0*2.*PI), cos(t0*2.*PI)); b = m+o*vec2(sin(t1*2.*PI), cos(t1*2.*PI)); }
    else { float o = line==11. ? 1. : -1.; a = mix(vec2(-W, 0.), vec2(W, uTall), t0)*vec2(o, 1.); b = mix(vec2(-W, 0.), vec2(W, uTall), t1)*vec2(o, 1.); }
    l = vec4(page(a), page(b)); c = vec2((line > 10.5 ? .3 : .62)*step(t0, grown), line==3. || (line > 8.5 && line < 10.5) ? 1. : 0.);
  } else if (k==4) {
    float tick = floor(uTime*4.+r.x*4.), a = h(id+tick*7.3)*2.*PI, n = .012+.03*h(id+tick*3.1), quiet = clamp((x0-.1)/.3, 0., 1.), gone = smoothstep(r.y*.65, r.y*.65+.14, quiet), one = step(r.z, .26), u = h(id+17.);
    vec2 at = vec2((h(id+tick*11.7)*2.-1.)*uAspect, mix(-.55, 1., h(id+tick*5.9))), d = vec2(cos(a), sin(a))*n; l = vec4(at-d, at+d); c = vec2((.35+.5*r.w)*(1.-gone), step(.8, r.w));
    if (one > .5) { float x = mix(-uWide*.5-.1, uWide*.5+.1, u); l = mix(l, vec4(page(vec2(x-.05, -.1)), page(vec2(x+.05, -.1))), smoothstep(.35+r.y*.25, .7+r.y*.3, quiet)); c = mix(vec2(.6, step(.8, r.w)), vec2(.9, 1.), quiet); }
  } else if (k==5) {
    float spokes = 64., k1 = mod(id, spokes), a = (k1+.5+(h(k1)-.5)*.5)/spokes*PI, out1 = .42+fract(floor(id/spokes)/ceil(uCount/spokes)+h(k1+.5)+uTime*.018)*2., n = .035+.03*r.x; vec2 m = look(vec3(rimAt(), -.8, ${FAR_Z.toFixed(2)})), d = vec2(cos(a), sin(a));
    l = vec4(m+d*(out1-n), m+d*(out1+n)); c = vec2(.85*smoothstep(.42, .7, out1)*(1.-smoothstep(.9, 2.3, out1))*(.6+.4*sin(k1*1.7+uTime*.5)), step(r.w, .7));
  } else {
    int row = r.z < .62 ? 0 : 1; float mid = uCamX*(row==0 ? 1. : .8), i = floor((mid+(r.y*2.-1.)*uHalf)/rowWide(row)), up, part = mod(id, 3.), q = r.w*.8; vec3 b = block(row, i); up = b.z*rise(row, i, uUp);
    vec2 a0 = part==0. ? vec2(b.x, up*q) : part==1. ? vec2(b.y, up*q) : vec2(mix(b.x, b.y, q), up), a1 = part==0. ? vec2(b.x, up*(q+.2)) : part==1. ? vec2(b.y, up*(q+.2)) : vec2(mix(b.x, b.y, q+.2), up); a0.x += uCamX-mid; a1.x += uCamX-mid; l = vec4(uB.xy+a0*uB.z, uB.xy+a1*uB.z); c = vec2(row==0 ? .8 : .45, step(.9, r.x));
  }
}
void main(){
  float id = float(gl_InstanceID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43)), l, l2; vec2 c, c2; vec2 e = vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.-1.;
  float m = smoothstep(r.w*.4, r.w*.4+.6, uMix); if (m < 1.) form(int(uFrom+.5), uAgo, id, r, l, c); else { l = vec4(0.); c = vec2(0.); } if (m > 0.) form(int(uTo+.5), uNow, id, r, l2, c2); else { l2 = l; c2 = c; } if (m >= 1.) { l = l2; c = c2; }
  l = mix(l, l2, m); float light = mix(c.x, c2.x, m)*uOn, hot = m < .5 ? c.y : c2.y; if (hot < 0.) hot = step(0., e.x);
  vec2 way = l.zw-l.xy; way = length(way) < 1e-5 ? vec2(1.,0.) : normalize(way); vec2 q = (e.x < 0. ? l.xy-way*uPx*.5 : l.zw+way*uPx*.5)+vec2(-way.y, way.x)*e.y*uPx;
  vC = vec4(mix(uInk, uHot, hot), light); vT = e; gl_Position = light < .004 ? vec4(2.,2.,2.,1.) : vec4(q.x/uAspect, q.y, 0., 1.);
}`;
const STROKE_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec4 vC; in vec2 vT; out vec4 o;
void main(){ float a = vC.a*(1.-smoothstep(.35, 1., abs(vT.y))); o = vec4(vC.rgb*a, a); }`;
const PLATE_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA; uniform vec4 uAt, uSpan; uniform float uYaw, uAspect, uFull; out vec2 vP; out float vNear, vHot;
void main(){
  vP = vec2(gl_VertexID&1, float(gl_VertexID>>1)*uFull); vNear = 1.; vHot = 0.; vec2 e = uSpan.xy+vP*uSpan.zw; vP.y = 1.-vP.y;
  vec3 p = uAt.xyz+vec3(e*uAt.w, e.x*uAt.w*uYaw); p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.);
  gl_Position = vec4(p.xy*3./(3.-p.z)*vec2(1./uAspect, 1.), 0., 1.);
}`;
/* One tower wall: its light, its edges and its windows. l: which row (0 is the front one). P: the spot in that row. S: the same spot as the front row, the pointer and the sun measure it.
   uWordAt: the left end of the word, its baseline, the size of its type. uTone: how much night, day, dawn and gold. uHand: the pointer. uWave: a press, passing. uPx: one pixel. uSharp: how much of the small things can be seen. */
const WALL = `
uniform sampler2D uTex; uniform vec4 uWordAt, uTone, uWave[3]; uniform vec3 uNear, uFar, uLit, uHot, uGlow, uSun, uHand; uniform float uWord, uTime, uDark, uPx, uSharp;
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float box(vec2 q, vec2 b, vec2 s){ q = 1.-smoothstep(b-s*.5, b+s*.5, abs(q)); return q.x*q.y; }
float spot(vec2 q, float r, float s){ return 1.-smoothstep(r-s*.5, r+s*.5, length(q)); }
/* What is in a window, and on the wall under it. Every window has something of its own. w: the window, from -1 to 1. e: one pixel there. */
vec3 room(vec3 c, vec3 glass, vec3 lamp, vec2 uv, vec2 id, float lit, float p){
  vec2 w = (uv-.5)/vec2(.315, .29), e = uPx/(vec2(${GX}, ${GY})*vec2(.315, .29)), q = vec2(w.x, w.y*1.255); float r = ch(id.x*7.3+id.y*31.1+5.), r2 = ch(r*977.), r3 = ch(r*431.+2.), way = r2<.5 ? -1. : 1., k = floor(r*10.), t = 0., d = 0.; bool own = id.x==20. && id.y==${Math.round(0.72 / GY)}.;
  vec3 cloth = mix(mix(glass, uFar, .4), lamp*.8, lit), solid = mix(glass*.66, lamp*.26, lit), in1 = mix(mix(glass, uFar, .16*(uTone.y+uTone.w)*smoothstep(-.2, .9, w.y+w.x*.5)), lamp*(.84+.2*w.y), lit);
  if (own) {                                      // the one that never goes dark: a desk, and a page that is still being written
    float row = floor((.52-w.y)/.17), typed = fract(uTime*.045)*7.; in1 = mix(uHot, uLit, .3)*(.62+.14*w.y);
    d = box(w-vec2(.06, .06), vec2(.66, .54), e); in1 = mix(in1, mix(uLit, vec3(1.), .35), d);
    if (row >= 0. && row < 6.) { float n = .2+.75*ch(row*3.+floor(uTime*.045)*11.), full = clamp(typed-row, 0., 1.); t = box(vec2(w.x+.5-n*full*.5, fract((.52-w.y)/.17)-.5), vec2(n*full*.5, .22), vec2(e.x, e.y/.17))*step(.01, full); in1 = mix(in1, row==0. ? uHot : uNear, t*d*.8); }
    in1 = mix(in1, uNear*.7, max(box(w-vec2(.06, -.58), vec2(.09, .12), e), box(w-vec2(0., -.8), vec2(1.1, .12), e)));
  } else if (k<2.) { d = abs(w.x)-(.42+.3*r2)+.05*sin(w.y*2.+r*40.); t = smoothstep(-e.x, e.x, d); in1 = mix(in1, cloth*(.94+.1*sin(w.x*24.)), t); }                                                    // curtains
  else if (k<3.) { t = smoothstep(-e.x, e.x, w.x*way-.1+.5*r3+.05*sin(w.y*2.4)); in1 = mix(in1, cloth*(.94+.1*sin(w.x*22.)), t); }                                                               // one that is half drawn
  else if (k<4.) { t = smoothstep(-e.y, e.y, w.y-mix(-.75, .35, r3)); in1 = mix(in1, cloth*(.86+.16*step(.3, fract(w.y*4.5))), t); }                                                            // a blind
  else if (k<5.) { vec2 o = q-vec2(way*.42, -.98); t = max(box(o, vec2(.17, .24), e), max(spot(o-vec2(-.14, .5), .2, e.x*2.), max(spot(o-vec2(.15, .56), .18, e.x*2.), spot(o-vec2(.0, .8), .19, e.x*2.)))); in1 = mix(in1, solid, t); }      // a plant
  else if (k<6.) { vec2 o = q-vec2(way*.3+.05*sin(uTime*.4+r*50.), 0.); t = max(spot(o-vec2(0., .22), .2, e.x*2.), max(spot((o-vec2(0., -.42))*vec2(1., .8), .36, e.x*2.), box(o-vec2(0., -.95), vec2(.36, .55), e)))*lit; in1 = mix(in1, solid, t); }      // somebody
  else if (k<7.) { float shelf = floor((w.y+.9)/.62), up = fract((w.y+.9)/.62), n = floor(w.x*5.5+20.); t = step(up, .1)+step(up, .32+.5*ch(n*3.+shelf*41.+r*90.))*step(ch(n+shelf*13.+r*50.), .74)*step(.12, abs(fract(w.x*5.5)-.5)*2.-.0); in1 = mix(in1, mix(solid, cloth, .45*ch(n*7.+shelf)), min(t, 1.)*step(w.y, .96)); }      // books
  else if (k<8.) { t = box(w-vec2(way*.2, .75), vec2(.025, .35), e); in1 = mix(in1, solid, t); in1 = mix(in1, mix(uLit, vec3(1.), .4), spot(q-vec2(way*.2, .4), .17, e.x*2.)*lit); }                    // a lamp on a cord
  if (!own && r3 > .3) in1 = mix(in1, c*.92, box(w-vec2(r3>.65 ? 0. : way*.34, 0.), vec2(.035, 1.2), e));                                                                                      // the frame
  if (!own && r3 > .72) in1 = mix(in1, c*.92, box(w-vec2(0., .42), vec2(1.2, .04), e));
  // the wall: a ledge, the line between two floors, and now and then a cooler or the washing
  vec2 s = uPx/vec2(${GX}, ${GY}); vec3 wall1 = c; wall1 = mix(wall1, mix(c, uFar, .3), box(uv-vec2(.5, .185), vec2(.38, .014), s)); wall1 *= 1.-.09*box(uv-vec2(.5, .0), vec2(.6, .025), s);
  if (r2 < .17) { vec2 o = uv-vec2(.36+.28*r3, .085); wall1 = mix(wall1, mix(c, uFar, .42), box(o, vec2(.17, .07), s)); wall1 = mix(wall1, c*.8, spot(vec2(o.x-.05, o.y*1.36), .055, s.x*1.5)); }
  else if (r2 > .9) { float n = floor((uv.x-.14)/.18), sway = .012*sin(uTime*1.3+n*1.7+r*20.); vec2 o = vec2(fract((uv.x-.14-sway*(.16-uv.y)*8.)/.18)-.5, uv.y-.15); wall1 = mix(wall1, mix(c, uFar, .5), box(uv-vec2(.5, .155), vec2(.4, .006), s)); if (n >= 0. && n < 4.) wall1 = mix(wall1, mix(mix(uFar, uLit, .35), uHot, step(.62, ch(n+r*70.))*.5), box(vec2(o.x, o.y+.03+.02*ch(n+r*33.)), vec2(.36, .035+.03*ch(n+r*33.)), vec2(s.x/.18, s.y))); }
  return mix(wall1, in1, p);
}
vec3 wall(int l, vec2 P, vec2 S, float i, vec3 b, float H, float g){
  float depth = float(l), night = uTone.x, day = uTone.y, gold = uTone.w+.6*uTone.z, x = P.x, u = (x-b.x)/(b.y-b.x);
  vec3 c = mix(uNear, uFar, l==0 ? 0. : l==1 ? .48 : .8); c = mix(c, uFar, (l==0 ? .34 : .2)*smoothstep(.55, 0., P.y));                            // mist lies between them
  float split = .36+.3*ch(i*9.+depth), side = (u<split) == (uSun.x<S.x) ? 1. : -1.; if (l==0) c *= 1.-.3*uWord*(1.-uDark)*(1.-night);           // by day the front row steps into the shade a little, so the word can be read
  c *= 1.+side*(.05+.09*(day+gold))*(l==0 ? 1. : .6);
  float rim = side>0. ? (uSun.x<S.x ? x-b.x : b.y-x) : 9.; c = mix(c, uGlow, gold*.6*smoothstep(.016, 0., rim)*uSun.z);  // the low sun catches one edge
  vec2 cell = l==0 ? vec2(${GX},${GY}) : l==1 ? vec2(.019,.03) : vec2(.016,.026), id = floor(P/cell), uv = fract(P/cell);
  if (l==0 && uSharp>0. && abs(P.x-20.5*${GX}) < .09) { vec2 o = (P-vec2(20.5*${GX}, ${((Math.round(0.72 / GY) + 0.5) * GY).toFixed(3)}))*vec2(1., .9); c = mix(c, uHot, uSharp*exp(-dot(o, o)*900.)*mix(.16, .5, night)); }                       // the light of the one window falls on the wall around it
  vec2 v0 = vec2((S.x-uWordAt.x)/uWordAt.z/uWordAt.w, .8-(S.y-uWordAt.y)/uWordAt.z); if (l<2 && uWord>0. && v0.x>0. && v0.x<1. && v0.y>0. && v0.y<1.) c += uLit*textureLod(uTex, v0, 4.5).r*uWord*mix(.07,.2,uDark)*(1.-.5*day);
  bool sharp = l==0 && uSharp>0., gap = l==1 && uWord>0.;
  if (P.y < H-cell.y*.35 && (sharp || gap || (abs(uv.x-.5) < .37 && abs(uv.y-.5) < .34))) {
    vec2 s = clamp(uPx/cell*vec2(1.2), vec2(.02), vec2(.09, .08)); float p = box(uv-.5, vec2(.315, .29), s);
    float r = ch(id.x*13.1+id.y*71.7+depth*7.), lit = step(fract(r+floor(uTime*.03+r*7.)*.37), (l==0 ? .25 : l==1 ? .2 : .14)*smoothstep(.35,1.,night)), hot = step(.82, ch(r*91.));
    if (l<2 && uWord>0.) {                                   // the word is written on the front row, and through the gaps on the row behind it
      vec2 grid = vec2(${GX},${GY}), own = floor(S/grid), at = (own+.5)*grid, t = vec2((at.x-uWordAt.x)/uWordAt.z, (at.y-uWordAt.y)/uWordAt.z); t = vec2(t.x/uWordAt.w, .8-t.y);
      bool in1 = t.x>0. && t.x<1. && t.y>0. && t.y<1.; float word = in1 ? smoothstep(.38,.5,textureLod(uTex, t, 1.).r) : 0., turn = step(r, uWord*1.02);
      if (l==1) { if (word*step(ch(own.x*13.1+own.y*71.7), uWord*1.02) > .5) { lit = 1.43; hot = 0.; p = box(fract(S/grid)-.5, vec2(.315, .29), s)*1.4; } else lit *= 1.-uWord*.7; }
      else { float room1 = step(abs(at.x), .94)*step(.14, at.y)*step(at.y, .8); lit = mix(lit, max(word, lit*step(.86, ch(r*37.))*.8*(1.-room1)), turn); hot = mix(hot, 0., word*turn); }
    }
    if (l==0) {
      vec2 v = S-uHand.xy; float call = 1.15*exp(-dot(v,v)*mix(85., 420., uSharp))*uHand.z;
      for (int n=0;n<3;n++) if (uWave[n].w > .02) { v = S-uWave[n].xy; float o = length(v)-uWave[n].z; call = max(call, uWave[n].w*exp(-o*o*mix(260., 900., uSharp))); }                                      // a press runs over the city as light
      lit = max(lit, step(ch(r*53.), call)); if (id.x==20. && id.y==${Math.round(0.72 / GY)}.) { lit = 1.; hot = 1.; }             // one window never goes dark
    }
    float glint = gold*uSun.z*step(.55, r)*exp(-pow((S.x-uSun.x-.12*(r-.5))*3.4, 2.));                                                      // and some of the glass
    vec3 lamp = mix(uLit, uHot, hot*.75), glass = mix(c*mix(.86, .62, uDark), uFar, .3*day), far = mix(c, glass, p*(l==2 ? .4 : .8));
    far = mix(far, mix(uLit, uGlow, .45), p*glint*.8); far = mix(far, lamp, min(p*lit*(l==0 ? 1. : l==1 ? .7 : .45), 1.));
    if (sharp) { vec3 near = room(c, mix(glass, mix(uLit, uGlow, .45), glint*.7), lamp, uv, id, lit, p); far = mix(far, near, uSharp); }
    c = far;
  }
  return c*(.955+.09*g);
}`;
/* The towers, solid, in front of the dust they came from. uCam: what the camera looks at, and how close; the rows behind are further away, so they move less.
   uTrain: where the metro is. uGone, uBack: on the way out, how far the front towers have come apart, and how much of the rest is left. */
const CITY_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA; uniform float uAspect; out vec2 vP;
void main(){ vec2 c = vec2(gl_VertexID&1, gl_VertexID>>1); vec2 q = vec2((c.x*2.-1.)*uAspect, uA.y+mix(-.2, 1.38, c.y)*uA.z); vP = (q-uA.xy)/uA.z; vP.x = (q.x-uA.x)/uA.z; gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); }`;
const LEAVES = `float leaves(float i, float n){ return .02+.12*ch(i*5.3+n*17.1)+.15*(2.-n); }`;                  // when a third of a tower lets go: the highest first, because they go to the bottom of the wall
const CITY_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; out vec4 o; uniform vec3 uCam; uniform float uGrow, uOn, uTrain, uGrain, uPan, uGone, uBack;
${CITY}
${LEAVES}
${WALL}
void main(){
  float g = h2(floor(vP/uGrain)), day = uTone.y, a = 0., wet = 1.; vec3 c = vec3(0.); vec2 V = vP;
  if (V.y < 0.) { float y = -V.y; V = vec2(V.x+(.0015+.05*y)*sin(y*150.+uTime*1.5+sin(V.x*9.+uTime*.4)*1.5), y*2.3+.002); wet = mix(.5, .62, uDark)*(1.-smoothstep(.0, .19, y))*uBack; }                 // the wet ground gives it all back
  // the metro, in front of everything
  float deck = step(.066, V.y)*step(V.y, .082), pillar = step(V.y, .07)*step(abs(fract(V.x/.31)-.5), .022);
  vec2 car = vec2(V.x-uTrain, V.y-.086); float train = step(0., car.y)*step(car.y, .046)*step(abs(car.x), .4-.02*smoothstep(.02,.046,car.y));
  if (deck+pillar+train > 0. && uGrow > .9 && g < uBack*1.3-.2) {
    a = 1.; c = uNear*mix(.72, 1.35, uDark);
    if (train > .5) { vec2 u = vec2(fract(car.x/.024), (car.y-.014)/.02); float door = step(abs(fract(car.x/.2)-.5), .015); c = mix(mix(uFar, uNear, .35), mix(uLit, uFar*1.05, day*.6), step(0.,u.y)*step(u.y,1.)*step(.14,u.x)*step(u.x,.9)*(1.-door)); if (car.y > .036) c = uHot; }
  } else for (int l=0; l<3; l++) {
    float depth = float(l), near = l==0 ? 1. : uCam.z/(1.+(uCam.z-1.)*(l==1 ? .72 : .5)); vec2 P = l==0 ? V : vec2(uCam.x*(1.-.2*depth)+(V.x-uCam.x)*near+uPan*depth*.5, uCam.y+(V.y-uCam.y)*near);
    if (P.y > (l==0 ? 1.15 : l==1 ? 1.38 : .84)) continue;
    float w = rowWide(l), i = floor(P.x/w); vec3 b = block(l, i); if (P.x<b.x || P.x>b.y || P.y>b.z+.2) continue;
    bool whole = l==0 && i>=-10. && i<10.; float up = whole ? uGrow : min(uGrow, uBack), H = b.z*(up<1. ? rise(l, i, up) : 1.), W = b.y-b.x, u = (P.x-b.x)/W, top = H, k = P.y>H ? ch(i*5.+depth*31.) : 0.;
    if (l<2 && !(l==0 && i==${SITE}.) && uGone<=0.) {                    // what stands on the roofs: tanks, stairs, a mast
      if (k<.6 && u>.12 && u<.36) top += .024; if (k>.25 && u>.52 && u<.84) top += .038; if (k>.8 && abs(u-.68)*W<max(uPx*1.1, .0014)) top += .15;
    }
    if (whole && uGone > leaves(i, clamp(floor(P.y/b.z*3.), 0., 2.))) continue;                       // this piece is on its way to become a stone
    float d = min(min(P.x-b.x, b.y-P.x), top-P.y); if (d<0. || H<.02) continue;
    a = step(g, d/(uGrain*1.6)); c = wall(l, P, V, i, b, H, g); break;
  }
  a *= wet<1. || vP.y<0. ? wet : smoothstep(-.005, .0, vP.y)*step(g*.9, .12+vP.y/.07); a *= smoothstep(0., .25, uOn*1.25-g);
  if (a < .01) discard; o = vec4(c*a, a);
}`;
/* On the way to Where to next the stones lie down and become the paper of the map, one square of it each. lays() is when a square starts: the ones around home first. */
const SQUARE = Math.PI / 12, SQUARES = { x: Math.floor((rad(ROAD[0][0] - MID) - 0.08) / SQUARE) - 6, y: -4, wide: 14, high: 9 };
const LAYS = `
float lays(vec2 t){ vec2 c = (t+.5)*${SQUARE.toFixed(6)}-vec2(${rad(ROAD[0][0] - MID).toFixed(4)}, ${rad(ROAD[0][1]).toFixed(4)}); return .03+.4*min(length(c)/1.9, 1.)+.07*fract(sin(dot(t, vec2(12.9898, 78.233)))*43758.5453); }
bool square(vec2 t){ return t.x >= ${SQUARES.x}. && t.x < ${SQUARES.x + SQUARES.wide}. && t.y >= ${SQUARES.y}. && t.y < ${SQUARES.y + SQUARES.high}.; }`;
/* The arcade in Principles. Every stone is a block with four corners of its own, laid by itself.
   aLow, aTop: its corners. aKind: front, back, which arch it belongs to, what it is (0 wall, 1 ring, 2 walkway, 3 timber; plus 4 times the square of the map it becomes, counted from 1). aTurn: when it is laid, how long that takes, a random number, 1 = the one that is a hair out of line. */
const STONE_VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 aLow; layout(location=1) in vec4 aTop; layout(location=2) in vec4 aKind; layout(location=3) in vec4 aTurn;
uniform vec3 uA, uTown, uSheet; uniform vec4 uArc, uPtr, uRing[3]; uniform float uAspect, uBe, uOut, uGone, uPut, uLay, uWork[7]; out float vLaid; out vec2 vU, vWas; out vec4 vS, vM; out vec3 vN, vP; out float vNew; flat out float vBay, vOf;
${CITY}
${LEAVES}
${SURF}
${LAYS}
vec2 rot(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(v.x*c-v.y*s, v.x*s+v.y*c); }
${EYE}
vec2 seen(vec3 p){ p = eye(p); float d = 3.-p.z*uA.z; return uAspect<.9 ? p.xy*uA.z*3./d+uA.xy : (p.xy*uA.z+uA.xy)*3./d; }
void main(){
  int f = gl_VertexID/6, c = gl_VertexID%6, bay = int(aKind.z), kind = int(mod(aKind.w, 4.)); vec2 u = c==0 ? vec2(0.) : c==1||c==4 ? vec2(1.,0.) : c==2||c==3 ? vec2(0.,1.) : vec2(1.);
  vec2 k[4] = vec2[4](aLow.xy, aLow.zw, aTop.xy, aTop.zw), mid = (k[0]+k[1]+k[2]+k[3])*.25, a, e; float z = mix(aKind.x, aKind.y, u.y), long1; vec3 n;
  if (f==0) { a = k[int(u.x)+2*int(u.y)]; z = aKind.x; n = vec3(0.,0.,1.); vS = vec4(length(k[1]-k[0]+k[3]-k[2])*.5, length(k[2]-k[0]+k[3]-k[1])*.5, 0., 0.); }
  else {
    int i = f==1 ? 0 : f==2 ? 2 : f==3 ? 0 : 1, j = f==1 ? 1 : f==2 ? 3 : f==3 ? 2 : 3; a = u.x<.5 ? k[i] : k[j]; e = k[j]-k[i]; vS = vec4(length(e), aKind.x-aKind.y, float(f), 0.); e = normalize(e+1e-6);
    n = vec3(f==1||f==4 ? vec2(e.y,-e.x) : vec2(-e.y,e.x), 0.);
  }
  float b = bay<0 ? 1. : uWork[bay], r1 = aTurn.z, r2 = fract(r1*7.13), r3 = fract(r1*13.7), form = bay<0 ? 1. : smoothstep(aTurn.x, aTurn.x+aTurn.y, b), left = 1.-form, spin = 0., odd = 0.; vec3 off = vec3(0.);
  vec2 out1 = normalize(mid-vec2(float(bay)*2., ${CURVE})+1e-4); vOf = bay<0 ? aTurn.x : -99.; vNew = 1.; vWas = vec2(0.);
  if (bay==0 || bay==6) {                          // out of the dust ahead, before the other side is there. The first version is crooked; the second is straight
    off = vec3(.25+.5*r1, (r2-.4)*.8, (r3-.3)*.8)*left; spin = (r1-.5)*2.6*left+(r2-.5)*.26*(1.-smoothstep(aTurn.x+aTurn.y, aTurn.x+aTurn.y+.2, b))*(1.-smoothstep(.85, 1., b));
  } else if (bay==1) off.y = .2*left;              // the same small move, over and over
  else if (bay==2) off.y = -.26*left;              // quietly, from below
  else if (bay==3) {                               // on a wooden frame, which is then taken away
    if (kind==3) { float g = clamp((b-.78-.07*r1)/.15, 0., 1.); off = vec3((r2-.5)*.7*g, -3.*g*g, .3*g); spin = (r3-.5)*2.4*g; form *= 1.-smoothstep(.75, 1., g); } else off.xy = out1*.3*left;
  } else if (bay==4) { off.z = .45*left; odd = aTurn.w*(1.-smoothstep(.86, .97, b))*(1.-uPut); off += vec3(out1*.02, .03)*odd; }   // one stone is a hair out of line, until it is not
  else if (bay==5) off = aTurn.w>.5 ? vec3(0., .95*left, 0.) : vec3((r1-.5)*.5, .3+.5*r2, (r3-.5)*.5)*left;   // without hurry, and the last one slowest of all
  float come = vOf>-90. ? 1. : smoothstep(r3*.5, r3*.5+.5, uBe), go = smoothstep(r1*.5, r1*.5+.5, uOut);
  off.y -= (1.-come)*.5; bool lies = aKind.w > 3.5 && uLay > 0.; if (lies) go = 0.; off += go*vec3((r1-.5)*.5, -1.5*go, (r3-.4)*.5); spin += go*(r2-.5)*.8; form *= come*(1.-go); vLaid = 0.;
  vec2 q0 = seen(vec3(mid, 0.)), to = q0-uPtr.xy; float near = exp(-dot(to,to)*26.)*uPtr.z;                       // the stones under the pointer lean out a little
  for (int i=0;i<3;i++) { vec2 v = q0-uRing[i].xy; near += exp(-pow((length(v)-uRing[i].z*1.5)*7.,2.))*uRing[i].w*exp(-uRing[i].z*1.3); }
  off.z += near*.05;
  vec3 p = vec3(mid+rot(a-mid, spin)+off.xy, z+off.z); n.xy = rot(n.xy, spin); vBay = aKind.z; vP = vec3(p.xy, (aKind.x-z)/(aKind.x-aKind.y)); vU = u; vN = n; vS.w = near; vM = vec4(float(kind), r1, form, kind==1 || bay!=4 ? odd : 0.);
  p = eye(p)*uA.z; float d = 3.-p.z;
  p.xy += uA.xy*(uAspect<.9 ? d/3. : 1.);
  if (vOf>-90. && uGone<1.) {                      // it was a third of a tower in Noida, and flies here from there
    float from = leaves(vOf, aTurn.y), m = clamp((uGone-from)/.52, 0., 1.), e2 = m*m*(3.-2.*m); vec3 t = block(0, vOf); vec2 c0 = vec2((t.x+t.y)*.5, t.z*(aTurn.y+.5)/3.); vWas = vec2(mix(t.x, t.y, a.x>mid.x ? 1. : 0.), t.z*(aTurn.y+(a.y>mid.y ? 1. : 0.))/3.);
    vec2 s0 = (vWas-c0)*uTown.z, s1 = p.xy*3./d-q0, way = mix(c0*uTown.z+uTown.xy, q0, e2)+sin(e2*3.14159)*vec2((r1-.5)*.12, .12+.22*r2);
    s1 = way+rot(mix(s0, s1, e2), sin(m*3.14159)*(r3-.5)*.44); d = mix(3., d, e2); p.xy = s1*d/3.; vNew = m; if (uGone<=from) form = 0.;
  }
  if (lies) {                                      // it lies down as one square of the map
    float tile = floor(aKind.w/4.)-1.; vec2 t = vec2(mod(tile, ${SQUARES.wide}.)+${SQUARES.x}., floor(tile/${SQUARES.wide}.)+${SQUARES.y}.), at = (t+vec2(a.x>mid.x ? 1. : 0., a.y>mid.y ? 1. : 0.))*${SQUARE.toFixed(6)}; at.y = max(at.y, ${rad(SOUTH).toFixed(4)});
    float m = clamp((uLay-lays(t))/.46, 0., 1.), e3 = m*m*(3.-2.*m), up = sin(e3*3.14159); vec3 s = surf(at, z<aKind.x-.001 ? -.05*(1.-e3) : .002)*uSheet.z; s.xy += uSheet.xy;
    float d1 = 3.-s.z; vec2 way = mix(p.xy*3./d, s.xy*3./d1, e3)+up*vec2((r1-.5)*.1, .1+.22*r2); d = mix(d, d1, e3)-up*.45; p.xy = way*d/3.; vLaid = m; if (m >= 1.) form = 0.;
  }
  gl_Position = form<.01 ? vec4(3.,3.,3.,1.) : vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d, d);
}`;
const STONE_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vU, vWas; in vec4 vS, vM; in vec3 vN, vP; in float vNew, vLaid; flat in float vBay, vOf; out vec4 o; uniform vec3 uFace, uTop, uShade, uPaper, uInk; uniform vec4 uArc, uLamp; uniform float uGrain, uPxl, uHigh, uFine;       // uLamp: a light in front of the wall: x, y, how strong, how far away
${CITY}
${WALL}
void main(){
  float g = h2(floor(gl_FragCoord.xy/uGrain)); vec2 e = min(vU, 1.-vU)*vS.xy; float d = min(e.x, e.y), y = gl_FragCoord.y/uHigh*2.-1.;
  float old = 3.*(1.-vNew)+3.*vLaid; if (vLaid > 0. && g > mix(1.2, 1.1*smoothstep(-1.75, -.55, 3.-1./gl_FragCoord.w)*smoothstep(-1.02, -.7, y), vLaid)) discard;
  if (g > d/uPxl+.15+old || g > vM.z*1.15 || g*.95 > (y+.97)/.3+old || g > (vP.y+8.4)/.7 || g > (7.5-1./gl_FragCoord.w)/1.8+old || (uArc.y < .9 && g > (vP.x+3.4)/1.7)) discard;
  float bay = floor(vP.x/2.+.5), lit = mix(exp(-pow((bay*2.-uArc.x)/1.25, 2.)), 1., clamp((1.-uArc.y)*.8+uArc.w, 0., 1.)), kind = vM.x; vec3 c;
  if (vN.z > .5) {                                 // the front: soft light from above, and every edge a little worn
    c = mix(uShade, uFace, .58+.36*smoothstep(-1.5, .6, vP.y)+.28*(vM.y-.5)); if (kind>.5 && kind<1.5) c = mix(c, uTop, .1);
    c = mix(c, uTop, .4*smoothstep(.018, .0, (1.-vU.y)*vS.y)); c = mix(c, uShade, .45*smoothstep(.02, .0, vU.y*vS.y));
    float ring = length(vP.xy-vec2(bay*2., ${CURVE})); c = mix(c, uHot, step(-.5, vBay)*lit*.2*exp(-max(ring-${SPAN_R}, 0.)*16.)*step(${CURVE}, vP.y)*step(${SPAN_R}-.05, ring));
    // the marks of the chisel, which only show where a light falls along the wall
    vec3 to = vec3(uLamp.xy-vP.xy, uLamp.w); float fall = uLamp.z*exp(-dot(to.xy, to.xy)*2.6);
    if (fall > .015) {
      float turn = (vM.y<.5 ? .62 : 2.3)+(fract(vM.y*7.7)-.5)*.5, mark = 0.; vec2 way = vec2(cos(turn), sin(turn)), q = vP.xy;
      if (uPxl < .0062) { float along = dot(q, way)*46.+.5*sin(dot(q, vec2(31., 17.))+vM.y*40.), n = floor(along), r = h2(vec2(n, floor(vM.y*999.))), cut = fract(dot(q, vec2(-way.y, way.x))*(9.+5.*r)+r*17.); mark = sin((along-n)*6.2832)*smoothstep(.0, .12, cut)*(1.-smoothstep(.5+.3*r, .72+.3*r, cut))*smoothstep(.012, .026, d)*smoothstep(.0062, .0026, uPxl); }
      vec2 lean = way*mark*.5, side2 = (vU-.5)*2.; lean += (e.x<e.y ? vec2(sign(side2.x), 0.) : vec2(0., sign(side2.y)))*(1.-smoothstep(.0, .013, d))*.9;
      float hit = max(dot(normalize(vec3(lean, 1.)), normalize(to)), 0.); fall -= .015;
      c = mix(c, mix(uTop, uHot, mix(.12, .3, uDark)), clamp(fall*hit*hit*mix(.95, .8, uDark), 0., 1.)); c = mix(c, uShade, fall*(1.-smoothstep(.1, .5, hit))*.5);
    }
  } else if (vN.y > .7 && kind > 1.5) c = uTop;
  else c = mix(uShade, uHot, (.1+.62*vP.z*vP.z*vP.z)*lit)*(.92+.16*vM.y);                                          // the inside of the arch: lit from behind
  if (kind > 2.5) c = mix(uTop, uHot, .3+.25*vM.y)*(vN.z > .5 ? 1. : .6);
  float fine = step(3.5, vBay)*step(vBay, 4.5)*step(.5, kind)*step(kind, 1.5)*step(.5, vN.z)*smoothstep(0., .12, uFine-.8*fract(vM.y*5.3));   // the fine work, drawn on every stone of its arch
  if (fine > 0.) { float w = uPxl*.8, l = 1.-smoothstep(w*.4, w*1.3, abs(d-.03)); l = max(l, 1.-smoothstep(.006, .006+w, length((vU-.5)*vS.xy))); c = mix(c, uHot, l*fine*mix(.3, .75, lit)*uArc.y); }
  c = mix(c, uHot, clamp(vM.w*.5+vS.w*.22, 0., .8)); c *= .955+.09*g;
  c = mix(c, uShade, smoothstep(3.7, 7.2, 1./gl_FragCoord.w)*.7);                                            // further away it goes back into the dark
  if (vLaid > 0.) c = mix(c, mix(uPaper, uInk, .05*(1.-smoothstep(uPxl*.5, uPxl*1.5, d)))*(.965+.07*g), smoothstep(.35, .95, vLaid));
  if (vNew < 1.) { vec3 b = block(0, vOf); c = mix(vN.z > .5 ? wall(0, vWas, vWas, vOf, b, b.z, g) : uNear*.8, c, smoothstep(.2, .92, vNew)); }      // its windows are still lit when it leaves
  o = vec4(c, 1.);
}`;
/* The light behind the arcade: it comes through every arch that stands, and the dust in the air makes it visible. uOpen: how much of each arch is there. uSun: where the light is behind it. uFrame: the wooden frame is still in the way. */
const SHAFT_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA; uniform vec4 uArc; uniform float uAspect, uWide; out vec2 vP;
${EYE}
void main(){
  vP = vec2(uArc.x+(float(gl_VertexID>>1)/16.*2.-1.)*uWide, (gl_VertexID&1)==0 ? -2.7 : 1.25); vec3 p = eye(vec3(vP, .09))*uA.z; float d = max(3.-p.z, .3); p.xy += uA.xy*(uAspect<.9 ? d/3. : 1.); gl_Position = vec4(p.x*3./uAspect, p.y*3., 0., d);
}`;
const SHAFT_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; out vec4 o; uniform vec3 uTint; uniform vec2 uSun; uniform float uOpen[7], uTime, uFrame, uOn, uGrain, uDark;
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float hole(vec2 q){
  float n = floor(q.x*.5+.5); if (n < 0. || n > 6.) return 0.; vec2 v = vec2(q.x-n*2., q.y-(${CURVE})); float in1 = 1.-smoothstep(${SPAN_R}-.02, ${SPAN_R}+.01, v.y<0. ? abs(v.x) : length(v));
  if (n == 3. && uFrame > 0.) { float a = degrees(atan(v.y, v.x)), near = min(abs(a-59.), min(abs(a-90.), min(abs(a-121.), min(abs(a-28.), abs(a-152.))))); in1 *= 1.-uFrame*(1.-smoothstep(2.5, 6., near)); }
  return in1*uOpen[int(n)];
}
void main(){
  float n = floor(vP.x*.5+.5), g = h2(floor(gl_FragCoord.xy/uGrain)), sum = 0.; vec2 from = vec2(n*2.+uSun.x, ${CURVE}+uSun.y), to = from-vP;
  for (int i=0; i<12; i++) { float t = (float(i)+g)/12.*.9; sum += hole(vP+to*t)*(1.-.5*t); }
  float far = length(to), a = atan(to.y, to.x), beam = .7+.34*smoothstep(.12, .7, far)*sin(a*7.+uTime*.11)*sin(a*17.-uTime*.07), light = sum/9.*beam*exp(-far*mix(1.3, .95, uDark))*mix(1., mix(.5, .2, uDark), hole(vP))*(1.-smoothstep(.6, 1., abs(vP.x-n*2.)))*mix(1., .5, smoothstep(.1, .5, -to.y))*uOn; if (vP.y < -1.2) light *= smoothstep(-2.7, -1.2, vP.y);
  if (light < .004) discard; o = vec4(uTint*light, light*mix(.75, .0, uDark));
}`;
/* The same arch in dust: the one being laid, and the next one, which is never finished. */
const GHOST_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA, uInk, uHot; uniform vec4 uArc, uPtr; uniform float uAspect, uPx, uTime, uBay, uForm, uOut, uOpen; out vec4 vC;
${EYE}
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_VertexID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43)); float e = h(id+7.), t = h(id+9.); vec3 s;
  if (r.x<.4) { float a = (e>.62 ? floor(r.y*20.)/19. : r.y)*3.14159, w = e<.36 ? ${SPAN_R} : e<.62 ? ${RING_R} : mix(${SPAN_R}, ${RING_R}, t); s = vec3(-cos(a)*w, ${CURVE}+sin(a)*w, 0.); }
  else if (r.x<.64) { float y = mix(-2.4, ${CURVE}, sqrt(r.y)); s = e<.5 ? vec3(e<.3 ? .74 : 1.26, y, 0.) : vec3(mix(.74, 1.26, t), floor(y*5.)/5., 0.); if (h(id+11.)<uOpen*.4) s.x = s.x-2.; }
  else if (r.x<.82) { float y = ${CURVE}+floor(r.y*6.)*.157, w = y-(${CURVE}); w = sqrt(max(${RING_R * RING_R}-w*w, 0.)); s = vec3(mix(w, 1., t)*(e<.5 ? -1. : 1.), y, 0.); }
  else s = vec3(r.y*2.3-1., e<.45 ? .52 : e<.9 ? .6 : mix(.52, .6, t), .08);
  if (h(id+13.) > .74) s.z = -.6; s.x += uBay*2.; s.xy += .0035*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7));
  float c = fract(uTime*.045+r.w), f = smoothstep(r.z*.5, r.z*.5+.5, uForm)*mix(1., smoothstep(0., .1+.1*r.y, c)*(1.-smoothstep(.95, 1., c)), uOpen), g = smoothstep(r.y*.5, r.y*.5+.5, uOut);   // grains keep arriving, and keep falling off
  vec3 p = mix(s+vec3((h(id+21.)-.3)*1.1, .25+.8*h(id+22.), (h(id+23.)-.4)*.9), s, f); p += g*(vec3(h(id+21.), h(id+22.), h(id+23.))-.5)*vec3(1.8, 1.2, 1.4);
  p = eye(p)*uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.);
  float d = max(3.-p.z, .2); vec2 q = p.xy*3./d, to = q-uPtr.xy; float near = exp(-dot(to,to)*22.)*uPtr.z; q += to/(length(to)+1e-4)*near*.07;
  vC = vec4(mix(uInk, uHot, clamp(step(.45, r.z)+near, 0., 1.)), clamp(uForm*3., 0., 1.)*mix(.12, .9, f)*(1.-g)*(s.z<-.1 ? .45 : 1.)*smoothstep(-.98, -.66, q.y));
  gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uPx*(1.5+r.w*.8+near)*clamp(3./d, .6, 2.)*mix(.62, 1., uArc.y), 1.);
}`;
/* The paper gives way under him: light on one side of the hollow, shade on the other. */
const HOLLOW = `vec3 hollow(vec3 c, vec2 at){ vec2 to = at-uDent.xy; float sunk = exp(-dot(to, to)*uDent.w)*uDent.z, tone = dot(to, vec2(-.5, .75))*uDent.w*sunk; vec3 low = mix(uInk, vec3(.05, .025, .012), uDark); return mix(c*(1.+clamp(tone*1.4, 0., .22)), low, clamp(-tone*1.5+sunk*1.1, 0., .5)); }`;
/* The paper world in Where to next. uTex: how far every spot is from the coast. uWhen: how far he has to walk before a spot is known. */
const SHEET_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA; uniform float uAspect; uniform ivec2 uGrid; out vec2 vAt; out vec3 vN, vP;
${SURF}
void main(){
  int q = gl_VertexID/6, c = gl_VertexID%6; vec2 k = vec2(q%uGrid.x, q/uGrid.x)+(c==0 ? vec2(0.) : c==1||c==4 ? vec2(1.,0.) : c==2||c==3 ? vec2(0.,1.) : vec2(1.));
  vAt = (k/vec2(uGrid)*2.-1.)*vec2(3.14159265, 1.57079633); vec3 p = surf(vAt, 0.); vN = bow; p = p*uA.z; p.xy += uA.xy; vP = p; float d = 3.-p.z; gl_Position = vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d, d);
}`;
const SHEET_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vAt; in vec3 vN, vP; out vec4 o; uniform sampler2D uTex, uWhen; uniform vec3 uPaper, uLand, uSea, uInk, uHot; uniform vec4 uBend, uFold, uDent, uLamp; uniform float uWalk, uGrain, uBe, uDark, uTime, uLay;       // uLamp: a lantern over what is not known yet: x, y, how strong, how small
${LAYS}
${HOLLOW}
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float line(float v, float w){ float f = fwidth(v); v = abs(fract(v+.5)-.5); return (1.-smoothstep(f*w*.5, f*w*.5+f, v))*min(1., .25/f); }
void main(){
  float g = h2(floor(gl_FragCoord.xy/uGrain)), curl = uBend.x, open = smoothstep(.35, .9, curl), top = mix(${rad(NORTH).toFixed(4)}, 1.571, open), foot = mix(${rad(SOUTH).toFixed(4)}, -1.571, open);
  float edge = min(min(top-vAt.y, vAt.y-foot)+open*.2, 3.14159-abs(vAt.x)+open*.2);                                    // the paper has a soft, torn edge, until its two sides meet
  if (g*.05+.012*sin(vAt.x*23.+vAt.y*31.) > edge || g > uBe*1.15) discard;
  if (uLay < 1.) { vec2 t = floor(vAt/${SQUARE.toFixed(6)}); float on = uLay-lays(t)-.46; if (square(t) ? on < 0. : g > on/.08) discard; }                        // only where a stone has already lain down
  float far = mix(smoothstep(-1.75, -.55, vP.z)*smoothstep(-1.02, -.7, vP.y*3./(3.-vP.z)), 1., max(uFold.y, smoothstep(0., .2, curl))); if (g > far*1.1) discard;            // further away it is only dust
  vec2 uv = vec2((vAt.x+${rad(MID).toFixed(5)})/6.2831853+.5, .5-vAt.y/3.14159265); bool front = gl_FrontFacing;
  float d = texture(uTex, uv).r*2.-1., px = fwidth(d)+.004, known; vec2 seen = texture(uWhen, vec2(vAt.x/6.2831853+.5, .5-vAt.y/3.14159265)).rg; seen.x *= 1.75;
  known = smoothstep(-.012, .03, uWalk+.045-seen.x-.03*(g-.5))*smoothstep(-.06, .06, seen.y-.06-.88*g);      // it ends in grains, not in a line
  vec2 off = vP.xy*3./(3.-vP.z)-uLamp.xy; float lamp0 = uLamp.z*exp(-dot(off, off)*uLamp.w), shown = (1.-known)*smoothstep(.0, .25, lamp0-.62*g-.04);
  float lat = line(vAt.y/.2617994, 1.), lon = line(vAt.x/.2617994, 1.)*smoothstep(1.5, 1.2, abs(vAt.y)); vec3 c = mix(uPaper, uInk, max(lat, lon)*mix(.05, .16, smoothstep(.1, .6, curl)));
  if (front && known+shown > .001) {
    float land = smoothstep(-px, px, d), shade = texture(uTex, uv+vec2(-.0022, .0036)).r*2.-1.;                         // land lies a little higher, and throws a shadow
    vec3 sea = mix(uSea, uPaper, .25+.4*smoothstep(0., -1., d)); sea = mix(sea, uInk, max(lat, lon)*.2);
    float wave = (1.-smoothstep(.0, px*1.4, abs(d+.24)))*.5+(1.-smoothstep(.0, px*1.4, abs(d+.5)))*.32+(1.-smoothstep(.0, px*1.4, abs(d+.76)))*.18; sea = mix(sea, uHot, wave*.55); sea *= 1.-.28*smoothstep(-.1, .25, shade)*(1.-land);
    vec3 ground = mix(uLand, uPaper, .22*smoothstep(.0, 1., d))*(1.+.12*smoothstep(.25, -.2, shade)); vec3 m = mix(sea, ground, land); m = mix(m, uHot, (1.-smoothstep(px*.6, px*2., abs(d)))*.8);
    c = mix(c, m, known); float rim = known*(1.-known)*4.; c = mix(c, mix(m, uHot, .1*uDark), shown*.8); c = mix(c, uHot, rim*.25);
  }
  float col = fract(vAt.x/.7853982+.5)-.5, crease = max(1.-smoothstep(0., .007, abs(col)*.785), 1.-smoothstep(0., .006, abs(vAt.y-.21))), panel = step(.5, fract(vAt.x/1.5707963)), worn = 1.-open;
  c = mix(c, uInk, (.035*panel+.02*step(.21, vAt.y)+.05*exp(-abs(col)*14.))*worn+uFold.x*.22*panel); c = mix(c, uLand, crease*.28*worn);         // where it was folded
  c = hollow(c, vAt); c = mix(c, uHot, lamp0*(1.-known)*mix(.03, .07, uDark));
  vec3 n = normalize(vN)*(front ? 1. : -1.); float lamp = dot(n, normalize(vec3(-.5, .62, .72))); c *= mix(1., .58+.5*smoothstep(-.35, .85, lamp), smoothstep(0., .5, curl)); if (!front) c = mix(uPaper, uSea, .5)*(.62+.3*max(lamp, 0.));
  c = mix(c, uHot, open*.35*pow(1.-clamp(abs(n.z), 0., 1.), 3.)); c *= 1.-.45*uDark*smoothstep(-.05, .4, vP.y*3./(3.-vP.z))*(1.-smoothstep(0., .3, curl));      // far away it goes back into the dark, so the words over it stay easy to read
  c *= .965+.07*g; o = vec4(c, 1.);
}`;
/* The road: solid where he has walked, dashes a little way ahead, and then nothing. */
const ROAD_VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec4 aAt; layout(location=1) in vec2 aSide; uniform vec3 uA; uniform float uAspect, uWide; out vec2 vS; out float vRun;
${SURF}
void main(){ vec3 p = surf(aAt.xy+aAt.zw*aSide.x*uWide, .006); vS = vec2(0., aSide.x); vRun = aSide.y; p = p*uA.z; p.xy += uA.xy; float d = 3.-p.z; gl_Position = vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d-.002-.08*(1.-smoothstep(.0, .25, uBend.x)), d); }`;
/* Dust over the map. What is not known yet floats about loose; when he comes by it settles, and the cities light up. */
const DOTS_VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=3) in vec2 aW; uniform vec3 uA, uInk, uHot; uniform vec4 uPtr, uLamp; uniform sampler2D uWhen; uniform float uAspect, uPx, uTime, uWalk, uBe, uDark; out vec4 vC;
${SURF}
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_VertexID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43)); vec2 at = aW*vec2(3.14159265,1.57079633); bool city = gl_VertexID%3==0;
  vec2 seen = textureLod(uWhen, vec2(at.x/6.2831853+.5, .5-at.y/3.14159265), 0.).rg; float known = smoothstep(0., .05, uWalk+.07-seen.x*1.75-.03*r.x)*step(.1+.8*r.y, seen.y); vec3 own = surf(at, .004)*uA.z; own.xy += uA.xy; vec2 off = own.xy*3./(3.-own.z)-uLamp.xy; known = max(known, smoothstep(.1+.5*r.x, .3+.5*r.x, uLamp.z*exp(-dot(off, off)*uLamp.w))); float loose = 1.-known, c = uBend.x;
  at += loose*((r.xy-.5)*vec2(.42,.34)*(1.-.75*c)+.02*vec2(sin(uTime*.4+id), cos(uTime*.33+id*1.3))); at = clamp(at, vec2(-3.1,-1.5), vec2(3.1,1.5));
  vec3 p = surf(at, .004+loose*(.02+(.06+.5*r.w)*r.z*r.z*(1.-.78*c))+sin(known*3.14159)*.12*r.w)*uA.z; p.xy += uA.xy; float d = 3.-p.z; vec2 q = p.xy*3./d, to = q-uPtr.xy; float near = exp(-dot(to,to)*22.)*uPtr.z; q += to/(length(to)+1e-4)*near*.06*loose;
  float open = smoothstep(.35, .9, c), inside = step(mix(${rad(SOUTH).toFixed(4)}, -1.6, open), at.y)*step(at.y, mix(${rad(NORTH).toFixed(4)}, 1.6, open)), light = mix(.34+.5*r.w, city ? .95 : .0, known)*(.75+.25*sin(uTime*(.5+r.y)+id));
  light *= inside*uBe*mix(1., smoothstep(-.12, .3, bow.z), smoothstep(.2, .7, c))*mix(smoothstep(-2.6, -.9, p.z), 1., max(uFold.y, smoothstep(0., .2, c)));
  vC = vec4(mix(uInk, uHot, clamp((city ? known : 0.)+near+step(.8, r.y)*loose, 0., 1.)), clamp(light+near*.4, 0., 1.)); gl_Position = d<.3 ? vec4(3.) : vec4(q.x*d/uAspect, q.y*d, (d-4.)/3.6*d-.02, d); gl_PointSize = max(uPx*(gl_VertexID==0 ? 9.+2.*sin(uTime*2.) : 1.3+(city ? 1.5*known : 0.)+r.w*.9)*clamp(3./d, .5, 2.4)*mix(.6, 1., clamp(uMap.z, 0., 1.)), 1.);
}`;
const ROAD_FRAG = `#version 300 es
precision highp float; precision highp int;
in float vRun; in vec2 vS; out vec4 o; uniform float uWalk, uBe, uAhead; uniform vec3 uHot;
void main(){
  float ahead = vRun-uWalk, dash = step(fract(vRun*70.), .5), a = ahead < 0. ? 1. : dash*(1.-smoothstep(uAhead*.3, uAhead, ahead)); a *= uBe*(1.-smoothstep(.6, 1., abs(vS.y))); if (a < .02) discard; o = vec4(uHot*a, a);
}`;
/* A word printed on the paper, that stands up when he comes by, one letter after the other. Every letter is a few layers, so it has a thickness. uUp: 0 = lies flat, 1 = stands. uCut: where each letter begins. A pointer pushes them over. */
const POP_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA, uSize, uText, uSide, uInk; uniform vec4 uPtr; uniform vec2 uAt; uniform float uAspect, uUp, uFlat, uCut[13]; uniform int uLetters, uLayers; out vec2 vP; out vec4 vTone;
${SURF}
void main(){
  int n = gl_InstanceID%uLetters, layer = uLayers-1-gl_InstanceID/uLetters; vP = vec2(mix(uCut[n], uCut[n+1], float(gl_VertexID&1)), gl_VertexID>>1); vec2 e = vec2((vP.x-.5)*uSize.x, (vP.y-.2)*uSize.y)/uMap.z; vP.y = 1.-vP.y;
  float late1 = .55/float(uLetters), t1 = clamp((uUp-late1*float(n))/.45, 0., 1.), up = 1.-(1.-t1)*(1.-t1)*(1.-t1)*cos(t1*7.5), turn = uFold.z*(1.-smoothstep(0., .5, uBend.x)); vec2 wx = vec2(cos(turn), sin(turn)), wy = vec2(-wx.y, wx.x);
  vec3 base = flat1(uAt, .004), mid = base; mid.xy += wx*((uCut[n]+uCut[n+1])*.5-.5)*uSize.x/uMap.z; mid = turned(mid, true)*uA.z; mid.xy += uA.xy; vec2 q = mid.xy*3./(3.-mid.z)+vec2(0., uSize.y*.3)-uPtr.xy; float push = exp(-dot(q, q)*26.)*uPtr.z*clamp(up, 0., 1.);
  float a = up*uMap.w*1.12*(1.-uFlat)-push*.75*(1.-uFlat), deep = float(layer)*uSize.x*0.+float(layer)*uSize.z*clamp(up, 0., 1.)/uMap.z; vec3 p = base;
  p.xy += wx*(e.x+uFlat*e.y*up*.5)+wy*(e.y*cos(a)*mix(1., mix(1., .55, clamp(up, 0., 1.)), uFlat)+deep*sin(a)); p.z += e.y*sin(a); p = turned(p, true)*uA.z; p.xy += uA.xy; float d = 3.-p.z, on = clamp(up, 0., 1.);
  vTone = uFlat > .5 ? vec4(0., 0., 0., on) : layer > 0 ? vec4(uSide, on) : vec4(mix(uInk, uText, on), mix(.5, 1., on)); gl_Position = vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d-.01, d);
}`;
const POP_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vP; in vec4 vTone; out vec4 o; uniform sampler2D uTex; uniform float uGrain, uOn, uDim;
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){ float t = texture(uTex, vP).r*vTone.a*uDim; if (t < .02 || h2(floor(gl_FragCoord.xy/uGrain)) > uOn*1.2) discard; o = vec4(vTone.rgb*t, t); }`;
/* Lines: a colour, and how far across and along the line. */
const LINE_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec4 vC; in vec2 vL; out vec4 o; void main(){ float a = vC.a*(1.-smoothstep(.6, 1., abs(vL.x)))*(vL.y < 0. ? 1. : step(fract(vL.y), .5)); if (a < .02) discard; o = vec4(vC.rgb*a, a); }`;
/* All the roads it could have been. They sway over the paper from where he stands, and one of them goes where you point. uTo: where it ends and where it bends. */
const TRY_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA, uHot; uniform vec4 uTo; uniform vec2 uHome; uniform float uAspect, uWide, uTime, uOn; out vec4 vC; out vec2 vL;
${SURF}
vec2 way(float t){ return mix(mix(uHome, uTo.zw, t), mix(uTo.zw, uTo.xy, t), t); }
void main(){
  float t = float(gl_VertexID>>1)/40., side = float(gl_VertexID&1)*2.-1.; vec2 at = way(t), dir = normalize(way(t+.01)-at+1e-5); at += vec2(-dir.y, dir.x)*side*uWide; vec3 p = surf(at, .008)*uA.z; p.xy += uA.xy; float d = 3.-p.z;
  vC = vec4(uHot, uOn*smoothstep(.04, .14, t)*(1.-smoothstep(.45, 1., t))); vL = vec2(side, 40.+length(uTo.xy-uHome)*t*15.-uTime*.55); gl_Position = d<.3 ? vec4(3.) : vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d-.002-.08*(1.-smoothstep(.0, .25, uBend.x)), d);
}`;
/* The thread that sews the paper together where its two sides meet. */
const SEW_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA, uHot; uniform float uAspect, uSewn, uOn; out vec4 vC; out vec2 vL;
${SURF}
void main(){
  float n = float(gl_InstanceID), k = n/33., t = clamp((uSewn*1.15-k)/.15, 0., 1.), u = float(gl_VertexID>>1)/6., side = float(gl_VertexID&1)*2.-1., lat = mix(-1.3, 1.3, k); vec2 at = vec2(3.14159265+(u*t-.5)*.1/cos(lat), lat+(u*t-.5)*.045);
  at.y += side*.0065; vec3 p = surf(at, .008+.012*sin(u*3.14159)+.12*(1.-t)*u)*uA.z; p.xy += uA.xy; float d = 3.-p.z; vC = vec4(uHot, uOn*step(.001, t)*smoothstep(-.05, .15, bow.z)); vL = vec2(side, -1.); gl_Position = vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d-.004, d);
}`;
/* Past the edge the map goes on, one square of paper for each of his steps. */
const TILE_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA; uniform float uAspect, uWalk, uOn; uniform vec2 uTiles[8]; out vec2 vAt; out float vNew;
${SURF}
float h(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){
  float n = float(gl_InstanceID), t = clamp((uWalk-.985-n*.0085)/.03, 0., 1.), go = 1.-(1.-t)*(1.-t)*(1.-t); int m = gl_VertexID/6, v = gl_VertexID%6; vec2 k = (vec2(m%6, m/6)+(v==0 ? vec2(0.) : v==1||v==4 ? vec2(1.,0.) : v==2||v==3 ? vec2(0.,1.) : vec2(1.)))/6., mid = (uTiles[gl_InstanceID]+.5)*${SQUARE.toFixed(6)}; vNew = uOn < 1. ? min(t, uOn) : t;
  vAt = mid+(k-.5)*${(SQUARE * 1.0).toFixed(6)}; float a = (1.-go)*(h(n+3.)-.5)*3.5, b = (1.-go)*(1.6+h(n+5.)); vec2 e = vAt-mid; e = vec2(e.x*cos(a)-e.y*sin(a), e.y*cos(a)+e.x*sin(a)); vec2 at = mid+vec2(e.x, e.y*cos(b))+(1.-go)*vec2(.25+.3*h(n+9.), (h(n+7.)-.5)*.6);
  vec3 p = surf(at, -.55*(1.-go)+e.y*sin(b)*.74-.001)*uA.z; p.xy += uA.xy; float d = 3.-p.z; gl_Position = t <= 0. ? vec4(3.) : vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d, d);
}`;
const TILE_FRAG = `#version 300 es
precision highp float; precision highp int;
in vec2 vAt; in float vNew; out vec4 o; uniform vec3 uPaper, uInk, uHot; uniform vec4 uDent; uniform float uGrain, uBe, uDark;
${HOLLOW}
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  float g = h2(floor(gl_FragCoord.xy/uGrain)); if (g > vNew*1.6 || g > uBe*1.15) discard; vec2 k = fract(vAt/${SQUARE.toFixed(6)}), e = min(k, 1.-k); float edge = min(e.x, e.y), px = fwidth(vAt.x)/${SQUARE.toFixed(6)}*1.2;
  vec3 c = mix(uPaper, uInk, .09*(1.-smoothstep(px*.5, px*1.6, edge))); c = mix(c, uHot, (1.-vNew)*.4+.25*exp(-edge*30.)*(1.-smoothstep(.6, 1., vNew)));
  o = vec4(hollow(c, vAt)*(.965+.07*g), 1.);
}`;
const TRIES = [[0.55, 1.2], [2.5, 0.95], [-0.25, 1.35], [1.25, 0.9], [-2.25, 1.0], [3.35, 1.05]];      // where else the road could go: which way, and how far
const TILES = [[12, 2], [12, 1], [12, 3], [13, 2], [13, 3], [12, 0], [13, 1], [14, 3]];      // which squares, the first ones first
const SHEET = paint('--paper', '--land', '--sea', '--map-ink');
const STONE = paint('--stone', '--stone-edge', '--stone-shade');      // front, edges that catch the light, shade
/* Cut and number the stones: their corners, which arch they belong to, and when each is laid. */
function quarry() {
  const list = [], deep = 42; let seed = 7; const any = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const block = (bay, kind, x0, x1, x2, x3, y0, y1, front, back) => list.push({ bay, kind, at: [x0, y0, x1, y0, x2, y1, x3, y1], front, back });
  const gap = (y) => 1 - Math.sqrt(Math.max(0, (RING_R - 0.03) ** 2 - (y - CURVE) ** 2)), row = (DECK - 0.08 - CURVE) / 6;
  for (let n = -1; n <= RULES.length; n++) {
    const mid = n * BAY, pier = mid + BAY / 2, last = n === RULES.length;
    if (n >= 0) for (let i = 0; i < 19; i++) {              // the ring. Its middle stone is the last to go in
      const a = Math.PI * (1 - i / 19), b = Math.PI * (1 - (i + 1) / 19), key = i === 9, r0 = SPAN_R - key * 0.03, r1 = RING_R + key * 0.035, p = (r, t) => [mid + r * Math.cos(t), CURVE + r * Math.sin(t)];
      if (!last || i < 3) list.push({ bay: n, kind: 1, ring: i, at: [...p(r0, a), ...p(r0, b), ...p(r1, a), ...p(r1, b)], front: key ? 0.06 : 0.03, back: -0.62, odd: +(n === 4 && i === 13) });
    }
    for (let k = 0; k < 8 && n >= 0; k++) if (!last || k < 3) block(k ? n : n - 1, 2, mid - 1 + k / 4, mid - 0.75 + k / 4, mid - 1 + k / 4, mid - 0.75 + k / 4, DECK - 0.08, DECK, 0.08, -0.68);
    if (!last) {
      block(n, 0, pier - (n < 0 ? 0.26 : 0.29), pier + 0.29, pier - (n < 0 ? 0.26 : 0.29), pier + 0.29, CURVE - 0.05, CURVE, 0.05, -0.64);
      for (let k = 0; k < deep; k++) { const y = CURVE - 0.05 - 0.2 * (k + 1); if (k % 2) block(n, 0, pier - 0.26, pier + 0.26, pier - 0.26, pier + 0.26, y, y + 0.2, 0, -0.6); else for (const m of [0, 1]) block(n, 0, pier - 0.26 + m * 0.26, pier + m * 0.26, pier - 0.26 + m * 0.26, pier + m * 0.26, y, y + 0.2, 0, -0.6); }
    }
    for (let k = 0; k < 6 && !last; k++) {                  // between the arches, over the pier: one stone on it, the rest reach out to the rings on both sides
      const y = CURVE + k * row, a = gap(y), b = gap(y + row), c = k % 2 ? 0.17 : 0.26, bank = n < 0 && pier - 0.26;
      if (a <= c + 0.07) { block(n, 0, bank || pier - a, pier + a, bank || pier - b, pier + b, y, y + row, 0, -0.6); continue; }
      block(n, 0, bank || pier - c, pier + c, bank || pier - c, pier + c, y, y + row, 0, -0.6);
      const cuts = [c]; while (Math.min(a, b) - cuts.at(-1) > 0.44) cuts.push(cuts.at(-1) + 0.3);
      cuts.forEach((from, m) => { const lo = cuts[m + 1] ?? a, hi = cuts[m + 1] ?? b; if (n >= 0) block(n, 0, pier - lo, pier - from, pier - hi, pier - from, y, y + row, 0, -0.6); if (n + 1 < RULES.length || m < 1) block(n + 1, 0, pier + from, pier + lo, pier + from, pier + hi, y, y + row, 0, -0.6); });
    }
  }
  for (let k = 0; k < 17; k++) { const y = DECK - 0.08 - 0.2 * (k + 1), s = (k % 2) * 0.22; for (let m = 0; m < 5; m++) block(-1, 0, -1.26 - 0.45 * (m + 1) + s * (m < 4), -1.26 - 0.45 * m + s * (m > 0), -1.26 - 0.45 * (m + 1) + s * (m < 4), -1.26 - 0.45 * m + s * (m > 0), y, y + 0.2, 0, -0.6); }   // the ground it starts from
  for (let k = 0; k < 9; k++) block(-1, 2, -1.25 - k * 0.25, -1 - k * 0.25, -1.25 - k * 0.25, -1 - k * 0.25, DECK - 0.08, DECK, 0.08, -0.68);
  // the wooden frame under the fourth arch
  const beam = (x0, y0, x1, y1, w) => { const l = Math.hypot(x1 - x0, y1 - y0), a = -(y1 - y0) / l * w, b = (x1 - x0) / l * w, m = 3 * BAY; list.push({ bay: 3, kind: 3, at: [m + x0 - a, y0 - b, m + x1 - a, y1 - b, m + x0 + a, y0 + b, m + x1 + a, y1 + b], front: -0.12, back: -0.2 }); };
  for (let i = 0; i < 12; i++) { const a = Math.PI * i / 12, b = Math.PI * (i + 1) / 12, r = SPAN_R - 0.02; beam(Math.cos(a) * r, CURVE + Math.sin(a) * r, Math.cos(b) * r, CURVE + Math.sin(b) * r, 0.013); }
  for (const a of [28, 59, 90, 121, 152]) { const t = a * Math.PI / 180; beam(0, CURVE + 0.02, Math.cos(t) * (SPAN_R - 0.03), CURVE + Math.sin(t) * (SPAN_R - 0.03), 0.011); }
  beam(-SPAN_R, CURVE, SPAN_R, CURVE, 0.016); beam(-0.5, CURVE, -0.5, -2.4, 0.016); beam(0.5, CURVE, 0.5, -2.4, 0.016); beam(-0.5, -1.5, 0, CURVE, 0.011); beam(0.5, -1.5, 0, CURVE, 0.011);

  list.sort((a, b) => (a.at[1] < -3) - (b.at[1] < -3) || a.bay - b.bay);   // arch by arch, so only the ones on the screen are drawn, and the feet of the piers last: they are only seen from far away
  // when each stone is laid, from 0 (the arch is not there) to 1 (it stands), and how long that takes
  for (const s of list) { s.x = (s.at[0] + s.at[2] + s.at[4] + s.at[6]) / 4 - s.bay * BAY; s.y = (s.at[1] + s.at[3] + s.at[5] + s.at[7]) / 4; s.rnd = any(); s.high = clamp((s.y + 2.9) / 3.5); s.crown = s.y > 0.3 && Math.abs(s.x) < 0.32; }
  const steady = list.filter((s) => s.bay === 1 && s.kind !== 2 && s.y > -3).sort((a, b) => Math.round((a.y - b.y) * 12) || a.x - b.x);
  const step = ({ bay, x, rnd, crown }) => {             // the walkway: every slab lands just before his next step
    if (bay === SLOW && crown) return [0.93, 0.07];
    const { work: [w0, w1], walk: [v0, v1] } = RULES[bay], from = bay ? WAITS : -1, to = bay === SLOW ? -0.48 : 0; let v = v0; while (v < v1 && from + (to - from) * ease(v, v0, v1) < x - 0.34) v += 0.005;
    return [clamp((v + Math.max(0, x - 0.34 - to) * 0.12 - w0) / (w1 - w0) - 0.09 + 0.02 * rnd, 0, 0.9), 0.09];
  };
  for (const s of list) [s.from, s.long] = s.kind === 2 && RULES[s.bay] ? step(s) : ({
    0: () => { let t = 0.45 + 0.44 * clamp((s.x + 0.2) / 1.2); if (s.x < 0) { t = 0; while (t < 0.5 && ease(t, 0, 0.485) < s.x + 0.66) t += 0.01; } return [Math.max(0, t - 0.06 + 0.03 * s.rnd), 0.1]; },   // out over nothing, a little ahead of him
    1: () => [Math.max(0, steady.indexOf(s)) / steady.length * 0.78, 0.035],
    2: () => [s.high * 0.42, 0.26],
    3: () => (s.kind === 3 ? [0.08 * s.rnd, 0.08] : s.kind === 1 ? [0.14 + 0.32 * (1 - Math.abs(s.ring - 9) / 9), 0.08] : [0.04 + 0.38 * s.high, 0.1]),
    4: () => [0.3 * s.high + 0.1 * s.rnd, 0.18],
    5: () => (s.ring === 9 ? [0.55, 0.37] : s.crown && s.kind === 0 ? [0.88, 0.08] : [0.3 * s.high + 0.08 * s.rnd, 0.25]),
    6: () => [0.35 + 0.4 * clamp(s.x + 1), 0.25],
  }[s.bay] || (() => [0, 1]))();
  // the stones on this side were towers in Noida: the ones you see best come from the middle of the city, and what stood on the left goes to the left
  const bank = list.filter((s) => s.bay === -1 && !s.kind && s.at[1] > -3).sort((a, b) => Math.hypot(a.x - 0.75, a.y + 0.1) - Math.hypot(b.x - 0.75, b.y + 0.1)), towers = Array.from({ length: 20 }, (_, i) => (i % 2 ? -(i + 1) / 2 : i / 2)), pieces = towers.flatMap((i) => [0, 1, 2].map((n) => [i, n]));
  for (const s of list) if (s.bay === -1) [s.from, s.long] = [-99, 0];
  for (let k = 0; k < 60; k += 30) {                       // laid from the ground up: the tops of the towers go first, and lie at the bottom
    const rows = bank.slice(k, k + 30).sort((a, b) => a.y - b.y), group = pieces.slice(k, k + 30);
    for (const n of [2, 1, 0]) { const from = group.filter((p) => p[1] === n).sort((a, b) => a[0] - b[0]); rows.splice(0, 10).sort((a, b) => a.x - b.x).forEach((s, m) => { [s.from, s.long] = from[m]; }); }
  }
  // the stones that can be seen last become the map: column by column, the high ones furthest away
  const last = list.filter((s) => s.bay >= 2 && s.bay <= 5 && s.kind < 3 && s.at[1] > -2.2).sort((a, b) => Math.abs(b.x + b.bay * BAY) - Math.abs(a.x + a.bay * BAY)).slice(0, SQUARES.wide * SQUARES.high).sort((a, b) => a.x + a.bay * BAY - b.x - b.bay * BAY);
  for (let i = 0; i < SQUARES.wide; i++) last.slice(i * SQUARES.high, (i + 1) * SQUARES.high).sort((a, b) => a.y - b.y).forEach((s, j) => { s.square = j * SQUARES.wide + i + 1; });
  const near = list.findIndex((s) => s.at[1] < -3);
  return { from: Array.from({ length: RULES.length + 3 }, (_, n) => { const at = list.findIndex((s) => s.bay >= n - 1); return at < 0 || at > near ? near : at; }), all: new Float32Array(list.flatMap((s) => [...s.at, s.front, s.back, s.bay, s.kind + 4 * (s.square || 0), s.from, s.long, s.rnd, s.odd || +(s.bay === SLOW && (s.ring === 9 || (s.crown && s.kind !== 1)))])) };
}
/* On a slow device: the city as it was painted small, stretched to size. */
const COPY_VERT = `#version 300 es
precision highp float; precision highp int; out vec2 vP;
void main(){ vP = vec2(gl_VertexID&1, gl_VertexID>>1); gl_Position = vec4(vP*2.-1., 0., 1.); }`;
const COPY_FRAG = `#version 300 es
precision highp float; precision highp int; in vec2 vP; out vec4 o; uniform sampler2D uTex;
void main(){ o = texture(uTex, vP); if (dot(o, vec4(1.)) < .004) discard; }`;
/* The tower that is still going up, in dust, with its crane. uFloors: how many floors it has so far. */
const SITE_VERT = `#version 300 es
precision highp float; precision highp int;
uniform vec3 uA, uHot, uInk; uniform float uAspect, uFloors, uOn, uTime, uPx; out vec4 vC;
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_VertexID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43));
  float left = ${(SITE * 8 * GX + 0.012).toFixed(3)}, wide = .13, base = .3, f = .045, top = base+uFloors*f, light = .8, hot = 1.; vec2 p;
  if (r.x<.66) {
    float n = floor(r.y*12.), y = base+(n+1.)*f, up = clamp(uFloors-n, 0., 1.), c = fract(uTime*.05+r.w), fresh = smoothstep(4., 0., uFloors-n);
    p = r.z<.62 ? vec2(left+wide*h(id+7.), y) : vec2(left+wide*(floor(h(id+7.)*4.)+.03+.04*r.z)/3.1, y-f*h(id+9.));
    float land = mix(1., smoothstep(0.,.14,c)*(1.-smoothstep(.95,1.,c)), fresh);
    p = mix(p+vec2((r.w-.5)*.25, .16+.2*r.y), p, land); light = (.55+.35*r.w)*smoothstep(0.,.3,up)*mix(.4,1.,land); hot = mix(.35, 1., fresh);
  } else {
    float mast = left+wide*.62, peak = top+.19, turn = cos(uTime*.11)*.8+.2*sign(cos(uTime*.11)), t = h(id+7.), part = h(id+9.);
    if (part<.3) p = vec2(mast+(r.w-.5)*.006+.008*(step(.5,r.z)-.5), mix(top-.02, peak+.035, t));
    else if (part<.72) p = vec2(mast+turn*mix(-.09,.24,t), peak+.004*step(.5,r.z));
    else if (part<.84) p = mix(vec2(mast, peak+.035), vec2(mast+turn*(r.z<.5 ? .2 : -.08), peak+.004), t);
    else { float drop = .07+.05*sin(uTime*.17); p = vec2(mast+turn*.17, peak-drop*t); if (part>.94) p = vec2(mast+turn*.17+(r.z-.5)*.022, peak-drop-.012*r.w); }
    light = .85;
  }
  p += .0012*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7)); vec2 q = p*uA.z+uA.xy;
  vC = vec4(mix(uInk, uHot, hot), light*smoothstep(r.w*.5, r.w*.5+.5, uOn)); gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uPx*(1.6+.7*r.w), 1.);
}`;
/* The strip itself: the words spread evenly around the whole orbit. em is the size of the type, where the orbit's radius is 1. */
async function stripOf(words, em, widest) {
  const around = Math.PI * 2 / em, w = Math.min(widest, 4096), size = w / around, face = `${size}px "Faculty Glyphic"`;
  await document.fonts.load(face, words.join(''));
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = Math.round(size * 1.5);
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.font = face; x.fillStyle = '#fff';
  const wide = words.map((t) => x.measureText(t).width), gap = (w - wide.reduce((a, b) => a + b)) / words.length;
  let at = gap / 2; words.forEach((t, n) => { x.fillText(t, at, c.height * 0.76); at += wide[n] + gap; });
  return { c, first: (gap / 2 + wide[0] / 2) / w };                        // where the middle of the first word is, 0 to 1
}

const INK = paint('--dust'), PAGE = paint('--bg'), TEXT = paint('--text'), ACCENT = paint('--accent');

const IDLE = 20, PHOTO_AT = SECTIONS.findIndex((s) => s.id === 'photos'), ROAD_AT = PHOTO_AT + 1, CITY_AT = ROAD_AT + 1, ARCH_AT = CITY_AT + 1, WORLD_AT = ARCH_AT + 1;

/* The towers at night, by day, at first light and in the low sun: the near ones, then the far ones. */
const TOWN = [paint('--near-night', '--near-day', '--near-dawn', '--near-gold'), paint('--far-night', '--far-day', '--far-dawn', '--far-gold')];

const ORB = { sun: paint('--sun'), moon: paint('--moon') };

/* The four colours a photo is mostly made of, found once per photo. */
const palettes = new WeakMap();
function paletteOf(img) {
  if (palettes.has(img) || !img.complete || !img.naturalWidth) return palettes.get(img) || null;
  let found = null;
  try {
    const c = document.createElement('canvas'), n = 20; c.width = c.height = n;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
    const d = x.getImageData(0, 0, n, n).data, px = Array.from({ length: n * n }, (_, i) => [d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255]);
    const far = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
    found = [px[0]];
    while (found.length < 4) found.push(px.reduce((best, p) => { const v = Math.min(...found.map((f) => far(p, f))); return v > best[1] ? [p, v] : best; }, [px[0], -1])[0]);   // start from colours that differ
    for (let k = 0; k < 6; k++) {
      const sum = found.map(() => [0, 0, 0, 0]);
      for (const p of px) { const i = found.reduce((b, f, n2) => (far(p, f) < far(p, found[b]) ? n2 : b), 0); sum[i][0] += p[0]; sum[i][1] += p[1]; sum[i][2] += p[2]; sum[i][3]++; }
      found = sum.map((t, i) => (t[3] ? [t[0] / t[3], t[1] / t[3], t[2] / t[3]] : found[i]));
    }
  } catch { /* the particles keep their own colours */ }
  palettes.set(img, found);
  return found;
}
/* A little richer, and light or dark enough to be seen on the page. */
const legible = (rgb, dark) => {
  const lum = Math.max(0.03, rgb[0] * 0.3 + rgb[1] * 0.59 + rgb[2] * 0.11), to = dark ? Math.max(lum, 0.52) : Math.min(lum, 0.36);
  return rgb.map((v) => clamp((lum + (v - lum) * 1.5) * (to / lum)));
};

const COUNT = 14000;
function startField(canvas, theme) {
  const g = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!g) return null;
  // a smaller picture to draw into first, for things that are soft anyway and cost a lot
  const canvas2 = (was, w, h) => {
    if (was?.w === w && was.h === h) return was;
    if (was) { g.deleteTexture(was.tex); g.deleteFramebuffer(was.fb); }
    const tex = g.createTexture(), fb = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b);
    g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0); g.bindFramebuffer(g.FRAMEBUFFER, null); return { w, h, tex, fb };
  };
  // Asking for a program costs nothing, waiting for its answer can hold everything up. So the ones for later are asked for one at a time while nobody scrolls (AHEAD), and by the time a section needs them they are ready
  const asked = new Map(), ask = (vert, frag) => {
    const prog = g.createProgram(), both = [[g.VERTEX_SHADER, vert], [g.FRAGMENT_SHADER, frag]].map(([type, src]) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(prog, s); return s; });
    g.linkProgram(prog); return { prog, both };
  };
  const build = (vert, frag) => {
    const key = vert + frag, { prog, both } = asked.get(key) || ask(vert, frag); asked.delete(key); used.add(key);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { if (!g.isContextLost()) console.error(...both.map((s) => g.getShaderInfoLog(s)), g.getProgramInfoLog(prog)); return null; }
    const at = {}, loc = (n) => (at[n] ??= g.getUniformLocation(prog, n));
    return { prog, loc, f: (n, ...v) => g[`uniform${v.length}f`](loc(n), ...v) };
  };
  const AHEAD = [[WORDS_VERT, WORDS_FRAG], [SHOT_VERT, SHOT_FRAG], [PRINT_VERT, PRINT_FRAG], [MORPH_VERT, SHOT_FRAG], [YEAR_VERT, SHOT_FRAG], [PLATE_VERT, WORDS_FRAG], [STROKE_VERT, STROKE_FRAG], [CITY_VERT, CITY_FRAG], [SITE_VERT, FRAG], [COPY_VERT, COPY_FRAG], [STONE_VERT, STONE_FRAG], [GHOST_VERT, FRAG], [SHAFT_VERT, SHAFT_FRAG],
    [SHEET_VERT, SHEET_FRAG], [DOTS_VERT, FRAG], [ROAD_VERT, ROAD_FRAG], [POP_VERT, POP_FRAG], [TRY_VERT, LINE_FRAG], [SEW_VERT, LINE_FRAG], [TILE_VERT, TILE_FRAG], [TRAIL_VERT, TRAIL_FRAG]];
  const used = new Set(); let later = 0;
  const field = build(VERT, FRAG);
  if (!field) return null;
  const { prog, loc, f } = field, own = g.createVertexArray();
  g.useProgram(prog); g.bindVertexArray(own);

  const points = g.createBuffer();
  const body = () => { g.bindBuffer(g.ARRAY_BUFFER, points); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.SHORT, true, 8, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.UNSIGNED_BYTE, true, 8, 6); };
  g.bindBuffer(g.ARRAY_BUFFER, points); g.bufferData(g.ARRAY_BUFFER, COUNT * 8, g.STATIC_DRAW); body();           // the figure itself arrives a little later
  const spots = new Int16Array(COUNT * 2).fill(-32767), spotted = g.createBuffer();
  g.bindBuffer(g.ARRAY_BUFFER, spotted);
  g.bufferData(g.ARRAY_BUFFER, spots, g.DYNAMIC_DRAW);
  g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 2, g.SHORT, true, 4, 0);
  let script = null;                                   // the first four letters, for the way in
  const write = (letters) => {
    const n = 5200, at = new Int16Array(n * 2);
    for (let id = 0; id < n; id++) { const l = letters[id & 3], s = l[(id >> 2) % l.length]; at[id * 2] = s[0] * 32767; at[id * 2 + 1] = s[1] * 32767; }
    const v = g.createVertexArray(); g.bindVertexArray(v); body(); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, at, g.STATIC_DRAW); g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 2, g.SHORT, true, 4, 0);
    script = { v, n }; g.bindVertexArray(own);
  };
  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);

  // two photos: the cut-out, standing exactly where the figure's particles came from, and the round one
  const prints = {}; let heavens = null;
  const load = (name, url, vert, frag) => {
    const picture = new Image();
    picture.onerror = () => loaded(name === 'figure' ? 'photo' : 'mirror');
    picture.onload = () => {
      const p = build(vert, frag); if (!p) return;
      const sheet = g.createVertexArray(), tex = g.createTexture(), at = g.getAttribLocation(p.prog, 'aC');
      g.bindVertexArray(sheet); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
      g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 2, g.FLOAT, false, 0, 0);
      g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, picture);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
      prints[name] = { ...p, sheet, tex, since: 0 }; loaded(name === 'figure' ? 'photo' : 'mirror');
      g.useProgram(prog); g.bindVertexArray(own);
    };
    picture.src = url;
  };
  load('figure', portrait, PHOTO_VERT, PHOTO_FRAG); load('mirror', circleUrl, MIRROR_VERT, MIRROR_FRAG);

  // the words in Now
  let band = null, strips = [], cut = 0;
  const letter = (em) => {
    cut = em; band ??= build(WORDS_VERT, WORDS_FRAG); if (!band) return;
    const sharp = g.getExtension('EXT_texture_filter_anisotropic');
    NOW.forEach((n, k) => stripOf(n.on, em, g.getParameter(g.MAX_TEXTURE_SIZE)).then(({ c: sheet, first }) => {
      if (cut !== em || g.isContextLost()) return;
      const tex = strips[k]?.tex || g.createTexture();
      g.bindTexture(g.TEXTURE_2D, tex); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, sheet); g.generateMipmap(g.TEXTURE_2D);
      for (const [a, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, v);
      if (sharp) g.texParameterf(g.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, g.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      strips[k] = { tex, first };
    }).catch(() => {}));
  };

  // the photos in Photos: only the ones close by are kept
  const shots = new Map(); let grains = null, print = null, morph = null;
  const develop = (n, wide) => {
    const url = wide ? PHOTOS[n].large : PHOTOS[n].small, picture = new Image(), shot = { picture, tex: null, since: 0 };
    shots.set(n, shot); picture.decoding = 'async'; picture.src = url;
    picture.decode().then(() => {
      if (shots.get(n) !== shot || g.isContextLost()) return;
      shot.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, shot.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, picture); g.generateMipmap(g.TEXTURE_2D);
      for (const [a, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, v);
      shot.tones = paletteOf(picture);
    }).catch(() => {});
  };

  // the years in Journey: their dust, and for the finished ones the solid type inside it
  let years = null, dusty = null, plate = null, strokes = null;
  const raise = () => {
    years = []; dusty = build(YEAR_VERT, SHOT_FRAG); plate = build(PLATE_VERT, WORDS_FRAG); strokes = build(STROKE_VERT, STROKE_FRAG); if (strokes) strokes.v = g.createVertexArray(); if (!dusty || !plate) return;
    const px = weak ? 256 : 460;
    YEARS.forEach(([year], n) => spotsIn(year, (weak ? 2000 : 4600) * [1, 1.5, 2.2][Math.max(0, n - YEARS.length + 3)]).then((spots) => {
      if (!spots || g.isContextLost()) return;
      const v = g.createVertexArray(), mid = spots.wide / 2; g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, new Float32Array(spots.flatMap(([a, b]) => [a - mid, b])), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(own);
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.ceil((spots.wide + 0.2) * px); c.height = px;
      x.fillStyle = '#000'; x.fillRect(0, 0, c.width, px); x.font = `${px}px "Faculty Glyphic"`; x.fillStyle = '#fff';
      const ahead = n === YEARS.length - 1, done = ahead ? '' : +year < THIS_YEAR ? year : year.slice(0, 3);
      const y = years[n] = { v, ahead, n: spots.length, wide: spots.wide, tall: spots.reduce((m, q) => Math.max(m, q[1]), 0), cuts: [0, 1, 2, 3, 4].map((q) => x.measureText(year.slice(0, q)).width / px - mid), open: done === year ? 99 : done ? (x.measureText(year).width - x.measureText(year.slice(3)).width) / px - mid : -99 }; if (ahead) return;
      x.fillText(done, px * 0.1, px * 0.8);
      const tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D);
      for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b);
      Object.assign(y, { tex, span: [-c.width / px / 2, -0.2, c.width / px, 1] });
    }).catch(() => {}));
  };

  // Noida: the solid city, the tower that is still going up, and the word its windows write
  let town = null;
  const build2 = () => {
    town = { solid: build(CITY_VERT, CITY_FRAG), site: build(SITE_VERT, FRAG), sheet: g.createVertexArray(), copy: build(COPY_VERT, COPY_FRAG), small: null }; if (!town.solid || !town.site) return;
    const face = '200px "Faculty Glyphic"';
    document.fonts.load(face, 'home').then(() => {
      if (g.isContextLost()) return;
      const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = face; const wide = x.measureText('home').width; c.width = Math.ceil(wide); c.height = 200;
      x.fillStyle = '#000'; x.fillRect(0, 0, c.width, 200); x.font = face; x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = 6; x.fillText('home', 0, 160); x.strokeText('home', 0, 160);   // a little bolder, so every stroke is two windows wide or more
      const tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, tex); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D);
      for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b);
      Object.assign(town, { tex, wide: wide / 200 });
    }).catch(() => {});
  };

  // Principles: the stones of the arcade, and the dust of the arch that is going up
  let arcade = null;
  const mason = () => {
    arcade = { stone: build(STONE_VERT, STONE_FRAG), ghost: build(GHOST_VERT, FRAG), shaft: build(SHAFT_VERT, SHAFT_FRAG), copy: build(COPY_VERT, COPY_FRAG), small: null, v: g.createVertexArray(), bare: g.createVertexArray(), n: 0 }; if (!arcade.stone || !arcade.ghost) return;
    const { from, all } = quarry(), blocks = g.createBuffer(); g.bindVertexArray(arcade.v); g.bindBuffer(g.ARRAY_BUFFER, blocks); g.bufferData(g.ARRAY_BUFFER, all, g.STATIC_DRAW);
    for (let n = 0; n < 4; n++) { g.enableVertexAttribArray(n); g.vertexAttribDivisor(n, 1); }
    arcade.n = all.length / 16; g.bindVertexArray(own);
    arcade.lay = (first, last) => {                     // only the arches from first to last, or all of them
      const a = first == null ? 0 : from[clamp(first + 1, 0, from.length - 1)], b = first == null ? arcade.n : from[clamp(last + 2, 0, from.length - 1)]; if (b <= a) return;
      g.bindBuffer(g.ARRAY_BUFFER, blocks); for (let n = 0; n < 4; n++) g.vertexAttribPointer(n, 4, g.FLOAT, false, 64, a * 64 + n * 16); g.drawArraysInstanced(g.TRIANGLES, 0, 30, b - a);
    };
  };

  // Where to next: the map, its dust, the road and the words that stand up
  let atlas = null, names = null, seats = null;
  const places = g.createBuffer(); g.bindVertexArray(own); g.bindBuffer(g.ARRAY_BUFFER, places); g.bufferData(g.ARRAY_BUFFER, Int16Array.from({ length: COUNT * 2 }, () => Math.random() * 65534 - 32767), g.STATIC_DRAW); g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 2, g.SHORT, true, 4, 0);
  const smooth = (wrap) => { for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, wrap], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); };
  const breathe = () => (world.section > WORLD_AT - 0.3 ? null : new Promise((go) => setTimeout(go)));      // long work in small pieces, so the scroll never waits for it; all at once when you are there already
  const explore = async () => {
    atlas = {}; const picture = new Image(); picture.src = worldUrl;
    const [cities] = await Promise.all([fetch(citiesUrl).then((r) => (r.ok ? r.arrayBuffer() : new ArrayBuffer(0))).catch(() => new ArrayBuffer(0)), picture.decode(), document.fonts.load('200px "Faculty Glyphic"', 'learning')]); if (g.isContextLost()) return;
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), w = c.width = 720, h = c.height = 360; x.drawImage(picture, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, towns = new Int16Array(cities);
    // the dust: a city, a coast, a piece of land, and so on, so it stays a map when a slow device draws less of it
    const at = new Int16Array(COUNT * 2), turnBy = MID / 180; let seed = 11; const any = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let id = 0; id < COUNT; id++) {
      let lon, lat; if (id % 3 === 0 && towns.length) { const n = Math.floor(id / 3) % (towns.length / 2); lon = towns[n * 2] / 32767; lat = towns[n * 2 + 1] / 32767; }
      else for (let k = 0; k < 400; k++) { lon = any() * 2 - 1; lat = Math.asin(any() * 2 - 1) / Math.PI * 2; const v = d[(Math.floor((0.5 - lat / 2) * h) * w + Math.floor((lon + 1) / 2 * w)) * 4]; if (id % 3 === 1 ? Math.abs(v - 127) < 26 : v > 127) break; }
      lon -= turnBy; if (lon < -1) lon += 2; at[id * 2] = lon * 32767; at[id * 2 + 1] = lat * 32767;
    }
    await breathe(); at[0] = PATH[0][0] / Math.PI * 32767; at[1] = PATH[0][1] / Math.PI * 65534;                   // the first one is home
    g.bindBuffer(g.ARRAY_BUFFER, places); g.bufferSubData(g.ARRAY_BUFFER, 0, at);
    // how far he has to walk before a place is known
    const cols = 192, rows = 96, when = new Uint8Array(cols * rows * 2), steps = PATH.filter((_, i) => i % 5 === 0);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (!i && j % 16 === 15) await breathe();
      const lon = ((i + 0.5) / cols * 2 - 1) * Math.PI, lat = (0.5 - (j + 0.5) / rows) * Math.PI, wide = 0.31 + 0.06 * Math.sin(lon * 5.3 + lat * 3.1) + 0.045 * Math.sin(lat * 9.7 - lon * 4.3); let best = 9, near = 9;
      for (const [a, b, s] of steps) { const e = (lon - a + (a > Math.PI && lon < 0 ? Math.PI * 2 : 0)) * Math.cos(b), n = lat - b, v = Math.sqrt(e * e + n * n), at = Math.max(s > 1 ? 1.06 : 0, s + (v - 0.2) * 0.32) + Math.max(0, v - wide) * 3; if (at < best) best = at; if (v < near) near = v; }
      when[(j * cols + i) * 2] = Math.min(255, best / 1.75 * 255); when[(j * cols + i) * 2 + 1] = 255 * clamp((wide + 0.02 - near) / 0.12, 0, 1);       // when he comes by, and how far inside the known world it is
    }
    await breathe(); const tex = g.createTexture(), known = g.createTexture(); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, picture); g.generateMipmap(g.TEXTURE_2D); smooth(g.REPEAT); const sharp = g.getExtension('EXT_texture_filter_anisotropic'); if (sharp && !weak) g.texParameterf(g.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    g.bindTexture(g.TEXTURE_2D, known); g.texImage2D(g.TEXTURE_2D, 0, g.RG8, cols, rows, 0, g.RG, g.UNSIGNED_BYTE, when); g.generateMipmap(g.TEXTURE_2D); smooth(g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    const road = g.createVertexArray(); g.bindVertexArray(road); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(PATH.flatMap(([a, b, s], i) => { const p = PATH[Math.max(0, i - 1)], n = PATH[Math.min(PATH.length - 1, i + 1)], l = Math.hypot(n[0] - p[0], n[1] - p[1]), v = [-(n[1] - p[1]) / l, (n[0] - p[0]) / l]; return [a, b, ...v, -1, s, a, b, ...v, 1, s]; })), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 24, 16); g.bindVertexArray(own); await breathe();
    const pops = POPS.map(({ text, walk, up }) => {
      const px = weak ? 160 : 256, face = `${px}px "Faculty Glyphic"`, sheet = document.createElement('canvas'), y = sheet.getContext('2d'); y.font = face; const wide = y.measureText(text).width; sheet.width = Math.ceil(wide + px * 0.1); sheet.height = Math.round(px * 1.25);
      y.fillStyle = '#000'; y.fillRect(0, 0, sheet.width, sheet.height); y.font = face; y.fillStyle = '#fff'; y.fillText(text, px * 0.05, sheet.height * 0.8); const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, sheet); g.generateMipmap(g.TEXTURE_2D); smooth(g.CLAMP_TO_EDGE);
      const [lon, lat] = onPath(walk), cut = [...text].map((_, n) => (n ? (px * 0.05 + y.measureText(text.slice(0, n)).width) / sheet.width : 0)); while (cut.length < 13) cut.push(1);
      return { tex: t, at: [lon, lat + rad(up)], wide: sheet.width / px, high: 1.25, cut, letters: text.length };
    });
    const parts = {};
    for (const [name, vert, frag] of [['sheet', SHEET_VERT, SHEET_FRAG], ['dots', DOTS_VERT, FRAG], ['line', ROAD_VERT, ROAD_FRAG], ['pop', POP_VERT, POP_FRAG], ['tries', TRY_VERT, LINE_FRAG], ['sew', SEW_VERT, LINE_FRAG], ['tile', TILE_VERT, TILE_FRAG]]) { await breathe(); if (g.isContextLost()) return; parts[name] = build(vert, frag); }
    if (Object.values(parts).every(Boolean)) Object.assign(atlas, { ...parts, tex, known, road, pops, bare: g.createVertexArray(), ready: true });
  };

  // Start modest on modest devices, then give up particles before giving up smoothness.
  const weak = PERF === 'low', pinned = ASKED === 'high';
  let count = Math.round(COUNT * { low: 0.45, mid: 0.65, high: 1 }[PERF]);
  const maxRatio = weak ? 1.25 : 1.75;

  const pal = new Float32Array(12), rect = [0, 0, 0, 0]; let worn = null, known = false;
  const c = { turn: NOW.map(() => 0), known: 0, dawn: 0, pull: [0, 1, 0], lean: [0, 0], drift: REDUCED ? 0 : 1, lite: false, tint: 0, dark: theme.current === 'dark' ? 1 : 0, px: 0, py: 0, on: 0, rest: 0, slow: 0.016, last: 0 };
  const mapped = (put) => { const m = world.map; put('uMap', ...m.look, m.zoom, m.tilt); put('uBend', m.curl, m.spin, ...m.at); put('uFold', m.fold, ease(m.x, 5.4, 5.9), m.yaw, 0); put('uDent', ...m.dent); };
  const draw = (time) => {
    const dt = Math.min(time - c.last, 0.1); c.last = time;
    c.slow = mix(c.slow, dt, 0.04);
    if (intro.on) c.slow = 0.016;                      // judge the device once everything has loaded
    if (!pinned && !c.lite && c.slow > 0.024 && Math.abs(world.section - CITY_AT) < 0.5) { c.lite = true; c.slow = 0.016; }   // the city is the most to paint: on a slow device it is painted at half size
    if (!pinned && c.slow > 0.029 && count > 2500) { count = Math.round(count * 0.8); c.slow = 0.016; }

    const ratio = Math.min(devicePixelRatio || 1, maxRatio);
    const W = canvas.clientWidth, H = canvas.clientHeight, w = Math.round(W * ratio), hh = Math.round(H * ratio);
    if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; g.viewport(0, 0, w, hh); }
    const A = W / H, tall = A < 0.9;
    const X = (x) => (x / W * 2 - 1) * A, Y = (y) => 1 - y / H * 2;

    const now = performance.now() / 1000;
    if (AHEAD.length && known && !intro.on && now > (later ||= now + 2) && Math.abs(world.wind) < 0.005) { const [vert, frag] = AHEAD.shift(), key = vert + frag; if (!used.has(key)) asked.set(key, ask(vert, frag)); later = now + 0.3; }
    c.dark = mix(c.dark, theme.current === 'dark' ? 1 : 0, REDUCED || world.cut ? 1 : 0.07);
    c.px = mix(c.px, X(world.x), 0.16); c.py = mix(c.py, Y(world.y), 0.16);
    c.on = mix(c.on, world.seen ? 1 : 0, 0.06);
    const waiting = intro.since < 0 || !known, idle = waiting || (!REDUCED && now - world.touched > IDLE);
    c.known = known ? (REDUCED ? 1 : clamp(c.known + dt / 0.9)) : 0; c.dawn = REDUCED ? +known : mix(c.dawn, waiting ? 0.85 : 1, 1 - Math.exp(-dt * 2));
    c.drift = clamp(c.drift + (idle ? dt / 9 : -dt / (intro.on ? 2 : 1.3)));   // nine seconds to drift apart, about one to gather
    c.rest = mix(c.rest, FINE && !idle && !intro.on && world.seen && now - world.moved > 1.6 ? 1 : 0, now - world.moved > 1.6 ? 0.025 : 0.14);

    const last = SECTIONS.length - 1, i = clamp(Math.floor(world.section), 0, last), j = Math.min(i + 1, last), k = world.section - i;
    const stand = (s) => standing(s, A), city = world.city;
    g.useProgram(prog); g.bindVertexArray(own);
    g.uniform1i(loc('uFrom'), i); g.uniform1i(loc('uTo'), j);
    f('uMix', REDUCED ? Math.round(k) : i === 1 ? clamp((k - 0.42) / 0.58) : i === 2 ? clamp((k - 0.8) / 0.2) : k);          // the orbits unroll first, and only then become the line; and the line becomes the edge of the photo before it is let go
    f('uA', ...stand(SECTIONS[i])); f('uB', ...stand(SECTIONS[j]));
    f('uTime', REDUCED ? 8 : time); f('uAspect', A); f('uInside', world.inside); f('uWind', REDUCED ? 0 : world.wind + world.swell);
    f('uDark', c.dark); f('uDim', tall ? 0.72 : 1); f('uFew', clamp(Math.sqrt(COUNT * (tall ? 0.6 : 1) / count), 1, 2.2)); f('uStill', REDUCED ? 1 : 0); f('uBeat', REDUCED ? 0 : world.beat);
    f('uPx', (H * ratio) / 860 * (tall ? 0.8 : 1) * (weak ? 1.3 : 1));
    f('uPtr', c.px, c.py, REDUCED ? 0 : c.on, c.rest);
    const rings = [0, 1, 2].flatMap((n) => { const e = world.rings[n]; return e && !REDUCED ? [X(e.x), Y(e.y), now - e.t, e.power] : [0, 0, 9, 0]; });
    g.uniform4fv(loc('uRing'), rings);
    f('uDrift', c.drift * c.drift * (3 - 2 * c.drift));
    // the unfinished letter: one particle in five, then one in twenty, so it stays readable when a slow device drops particles
    const word = world.word, box = word?.spots && i === 0 ? word.el.getBoundingClientRect() : null;
    if (box && worn !== word.spots) { worn = word.spots; for (let n = 0, id = 0; id < spots.length / 2; n++, id += id < 4000 ? 5 : 20) { const s = worn[n % worn.length]; spots[id * 2] = s[0] * 32767; spots[id * 2 + 1] = s[1] * 32767; } g.bindBuffer(g.ARRAY_BUFFER, spotted); g.bufferSubData(g.ARRAY_BUFFER, 0, spots); }
    const pat = world.pat; f('uPat', ...(pat ? [X(pat.x), Y(pat.y), pat.h / H * 2, Math.exp(-(performance.now() / 1000 - pat.t) * 2.6)] : [9, 9, 1, 0]));
    f('uWord', ...(box ? [X(box.left), Y(box.bottom), word.em / H * 2, (1 - word.solid) * intro.last] : [0, 0, 0, 0]));
    // Now: every orbit turns slowly, faster while the page scrolls, and nearly stops where someone is reading
    const here = Math.min(world.section, 2 - world.section), S = stand(SECTIONS[1]);
    if (here > 0 && !REDUCED) {
      const front = [S[0], S[1] - 0.6 * S[2]], reading = c.on * Math.exp(-((c.px - front[0]) ** 2 * 1.6 + (c.py - front[1]) ** 2 * 9));
      const hand = world.now, own = hand.held ? 0 : (1 - reading * 0.85) * (1 - hand.un); hand.v *= Math.exp(-dt * 1.5);
      c.turn = c.turn.map((a, n) => a - dt * (0.15 + 0.03 * Math.max(0, world.step - n)) * own - dt * Math.abs(world.wind) * 1.6 * (1 - hand.un * 0.8) + (hand.dx + (hand.held ? 0 : hand.v * dt)) * (1 + 0.16 * Math.max(0, world.step - n))); hand.dx = 0;      // a push spins them, the inner ones a little faster
    }
    const { g: tilt, un } = world.now, lean = REDUCED ? 0 : c.on * tilt * (1 - un), set = REDUCED ? [1.1, 0.175, 0, 1] : [mix(0, 1.1, tilt) + 0.1 * un + c.py * 0.05 * lean, 0.175 * tilt * (1 - un) - c.px * 0.035 * lean, un, A + 0.25];      // the pointer leans the whole set a little
    f('uStep', world.step); f('uSet', ...set); g.uniform1fv(loc('uTurn'), c.turn);
    const orb = (city.moon < 0 ? ORB.sun : ORB.moon), glowing = orb.light.map((v, n) => mix(v, orb.dark[n], c.dark)); f('uSky', ...city.sun, city.moon); f('uOrb', ...glowing); f('uCam', city.cam.x, city.cam.y, city.cam.z); f('uCity', city.tones[0], REDUCED ? 1 : city.grow, A / stand(SECTIONS[CITY_AT])[2] + 0.1, city.up);
    // where nothing is worth reacting to, nothing reacts: not to the pointer, a press or the music
    const deaf = world.mood.calm * clamp(1 - Math.abs(world.section - 2) * 2);
    f('uMood', world.mood.loud, world.mood.noise, world.mood.calm); f('uRope', ...world.mood.lit, world.mood.twist); const hem = world.mood.edge > 0 ? world.shots?.[0]?.getBoundingClientRect() : null; f('uEdge', ...(hem?.width ? [X(hem.left + hem.width / 2), Y(hem.top) - 0.012, hem.width / H, world.mood.edge] : [0, 0, 1, 0])); world.map.spin = REDUCED ? world.map.turn : world.map.turn + (c.roll = (world.map.x < 7.6 ? (c.roll || 0) * 0.94 : (c.roll || 0) - (world.end.x > 0 || world.globe.held ? 0 : dt * 0.07 * ease(world.map.x, 8, 8.4))) + world.globe.dx + (world.globe.held ? 0 : world.globe.v * dt)); world.globe.dx = 0; world.globe.v *= Math.exp(-dt * 1.3); if (world.map.home) { const face = rad(MID - ROAD[0][0]), turn = Math.PI * 2; world.map.spin = mix(world.map.spin, Math.round((world.map.spin - face) / turn) * turn + face, world.map.home); } mapped(f); f('uArc', world.arc.cam, world.arc.zoom, world.arc.bow, REDUCED ? 0 : world.arc.clap); f('uEye', world.arc.yaw, world.arc.pitch); f('uTrip', world.trip.d * GAP, world.trip.bend, world.trip.front, world.trip.edge);
    if (deaf) { f('uPtr', c.px, c.py, REDUCED ? 0 : c.on * (1 - deaf), c.rest * (1 - deaf)); f('uBeat', REDUCED ? 0 : world.beat * (1 - deaf)); g.uniform4fv(loc('uRing'), rings.map((v, n) => (n % 4 === 3 ? v * (1 - deaf) : v))); }
    f('uKnown', c.known * c.known * (3 - 2 * c.known)); f('uDawn', c.dawn);
    // Contact: the stars, your name, and the link the dust flies to
    if (world.section > last - 1.4) {
      const e = world.end, call = world.call, spot = call?.el.isConnected ? call.el.getBoundingClientRect() : null, len = (v) => v / H * 2;
      if (!names) { names = scribe(COUNT); seats = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, seats); g.bufferData(g.ARRAY_BUFFER, names.at, g.DYNAMIC_DRAW); g.enableVertexAttribArray(4); g.vertexAttribPointer(4, 4, g.SHORT, true, 0, 0); }
      e.names = names; if (names.dirty) { names.dirty = false; g.bindBuffer(g.ARRAY_BUFFER, seats); g.bufferSubData(g.ARRAY_BUFFER, 0, names.at); }
      c.call = mix(c.call || 0, spot && !REDUCED ? call.power : 0, 1 - Math.exp(-dt * 5)); if (spot) { const to = [X(spot.left + spot.width / 2), Y(spot.top + spot.height / 2), len(spot.width) * 0.64]; c.to = c.to && c.call > 0.05 ? c.to.map((v, n) => mix(v, to[n], 1 - Math.exp(-dt * 9))) : to; }
      if (e.sent) { e.sent = Math.min(1, e.sent + dt / 2.3); if (e.sent === 1) e.sent = 0; }
      f('uCall', ...(c.to ? [c.to[0], c.to[1], c.call, c.to[2]] : [0, 0, 0, 0])); f('uEnd', clamp((e.x - 0.16) / 1.1), REDUCED ? 0 : e.sent); f('uPick', e.over >= 0 ? e.over + 2 : -1); g.uniform4fv(loc('uStar'), [0, 1, 2, 3, 4].flatMap((n) => { const v = e.stars[n]; return v ? [X(v[0]), Y(v[1]), len(v[2]), v[3]] : [9, 9, 0, 0]; }));
      f('uQuiet', ...(e.quiet ? [X(e.quiet[0]), Y(e.quiet[1]), len(e.quiet[2]), len(e.quiet[3])] : [9, 9, 0, 0]));
      f('uHers', ...(e.hers ? [X(e.hers[0]), Y(e.hers[1]), len(e.hers[2])] : [9, 9, 0]), REDUCED ? 1 : clamp((performance.now() / 1000 - names.since) / 0.65));
    }
    f('uSing', world.sing || 1);
    f('uHem', box && tall ? Y(word.top) - 0.06 : -9);
    const foot = world.foot; f('uFoot', ...(foot ? [X(foot.x), Y(foot.y), 0.075] : [9, 9, 0.001]));
    // the photo being looked at lends the particles its colours
    const follow = 1 - Math.exp(-dt * 4), look = world.section > PHOTO_AT - 0.5 && world.section < PHOTO_AT + 0.12 ? world.look : null;
    if (look) g.uniform4fv(loc('uStory'), look.story);
    if (look) { look.box.forEach((v, n) => { rect[n] = c.tint < 0.02 ? v : mix(rect[n], v, follow); }); }
    g.uniform4fv(loc('uLook'), rect);
    if (look) look.tones.forEach((rgb, n) => { const t = legible(rgb, theme.current === 'dark'); for (let q = 0; q < 3; q++) pal[n * 3 + q] = c.tint < 0.02 ? t[q] : mix(pal[n * 3 + q], t[q], follow); });
    c.tint = mix(c.tint, look ? 1 : 0, follow);
    g.uniform3fv(loc('uPal'), pal); f('uTint', c.tint);
    f('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark)));
    f('uAccent', ...ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)));
    const shown = (p, wait) => { if (!p || i || intro.since < wait || !known) return 0; p.since = REDUCED ? 1 : clamp(p.since + dt / 1.8); return p.since * (1 - c.drift); }, still = clamp(1 - k * 4);
    const real = shown(prints.figure, 0.9) * world.real * still, glass = world.mirror ? shown(prints.mirror, 1.3) * (REDUCED ? still : world.glass) : 0;
    f('uReal', real); f('uLine', 0.05); f('uPass', 0); f('uGift', tall ? 0.55 : 1);
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    const grain = Math.max(1.6, hh / 860 * (tall ? 2 : 2.5)), t = REDUCED ? 8 : time;
    if (real > 0.004) {
      const { prog: photo, sheet, tex, f: q } = prints.figure;
      g.useProgram(photo); g.bindVertexArray(sheet); g.bindTexture(g.TEXTURE_2D, tex);
      q('uA', ...stand(SECTIONS[0])); q('uBox', PORTRAIT[0], PORTRAIT[1], PORTRAIT[2], PORTRAIT[3]); q('uAspect', A); q('uInside', world.inside); q('uTime', t); q('uDark', c.dark);
      q('uReal', real); q('uLine', 0.05); q('uPtr', c.px, c.py, REDUCED ? 0 : c.on, 0); q('uGrain', grain);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      g.useProgram(prog); g.bindVertexArray(own);
    }
    g.drawArrays(g.POINTS, 0, count);
    if ((here > 0.02 || !intro.on) && cut !== (tall ? 0.118 : 0.1)) letter(tall ? 0.118 : 0.1);
    // Photos
    world.look = null;
    const at = world.roll, album = Math.abs(world.section - PHOTO_AT);
    if (album < 1.2 && world.shots) {
      const nearest = clamp(Math.floor(at), 0, PHOTOS.length - 1);
      for (const n of [nearest, nearest + 1, nearest - 1]) if (PHOTOS[n] && !shots.has(n)) develop(n, W * ratio > 1000);
      for (const [n, shot] of shots) if (Math.abs(n - nearest) > 2) { if (shot.tex) g.deleteTexture(shot.tex); shots.delete(n); }
      grains ??= build(SHOT_VERT, SHOT_FRAG); print ??= build(PRINT_VERT, PRINT_FRAG);
      if (morph === null) { morph = build(MORPH_VERT, SHOT_FRAG) || false; if (morph) { g.useProgram(morph.prog); g.uniform1i(morph.loc('uTex'), 0); g.uniform1i(morph.loc('uNext'), 1); } }
      const pane = world.shots.pane?.getBoundingClientRect(), story = pane?.width ? [X(pane.left + pane.width / 2), Y(pane.top + pane.height / 2), pane.width / H, pane.height / H] : [9, 9, 0, 0];
      const total = weak ? 8000 : Math.max(9000, count * (FINE ? 3 : 2)), end = PHOTOS.length - 1;
      const place = (n, scale) => { const b = world.shots[n].getBoundingClientRect(); return b.width ? { box: [X(b.left + b.width / 2), Y(b.top + b.height / 2), b.width / H * scale, b.height / H * scale], to: b.width / b.height } : null; };
      const cutOf = (shot, to) => { const ar = shot.picture.naturalWidth / shot.picture.naturalHeight; return ar > to ? [(1 - to / ar) / 2, 0, to / ar, 1] : [0, (1 - ar / to) / 2, 1, ar / to]; };
      const breath = (n) => { const shot = shots.get(n); shot.up = mix(shot.up || 0, FINE && world.shots[n].matches(':hover') ? 1 : 0, 1 - Math.exp(-dt * 7)); return REDUCED ? 1 : 1 + (at - n - 0.5) * 0.05 + shot.up * 0.018; };                // a photo comes a little closer while you look at it, and to the pointer
      const dust = (shot, { box, to }, form, out, how = {}) => {                       // the loose dust at its edge, and the photo itself while it comes together by itself
        const cols = Math.round(Math.sqrt(total * to)), rows = Math.floor(total / cols), q = grains.f; g.useProgram(grains.prog); g.bindTexture(g.TEXTURE_2D, shot.tex);
        q('uBox', ...box); q('uCut', ...cutOf(shot, to)); q('uGrid', cols, rows); q('uInk', ...INK.light.map((x, m) => mix(x, INK.dark[m], c.dark))); q('uAspect', A); q('uForm', form); q('uOut', out); q('uPour', how.pours ? 1 : 0); q('uDot', box[2] * H * ratio / cols * 1.5); q('uSpeck', hh / 860 * 1.9); q('uTime', t); q('uStory', ...story);
        q('uRim', 1); g.drawArrays(g.POINTS, 0, weak ? 1600 : 5000);
        if (how.all && form < 0.999 && !REDUCED) { q('uRim', 0); g.drawArrays(g.POINTS, 0, cols * rows); }
      };
      const whole = (shot, { box, to }, solid) => {
        if (solid <= 0) return; const q = print.f; g.useProgram(print.prog); g.bindTexture(g.TEXTURE_2D, shot.tex);
        shot.lean = [0, 1].map((k) => mix(shot.lean?.[k] || 0, REDUCED ? 0 : clamp((k ? c.py - box[1] : c.px - box[0]) / 2, -1, 1) * (k ? 0.01 : -0.01) * c.on, 1 - Math.exp(-dt * 5)));
        q('uBox', ...box); q('uCut', ...cutOf(shot, to)); q('uAspect', A); q('uGrain', Math.max(1, hh / 860 * 1.25)); q('uSolid', solid); q('uLean', ...shot.lean); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      };
      const from = turnAt(at), left = REDUCED ? 0 : clamp((world.section - PHOTO_AT) / 0.94);
      if (grains && print && Math.abs(world.section - PHOTO_AT) < 1) {
        for (const n of [from.a, from.b]) { const shot = shots.get(n); if (shot?.tex) shot.since = REDUCED ? 1 : clamp(shot.since + dt / 0.9); }          // a photo that arrives late still comes together
        const A1 = shots.get(from.a), B1 = shots.get(from.b), go = B1?.tex ? Math.min(from.go, B1.since) : 0;
        if (left > 0 && morph) {
          const shot = shots.get(end), p = shot?.tex && place(end, breath(end)); if (p) become(shot, p, shot, p, left, HOW.length - 1, onScreen(ROAD_AT, 0, -0.545, FAR_Z, W, H).foot);
        } else if (go > 0 && go < 1 && A1?.tex && morph) {
          const p = place(from.a, breath(from.a)), p2 = place(from.b, breath(from.b)); if (p && p2) { become(A1, p, B1, p2, go, PHOTOS[from.b].how); const tones = go < 0.5 ? A1.tones : B1.tones; if (tones) world.look = { box: p.box.map((v, k) => mix(v, p2.box[k], ease(go, 0.1, 0.9))), story, tones }; }
        } else {
          const n = go >= 1 || !A1?.tex ? from.b : from.a, shot = shots.get(n), p = shot?.tex && place(n, breath(n)), pours = !n && at < 0.5 && !REDUCED;
          if (p) { const form = Math.min(pours ? ease(at - 0.5, -0.86, -0.36) : 1, shot.since); if (form > 0.01) { dust(shot, p, form, 0, { pours, all: true }); whole(shot, p, REDUCED ? form : ease(form, 0.8, 1)); if (form > 0.5 && shot.tones) world.look = { box: p.box, story, tones: shot.tones }; } }
        }
      }
      function become(one, p, two, p2, go, how, shore = 0) {
        const to = Math.sqrt(p.to * p2.to), cols = Math.round(Math.sqrt(total * to)), rows = Math.floor(total / cols), out = how === HOW.length - 1;
        dust(one, p, 1 - ease(go, 0, 0.5), 1); if (!out) dust(two, p2, ease(go, 0.5, 1), 0);
        g.useProgram(morph.prog); g.bindTexture(g.TEXTURE_2D, one.tex); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, two.tex); g.activeTexture(g.TEXTURE0); const q = morph.f;
        q('uBox', ...p.box); q('uCut', ...cutOf(one, p.to)); q('uBox2', ...p2.box); q('uCut2', ...cutOf(two, p2.to)); q('uGrid', cols, rows); q('uAspect', A); q('uGo', go); q('uHow', how); q('uShore', Y(shore)); q('uSpeck', H * ratio); q('uTime', t);
        g.drawArrays(g.POINTS, 0, cols * rows * (SHEETS[how] || 1));
        whole(one, p, 1 - ease(go, 0, 0.1)); if (!out) whole(two, p2, ease(go, 0.9, 1));
      }
      g.useProgram(prog);
    }
    // Journey
    const road = Math.abs(world.section - ROAD_AT);
    if (road < 1 && !years) raise();
    if (road < 1 && years?.length && plate) {
      const { d, bend } = world.trip, U = stand(SECTIONS[ROAD_AT]), be = world.section < ROAD_AT ? ease(world.section - ROAD_AT, -0.45, 0) : 1 - ease(world.section - ROAD_AT, 0, 0.5), ink = INK.light.map((v, n) => mix(v, INK.dark[n], c.dark)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)), text = TEXT.light.map((v, n) => mix(v, TEXT.dark[n], c.dark));
      const yaw = c.yaw = mix(c.yaw || 0, REDUCED ? 0 : clamp(c.px / A, -1, 1) * 0.1 * c.on, 1 - Math.exp(-dt * 3));
      const past = Math.max(0, world.section - ROAD_AT), leave = REDUCED ? 0 : ease(past, 0.02, 0.62), put = (n) => {                       // where a year stands now, and how far you are from it: 0 = right in front of you
        const y = years[n], e = d - n - 1; if (!y) return null; const z = y.ahead ? FAR_Z + e * 1.2 : NEAR + e * GAP, back = 1.7 - z, em = (y.ahead ? (tall ? 1.62 : 2.7) : 1.84 * LANE * (tall ? 0.66 : 1)) / y.wide;
        return { e, at: y.ahead ? [tall ? 0 : RIM_X, -0.53 - em * 0.75 * (1 - ease(e, -0.6, -0.02)), z, em] : [bend * back * back * (tall ? 0.72 : 1), -0.62, z, em] };
      };
      if (strokes) {
        const x = world.trip.x, k = clamp(Math.round(x), 1, YEARS.length), flat = (n) => SCENE[n] === 3 || SCENE[n] === 4, on1 = clamp((flat(k - 1) && (x < k || !flat(k)) ? k - 1 : k) - 1, 0, YEARS.length - 1), drawn = put(on1), y = years[on1], q = strokes.f, few = weak ? 300 : tall ? 460 : 760, on = ease(world.section, ROAD_AT - 0.45, ROAD_AT - 0.05) * (1 - (REDUCED ? ease(past, 0.1, 0.4) : ease(past, 0.6, 0.95))) * (1 - clamp(c.drift * 3));
        if (drawn && on > 0.01) {
          g.useProgram(strokes.prog); g.bindVertexArray(strokes.v); q('uA', ...U); q('uB', ...stand(SECTIONS[CITY_AT])); q('uInk', ...ink); q('uHot', ...hot); q('uAt', ...drawn.at); q('uPtr', c.px, c.py, REDUCED ? 0 : c.on, 0);
          if (leave > 0) { q('uFrom', SCENE.at(-2)); q('uTo', SCENE.at(-1)); q('uMix', leave); } else { q('uFrom', SCENE[k - 1]); q('uTo', SCENE[k]); q('uMix', REDUCED ? +(x >= k) : clamp((x - k + 0.34) / 0.68)); }
          q('uCamX', city.cam.x); q('uAgo', x - k + 1); q('uNow', x - k); q('uWalk', d * GAP); q('uCount', few); q('uAspect', A); q('uPx', (weak ? 1.3 : 1.05) * ratio / hh * 2); q('uTime', t); q('uOn', on * (c.dark > 0.5 ? 0.8 : 0.7)); q('uWide', y.wide); q('uTall', y.tall); q('uYaw', yaw); q('uHalf', A / stand(SECTIONS[CITY_AT])[2] + 0.1); q('uUp', city.grow); g.uniform1fv(strokes.loc('uCuts'), y.cuts);
          g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, few); g.bindVertexArray(own);
        }
      }
      const deep = FAR_Z * U[2], floor = (stand(SECTIONS[CITY_AT])[1] * (3 - deep) / 3 - U[1] * (tall ? 1 - deep / 3 : 1)) / U[2];                  // the ground of Noida, as high as it is at the edge of the world
      years.forEach((y, n) => {
        const { e, at } = put(n), next = y.ahead ? null : put(n + 1), form = (y.ahead ? ease(e, -0.72, -0.1) * (1 - (REDUCED ? ease(past, 0.1, 0.4) : ease(past, 0.66, 0.96))) : ease(e, -0.92, -0.2) * be) * (1 - c.drift), gone = y.ahead ? leave : clamp((e - 0.1) / 0.36); if (form < 0.01 || (gone > 0.99 && !y.ahead)) return;
        g.useProgram(dusty.prog); g.bindVertexArray(y.v); const q = dusty.f, how = y.ahead ? 4 : { 1: 0, 2: 1, 3: 2, 4: 3 }[SCENE[n + 1]] ?? 1;
        q('uA', ...U); q('uAt', ...at); q('uNextAt', ...(next?.at || at)); q('uFloor', floor); q('uInk', ...ink); q('uHot', ...hot); q('uPtr', c.px, c.py, REDUCED ? 0 : c.on, 0); q('uForm', form); q('uGone', gone); q('uHow', how); q('uOpen', y.open); q('uWide', y.wide); q('uYaw', yaw); q('uAspect', A); q('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.3 : 1) * (y.ahead ? 1.7 : 1)); q('uTime', t);
        if (!weak && !y.ahead) { q('uWet', 1); g.drawArrays(g.POINTS, 0, y.n >> 1); }
        q('uWet', 0); g.drawArrays(g.POINTS, 0, y.n); g.bindVertexArray(own);
        const pours = how === 2 && !REDUCED, full = pours ? 0.2 + 0.8 * ease(e, -0.34, -0.05) : 1, solid = (pours ? ease(e, -0.34, -0.3) : ease(e, -0.24, -0.04)) * (1 - ease(e, 0.05, 0.2)) * ease(be, 0.6, 1) * (1 - clamp(c.drift * 3));         // what was only drawn is filled, from the ground up
        if (solid > 0.01 && y.tex) { g.useProgram(plate.prog); const w = plate.f; w('uA', ...U); w('uAt', ...at); w('uSpan', ...y.span); w('uFull', full); w('uYaw', yaw); w('uAspect', A); w('uOn', solid); w('uGrain', Math.max(1, ratio)); w('uDim1', 1); w('uText', ...text); w('uLit', ...text); g.bindTexture(g.TEXTURE_2D, y.tex); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
      });
      g.useProgram(prog); g.bindVertexArray(own);
    }
    // Noida
    const near = Math.abs(world.section - CITY_AT), left = world.section - CITY_AT, gone1 = REDUCED ? 0 : clamp((left - 0.05) / 0.9);      // on the way out the towers come apart, and their pieces become the stones of Principles
    const blend = (n) => [0, 1, 2].map((q) => [0, 1, 2, 3].reduce((sum, m) => sum + city.tones[m] * mix(TOWN[n].light[m][q], TOWN[n].dark[m][q], c.dark), 0)), U0 = stand(SECTIONS[CITY_AT]), local = (x, y) => [(x - U0[0]) / U0[2], (y - U0[1]) / U0[2]];
    const dress = ({ f: q, loc: spot }) => {              // what a tower wall needs to know, in the city and on a stone that was one
      g.bindTexture(g.TEXTURE_2D, town.tex); q('uWordAt', -0.84, 0.22, 1.68 / town.wide, town.wide); q('uTone', ...city.tones); q('uNear', ...blend(0)); q('uFar', ...blend(1)); q('uLit', ...[1, 0.97, 0.87].map((v, n) => mix(v, [1, 0.87, 0.7][n], c.dark))); q('uHot', ...ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark))); q('uGlow', ...ORB.sun.light.map((v, n) => mix(v, ORB.sun.dark[n], c.dark)));
      q('uSun', local(city.sun[0], 0)[0], 0, city.moon < 0 ? city.up : 0); q('uHand', ...local(c.px, c.py), REDUCED ? 0 : c.on); q('uWord', city.word); q('uTime', REDUCED ? 100 : t); q('uDark', c.dark); q('uPx', 2 / hh / U0[2]); q('uSharp', ease(city.cam.z, 1.5, 2.9));
      g.uniform4fv(spot('uWave'), [0, 1, 2].flatMap((n) => { const [x, y, age, power] = rings.slice(n * 4, n * 4 + 4); return [...local(x, y), age * 1.5 / U0[2], power * 1.6 * Math.exp(-age * 1.3)]; }));
    };
    if (near <= 1 && !town) build2();                    // while Journey is still being read, so nothing has to wait for it
    if (near < 1 && left < 1 && town?.tex) {
      const U = U0, be = (left < 0 ? ease(left, -0.7, -0.1) : REDUCED ? 1 - ease(left, 0, 0.4) : 1 - ease(left, 0.84, 0.95)) * (1 - clamp(c.drift * 3)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark));
      if (be > 0.01) {
        g.useProgram(town.solid.prog); g.bindVertexArray(town.sheet); dress(town.solid); const q = town.solid.f, half = A / U[2];
        q('uA', ...U); q('uAspect', A); q('uCam', city.cam.x, city.cam.y, city.cam.z); q('uGrow', REDUCED ? 1 : city.grow); q('uOn', be); q('uGone', gone1); q('uBack', 1 - ease(gone1, 0, 0.8)); q('uTrain', city.cam.x + (REDUCED ? 0.5 : mix(-half - 0.6, half + 0.6, (t / 15 % 1) * 1.5))); q('uGrain', Math.max(1.35, 1.35 * ratio) / (hh / 2) / U[2]);
        q('uPan', REDUCED ? 0 : (c.px / A) * 0.03 * c.on);
        if (c.lite && town.copy) {
          const sw = w >> 1, sh = hh >> 1, s = town.small = canvas2(town.small, sw, sh); g.bindTexture(g.TEXTURE_2D, town.tex);
          g.bindFramebuffer(g.FRAMEBUFFER, s.fb); g.viewport(0, 0, sw, sh); g.clear(g.COLOR_BUFFER_BIT); q('uGrain', 2.4 * Math.max(1, ratio) / (hh / 2) / U[2]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
          g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w, hh); g.useProgram(town.copy.prog); g.bindTexture(g.TEXTURE_2D, s.tex); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        } else g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        g.useProgram(town.site.prog); const e = town.site.f; e('uA', ...U); e('uHot', ...hot); e('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark))); e('uAspect', A); e('uFloors', city.floors); e('uOn', be * (1 - ease(gone1, 0, 0.3)) * (REDUCED ? 1 : ease(city.grow, 0.5, 1))); e('uTime', t); e('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.2 : 1));
        g.drawArrays(g.POINTS, 0, weak ? 700 : 1500);
      }
      g.useProgram(prog); g.bindVertexArray(own);
    }
    // Principles
    const by = Math.abs(world.section - ARCH_AT), arc = world.arc;
    if ((by < 1 || (by <= 2 && town?.tex)) && !arcade) mason();
    const land = REDUCED || !arcade?.n ? 1 : clamp((world.section - ARCH_AT - 0.04) / 0.92);        // on the way out the stones lie down and become the map
    if (by < 1 && arcade?.n) {
      const U = stand(SECTIONS[ARCH_AT]), be = world.section < ARCH_AT ? ease(world.section, ARCH_AT - 0.55, ARCH_AT - 0.05) : 1, gone = Math.max(ease(world.section, ARCH_AT, ARCH_AT + 0.5), clamp(c.drift * 1.5)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)), ptr = [c.px, c.py, REDUCED ? 0 : c.on, 0], cam = [arc.cam, arc.zoom, arc.bow, Math.min(1, Math.abs(arc.yaw) * 1.6)];
      if ((be > 0.01 || gone1 > 0) && (gone < 0.99 || land < 1)) {
        g.useProgram(arcade.stone.prog); if (gone1 < 1 && town?.tex) dress(arcade.stone); g.bindVertexArray(arcade.v); g.enable(g.DEPTH_TEST); g.clear(g.DEPTH_BUFFER_BIT); const q = arcade.stone.f, [face, top, shade] = STONE.light.map((v, n) => v.map((x, m) => mix(x, STONE.dark[n][m], c.dark)));
        q('uA', ...U); q('uAspect', A); q('uArc', ...cam); q('uPtr', ...ptr); g.uniform4fv(arcade.stone.loc('uRing'), rings); q('uBe', be); q('uOut', gone); g.uniform1fv(arcade.stone.loc('uWork'), arc.work);
        q('uTown', ...U0); q('uGone', town?.tex && !REDUCED ? gone1 : 1); q('uFace', ...face); q('uTop', ...top); q('uShade', ...shade); q('uHot', ...hot); q('uGrain', Math.max(1, ratio)); q('uPxl', 2 / hh / U[2] / arc.zoom * 1.4); q('uHigh', hh); q('uDark', c.dark); q('uFine', ease(arc.work[4], 0.5, 1) * 1.1); q('uEye', arc.yaw, arc.pitch); q('uPut', world.put.v); q('uLay', land < 1 && atlas?.ready ? land : 0); if (land > 0) { mapped(q); q('uSheet', ...stand(SECTIONS[WORLD_AT])); q('uPaper', ...SHEET.light[0].map((v, n) => mix(v, SHEET.dark[0][n], c.dark))); q('uInk', ...SHEET.light[3].map((v, n) => mix(v, SHEET.dark[3][n], c.dark))); }
        // the lamp follows the pointer. Without one it goes round the arch by itself
        const round = Math.PI * (0.5 + 0.46 * Math.sin(t * 0.21 + arc.x * 2.2)), own1 = [Math.round(arc.cam / BAY) * BAY + 0.92 * Math.cos(round), CURVE + 0.92 * Math.sin(round)], hand = [(c.px - U[0]) / U[2] / arc.zoom + arc.cam, ((c.py - U[1]) / U[2] - PIVOT) / arc.zoom + PIVOT], held = REDUCED || !FINE ? 0 : c.on;
        const at1 = own1.map((v, n) => mix(v, hand[n], held)); c.lamp = c.lamp && Math.abs(c.lamp[0] - at1[0]) < 3 ? c.lamp.map((v, n) => mix(v, at1[n], 1 - Math.exp(-dt * 7))) : at1; q('uLamp', ...c.lamp, mix(0.62, 1, held), 0.2);
        const half = A / U[2] * 1.22 / arc.zoom + 0.3, side = Math.abs(arc.yaw) * 9; if (arc.zoom < 0.88 || side > 1.6) arcade.lay(); else arcade.lay(Math.floor((arc.cam - half - side) / BAY - 0.15), Math.ceil((arc.cam + half + side) / BAY)); g.disable(g.DEPTH_TEST);
        if (!weak && !c.lite && arcade.shaft && arcade.copy) {
          const s = arcade.shaft, r = s.f, b3 = arc.work[3]; g.useProgram(s.prog); g.bindVertexArray(arcade.bare); r('uA', ...U); r('uAspect', A); r('uArc', ...cam); r('uEye', arc.yaw, arc.pitch); r('uWide', Math.min(16, half + 1 + Math.abs(arc.yaw) * 9)); r('uTint', ...hot.map((v, n) => mix(1, v, c.dark))); r('uSun', clamp(arc.yaw * -0.8 + 0.12 * Math.sin(t * 0.07 + arc.x * 1.3), -0.4, 0.4), 0.5); r('uTime', t); r('uGrain', 1); r('uDark', c.dark);
          r('uFrame', ease(b3, 0.05, 0.15) * (1 - ease(b3, 0.78, 0.88))); r('uOn', be * (1 - gone) * +(gone1 >= 1) * mix(1.1, 0.95, c.dark)); g.uniform1fv(s.loc('uOpen'), arc.work.map((b, n) => (n === 3 ? ease(b, 0.25, 0.6) : n < RULES.length ? ease(b, 0.6, 1) : 0)));
          const sw = Math.ceil(w / 3), sh = Math.ceil(hh / 3); arcade.small = canvas2(arcade.small, sw, sh); g.bindFramebuffer(g.FRAMEBUFFER, arcade.small.fb); g.viewport(0, 0, sw, sh); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLE_STRIP, 0, 34);
          g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w, hh); g.useProgram(arcade.copy.prog); g.bindTexture(g.TEXTURE_2D, arcade.small.tex); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        }
        g.bindVertexArray(own); g.useProgram(arcade.ghost.prog); const e = arcade.ghost.f; e('uA', ...U); e('uAspect', A); e('uArc', ...cam); e('uEye', arc.yaw, arc.pitch); e('uPtr', ...ptr); e('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark))); e('uHot', ...hot); e('uTime', t); e('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.3 : 1)); e('uOut', gone);
        arc.work.forEach((b, n) => {
          const open = n === RULES.length, form = open ? b : ease(b, 0, 0.35) * (1 - ease(b, 0.6, 1)); if (form < 0.01 || (n * BAY - arc.cam) * arc.zoom * U[2] > A + 1.3 + Math.abs(arc.yaw) * 3) return;
          e('uBay', n); e('uForm', form * be); e('uOpen', open ? 1 : 0); g.drawArrays(g.POINTS, 0, (open ? 5200 : 2600) * (weak ? 0.45 : 1));
        });
      }
      g.useProgram(prog); g.bindVertexArray(own);
    }
    // Contact: the sky, behind everything else. Where to next: the map
    const by2 = Math.max(0, WORLD_AT - world.section);          // the globe stays until Contact has taken it apart
    if ((by2 < 1.3 || world.bound >= WORLD_AT) && !atlas) explore().catch(() => { world.lost = true; });
    if (world.end.stars[0] && world.end.x > 0.4 && world.section > last - 1) {
      heavens ??= build(TRAIL_VERT, TRAIL_FRAG) || {}; const e = world.end, q = heavens.f, [px, py, size] = e.stars[0], rush = e.sent ? ease(e.sent, 0, 0.45) * (1 - ease(e.sent, 0.5, 1)) : 0, n = weak ? 150 : 300;
      if (heavens.prog) { g.useProgram(heavens.prog); g.bindVertexArray(heavens.v ??= g.createVertexArray()); q('uPole', X(px), Y(py), size / H * 2, 0); [['uCalm', e.calm], ['uNote', e.quiet]].forEach(([n8, box]) => q(n8, ...(box ? [X(box[0]), Y(box[1]), box[2] / H * 2, box[3] / H * 2] : [9, 9, 0, 0]))); q('uAspect', A); q('uTime', (REDUCED ? 0 : t * 0.014) + (c.whirl = (c.whirl || 0) + rush * dt * 0.8)); q('uLong', REDUCED ? 0.9 : 0.02 + 0.95 * ease(e.x, 0.75, 1.9) + rush * 0.8); q('uWide', 1.15 / H * 2); q('uCount', n); q('uInk', ...INK.light.map((v, k) => mix(v, INK.dark[k], c.dark))); q('uHot', ...ACCENT.light.map((v, k) => mix(v, ACCENT.dark[k], c.dark))); q('uOn', ease(e.x, 0.4, 1) * mix(0.8, 0.95, c.dark) * (1 - clamp(c.drift * 2))); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 82, n); g.useProgram(prog); g.bindVertexArray(own); }
    }
    if (by2 < 1 && atlas?.ready) {
      const m = world.map, U = stand(SECTIONS[WORLD_AT]), laying = land < 1 && by2 > 0, here7 = world.section < WORLD_AT ? (REDUCED ? ease(world.section, WORLD_AT - 0.6, WORLD_AT - 0.1) : ease(world.section, WORLD_AT - 0.34, WORLD_AT - 0.02)) : 1, be = here7 * (1 - clamp(c.drift * 2)), pick = (set, n) => set.light[n].map((v, q) => mix(v, set.dark[n][q], c.dark)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)), ptr = [c.px, c.py, REDUCED ? 0 : c.on, 0], sewn = m.sewn;
      // the lantern: in your hand, or looking around by itself a little ahead of him
      const wander = REDUCED ? [0, 0] : [0.34 * Math.sin(t * 0.43) + 0.16, 0.24 * Math.cos(t * 0.31)], [gx, gy] = onPath(Math.min(m.walk + 0.05, FAR)), ahead = onMap(Math.min(gx + wander[0], 3), gy + wander[1]), near8 = 3 / (3 - ahead[2] * U[2]), own8 = [(ahead[0] * U[2] + U[0]) * near8, (ahead[1] * U[2] + U[1]) * near8], held8 = REDUCED || !FINE ? 0 : c.on, to8 = own8.map((v, n) => mix(v, n ? c.py : c.px, held8));
      c.light = c.light && Math.abs(c.light[0] - to8[0]) < 2 ? c.light.map((v, n) => mix(v, to8[n], 1 - Math.exp(-dt * 7))) : to8; const lamp = [...c.light, REDUCED ? 0 : ease(m.x, 0.7, 1.2) * mix(0.8, 1, held8) * (1 - ease(m.x, 6.6, 7)) + 0.9 * held8 * ease(m.x, 7.7, 7.9) * (1 - ease(m.home || 0, 0, 0.1)), tall ? 9 : mix(6.5, 13, m.curl)];
      if (here7 > 0.01 || laying) {
        const dress = (p) => { g.useProgram(p.prog); mapped(p.f); p.f('uA', ...U); p.f('uAspect', A); }, grid = weak ? [56, 28] : [96, 48];
        g.enable(g.DEPTH_TEST); if (!laying) g.clear(g.DEPTH_BUFFER_BIT); g.bindVertexArray(atlas.bare);
        let q; if (be > 0.01 || laying) { dress(atlas.sheet); q = atlas.sheet.f; g.uniform2i(atlas.sheet.loc('uGrid'), ...grid); g.uniform1i(atlas.sheet.loc('uTex'), 0); g.uniform1i(atlas.sheet.loc('uWhen'), 1); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, atlas.known); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, atlas.tex);
        q('uPaper', ...pick(SHEET, 0)); q('uLand', ...pick(SHEET, 1)); q('uSea', ...pick(SHEET, 2)); q('uInk', ...pick(SHEET, 3)); q('uHot', ...hot); q('uWalk', m.walk); q('uGrain', Math.max(1, ratio)); q('uBe', laying ? 1 - clamp(c.drift * 2) : be); q('uLay', by2 > 0 ? land : 1); q('uLamp', ...lamp); q('uDark', c.dark); q('uTime', t); g.drawArrays(g.TRIANGLES, 0, grid[0] * grid[1] * 6); }
        if (be > 0.01 && m.walk > 0.98 && m.curl < 0.99 && m.x < 7.7) { dress(atlas.tile); q = atlas.tile.f; g.uniform2fv(atlas.tile.loc('uTiles'), TILES.flat()); q('uWalk', m.walk); q('uOn', 1 - ease(m.curl, 0.3, 0.75)); q('uPaper', ...pick(SHEET, 0)); q('uInk', ...pick(SHEET, 3)); q('uHot', ...hot); q('uGrain', Math.max(1, ratio)); q('uBe', be); q('uDark', c.dark); g.drawArraysInstanced(g.TRIANGLES, 0, 216, TILES.length); }
        g.depthMask(false);
        const trying = REDUCED ? 0 : be * ease(m.x, -0.1, 0.25) * (1 - ease(m.x, 0.66, 1.05));
        if (trying > 0.01) {                         // the roads he could take
          g.bindVertexArray(atlas.bare); dress(atlas.tries); q = atlas.tries.f; q('uHot', ...hot); q('uHome', PATH[0][0], PATH[0][1]); q('uWide', (tall ? 0.015 : 0.0125) / m.zoom); q('uTime', t); const [hx, hy] = PATH[0], [ux, uy] = underPoint(c.px, c.py, U), far = Math.hypot(ux - hx, uy - hy) || 1, shrink = ease(m.x, -0.1, 0.5) * (1 - 0.8 * ease(m.x, 0.6, 1.05));
          TRIES.forEach(([turn, long], n) => {
            const a = turn + 0.16 * Math.sin(t * 0.37 + n * 2.1), l = long * (0.92 + 0.08 * Math.sin(t * 0.53 + n * 1.3)) * shrink, own = [Math.cos(a) * l, Math.sin(a) * l], pull = n ? 0 : held8 * clamp((far - 0.12) / 0.1), reach = Math.min(far, 1.5) / far * shrink, end = [mix(own[0], (ux - hx) * reach * 1.35, pull), mix(own[1], (uy - hy) * reach * 1.35, pull)], bend = 0.24 * Math.sin(t * 0.29 + n * 1.9) * (1 - 0.6 * pull);
            q('uTo', hx + end[0], hy + end[1], hx + end[0] * 0.5 - end[1] * bend, hy + end[1] * 0.5 + end[0] * bend); q('uOn', trying * (n ? 0.8 : mix(0.8, 1, held8))); g.drawArrays(g.TRIANGLE_STRIP, 0, 82);
          });
        }
        if (be > 0.01 && sewn > 0.001) { g.bindVertexArray(atlas.bare); dress(atlas.sew); q = atlas.sew.f; q('uHot', ...hot); q('uSewn', sewn); q('uOn', be * 0.9); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 14, 34); }
        if (be > 0.01) { g.bindVertexArray(atlas.road); dress(atlas.line); q = atlas.line.f; q('uWide', mix(0.0085, tall ? 0.009 : 0.012, m.curl) * (tall ? 1.15 : 1) / clamp(m.zoom, 0.4, 1.4)); q('uWalk', m.walk); q('uBe', be); q('uAhead', mix(0.11, 0.5, ease(m.x, 7.2, 7.8))); q('uHot', ...hot); g.drawArrays(g.TRIANGLE_STRIP, 0, PATH.length * 2); }
        if (m.away < 0.99) {
          g.bindVertexArray(atlas.bare); dress(atlas.pop); q = atlas.pop.f; const em = tall ? A * 0.38 : Math.min(0.34, A * 0.21), text = TEXT.light.map((v, n) => mix(v, TEXT.dark[n], c.dark)), side = pick(SHEET, 2).map((v, n) => mix(v, hot[n], 0.75)), size = em * mix(1, tall ? 0.42 : 0.37, ease(m.x, 5.4, 6)); q('uGrain', Math.max(1, ratio));
          q('uText', ...text); q('uSide', ...side); q('uInk', ...pick(SHEET, 3)); q('uPtr', ...ptr);
          g.disable(g.DEPTH_TEST); atlas.pops.forEach((p, n) => {
            const up = m.stand[n], layers = up > 0.02 ? (weak ? 4 : 8) : 1; g.bindTexture(g.TEXTURE_2D, p.tex); q('uSize', p.wide * size, p.high * size, size * 0.11 / layers); q('uAt', ...p.at); q('uUp', up); q('uOn', mix(be, here7, up) * (1 - m.away)); g.uniform1fv(atlas.pop.loc('uCut'), p.cut); g.uniform1i(atlas.pop.loc('uLetters'), p.letters);
            if (up > 0.02) { g.uniform1i(atlas.pop.loc('uLayers'), 1); q('uFlat', 1); q('uDim', mix(0.2, 0.48, c.dark) * be); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, p.letters); }
            g.uniform1i(atlas.pop.loc('uLayers'), layers); q('uFlat', 0); q('uDim', 1); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, p.letters * layers);
          }); g.enable(g.DEPTH_TEST);
        }
        if (be > 0.01) { g.bindVertexArray(own); dress(atlas.dots); q = atlas.dots.f; g.uniform1i(atlas.dots.loc('uWhen'), 1); q('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark))); q('uHot', ...hot); q('uPtr', ...ptr); q('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.3 : 1)); q('uTime', t); q('uWalk', m.walk); q('uBe', be); q('uDark', c.dark); q('uLamp', ...lamp); g.drawArrays(g.POINTS, 0, Math.min(count, weak ? 4200 : 9000)); }
        g.depthMask(true); g.disable(g.DEPTH_TEST);
      }
      g.useProgram(prog); g.bindVertexArray(own);
    }
    if (here > 0.6 && band) {
      const { prog: words, f: q, loc: where } = band, text = TEXT.light.map((v, n) => mix(v, TEXT.dark[n], c.dark));
      g.useProgram(words);
      // an orbit's words wait out of sight, so the first of them is just coming round to the front when it appears
      strips.forEach((strip, n) => { const start = -Math.PI / 2 - strip.first * Math.PI * 2 + (REDUCED ? 0 : 0.65); if (world.step < n - 0.55 || (world.section < 1.2 && tilt < 0.12) || here < 0.4 || strip.off == null) strip.off = start - c.turn[n]; });
      g.uniform1fv(where('uTurn'), NOW.map((_, n) => c.turn[n] + (strips[n]?.off || 0)));
      q('uStep', world.step); q('uSet', ...set); q('uLit', ...ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark))); q('uA', ...S); q('uPtr', c.px, c.py, REDUCED ? 0 : c.on, 0); q('uAspect', A); q('uTall', cut * 1.5); q('uWind', REDUCED ? 0 : world.wind + world.swell); q('uBeat', REDUCED ? 0 : world.beat); q('uGrain', Math.max(1, ratio)); q('uText', ...text);
      strips.forEach((strip, n) => {
        const on = clamp((here - 0.7) / 0.3) * (1 - ease(un, 0.3, 0.75)) * (REDUCED ? 1 : ease(tilt, 0.15, 0.75)) * (n ? clamp((world.step - n + 0.55) / 0.5) : 1) * (1 - clamp(c.drift * 3)); if (!strip || on < 0.01) return;
        g.uniform1i(where('uN'), n); q('uOn', on); q('uDim1', mix(1, 0.5, clamp(world.step - n))); g.bindTexture(g.TEXTURE_2D, strip.tex); g.drawArrays(g.TRIANGLE_STRIP, 0, (SPAN + 1) * 2);
      });
      g.useProgram(prog);
    }
    if (intro.on && word?.letters && box && intro.set[3] < 1) {
      if (!script) write(word.letters);
      f('uPass', 2); f('uBuild', ...intro.built.map((v, n) => v + intro.set[n])); f('uSlots', ...word.slots.map((e) => X(e.getBoundingClientRect().left)));
      g.bindVertexArray(script.v); g.drawArrays(g.POINTS, 0, script.n); g.bindVertexArray(own);
    }
    if (glass > 0.004) {
      const b = world.mirror.el.getBoundingClientRect(), R = b.height / H, at = [X(b.left + b.width / 2), Y(b.top + b.height / 2), R];
      if (!R) return;
      // the edge reaches for the pointer when it is close by, and the picture sits a little behind the glass
      const dx = (c.px - at[0]) / R, dy = (c.py - at[1]) / R, far = Math.hypot(dx, dy) || 1, near = REDUCED ? 0 : c.on * clamp((1.75 - far) / 0.6) * clamp((far - 0.45) / 0.45), slow = 1 - Math.exp(-dt * 7);
      c.pull = [dx / far, dy / far, mix(c.pull[2], near, slow)]; c.lean = c.lean.map((v, n) => mix(v, REDUCED ? 0 : clamp((n ? dy : dx) / 6, -1, 1) * -0.07 * c.on, slow));
      const drops = [0, 1, 2, 3, 4].flatMap((n) => { const e = world.mirror.wet[n]; return e && !REDUCED ? [e.x, e.y, now - e.t, e.power] : [0, 0, 9, 0]; });
      f('uPass', 1); f('uMirror', ...at, glass); f('uPull', ...c.pull);
      g.drawArrays(g.POINTS, 0, Math.min(count, tall ? 800 : 1500));
      const { prog: mirror, sheet, tex, f: q, loc: where } = prints.mirror;
      g.useProgram(mirror); g.bindVertexArray(sheet); g.bindTexture(g.TEXTURE_2D, tex);
      q('uMirror', ...at, glass); q('uAspect', A); q('uTime', t); q('uDark', c.dark); q('uGrain', grain * mix(1, mix(2.6, 1, glass), world.open)); q('uReal', glass);
      q('uOpen', world.open, ...(tall ? [1.12, 0, -0.045] : [1.5, 0.02, -0.1])); q('uShade', ...(tall ? [0, -1] : [-1, 0]), world.veil, 0); q('uBg', ...PAGE.light.map((v, n) => mix(v, PAGE.dark[n], c.dark))); q('uSoft', 3 / (R * hh)); q('uLean', ...c.lean); q('uPull', ...c.pull);
      q('uAccent', ...ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark))); g.uniform4fv(where('uDrop'), drops);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      g.useProgram(prog); g.bindVertexArray(own);
    }
  };
  const tick = (t) => { if (!document.hidden) draw(t); };
  gsap.ticker.add(tick);
  return {
    fill: (bytes) => { g.bindBuffer(g.ARRAY_BUFFER, points); g.bufferSubData(g.ARRAY_BUFFER, 0, bytes); known = true; },
    stop: () => { gsap.ticker.remove(tick); g.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

function Background({ theme, from }) {
  const canvas = useRef(null), glow = useRef(null), sun = useRef(null), sky = useRef(null), base = useRef(null), wave = useRef(null);
  const live = useRef(theme), still = useRef(null);
  const [failed, setFailed] = useState(false);
  live.current = theme;

  useEffect(() => {
    let gone = false, curve = 0;
    const fail = () => { world.plain = true; loaded('photo'); loaded('mirror'); loaded('figure'); setFailed(true); };   // no 3D: a still picture stands in
    const field = startField(canvas.current, live);
    if (!field) { world.flat = true; fail(); }
    else fetch(figureUrl).then((r) => r.json()).then((s) => { if (!gone) { field.fill(Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))); loaded('figure'); } }).catch(() => { if (!gone) { field.stop(); fail(); } });
    const move = () => {
      const i = clamp(Math.floor(world.section), 0, SECTIONS.length - 1), n = SECTIONS[Math.min(i + 1, SECTIONS.length - 1)].glow, a = SECTIONS[i].glow, k = world.section - i;
      const W = innerWidth, H = innerHeight, over = 1 - ease(Math.abs(world.section - CITY_AT), 0.06, 0.45), at = sunAt(W, H);
      gsap.set(glow.current, { x: mix(mix(a[0], n[0], k) * W, at.x, over), y: mix(mix(a[1], n[1], k) * H, at.foot, over) });
      if (over || sky.current.dataset.on) {              // over Noida, the sky of the hour
        sky.current.dataset.on = over ? '1' : ''; if (over) sky.current.style.height = `${Math.round(world.plain ? H : Math.min(H, onScreen(CITY_AT, 0, 0, 0, W, H).foot))}px`;
        [...sky.current.children].forEach((e, m) => gsap.set(e, { autoAlpha: over * world.city.tones[m] }));
      }
      const dawn = world.plain ? 0 : ease(world.trip.edge, 0.35, 1) * (1 - ease(Math.abs(world.section - ROAD_AT), 0, 0.5));   // first light, behind the year ahead
      if (dawn) {
        const A = W / H, { x, foot, s } = onScreen(ROAD_AT, A < 0.9 ? 0 : RIM_X, -0.5, FAR_Z, W, H), bow = Math.round(standing(SECTIONS[ROAD_AT], A)[2] * s * H / 2 * (1.9 * A + 0.6) ** 2 / 0.68);
        if (bow !== curve) sun.current.style.setProperty('--bow', `${curve = bow}px`);       // the light stops at the same curve as the horizon
        gsap.set(sun.current, { x, y: foot, opacity: dawn });
      } else if (curve) gsap.set(sun.current, { opacity: 0 });
      if (still.current) gsap.set(still.current, { opacity: clamp(1 - world.section * 1.6) * (1 - world.open), xPercent: -50, x: 0 });
    };
    gsap.ticker.add(move);
    return () => { gone = true; field?.stop(); gsap.ticker.remove(move); };
  }, []);

  // Without view transitions, the new theme spreads from the switch as a ring, and the particles feel it pass.
  useEffect(() => {
    const colour = css(PAGE[theme]);
    if (!from) { gsap.set(base.current, { backgroundColor: colour }); return; }
    const { x, y } = from;
    ripple(x, y, 1.6);
    gsap.set(wave.current, { x, y, backgroundColor: colour, scale: 0 });
    const t = gsap.to(wave.current, { scale: Math.hypot(innerWidth, innerHeight) / 50, duration: 1.1, ease: 'power2.inOut', onComplete: settle });
    function settle() { gsap.set(base.current, { backgroundColor: colour }); gsap.set(wave.current, { scale: 0 }); }
    return () => { t.kill(); settle(); };
  }, [theme, from]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div ref={base} className="absolute inset-0" />
      <div ref={wave} className="absolute -left-[50px] -top-[50px] size-[100px] scale-0 rounded-full" />
      <div ref={glow} className="dawn glow absolute -left-[60vmax] -top-[60vmax] size-[120vmax] rounded-full" />
      <div ref={sky} className="absolute inset-x-0 top-0">{['night', 'day', 'first', 'gold'].map((n) => <i key={n} className={`sky sky-${n} invisible absolute inset-0`} />)}</div>
      <div ref={sun} className="sun absolute -left-[46vmax] -top-[40vmax] h-[48vmax] w-[92vmax] opacity-0" />
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      {failed && <img ref={still} data-still src={theme === 'dark' ? stillDark : stillLight} alt="" className="absolute left-1/2 top-[7svh] h-[54svh] w-auto max-w-none -translate-x-1/2 wide:left-[62%] wide:top-[10svh] wide:h-[80svh]" />}
      <div className="grain absolute inset-0" />
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Changing theme. The page is made of dust, so we go through it: it comes apart
   at the switch, its grains rush past, and the page in the other colours comes
   closer from far away.
   One canvas draws it: a sheet of grains in the colour of the new page, which
   grow until nothing else is left and let go again, and loose grains with depth.
   The theme changes while the sheet is closed. GSAP is the only clock. Without
   WebGL the page gets the ring of colour in Background instead.
--------------------------------------------------------------------------- */
const chance = (i, n = 0) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); };      // the same every time
const { PI } = Math, SHUT = 0.53, CLOSES = 1.06, OPENS = 0.94;     // when the sheet is closed, the seconds until then, and from then on

const LIFE = `
uniform vec2 uSize, uFrom; uniform float uT;
const vec4 LUCK = vec4(.17, 0., .12, 0.);                   // how much later a single grain can be
vec4 life(vec2 p){                     // when a grain at p starts to grow, for how long, when it lets go, for how long: closed from the switch, opened from the middle
  return vec4(.02+.2*length(p-uFrom)/length(max(uFrom, uSize-uFrom)), .12, .56+.2*length(p-uSize*.5)/length(uSize*.5), .12);
}`;
const SHEET_OF_DUST = `#version 300 es
precision highp float; precision highp int; out vec4 o; uniform float uCell; uniform vec3 uPage, uHot;
float h(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
${LIFE}
void main(){
  vec2 q = vec2(gl_FragCoord.x, uSize.y-gl_FragCoord.y), g = q/uCell, cell = floor(g); vec4 b = life(q); float a = 0., hot = 0.;
  if (uT < b.x || uT > b.z+LUCK.z+b.w) discard;            // most of the screen, most of the time
  if (uT > b.x+LUCK.x+b.y && uT < b.z) { o = vec4(uPage, 1.); return; }
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) {
    vec2 n = cell+vec2(x,y); vec4 l = b+LUCK*h(n); float on = smoothstep(l.x, l.x+l.y, uT)*(1.-smoothstep(l.z, l.z+l.w, uT)); if (on < .004) continue;
    vec2 at = n+.5+(vec2(h(n+3.), h(n+5.))-.5)*.75*(1.-on); float d = 1.-smoothstep(on*1.32-.14, on*1.32, length(g-at));
    if (d > a) { a = d; hot = step(.82, h(n+11.))*(1.-smoothstep(.5, .95, on)); }
  }
  if (a < .004) discard; o = vec4(mix(uPage, uHot, hot)*a, a);
}`;
const LOOSE_VERT = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 aH; layout(location=1) in vec4 aK;      // where it lies, and chance
uniform float uPx; uniform vec3 uOld, uOldHot, uNew, uHot; out vec4 vC; out float vSoft;
${LIFE}
void main(){
  vec2 p = aH*uSize, mid = uSize*.5, at; vec4 l = life(p)+LUCK*aK.x; float t = uT-l.x-.03, turn = aK.x > .5 ? .44 : .6, s = mix(1.3, 4.4, aK.y*aK.y), a; vec3 c;      // half of them arrive while the rest still leaves
  if (uT < turn) {                     // it rushes past, the nearest fastest; we start at the switch and look at the middle by the end
    float go = max(t, 0.), z = 1.+go*(.8+2.4*aK.z)+go*go*34.*(.12+aK.z*aK.z); vec2 eye = mix(uFrom, mid, smoothstep(0., .42, uT));
    at = eye+(p-eye)*z; s *= 1.+(z-1.)*.75; a = smoothstep(0., .03, t)*(1.-smoothstep(turn-.05, turn, uT)); c = aK.w < .62 ? uOld : aK.w < .88 ? uOldHot : uHot;
  } else {                             // it comes closer, until it lies where it belongs
    float b = l.z+.05-uT, f = 1.-clamp(b/.42, 0., 1.); vec2 d = (p-mid)/mid, disc = d*sqrt(1.-d.yx*d.yx*.5)*min(mid.x, mid.y);      // round from afar, like the window it came through
    at = mid+mix(disc, p-mid, f*f)*mix(.03+.4*aK.z*aK.z, 1., f*f*(1.6-.6*f)); s *= mix(.35, 1., f); a = smoothstep(turn, turn+.05, uT)*(1.-smoothstep(.03, .13, -b)); c = aK.w < .6 ? uNew : uHot;
  }
  vSoft = smoothstep(9., 30., s); vC = vec4(c, a*mix(1., .34, vSoft));       // too near to be sharp
  gl_Position = vec4(at.x/uSize.x*2.-1., 1.-at.y/uSize.y*2., 0., 1.); gl_PointSize = min(s, 58.)*uPx*1.25+.8;
}`;
const LOOSE_FRAG = `#version 300 es
precision highp float; precision highp int; in vec4 vC; in float vSoft; out vec4 o; void main(){ float a = vC.a*(1.-smoothstep(mix(.34, .05, vSoft), .5, length(gl_PointCoord-.5))); if (a < .01) discard; o = vec4(vC.rgb*a, a); }`;

/* The canvas for it. It is made once, while nothing else is happening, and only takes room on the screen during a change. */
function dustSheet() {
  const c = document.createElement('canvas'), g = c.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!g) return null;
  const make = (vert, frag) => {
    const p = g.createProgram(); for (const [type, src] of [[g.VERTEX_SHADER, vert], [g.FRAGMENT_SHADER, frag]]) { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); g.attachShader(p, s); } g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) { console.warn(g.getProgramInfoLog(p)); return null; }
    const at = {}; return { p, set: (n, ...v) => { at[n] ??= g.getUniformLocation(p, n); g[`uniform${v.length}f`](at[n], ...v); } };
  };
  const sheet = make('#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1., 0., 1.); }', SHEET_OF_DUST), loose = make(LOOSE_VERT, LOOSE_FRAG); if (!sheet || !loose) return null;
  const small = innerWidth < 700 || PERF === 'low', count = small ? 9000 : 20000, bare = g.createVertexArray(), own = g.createVertexArray();
  g.bindVertexArray(own); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, Float32Array.from({ length: count * 6 }, () => Math.random()), g.STATIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 24, 8);
  g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); c.className = 'absolute inset-0 h-full w-full'; c.style.display = 'none';
  return {
    canvas: c, get lost() { return g.isContextLost(); },
    set({ x, y, W, H, next }) {                       // before a change
      const k = Math.min(devicePixelRatio || 1, small ? 1 : 1.25), old = next === 'dark' ? 'light' : 'dark'; c.width = W * k; c.height = H * k; g.viewport(0, 0, c.width, c.height);
      for (const q of [sheet, loose]) { g.useProgram(q.p); q.set('uSize', c.width, c.height); q.set('uFrom', x * k, y * k); q.set('uHot', ...ACCENT[next]); }
      g.useProgram(sheet.p); sheet.set('uCell', clamp(Math.min(W, H) / 95, 5, 9) * k); sheet.set('uPage', ...PAGE[next]);
      g.useProgram(loose.p); loose.set('uPx', k * clamp(H / 900, 0.85, 1.3)); loose.set('uOld', ...PAGE[old].map((v, i) => mix(v, INK[old][i], 0.42))); loose.set('uOldHot', ...ACCENT[old]); loose.set('uNew', ...INK[next]);
    },
    show(t) { g.clear(g.COLOR_BUFFER_BIT); g.useProgram(sheet.p); sheet.set('uT', t); g.bindVertexArray(bare); g.drawArrays(g.TRIANGLES, 0, 3); g.useProgram(loose.p); loose.set('uT', t); g.bindVertexArray(own); g.drawArrays(g.POINTS, 0, count); },
  };
}

function Flood({ theme, setTheme }) {
  const box = useRef(null), live = useRef(theme), busy = useRef(false);
  live.current = theme;

  useEffect(() => {
    const root = document.documentElement; let sheet;
    const ready = () => { if (sheet === undefined || sheet?.lost) { sheet?.canvas.remove(); sheet = dustSheet(); if (sheet) box.current.append(sheet.canvas); } return sheet; };
    const early = REDUCED ? 0 : setTimeout(ready, 5000);      // compiled ahead, so that the first change does not wait for it
    world.pour = ({ x, y }) => {                      // everything starts where the switch is
      if (busy.current) return Promise.resolve();
      busy.current = true;
      const next = live.current === 'dark' ? 'light' : 'dark', dust = REDUCED ? null : ready();
      const swap = (from) => { flushSync(() => setTheme({ name: next, from })); try { localStorage.setItem('theme', next); } catch { /* private window */ } };
      if (!dust) { swap(REDUCED ? null : { x, y }); busy.current = false; return Promise.resolve(); }
      const cut = (on) => { world.cut = on; root.classList.toggle('pouring', on); }, clock = { t: 0 }, show = () => dust.show(clock.t);
      dust.set({ x, y, W: innerWidth, H: innerHeight, next }); show(); dust.canvas.style.display = ''; ripple(x, y, 1.8);
      return new Promise((done) => {
        gsap.timeline({ onComplete: () => { dust.canvas.style.display = 'none'; busy.current = false; done(); } })
          .to(clock, { t: SHUT, duration: CLOSES, ease: 'none', onUpdate: show }, 0).fromTo(world, { swell: 0 }, { swell: 0.5, duration: CLOSES, ease: 'sine.inOut' }, 0)      // the dust that is always there feels it too
          .call(() => { cut(true); swap(null); requestAnimationFrame(() => requestAnimationFrame(() => cut(false))); }, null, CLOSES)
          .to(clock, { t: 1, duration: OPENS, ease: 'none', onUpdate: show }, CLOSES).to(world, { swell: 0, duration: OPENS, ease: 'sine.inOut' }, CLOSES);
      });
    };
    return () => { world.pour = null; clearTimeout(early); sheet?.canvas.remove(); };
  }, [setTheme]);

  return <div ref={box} aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden" />;
}

/* ---------------------------------------------------------------------------
   Cursor. GSAP moves the two outer elements; Motion only reshapes what is
   inside them, so the two never touch the same element.
     data-cursor="text"   the ring opens and says it
     data-hug             the dust traces the outline of the thing itself
     data-quiet           the cursor steps aside
--------------------------------------------------------------------------- */
function Cursor({ theme }) {
  const dust = useRef(null), now = useRef({});
  const dot = useRef(null), ring = useRef(null), over = useRef(null);
  const [state, setState] = useState({ on: false, label: '', hug: null, down: false });

  useEffect(() => {
    if (!FINE || REDUCED) return undefined;
    const to = (el, p, d) => gsap.quickTo(el, p, { duration: d, ease: 'power3.out' });
    const dx = to(dot.current, 'x', 0.09), dy = to(dot.current, 'y', 0.09);
    const rx = to(ring.current, 'x', 0.42), ry = to(ring.current, 'y', 0.42);
    let target = null;

    const aim = () => {
      const hug = target?.closest?.('[data-hug]');
      if (hug) {                                      // sit on the element, leaning a little towards the pointer
        const b = hug.getBoundingClientRect();
        rx(b.left + b.width / 2 + (world.x - b.left - b.width / 2) * 0.12);
        ry(b.top + b.height / 2 + (world.y - b.top - b.height / 2) * 0.12);
      } else { rx(world.x); ry(world.y); }
    };
    const look = (el) => {
      const hit = el?.closest?.('[data-cursor],[data-hug],[data-quiet]') || null;
      if (hit === target) return;
      target = hit; over.current = hit;
      const hug = hit?.closest('[data-hug]'), b = hug?.getBoundingClientRect();
      setState((s) => ({ ...s, label: hit?.dataset.cursor || '', quiet: !!hit?.closest('[data-quiet]'), hug: b ? { w: b.width + 8, h: b.height + 8 } : null }));
    };
    const move = (e) => {
      if (e.pointerType === 'touch') return;
      if (!world.seen) {
        world.seen = true; document.documentElement.classList.add('has-cursor');
        gsap.set([dot.current, ring.current], { x: e.clientX, y: e.clientY });
        setState((s) => ({ ...s, on: true }));
      }
      world.x = e.clientX; world.y = e.clientY; world.moved = performance.now() / 1000;
      dx(e.clientX); dy(e.clientY); look(e.target); aim();
    };
    let size = 0, said = '';
    const follow = () => {                            // some things change size, name or place, or disappear, while hugged
      if (target && !(target.checkVisibility?.({ visibilityProperty: true }) ?? target.isConnected)) look(document.elementFromPoint(world.x, world.y));
      const label = target?.isConnected ? target.dataset.cursor || '' : '';
      if (label !== said) { said = label; setState((s) => ({ ...s, label })); }
      if (!target?.isConnected || !target.closest('[data-hug]')) { size = 0; return; }
      const b = target.closest('[data-hug]').getBoundingClientRect();
      const now = b.width + b.left / 7 + b.top / 5;
      if (Math.abs(now - size) < 0.1) return;
      size = now; aim();
      setState((s) => ({ ...s, label, hug: { w: b.width + 8, h: b.height + 8 } }));
    };
    gsap.ticker.add(follow);
    world.glance = () => { if (world.seen) { look(document.elementFromPoint(world.x, world.y)); aim(); } };
    const scroll = () => { if (world.seen) { look(document.elementFromPoint(world.x, world.y)); aim(); } };
    const down = () => setState((s) => ({ ...s, down: true })), up = () => setState((s) => ({ ...s, down: false }));
    const leave = () => { world.seen = false; setState((s) => ({ ...s, on: false })); };
    addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', scroll, { passive: true });
    addEventListener('pointerdown', down); addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      removeEventListener('pointermove', move); removeEventListener('scroll', scroll);
      removeEventListener('pointerdown', down); removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave); gsap.ticker.remove(follow);
      document.documentElement.classList.remove('has-cursor');
    };
  }, []);

  // the switch renames itself while the pointer is still on it
  useEffect(() => { setState((s) => ({ ...s, label: over.current?.dataset.cursor || '' })); }, [theme]);

  // The ring is made of the same particles as the background: a comet when it moves, an outline when it rests on something.
  useEffect(() => {
    if (!FINE || REDUCED) return undefined;
    const bits = [...dust.current.children].map((el, i, all) => ({ el, x: world.x, y: world.y, u: i / all.length, k: 9 + 22 * ((i * 7) % all.length) / all.length }));
    let turn = 0, r = 17, w = 34, h = 34;
    const flow = (time, ms) => {
      const s = now.current, dt = Math.min(ms, 34) / 1000, cx = gsap.getProperty(ring.current, 'x'), cy = gsap.getProperty(ring.current, 'y');
      const e = 1 - Math.exp(-dt * 12); turn += dt * 0.09;
      r = mix(r, s.down ? 9 : s.label ? 27 : 17, e); w = mix(w, s.hug ? s.hug.w : r * 2, e); h = mix(h, s.hug ? s.hug.h : r * 2, e);
      const bx = s.hug ? cx : world.x, by = s.hug ? cy : world.y, flat = Math.max(0, w - h), around = 2 * flat + Math.PI * h;
      for (const b of bits) {                          // a place on the outline of a pill w by h; a circle is a pill with no straight part
        let d = ((b.u + turn) % 1) * around, px, py; const q = h / 2;
        if (d < flat) { px = d - flat / 2; py = -q; } else if ((d -= flat) < Math.PI * q) { const t = d / q - Math.PI / 2; px = flat / 2 + Math.cos(t) * q; py = Math.sin(t) * q; }
        else if ((d -= Math.PI * q) < flat) { px = flat / 2 - d; py = q; } else { const t = (d - flat) / q + Math.PI / 2; px = -flat / 2 + Math.cos(t) * q; py = Math.sin(t) * q; }
        const g = 1 - Math.exp(-dt * b.k); b.x = mix(b.x, bx + px, g); b.y = mix(b.y, by + py, g);
        b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;
      }
    };
    gsap.ticker.add(flow);
    return () => gsap.ticker.remove(flow);
  }, []);

  if (!FINE || REDUCED) return null;
  now.current = state;
  const { label, hug, down } = state, on = state.on && !state.quiet, back = !hug && world.x > innerWidth - label.length * 8.2 - 64;      // near the right edge the label goes to the other side
  return (
    <div aria-hidden="true" className="pointer pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <div ref={ring} className="absolute left-0 top-0">
        <AnimatePresence>
          {on && label && (
            <motion.span
              key={label}
              className="glass pill absolute! whitespace-nowrap text-[15px] font-medium leading-tight text-ink"
              style={{ left: hug ? 0 : back ? 'auto' : 24, right: back ? 24 : 'auto', top: hug ? hug.h / 2 + 8 : 24, translateX: hug ? '-50%' : 0, originX: hug ? 0.5 : +back, originY: 0 }}
              initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }}
              transition={SPRING}
            >
              {label}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div ref={dust} className="transition-opacity duration-200" style={{ opacity: on ? 1 : 0 }}>
        {Array.from({ length: 26 }, (_, i) => <i key={i} className={`absolute -left-[2px] -top-[2px] rounded-full ${i % 4 ? 'bg-accent' : 'bg-ink'}`} style={{ width: 2.5 + (i * 5 % 3) * 0.8, height: 2.5 + (i * 5 % 3) * 0.8 }} />)}
      </div>
      <div ref={dot} className="absolute left-0 top-0">
        <motion.i className="absolute block size-2 rounded-full bg-accent" style={{ x: '-50%', y: '-50%' }} animate={{ opacity: on && !hug ? 1 : 0, scale: down ? 2.2 : 1 }} transition={SPRING} />
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   The guide: a tiny sculpted Tarun, as tall as the "n" in the name, who walks
   through every scene. guide.bin is made by tools/sculpt.py. Three.js is only
   used here, and only downloads once the page itself is ready.
--------------------------------------------------------------------------- */
const NAMES = ['Home', 'Now', 'Hell yeah', 'Photos', 'Journey', 'Noida', 'Principles', 'Where to next', 'Contact'];

const leftOf = (A, size) => A - (clamp(innerWidth * 0.05, 18, 84) + clamp(innerWidth * 0.2, 200, 330)) * 2 / innerHeight - 0.19 * size - 0.02;      // on Home he stays left of the four lines, also on a small phone on its side
const plainly = (s, A) => (s.low && !FINE && A > 1.75 ? s.low : A < 0.9 ? (s.fit ? [0, s.tall[1], A / s.fit] : s.tall) : [Math.min(s.x * A, s.id === 'home' ? leftOf(A, s.size) : 9), s.y, s.size * Math.min(1, A / 1.35)]);
/* Noida has a camera. Now moves while you are in it: first one ring in the middle of the screen, then the orbits in their own place, then the line of Hell yeah. */
const standing = (s, A) => {
  const own = plainly(s, A); if (s.id === 'noida' && world.city.cam) { const { x, y, z } = world.city.cam, k = own[2] * z; return [own[0] - x * k, own[1] - y * k, k]; }
  if (s.id !== 'now' || REDUCED) return own;
  const { g, un } = world.now, ring = A < 0.9 ? [0, 0.14, A * 0.76] : [0, FINE ? -0.05 : 0.06, 0.7], line = plainly(SECTIONS[2], A);
  return own.map((v, n) => mix(mix(ring[n], v, g), line[n], un));
};
const waveAt = (x, t, low = 0) => { const { loud, calm, x: at } = world.mood, down = low * (low === 1 && at > 1.5 ? 1 : loud), v = x + down * 2.1; return (Math.sin(v * 2.4 + t * 0.9) * 0.11 + Math.sin(v * 5.3 - t * 1.4) * 0.05) * (1 + 0.55 * loud) * (1 - calm) - down * 0.68; };   // same line as in the shader; low = 1 is its second half on tall screens, where the second word stands until it falls

/* One of the three strands the line begins as, in px, and how steep it is there. The same as in the shader; top: the highest of them, where he walks. */
const strandAt = (px, t, W, H, n, top) => {
  const A = W / H, [ox, , k] = standing(SECTIONS[2], A), { loud, calm, twist } = world.mood, amp = mix(0.17, 0.022, loud) * (1 - calm);
  const y = (x) => mix(waveAt(x, t) * 0.45 + (1 - n) * 0.2 + 0.035 * Math.sin(x * (2.1 + 0.6 * n) + t * (0.8 + 0.3 * n) + n * 1.7), waveAt(x, t) + (top ? amp : Math.sin(x * 3.2 - t * 1.1 + n * 2.0944) * amp), twist), at = ((px / W * 2 - 1) * A - ox) / k;
  return { x: px, foot: onScreen(2, at, y(at), 0, W, H).foot, tilt: Math.atan((y(at + 0.02) - y(at)) / 0.02) };
};
/* A point in a section's formation, in px on the screen. s is how near it is. */
function onScreen(i, x, y, z, W, H) {
  const A = W / H, [ox, oy, k] = standing(SECTIONS[i], A), pz = z * k, m = A < 0.9 ? 1 - pz / 3 : 1, near = 3 / (3 - pz);
  return { x: ((x * k + ox * m) * near / A + 1) / 2 * W, foot: (1 - (y * k + oy * m) * near) / 2 * H, s: near };
}
/* The line in Hell yeah: where it is on the screen above a given px, and how steep. */
const lineAt = (px, t, W, H, low) => { const A = W / H, [ox, , k] = standing(SECTIONS[2], A), x = ((px / W * 2 - 1) * A - ox) / k, y = waveAt(x, t, low); return { x: px, foot: onScreen(2, x, y, 0, W, H).foot, tilt: Math.atan((waveAt(x + 0.02, t, low) - y) / 0.02) }; };
const sunAt = (W, H) => ({ x: (world.city.sun[0] / (W / H) + 1) / 2 * W, foot: (1 - world.city.sun[1]) / 2 * H });
/* Beside a word: the marker is one x-height tall, so it gives both the line and the size of an "n". */
const beside = (id) => { const b = document.querySelector(`[data-n="${id}"]`)?.getBoundingClientRect(); return b && { x: b.left, foot: b.bottom, n: b.height }; };

/* Where he is in each section. face: which way he turns; look: 'you' follows the pointer; stroll: walks even when the page rests. */
/* He is as tall as the "n" on Home and keeps one size everywhere else. */
const up8 = (curl) => ease(curl, 0.2, 0.75);          // from the paper to the top of the globe
const SPROUT = gsap.parseEase('back.out(2.2)');
function placeGuide(i, inside, t, W, H, unit) {
  const A = W / H, tall = A < 0.9;
  switch (SECTIONS[i].id) {
    case 'home': {
      const b = beside('home'), n = Math.max(b.n, 58), o = ease(world.open, 0.25, 0.75);
      if (!o) return { x: b.x + n * 0.32, foot: b.foot, s: n / unit, face: 0, look: 'you' };
      const at = Math.floor(world.read), on = world.read - at, p = beside(`line${at}`), q = beside(`line${Math.min(at + 1, 3)}`), m = Math.max(p.n, tall ? 44 : 58), hop = Math.sin(on * Math.PI) * m * 0.7;     // inside the mirror he stands at the end of the line that is being read, and jumps down to the next one
      return { x: mix(b.x + n * 0.32, Math.min(mix(p.x, q.x, on) + m * 0.42, W - m * 0.36), o), foot: mix(b.foot, mix(p.foot, q.foot, on) - hop, o) - Math.sin(o * Math.PI) * unit * 0.5, s: mix(n, m, o) / unit, face: 0, look: 'you' };
    }
    case 'contact': {                               // he rides down on the globe until it is the hill he stands on
      const { x, hop, look, sent } = world.end, { at, top } = world.map, a = onScreen(i, at[0], at[1] + top * 0.985, 0, W, H), calm = ease(x, 0.1, 0.7);
      return { x: a.x, foot: a.foot - hop * 0.5 * unit, s: 1, face: 1.2 * (1 - calm), look: look || (calm > 0.6 ? 'you' : null), stroll: 0.5 * (1 - calm), hi: x > LAST - 0.6, cheer: sent > 0.12 && sent < 0.7 };
    }
    case 'now': {                                   // inside the ring he stands on its lowest point; when it tilts he hops to the middle, and everything turns around him
      const { g, un } = world.now, on = REDUCED ? 1 : g, c = onScreen(i, 0, -0.965 * (1 - on) - 0.08 * on * un, 0, W, H); return { x: c.x, foot: c.foot + unit * 0.12 * on - Math.sin(on * Math.PI) * unit * 0.8, s: 1, face: 0, look: 'you' };
    }
case 'energy': {                                // he runs along the line, throws his arms up, and when it is only noise he shrugs and turns away
      const { x, loud, edge } = world.mood, at = world.yeah || { end: W * 0.86, damn: W * 0.7 }, px = mix(mix(W * 0.1, at.end, ease(x, 0.05, 0.75)), at.damn, ease(x, 2.5, 2.85)), line = loud || x > 1 ? lineAt(px, t, W, H, tall ? (x < 1.88 ? 1 : 0.999 * loud) : 0) : strandAt(px, t, W, H, 0, true);
      const own = { x: px, foot: line.foot - 1 - (REDUCED ? 0 : Math.abs(Math.sin(t * 5.5)) * unit * 0.16 * ease(loud, 0.6, 1)), s: 1, face: x < 0.75 ? 0.5 : 0, look: x > 0.8 && x < 2.8 ? 'you' : null, cheer: loud > 0.6, shrug: x > 2.8 && edge < 0.05 };
      const b = edge > 0 ? world.shots?.[0]?.getBoundingClientRect() : null; if (!b?.width) return own;
      return { ...own, x: mix(px, clamp(b.left + b.width * 0.76, unit * 0.5, W - unit * 0.5), edge), foot: mix(own.foot, b.top + Math.min(b.width, b.height) * 0.035, edge), look: 'you' };       // the line lifts him up and becomes the photo he stands on
    }
    case 'photos': {                                // on the edge of the photo in front of you; he jumps across when the next one comes
      const { a, b, go } = turnAt(world.roll), e = ease(go, 0.12, 0.88), perch = (n) => { const box = world.shots?.[n]?.getBoundingClientRect(); return box?.width ? [clamp(box.left + box.width * (n % 2 ? 0.24 : 0.76), unit * 0.5, W - unit * 0.5), Math.max(box.top, world.shots[n].offsetTop) + Math.min(box.width, box.height) * 0.035] : null; }, p = perch(a), q = perch(b);
      if (!p || !q) return { x: W / 2, foot: H * 0.2, s: 1, face: 0, look: 'you' };
      const foot = mix(p[1], q[1], e), hop = Math.sin(e * Math.PI) * unit * 0.8;
      return { x: mix(p[0], q[0], e), foot: Math.max(foot - hop, Math.min(foot, unit * 1.05 + (FINE ? 80 : 6))), s: 1, face: 0, look: 'you' };
    }
    case 'journey': {                               // he is small when the road begins, and grows up faster than he notices
      const z = 0.75, back = 1.7 - z; return { ...onScreen(i, tall ? world.trip.bend * back * back * 0.72 : world.trip.bend * back * back - 0.075, -0.62, z, W, H), s: REDUCED ? 1 : 0.6 + 0.4 * SPROUT(clamp((world.trip.x - 1.16) / 0.4)), face: Math.PI, look: null }; }
    case 'noida': {                                 // he walks through the day along the foot of the city. In between he is up on a roof, above the window that never goes dark
      const { x } = world.city, far = cityCam(x < 1.4 ? Math.min(x, 0.84) : Math.max(x, 2.6), A), out = A / plainly(SECTIONS[i], A)[2] / far.z, on = tall ? mix(-0.7, 0.86, ease(x, 0.2, 3.1)) : mix(-0.2, 0.7, ease(x, 0.2, 3.1)), e = REDUCED ? +(x > 1 && x < 2) : ease(x, 0.9, 1.16) * (1 - ease(x, 1.98, 2.3));
      const low = onScreen(i, far.x + out * on, -0.012, 0, W, H), up = onScreen(i, ...LAMP.roof, 0, W, H);
      return { x: mix(low.x, up.x, e), foot: mix(low.foot, up.foot, e) - (REDUCED ? 0 : Math.sin(e * Math.PI) * unit * 1.1), s: 1, face: e > 0.02 ? 0 : x > 0.25 && x < 3 ? 0.75 : 0.2, look: e > 0.9 ? 'you' : 'sky' };
    }
    case 'principles': { const { gx, pace } = world.arc, on = clamp(Math.abs(pace) * 2.2); return { ...onScreen(i, ...inArc(gx, DECK, 0.03), W, H), s: 1, face: Math.sign(pace) * 1.15 * on, look: 'you', stroll: on }; }   // he walks on what is just being laid
    default: {                                      // along the road on the map, and when the paper has closed, on top of the world
      const { walk, pace, curl, at, top } = world.map, { v, held } = world.globe, run = up8(curl) * (held ? 0 : clamp(v * 0.5, -1, 1)), on = clamp(Math.abs(pace) * 2), up = up8(curl), a = onScreen(i, ...onMap(...onPath(Math.min(walk, FAR))), W, H), b = onScreen(i, at[0], at[1] + top * 0.985, 0, W, H);
      return { x: mix(a.x, b.x, up), foot: mix(a.foot, b.foot, up) - (REDUCED ? 0 : Math.sin(up * Math.PI) * unit * 0.8), s: 1, face: mix(Math.sign(pace) * 1.15 * on, run > 0.08 ? -1.2 : 1.2, up), look: up > 0.5 ? null : 'you', stroll: mix(on, clamp(0.5 + Math.abs(run)), up) };       // when you spin the globe he has to run
    }
  }
}

const GUIDE = paint('--guide-sky', '--guide-ground', '--guide-key', '--guide-rim', '--guide-glow', '--guide-phones');      // the light he stands in, his glow, his headphones
const VIEW = 2.25, FOOT = 0.913;                      // his world is 2.25 units tall in the canvas; feet sit at 91% of it

async function startGuide(canvas, theme) {
  const [{ WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, SkinnedMesh, Skeleton, Bone, MeshStandardMaterial, HemisphereLight, DirectionalLight, Vector3, Quaternion, Color }, file] = await Promise.all([
    import('three').then(({ WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, SkinnedMesh, Skeleton, Bone, MeshStandardMaterial, HemisphereLight, DirectionalLight, Vector3, Quaternion, Color }) => ({ WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, SkinnedMesh, Skeleton, Bone, MeshStandardMaterial, HemisphereLight, DirectionalLight, Vector3, Quaternion, Color })),      // named here, so that the rest of it is left out of the site
    fetch(guideUrl).then((r) => { if (!r.ok) throw new Error('guide'); return r.arrayBuffer(); }),
  ]);
  const size = new DataView(file).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, size))), n = head.verts;
  let o = 4 + size;
  const P = new Uint16Array(file, o, n * 4); o += n * 8;
  const N = new Int8Array(file, o, n * 4); o += n * 4;
  const bone = new Uint8Array(file, o, n * 4); o += n * 4;
  const weight = new Uint8Array(file, o, n * 4); o += n * 4;
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), shade = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    pos[i * 3 + k] = P[i * 4 + k] / 65535 * head.size[k] + head.lo[k]; nor[i * 3 + k] = N[i * 4 + k]; shade[i * 3 + k] = N[i * 4 + 3] / 127;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3)); geo.setAttribute('normal', new BufferAttribute(nor, 3, true)); geo.setAttribute('color', new BufferAttribute(shade, 3));
  geo.setAttribute('skinIndex', new BufferAttribute(bone, 4)); geo.setAttribute('skinWeight', new BufferAttribute(weight, 4, true));
  geo.setIndex(new BufferAttribute(new Uint16Array(file, o, head.index), 1));
  head.groups.forEach((g, i) => geo.addGroup(g.start, g.count, i));

  const gl = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  gl.setClearColor(0, 0);
  const scene = new Scene(), camera = new PerspectiveCamera(20, 1, 1, 20);
  const far = VIEW / 2 / Math.tan(Math.PI / 18), mid = (FOOT - 0.5) * VIEW;
  camera.position.set(0, mid + 0.12, far); camera.lookAt(0, mid, 0);
  const sky = new HemisphereLight('#fff', '#888', 1), key = new DirectionalLight('#fff', 1), rim = new DirectionalLight('#fff', 1);
  key.position.set(-2, 3, 3); rim.position.set(2.4, 1.6, -2.4); scene.add(sky, key, rim);

  const accent = { value: new Color() };
  const figure = () => {
    const born = { value: 0 }, charge = { value: 0 };
    const mats = head.groups.map((g) => {
      const m = new MeshStandardMaterial({ color: g.colour, roughness: g.rough, vertexColors: true });
      m.onBeforeCompile = (s) => {                    // he is built from the feet up, with a glowing edge
        Object.assign(s.uniforms, { uBorn: born, uCharge: charge, uEdge: accent });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest; uniform float uBorn, uCharge; uniform vec3 uEdge;')
          .replace('#include <clipping_planes_fragment>', 'float lead = uBorn*2.1-vRest.y-.05*sin(vRest.x*61.)*sin(vRest.z*53.+vRest.y*47.); if (lead < 0.) discard;')
          .replace('#include <opaque_fragment>', 'outgoingLight += uEdge*(1.-smoothstep(0.,.12,lead))*1.6*step(uBorn,.999); outgoingLight += uEdge*uCharge*(.15+1.2*pow(1.-abs(dot(normalize(vViewPosition), normal)), 2.));\n#include <opaque_fragment>');
      };
      return m;
    });
    const bones = head.bones.map(() => new Bone());
    head.bones.forEach((b, i) => { const up = b.parent < 0 ? [0, 0, 0] : head.bones[b.parent].at; bones[i].position.set(b.at[0] - up[0], b.at[1] - up[1], b.at[2] - up[2]); if (b.parent >= 0) bones[b.parent].add(bones[i]); });
    const mesh = new SkinnedMesh(geo, mats); mesh.frustumCulled = false;
    mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new Skeleton(bones)); scene.add(mesh);
    const worn = head.groups.flatMap((g, i) => (g.name === 'phones' ? [mats[i]] : []));
    return { mesh, worn, j: Object.fromEntries(head.bones.map((b, i) => [b.name, bones[i]])), born, charge, hipY: bones[0].position.y };
  };
  const him = figure(), other = figure();
  other.mesh.visible = false;

  // arm poses: [upper, fore], each a turn away from the sculpted, relaxed arm
  const at = Object.fromEntries(head.bones.map((b) => [b.name, new Vector3(...b.at)]));
  const arm = (side, up, fore) => {
    const wrist = new Vector3(side === 'L' ? -0.276 : 0.272, 0.9, 0.02), a = new Vector3().subVectors(at[`fore${side}`], at[`arm${side}`]).normalize(), b = new Vector3().subVectors(wrist, at[`fore${side}`]).normalize();
    const q = new Quaternion().setFromUnitVectors(a, new Vector3(...up).normalize());
    return [q, q.clone().invert().multiply(new Quaternion().setFromUnitVectors(b, new Vector3(...fore).normalize()))];
  };
  const POSE = {
    wave: arm('R', [0.95, 0.05, 0.2], [0.18, 1, 0.12]), cheer: arm('L', [-0.95, 0.12, 0.2], [-0.12, 1, 0.12]),
    shrugL: arm('L', [-0.5, -0.8, 0.12], [-0.8, 0.02, 0.6]), shrugR: arm('R', [0.5, -0.8, 0.12], [0.8, 0.02, 0.6]),
    airL: arm('L', [-1, -0.25, 0], [-1, 0.25, 0.1]), airR: arm('R', [1, -0.25, 0], [1, 0.25, 0.1]),
  };
  for (const side of ['L', 'R']) {
    const x = side === 'L' ? -1 : 1;
    POSE[`work${side}`] = arm(side, [0.1 * x, -0.25, 1], [-0.1 * x, 0.3, 1]);        // both hands on the letter
    POSE[`groove${side}`] = arm(side, [0.42 * x, -0.9, 0.12], [0.05 * x, 0.5, 0.85]);
  }
  const rest = new Quaternion();

  POSE.point = POSE.wave;
  const c = { cheer: 0, shrug: 0, bored: 0, phones: 0, speed: 0, x: 0, foot: 0, s: 1, yaw: 0, hy: 0, hx: 0, work: 0, since: 0, pats: 0, point: 0, side: 'R', groove: 0, step: 0, walk: 0, air: 0, px: 0, dark: theme.current === 'dark' ? 1 : 0, last: 0, ready: false };
  const warm = new Color(), tint = (color, k, [a, b]) => color.setRGB(...a, 'srgb').lerp(warm.setRGB(...b, 'srgb'), k);

  const pose = (f, s) => {
    const { j } = f, w = s.walk, a = Math.sin(s.step), b = Math.cos(s.step), air = s.air || 0;
    f.mesh.rotation.y = s.yaw;
    j.hips.position.y = f.hipY - w * 0.02 * (0.5 - 0.5 * Math.cos(s.step * 2)) - (s.beat || 0) * 0.02; j.hips.rotation.y = w * a * 0.1;
    j.chest.rotation.set(0.014 * Math.sin(s.t * 1.5) + w * 0.06, -w * a * 0.18, 0);
    j.head.rotation.set(s.hx + (s.beat || 0) * 0.22 * (1 - (s.groove || 0)), s.hy, s.tilt || 0);
    j.legL.rotation.x = -w * a * 0.6 - air * 0.75; j.legR.rotation.x = w * a * 0.6 + air * 0.35;
    j.shinL.rotation.x = w * Math.max(0, b) * 0.85 + air * 0.9; j.shinR.rotation.x = w * Math.max(0, -b) * 0.85 + air * 0.6;
    // dancing: his weight goes from one foot to the other, and he dips on every beat of the track
    const d = s.groove || 0, sway = Math.cos(Math.PI * s.count) * d, dip = (0.5 + 0.5 * Math.cos(2 * Math.PI * s.count)) * d, lean = 0.05 * sway;
    j.hips.position.x = lean; j.hips.rotation.z = lean * 1.2; j.hips.position.y -= 0.03 * dip;
    j.chest.rotation.z = -lean * 1.6; j.chest.rotation.y += 0.16 * sway; j.head.rotation.x += 0.15 * dip; j.head.rotation.z += 0.09 * sway;
    for (const [side, x] of [['L', -1], ['R', 1]]) { const bend = 0.26 * dip + 0.34 * Math.max(0, -x * sway); j[`leg${side}`].rotation.x -= bend; j[`shin${side}`].rotation.x += bend * 1.9; j[`leg${side}`].rotation.z = -lean * 2.4; }
    for (const side of ['L', 'R']) {
      const up = j[`arm${side}`].quaternion.copy(rest), low = j[`fore${side}`].quaternion.copy(rest);
      const to = (p, k) => { if (k > 0.001) { up.slerp(p[0], Math.min(k, 1)); low.slerp(p[1], Math.min(k, 1)); } };
      to(POSE[`air${side}`], air); to(POSE[`shrug${side}`], s.shrug || 0);
      to(POSE[`groove${side}`], d * 0.85); to(POSE[`work${side}`], s.work || 0);
      if (side === s.side) to(POSE.point, s.point || 0);
      if (side === 'L') to(POSE.cheer, Math.max(s.cheer || 0, d * (s.hands || 0))); else to(POSE.wave, Math.max(s.wave || 0, d * (s.hands || 0)));
      if (d) j[`arm${side}`].rotateX(0.22 * Math.sin(Math.PI * s.count + (side === 'L' ? 0 : Math.PI)) * d);
      if (s.work) j[`fore${side}`].rotateX(0.3 * Math.sin(s.t * 8 + (side === 'L' ? 0 : Math.PI)) * s.work);
      if (side === 'R' && s.wave) j.foreR.rotateZ(Math.sin(s.t * 9) * 0.32 * s.wave);
      j[`arm${side}`].rotateX((side === 'L' ? 1 : -1) * w * a * 0.6 * (1 - Math.max(air, s.wave || 0)));
    }
  };

  const api = { him, other, egg: { split: 0, face: 0, act: 0 }, box: { x: 0, y: 0, h: 0 }, charge: 0, wave: 0 };
  api.draw = (time) => {
    const W = innerWidth, H = canvas.parentElement.clientHeight, dt = Math.min(time - c.last, 0.1); c.last = time;
    const last = SECTIONS.length - 1, raw = world.section, i = clamp(Math.floor(raw), 0, last), next = Math.min(i + 1, last);
    const unit = clamp(W * 0.065, 58, 104), t = REDUCED ? 8 : time, here = Math.round(raw);
    let k = raw - i; const air = REDUCED || i === 2 || i === WORLD_AT ? 0 : Math.sin(Math.PI * k); k = REDUCED ? Math.round(k) : k * k * (3 - 2 * k);
    const p = placeGuide(i, here === i ? world.inside : 1, t, W, H, unit), z = k ? placeGuide(next, here === next ? world.inside : 0, t, W, H, unit) : p;
    const g = (name) => mix(p[name], z[name], k), ease = c.ready && !REDUCED ? 1 - Math.exp(-dt * 14) : 1, slow = c.ready && !REDUCED ? 1 - Math.exp(-dt * 7) : 1;

    // from one scene to the next he jumps; inside a scene he walks as you scroll
    const wasX = c.x;
    c.x = mix(c.x, g('x'), ease); c.foot = mix(c.foot, g('foot') - air * unit * 0.7, k > 0 && k < 1 ? ease : c.ready && !REDUCED ? 1 - Math.exp(-dt * 24) : 1); c.s = mix(c.s, g('s'), ease); c.air = mix(c.air, air, ease);
    const now = k < 0.5 ? p : z, going = c.ready ? (c.x - wasX) / Math.max(dt, 0.001) / unit : 0;
    c.walk = REDUCED ? 0 : mix(c.walk, clamp(Math.max(Math.abs(going) * 0.9, now.face > 2 ? Math.abs(world.wind) * 6 : 0, now.stroll || 0)) * (1 - c.air), 1 - Math.exp(-dt * 8));
    c.step += dt * (3 + 7 * c.walk) * (c.walk > 0.02 ? 1 : 0);
    c.yaw = mix(c.yaw, now.face > 2 ? (world.wind < -0.02 ? 0 : now.face) : mix(now.face, Math.sign(going) * 1.25, clamp(Math.abs(going) * 1.5)), slow);

    const mood = Math.abs(k - Math.round(k)) < 0.12 ? now : {};
    c.bored = mood.shrug ? c.bored + dt : 0; if (c.bored > 2.6) c.yaw = mix(c.yaw, 2.3, slow * 0.6);
    c.long = mood.hi ? (c.long || 0) + dt : 0; c.hi = REDUCED ? 0 : mix(c.hi || 0, mood.hi && c.long < 3.4 ? 1 : 0, slow);       // he waves for a moment
    c.cheer = mix(c.cheer, mood.cheer ? 1 : 0, slow); c.shrug = mix(c.shrug, mood.shrug && c.bored < 2.4 ? 1 : 0, slow);

    // on Home he points at what you point at, and in between he keeps working on the last letter
    const shown = here === 0 && world.show?.isConnected ? world.show.getBoundingClientRect() : null, calm = here === 0 && k === 0 && c.walk < 0.05 && !shown && !world.playing && !api.egg.split && !api.charge && !api.wave && !REDUCED && !(world.word?.solid > 0.05);
    if (shown) { const dx = shown.left + shown.width / 2 - c.x, dy = c.foot - unit * c.s * 0.75 - shown.top - shown.height / 2, l = Math.hypot(dx, dy) || 1, way = [dx / l, dy / l, 0.3]; c.side = dx < 0 ? 'L' : 'R'; POSE.point = arm(c.side, way, way); }
    c.point = REDUCED ? +!!shown : mix(c.point, shown && !api.egg.split ? 1 : 0, 1 - Math.exp(-dt * 9));
    c.since = calm ? c.since + dt : 0; const shift = c.since % 11, busy = calm && c.since > 6 && shift > 6 && shift < 9.2;
    c.work = mix(c.work, busy ? 1 : 0, 1 - Math.exp(-dt * 7));
    if (busy && c.work > 0.8 && time > c.pats && !world.plain) { c.pats = time + 0.78; world.pat = { x: c.x - unit * c.s * (0.52 + 0.12 * Math.random()), y: c.foot - unit * c.s * (0.3 + 0.55 * Math.random()), h: unit * c.s, t: performance.now() / 1000 }; }
    c.yaw = mix(c.yaw, -1.05, c.work * 0.3);
    c.groove = REDUCED ? 0 : mix(c.groove, world.playing && c.walk < 0.3 && !mood.shrug && !mood.cheer ? 0.62 + 0.38 * clamp(world.beat * 2) : 0, 1 - Math.exp(-dt * (world.playing ? 2.4 : 5)));
    const bar = world.count % 16, hands = c.groove > 0.3 ? clamp((bar - 11.5) * 2) * clamp((15.8 - bar) * 2) : 0;           // hands up for the last bar of four

    // where he looks: at you, at the sun or moon, or at what is below him
    let aim = shown ? [shown.left + shown.width / 2, shown.top + shown.height / 2] : now.look;
    if (aim === 'sky') { const sun = sunAt(W, H); aim = [sun.x, sun.foot]; }
    if (aim === 'you') aim = world.seen ? [world.x, world.y] : null;
    let hy = 0, hx = 0;
    if (aim) { const far2 = H * 0.35; hy = clamp(Math.atan2(aim[0] - c.x, far2), -0.95, 0.95) - clamp(c.yaw, -0.6, 0.6); hx = clamp(Math.atan2(aim[1] - (c.foot - unit * 0.9), far2 * 1.4), -0.5, 0.42); }
    c.hy = mix(c.hy, clamp(hy, -0.85, 0.85), slow * 0.7); c.hx = mix(c.hx, hx, slow * 0.7);

    c.dark = mix(c.dark, theme.current === 'dark' ? 1 : 0, REDUCED || world.cut ? 1 : 0.07);
    const lamp = (n) => [GUIDE.light[n], GUIDE.dark[n]]; tint(sky.color, c.dark, lamp(0)); tint(sky.groundColor, c.dark, lamp(1)); sky.intensity = mix(2.3, 1.9, c.dark);
    tint(key.color, c.dark, lamp(2)); key.intensity = mix(2.4, 3.1, c.dark);
    tint(rim.color, c.dark, lamp(3)); rim.intensity = mix(2, 3.4, c.dark);
    tint(accent.value, c.dark, lamp(4));

    const e = api.egg, shake = api.charge * api.charge * 0.02 * Math.sin(time * 70), beat = REDUCED ? 0 : world.beat;
    // headphones pop on with a little bounce, in the colour of the theme
    c.speed += (((world.playing ? 1 : 0) - c.phones) * 260 - c.speed * 17) * Math.min(dt, 0.03); c.phones = REDUCED ? +world.playing : c.phones + c.speed * Math.min(dt, 0.03);
    for (const f of [him, other]) { f.j.phones.scale.setScalar(Math.max(c.phones, 0.001)); for (const m of f.worn) { m.visible = c.phones > 0.05; tint(m.color, c.dark, lamp(5)); } }
    him.charge.value = other.charge.value = api.charge;
    him.mesh.position.x = -0.42 * e.split + shake; other.mesh.position.x = 0.42 * e.split - shake; him.mesh.position.z = 0.02 * e.split;
    const base = { t: time, step: c.step, walk: c.walk, air: c.air, beat, groove: c.groove * (1 - c.air), count: world.count };
    pose(him, { ...base, yaw: mix(c.yaw, 0.8, e.face), hy: mix(c.hy, 0.1, e.face), hx: c.hx * (1 - e.face), cheer: Math.max(e.act, c.cheer), shrug: c.shrug * (1 - e.act), tilt: -0.16 * c.shrug, wave: Math.max(api.wave, c.hi || 0 * (1 - c.shrug), c.cheer * (1 - e.act)), work: c.work, point: c.point * (1 - e.split), side: c.side, hands: hands * (1 - e.split) });
    other.mesh.visible = e.split > 0.001;
    if (other.mesh.visible) pose(other, { ...base, step: c.step + 1.2, yaw: mix(c.yaw, -0.8, e.face * (1 - e.act * 0.75)), hy: 0.6 * e.act, hx: -0.12 * e.act, tilt: -0.16 * e.act, shrug: e.act });

    // the canvas is one small square that is moved about
    const full = Math.round(unit * VIEW / 1.8), want = Math.ceil(full * Math.max(1, beside('home').n / unit) * Math.min(devicePixelRatio || 1, 3) * 1.25);
    if (want !== c.px) { c.px = want; gl.setSize(want, want, false); canvas.style.width = canvas.style.height = `${full}px`; }
    const X = c.x + (here === 0 || here === last ? e.split * Math.min(unit * c.s * 0.26, W - 8 - unit * c.s * 0.62 - c.x) : 0);
    gsap.set(canvas, { x: X - full * c.s / 2, y: c.foot - full * c.s * FOOT, scale: c.s, transformOrigin: '0 0' });
    api.box = { x: X, y: c.foot, h: unit * c.s }; world.foot = api.box;
    gl.render(scene, camera);
    c.ready = true;
  };
  api.draw(gsap.ticker.time);
  const tick = (time) => { if (!document.hidden) api.draw(time); };
  gsap.ticker.add(tick);
  api.stop = () => { gsap.ticker.remove(tick); geo.dispose(); gl.dispose(); };
  return api;
}

const greeting = () => { const h = new Date().getHours(); return h < 5 || h > 22 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

function Guide({ theme }) {
  const canvas = useRef(null), hit = useRef(null), talk = useRef(null), live = useRef(theme), guide = useRef(null), press = useRef(null);
  live.current = theme;
  const active = useActive(), [ready, setReady] = useState(false), [holding, setHolding] = useState(false), [met, setMet] = useState(false), [says, setSays] = useState(''), [asked, setAsked] = useState(false);

  const wave = () => { const g = guide.current; if (g && !REDUCED && world.mood.calm * clamp(2 - Math.abs(world.section - 2) * 2) < 0.5 && !gsap.isTweening(g)) gsap.timeline().to(g, { wave: 1, duration: 0.35, ease: 'power2.out' }).to(g, { wave: 0, duration: 0.4, ease: 'power2.inOut' }, 1.5); };

  useEffect(() => { world.say = (text) => { if (text === AGAIN) setAsked(true); setSays(text); setTimeout(() => setSays((w) => (w === text ? '' : w)), 3200); }; return () => { world.say = null; }; }, []);

  // He greets people by the time where they are. On the first visit he also says what to do with him.
  const hello = () => {
    if (world.section > 0.2) return;
    const t0 = gsap.ticker.time;
    let first = true; try { first = !localStorage.getItem('met-guide'); localStorage.setItem('met-guide', '1'); } catch { /* storage is blocked: say it anyway */ }
    const part = greeting(), lines = [part === 'Up late' ? 'Up late?' : part, ...(first ? ['Tap me'] : [])];
    let at = 0; setSays(lines[0]);
    const step = () => {
      const t = gsap.ticker.time - t0, left = world.section > 0.25 || world.open > 0.05, n = left ? lines.length : t < 2.8 ? 0 : t < (first ? 9 : 4) ? (first ? 1 : 0) : lines.length;
      if (n === at) return;
      const was = lines[at]; at = n;
      setSays((w) => (w === was ? lines[n] || '' : w));                              // someone pressed him meanwhile: leave his words alone
      if (n >= lines.length) gsap.ticker.remove(step);
    };
    gsap.ticker.add(step);
  };

  useEffect(() => {
    let gone = false, idle;
    const begin = () => (world.flat ? Promise.reject(new Error('no 3D')) : startGuide(canvas.current, live)).then((g) => {
      if (gone) { g.stop(); return; }
      guide.current = g; loaded('guide');
      intro.after(1.5, () => { if (gone) return; setReady(true); gsap.to(g.him.born, { value: 1, duration: REDUCED ? 0 : 1.4, ease: 'power1.inOut', onComplete: () => { wave(); hello(); } }); });
      g.other.born.value = 1;
    }).catch(() => loaded('guide'));                 // the page works without him
    const wait = () => { idle = window.requestIdleCallback ? requestIdleCallback(begin, { timeout: 1500 }) : setTimeout(begin, 300); };
    if (intro.on) begin(); else if (document.readyState === 'complete') wait(); else addEventListener('load', wait, { once: true });
    const follow = () => { const b = guide.current?.box; if (b) gsap.set(hit.current, { x: clamp(b.x, 28, innerWidth - 28), y: b.y, width: Math.max(48, b.h * 0.5), height: b.h, xPercent: -50, yPercent: -100 }); const w = talk.current?.querySelector('p')?.offsetWidth; if (b && w) {
        // his words move beside him when there is no room over his head, or when they would cover the note in Contact
        const at = clamp(b.x, 28, innerWidth - 28), most = innerWidth - 10 - w / 2 - at, top = b.y - b.h - 46, q = world.section > SECTIONS.length - 1.3 && world.end.quiet, right = q ? q[0] + q[2] + 8 : 0, under = q ? q[1] + q[3] + 6 - top : 0, over = under > 0 && under < q[3] * 2 + 48 && at - w / 2 < right ? right - at + w / 2 : 0;
        const tight = Math.max(0, 54 - b.y + b.h, over > most ? under : 0); gsap.set(talk.current, { x: Math.min(over && !tight ? over : tight ? b.h * 0.3 + w / 2 : 0, most), y: tight });
      } };

    gsap.ticker.add(follow);
    return () => { gone = true; removeEventListener('load', wait); window.cancelIdleCallback?.(idle); gsap.ticker.remove(follow); guide.current?.stop(); guide.current = null; };
  }, []);

  // He points at what the visitor points at on Home, and says each line once.
  useEffect(() => {
    const said = new Set(); let line = '', wait, end;
    const quiet = () => { clearTimeout(wait); const was = line; line = ''; world.show = null; if (was) setSays((w) => (w === was ? '' : w)); };
    const show = (el) => {
      if (el === world.show) return;
      quiet(); if (!el || !guide.current) return;
      world.show = el;
      const text = el.dataset.guide;
      if (text && !said.has(text)) wait = setTimeout(() => { said.add(text); line = text; setSays(text); }, 220);
    };
    const over = (e) => { if (e.pointerType === 'mouse') show(e.target.closest?.('[data-guide]') || null); };
    const tap = (e) => { if (e.pointerType === 'mouse') return; const el = e.target.closest?.('[data-guide]'); clearTimeout(end); if (el) { show(el); end = setTimeout(quiet, 2600); } };
    const leave = () => show(null);
    addEventListener('pointerover', over, { passive: true }); addEventListener('pointerup', tap, { passive: true }); document.documentElement.addEventListener('pointerleave', leave); addEventListener('scroll', quiet, { passive: true });
    return () => { quiet(); clearTimeout(end); removeEventListener('pointerover', over); removeEventListener('pointerup', tap); document.documentElement.removeEventListener('pointerleave', leave); removeEventListener('scroll', quiet); };
  }, []);

  // Easter egg: hold him for two seconds and the other one steps out.
  const meet = () => {
    const g = guide.current, e = g.egg, b = g.box, d = REDUCED ? 0.01 : 1;
    setHolding(false); setMet(true);
    ripple(b.x, b.y - b.h * 0.5, 1.5); navigator.vibrate?.(30);
    gsap.timeline({ onComplete: () => setMet(false) })
      .to(g, { charge: 0, duration: 0.5 }, 0)
      .to(e, { split: 1, duration: 0.7 * d, ease: 'power3.out' }, 0)
      .to(e, { face: 1, duration: 0.5 * d, ease: 'power2.inOut' }, 0.5 * d)
      .to(e, { act: 1, duration: 0.4 * d, ease: 'back.out(1.6)' }, 1.1 * d)
      .add(() => setSays('Hell yeah'), 1.2).add(() => setSays('I don’t give a damn'), 2.8).add(() => setSays(''), 4.8)
      .to(e, { act: 0, duration: 0.4 * d, ease: 'power2.inOut' }, 4.8)
      .to(e, { split: 0, duration: 0.6 * d, ease: 'power3.in' }, 5.1)
      .add(() => { const n = g.box; ripple(n.x, n.y - n.h * 0.5, 1.8); })
      .to(e, { face: 0, duration: 0.4 * d, ease: 'power2.out' });
  };
  const start = () => {
    if (met || press.current || !guide.current) return;
    const g = guide.current;
    setSays('');
    press.current = { t: performance.now(), tween: gsap.to(g, { charge: 1, duration: 1.7, delay: 0.3, ease: 'power1.in', onStart: () => setHolding(true), onComplete: () => { press.current = null; meet(); } }) };
  };
  const stop = (go) => {
    const p = press.current; if (!p) return;
    press.current = null; p.tween.kill(); setHolding(false);
    gsap.to(guide.current, { charge: 0, duration: 0.3 });
    if (go && performance.now() - p.t < 350) onward();
  };
  const onward = () => world.go?.(SECTIONS[(active + 1) % SECTIONS.length].id, false, true);
  const isKey = (e) => e.key === 'Enter' || e.key === ' ';
  const end = active === NAMES.length - 1, label = met ? '' : holding ? 'Keep holding' : end ? (asked ? 'From the start' : 'Hold me') : `Next, ${NAMES[active + 1]}`;

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[15] overflow-hidden"><canvas ref={canvas} className="absolute left-0 top-0" /></div>
      <div ref={hit} className={`fixed left-0 top-0 z-20 ${ready ? '' : 'invisible'}`}>
        <button type="button" data-cursor={label} aria-label={end ? 'Your guide. Back to the start. Hold for a surprise.' : `Your guide. Go to ${NAMES[active + 1]}. Hold for a surprise.`}
          className="absolute inset-0 touch-pan-y select-none rounded-[40%] [-webkit-touch-callout:none]"
          onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !met) wave(); }}
          onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture?.(e.pointerId); start(); } }} onPointerUp={() => stop(true)} onPointerCancel={() => stop(false)}
          onKeyDown={(e) => { if (isKey(e)) { e.preventDefault(); if (!e.repeat) start(); } }} onKeyUp={(e) => { if (isKey(e)) { e.preventDefault(); stop(true); } }} onBlur={() => stop(false)}
          onClick={(e) => { if (e.detail === 0) onward(); }} onContextMenu={(e) => e.preventDefault()} />
        <div ref={talk} role="status" className="pointer-events-none absolute bottom-[calc(100%+10px)] left-1/2">
          <AnimatePresence mode="wait">
            {says && <motion.p key={says} className="glass pill absolute! bottom-0 whitespace-nowrap text-[15px] font-medium leading-tight text-ink" style={{ x: '-50%' }}
              initial={{ opacity: 0, y: 8, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}>{says}</motion.p>}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}

function useActive() {
  const [active, set] = useState(0);
  useEffect(() => {
    const read = () => set(clamp(Math.round(world.section), 0, SECTIONS.length - 1));   // React skips equal values
    gsap.ticker.add(read);
    return () => gsap.ticker.remove(read);
  }, []);
  return active;
}

/* ---------------------------------------------------------------------------
   Soundtrack, in the hero. It only ever starts from this button, plays once,
   and is not downloaded before the first press.
--------------------------------------------------------------------------- */
const LENGTH = 50, BANDS = 24, TEMPO = 74.2, START = 0.43;                             // measured from the track: beats a minute, and the first beat
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* state: idle, on, paused or done. live: what the drawings read every frame. */
function useTrack() {
  const [state, setState] = useState('idle'), kit = useRef(null), live = useRef({ bands: new Float32Array(BANDS), at: 0, left: LENGTH, on: false });

  useEffect(() => {
    const data = new Uint8Array(128), l = live.current;
    const read = () => {
      const k = kit.current;
      l.on = !!k?.on;
      if (l.on) k.ears.getByteFrequencyData(data); else data.fill(0);
      for (let i = 0; i < BANDS; i++) { const from = Math.floor(80 * (i / BANDS) ** 1.7), to = Math.max(from + 1, Math.floor(80 * ((i + 1) / BANDS) ** 1.7)); let sum = 0; for (let n = from; n < to; n++) sum += data[n]; l.bands[i] = mix(l.bands[i], sum / (to - from) / 255, 0.35); }
      const low = (data[0] + data[1]) / 510;
      world.beat = mix(world.beat, l.on ? clamp((low - 0.45) * 1.8) : 0, 0.2);
      if (k) { const all = k.audio.duration || LENGTH; l.at = clamp(k.audio.currentTime / all); l.left = Math.max(0, all - k.audio.currentTime); world.count = Math.max(0, k.audio.currentTime - START) * TEMPO / 60; }
    };
    const hide = () => { const k = kit.current; if (k?.on) document.hidden ? k.audio.pause() : k.audio.play().catch(() => {}); };
    gsap.ticker.add(read); document.addEventListener('visibilitychange', hide);
    return () => { gsap.ticker.remove(read); document.removeEventListener('visibilitychange', hide); kit.current?.audio.pause(); kit.current?.ctx.close(); kit.current = null; };
  }, []);

  const toggle = async () => {
    if (!kit.current) {
      const audio = new Audio(soundUrl), ctx = new (window.AudioContext || window.webkitAudioContext)();
      audio.onended = () => { const k = kit.current; if (!k) return; k.on = false; k.gain.gain.value = 0; world.playing = false; setState('done'); };   // plays once
      const ears = ctx.createAnalyser(), gain = ctx.createGain();
      ears.fftSize = 256; gain.gain.value = 0;
      ctx.createMediaElementSource(audio).connect(ears); ears.connect(gain); gain.connect(ctx.destination);
      kit.current = { audio, ctx, ears, gain, on: false };
    }
    const k = kit.current, next = !k.on;
    k.on = next; world.playing = next; setState(next ? 'on' : 'paused');
    gsap.killTweensOf(k.gain.gain);
    if (next) {
      try { await k.ctx.resume(); await k.audio.play(); } catch { k.on = false; world.playing = false; setState('paused'); return; }
      if (k.on) gsap.to(k.gain.gain, { value: 0.6, duration: 1.4 });
    } else gsap.to(k.gain.gain, { value: 0, duration: 0.5, onComplete: () => { if (!k.on) k.audio.pause(); } });
  };
  music.toggle = toggle; useEffect(() => { music.state = state; music.heard.forEach((run) => run()); }, [state]);
  return { state, toggle, live };
}

/* Whoever starts the music can stop it from anywhere: the navbar shows a button for it once Home is out of sight. */
const music = { state: 'idle', toggle: null, heard: new Set() }, useMusic = () => useSyncExternalStore((run) => { music.heard.add(run); return () => music.heard.delete(run); }, () => music.state, () => 'idle');
const SAYS = { idle: 'Play soundtrack', on: 'Pause', paused: 'Keep playing', done: 'Play again' };

/* The words, with the time that is left. */
function Left({ live }) {
  const time = useRef(null);
  useEffect(() => { let was = ''; const tick = () => { const s = clock(live.current.left); if (s !== was && time.current) time.current.textContent = was = s; }; gsap.ticker.add(tick); return () => gsap.ticker.remove(tick); }, [live]);
  return <span ref={time} aria-hidden="true" className="font-normal tabular-nums text-muted">{clock(live.current.left)}</span>;
}
const Words = ({ state, live, brief }) => <span className="flex items-baseline gap-2.5 whitespace-nowrap text-[17px] font-medium text-ink">{SAYS[state]}{!brief && <Left live={live} />}</span>;

/* What the drawings share: every frame they get the time, and how loud each part of the scale is, x from 0 (low) to 1 (high). */
function useSpectrum(live, draw) {
  const paint = useRef(draw), top = useRef(new Float32Array(BANDS).fill(0.2)), low = useRef(new Float32Array(BANDS));
  paint.current = draw;
  useEffect(() => {
    const tick = (time, ms) => {
      const l = live.current, hi = top.current, lo = low.current, k = Math.min(ms, 40) / 1000;
      for (let i = 0; i < BANDS; i++) {                // each band is measured against its own last few seconds, so quiet and loud passages both move
        const v = l.bands[i]; hi[i] = Math.max(v, mix(hi[i], v, 1 - Math.exp(-k * 0.35))); lo[i] = Math.min(v, mix(lo[i], v, 1 - Math.exp(-k * 0.5)));
      }
      const of = (i) => clamp((l.bands[i] - lo[i] * 0.8) / Math.max(hi[i] - lo[i] * 0.8, 0.14));
      const loud = (x) => { const f = clamp(x) * BANDS * 0.62, i = Math.min(BANDS - 2, Math.floor(f)); return REDUCED ? 0 : mix(of(i), of(i + 1), f - i) ** 1.5; };   // the top third is nearly silent in this track
      paint.current({ time, dt: Math.min(ms, 40) / 1000, at: l.at, on: l.on, loud });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [live]);
}

/* The sign is made of the equalizer's own bars. They stand as a play sign, run out into the music, and gather again as a pause sign. */
const BARS = 25;
function Bars({ track, shape, width, height }) {
  const rest = useRef(null), done = useRef(null), bars = useRef(Array.from({ length: BARS }, () => ({ x: 0, h: 0 })));
  useSpectrum(track.live, ({ time, dt, at, loud }) => {
    const mid = height / 2, d = ['', ''], first = 26, last = width - 68;
    bars.current.forEach((b, i) => {
      const u = i / (BARS - 1); let x, h;
      if (shape === 'wave') { x = mix(first, last, u); h = 1 + loud(Math.abs(u * 2 - 1) * 0.8) * (mid - 13); }
      else if (shape === 'pause') { const c = Math.floor(u * 5.99); x = mid + (c < 3 ? -7.4 : 2.6) + (c % 3) * 2.4; h = 8; }
      else { const c = Math.floor(u * 5.99); x = mid - 7.4 + c * 3.4; h = 10 - c * 1.86 + (shape === 'awake' && !REDUCED ? Math.sin(time * 7 - c * 0.9) * 1.8 : 0); }
      const e = REDUCED || !b.h ? 1 : 1 - Math.exp(-dt * (shape === 'wave' ? 15 - u * 7 : 9 + u * 6)); b.x = mix(b.x, x, e); b.h = mix(b.h, Math.max(h, 0.6), REDUCED ? 1 : 1 - Math.exp(-dt * 22));
      d[shape !== 'wave' || (b.x - first) / (last - first) <= at + 0.001 ? 1 : 0] += `M${b.x.toFixed(1)} ${(mid - b.h).toFixed(1)}V${(mid + b.h).toFixed(1)}`;
    });
    rest.current.setAttribute('d', d[0] || 'M-9 -9'); done.current.setAttribute('d', d[1] || 'M-9 -9');
  });
  return <svg width={width} height={height} aria-hidden="true" className="pointer-events-none absolute left-0 top-0" fill="none" strokeWidth="2.6" strokeLinecap="round"><path ref={rest} stroke="color-mix(in srgb, var(--text) 45%, transparent)" /><path ref={done} stroke="var(--accent)" /></svg>;
}

/* The navbar's glass. A round button that swells open under the pointer and stretches into the equalizer when it plays. */
const TALL = 60, LONG = 268;
function GlassButton({ track }) {
  const { state, toggle, live } = track, on = state === 'on', words = useRef(null), [near, setNear] = useState(false), [wide, setWide] = useState(200), [room, setRoom] = useState(320), root = useRef(null);
  const brief = room < 236, long = Math.min(LONG, room);
  useLayoutEffect(() => { const fit = () => setRoom(root.current.closest('[data-leaves]').clientWidth); fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit); }, []);
  useLayoutEffect(() => { setWide(TALL + words.current.offsetWidth + 24); }, [state, brief]);
  const open = near || !FINE, wave = on && !(near && FINE), width = wave ? long : open ? wide : TALL;
  return (
    <motion.button ref={root} type="button" onClick={toggle} data-hug className="glass relative block max-w-full overflow-hidden rounded-full text-left" style={{ height: TALL }}
      initial={false} animate={{ width }} transition={wave ? SOFT : SPRING}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setNear(true); }} onPointerLeave={() => setNear(false)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setNear(true); }} onBlur={() => setNear(false)}>
      <Bars track={track} shape={wave ? 'wave' : on ? 'pause' : near ? 'awake' : 'play'} width={long} height={TALL} />
      <motion.span className="absolute top-0 flex h-full items-center" style={{ left: TALL - 4 }} initial={false} animate={{ opacity: open && !wave ? 1 : 0, x: open && !wave ? 0 : -10 }} transition={fades()}><span ref={words}><Words state={state} live={live} brief={brief} /></span></motion.span>
      <motion.span aria-hidden="true" className="absolute top-0 flex h-full items-center text-[15px]" style={{ left: long - 54 }} initial={false} animate={{ opacity: wave ? 1 : 0 }} transition={fades(0.25, wave ? 0.2 : 0)}><Left live={live} /></motion.span>
    </motion.button>
  );
}

/* And the name is an equalizer too. Its five letters stretch up from the line they stand on. */
function useName(live) {
  const high = useRef(new Float32Array(NAME.length)), was = useRef('');
  useSpectrum(live, ({ dt, loud }) => {
    const h = high.current, near = clamp(1 - scrollY / (innerHeight * 0.18)), feels = FINE && !REDUCED && world.seen && near > 0 && !intro.on ? document.querySelectorAll('[data-slot]') : null;
    for (let i = 0; i < h.length; i++) {
      const b = feels?.[i]?.getBoundingClientRect(), under = b ? Math.exp(-(((world.x - b.left - b.width / 2) / (b.height * 0.42)) ** 2)) * ease(world.y, b.top - b.height * 0.25, b.top + b.height * 0.1) * (1 - ease(world.y, b.bottom, b.bottom + b.height * 0.2)) * 0.2 : 0;      // the letters rise under the pointer, like a wave
      const want = Math.max(loud([0.02, 0.24, 0.44, 0.62, 0.78][i]), under) * near; h[i] = mix(h[i], want, 1 - Math.exp(-dt * (want > h[i] ? 20 : 8)));
    }
    const key = h.map((v) => Math.round(v * 500)).join();
    if (key === was.current) return;
    was.current = key; world.sing = 1 + h[h.length - 1] * 0.75;
    document.querySelectorAll('[data-sing]').forEach((l, i) => { l.style.transform = `scaleY(${(1 + h[i] * (i ? 0.75 : 0.42)).toFixed(4)})`; });
    document.querySelector('[data-ghost]').style.transform = `scaleY(${world.sing.toFixed(4)})`;
  });
}
function Sound() {
  const track = useTrack();
  useName(track.live);
  return <div data-guide={track.state === 'on' ? undefined : 'Sound on?'} className="w-fit max-w-full"><GlassButton track={track} /></div>;
}

/* ---------------------------------------------------------------------------
   Navbar: one floating piece of blurred glass, at the top with a mouse and
   near the thumb on phones. Tarun's name is the way home.
--------------------------------------------------------------------------- */
const NAV = [
  ['home', 'Home', <><circle cx="12" cy="6.5" r="3.2" /><path d="M5.5 20.5V18a6.5 6.5 0 0 1 13 0v2.5" /></>],
  ['now', 'Now', <><circle cx="12" cy="12" r="2.4" /><ellipse cx="12" cy="12" rx="10" ry="4.8" transform="rotate(-24 12 12)" /></>],
  ['energy', 'Hell yeah', <path d="M2 13c2.6-7 5-7 7.4-1s4.8 6 7.2 0c1.5-3.6 3.2-4 5.4-3" />],
  ['photos', 'Photos', <><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="m4 16.5 5-4.5 4 3.5 2.5-2 4.5 3.5" /></>],
  ['journey', 'Journey', <path d="M8.5 3.5 3 20.500M15.5 3.5 21 20.500M12 4v2.500M12 10.500v3M12 17.500v3" />],
  ['noida', 'Noida', <path d="M2.5 20.500V12H8M8 20.500v-17h7v17M15 9.500h6.500v11" />],
  ['principles', 'Principles', <path d="M3 4h18M3 20.500h18M6.5 4v16.500M12 4v16.500M17.5 4v16.5" />],
  ['next', 'Next', <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>],
  ['contact', 'Contact', <><circle cx="8.5" cy="12" r="6" /><circle cx="15.5" cy="12" r="6" /></>],
];
const Glyph = ({ i, className = 'size-[22px]' }) => <svg viewBox="0 0 24 24" aria-hidden="true" className={`glyph shrink-0 ${className}`}>{NAV[i][2]}</svg>;

/* The coloured drop under the current name. Its front edge moves faster than its back edge, so it stretches as it travels. */
function Drop({ list, index }) {
  const el = useRef(null), at = useRef(index);
  at.current = index;
  useEffect(() => {
    let l = null, r = 0;
    const move = (_, ms) => {
      const to = list.current?.querySelector(`[data-i="${at.current}"]`);
      if (!to || !el.current) return;
      const L = to.offsetLeft, R = L + to.offsetWidth, k = (v) => (l === null || REDUCED ? 1 : 1 - Math.exp(-ms / 1000 * v));
      const right = l !== null && L > l + 1; const a = k(right ? 11 : 22), b = k(right ? 22 : 11);
      if (l === null) { l = L; r = R; }
      l = mix(l, L, a); r = mix(r, R, b);
      gsap.set(el.current, { x: l, width: Math.max(0, r - l) });
    };
    gsap.ticker.add(move);
    return () => gsap.ticker.remove(move);
  }, [list]);
  return <span ref={el} aria-hidden="true" className="absolute left-0 top-0 h-full rounded-full bg-accent" />;
}

/* The theme switch is dust too: a handful of grains that are a sun by day and a moon by night, and go from one to the other
   the way the page does: they fly past, and come back from far away. */
const shapes = (n) => {                              // around 0, about 12 across from the middle
  const spin = (i, many, wide) => { const a = i * 2.399963, q = Math.sqrt((i + 0.5) / many) * wide; return [Math.cos(a) * q, Math.sin(a) * q]; }, core = Math.round(n * 0.66), rays = n - core, moon = [];
  const sun = Array.from({ length: n }, (_, i) => { if (i < core) return spin(i, core, 5.9); const a = ((i - core) % 8) / 8 * PI * 2, far = 9 + Math.floor((i - core) / 8) * 9 / Math.ceil(rays / 8) * 0.5; return [Math.cos(a) * far, Math.sin(a) * far]; });
  for (let i = 0, many = Math.round(n * 2.35); i < many && moon.length < n; i++) { const [x, y] = spin(i, many, 10.6); if (Math.hypot(x - 5.2, y + 4) > 8.6) moon.push([x, y]); } while (moon.length < n) moon.push(moon[moon.length % 7]);
  return { sun, moon };
};
function Specks({ dark, n, W, H, sun, moon, scale, r, className }) {      // sun, moon: where their middles are
  const first = useRef(dark), moved = useRef(false), form = useMemo(() => shapes(n), [n]); if (first.current !== dark) moved.current = true;      // nothing plays before the first press
  const at = ([x, y], [cx, cy]) => [cx + x * scale, cy + y * scale], play = !REDUCED && moved.current;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true" className={className} fill="currentColor">
      {form.sun.map((s, i) => {
        const day = at(s, sun), night = at(form.moon[i], moon), [a, b] = dark ? [day, night] : [night, day], way = chance(i, 1) * PI * 2, past = [W * (0.5 + 0.62 * Math.cos(way)), H * (0.5 + 0.75 * Math.sin(way))], far = [W / 2 + chance(i, 2) * 2.5 - 1.25, H / 2 + chance(i, 3) * 2.5 - 1.25];
        return <motion.circle key={i} r={r} initial={false} animate={play ? { cx: [a[0], past[0], far[0], b[0]], cy: [a[1], past[1], far[1], b[1]] } : { cx: b[0], cy: b[1] }} transition={play ? { duration: 1, times: [0, 0.36, 0.361, 1], ease: 'easeInOut', delay: 0.1 + chance(i, 6) * 0.12 } : { duration: 0 }} />;
      })}
    </svg>
  );
}
const ThemeIcon = ({ dark }) => <Specks dark={dark} n={34} W={24} H={24} sun={[12, 12]} moon={[12, 12]} scale={0.98} r={1.02} className="size-[24px] overflow-visible" />;
/* Touch screens: the same grains with room to travel, from the left of the button to the right. */
function Toggle({ dark }) {
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" className="relative h-11 w-[72px] shrink-0 rounded-full"
      onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); world.pour?.({ x: b.left + b.width / 2, y: b.top + b.height / 2 }); }}>
      <i className="absolute inset-x-0 inset-y-1 rounded-full bg-ink/10" /><i className={`absolute top-1/2 size-2 -translate-y-1/2 rounded-full bg-ink/25 transition-[left] duration-500 ${dark ? 'left-[14px]' : 'left-[50px]'}`} />
      <Specks dark={dark} n={74} W={72} H={36} sun={[18, 18]} moon={[54, 18]} scale={1.18} r={1.05} className="absolute inset-x-0 top-1 h-9 w-[72px] text-accent" />
    </button>
  );
}

/* Hover and keyboard focus behave the same; leaving waits a moment, so a slip off the edge does not close it. */
function useHover() {
  const [over, set] = useState(null), timer = useRef(0);
  const to = (v, wait = 160) => { clearTimeout(timer.current); if (v === null && wait) timer.current = setTimeout(() => set(null), wait); else set(v); };
  return [over, to, { onPointerEnter: () => clearTimeout(timer.current), onPointerLeave: () => to(null), onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) to(null); } }];
}
const go = (id) => (e) => { e.preventDefault(); world.go?.(id); };

/* What the glass shows of each section when it reaches down, and how wide it needs to be. */
const PEEK = { home: 330, now: 300, energy: 350, photos: 340, journey: 350, noida: 280, principles: 300, next: 330, contact: 330 }, DEEP = 116, THEME = NAV.length;
const PEEKED = ['Zoo gate', 'Flower temple', 'Butterfly backdrop'].map((name) => PHOTOS.find((p) => p.name === name));   // the photos the bar shows
function Glimpse({ i }) {
  const id = NAV[i][0], big = 'text-[30px] font-medium leading-none tracking-[-0.02em]', line = 'text-[17px] leading-snug text-balance';
  const says = {
    home: <p className={line}>Still learning, still building, and nowhere near finished.</p>,
    now: <p className={line}>Rebuilding, experimenting, becoming, exploring.</p>,
    energy: <p className={line}>I’m selective about where my time, attention, and energy go.</p>,
    noida: <p className={`${big} whitespace-nowrap`}><Clock /></p>,
    principles: <p className={line}>Build before certainty.</p>,
    next: <p className={line}>I’m not done becoming.</p>,
    contact: <p className={line}>Instagram, GitHub, Discord</p>,
  }[id];
  if (id === 'photos') return <div className="flex h-full gap-2.5 p-3 pt-2">{PEEKED.map((p) => <img key={p.name} src={p.small} alt="" className="h-full w-0 flex-1 rounded-[18px] object-cover" />)}</div>;
  if (id === 'journey') return (
    <ol className="relative mx-7 flex h-full items-center justify-between text-[17px] font-medium">
      <i className="glyph-line absolute inset-x-1 top-[37px] h-[2px] origin-left bg-accent" />
      {YEARS.map(([y], n) => <li key={y} className="relative pt-7"><i className={`absolute left-1/2 top-[2px] size-3 -translate-x-1/2 rounded-full ${n < YEARS.length - 1 ? 'bg-accent' : 'border-2 border-accent bg-bg'}`} />{y}</li>)}
    </ol>
  );
  return <div className="flex h-full items-center gap-5 px-6 pb-2"><Glyph i={i} className="glyph-draw size-[58px] text-accent" />{says}</div>;
}

/* One liquid piece of glass. The icon you point at swells open with its name, and the bar itself runs down
   under it to show a glimpse of that section, then flows along as you move. */
const liquid = (w, l, r, h, s, hang) => {             // s: how far the bottom swings behind the top; hang: the theme switch
  const B = 58, R = 29, f = Math.min(26, h / 2), q = Math.min(30, h / 2), a = B + f, b = B + h - q, m = (b - a) * 0.5;
  const drop = h < 1 ? '' : `H${r + f}Q${r} ${B} ${r} ${a}C${r} ${a + m} ${r + s} ${b - m} ${r + s} ${b}A${q} ${q} 0 0 1 ${r + s - q} ${B + h}H${l + s + q}A${q} ${q} 0 0 1 ${l + s} ${b}C${l + s} ${b - m} ${l} ${a + m} ${l} ${a}Q${l} ${B} ${l - f} ${B}`;
  return `M${R} 0H${w - R}A${R} ${R} 0 0 1 ${w - R} ${B}${hang}${drop}H${R}A${R} ${R} 0 0 1 ${R} 0Z`;
};
/* The theme switch lets a round window down from the bar, with grains coming towards us. Pull it: it opens wider, they come faster, and then we go through. */
const REST = 92, SNAP = 104;
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const thread = (p) => p.slice(1, -1).map((a, i) => `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${((a[0] + p[i + 2][0]) / 2).toFixed(1)} ${((a[1] + p[i + 2][1]) / 2).toFixed(1)}`).join('') + `L${p.at(-1)[0].toFixed(1)} ${p.at(-1)[1].toFixed(1)}`;
const porthole = (x, h, w, p) => {                   // the outline of the bar there, the middle and size of the window, and how much of the bar it needs
  const g = smooth(h / 66), c = Math.min(x, w - 81), D = Math.min(h, REST) + 14 * p, R = Math.max(0.1, (43 + 8 * p) * g), cy = 58 + D + 6 * g - R, n = (v) => v.toFixed(1);
  const side = Array.from({ length: 19 }, (_, i) => { const t = i / 18, y = mix(58, cy, t), up = cy - y; return [Math.max(up < R ? Math.sqrt(R * R - up * up) : 0, R * 0.5) + 20 * g * Math.exp((58 - y) / 6) * (1 - t) ** 1.5, y]; }), right = side.map(([half, y]) => [c + half, y]), left = side.map(([half, y]) => [c - half, y]).reverse();
  return { x: c, cy, R, left: c - 9 - R, d: `H${n(right[0][0])}${thread(right)}A${n(R)} ${n(R)} 0 0 1 ${n(left[0][0])} ${n(cy)}${thread(left)}` };
};
const STREAM = Array.from({ length: 250 }, (_, i) => ({ way: chance(i, 1) * PI * 2, at: chance(i, 2), k: chance(i, 3), side: chance(i, 4) - 0.5, size: 0.8 + 1.1 * chance(i, 5), hot: chance(i, 6) > 0.72 }));
function drawStream(canvas, { cy, R }, h, p, lean, time, dark) {      // p: how far it has been pulled; lean: to which side
  const g = canvas.getContext('2d'), k = Math.min(devicePixelRatio || 1, 2), S = 240, [hot, ink] = [ACCENT, TEXT].map((c) => css(c[dark ? 'dark' : 'light'])); if (canvas.width !== S * k) canvas.width = canvas.height = S * k;
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, S, S); g.translate(S / 2, S / 2);
  for (const b of STREAM) {
    const on = ease(h / REST, b.k * 0.45, b.k * 0.45 + 0.5), u = (b.at + time * 0.2 + p * 1.6) % 1, q = 3.1 / (1.075 - u) + 1, x = Math.cos(b.way) * q + lean * 0.16 * (1 - u), y = Math.sin(b.way) * q; if (on <= 0 || Math.hypot(x, y) > 40 + 8 * p) continue;      // out of the edge of the bar into the window, and from far to near
    g.globalAlpha = Math.min(1, on * 3) * Math.min(1, u * 3); g.fillStyle = b.hot ? hot : ink; g.beginPath(); g.arc(mix(b.side * 96, x * R / (43 + 8 * p), on), mix(58 - cy, y * R / (43 + 8 * p), on), b.size * (0.45 + 1.1 * u * u), 0, 7); g.fill();
  }
}

/* An icon that swells open with its name. */
const Swell = ({ on, name, children }) => (
  <>
    <motion.span className="flex" initial={false} animate={{ scale: on ? 1.08 : 1 }} transition={SPRING}>{children}</motion.span>
    <motion.span initial={false} animate={{ width: on ? 'auto' : 0, opacity: on ? 1 : 0 }} transition={SPRING} className="overflow-hidden whitespace-nowrap text-[16px] font-medium"><span className="pl-2 pr-1.5">{name}</span></motion.span>
  </>
);
/* The name has no icon to swell from, so its letters make room for each other instead. */
const Name = ({ on }) => <motion.span aria-hidden="true" className="-mr-[0.12em] whitespace-nowrap text-[16px] font-semibold" initial={false} animate={{ letterSpacing: on ? '0.2em' : '0.12em' }} transition={SPRING}>{[...'TARUN'].map((c) => <span key={c} data-berth>{c}</span>)}</motion.span>;

function NavLiquid({ active, theme }) {
  const [over, to, leave] = useHover(), list = useRef(null), nav = useRef(null), glass = useRef(null), edge = useRef(null), rim = useRef(null), well = useRef(null), want = useRef(null), last = useRef(active), bead = useRef(null), drop = useRef({ h: 0, v: 0, x: 0, vx: 0 });
  const link = typeof over === 'number', at = link ? over : active;
  if (link && over !== THEME) last.current = over;
  want.current = link && over !== THEME ? over : null;
  drop.current.out = over === THEME; drop.current.dark = theme === 'dark';

  useEffect(() => {
    let l = 0, r = 0, h = 0, v = 0, s = 0, sv = 0, was = '';
    const flow = (time, ms) => {
      if (!nav.current) return;
      const w = nav.current.offsetWidth, i = want.current, dt = Math.min(ms, 34) / 1000, mid0 = l + r;
      if (i !== null) {
        const it = list.current.querySelector(`[data-i="${i}"]`), mid = list.current.offsetLeft + it.offsetLeft + it.offsetWidth / 2, wide = Math.min(PEEK[NAV[i][0]], w - 112);
        const L = clamp(mid - wide / 2, 56, w - 56 - wide), R = L + wide;
        let fresh = false;
        if (h < 2) { l = clamp(mid - 50, 56, w - 156); r = l + 100; fresh = true; }
        const fast = REDUCED ? 1 : 1 - Math.exp(-dt * 20), slow = REDUCED ? 1 : 1 - Math.exp(-dt * 10), right = L + R > l + r;
        l = mix(l, L, right ? slow : fast); r = mix(r, R, right ? fast : slow);
        if (!REDUCED && !fresh) sv -= (l + r - mid0) * 2.2;
      } else if (h) { const e = 1 - Math.exp(-dt * 7), c = (l + r) / 2; l = mix(l, c - 50, e); r = mix(r, c + 50, e); }   // gathers itself as it goes back up
      r = Math.min(r, w - 56); l = Math.min(l, r - 90);
      const goal = i === null ? 0 : DEEP;
      if (REDUCED) h = goal; else for (let n = 0; n < 2; n++) { v += ((goal - h) * 230 - v * (goal ? 21 : 30)) * dt / 2; h += v * dt / 2; sv += (-s * 190 - sv * 15) * dt / 2; s = clamp(s + sv * dt / 2, -26, 26); }   // a soft spring: it lands with a small wobble
      if (h < 1 && !goal) { h = 0; v = 0; s = 0; sv = 0; }

      // the theme switch: a loose spring while it hangs, a tight one while it is held
      const t = drop.current;
      if (t.gone) { if (t.dark !== t.was) { t.was = t.dark; t.h = REST; } }          // all the way in one theme is the same as at rest in the other
      else {
        const hang = t.auto ? REST + SNAP * 1.5 : t.held ? REST + t.held.down : t.out && h < 30 ? REST : 0, [pulls, stops] = t.auto ? [170, 21] : t.held ? [900, 50] : hang ? [230, 13] : [330, 26];
        if (REDUCED) { t.h = hang; t.x = t.held?.side ?? 0; } else for (let n = 0; n < 2; n++) {
          t.v += ((hang - t.h) * pulls - t.v * stops) * dt / 2; t.h += t.v * dt / 2;
          t.vx += (((t.held?.side ?? 0) - t.x) * (t.held ? 700 : 190) - t.vx * (t.held ? 42 : 5)) * dt / 2; t.x += t.vx * dt / 2;
        }
        if (!hang && t.h < 1) { t.h = 0; t.v = 0; }
      }
      const icon = list.current.lastElementChild, at = list.current.offsetLeft + icon.offsetLeft + 22, p = clamp((t.h - REST) / SNAP); t.p = p > (t.p || 0) || REDUCED ? p : mix(t.p || 0, p, 1 - Math.exp(-dt * 5));      // it takes its time to settle
      const now = REDUCED ? 0 : time, hung = t.h > 0 ? porthole(at, t.h, w, t.p) : null;
      if (hung) {
        gsap.set(bead.current, { x: hung.x, y: hung.cy, autoAlpha: 1 });
        drawStream(bead.current.firstElementChild, hung, t.h, t.p, t.x, now, t.dark);
        if (h) r = Math.min(r, hung.left - 14);
        if (p > 0.96 && !t.gone) { t.held = null; t.auto = false; letGo(hung); }
      } else gsap.set(bead.current, { autoAlpha: 0 });

      const d = liquid(w, l, r, h, s * Math.min(1, h / DEEP), hung?.d || '');
      if (d === was) return;
      was = d;
      glass.current.style.clipPath = glass.current.style.webkitClipPath = `path('${d}')`;
      edge.current.setAttribute('d', d); rim.current.setAttribute('d', d);
      gsap.set(well.current, { x: l + s * 0.6, width: r - l, height: Math.max(0, h) });
    };
    const letGo = ({ x, cy }) => {
      const t = drop.current, b = nav.current.getBoundingClientRect();
      t.gone = true; t.was = t.dark; t.v = 0; t.vx = 0;
      world.pour({ x: b.left + x, y: b.top + cy }).then(() => { t.gone = false; });
    };
    gsap.ticker.add(flow);
    return () => gsap.ticker.remove(flow);
  }, []);

  // pull what hangs there, or press it or the icon and it goes by itself
  const press = () => { const t = drop.current, b = nav.current.getBoundingClientRect(); if (t.gone) return; if (REDUCED) world.pour({ x: b.right, y: b.top }); else t.auto = true; };
  const take = (e) => { const t = drop.current; if (e.button || t.gone) return; e.currentTarget.setPointerCapture?.(e.pointerId); t.held = { x: e.clientX, y: e.clientY, down: 0, side: 0 }; };
  const pull = (e) => {
    const g = drop.current.held; if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    g.down = dy > 0 ? dy : dy * 0.25; g.side = clamp(dx * 0.8, -90, 90); g.moved ||= Math.hypot(dx, dy) > 5;
  };
  const loose = (e) => { const g = drop.current.held; if (!g) return; drop.current.held = null; if (e.type === 'pointerup' && !g.moved) press(); };

  // after a click the bar changes width under a pointer that has not moved: that is not pointing at something else
  const parked = useRef(null), point = (i) => (e) => { const p = parked.current; if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 3) return; parked.current = null; to(i); };
  const click = (id) => (e) => { go(id)(e); parked.current = e.detail ? [e.clientX, e.clientY] : null; to(null, 0); };
  return (
    <nav ref={nav} aria-label="Sections" {...leave} onKeyDown={(e) => { if (e.key === 'Escape') to(null, 0); }} className="relative flex h-[58px] p-[7px]">
      <div ref={glass} onClick={over === THEME ? undefined : click(NAV[last.current][0])} className="glass liquid absolute left-0 top-0 w-full" style={{ height: 300 }} />
      <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-[300px] w-full overflow-visible"><defs><radialGradient data-lamp gradientUnits="userSpaceOnUse" id="lamp" cx="60" cy="0" r="260"><stop offset="0" stopColor="var(--accent)" /><stop offset="0.38" stopColor="var(--accent)" stopOpacity="0.34" /><stop offset="0.74" stopColor="var(--accent)" stopOpacity="0" /></radialGradient></defs><path ref={edge} fill="none" stroke="color-mix(in srgb, var(--text) 13%, transparent)" /><path ref={rim} fill="none" stroke="url(#lamp)" strokeWidth="1.5" /></svg>
      <ul ref={list} className="relative flex">
        <Drop list={list} index={at} />
        {NAV.map(([id, name], i) => (
          <li key={id} data-i={i} className="relative">
            <a href={`#${id}`} data-quiet onClick={click(id)} onPointerEnter={point(i)} onPointerMove={point(i)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) to(i); }} aria-label={i ? name : 'Tarun, home'} aria-current={i === active ? 'true' : undefined}
              className={`flex h-11 items-center rounded-full transition-colors duration-200 ${i ? 'px-[11px]' : 'px-4'} ${i === at ? 'text-bg' : 'text-ink'}`}>
              {i ? <Swell on={i === at} name={name}><Glyph i={i} /></Swell> : <span className="relative flex items-center"><Name on={i === at} /><span data-before className="absolute inset-0 grid place-items-center"><Glyph i={0} /></span></span>}
              {i === active && i !== at && <i aria-hidden="true" className="absolute bottom-[3px] left-1/2 size-1 -translate-x-1/2 rounded-full bg-accent" />}
            </a>
          </li>
        ))}
        <li data-i={THEME} className="relative">
          <button type="button" role="switch" aria-checked={theme === 'dark'} aria-label="Dark mode" data-quiet onClick={press} onPointerEnter={point(THEME)} onPointerMove={point(THEME)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) to(THEME); }}
            className={`flex h-11 items-center rounded-full px-[11px] transition-colors duration-200 ${at === THEME ? 'text-bg' : 'text-ink'}`}>
            <Swell on={at === THEME} name="Theme"><ThemeIcon dark={theme === 'dark'} /></Swell>
          </button>
        </li>
      </ul>
      <div ref={well} aria-hidden="true" className="pointer-events-none absolute left-0 top-[58px] h-0 overflow-hidden text-ink">
        <AnimatePresence initial={false}>
          <motion.div key={last.current} className="absolute left-1/2 top-0" style={{ width: PEEK[NAV[last.current][0]], height: DEEP, x: '-50%' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1, transition: fades(0.25, 0.06) }} exit={{ opacity: 0, transition: fades(0.1) }}><Glimpse i={last.current} /></motion.div>
        </AnimatePresence>
      </div>
      <div ref={bead} aria-hidden="true" data-cursor="Enter" onPointerDown={take} onPointerMove={pull} onPointerUp={loose} onPointerCancel={loose} className="invisible absolute -left-10 -top-10 size-20 touch-none select-none rounded-full"><canvas className="pointer-events-none absolute left-1/2 top-1/2 size-[240px] max-w-none -translate-x-1/2 -translate-y-1/2" /></div>
    </nav>
  );
}

/* Phones: the same glass near the thumb. It grows upwards into all nine sections. */
function NavTouch({ active, theme }) {
  const [open, setOpen] = useState(false), box = useRef(null), from = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const top = scrollY;
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') { setOpen(false); from.current?.focus(); } };
    const scroll = () => { if (Math.abs(scrollY - top) > 80) setOpen(false); };
    addEventListener('pointerdown', away); addEventListener('keydown', key); addEventListener('scroll', scroll, { passive: true });
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', key); removeEventListener('scroll', scroll); };
  }, [open]);
  return (
    <motion.nav ref={box} aria-label="Sections" className="glass max-w-[calc(100vw-28px)] overflow-hidden rounded-[28px] p-1.5" initial={false} animate={{ width: open ? 380 : 340 }} transition={SPRING}>
      <motion.div id="all-sections" initial={false} animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }} transition={SPRING} inert={!open} className="overflow-hidden">
        <ul className="grid grid-cols-3 gap-1 pb-1.5">
          {NAV.map(([id, name], i) => (
            <li key={id}><a href={`#${id}`} onClick={(e) => { setOpen(false); go(id)(e); }} aria-current={i === active ? 'true' : undefined}
              className={`flex h-[clamp(68px,11svh,88px)] flex-col items-center justify-center gap-2 rounded-[20px] text-[15px] font-medium ${i === active ? 'bg-accent text-bg' : 'text-ink'}`}><Glyph i={i} />{name}</a></li>
          ))}
        </ul>
      </motion.div>
      <div className="flex items-center">
        <a href="#home" onClick={(e) => { setOpen(false); go('home')(e); }} aria-label="Tarun, back to the start" data-opens className="flex h-11 items-center overflow-hidden rounded-full text-ink"><span className="flex h-full items-center pl-4 pr-3"><Name /></span><i aria-hidden="true" className="h-5 w-px shrink-0 bg-ink/20" /></a>
        <button type="button" ref={from} onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="all-sections" aria-label={`${NAV[active][1]}. ${open ? 'Close' : 'Open'} all sections`} className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full pl-3 pr-2 text-[17px] font-medium text-ink">
          <Glyph i={active} className="size-[22px] max-[349px]:hidden" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={active} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={SPRING} className="whitespace-nowrap">{NAV[active][1]}</motion.span>
          </AnimatePresence>
          <motion.svg viewBox="0 0 24 24" aria-hidden="true" className="ml-auto size-5 shrink-0 max-[349px]:hidden" initial={false} animate={{ rotate: open ? 180 : 0 }} transition={SPRING}><path d="m6 15 6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></motion.svg>
        </button>
        <Later hold={<span className="h-11 w-[72px] shrink-0" />}><Toggle dark={theme === 'dark'} /></Later>
      </div>
    </motion.nav>
  );
}

const WIDE = '(min-width: 1024px) and (hover: hover)', watchWide = (run) => { const m = media(WIDE); m.addEventListener('change', run); return () => m.removeEventListener('change', run); };
const useWide = () => useSyncExternalStore(watchWide, () => media(WIDE).matches, () => false);

/* The two bars of a pause sign, and they move with the music. Press it and they fold into a play sign. */
function Pause({ className }) {
  const state = useMusic(), on = state === 'on', bars = useRef(null), root = useRef(null), [away, setAway] = useState(false), [near, setNear] = useState(false);
  useEffect(() => {
    if (state === 'idle' || state === 'done') return undefined;
    const look = () => setAway(world.section > 0.9 || world.real < 0.75); setNear(true); gsap.ticker.add(look);                       // Home's own button has left
    const rest = on ? 0 : setInterval(() => { if (!root.current?.matches(':focus-visible')) setNear(false); }, 6000);                 // paused, it waits a moment in case that was not meant, and goes
    return () => { gsap.ticker.remove(look); clearInterval(rest); };
  }, [state, on]);
  useEffect(() => {
    if (!on || REDUCED) return undefined;
    const beat = () => { if (bars.current) gsap.set(bars.current.children, { scaleY: (n) => 0.72 + 0.5 * world.beat * (n ? 1 : 0.8) + 0.06 * Math.sin(world.count * Math.PI + n * 1.6), transformOrigin: '50% 50%' }); };
    gsap.ticker.add(beat); return () => gsap.ticker.remove(beat);
  }, [on]);
  return (
    <AnimatePresence>
      {away && (on || (near && state === 'paused')) && (
        <motion.button ref={root} type="button" data-hug onClick={() => music.toggle?.()} aria-label={on ? 'Pause soundtrack' : 'Keep playing soundtrack'} className={`glass pill absolute! grid place-items-center p-0! text-accent ${className}`}
          initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.4, transition: fades(0.18) }} transition={SPRING}>
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6" fill="currentColor">{on ? <g ref={bars}><rect x="7" y="4.5" width="3.4" height="15" rx="1.7" /><rect x="13.6" y="4.5" width="3.4" height="15" rx="1.7" /></g> : <path d="M8 5.2c0-.9 1-1.4 1.7-.9l9 6.8c.6.4.6 1.4 0 1.8l-9 6.8c-.7.5-1.7 0-1.7-.9Z" />}</svg>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

function Navbar(props) {
  const active = useActive(), wide = useWide();
  return wide
    ? <header className="pointer-events-none fixed inset-x-0 top-5 z-30 flex justify-center text-ink"><div className="arrive pointer-events-auto relative"><NavLiquid active={active} {...props} /><Pause className="left-full top-0 ml-3 size-[58px]" /></div></header>
    : <header className="pointer-events-none fixed inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-30 flex justify-center text-ink"><div className="near-thumb pointer-events-auto relative"><NavTouch active={active} {...props} /><Pause className="bottom-full right-0 mb-3 size-12" /></div></header>;
}

/* ---------------------------------------------------------------------------
   Home. The name is not finished: its last letter is dust that the figure keeps
   giving, and Tarun stands beside it at the same height. As you scroll, the
   letter sets, and the name leaves letter by letter for the navbar.
--------------------------------------------------------------------------- */
/* Letter heights in the heading typeface, in em, and how far the "a" tucks under the "T". */
const FACE = { x: 0.563, cap: 0.781, kern: -0.1 };
const ROLE = 'Developer & designer, Noida';
const NAME = [...'Tarun'], LINES = ['Still learning,', 'still building,', 'and nowhere', 'near finished.'];

/* The profile photo in its own round frame. The background's canvas draws it, so it is made of the same dust and light as the page;
   this holds its place, notices what touches the glass, and stands in with a plain picture where there is no 3D. */
function Portrait() {
  const root = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const el = root.current, m = world.mirror = { el, wet: [] };
    const touch = (x, y, power) => { m.wet.unshift({ x, y, power, t: performance.now() / 1000 }); m.wet.length = Math.min(m.wet.length, 5); };
    m.touch = touch;
    const at = (e) => { const b = el.getBoundingClientRect(), r = b.width / 2; return [(e.clientX - b.left - r) / r, (b.top + r - e.clientY) / r]; };
    let was = null, beat = 0, next = 0;
    const move = (e) => { const [x, y] = at(e); if (Math.hypot(x, y) > 1) { was = null; return; } const d = was ? Math.hypot(x - was[0], y - was[1]) : 1; if (d > 0.22) { was = [x, y]; touch(x, y, clamp(d * 0.9, 0.3, 0.8)); } };
    const press = (e) => { const [x, y] = at(e); if (Math.hypot(x, y) < 1) touch(x, y, 1.5); };
    const tick = (time) => {
      if (world.plain) { setPlain(true); gsap.ticker.remove(tick); return; }
      if (world.section > 0.3) return;
      const n = Math.floor(world.count);
      if (world.playing && n !== beat) { beat = n; touch(0, 0, 0.35 + world.beat * 0.5); }                                  // the soundtrack taps it on every beat
      if (time > next) { if (next && !world.playing) { const a = Math.random() * 6.28, r = Math.random() * 0.6; touch(Math.cos(a) * r, Math.sin(a) * r, 0.55); } next = time + 4 + Math.random() * 4; }   // and now and then a drop falls on it
    };
    el.addEventListener('pointermove', move, { passive: true }); el.addEventListener('pointerdown', press, { passive: true }); gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', press); if (world.mirror === m) world.mirror = null; };
  }, []);
  const alt = 'My profile photo: a blurred mirror picture, with my phone held up in front of my face';
  return <div ref={root} {...(plain ? {} : { role: 'img', 'aria-label': alt })} className="aspect-square overflow-hidden rounded-full">{plain && <img src={circleUrl} alt={alt} className="enter h-full w-full scale-[1.27] object-cover" style={{ '--at': '0.5s' }} />}</div>;
}

/* Evenly spread spots inside a letter, in em from its left end on the baseline. Any first part of the list covers the whole letter. */
async function spotsIn(ch, count = 1400) {
  const size = 260, face = `${size}px "Faculty Glyphic"`;
  await document.fonts.load(face, ch);
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); x.font = face;
  const wide = x.measureText(ch).width, w = c.width = Math.max(size, Math.ceil(wide)), h = c.height = size, base = size * 0.8;
  x.font = face; x.fillText(ch, 0, base);
  const d = x.getImageData(0, 0, w, h).data, ink = (a, b) => d[((b | 0) * w + (a | 0)) * 4 + 3] > 127, edge = [], out = [];
  for (let b = 1; b < h - 1; b++) for (let a = 1; a < w - 1; a++) if (ink(a, b) && !(ink(a - 1, b) && ink(a + 1, b) && ink(a, b - 1) && ink(a, b + 1))) edge.push([a, b]);
  if (!edge.length) return null;
  for (let n = 1; out.length < count && n < 60000; n++) {
    const at = out.length % 3 ? [(n * 0.7548777 % 1) * w, (n * 0.5698403 % 1) * h] : edge[Math.floor((out.length * 0.6180340 % 1) * edge.length)];
    if (ink(...at)) out.push([at[0] / size, (base - at[1]) / size]);
  }
  return Object.assign(out, { wide: wide / size });
}

function Hero() {
  const root = useRef(null), wide = useWide();

  useEffect(() => {
    const el = root.current.querySelector('[data-origin]');
    let gone = false;
    world.word = { el, em: 0, top: 0, spots: null, solid: 0, letters: null, slots: [...root.current.querySelectorAll('[data-slot]')].slice(0, 4) };
    spotsIn('n').then(async (s) => {
      const letters = intro.on ? await Promise.all([...'Taru'].map((l) => spotsIn(l))) : null;
      if (!gone && world.word) { world.word.spots = s; world.word.letters = letters?.every(Boolean) ? letters : null; }
    }).catch(() => {}).finally(() => loaded('name'));
    return () => { gone = true; world.word = null; };
  }, []);

  // The flight. A GSAP timeline tied to the scroll sets how far each letter is; place() finds where that is.
  useLayoutEffect(() => {
    const all = (q, from = document) => [...from.querySelectorAll(q)], el = root.current;
    const slots = all('[data-slot]', el), letters = all('[data-letter]', el), ghost = el.querySelector('[data-ghost]'), foot = el.querySelector('[data-n]');
    const at = NAME.map(() => ({ t: 0 })), last = NAME.length - 1, dust = { solid: 0, open: 0 };
    const across = gsap.parseEase('power2.inOut'), up = gsap.parseEase('power1.inOut'), away = gsap.parseEase('power1.in'), late = (v) => clamp((v - 0.84) / 0.16);
    let key = '', berth = null;
    const place = () => {
      const em = parseFloat(getComputedStyle(slots[0]).fontSize), solid = world.plain ? 1 : dust.solid, gone = REDUCED && scrollY > innerHeight * 0.5, berths = all('[data-berth]');
      if (world.plain && !REDUCED) gsap.set(el.querySelector('[data-glass]'), { opacity: world.glass * (1 - 0.66 * world.veil) });      // without the canvas the mirror is a plain picture
      if (world.word) Object.assign(world.word, { em, solid, top: slots[0].getBoundingClientRect().top });
      const now = `${at.map((a) => a.t.toFixed(4))} ${solid.toFixed(3)} ${dust.open.toFixed(3)} ${gone} ${innerWidth} ${innerHeight} ${intro.set.map((v) => v.toFixed(2))} ${intro.last.toFixed(2)}`;
      if (now === key && berths[0] === berth) return;
      key = now; berth = berths[0];
      const seat = (i) => (REDUCED ? +gone : late(at[i].t)), left = REDUCED ? +gone : clamp(at[0].t * 2.2 - 0.8), door = document.querySelector('[data-opens]'), open = REDUCED ? +gone : dust.open;
      gsap.set(ghost, { opacity: 0.16 * (1 - solid) * mix(0.75, 1, intro.last ** 4) });
      const before = document.querySelector('[data-before]'); if (before) gsap.set(before, { opacity: 1 - left, scale: 1 - 0.4 * left });      // Home's icon waits in the navbar until the name arrives; on touch there is none
      if (door) gsap.set(door, { width: (door.firstChild.offsetWidth + 1) * open, autoAlpha: open });
      const base = foot.getBoundingClientRect().bottom;
      el.style.setProperty('--floor', `${(base - slots[0].getBoundingClientRect().top).toFixed(1)}px`);
      letters.forEach((l, i) => {
        const t = at[i].t, opacity = (i === last ? solid * intro.last : mix(0.12, 1, intro.set[i])) * (1 - late(t));      // the name is there from the first moment, faintly, and the dust fills it in
        gsap.set(berths[i], { opacity: seat(i) });
        if (!t) { gsap.set(l, { x: 0, y: 0, scale: 1, opacity }); return; }
        const a = slots[i].getBoundingClientRect(), b = berths[i].getBoundingClientRect(), tall = em * (i ? FACE.x : FACE.cap), x = a.left + a.width / 2, y = base - tall / 2;
        gsap.set(l, { transformOrigin: `${a.width / 2}px ${y - a.top}px`, x: (b.left + b.width / 2 - x) * across(t), y: (b.top + b.height / 2 - y) * up(t), scale: Math.pow(11.4 / tall, away(t)), opacity });
      });
    };
    let line;
    if (!REDUCED) {
      /* One take, in screens of scrolling: the name leaves for the navbar, the mirror opens until you are inside it, the small lines travel in and
         are read one by one, and then the picture falls apart into the dust that becomes the orbits of Now. */
      const below = !wide, glass = el.querySelector('[data-glass]'), stage = glass.closest('[data-stage]'), holder = glass.parentElement;
      const small = all('[data-small]', el), big = all('[data-big-line]', el), words = big.map((n) => all('[data-w]', n)), far = 3.45;
      const box = (i) => big[i].getBoundingClientRect(), spot = () => {                             // where the open mirror stands, and how large it must be to reach every corner
        const W = stage.offsetWidth, H = stage.offsetHeight, tall = W / H < 0.9, cx = W * (tall ? 0.5 : 0.64), cy = H * 0.48;
        return { x: cx - holder.offsetLeft - holder.offsetWidth / 2, y: cy - holder.offsetTop - holder.offsetHeight / 2, scale: Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) * 2.36 / holder.offsetWidth };
      };
      const from = (i) => {                            // each big line starts exactly on its small one
        const a = small[i].getBoundingClientRect(), b = big[i].parentElement.getBoundingClientRect();
        return { x: a.left - b.left, y: a.top - b.top, scale: parseFloat(getComputedStyle(small[i]).fontSize) / parseFloat(getComputedStyle(big[i]).fontSize) };
      };
      line = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: () => `+=${el.offsetHeight - stage.offsetHeight - innerHeight * 0.15}`, scrub: FINE ? true : 0.25, invalidateOnRefresh: true } });
      line.to(dust, { solid: 1, duration: 0.22 }, 0.04).to(dust, { open: 1, duration: 0.2 }, below ? 0.42 : 0.2);
      at.forEach((a, i) => line.to(a, { t: 1, duration: 0.56 }, (below ? 0.2 : 0.04) + i * 0.07));
      line.to(world, { real: 0, duration: 0.7 }, 0.05).to(all('[data-leaves]', el), { '--leave': 0, y: below ? -16 : -30, duration: 0.22 }, 0.06).set(all('.sound', el), { pointerEvents: 'none' }, 0.28);
      line.fromTo(glass, { x: 0, y: 0, scale: 1 }, { x: () => spot().x, y: () => spot().y, scale: () => spot().scale, duration: 1.05, ease: 'power2.inOut' }, 0.3);
      line.to(world, { open: 1, duration: 0.8, ease: 'power1.inOut' }, 0.5).to(world, { veil: 1, duration: 0.6 }, 0.8);
      big.forEach((n, i) => line.fromTo(n, { x: () => from(i).x, y: () => from(i).y, scale: () => from(i).scale }, { x: 0, y: 0, scale: 1, duration: 0.8, ease: 'power2.inOut' }, 0.42 + i * 0.06));
      if (below) line.fromTo(big, { opacity: 1 }, { opacity: 0, duration: 0.14 }, 0.03).to(big, { opacity: 1, duration: 0.3 }, 0.85);      // on a phone the letters of the name fall through here, so the lines let them pass
      words.flat().forEach((n) => line.to(n, { '--fill': 0, duration: 0.3 }, 0.75));
      words.forEach((set, i) => {                      // the light runs through a line as you scroll; the very last word never fills
        const start = 1.38 + i * 0.27, total = set.reduce((sum, n) => sum + n.textContent.length, 0); let done = 0;
        set.forEach((n) => { const share = n.textContent.length / total; line.to(n, { '--fill': n.dataset.w === 'last' ? 0.58 : 1, duration: 0.25 * share }, start + 0.25 * done); done += share; });
        if (i) line.to(world, { read: i, duration: 0.09 }, start - 0.07);
        line.call(() => { const m = world.mirror, a = box(i), b = glass.getBoundingClientRect(), r = b.width / 2; if (m && world.open > 0.9) m.touch?.((a.left + a.width / 2 - b.left - r) / r, (b.top + r - a.bottom) / r, 0.5); }, null, start);
      });
      line.to(glass, { scale: () => spot().scale * 1.12, duration: 1.7 }, 1.35);                       // it never stands quite still
      line.to(world, { glass: 0, duration: 0.72 }, 2.5).to(world, { veil: 0, duration: 0.5 }, 2.55);
      big.forEach((n, i) => line.to(n, { yPercent: -130, duration: 0.26, ease: 'power2.in' }, 2.48 + i * 0.05));
      line.set(big.map((n) => n.parentElement), { overflow: 'clip', overflowClipMargin: '0px' }, 2.46);
      line.set({}, {}, far);
      document.fonts.ready.then(() => ScrollTrigger.refresh()).catch(() => {});
    }
    gsap.ticker.add(place); place(); document.documentElement.dataset.live = '';      // from here on the page is in the hands of the scroll
    return () => { gsap.ticker.remove(place); line?.scrollTrigger.kill(); line?.kill(); gsap.set(all('[data-leaves]', el), { clearProps: 'all' }); Object.assign(world, { real: 1, glass: 1, open: 0, veil: 0, read: 0 }); };
  }, [wide]);

  // Depth: the mirror and the lines sit at different distances, so they move by different amounts when the pointer does.
  useEffect(() => {
    if (!FINE || REDUCED) return undefined;
    const near = [['[data-near="mirror"]', 16], ['[data-near="lines"]', -9]].map(([q, by]) => { const n = root.current.querySelector(q); return [gsap.quickTo(n, 'x', { duration: 1.1, ease: 'power3' }), gsap.quickTo(n, 'y', { duration: 1.1, ease: 'power3' }), by]; });
    const move = (e) => { if (world.section < 1) near.forEach(([x, y, by]) => { x((e.clientX / innerWidth - 0.5) * by); y((e.clientY / innerHeight - 0.5) * by); }); };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, []);

  return (
    <section ref={root} id="home" data-section tabIndex={-1} className={`relative outline-none ${REDUCED ? 'min-h-[190svh]' : 'min-h-[460svh]'}`}
      onFocus={(e) => { if (e.target !== root.current && e.target.matches(':focus-visible') && scrollY > innerHeight * 0.2) world.go('home', true); /* the keyboard came back to something that has faded out */ }}>
      <div data-stage className="sticky top-0 flex h-[100svh] flex-col justify-end gap-6 short:gap-4 overflow-clip px-[clamp(18px,5vw,84px)] pb-[max(12svh,104px)] wide:flex-row wide:items-end wide:justify-between wide:gap-0 wide:pb-[max(8svh,92px)] lg:pb-[9svh]">
        <p className="sr-only">A photo of me in a mirror, holding a phone and blurred by movement. From the waist down I turn into dust.</p>
        <div className="relative shrink-0">
          <h1 aria-label="Tarun Kumar" className="display name relative shrink-0 whitespace-nowrap leading-[0.8]">
            {NAME.map((c, i) => (
              <span key={c} data-slot aria-hidden="true" data-cursor={i === NAME.length - 1 ? 'Still building' : undefined} className="relative inline-block" style={i === 1 ? { marginLeft: `${FACE.kern}em` } : undefined}>
                {i === NAME.length - 1 && <><span data-origin className="inline-block h-[1ex] w-0 align-baseline" /><span data-ghost={c} className="absolute left-0 top-0" /></>}
                <span data-letter className="inline-block will-change-transform"><span data-sing className="inline-block">{c}</span></span>
              </span>
            ))}
            <N of="home" />{' '}
            <span data-leaves aria-hidden="true" className="kumar clear absolute">Kumar</span>
          </h1>
          <p data-leaves className="role clear m-0 mt-4 short:mt-3 whitespace-nowrap text-[clamp(16px,1.2vw,20px)] leading-none text-soft wide:absolute wide:left-[0.2em] wide:top-full wide:mt-5 low:top-auto low:bottom-full low:mt-0 low:mb-4 wide:max-[820px]:top-auto wide:max-[820px]:bottom-full wide:max-[820px]:mt-0 wide:max-[820px]:mb-4">{ROLE}</p>
        </div>
        <div className="relative wide:w-[clamp(200px,20vw,330px)]">
          <p className="display text-[clamp(1.3rem,1.95vw,2.1rem)] leading-[1.22]">
            {LINES.map((l) => <span key={l} data-small aria-hidden={REDUCED ? undefined : true} className={`mr-[0.05em] inline-block whitespace-nowrap wide:mr-0 wide:block wide:w-fit ${REDUCED ? '' : 'invisible'}`}>{l}{REDUCED ? ' ' : ''}</span>)}
          </p>
          <div data-leaves className="sound mt-5 short:mt-3 h-[60px] wide:mt-7"><Later><Sound /></Later></div>
        </div>
        <div className="portrait absolute" data-near="mirror"><div data-glass className="rounded-full"><Portrait /></div></div>
        {!REDUCED && <p data-near="lines" className="display inside pointer-events-none absolute m-0">
          {LINES.map((l, i) => (
            <span key={l} className="-mb-[0.2em] block w-fit whitespace-nowrap pb-[0.2em]">
              <span data-big-line className="block origin-top-left"><span className="inline-block">{l.split(' ').map((w, n, all) => <span key={w} data-w={i === LINES.length - 1 && n === all.length - 1 ? 'last' : ''} className="fill">{w}{n < all.length - 1 ? ' ' : ''}</span>)} <N of={`line${i}`} /></span></span>
            </span>
          ))}
        </p>}
      </div>
    </section>
  );
}

/* Writing a name in dust. Widths are in em, from the page's own typeface. */
let pen = null;
const inked = (text) => { pen ??= document.createElement('canvas').getContext('2d'); pen.font = '200px "Faculty Glyphic", Georgia, serif'; return pen.measureText(text); };
const widthOf = (text) => inked(text).width / 200;
const sits = () => { const m = inked('Tn'), a = m.fontBoundingBoxAscent / 200, d = m.fontBoundingBoxDescent / 200; return (1 - a - d) / 2 + a; };   // from the top of a line of text to the line its letters stand on
const glyphs = new Map(), glyph = (ch) => { if (!glyphs.has(ch)) glyphs.set(ch, spotsIn(ch, 1100).catch(() => null)); return glyphs.get(ch); };
/* Which grain stands where. When a letter is added, every other letter and the line give some of theirs to it, and the rest stay where they are.
   One grain in six always belongs to the "n" of his own name. */
function scribe(total) {
  const at = new Int16Array(total * 4), letter = new Int16Array(total).fill(-1), spot = new Uint16Array(total), any = (n) => { const v = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); }; let was = null, turn = 0;
  return {
    at, dirty: false, since: -9,
    async write(text, now) {
      const mine = ++turn, chars = window.Intl?.Segmenter ? [...new Intl.Segmenter().segment(text)].map((v) => v.segment) : [...text], sets = await Promise.all(chars.map((ch) => (ch.trim() ? glyph(ch) : null))); if (mine !== turn) return;
      const left = chars.map((ch, n) => widthOf(chars.slice(0, n + 1).join('')) - widthOf(ch)), share = chars.map((ch, n) => (sets[n] ? 0.12 + widthOf(ch) : 0)), all = share.reduce((a, b) => a + b, 0), LINE = chars.length, rest = all ? 0.12 : 1;
      let same = 0; while (was && same < was.length && was[same] === chars[same]) same++;
      const slot = (id) => (letter[id] === -2 ? LINE : letter[id] < same ? letter[id] : -1), want = [...share.map((v) => (all ? v / all * (1 - rest) : 0)), rest], have = want.map(() => 0); let count = 0; for (let id = 0; id < total; id++) if (id % 6) { count++; if (slot(id) >= 0) have[slot(id)]++; }
      const keep = have.map((v, n) => (v ? Math.min(1, want[n] * count / v) : 0)), short = want.map((v, n) => Math.max(0, v * count - have[n] * keep[n])), gap = short.reduce((a, b) => a + b, 0) || 1, k = clamp((now - this.since) / 0.65), m = k * k * (3 - 2 * k);
      for (let id = 0; id < total; id++) {
        const q = id * 4;
        if (id % 6 === 0) continue;                  // these draw the stars and the lines
        if (at[q + 1] < -32000 || at[q + 3] < -32000) { if (m > 0.5) { at[q] = at[q + 2]; at[q + 1] = at[q + 3]; } } else { at[q] = mix(at[q], at[q + 2], m); at[q + 1] = mix(at[q + 1], at[q + 3], m); }       // it starts from where it is now, also halfway
        const l = slot(id); if (l < 0 || any(id + turn * 0.37) >= keep[l]) { let v = any(id * 1.7 + turn) * gap, n = 0; while (n < LINE && (v -= short[n]) > 0) n++; letter[id] = n === LINE ? -2 : n; spot[id] = any(id * 2.3 + turn) * 65535; }
        const n = letter[id], s = sets[n]; if (n < 0 || !s) { at[q + 2] = spot[id] - 32767; at[q + 3] = -32767; } else { const v = s[spot[id] % s.length]; at[q + 2] = (left[n] + v[0]) / EM * 32767; at[q + 3] = v[1] / EM * 32767; }
        if (!was) { at[q] = at[q + 2]; at[q + 1] = at[q + 3]; }
      }
      was = chars; this.since = now; this.dirty = true;
    },
  };
}

/* An empty mark, one x-height tall, after a word: this is where the guide stands. */
const N = ({ of }) => <span data-n={of} aria-hidden="true" className="ml-[0.06em] inline-block h-[1ex] w-0 align-baseline" />;

/* A section with data-lead already waits, pinned and empty, behind the end of the one before it. The change between them then happens on one still screen,
   and nothing has to scroll in from below. */
const LEAD = REDUCED ? {} : { 'data-lead': '' }, early = (tall) => ({ minHeight: `${tall + (REDUCED ? 0 : 100)}svh`, marginTop: REDUCED ? undefined : '-200svh' });

/* Now: the dust of the picture closes into one ring around the word. The ring tilts away and is the first orbit; the word goes to its place and gets its first verb.
   Then one sentence whose verb changes as each orbit forms, on a pane of glass that takes the shape of every verb. At the end the orbits unroll into the line of Hell yeah.
   RING: how many screens of scrolling the ring takes, CHANGE: how much of a verb's time goes to changing.
   Where the orbits stand still or cannot be drawn, their words are written out too. */
const RING = 1.15, EACH = 0.8, CHANGE = 0.23;
function Now() {
  const root = useRef(null), stage = useRef(null), [written, setWritten] = useState(REDUCED);
  useLayoutEffect(() => {
    const all = (q) => [...root.current.querySelectorAll(q)], lines = all('[data-line]'), title = all('[data-now]'), word = root.current.querySelector('[data-title]'), sheet = root.current.querySelector('[data-sheet]'), items = all('[data-verb]').map((n, k) => ({ el: n, letters: [...n.children], line: lines[k] })), spin = stage.current.querySelector('[data-spin]');
    const text = root.current.querySelector('[data-text]'), top = (n, up = text) => { let y = 0; for (let e = n; e && e !== up; e = e.offsetParent) y += e.offsetTop; return y; }, left = (n, up = text) => { let x = 0; for (let e = n; e && e !== up; e = e.offsetParent) x += e.offsetLeft; return x; };
    const size = (k) => { const n = items[k], style = getComputedStyle(sheet), pad = [parseFloat(style.paddingLeft), parseFloat(style.paddingTop)], wide = Math.max(left(word) + word.offsetWidth, left(n.el) + n.el.offsetWidth, left(n.line) + n.line.offsetWidth); return { x: -pad[0], y: -pad[1], width: wide + pad[0] * 2, height: top(n.line) + n.line.offsetHeight + pad[1] * 2.1 }; };
    const middle = () => {                             // the word starts in the middle of the ring, about half as wide as the ring
      const W = innerWidth, H = innerHeight, A = W / H, ring = world.now, was = ring.g, un = ring.un; ring.g = ring.un = 0; const [cx, cy, r] = standing(SECTIONS[1], A); ring.g = was; ring.un = un;
      const scale = r * H * 0.56 / word.offsetWidth, x0 = left(text, stage.current) + left(word), y0 = top(text, stage.current) + top(word);
      return { x: (cx / A + 1) / 2 * W - word.offsetWidth * scale / 2 - x0, y: (1 - cy) / 2 * H - word.offsetHeight * 0.53 * scale - y0, scale };
    };
    let line, tick;
    if (REDUCED) {
      let at = -1; gsap.set([lines, all('[data-verb]')], { autoAlpha: 0 });
      tick = () => { const n = Math.round(world.step); if (n === at) return; at = n; items.forEach((it, k) => gsap.set([it.el, it.line], { autoAlpha: +(k === n) })); gsap.set(sheet, { ...size(n), autoAlpha: 1 }); };
    } else {
      // one timeline, played by the scroll: 0 to 1 the word arrives, 1 to 2 the ring tilts, then one unit for each verb, and the last unit clears the page
      line = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      const say = (n, at, by) => { line.fromTo(n.letters, { yPercent: 125 }, { yPercent: 0, duration: by * 0.62, stagger: { amount: by * 0.38 }, ease: 'power3.out' }, at).fromTo(n.line, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: by * 0.8, ease: 'power2.out' }, at + by * 0.2); };
      line.fromTo(title, { yPercent: 125 }, { yPercent: 0, duration: 0.6, stagger: 0.14, ease: 'power3.out' }, 0.1);
      line.fromTo(word, { x: () => middle().x, y: () => middle().y, scale: () => middle().scale }, { x: 0, y: 0, scale: 1, duration: 0.86, ease: 'power2.inOut' }, 1.02);
      line.fromTo(sheet, { autoAlpha: 0, x: () => size(0).x, y: () => size(0).y, width: () => size(0).width * 0.6, height: () => size(0).height }, { autoAlpha: 1, width: () => size(0).width, duration: 0.42, ease: 'power2.out' }, 1.56);
      items.forEach((n, k) => {
        if (!k) { say(n, 1.6, 0.4); return; }
        const was = items[k - 1], at = 2 + k;
        line.to(was.letters, { yPercent: -125, duration: CHANGE * 0.7, stagger: { amount: CHANGE * 0.3 }, ease: 'power2.in' }, at - CHANGE).to(was.line, { opacity: 0, y: -14, duration: CHANGE * 0.7 }, at - CHANGE);
        line.to(sheet, { width: () => size(k).width, height: () => size(k).height, duration: CHANGE * 1.5, ease: 'power2.inOut' }, at - CHANGE * 0.75);
        say(n, at - CHANGE * 0.1, CHANGE * 1.1);
      });
      const last = items.at(-1), bye = 2 + NOW.length;
      line.to([title, last.letters].flat(), { yPercent: -125, duration: 0.6, stagger: { amount: 0.25 }, ease: 'power2.in' }, bye).to(last.line, { opacity: 0, y: -14, duration: 0.5 }, bye).to(sheet, { autoAlpha: 0, duration: 0.5 }, bye + 0.35);
      line.set({}, {}, bye + 1).time(0.001).time(0);
      let key = '', grip = '', told = false;
      tick = () => {
        if (world.plain) setWritten(true);
        const fit = `${innerWidth} ${innerHeight} ${text.offsetWidth} ${text.offsetHeight}`; if (fit !== key) { key = fit; const at = line.time(); line.time(0).invalidate().time(at); }
        if (world.section > 0.5 && world.section < 2.2 || line.time() > 0 && line.time() < bye + 1) line.time(world.section < 0.5 ? 0 : world.now.line);
        // where the orbits are, a hand can spin them
        const open = world.section > 0.9 && world.now.g > 0.9 && world.now.un < 0.1, W = innerWidth, H = innerHeight, r = open ? standing(SECTIONS[1], W / H)[2] * H / 2 : 0, c = open ? onScreen(1, 0, 0, 0, W, H) : null, next = open ? `${c.x} ${c.foot} ${r}` : '';
        if (open && !FINE && !told && world.now.x < 0.5 && Math.abs(world.wind) < 0.4) { told = true; world.say?.('Swipe to spin'); }
        if (next !== grip) { grip = next; gsap.set(spin, open ? { display: 'block', x: c.x - r * 1.05, y: c.foot - r * 0.55, width: r * 2.1, height: r * 1.35 } : { display: 'none' }); }
      };
    }
    // the hand: the front of the orbits follows it, and keeps turning when it lets go
    const hand = world.now; let from = 0, when = 0;
    const take = (e) => { if (e.button) return; hand.held = true; hand.v = 0; from = e.clientX; when = performance.now(); spin.setPointerCapture?.(e.pointerId); };
    const pull = (e) => { if (!hand.held) return; const now = performance.now(), by = (e.clientX - from) / (spin.offsetWidth / 2.1) / 1.4; hand.dx += by; hand.v = mix(hand.v, clamp(by / Math.max(0.008, (now - when) / 1000), -7, 7), 0.4); from = e.clientX; when = now; if (Math.abs(by) > 0.004 && spin.dataset.cursor) delete spin.dataset.cursor; };
    const loose = () => { if (!hand.held) return; hand.held = false; if (performance.now() - when > 90) hand.v = 0; };
    const hears = [['pointerdown', take], ['pointermove', pull], ['pointerup', loose], ['pointercancel', loose]]; hears.forEach(([n, f]) => spin.addEventListener(n, f));
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); line?.kill(); hears.forEach(([n, f]) => spin.removeEventListener(n, f)); hand.held = false; gsap.set([title, word, sheet, lines, ...items.flatMap((n) => [n.el, n.letters])].flat(), { clearProps: 'all' }); };
  }, []);
  const big = 'display text-[min(2.9rem,9.7vw)] wide:text-[clamp(2.9rem,6.1vw,6.2rem)] leading-[1.02] tracking-[-0.02em]', tall = REDUCED ? 80 + NOW.length * 70 : Math.round((RING + 0.3 + NOW.length * EACH + 1.8) * 100);
  return (
    <section id="now" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early(tall)}>
      <div ref={stage} className="sticky top-0 flex h-[100svh] flex-col justify-end overflow-clip px-[clamp(18px,5vw,84px)] pb-[max(11svh,104px)] lg:justify-center lg:pb-0">
        <div data-spin aria-hidden="true" data-cursor="Drag to spin" className="pointer-events-auto absolute left-0 top-0 hidden touch-pan-y select-none" />
        <div ref={root} className="relative w-fit">
          <div data-sheet aria-hidden="true" className="glass pane invisible absolute! left-0 top-0 m-0!" />
          <div data-text className="relative">
            <div className={`${big} flex gap-x-[0.24em] wide:block`}>
              <h2 data-title aria-label="Now" className="-mb-[0.24em] w-fit origin-top-left overflow-clip pb-[0.24em]">{[...'Now'].map((l, i) => <span key={i} aria-hidden="true" data-now className="inline-block">{l}</span>)}</h2>
              <div aria-hidden="true" className="-mb-[0.24em] grid justify-items-start overflow-clip pb-[0.24em]">{NOW.map((n) => <p key={n.doing} data-verb className="col-start-1 row-start-1 whitespace-nowrap">{[...n.doing].map((l, i) => <span key={i} className="inline-block">{l}</span>)}</p>)}</div>
            </div>
            <div aria-hidden="true" className="mt-4 grid items-start justify-items-start text-[clamp(1.1rem,1.5vw,1.4rem)] leading-normal text-muted wide:mt-6">{NOW.map((n) => <p key={n.doing} data-line className="col-start-1 row-start-1 max-w-[30ch] text-pretty">{n.line}{written && <span className="mt-1 block text-ink">{n.on.join(', ')}</span>}</p>)}</div>
            <dl className="sr-only">{NOW.map((n) => <div key={n.doing}><dt>{n.doing}</dt><dd>{n.line} {n.on.join(', ')}</dd></div>)}</dl>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Hell yeah / I don't give a damn. One is as loud as the page can be, the other as quiet: the size of the words is how much I care.
   The orbits of Now lie down as one line. It opens into three strands, and time, attention and energy leave their sentence to ride on them until they are twisted into one.
   Out of that line the big letters jump. What excites me rides along it; the noise only crowds in, and is dropped. What is left is a quiet line, and that is the top edge of the first photo.
   PACE: how many screens of scrolling, and where that is. */
const PACE = [[0, 0], [1.3, 0.62], [1.85, 1], [2.45, 1.4], [3.35, 1.9], [4, 2.35], [4.8, 3]];
const YEAH = ['Hell', 'yeah'], GIVEN = ['time', 'attention', 'energy'], WHY = [
  ['I’m drawn to things that spark curiosity, ', 'challenge my creativity, ', 'and push me to become better.'],
  ['Whether it’s cars, ', 'technology, ', 'gaming, ', 'design, ', 'fitness, ', 'or building something from scratch, ', 'if it excites me, ', 'I’m all in.'],
], RIDERS = ['cars', 'technology', 'gaming', 'design', 'fitness'];
// the noise: [words, left and top in % on a wide screen, the same on a tall one, size in rem, how loud]. Noise repeats itself
const NOISE = [['trends', 13, 22, 10, 12, 1.7, 1], ['validation', 58, 15, 50, 18, 1.4, 1], ['approval', 78, 36, 62, 47, 1.25, 1], ['superficiality', 31, 35, 12, 24, 1.25, 1], ['unnecessary drama', 41, 51, 24, 56, 1.55, 1], ['empty promises', 8, 55, 6, 41, 1.4, 1], ['things without substance', 69, 72, 14, 68, 1.15, 1],
  ['trends', 86, 20, 61, 32, 0.95, 0.6], ['approval', 24, 72, 66, 74, 0.95, 0.55], ['validation', 5, 38, 4, 62, 0.95, 0.55], ['trends', 47, 24, 40, 36, 0.85, 0.45], ['drama', 63, 40, 44, 78, 0.95, 0.5], ['approval', 38, 14, 8, 20, 0.85, 0.45]];
function Energy() {
  const root = useRef(null);
  useLayoutEffect(() => {
    const el = root.current, all = (q) => [...el.querySelectorAll(q)], one = (q) => el.querySelector(q);
    const letters = all('[data-big]'), row = one('[data-yeah]'), why = all('[data-why]'), damn = one('[data-damn]'), noise = all('[data-noise]'), first = one('[data-first]'), given = all('[data-given]'), rest = all('[data-rest]'), said = one('[data-said]'), value = one('[data-value]'), litter = all('[data-litter]').map((n, k) => ({ n, x: 0, y: 0, vx: 0, vy: 0, k })), riders = all('[data-rider]'), lines = [0, 1].map((k) => why.filter((n) => +n.dataset.why === k)), sheet = one('[data-sheet]'), says = lines.map((l) => l[0].parentElement);
    const marks = [...row.querySelectorAll('[data-base]')], spring = gsap.parseEase('back.out(2.6)'), glide = gsap.parseEase('power2.inOut'); let at = [], low = [], base = [], homes = [], panes = [], spots = [], size = 0, key = '', was = !REDUCED, came = [], side = 0;
    const measure = () => {
      const W = innerWidth, H = innerHeight;
      at = letters.map((n) => row.offsetLeft + n.offsetLeft + n.offsetWidth / 2); low = letters.map((_, k) => +(k > 3 && W / H < 0.9)); base = marks.map((n) => n.offsetTop + n.offsetHeight); size = parseFloat(getComputedStyle(row).fontSize);
      const unit = clamp(W * 0.065, 58, 104), flat = onScreen(2, 0, 0, 0, W, H).foot, mark = damn.querySelector('[data-base]');
      world.yeah = { end: Math.min(row.offsetLeft + marks[1].offsetLeft + unit * 0.42, W - unit * 0.36), damn: damn.offsetLeft + damn.offsetWidth + unit * 0.3 };
      gsap.set(damn, { y: flat - mark.offsetTop - mark.offsetHeight - 5 }); gsap.set(said, { y: flat + 16 }); gsap.set(value, { y: H < 520 ? H * 0.2 : flat + 16 + said.offsetHeight + 8 });
      homes = given.map((n) => ({ x: first.offsetLeft + n.offsetLeft, y: first.offsetTop + n.offsetTop, w: n.offsetWidth, h: n.offsetHeight }));
      const pad = getComputedStyle(sheet), px = parseFloat(pad.paddingLeft), py = parseFloat(pad.paddingTop); panes = says.map((n) => ({ x: n.offsetLeft - px, y: n.offsetTop - py, width: n.offsetWidth + px * 2, height: n.offsetHeight + py * 2.1 }));
      spots = litter.map(({ n }) => [n.offsetLeft + n.offsetWidth / 2, n.offsetTop + n.offsetHeight / 2]);
    };
    const awake = nearby(2, 1);
    const tick = (time, ms) => {
      const { x } = world.mood, near = awake(time), W = innerWidth, H = innerHeight, now = `${W} ${H} ${row.offsetWidth} ${damn.offsetWidth} ${first.offsetHeight}`;
      if (now !== key) { key = now; measure(); }
      if (!near) { if (was) { was = false; if (!REDUCED) gsap.set([first, given], { opacity: 0 }); } return; } was = true;
      const t = REDUCED ? 8 : time, dt = Math.min(ms, 40) / 1000, top = el.getBoundingClientRect().top, clock = performance.now() / 1000, tall = W / H < 0.9, leaves = REDUCED ? 1 : 1 - ease(world.section, 2.03, 2.22);
      // the sentence. Its three words light up, let go of it, and ride on their strands until the strands are one
      const here = REDUCED ? 1 : ease(world.section, 1.7, 1.95);
      gsap.set(first, { opacity: REDUCED ? 1 - ease(x, 0.5, 0.72) : 1, y: REDUCED ? 0 : 34 * (1 - here) }); if (!REDUCED) gsap.set(rest, { opacity: here * (1 - ease(x, 0.26, 0.38)) });
      given.forEach((n, k) => {
        n.dataset.lit = x > 0.07 + k * 0.05 ? '1' : ''; if (REDUCED) return;
        const f = glide(clamp((x - 0.24 - k * 0.03) / 0.16)), h = homes[k], sunk = ease(x, 0.52 + k * 0.012, 0.63 + k * 0.012);
        const px = W * ((tall ? [0.2, 0.52, 0.8] : [0.3, 0.52, 0.74])[k] + 0.1 * ease(x, 0.36, 0.64)), s = strandAt(px, t, W, H, k), big = mix(1, tall ? 0.86 : 0.78, f) * (1 - 0.55 * sunk);
        gsap.set(n, { opacity: here * (1 - sunk), transformOrigin: '50% 84%', x: (px - h.x - h.w / 2) * f, y: (s.foot - top - h.y - h.h * 0.84 - 3 - H * 0.015 * (1 - sunk) + sunk * 10) * f - Math.sin(f * Math.PI) * H * 0.05, rotation: -s.tilt * 57 * f, scale: big });
      });
      const surge = REDUCED ? 0 : ease(x, 1.76, 1.88) * (1 - ease(x, 1.9, 1.98));
      // the pointer plucks the line as it crosses it, and the letters reach up to it
      const mine = FINE && !REDUCED && world.seen && world.mood.loud > 0.5, over = mine ? Math.sign(world.y - lineAt(world.x, t, W, H, 0).foot) : 0; if (over && side && over !== side && !tall) ripple(world.x, world.y, 0.7); side = over;
      letters.forEach((n, k) => {
        const g = (x - 0.64 - k * 0.026) / 0.26, grow = REDUCED ? +(x > 1) : g <= 0 ? 0 : spring(Math.min(g, 1)), drop = ease(x, 1.9 + (k * 0.37 % 1) * 0.12, 2.14 + (k * 0.37 % 1) * 0.12), on = grow > 0.002 && drop < 0.999;
        const { foot, tilt } = lineAt(at[k], t, W, H, low[k]), stands = base[k > 3 ? 1 : 0];
        // a press runs along the line and throws the letters up as it passes
        const hop = REDUCED ? 0 : world.rings.reduce((sum, e) => { const age = clock - e.t, d = Math.abs(at[k] - e.x) / H * 2; return age > 2.5 ? sum : sum + Math.exp(-(((d - age * 1.5) * 5) ** 2)) * e.power * Math.exp(-age * 0.9); }, 0) + world.beat * 0.35 * Math.abs(Math.sin(k * 1.9 + Math.floor(world.count)));
        const reach = mine ? Math.exp(-(((world.x - at[k]) / (size * 0.34)) ** 2)) * ease(world.y, foot - size * 1.5, foot - size * 0.9) * (1 - ease(world.y, foot + size * 0.1, foot + size * 0.4)) * 0.3 : 0; came[k] = mix(came[k] || 0, reach, 1 - Math.exp(-dt * 9));
        const shake = drop > 0 || REDUCED ? 0 : ease(x, 1.8, 1.92) * Math.sin(time * 60 + k * 2) * 0.012 * size;
        gsap.set(n, { opacity: on ? 1 : 0, transformOrigin: `50% ${stands - n.offsetTop}px`, x: shake, y: foot - top - stands - hop * size * 0.22 + drop * drop * H * 0.9, rotation: -tilt * 27 * (1 - drop) + drop * (k % 2 ? 70 : -55), scaleX: 1 + surge * 0.05, scaleY: Math.max(grow, 0.001) * (1 + hop * 0.12 + came[k] + surge * 0.16) });
      });
      // why: one pane of glass, two sentences
      const swap = REDUCED ? +(x > 1.4) : ease(x, 1.36, 1.46), shown = ease(x, 0.94, 1.06) * (1 - ease(x, 1.88, 1.98)), [p, q] = panes;
      gsap.set(sheet, { autoAlpha: shown, y: mix(p.y, q.y, swap) + (REDUCED ? 0 : 24 * (1 - ease(x, 0.94, 1.06))), x: p.x, width: mix(p.width, q.width, swap), height: mix(p.height, q.height, swap) });
      says.forEach((n, k) => gsap.set(n, { opacity: shown * (k ? ease(swap, 0.55, 1) : 1 - ease(swap, 0, 0.45)), y: REDUCED ? 0 : 24 * (1 - ease(x, 0.94, 1.06)) + (k ? 14 * (1 - swap) : -14 * swap) }));
      lines[0].forEach((n, k) => { n.dataset.lit = REDUCED || x > 1.1 + k * 0.08 ? '1' : ''; });
      lines[1].forEach((n, k) => {                                              // everything that excites me gives the line a kick
        const lit = REDUCED || x > 1.48 + k * 0.045 ? '1' : ''; if (lit && !n.dataset.lit && x < 1.9 && !REDUCED && k >= RIDERS.length) ripple(at[(k * 5 + 1) % 8], lineAt(at[(k * 5 + 1) % 8], t, W, H, low[(k * 5 + 1) % 8]).foot, k === 7 ? 1.3 : 0.75);
        n.dataset.lit = lit;
      });
      // what excites me rides the line, all the way to him
      riders.forEach((n, k) => {
        const u = (x - 1.45 - k * 0.045) / 0.2, on = !REDUCED && u > 0 && u < 1; if (!on) { if (n.dataset.on) { n.dataset.on = ''; gsap.set(n, { autoAlpha: 0 }); if (u >= 1 && x < 1.9) ripple(world.yeah.end, lineAt(world.yeah.end, t, W, H, +tall).foot, 0.8); } return; }
        n.dataset.on = '1'; const px = mix(-0.08 * W, world.yeah.end, u), { foot, tilt } = lineAt(px, t, W, H, +tall);
        gsap.set(n, { autoAlpha: ease(u, 0, 0.12) * (1 - ease(u, 0.92, 1)), xPercent: -50, yPercent: -100, transformOrigin: '50% 100%', x: px, y: foot - top - 3 - Math.max(0, u - 0.86) * size * 1.6, rotation: -tilt * 50, scale: 1 - 0.5 * ease(u, 0.9, 1) });
      });
      // the noise crowds in, trembling. It can be pushed away, and in the end it is dropped
      litter.forEach((b) => {
        const { n, k } = b, start = 1.93 + (k * 0.618 % 1) * 0.24, pop = clamp((x - start) / 0.06), drop = ease(x, 2.36 + (k * 0.37 % 1) * 0.14, 2.6 + (k * 0.37 % 1) * 0.14), on = pop > 0 && drop < 0.98, j = REDUCED ? 0 : 1 - drop, loudness = NOISE[k][6];
        if (!REDUCED && on) {
          let fx = -b.x * 60, fy = -b.y * 60; const cx = spots[k][0] + b.x, cy = spots[k][1] + b.y, push = (x1, y1, power, reach) => { const dx = cx - x1, dy = cy - (y1 - top), d = Math.hypot(dx, dy) || 1; if (d < reach) { const v = power * (1 - d / reach) / d; fx += dx * v; fy += dy * v; } };
          if (world.seen && FINE) push(world.x, world.y, 9000, 190); world.rings.forEach((e) => { const age = clock - e.t; if (age < 0.4) push(e.x, e.y, 9000 * e.power, 320); });
          b.vx = (b.vx + fx * dt) * Math.exp(-dt * 7); b.vy = (b.vy + fy * dt) * Math.exp(-dt * 7); b.x += b.vx * dt; b.y += b.vy * dt;
        }
        gsap.set(n, { opacity: on ? (0.35 + 0.65 * loudness) * Math.min(1, pop * 2) : 0, scale: REDUCED ? 1 : 0.6 + 0.4 * spring(pop), x: b.x + j * Math.sin(time * 31 + k * 9) * 1.5, y: b.y + j * Math.cos(time * 27 + k * 5) * 1.5 + drop * drop * H * 1.1, rotation: (k % 2 ? 24 : -18) * drop });
      });
      gsap.set(value, { opacity: ease(x, 2.82, 2.92) * leaves });
      gsap.set(noise[0], { opacity: ease(x, 2.02, 2.12) * leaves }); gsap.set(noise[1], { opacity: ease(x, 2.58, 2.68) * leaves }); gsap.set(damn, { opacity: ease(x, 2.7, 2.78) * leaves });
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); world.yeah = null; };
  }, []);
  const word = (k) => <span data-given={k} className="relative inline-block transition-colors duration-300 data-[lit='1']:text-accent">{GIVEN[k]}</span>, still = (text) => <span data-rest>{text}</span>;
  return (
    <section id="energy" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early(REDUCED ? 400 : (PACE.at(-1)[0] + 1.8) * 100)}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <p data-first className="display absolute inset-x-[clamp(18px,5vw,84px)] bottom-[max(9svh,92px)] max-w-[24ch] text-[clamp(1.9rem,4.4vw,4.4rem)] leading-[1.06] tracking-[-0.015em] wide:bottom-auto wide:top-[19svh]">{still('I’m selective about where my ')}{word(0)}{still(', ')}{word(1)}{still(', and ')}{word(2)}{still(' go.')}</p>
        <h2 data-yeah aria-label="Hell yeah" className="display yeah absolute top-0 whitespace-nowrap leading-none"><span aria-hidden="true">{YEAH.map((w, n) => <span key={w} className="block wide:mr-[0.24em] wide:inline-block wide:last:mr-0">{n > 0 && <span className="sr-only"> </span>}{[...w].map((l, k) => <span key={k} data-big className="inline-block opacity-0">{l}</span>)}<i data-base className="inline-block h-px w-0 align-baseline" /></span>)}</span></h2>
        {RIDERS.map((w) => <span key={w} data-rider aria-hidden="true" className="invisible absolute left-0 top-0 whitespace-nowrap rounded-full bg-accent px-[0.8em] py-[0.32em] text-[clamp(1rem,1.5vw,1.35rem)] font-medium leading-tight text-bg">{w}</span>)}
        <div data-sheet aria-hidden="true" className="glass pane invisible absolute! left-0 top-0 m-0!" />
        {WHY.map((parts, k) => <p key={k} className="why absolute text-[clamp(1.1rem,1.5vw,1.4rem)] leading-normal text-muted text-pretty opacity-0">{parts.map((w) => <span key={w} data-why={k} className="last:whitespace-nowrap">{w}</span>)}</p>)}
        <p className="sr-only">I don’t chase trends, validation, or approval. I have little patience for superficiality, unnecessary drama, empty promises, or things without substance.</p>
        {NOISE.map(([w, x, y, a, b, size], k) => <span key={k} data-litter aria-hidden="true" className="glass noise pill absolute! left-(--a) top-(--b) whitespace-nowrap leading-tight opacity-0 wide:left-(--x) wide:top-(--y) text-[length:var(--s)] low:left-[min(var(--x),calc(100%-222px))]! low:top-[calc(var(--y)*0.84)]! low:text-[length:calc(var(--s)*0.8)]!" style={{ '--x': `${x}%`, '--y': `${y}%`, '--a': `${a}%`, '--b': `${b}%`, '--s': `${size}rem` }}>{w}</span>)}
        <h2 data-damn className="display damn clear absolute top-0 whitespace-nowrap text-[clamp(1.25rem,1.7vw,1.6rem)] leading-none opacity-0">I don’t give a damn.<i data-base aria-hidden="true" className="inline-block h-px w-0 align-baseline" /></h2>
        <p data-said className="damn clear absolute top-0 text-[17px] leading-snug text-ink"><span data-noise className="opacity-0">If it’s just noise,</span><span data-noise className="opacity-0"> I couldn’t care less.</span></p>
        <p data-value className="damn clear absolute top-0 max-w-[min(44ch,80vw)] text-[17px] leading-snug text-muted opacity-0">I value authenticity over appearances, individuality over imitation, and meaningful experiences over meaningless noise.</p>
      </div>
    </section>
  );
}

/* The stories of a section stand on one pane of glass, which goes from one to the next and changes its shape on the way. Their titles rise into it word by word.
   What is not shown is only transparent, so screen readers find all of it. told: the heading around it already has the whole text as its name. */
const Rising = ({ text, told = false }) => <>{!told && <span className="sr-only">{text}</span>}{text.split(' ').map((w, m, list) => <span key={m} aria-hidden="true"><span className="-my-[0.16em] inline-block overflow-clip py-[0.16em] align-bottom"><span data-word className="inline-block origin-left">{w}</span></span>{m < list.length - 1 && ' '}</span>)}</>;
const Sheet = () => <div data-sheet aria-hidden="true" className="glass pane invisible absolute! left-0 top-0 z-[1] m-0!" />;
function stories(root) {
  const all = (q, from = root) => [...from.querySelectorAll(q)], tales = all('[data-tale]'), sheet = all('[data-sheet]')[0], words = tales.map((n) => all('[data-word]', n)), rest = tales.map((n) => all('[data-rest]', n)[0]), was = tales.map(() => null);
  const home = (n) => { let x = 0, y = 0; for (let e = n; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y, n.offsetWidth, n.offsetHeight]; };
  let homes = null; const sizes = new ResizeObserver(() => { homes = null; }); [root, ...tales].forEach((n) => sizes.observe(n));
  return {
    sheet, box: [0, 0, 0, 0], stop: () => sizes.disconnect(),
    show({ a, b, go }, come, leave, hide = 0) {         // come and leave: how far the first one is in and the last one is out. Gives back how much of each story there is
      homes ??= tales.map(home);
      const e = ease(go, 0.1, 0.9), at = homes[a].map((v, k) => mix(v, homes[b][k], e)), wider = Math.sin(e * Math.PI) * Math.abs(homes[a][0] - homes[b][0]) * 0.1;
      gsap.set(sheet, { autoAlpha: ease(come, 0, 0.6) * (1 - leave) * (1 - hide), x: at[0] - wider / 2, y: at[1] + (REDUCED ? 0 : 30 * (1 - ease(come, 0, 1))), width: at[2] + wider, height: at[3] }); this.box = [at[0], at[1], at[2] + wider, at[3]];
      return tales.map((n, k) => {
        const on = k === b ? clamp((go - 0.48) / 0.52) : k === a ? (k ? 1 : come) : 0, off = Math.max(k === a ? ease(go, 0.04, 0.34) : 0, k === tales.length - 1 ? leave : 0, hide), here = on > 0 && off < 1; if (!here && was[k] === false) return 0;
        was[k] = here; gsap.set(n, { opacity: here ? 1 - off : 0, pointerEvents: here ? 'inherit' : 'none', x: k === b && go < 1 ? at[0] - homes[k][0] : k === a ? (at[0] - homes[k][0]) * 0.6 : 0, y: REDUCED ? 0 : -14 * off });
        const gap = Math.min(0.14, 0.4 / Math.max(1, words[k].length - 1)), v = REDUCED ? on : ease(on, 0.42, 1);
        words[k].forEach((w, m) => { const u = REDUCED ? on : ease(on, m * gap, 0.6 + m * gap); gsap.set(w, { yPercent: 105 * (1 - u), rotation: 5 * (1 - u) }); });
        if (rest[k]) gsap.set(rest[k], { opacity: v, y: REDUCED ? 0 : 16 * (1 - v) });
        return off < 0.3 ? on : 0;
      });
    },
  };
}

/* Photos: one at a time, each with its own story. The photo is drawn in the background canvas, over the empty place it has here;
   without it, the place holds the picture itself. Press a photo and it opens (Album). */
function Photos() {
  const root = useRef(null), [plain, setPlain] = useState(false), [open, setOpen] = useState(null);
  useEffect(() => {
    const told = stories(root.current), boxes = world.shots = [...root.current.querySelectorAll('[data-shot]')]; boxes.pane = told.sheet; let hide = 0;
    const awake = nearby(PHOTO_AT);
    const tick = (time) => {
      if (world.plain) setPlain(true);
      if (!awake(time)) return;
      hide = mix(hide, world.opened ? 1 : 0, REDUCED ? 1 : 0.16); if (hide < 0.002) hide = 0;
      const turn = turnAt(world.roll), { a, b, go } = turn;
      told.show(turn, REDUCED ? 1 : clamp((world.roll - 0.01) / 0.14), REDUCED ? 0 : ease(world.roll, PHOTOS.length - 0.12, PHOTOS.length + 0.02), hide).forEach((on, k) => { const to = on > 0.7 ? '1' : ''; if (boxes[k].dataset.on !== to) boxes[k].dataset.on = to; });
      if (world.plain) boxes.forEach((n, k) => gsap.set(n, { opacity: (k === a ? 1 - go : k === b ? go : 0) * (1 - ease(world.section - PHOTO_AT, 0.05, 0.5)) }));
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); told.stop(); world.shots = null; };
  }, []);
  return (
    <section id="photos" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early(PHOTOS.length * 74 + 85)}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <h2 className="sr-only">Photos</h2>
        <Sheet />
        {PHOTOS.map((p, k) => (
          <figure key={p.name} className="shot absolute inset-0 m-0 grid">
            <noscript><img src={p.small} alt={p.alt} width={800} height={Math.round(800 / p.ratio)} loading="lazy" /></noscript>
            <button type="button" data-shot data-cursor="Open" aria-label={`Open ${p.name}. ${p.alt}`} onClick={() => setOpen(k)} onFocus={(e) => { if (e.target.matches(':focus-visible')) world.turn?.(k); }} className="frame relative p-0" style={{ '--r': p.ratio }}>
              {plain && <img src={p.small} alt="" loading="lazy" className="h-full w-full object-cover" />}
              <span data-mark aria-hidden="true" className={`glass pill absolute! top-[7%] grid size-11 place-items-center p-0! ${k % 2 ? 'right-[6%]' : 'left-[6%]'}`}><svg viewBox="0 0 24 24" className="glyph size-5"><path className="mark-a" d="M14 5h5v5M19 5l-5.500 5.500" /><path className="mark-b" d="M10 19H5v-5M5 19l5.500-5.500" /></svg></span>
            </button>
            <figcaption data-tale className={`pane tale opacity-0 z-[2] ${k % 2 ? 'wide:-order-1' : ''}`}>
              <h3 aria-label={p.name} className="display text-[clamp(1.7rem,max(3.1vw,4.4vmin),3.2rem)] leading-[1.06] tracking-[-0.01em]"><Rising told text={p.name} /></h3>
              <p data-rest className="mt-2 max-w-[36ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-pretty text-muted wide:mt-3">{p.story}</p>
            </figcaption>
          </figure>
        ))}
      </div>
      {open !== null && createPortal(<Album first={open} close={() => setOpen(null)} />, document.body)}
    </section>
  );
}

/* A photo, opened. It grows out of its place on the page and goes back into it. The page behind follows: close it at another photo, and that is where you are. */
function Album({ first, close }) {
  const root = useRef(null), [{ k, way }, setAt] = useState({ k: first, way: 0 }), [shown, setShown] = useState(true), [[W, H], setSize] = useState([innerWidth, innerHeight]);
  const last = PHOTOS.length - 1, wide = W / H >= 0.9, low = H <= 520, room = wide ? [low ? 76 : 96, low ? 12 : 26, W - (low ? 76 : 96), H - (low ? 92 : 148)] : [12, 74, W - 12, H - Math.max(256, H * 0.34)];
  const turn = (to) => { const n = clamp(to, 0, last); if (n === k || !shown) return; setAt({ k: n, way: Math.sign(n - k) }); world.turn?.(n); };
  const done = () => { if (!shown) return; setAt({ k, way: 0 }); setShown(false); };
  const now = useRef({}); now.current = { turn, done, k };
  // where the photo is, and where it stands on the page
  const spot = (n) => { const r = PHOTOS[n].ratio, w = Math.min(room[2] - room[0], (room[3] - room[1]) * r); return { width: w, height: w / r, left: (room[0] + room[2] - w) / 2, top: (room[1] + room[3] - w / r) / 2 }; };
  const home = (n) => { const b = world.shots?.[n]?.getBoundingClientRect(), t = spot(n); if (!b?.width || REDUCED) return { opacity: 0 }; const z = Math.max(b.width / t.width, b.height / t.height), cx = (1 - b.width / (t.width * z)) * 50, cy = (1 - b.height / (t.height * z)) * 50; return { x: b.left + b.width / 2 - t.left - t.width / 2, y: b.top + b.height / 2 - t.top - t.height / 2, scale: z, opacity: 0, clipPath: `inset(${cy}% ${cx}% ${cy}% ${cx}% round 6px)` }; };
  const flat = { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 18px)' }, aside = (d) => (REDUCED ? { opacity: 0 } : { x: d * W * 0.42, scale: 0.86, rotate: d * 3, opacity: 0 });
  const moves = { in: ([d, n]) => (d ? aside(d) : home(n)), on: { ...flat, transition: REDUCED ? { duration: 0.15 } : { ...SOFT, opacity: { duration: 0.18 } } }, out: ([d]) => (d ? { ...aside(-d), transition: { duration: REDUCED ? 0.15 : 0.32, ease: [0.4, 0, 0.7, 0.4] } } : { ...home(k), transition: REDUCED ? { duration: 0.15 } : { duration: 0.46, ease: [0.3, 0, 0.1, 1], opacity: { delay: 0.34, duration: 0.12 } } }) };
  useEffect(() => {
    const page = document.getElementById('root'), el = root.current, size = () => setSize([innerWidth, innerHeight]), stay = (e) => e.preventDefault();
    page.inert = true; world.hold?.(true); world.opened = true; el.focus({ preventScroll: true }); addEventListener('resize', size); el.addEventListener('wheel', stay, { passive: false });
    const key = (e) => { const to = { ArrowRight: now.current.k + 1, ArrowLeft: now.current.k - 1, Home: 0, End: last }[e.key]; if (e.key === 'Escape') now.current.done(); else if (to !== undefined) { e.preventDefault(); now.current.turn(to); }
      else if (e.key === 'Tab') { const all = [...el.querySelectorAll('button:not(:disabled)')], ends = [all[0], all.at(-1)], here = document.activeElement; if (e.shiftKey ? here === ends[0] || !all.includes(here) : here === ends[1]) { e.preventDefault(); ends[+e.shiftKey].focus(); } } };      // the keyboard stays with the photo
    addEventListener('keydown', key); const back = () => now.current.done(); try { history.pushState({ ...history.state, photo: true }, ''); } catch { /* sandboxed preview */ } addEventListener('popstate', back);      // the back button closes it
    return () => { page.inert = false; world.hold?.(false); world.opened = false; document.documentElement.removeAttribute('data-album'); requestAnimationFrame(() => world.glance?.()); removeEventListener('resize', size); el.removeEventListener('wheel', stay); removeEventListener('keydown', key); removeEventListener('popstate', back); if (history.state?.photo) { world.skip = true; history.back(); } world.shots?.[now.current.k]?.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => { world.opened = shown; document.documentElement.toggleAttribute('data-album', shown); const t = setTimeout(() => world.glance?.(), 60); return () => clearTimeout(t); }, [k, shown]);
  const quick = fades(0.3), round = 'glass pill absolute! grid size-12 place-items-center p-0! text-ink disabled:invisible', p = PHOTOS[k];
  const fade = { off: { opacity: 0, transition: fades(0.16) }, on: { opacity: 1, transition: fades(0.3, 0.14) } };      // each piece of glass fades by itself
  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label={p.name} tabIndex={-1} className="fixed inset-0 z-[45] touch-none overflow-hidden text-ink outline-none">
      <AnimatePresence custom={[way, k]} onExitComplete={() => { if (!shown) close(); }}>
        {shown && <motion.div key="veil" className="veil absolute inset-0" onClick={done} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: REDUCED ? 0.1 : 0.4 }} />}
        {shown && <motion.img key={k} src={W * devicePixelRatio > 1000 ? p.large : p.small} alt={p.alt} draggable={false} custom={[way, k]} variants={moves} initial="in" animate="on" exit="out" className="absolute max-w-none cursor-grab select-none object-cover will-change-transform" style={{ ...spot(k), background: `center / cover url("${p.small}")` }}
          drag={REDUCED ? 'x' : true} dragDirectionLock dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }} dragElastic={0.55} onDragEnd={(_, { offset: o, velocity: v }) => { if (Math.abs(o.y) > Math.abs(o.x)) { if (Math.abs(o.y) > 110 || Math.abs(v.y) > 700) done(); } else if (Math.abs(o.x) > 70 || Math.abs(v.x) > 450) turn(k - Math.sign(o.x)); }} />}
        {shown && <motion.div key="rest" className="pointer-events-none absolute inset-0 *:pointer-events-auto" variants={{ off: {}, on: {} }} initial="off" animate="on" exit="off">
          <motion.button variants={fade} type="button" data-hug onClick={done} aria-label="Close" className={`${round} right-4 top-4`}><svg viewBox="0 0 24 24" aria-hidden="true" className="glyph size-5"><path d="m6 6 12 12M18 6 6 18" /></svg></motion.button>
          <motion.button variants={fade} type="button" data-hug onClick={() => turn(k - 1)} disabled={!k} aria-label="Previous photo" className={`${round} left-4 hidden! wide:grid!`} style={{ top: (room[1] + room[3]) / 2 - 24 }}><svg viewBox="0 0 24 24" aria-hidden="true" className="glyph size-5"><path d="m14.5 5-7 7 7 7" /></svg></motion.button>
          <motion.button variants={fade} type="button" data-hug onClick={() => turn(k + 1)} disabled={k === last} aria-label="Next photo" className={`${round} right-4 hidden! wide:grid!`} style={{ top: (room[1] + room[3]) / 2 - 24 }}><svg viewBox="0 0 24 24" aria-hidden="true" className="glyph size-5"><path d="m9.500 5 7 7-7 7" /></svg></motion.button>
          <div className="absolute inset-x-3 bottom-[max(14px,env(safe-area-inset-bottom))] flex flex-col items-start gap-3 wide:inset-x-6 wide:bottom-5 wide:flex-row wide:items-end wide:justify-between" style={wide ? undefined : { top: room[3] + 14 }}>
            <motion.div variants={fade} aria-live="polite" className="glass pane m-0! min-w-0 wide:max-w-[min(46ch,38vw)] wide:py-3.5!">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={k} initial={{ opacity: 0, y: REDUCED ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: REDUCED ? 0 : -10 }} transition={quick}>
                  <p className="display text-[clamp(1.4rem,max(1.7vw,2.6vmin),1.9rem)] leading-tight low:text-[1.15rem]">{p.name}</p>
                  <p className="mt-1 text-[16px] leading-snug text-pretty text-muted wide:line-clamp-4 low:hidden">{p.story}</p>
                </motion.div>
              </AnimatePresence>
            </motion.div>
            <motion.div variants={fade} className="glass strip mt-auto flex w-full items-center gap-1 rounded-[20px] p-1.5 wide:w-[clamp(400px,44vw,640px)]">
              {PHOTOS.map((q, n) => (
                <motion.button key={q.name} type="button" data-hug onClick={() => turn(n)} aria-label={q.name} aria-current={n === k || undefined} className="relative h-12 min-w-0 rounded-[13px] wide:h-14 low:h-11" initial={false} animate={{ flexGrow: n === k ? 2.6 : 1 }} transition={SPRING} style={{ flexBasis: 0 }}>
                  <img src={q.small} alt="" loading="lazy" decoding="async" draggable={false} className={`absolute inset-0 h-full w-full rounded-[13px] object-cover transition-opacity duration-300 ${n === k ? '' : 'opacity-60'}`} />
                  {n === k && <motion.i layoutId="picked" aria-hidden="true" transition={SPRING} className="absolute -inset-[3px] block rounded-[16px] border-2 border-accent" />}
                </motion.button>
              ))}
            </motion.div>
          </div>
        </motion.div>}
      </AnimatePresence>
    </div>
  );
}

/* Journey: the years stand on the road in the background canvas; here are the words beside them. Without the canvas, the year is written out too. */
function Journey() {
  const root = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const told = stories(root.current), n = YEARS.length + 1;
    const awake = nearby(ROAD_AT);
    const tick = (time) => {
      if (world.plain) setPlain(true);
      if (!awake(time)) return;
      const { x } = world.trip; told.show(turnAt(x, n), REDUCED ? 1 : clamp((x + 0.1) / 0.28), REDUCED ? 0 : ease(x, n - 0.08, n + 0.04));
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); told.stop(); };
  }, []);
  const at = `absolute inset-x-0 z-[2] top-[59.5svh] snug:top-[57svh] short:top-auto short:bottom-[84px] px-[clamp(18px,5vw,84px)] wide:right-auto wide:top-auto wide:w-[clamp(280px,37vw,640px)] wide:pr-0 wide:bottom-[25svh] wide:fine:bottom-[21svh]`;   // on a wide screen the words stand on the same ground as the year
  return (
    <section id="journey" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early((YEARS.length + 1) * 82 + 85)}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <h2 className="sr-only">Journey</h2>
        <Sheet />
        <div className={at}><p data-tale className="pane opacity-0 display max-w-[15ch] text-[clamp(2rem,max(3.6vw,5.4vmin),3.9rem)] leading-[1.08] tracking-[-0.015em] text-balance"><Rising text={OPENING} /></p></div>
        {YEARS.map(([year, title, text]) => (
          <div key={year} className={at}><div data-tale className="pane opacity-0">
            <h3 aria-label={`${year}: ${title}`} className="display max-w-[13ch] text-[clamp(1.8rem,max(3.3vw,4.8vmin),3.5rem)] leading-[1.06] tracking-[-0.012em] text-balance"><span className={plain ? 'mb-3 block text-[2.2em] leading-none text-accent' : 'sr-only'}>{year}{plain ? '' : ': '}</span><Rising told text={title} /></h3>
            <p data-rest className="mt-3 max-w-[34ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal short:mt-2 short:text-[16px] short:leading-[1.36] wide:max-w-[min(34ch,26vw)] text-pretty text-muted wide:mt-4">{text}</p>
          </div></div>
        ))}
      </div>
    </section>
  );
}

/* Noida: one whole day over the city, ending at the hour it really is there. The time travels with the sun. */
function Noida() {
  const root = useRef(null), grip = useRef(null), clock = useRef(null), disc = useRef(null), back = useRef(null);
  useEffect(() => {
    const told = stories(root.current); let said = '', lift = 0;
    const awake = nearby(CITY_AT);
    const tick = (time) => {
      if (!awake(time)) return;
      const { x, hour, sun, now, up, moon } = world.city, { held, x: px } = world.sun, W = innerWidth, H = innerHeight, A = W / H, at = sunAt(W, H), here = clamp(1 - Math.abs(world.section - CITY_AT) * 2.4), r = sun[2] * H / 2, [, gy, size] = plainly(SECTIONS[CITY_AT], A);
      told.show(turnAt(x, 4), REDUCED ? 1 : ease(x, 0.02, 0.24), REDUCED ? 0 : ease(world.section - CITY_AT, 0.02, 0.2));
      const text = now ? `${timeOf(hour)} now` : timeOf(hour), seen = here * (held ? 1 : up) * ease(x, 0.08, 0.3);
      if (text !== said) { clock.current.textContent = said = text; grip.current.setAttribute('aria-valuetext', text); grip.current.setAttribute('aria-valuenow', (hour % 24).toFixed(1)); grip.current.dataset.cursor = moon < 0 ? 'Move the sun' : 'Move the moon'; }
      lift = mix(lift, held ? 1 : 0, REDUCED ? 1 : 0.2);
      const line = Math.min(at.foot - r - 14, (1 - gy - 1.24 * size) / 2 * H), y = Math.max(Math.min(line, 60), line - 46 * lift), pane = told.box, beside = A < 0.9 ? 0 : ease(pane[1] + pane[3] + 14 - (y - 38), 0, 22);      // the time rides above the sun, and above the roofs. While you hold it, it is above your finger, and it never covers the words
      gsap.set(grip.current, { x: Math.max(clamp(held ? px : at.x, 90, W - 90), (pane[0] + pane[2] + 84) * beside), y, visibility: seen > 0 ? 'inherit' : 'hidden' }); gsap.set(grip.current.lastElementChild, { opacity: seen });
      gsap.set(disc.current, { width: r * 2 + 28, height: r * 2 + 28, y: at.foot - y });
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); told.stop(); back.current?.kill(); world.sun.off = 0; world.sun.held = false; };
  }, []);
  // take the sun and move it: the day follows. When you let go, the light goes back to where the page is
  const letGo = (wait = 0.5) => { world.sun.held = false; back.current?.kill(); back.current = gsap.to(world.sun, { off: 0, delay: wait, duration: REDUCED ? 0 : 1.5, ease: 'power2.inOut' }); };
  const move = (by) => { back.current?.kill(); world.sun.off = clamp(world.sun.off + by, -24, 24); };
  const take = (e) => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); back.current?.kill(); world.sun.held = true; world.sun.x = e.clientX; };
  const pull = (e) => { if (!world.sun.held) return; move((e.clientX - world.sun.x) / (innerWidth * (innerWidth / innerHeight < 0.9 ? 0.74 : 0.47)) * (DAY.set - DAY.rise)); world.sun.x = e.clientX; };
  const keys = (e) => { const by = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5 }[e.key]; if (by) { e.preventDefault(); move(by); letGo(2.5); } else if (e.key === 'Escape') letGo(0); };
  const at = 'absolute inset-x-0 z-[2] top-[60.5svh] short:top-auto short:bottom-[84px] px-[clamp(18px,5vw,84px)] wide:right-auto wide:top-[max(16svh,104px)] low:top-[8svh] wide:pr-0';
  const head = 'display text-[clamp(1.8rem,max(3.3vw,4.8vmin),3.5rem)] leading-[1.06] tracking-[-0.012em] text-balance', small = 'mt-3 max-w-[34ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-pretty text-muted low:mt-2';
  return (
    <section id="noida" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early(4 * 88 + 85)}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <div ref={grip} role="slider" tabIndex={0} aria-label="The hour in Noida" aria-valuemin={0} aria-valuemax={24} aria-valuenow={12} data-cursor="Move the sun" onPointerDown={take} onPointerMove={pull} onPointerUp={() => letGo()} onPointerCancel={() => letGo()} onKeyDown={keys} className="group pointer-events-auto invisible absolute left-0 top-0 z-[3] cursor-grab touch-pan-y select-none outline-none! active:cursor-grabbing">
          <span ref={disc} aria-hidden="true" className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full" />
          <span aria-hidden="true" className="glass pill absolute! bottom-0 left-0 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap text-[17px] font-medium tabular-nums transition-[scale] duration-300 group-hover:scale-105 group-focus-visible:outline-2 group-focus-visible:outline-offset-3 group-focus-visible:outline-accent group-active:scale-95">
            <Nudge way={-1} /><span ref={clock} /><Nudge way={1} />
          </span>
        </div>
        <Sheet />
        <div className={at}><div data-tale className="pane opacity-0"><h2 aria-label="Noida" className="display text-[clamp(2.6rem,6.4vw,6rem)] leading-[1.02] tracking-[-0.02em] low:text-[2.6rem]"><Rising told text="Noida" /></h2><p data-rest className={small}>This is home, and a big part of who I am.</p></div></div>
        <div className={at}><p data-tale className="pane opacity-0 display max-w-[24ch] text-[clamp(1.5rem,max(2.3vw,3.4vmin),2.5rem)] leading-[1.16] tracking-[-0.01em] text-pretty low:max-w-[30ch]"><Rising text="Everything on this site was made here, somewhere between ambition and a very long list of small details." /></p></div>
        <div className={at}><p data-tale className={`pane opacity-0 ${head}`}><Rising text="The light changes." /></p></div>
        <div className={at}><div data-tale className="pane opacity-0"><p className={head}><Rising text="The place stays home." /></p><p data-rest className={small}>This is the light here right now.</p></div></div>
      </div>
    </section>
  );
}
/* A small arrow beside something that can be pushed that way. */
const Nudge = ({ way }) => <svg viewBox="0 0 6 10" className={`h-[9px] w-[6px] text-muted transition-transform duration-300 ${way < 0 ? 'group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={way < 0 ? 'M5 1 1 5l4 4' : 'm1 1 4 4-4 4'} /></svg>;

/* Principles: the arcade stands in the background canvas; the words stand inside its arches and move with them. */
const CROOKED = (() => { const a = Math.PI * (1 - 13.5 / 19); return [4 * BAY + 0.82 * Math.cos(a), CURVE + 0.82 * Math.sin(a)]; })();        // the stone that is a hair out of line
function Principles() {
  const root = useRef(null), stone = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const words = [...root.current.querySelectorAll('[data-rule]')], letters = words.map((n) => [...n.querySelectorAll('[data-word]')]), rest = words.map((n) => n.querySelector('[data-rest]')), when = [[0.5, -0.6, -0.35, 0.12, 0.28], ...RULES.map((r) => [r.at, ...r.say]), [CODA_AT, -0.32, -0.14, 0.42, 0.52]], was = words.map(() => null); let fit = '';
    const awake = nearby(ARCH_AT);
    const tick = (time) => {
      if (world.plain) setPlain(true);
      if (!awake(time)) return;
      const { x, cam, work, zoom } = world.arc, W = innerWidth, H = innerHeight, unit = standing(SECTIONS[ARCH_AT], W / H)[2] * H / 2;
      if (fit !== (fit = `${W} ${H}`)) { const s = root.current.style, crown = onScreen(ARCH_AT, 0, CURVE + SPAN_R, 0, W, H).foot; s.setProperty('--open', `${Math.round(unit * SPAN_R * 2)}px`); s.setProperty('--crown', `${Math.round(crown)}px`); s.setProperty('--laid', 1); s.setProperty('--bank', `${Math.round(W / 2 + (-1 + 0.29 - arcIn(0, W, H).cam) * unit)}px`); }
      words.forEach((n, k) => {
        const [at, a, b, d, e] = when[k], v = x - at, on = REDUCED ? +(v === 0) : clamp((v - a) / (b - a)), off = REDUCED ? 0 : ease(v, d, e), here = on > 0 && off < 1, home = k ? (k - 1) * BAY : arcIn(0, W, H).cam; if (!here && was[k] === false) return;
        was[k] = here; gsap.set(n, { opacity: here ? 1 - off : 0, pointerEvents: here ? 'inherit' : 'none', xPercent: k ? -50 : 0, x: world.plain ? 0 : (home - cam) * unit * (k && k <= RULES.length ? 0.82 : 1) + (k > RULES.length ? unit * 0.06 : 0), y: REDUCED ? 0 : -18 * off });
        const gap = 0.4 / Math.max(1, letters[k].length - 1); letters[k].forEach((w, m) => { const u = REDUCED ? on : ease(on, m * Math.min(0.14, gap), 0.6 + m * Math.min(0.14, gap)); gsap.set(w, { yPercent: 105 * (1 - u), rotation: 5 * (1 - u) }); });
        const u = REDUCED ? on : ease(on, 0.42, 1); if (rest[k]) gsap.set(rest[k], { opacity: u, y: REDUCED ? 0 : 14 * (1 - u) });
      });
      const loose = !world.plain && !REDUCED && work[4] > 0.44 && work[4] < 0.86 && world.put.v === 0; if (loose || stone.current.dataset.on) {
        const p = onScreen(ARCH_AT, ...inArc(...CROOKED, 0.08), W, H), size = Math.max(48, 0.2 * unit * zoom); stone.current.dataset.on = loose ? '1' : ''; gsap.set(stone.current, { autoAlpha: +loose, x: p.x - size / 2, y: p.foot - size / 2, width: size, height: size });
      }
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); gsap.killTweensOf(world.put); world.put.v = 0; };
  }, []);
  const fix = (e) => { const b = e.currentTarget.getBoundingClientRect(); ripple(b.left + b.width / 2, b.top + b.height / 2, 1.5); gsap.to(world.put, { v: 1, duration: 0.7, ease: 'back.out(2.4)', overwrite: true }); requestAnimationFrame(() => world.glance?.()); };      // you noticed. Most people will not
  const inside = 'clear absolute left-1/2 top-[calc(var(--crown)+var(--open)*0.27)] short:top-[calc(var(--crown)+var(--open)*0.2)] wide:top-[calc(var(--crown)+var(--open)*0.15)] low:top-[calc(var(--crown)+var(--open)*0.07)] w-[calc(var(--open)*0.8)] wide:w-[calc(var(--open)*0.86)] text-center', body = 'mx-auto mt-3 max-w-[36ch] text-[clamp(17px,calc(var(--open)*0.031),20px)] leading-normal text-balance text-soft wide:mt-4 low:mt-1.5 low:max-w-[37ch] low:text-[15px] low:leading-[1.36] short:mt-2 short:text-[16px] short:leading-[1.36]';
  const head = 'display mx-auto max-w-[14ch] text-[clamp(1.6rem,calc(var(--open)*0.1),3.4rem)] wide:text-[clamp(1.6rem,calc(var(--open)*0.082),3.4rem)] leading-[1.06] tracking-[-0.012em] text-balance short:text-[1.5rem] low:text-[1.5rem]';
  return (
    <section id="principles" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early(BEATS * 82 + 85)}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        {plain && <div aria-hidden="true" className="absolute bottom-0 left-1/2 top-[var(--crown)] w-[var(--open)] opacity-[var(--laid,0)] -translate-x-1/2 rounded-t-full border border-b-0 border-line" />}
        <div data-rule className="clear opacity-0 absolute left-[calc(var(--bank)+clamp(16px,3.4vw,56px))] right-[clamp(14px,5vw,84px)] top-[calc(var(--crown)+2svh)]">
          <h2 aria-label="Principles" className="display text-[clamp(2.4rem,6.4vw,6rem)] leading-[1.02] tracking-[-0.02em] low:text-[2.6rem]"><Rising told text="Principles" /></h2>
          <p data-rest className="mt-3 max-w-[30ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-pretty text-soft wide:mt-4">{CREED}</p>
        </div>
        {RULES.map(({ title, text }) => <div key={title} data-rule className={`opacity-0 ${inside}`}><h3 aria-label={title.replace('\n', ' ')} className={head}>{title.split('\n').map((line) => <span key={line} className="block"><Rising told text={line} /> </span>)}</h3><p data-rest className={body}>{text}</p></div>)}
        <div data-rule className={`opacity-0 ${inside}`}><p className={`${head} mt-[calc(var(--open)*0.07)]`}><Rising text={CODA} /></p></div>
        <button ref={stone} type="button" onClick={fix} data-cursor="Put it right" aria-label="Put the loose stone right" className="invisible pointer-events-auto absolute left-0 top-0 rounded-[14px]" />
      </div>
    </section>
  );
}
/* Where to next: the words stand in the sky over the map, on a pane of glass; the big ones stand on the map itself. At the end the globe can be spun. */
const TOLD = NEXT.slice(0, -1), BETWEEN = TOLD.slice(1).map((n, k) => [TOLD[k].say[2], n.say[1]]);      // when the pane goes from one to the next
function Next() {
  const root = useRef(null), ball = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const told = stories(root.current), last = root.current.querySelector('[data-last]'), letters = [...last.querySelectorAll('[data-word]')], hand = world.globe, spin = ball.current; let from = 0, when = 0, grip = '', hint = false;
    const awake = nearby(WORLD_AT);
    const tick = (time) => {
      if (world.plain || world.lost) setPlain(true);
      if (!awake(time)) return;
      const { x, curl, at, top, off } = world.map, W = innerWidth, H = innerHeight, k = BETWEEN.findIndex(([, b]) => x < b), turn = k < 0 ? { a: TOLD.length - 2, b: TOLD.length - 1, go: 1 } : { a: k, b: k + 1, go: clamp((x - BETWEEN[k][0]) / (BETWEEN[k][1] - BETWEEN[k][0])) }, [, , c, d] = TOLD.at(-1).say;
      told.show(turn, REDUCED ? 1 : ease(world.section, WORLD_AT - 0.12, WORLD_AT) * ease(x, -0.15, 0.15), REDUCED ? +(x > d) : ease(x, c, d));
      const [a, b] = NEXT.at(-1).say, on = REDUCED ? +(x > a) : clamp((x - a) / (b - a)), out = REDUCED ? 0 : ease(world.section - WORLD_AT, 0.02, 0.2); gsap.set(last, { opacity: on > 0 ? 1 - out : 0, y: -20 * out });
      letters.forEach((n, m) => { const u = REDUCED ? on : ease(on, m * 0.08, 0.5 + m * 0.08); gsap.set(n, { yPercent: 105 * (1 - u), rotation: 5 * (1 - u) }); });
      const open = !REDUCED && !world.plain && !world.lost && curl > 0.99 && x > 7.7 && off <= 0, r = open ? top * H / 2 : 0, o = open ? onScreen(WORLD_AT, at[0], at[1], 0, W, H) : null, next = open ? `${o.x} ${o.foot} ${r}` : '';
      if (open && !FINE && !hint && Math.abs(world.wind) < 0.4) { hint = 'on'; world.say?.('Swipe to spin'); } else if (!open && hint === 'on') { hint = 'told'; world.say?.(''); }
      if (next !== grip) { grip = next; gsap.set(spin, open ? { display: 'block', x: o.x - r, y: o.foot - r, width: r * 2, height: r * 2 } : { display: 'none' }); if (!open) hand.held = false; }
    };
    // the hand: the globe follows it, and keeps turning when it lets go
    const take = (e) => { if (e.button) return; hand.held = true; hand.v = 0; from = e.clientX; when = performance.now(); spin.setPointerCapture?.(e.pointerId); };
    const pull = (e) => { if (!hand.held) return; const now = performance.now(), by = (e.clientX - from) / (spin.offsetWidth / 2); hand.dx += by; hand.v = mix(hand.v, clamp(by / Math.max(0.008, (now - when) / 1000), -9, 9), 0.4); from = e.clientX; when = now; if (Math.abs(by) > 0.004 && spin.dataset.cursor) delete spin.dataset.cursor; };
    const loose = () => { if (!hand.held) return; hand.held = false; if (performance.now() - when > 90) hand.v = 0; };
    const hears = [['pointerdown', take], ['pointermove', pull], ['pointerup', loose], ['pointercancel', loose]]; hears.forEach(([n, f]) => spin.addEventListener(n, f)); gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); told.stop(); hears.forEach(([n, f]) => spin.removeEventListener(n, f)); Object.assign(hand, { held: false, dx: 0, v: 0 }); };
  }, []);
  const sky = 'absolute inset-x-0 z-[2] top-[7svh] short:top-[4svh] px-[clamp(18px,5vw,84px)] wide:right-auto wide:top-[max(13svh,100px)] low:top-[7svh] wide:pr-0', big = 'display max-w-[24ch] text-[clamp(1.5rem,max(2.5vw,3.7vmin),2.75rem)] leading-[1.12] tracking-[-0.012em] text-pretty short:text-[1.4rem] low:max-w-[30ch] low:text-[1.45rem]';
  const small = 'mt-3 max-w-[40ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-pretty text-muted short:mt-2 short:text-[16px] short:leading-[1.36] low:mt-1.5 low:max-w-[46ch] low:text-[16px] low:leading-[1.36]', end = NEXT.at(-1);
  return (
    <section id="next" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early(NEXTS * 80 + 85)}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <div ref={ball} aria-hidden="true" data-cursor="Drag to spin" className="pointer-events-auto absolute left-0 top-0 hidden cursor-grab touch-pan-y select-none rounded-full active:cursor-grabbing" />
        <Sheet />
        {TOLD.map(({ big: first, rest, after, huge }, k) => (
          <div key={first} className={sky}><div data-tale className="pane opacity-0">
            {k ? <p className={huge ? 'display text-[clamp(2.1rem,max(4.4vw,6.4vmin),4.6rem)] leading-[1.04] tracking-[-0.018em] low:text-[2.1rem]' : big}><Rising text={first} />{after && <span className={plain ? '' : 'sr-only'}>{after}</span>}</p>
              : <><h2 aria-label="Where to next" className="display text-[clamp(2.4rem,6.4vw,6rem)] leading-[1.02] tracking-[-0.02em] low:text-[2.3rem]"><Rising told text="Where to next" /></h2><p data-rest className={small}>{first}</p></>}
            {rest && <p data-rest className={small}>{rest}</p>}
          </div></div>
        ))}
        <div data-last className="clear opacity-0 absolute inset-x-0 top-[64svh] px-[clamp(18px,5vw,84px)] wide:bottom-0 wide:right-auto wide:top-0 wide:flex wide:w-[54vw] wide:flex-col wide:justify-center">
          <p className="display text-[clamp(2.1rem,max(5vw,7vmin),5rem)] leading-[1.04] tracking-[-0.018em] low:text-[2.3rem]"><Rising text={end.big} /> <span className="block text-accent"><Rising text={end.last} /></span></p>
        </div>
      </div>
    </section>
  );
}

/* Contact: he stands at home, and the two of you look up. The sky turns around his star; the dust draws a second one for you, and the lines from both to the three links.
   You write your name under your star and the dust writes it with you. Pressing a link sends a hello along the lines, and copies it for you. The name stays on the visitor's own screen. */
const AGAIN = 'Once more?';
function Contact() {
  const root = useRef(null), field = useRef(null), typed = useRef(''), [name, setName] = useState(''), [copied, setCopied] = useState(false), [plain, setPlain] = useState(false);
  typed.current = name;
  useEffect(() => {
    const el = root.current, one = (q) => el.querySelector(q), all = (q) => [...el.querySelectorAll(q)], [title, lead, note, him, you, caret, bye, privacy] = ['title', 'lead', 'note', 'him', 'you', 'caret', 'bye', 'privacy'].map((n) => one(`[data-${n}]`)), rows = all('[data-row]'), icons = all('[data-icon]'), points = all('[data-star]'), threads = all('[data-thread]'), [rings, ground] = [one('[data-rings]'), one('[data-ground]')];
    const e = world.end, words = new Map([title, lead].map((n) => [n, [...n.querySelectorAll('[data-word]')]])), drift = [0, 0], up = sits(), reach = { d: threads.map(() => '') };
    let was = 0, wrote = null, on = null, since = 0, said = '', calm = 0, ring = 0, turn = 0, sending = false, asked = false;
    const show = (n, a, b, from) => { const v = ease(e.x, a, b); gsap.set(n, { [n === note ? 'autoAlpha' : 'opacity']: v, y: REDUCED ? 0 : from * (1 - v) }); };
    const rise = (n, a, b) => { const k = REDUCED ? +(e.x > a) : clamp((e.x - a) / (b - a)), list = words.get(n), gap = 0.4 / list.length; gsap.set(n, { opacity: k > 0 ? 1 : 0 }); list.forEach((w, m) => { const u = REDUCED ? k : ease(k, m * gap, 0.6 + m * gap); gsap.set(w, { yPercent: 105 * (1 - u), rotation: 5 * (1 - u) }); }); };
    const place = (n, x, y, more = '') => { n.style.cssText = `left:${x}px;top:${y}px;${more}`; }, around = (n) => { const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width / 2, b.height / 2]; };
    const awake = nearby(SECTIONS.length - 1, 1.05);
    const tick = (time) => {
      if (world.plain) setPlain(true);
      const dt = Math.min(0.1, time - was), { x } = e; was = time; if (!awake(time)) return;
      const W = innerWidth, H = el.offsetHeight, A = W / H, tall = A < 0.9, low = !FINE && A > 1.75, snug = tall && H <= 740, side = clamp(W * 0.05, 18, 84), word = typed.current, wide = Math.max(1, widthOf(word));
      const head = tall ? Math.max(H * 0.06, 26) : H * (low ? 0.1 : 0.17), under = head + title.offsetHeight + (tall ? 8 : low ? 4 : 14), sky = under + lead.offsetHeight, hill = H * (tall ? (snug ? 0.82 : 0.83) : low ? 0.86 : 0.875); e.hill = [W * (low ? 0.82 : 0.5), hill, tall ? Math.min(W * 1.3, H * 0.8) : Math.max(W * 0.6, H * 0.85)];
      // where the five stars are: he in the middle of the sky, you low on the left, the links on the other side of him. Your star wanders with the pointer until it has a name
      const gap = tall || low ? 26 : 38, icon = tall ? (snug ? 26 : 31) : low ? 24 : clamp(W * 0.029, 30, 46), size = tall ? Math.min(clamp(H * 0.062, 38, 54), (W - side * 2) / wide) : Math.min(clamp(W * 0.056, 40, 92), W * 0.3 / wide), at = (v) => mix(sky, hill, v);
      const put = tall ? [[W * 0.5, at(0.455)], [side + 18, at(0.565)], [W * 0.19, at(0.21)], [W * 0.52, at(snug ? 0.18 : 0.165)], [W * 0.83, at(0.245)]] : low ? [[W * 0.5, H * 0.4], [side + 18, H * 0.47], [W * 0.64, H * 0.24], [W * 0.78, H * 0.5], [W * 0.91, H * 0.24]] : [[W * 0.5, H * 0.42], [side + 30, H * 0.525], [W * 0.665, H * 0.235], [W * 0.785, H * 0.5], [W * 0.915, H * 0.27]];
      const free = REDUCED || word ? 0 : 1, near = FINE && world.seen ? [world.x / W - 0.5, world.y / H - 0.5] : [0.12 * Math.sin(time * 0.5), 0.12 * Math.cos(time * 0.37)], slow = 1 - Math.exp(-dt * 2.4); drift.forEach((v, n) => { drift[n] = REDUCED ? 0 : mix(v, near[n], slow); }); e.free = mix(e.free ?? free, free, slow);
      const lit = [ease(x, 1.2, 1.5), ease(x, 1.5, 2.1), ...rows.map((_, n) => ease(x, arrives(n) - 0.25, arrives(n) + 0.3))], wides = [tall ? 26 : 44, tall ? 20 : 32, icon, icon, icon];
      e.stars = put.map(([px, py], n) => [px + drift[0] * (n === 1 ? mix(-21, 60, e.free) : -16 - 5 * n), py + drift[1] * (n === 1 ? mix(-16, 46, e.free) : -12 - 4 * n), wides[n] * (n < 2 && !REDUCED ? 1 + 0.12 * Math.sin(time * 1.7 + n * 2) : 1), lit[n] * (e.over === n - 2 ? 1.4 : 1)]);
      const [a, b, ...links] = e.stars; e.hers = [side, b[1] + gap + size * 0.74, size];
      [a, b].forEach(([px, py, , v], n) => points[n].setAttribute('transform', `translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${((tall ? 0.72 : low ? 0.82 : 1.05) * (n ? 0.7 : 1) * v * (REDUCED ? 1 : 1 + 0.1 * Math.sin(time * 2.1 + n * 2))).toFixed(3)})`));
      [b, ...links].forEach(([px, py, , v], n) => { const l = Math.hypot(px - a[0], py - a[1]), from = (tall ? 26 : 40) / l, to = mix(from, 1 - (n ? icon * 1.35 : tall ? 20 : 30) / l, clamp(v)), way = v > 0.01 ? `M${mix(a[0], px, from).toFixed(1)} ${mix(a[1], py, from).toFixed(1)}L${mix(a[0], px, to).toFixed(1)} ${mix(a[1], py, to).toFixed(1)}` : ''; if (way !== reach.d[n]) { reach.d[n] = way; threads[n].setAttribute('d', way); } threads[n].style.opacity = e.over === n - 1 ? 0.9 : 0.38; });
      if (world.plain) { const v = ease(x, -0.4, 1), [cx, , round] = e.hill; rings.setAttribute('transform', `translate(${W / 2} ${H * 0.42}) rotate(${REDUCED ? 0 : time * 0.5})`); rings.style.opacity = v; for (const [n, t] of [['cx', cx], ['cy', hill + round + (1 - v) * (H - hill)], ['r', round]]) ground.setAttribute(n, t); }      // without 3D the hill and a few turning stars are drawn like the lines
      // the words
      place(title, side, head); place(lead, side, under, tall ? `right:${side}px` : `width:${W * (low ? 0.4 : 0.33)}px`); place(note, side - (tall ? 6 : 4), put[1][1] + gap + size * (tall ? 1.16 : 1.2)); if (!tall) bye.style.cssText = `right:${side}px;top:${H * 0.68}px;text-align:right`;
      if (privacy) { privacy.style.cssText = tall ? `right:${side}px;top:${hill + 10}px` : `left:${side}px;bottom:18px`; privacy.style.opacity = ease(x, 3.45, 3.7); privacy.style.pointerEvents = x > 3.6 ? 'auto' : 'none'; }      // only there when visits are counted (vite.config.js)
      place(him, a[0], a[1] + (tall ? 20 : 30), `opacity:${ease(x, 1.4, 1.7)}`); place(you, e.hers[0], e.hers[1] - up * size, `font-size:${size}px;width:${tall ? W - side * 2 : Math.max(W * 0.2, wide * size + 20)}px;pointer-events:${x > 2.2 ? 'auto' : 'none'};opacity:${+(x > 1.4)}`); caret.style.left = `${(word ? widthOf(word) + 0.05 : 0.02) * size}px`; caret.style.opacity = ease(x, 2.2, 2.4);
      rise(title, 1.95, 2.35); rise(lead, 2.02, 2.45); show(note, 2.65, 3, 12); show(bye, 3.45, 3.7, 0); e.calm = around(title).map((v, n) => { const l = around(lead), [lo, hi] = [n % 2 ? around(title)[1] - around(title)[3] : side, n % 2 ? l[1] + l[3] : Math.max(l[0] + l[2], side)]; return n < 2 ? (lo + hi) / 2 : (hi - lo) / 2; }); e.quiet = x > 2.6 ? around(note) : null;
      rows.forEach((n, i) => { const v = ease(x, arrives(i), arrives(i) + 0.3); place(n, links[i][0], links[i][1], `--i:${icon * 1.36}px;pointer-events:${v > 0.5 ? 'auto' : 'none'}`); gsap.set(n, { opacity: v, scale: REDUCED ? 1 : mix(0.3, 1, v), xPercent: -50, y: -icons[i].offsetTop - icons[i].offsetHeight / 2 }); });
      // your name, and what he says to it
      if (e.names && (wrote !== word || on !== e.names)) { if (word && wrote != null) e.hop = 1; wrote = word; on = e.names; since = time; e.names.write(word, performance.now() / 1000).catch(() => {}); } e.hop = Math.max(0, e.hop - dt * 4);
      if (word.trim() && said !== word && time - since > 1.1) { said = word; const part = greeting(); if (!tall && !low) world.say?.(`${part}, ${word.trim()}${part === 'Up late' ? '?' : ''}`); }
      if (x < LAST - 0.1) calm = time; if (!asked && !word && time - calm > 5) { asked = true; world.say?.(AGAIN); }      // nothing comes after this, so he offers the way back
      // the dust goes to the link you point at, and now and then to one of them by itself
      if (!e.sent && sending && !FINE) aim(-1); sending = e.sent > 0; if (x < LAST - 0.1 || e.over >= 0) ring = time + 5; else if (time > ring + 2.2) { ring = time + 5; turn = (turn + 1) % rows.length; }
      const n = e.over >= 0 ? e.over : time > ring ? turn : -1; if (!e.sent) world.call = n < 0 || world.section < SECTIONS.length - 1.02 ? null : { el: icons[n], power: e.over >= 0 ? 1 : 0.75 }; e.look = e.over >= 0 ? around(icons[e.over]).slice(0, 2) : null;
    };
    const aim = (n) => { e.over = n; el.dataset.over = n; rows.forEach((v, i) => { v.dataset.dim = n >= 0 && n !== i ? '1' : ''; }); }, rowOf = (v) => rows.indexOf(v.target.closest?.('[data-row]'));
    const point = (v) => { if (v.pointerType !== 'touch') aim(rowOf(v)); }, press = (v) => { const n = rowOf(v); if (n < 0) return; aim(n); world.call = { el: icons[n], power: 1 }; if (!e.sent) e.sent = 0.001; }, leave = () => aim(-1);
    const focus = (v) => { const n = rowOf(v); aim(n); if (v.target.matches(':focus-visible') && e.x < (n < 0 ? 2.3 : LAST - 0.1)) world.go('contact', true); };
    const key = (v) => { if (v.key.length === 1 && /\p{L}/u.test(v.key) && !v.ctrlKey && !v.metaKey && !v.altKey && world.section > SECTIONS.length - 1.2 && e.x > 2.4 && !v.target.closest?.('input, textarea')) field.current?.focus({ preventScroll: true }); };      // with a keyboard you can just start typing
    const hears = [['pointerover', point], ['click', press], ['pointerleave', leave], ['focusin', focus], ['focusout', leave]]; hears.forEach(([n, f]) => el.addEventListener(n, f, { passive: true })); if (FINE) addEventListener('keydown', key); gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); removeEventListener('keydown', key); hears.forEach(([n, f]) => el.removeEventListener(n, f)); world.call = null; Object.assign(e, { over: -1, hill: null, stars: [], hers: null, quiet: null, calm: null, look: null, sent: 0 }); };
  }, []);
  const word = name.trim(), hello = `Hello Tarun, I’m ${word}.`;
  const copy = () => {
    if (!word) return;
    const was = document.activeElement, box = Object.assign(document.createElement('textarea'), { value: hello, readOnly: true }); box.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(box); box.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed here */ } box.remove(); was?.focus?.({ preventScroll: true });      // this way also works where the newer one is blocked
    if (ok) setCopied(true); else navigator.clipboard?.writeText(hello).then(() => setCopied(true)).catch(() => {});
  };
  return (
    <section id="contact" data-section {...LEAD} tabIndex={-1} className={`relative outline-none ${REDUCED ? '' : 'pointer-events-none'}`} style={early(LAST * 76 + 100)}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible text-accent">
          <defs><radialGradient id="star-glow"><stop stopColor="currentColor" stopOpacity="0.6" /><stop offset="0.35" stopColor="currentColor" stopOpacity="0.18" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></radialGradient></defs>
          <g fill="none" stroke="currentColor" className={plain ? '' : 'hidden'}><g data-rings>{Array.from({ length: 26 }, (_, n) => <circle key={n} r={90 + n * 31} pathLength="100" strokeDasharray={`${(3 + chance(n) * 15).toFixed(1)} 100`} strokeLinecap="round" strokeWidth={(0.8 + chance(n, 2)).toFixed(2)} opacity={(0.2 + 0.3 * chance(n, 3)).toFixed(2)} transform={`rotate(${n * 137.5})`} />)}</g><circle data-ground className="fill-surface" strokeWidth="2.5" /></g>
          <g fill="none" stroke="currentColor" strokeWidth="1.4">{[0, 1, 2, 3].map((n) => <path key={n} data-thread className="transition-opacity duration-300" />)}</g>
          {[0, 1].map((n) => <g key={n} data-star transform="scale(0)"><circle r="46" fill="url(#star-glow)" /><path d="M0-34C2.4-9 9-2.4 34 0C9 2.4 2.4 9 0 34C-2.4 9-9 2.4-34 0C-9-2.4-2.4-9 0-34Z" className="fill-ink" /></g>)}
        </svg>
        <h2 data-title aria-label="Contact me" className="display opacity-0 absolute m-0 text-[clamp(2.2rem,max(3.5vw,5.6vmin),3.7rem)] leading-none tracking-[-0.02em]"><Rising told text="Contact me" /></h2>
        <p data-lead className="clear opacity-0 absolute m-0 max-w-[36ch] text-[clamp(17px,max(1.4vw,2.4vmin),22px)] leading-normal text-pretty text-soft low:text-[16px] low:leading-[1.36]"><Rising text="If something here made you curious, you’re always welcome to reach out." /></p>
        <p data-him aria-hidden="true" className="display clear pointer-events-none absolute m-0 -translate-x-1/2 text-[clamp(1.5rem,max(2.3vw,3.4vmin),2.6rem)] leading-none opacity-0">Tarun</p>
        <div data-you className="display absolute leading-none">
          <input id="your-name" ref={field} value={name} onChange={(e) => { setName(e.target.value.replace(/\s+/g, ' ').trimStart().slice(0, 14)); setCopied(false); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} aria-label="Your name" maxLength={14} autoComplete="off" autoCapitalize="words" spellCheck="false" enterKeyHint="done" data-cursor={name ? undefined : 'Type your name'} className={`peer block h-[1.2em] w-full rounded-none border-0 bg-transparent p-0 leading-none caret-accent outline-none [font:inherit] ${plain ? '' : 'text-transparent'}`} />
          <i data-caret aria-hidden="true" className="blink pointer-events-none absolute top-[0.12em] h-[0.78em] w-[max(3px,0.02em)] bg-accent opacity-0 peer-focus:hidden" />
        </div>
        <label data-note htmlFor="your-name" className="glass pane pointer-events-auto invisible absolute! m-0! block cursor-text snug:py-2!">
          <span className={`display block text-[clamp(1.3rem,max(1.9vw,3vmin),2.1rem)] leading-tight transition-colors duration-300 snug:hidden low:hidden ${name ? 'text-ink' : 'text-muted'}`}>Hello Tarun, I’m {word ? `${word}.` : '…'}</span>
          <span aria-live="polite" className="mt-1.5 block font-sans text-[16px] leading-snug text-accent wide:mt-2 wide:text-[clamp(16px,1.25vw,19px)] low:mt-0! snug:mt-0!">{copied ? 'Copied. Paste it there.' : word ? 'Press a star and it is copied for you.' : 'Type your name.'}</span>
        </label>
        <ul data-links>
          {REACH.map(([title, url, about, icon]) => (
            <li key={title} data-row className="reach absolute opacity-0">
              <a href={url} target="_blank" rel="noreferrer" onClick={copy} data-hug className="relative flex flex-col-reverse items-center gap-2 rounded-[24px] p-2.5 wide:flex-col wide:gap-3">
                <img data-icon src={icon} alt="" width="104" height="104" loading="lazy" draggable="false" className="size-[var(--i)] max-w-none object-contain" />
                <span data-word className="clear text-[16px] leading-snug text-ink wide:text-[17px]">{title}</span><span className="sr-only">, {about}</span>
              </a>
            </li>
          ))}
        </ul>
        {__PRIVACY__ && <a data-privacy href="/privacy.html" className="clear opacity-0 absolute grid h-11 min-w-11 place-items-center text-[16px] text-ink underline underline-offset-4">Privacy</a>}
        <p data-bye className="clear opacity-0 absolute m-0 hidden text-[clamp(16px,max(1.25vw,2.3vmin),20px)] leading-normal text-balance wide:block wide:whitespace-nowrap low:hidden">
          <span data-say className="block">Every meaningful connection starts with a simple hello.</span>{REACH.map(([title, , about], n) => <span key={title} data-about={n} aria-hidden="true" className="absolute inset-x-0 top-0 block">{about}</span>)}
        </p>
      </div>
    </section>
  );
}


function Clock() {
  const read = () => new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date());
  const [t, set] = useState(read);
  useEffect(() => { const n = setInterval(() => set(read()), 10000); return () => clearInterval(n); }, []);
  return t;
}

/* Scroll position in sections: holds in the middle of each, moves across each border. */
/* From screens of scrolling to where that is in a section: pairs of [screens, place], and a straight walk from one to the next. */
const paced = (p, keys) => { const k = keys.findIndex(([at]) => at > p); return !k ? keys[0][1] : k < 0 ? keys.at(-1)[1] : mix(keys[k - 1][1], keys[k][1], (p - keys[k - 1][0]) / (keys[k][0] - keys[k - 1][0])); };
/* Follows the scroll. Nothing is left halfway: when the scroll stops between two of n stops, it goes on to the nearest. */
const settled = (was, at, n, still, ms) => {
  const border = Math.round(at), near = at - border, stop = still > 0.18, to = stop && border > 0 && border < n && Math.abs(near) < TURN ? border + (near < 0 ? -TURN : TURN) : at;
  return Math.abs(to - was) > 1.6 ? to : mix(was, to, 1 - Math.exp(-Math.min(ms, 60) / 1000 * (stop ? 5 : 13)));
};
/* The same for stops that are not evenly spread: [from, to] is where it may stand still. Between two of them it goes on to the nearest edge. */
const rested = (was, at, rests, still, ms) => {
  const stop = still > 0.18, to = !stop || rests.some(([a, b]) => at >= a && at <= b) ? at : rests.flat().reduce((a, b) => (Math.abs(b - at) < Math.abs(a - at) ? b : a));
  return Math.abs(to - was) > 1.6 ? to : mix(was, to, 1 - Math.exp(-Math.min(ms, 60) / 1000 * (stop ? 4 : 13)));
};
function useJourney() {
  useEffect(() => {
    const lenis = REDUCED ? null : new Lenis({ lerp: 0.11 });
    const raf = (t) => lenis?.raf(t * 1000);
    if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0); }

    const els = [...document.querySelectorAll('[data-section]')];
    let tops = [], end = 0, screen = '', place = null;
    // where you are, as a section and how far through it. It is kept when the window changes, a phone is turned, or the page is loaded again
    const length = (i) => (tops[i + 1] ?? end - innerHeight) - tops[i], stay = (to) => { if (lenis) { lenis.resize(); lenis.scrollTo(to, { immediate: true, force: true }); } else scrollTo({ top: to, behavior: 'instant' }); };
    const measure = () => {
      const was = end; tops = els.map((e) => e.getBoundingClientRect().top + scrollY + ('lead' in e.dataset ? e.firstElementChild.offsetHeight : 0)); end = document.documentElement.scrollHeight; screen = `${innerWidth} ${innerHeight}`;
      if (was && place && Math.abs(end - was) > 2) stay(tops[place[0]] + place[1] * length(place[0]));
    };
    const read = (_, ms = 16) => {
      const y = scrollY, vh = innerHeight;
      let s = 0;
      for (let i = 1; i < tops.length; i++) s += clamp((y + vh * 0.95 - tops[i]) / (vh * 0.8));
      world.section = s; if (screen === `${innerWidth} ${innerHeight}`) { const i = Math.max(0, tops.findLastIndex((t) => t <= y + 1)); place = [i, (y - tops[i]) / length(i)]; }
      const n = Math.round(s), from = n ? tops[n] - vh * 0.35 : 0, to = (tops[n + 1] ?? end) - vh * 0.75;
      world.inside = clamp((y - from) / (to - from));
      if (n === els.length - 1) world.inside = clamp((y - from) / (end - vh - from));
      const now = els.findIndex((e) => e.id === 'now'), n1 = world.now;
      if (REDUCED) { const x = (y - tops[now] + vh * 0.12) / (tops[now + 1] - tops[now] - vh * 0.85) * NOW.length; world.step = NOW.reduce((sum, _, k) => sum + (k && x > k ? 1 : 0), 0); }
      else {                                         // in screens of scrolling: first the ring, then one verb after the other, then everything unrolls. Nothing is ever left halfway: when you stop between two verbs it goes to the nearest
        const p = (y - tops[now]) / vh + 0.15, end1 = (tops[now + 1] - tops[now]) / vh - 0.8, x = clamp((p - RING) / (end1 - 0.3 - RING) * NOW.length, 0, NOW.length), dt = Math.min(ms, 60) / 1000;
        n1.still = Math.abs(world.wind) < 0.012 ? n1.still + dt : 0;
        const between = Math.round(x), near = x - between, stop = n1.still > 0.18, tilt = ease(p, 0.2, RING - 0.1);
        const goX = stop && between > 0 && between < NOW.length && Math.abs(near) < CHANGE ? between + (near < 0 ? -CHANGE : CHANGE) : x, goG = stop ? Math.round(tilt) : tilt, far = Math.abs(goX - n1.x) > 1.4, by = 1 - Math.exp(-dt * (stop ? 5 : 13));
        n1.x = far ? goX : mix(n1.x, goX, by); n1.g = far ? goG : mix(n1.g, goG, by); if (Math.abs(n1.g - goG) < 5e-4) n1.g = goG;
        n1.un = ease(p, end1 - 0.22, end1 + 0.5); n1.line = clamp((s - 0.7) / 0.3) + n1.g + n1.x + clamp((p - end1 + 0.3) / 0.3);
        world.step = NOW.reduce((sum, _, k) => { const v = clamp((n1.x - k + CHANGE) / (CHANGE * 2)); return k ? sum + v * v * (3 - 2 * v) : 0; }, 0);
      }
      const m = els.findIndex((e) => e.id === 'energy'), at = REDUCED ? [0.3, 1.2, 1.8, 2.95, 2.95][Math.floor(clamp((y - tops[m] + vh * 0.12) / (tops[m + 1] - tops[m] - vh * 0.85)) * 4)] : paced((y - tops[m]) / vh + 0.15, PACE), gone = 1 - ease(at, 1.88, 2.1);
      world.mood = { x: at, loud: ease(at, 0.62, 1) * gone, noise: ease(at, 1.85, 2.1) * (1 - ease(at, 2.35, 2.6)), calm: ease(at, 2.35, 2.7), twist: ease(at, 0.36, 0.62), lit: [0, 1, 2].map((k) => ease(at, 0.05 + k * 0.05, 0.1 + k * 0.05) * gone), edge: REDUCED ? 0 : ease(s, 2.06, 2.74) };
      const f = els.findIndex((e) => e.id === 'photos'), roll = (y - tops[f] + vh * 0.12) / (tops[f + 1] - tops[f] - vh * 0.85) * PHOTOS.length;
      world.roll = REDUCED ? clamp(Math.floor(roll), 0, PHOTOS.length - 1) + 0.5 : settled(world.roll, clamp(roll, -2, PHOTOS.length + 0.4), PHOTOS.length, n1.still, ms);
      const j = els.findIndex((e) => e.id === 'journey'), way = (y - tops[j] + vh * 0.12) / (tops[j + 1] - tops[j] - vh * 0.85) * (YEARS.length + 1), at5 = REDUCED ? clamp(Math.floor(way), 0, YEARS.length) + 0.5 : settled(world.trip.x, clamp(way, -3, YEARS.length + 3), YEARS.length + 1, n1.still, ms);
      const d = YEARS.reduce((sum, _, k) => sum + ease(at5, k + 0.58, k + 1.42), 0);
      world.trip = { x: at5, d, bend: 0.01925 * Math.cos(Math.PI * Math.min(d, YEARS.length - 1)), edge: ease(d, YEARS.length - 0.8, YEARS.length), front: 0 };
      world.trip.front = mix(mix(-1, 0.35, world.trip.edge), 1.5, ease(at5, YEARS.length + 0.5, YEARS.length + 1));
      const o = els.findIndex((e) => e.id === 'noida'), far2 = (y - tops[o] + vh * 0.12) / (tops[o + 1] - tops[o] - vh * 0.85) * 4;
      world.city = dayIn(REDUCED ? clamp(Math.floor(far2), 0, 3) + 0.5 : settled(world.city.x, clamp(far2, -1, 5), 4, n1.still, ms), innerWidth, vh);
      const q = els.findIndex((e) => e.id === 'principles'), far3 = (y - tops[q] + vh * 0.12) / (tops[q + 1] - tops[q] - vh * 0.85) * BEATS, stops = [0.5, ...RULES.map((r) => r.at), CODA_AT], was = world.arc.gx, pace = world.arc.pace;
      world.arc = arcIn(REDUCED ? stops.reduce((a, b) => (Math.abs(b - far3) < Math.abs(a - far3) ? b : a)) : rested(world.arc.x, clamp(far3, -1, BEATS + 0.5), world.plain ? ARC_RESTS.filter((_, n) => Math.abs(n - RULES.length - 1.5) > 1) : ARC_RESTS, n1.still, ms), innerWidth, vh); world.arc.pace = REDUCED ? 0 : mix(pace, clamp((world.arc.gx - was) * 30, -1.5, 1.5), 0.2);
      if (!REDUCED) {                                // the camera leans a little with the pointer, and never stands quite still
        const now2 = performance.now() / 1000, by3 = 1 - Math.exp(-Math.min(ms, 60) / 1000 * 3), to = FINE && world.seen ? [(world.x / innerWidth - 0.5) * -0.17, (world.y / vh - 0.5) * 0.09] : [0.05 * Math.sin(now2 * 0.31), 0.02 * Math.sin(now2 * 0.23)], there = 1 - ease(Math.abs(s - ARCH_AT), 0, 0.5);
        world.put.lean = world.put.lean.map((v, n) => mix(v, to[n], by3)); world.arc.yaw += world.put.lean[0] * there; world.arc.pitch += world.put.lean[1] * there; if (world.arc.x < RULES[4].at - 0.95) world.put.v = 0;
      }
      const u = els.findIndex((e) => e.id === 'next'), far4 = (y - tops[u] + vh * 0.12) / (tops[u + 1] - tops[u] - vh * 0.85) * NEXTS, rests = [0.45, 1.56, 2.6, 3.62, 4.16, 4.66, 5.4, 6.3, 8.4], old = world.map;
      world.map = { ...mapIn(REDUCED ? rests.reduce((a, b) => (Math.abs(b - far4) < Math.abs(a - far4) ? b : a)) : rested(old.x, clamp(far4, -1, NEXTS + 0.5), MAP_RESTS, n1.still, ms), innerWidth, vh), fold: REDUCED ? 0 : 0.34 * (1 - ease(s, WORLD_AT - 0.42, WORLD_AT + 0.02)), spin: old.spin }; if (s > WORLD_AT) sink(world.map, world.end.x, innerWidth, vh);
      world.map.pace = REDUCED ? 0 : mix(old.pace, clamp((world.map.walk - old.walk) * 160, -1.5, 1.5), 0.2);
      const v = els.length - 1, far5 = (y - tops[v] + vh * 0.12) / Math.max(1, end - vh - tops[v] + vh * 0.12) * LAST;
      world.end.x = REDUCED ? (far5 < 0.5 ? 0 : LAST) : rested(world.end.x, clamp(far5, -1, LAST), END_RESTS, n1.still, ms);
      world.wind = mix(world.wind, lenis ? clamp(lenis.velocity / 60, -1, 1) : 0, 0.12);
    };
    const st = ScrollTrigger.create({ start: 0, end: 'max', onRefresh: measure });
    ScrollTrigger.clearScrollMemory('manual'); measure();
    const arrive = () => {
      let last = null; try { last = JSON.parse(sessionStorage.getItem('was-at')); } catch { /* private window */ }
      const id = location.hash.slice(1), i = els.findIndex((e) => e.id === id), back = performance.getEntriesByType('navigation')[0]?.type !== 'navigate' && last;
      if (back) { if (last[0] || last[1] > 0.01) stay(tops[last[0]] + last[1] * length(last[0])); } else if (i > 0 && !ALWAYS) stay(id === 'contact' ? end - innerHeight : tops[i]);
    };
    let began = false; const settle = () => { if (!began) arrive(); }, leave = () => { try { if (place) sessionStorage.setItem('was-at', JSON.stringify(place)); } catch { /* private window */ } }, back = (e) => {                      // the browser's back and forward: to where you were, not only to the top of that section
      if (world.opened || world.skip) { world.skip = false; return; }
      const was = e.state?.place, id = location.hash.slice(1); if (was) { measure(); travel(tops[was[0]] + was[1] * length(was[0])); } else world.go(id || 'home', false, false, true);
    };
    const travel = (to, duration) => { const far = Math.abs(to - scrollY) / innerHeight; if (lenis) lenis.scrollTo(to, { duration: duration || clamp(0.9 + far * 0.09, 1, 2.4), easing: (t) => (duration > 5 ? t * t * (3 - 2 * t) : t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) }); else scrollTo({ top: to, behavior: 'instant' }); };
    arrive(); gsap.ticker.add(read); addEventListener('load', settle, { once: true }); addEventListener('resize', measure); addEventListener('pagehide', leave); addEventListener('popstate', back);
    world.go = (id, stay, story, old) => {              // to Contact, that is to the links, unless he takes you there himself
      const el = document.getElementById(id);
      if (!el) return;
      measure(); world.bound = els.indexOf(el);
      const top = tops[els.indexOf(el)], to = id !== 'contact' ? top : story ? top + (end - innerHeight - top) * 2.45 / LAST : end - innerHeight, again = story && !els.indexOf(el) && world.section > els.length - 1.5;
      travel(to, again ? 9 : story && id === 'contact' ? 4 : id === 'now' && scrollY < innerHeight && !old ? 5 : 0);      // the opening is worth seeing at the speed it was made for, and so is all of it backwards, when he goes again
      if (!stay) el.focus({ preventScroll: true });
      try {                                          // every step can be taken back with the browser's back button
        const i = els.indexOf(el), next = { place: [i, (to - tops[i]) / length(i)] }; if (stay || old || location.hash === `#${id}`) history.replaceState(next, '', `#${id}`); else { history.replaceState({ place }, ''); history.pushState(next, '', `#${id}`); }
      } catch { /* sandboxed preview */ }
    };
    world.turn = (k) => {
      measure(); const f = els.findIndex((e) => e.id === 'photos'), to = tops[f] - innerHeight * 0.12 + (k + 0.5) / PHOTOS.length * (tops[f + 1] - tops[f] - innerHeight * 0.85);
      if (lenis) lenis.scrollTo(to, { force: true, duration: clamp(0.8 + Math.abs(to - scrollY) / innerHeight * 0.12, 0.9, 1.8), easing: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2) }); else scrollTo({ top: to, behavior: 'instant' });
    };
    world.hold = (on) => { if (on) lenis?.stop(); else lenis?.start(); };
    const tap = (e) => ripple(e.clientX, e.clientY, 1);
    addEventListener('pointerdown', tap);
    let at = '';
    const touched = (e) => { const p = `${e.clientX},${e.clientY}`; if (e.type === 'pointermove' && p === at) return; at = p; world.touched = performance.now() / 1000; if (/wheel|touch|key|down/.test(e.type)) began = true; };   // browsers send moves without movement
    const signs = ['pointermove', 'pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown'];
    signs.forEach((n) => addEventListener(n, touched, { passive: true })); world.touched = performance.now() / 1000;
    return () => { removeEventListener('load', settle); removeEventListener('resize', measure); removeEventListener('pagehide', leave); removeEventListener('popstate', back); st.kill(); gsap.ticker.remove(raf); gsap.ticker.remove(read); lenis?.destroy(); removeEventListener('pointerdown', tap); signs.forEach((n) => removeEventListener(n, touched)); };
  }, []);
}

/* For screen readers only: everyone else watches the name being written. */
function Loading() {
  const [on, set] = useState(true);
  useEffect(() => { intro.after(0, () => set(false)); }, []);
  return <p role="status" className="sr-only">{on ? 'Loading' : ''}</p>;
}

/* The rim of every pane of glass is lit by the dust that passes: the pointer, or the small me where there is no pointer. */
function useLight() {
  useEffect(() => {
    const panes = document.getElementsByClassName('glass'); let was = '', near = [];
    const look = () => {                               // before anything on the page has moved in this frame: measuring costs next to nothing then
      const now = `${Math.round(world.x)} ${Math.round(world.y)} ${Math.round(world.foot?.x ?? 0)} ${Math.round(world.foot?.y ?? 0)} ${Math.round(scrollY)} ${panes.length}`; near = []; if (now === was) return; was = now;
      for (const n of panes) { const b = n.getBoundingClientRect(); if (b.width && b.bottom > -200 && b.top < innerHeight + 200) near.push([n, b.left, b.top]); }
    };
    const light = () => {
      const g = world.foot, x = world.seen ? world.x : g?.x ?? innerWidth * 0.3, y = world.seen ? world.y : g ? g.y - g.h * 0.5 : 0;
      for (const [n, left, top] of near) { n.style.setProperty('--lx', `${Math.round(x - left)}px`); n.style.setProperty('--ly', `${Math.round(y - top)}px`); if (n.classList.contains('liquid')) { const lamp = n.parentElement.querySelector('[data-lamp]'); lamp?.setAttribute('cx', Math.round(x - left)); lamp?.setAttribute('cy', Math.round(y - top)); } }
    };
    gsap.ticker.add(look, false, true); gsap.ticker.add(light);
    return () => { gsap.ticker.remove(look); gsap.ticker.remove(light); };
  }, []);
}

export default function App() {
  useEffect(() => {                                    // the page's own first dust hands over to the real one
    const first = document.getElementById('first-dust'); if (!first) return;
    first.style.transition = 'opacity 1.4s'; first.style.opacity = 0;
    const t = setTimeout(() => first.remove(), 1500); return () => clearTimeout(t);
  }, []);
  const [theme, setTheme] = useState(() => {
    return { name: BROWSER ? document.documentElement.dataset.theme : 'light', from: null };      // decided in index.html
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme.name; stale.forEach((forget) => forget());
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', css(PAGE[theme.name]));      // the bars of a phone's browser
  }, [theme]);
  useEffect(() => {                                    // until someone has chosen, the page follows the device, also while it is open
    const m = media('(prefers-color-scheme: dark)'), follow = () => { let chosen; try { chosen = localStorage.getItem('theme'); } catch { /* private window */ } if (!chosen) setTheme({ name: m.matches ? 'dark' : 'light', from: null }); };
    m.addEventListener('change', follow); return () => m.removeEventListener('change', follow);
  }, []);
  useJourney(); useLight();

  return (
    <>
      <a href="#home" onClick={(e) => { e.preventDefault(); document.getElementById(SECTIONS[clamp(Math.round(world.section), 0, SECTIONS.length - 1)].id).focus({ preventScroll: true }); }} className="skip glass pill">Skip to the content</a>
      <Later>
        <Background theme={theme.name} from={theme.from} />
        <Cursor theme={theme.name} />
        <Guide theme={theme.name} />
        <Flood theme={theme.name} setTheme={setTheme} />
        {intro.on && <Loading />}
      </Later>
      <Navbar theme={theme.name} />

      <main className="relative z-10">
        <Hero />
        <Now />
        <Energy />
        <Photos />
        <Journey />
        <Noida />
        <Principles />
        <Next />
        <Contact />
      </main>
    </>
  );
}

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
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

const media = (q) => window.matchMedia(q);
const REDUCED = media('(prefers-reduced-motion: reduce)').matches;
const FINE = media('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* What the cursor, the background and (later) every section tell each other. */
const world = {
  x: 0, y: 0, seen: false, moved: 0, speed: 0,       // pointer, in px
  section: 0, inside: 0,                             // 2.4 = 40% of the way from section 2 to 3
  step: 0,                                           // in Now: 1.5 = halfway from the second orbit to the third
  trip: { x: 0, d: 0, bend: 0.019, front: -1, edge: 0 },      // in Journey: where you are (1.5 = the first year), years travelled, how the road bends, how far ahead it is laid, 1 = at the edge of the world
  city: { x: 0, hour: 12, tones: [0, 1, 0, 0], sun: [0, 0, 0.1], moon: -1, word: 0, grow: 0, floors: 2, now: false },   // in Noida: how far through the day, its hour, how much night, day, dawn and gold there is, where the sun or moon stands
  arc: { x: 0, cam: 0, gx: -1, zoom: 1, bow: 0, clap: 0, pace: 0, work: [0, 0, 0, 0, 0, 0, 0] },      // in Principles: see arcIn. pace: how fast the guide walks there
  map: { x: 0, look: [0, 0], zoom: 1, tilt: 1, curl: 0, spin: 0, fold: 1, at: [0, 0], walk: 0, pace: 0, stand: [0, 0, 0], away: 0 },       // in Where to next: see mapIn. spin and pace are kept up while it is on the screen
  roll: 0,                                           // in Photos: 2.5 = the third photo is right in front of you
  shots: null,                                       // the places on the page where the photos come together: elements
  mood: { x: 0, loud: 0, noise: 0, calm: 0 },        // in Hell yeah: how far through it is (0 to 3), and what the line is doing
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
  end: { x: -1, over: -1, gone: 0, his: null, hers: null, rule: null, mist: 1, sent: 0 },      // in Contact: how far through it is, which icon is pointed at, how much of the globe has fallen apart, where the two names and the line are (px), how high the dust lies, and 0 to 1 while a hello is on its way
  call: null,                                        // the icon the dust flies to: { el, power }
  say: null,                                         // say(text): he says something
  lost: false,                                       // the world map could not be loaded
  plain: false,                                      // no particles on this device: the last letter is solid
  mirror: null,                                      // the round photo: { el, wet }, wet = where something touched it
  sing: null,                                        // the music pulls the letters of the name up: 1 = not at all
  pat: null,                                         // the guide pats the letter: { x, y, h, t }
  word: null,                                        // the letter made of dust: { el, em, spots, solid }
  pour: null,                                        // pour({ x, y }) changes the theme
  go: null,                                          // go('noida') scrolls there
};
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
const ALWAYS = location.search.includes('intro');      // it plays once a visit; ?intro plays it on every reload
const PARTS = { name: 0.15, figure: 0.27, photo: 0.12, mirror: 0.1, guide: 0.36 };        // what is being loaded, and its share
const intro = {
  on: !REDUCED && (() => { try { return ALWAYS || !sessionStorage.getItem('came-in'); } catch { return true; } })(),
  got: new Set(), shown: 0, rush: 1,                  // shown follows what has really loaded, 0 to 1
  built: [0, 0, 0, 0], set: [1, 1, 1, 1], last: 1,    // dust in T, a, r, u; how solid each is; dust in the n
  since: Infinity, later: [],                         // seconds since the hero began to gather
  after(seconds, run) { this.since >= seconds ? run() : this.later.push([seconds, run]); },
};
const loaded = (part) => { intro.got.add(part); };
if (intro.on) {
  Object.assign(intro, { since: -1, last: 0, set: [0, 0, 0, 0] });
  document.documentElement.dataset.intro = 'wait';
  const born = performance.now(), hurry = (e) => { if (e.type !== 'keydown' || !e.repeat) intro.rush = 4; }, events = ['wheel', 'touchmove', 'pointerdown', 'keydown'];
  events.forEach((n) => addEventListener(n, hurry, { passive: true }));
  const tick = (time, ms) => {
    const dt = Math.min(ms, 50) / 1000, waited = (performance.now() - born) / 1000;
    if (scrollY > innerHeight * 0.4 && intro.since < 0) { intro.shown = 1; intro.set.fill(1); }          // the browser brought someone back to where they were
    let goal = waited > 8 || intro.rush > 1 ? 1 : 0; if (!goal) for (const n of intro.got) goal += PARTS[n]; if (!intro.got.has('name') && waited < 8) goal = 0;
    intro.shown = Math.min(1, Math.max(intro.shown, Math.min(goal + 1e-6, intro.shown + dt / 2.5 * intro.rush)));
    for (let i = 0; i < 4; i++) {
      const was = intro.built[i]; intro.built[i] = clamp((intro.shown - i * 0.17) / 0.32);
      if (was < 1 && intro.built[i] >= 1 && !world.plain) { const b = document.querySelectorAll('[data-slot]')[i]?.getBoundingClientRect(); if (b) ripple(b.left + b.width / 2, b.top + b.height * 0.6, 0.35); }
      if (intro.built[i] >= 1) intro.set[i] = Math.min(1, intro.set[i] + dt / 0.5 * intro.rush);
    }
    intro.last = clamp((intro.shown - 0.68) / 0.32);
    if (intro.since < 0 && intro.shown >= 1) { intro.since = 0; world.touched = performance.now() / 1000; document.documentElement.dataset.intro = 'in'; try { sessionStorage.setItem('came-in', '1'); } catch { /* storage is blocked */ } }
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
  { id: 'now', x: 0.53, y: 0.06, size: 1, tall: [0, 0.16, 0.6], glow: [0.75, 0.5] },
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
   year, title, text */
const OPENING = 'Life made me grow up early, but curiosity keeps me young.', YEARS = [
  ['2023', 'Learning responsibility.', 'Some lessons arrived quietly, and I wasn’t ready, to be honest. Others changed everything. I was growing faster than I realised.'],
  ['2024', 'Curiosity found a direction.', 'Discovered programming, and it felt natural. Responsibilities came too, and with them a chance to show what I can do. I did my best.'],
  ['2025', 'Ideas met reality.', 'Stepped into professional work: real projects, real clients, real responsibility.'],
  ['2026', 'Less noise. More intention.', 'Focused on React, Motion, design systems, and products that keep improving after launch. AI automation and programs made my life easier.'],
  ['2027', 'Looking forward.', 'The world is evolving, and so am I.'],
], GAP = 5.2, NEAR = 0.35, LANE = 0.74, THIS_YEAR = new Date().getFullYear();                                // the distance between two years on the road, and how near a year is when you stop at it, half the width of the road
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
   After the last one the next arch has already begun, in dust. */
const BAY = 2, SPAN_R = 0.74, RING_R = 0.9, CURVE = -0.42, DECK = 0.6, PIVOT = 0.1, SLOW = 5, WAITS = -0.8;                         // from one arch to the next, the arch inside and outside, where it starts to curve, the walkway, what the camera pulls back from, the arch whose last stone takes its time, where the guide waits until he can cross
const CREED = 'Not rules carved in stone. Just what I keep coming back to.', CODA = 'They change a little every time I build something new.', RULES = [
  { title: 'Build before\ncertainty.', text: 'Confidence follows shipping. The first version isn’t there to impress anyone; it only exists so version two can.', at: 1.5, work: [-0.9, 0.4], walk: [-0.88, -0.25], say: [-0.3, -0.12, 0.26, 0.4] },
  { title: 'Consistency\nover motivation.', text: 'I’d rather trust small things repeated for years, the quiet kind of work that slowly becomes who I am.', at: 2.5, work: [-0.66, 0.18], walk: [0, 0.24], say: [-0.3, -0.12, 0.26, 0.4] },
  { title: 'Self-respect\nover applause.', text: 'I’d rather keep a promise to myself than win a moment of approval. Respect built in private doesn’t fade when the room changes.', at: 3.5, work: [-0.66, -0.12], walk: [-0.3, -0.04], say: [-0.3, -0.12, 0.26, 0.4] },
  { title: 'Support, not\ndependence.', text: 'I want people in my corner, not carrying my weight. Help is welcome. Leaning on it is a habit I’d rather not build.', at: 4.5, work: [-0.72, 0.1], walk: [-0.32, -0.1], say: [0, 0.16, 0.32, 0.44] },
  { title: 'The small details\nare the work.', text: 'Most people won’t notice the spacing, the easing, the one pixel. I will.', at: 5.5, work: [-0.66, 0.2], walk: [-0.2, 0.02], say: [-0.3, -0.12, 0.26, 0.4] },
  { title: 'Meaningful,\nslowly.', text: 'I’d rather build something real slowly than pretend I have it figured out.', at: 6.65, work: [-0.66, 0.42], walk: [-0.05, 0.12], say: [-0.3, -0.12, 0.34, 0.46] },
], CODA_AT = 8.5, BEATS = 9;
/* Everything the arcade needs to know, from how far you have scrolled: where the camera is, how close, how far each arch has got, and where the guide walks. */
function arcIn(x, W, H) {
  const tall = W / H < 0.9, bump = (a, b) => Math.sin(Math.PI * ease(x, a, b)); let cam = tall ? -0.3 : -0.45, gx = -1, zoom = 1;
  cam -= cam * ease(x, 0.62, 1.2);
  RULES.forEach(({ at, walk }, n) => { gx += (n ? (n === SLOW ? 0.32 : -WAITS) : 1) * ease(x, at + walk[0], at + walk[1]); if (!n) return; cam += BAY * ease(x, at - 0.88, at - 0.32); gx += (BAY + WAITS) * ease(x, at - 0.94, at - 0.36); zoom -= 0.1 * bump(at - 0.88, at - 0.32); });
  const away = clamp((x - 7.12) / 1.16), back = ease(away, 0, 0.46) * (1 - ease(away, 0.6, 1));                      // before the last arch the camera steps back, and you see all of it
  cam += BAY * ease(away, 0.3, 1) - (tall ? 1.7 : 2.9) * back; gx += 1.84 * ease(x, 7.1, 8.05); zoom *= (tall ? 0.3 : 0.27) ** back;
  const v = x - RULES[2].at;
  return { x, cam, gx, zoom, bow: 0.11 * (1 - zoom), clap: ease(v, -0.5, -0.3) * (1 - ease(v, -0.02, 0.16)), work: [...RULES.map((r) => (REDUCED ? +(x >= r.at) : clamp((x - r.at - r.work[0]) / (r.work[1] - r.work[0])))), REDUCED ? +(x >= CODA_AT) : clamp((x - 7.5) / 0.7)] };
}
const inArc = (x, y, z = 0) => { const { cam, zoom, bow } = world.arc, X = (x - cam) * zoom; return [X, (y - PIVOT) * zoom + PIVOT - bow * X * X, z * zoom]; };
/* Where to next: a paper map of the world. Only the part that has been walked is drawn; the rest is dust. At the end the paper closes into a globe, and the road goes on.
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
const WALK = [[0.72, 0], [2.1, 0.197], [3.1, 0.305], [3.62, 0.354], [4.2, 0.546], [4.7, 0.827], [5.42, 1], [7.5, 1], [8.45, 1.4]];
const POPS = [{ text: 'learning,', at: 3.62, walk: 0.354, up: 13 }, { text: 'exploring,', at: 4.16, walk: 0.546, up: 11 }, { text: 'creating,', at: 4.66, walk: 0.827, up: 16 }];      // the words that stand up from the paper as he comes by
/* The road as many small steps: [longitude, latitude, how far along]. 1 is the edge of the paper. */
const PATH = (() => {
  const out = [], n = ROAD.length, at = (i) => ROAD[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push([0, 1].map((q) => rad(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) - (q ? 0 : MID)))); }
  out.push([rad(ROAD[n - 1][0] - MID), rad(ROAD[n - 1][1])]);
  let sum = 0; out.forEach((p, i) => { if (i) sum += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); p[2] = sum; }); const edge = out[EDGE_AT * 24][2]; out.forEach((p) => { p[2] /= edge; });
  return out;
})();
const onPath = (s) => { let i = PATH.findIndex((p) => p[2] >= s); if (i < 1) i = i < 0 ? PATH.length - 1 : 1; const a = PATH[i - 1], b = PATH[i], t = clamp((s - a[2]) / (b[2] - a[2])); return [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };
/* Everything the map needs to know, from how far you have scrolled: what the camera looks at, how close and how steeply, how far the paper has curled, how far he has walked. */
function mapIn(x, W, H) {
  const A = W / H, tall = A < 0.9, low = !FINE && A > 1.75, k = WALK.findIndex(([at]) => at > x), walk = k < 0 ? WALK.at(-1)[1] : !k ? 0 : mix(WALK[k - 1][1], WALK[k][1], (x - WALK[k - 1][0]) / (WALK[k][0] - WALK[k - 1][0]));
  const go = ease(x, 0.6, 1.4), back = ease(x, 5.4, 6), curl = ease(x, 6.72, 7.62), [lon, lat] = onPath(Math.min(walk, 1)), whole = Math.min(A * (tall ? 2.4 : 1.7) / (2 * Math.PI * GLOBE), 0.7), globe = tall ? Math.min(0.41, A * 0.8) : low ? 0.57 : Math.min(0.66, A * 0.54 - 0.1);
  const near = tall ? 1.4 : low ? 1.9 : 1.75, zoom = Math.exp(mix(mix(mix(Math.log(near * 0.86), Math.log(near), go), Math.log(whole), back), Math.log(globe / GLOBE), curl));
  const lead = (tall ? 0.02 : -0.16) * (1 - go) + (tall ? 0.06 : 0.1) * go;                                           // he starts right of the middle, where the words are not, and later sees a little ahead
  return { x, look: [mix(lon + lead, 0, back), mix(mix(lat, rad(8), 0.45), rad(12), back)], zoom, tilt: mix(mix(1.1, tall ? 0.42 : 0.72, back), -0.44, curl), curl, turn: -Math.PI * ease(x, 6.8, 7.7) - rad(66) * ease(x, 7.5, 8.5), at: [mix(tall ? -0.27 * A * back : 0, tall ? 0 : 0.46 * A, ease(x, 6.95, 7.75)), mix(mix(tall ? -0.28 : low ? -0.24 : -0.44, tall ? -0.12 : low ? -0.18 : -0.3, back), tall ? 0.28 : low ? 0 : -0.13, curl)], walk,
    stand: POPS.map((p) => (REDUCED ? +(x >= p.at - 0.4) : ease(x, p.at - 0.44, p.at - 0.1))), away: tall ? ease(x, 5.42, 5.7) : ease(x, 6.42, 6.72), top: globe };
}
/* A point on the paper, on the globe, or anywhere in between: longitude and latitude from MID. The same as surf() in the shaders. */
function onMap(lon, lat) {
  const { look, zoom, tilt, curl, spin, at } = world.map, c = Math.max(curl, 1e-3), R = GLOBE / c, free = 1 - ease(c, 0, 0.5); let x = R * Math.cos(lat * c) * Math.sin(lon * c), y = R * Math.sin(lat * c), z = R * (Math.cos(lat * c) * Math.cos(lon * c) - 1) + GLOBE * c * c;
  x -= look[0] * GLOBE * free; y -= look[1] * GLOBE * free; [x, z] = [x * Math.cos(spin) + z * Math.sin(spin), z * Math.cos(spin) - x * Math.sin(spin)]; x *= zoom; y *= zoom; z *= zoom;
  return [x + at[0], y * Math.cos(tilt) + z * Math.sin(tilt) + at[1], z * Math.cos(tilt) - y * Math.sin(tilt)];
}
const SURF = `
uniform vec4 uMap, uBend, uFold;     // what the camera looks at, how close, how steeply; curl, spin, where it stands; how far it is folded
vec3 bow;                            // which way the surface faces there
vec3 turned(vec3 p, bool place){
  p.xz = vec2(p.x*cos(uBend.y)+p.z*sin(uBend.y), p.z*cos(uBend.y)-p.x*sin(uBend.y)); if (place) p *= uMap.z;
  p.yz = vec2(p.y*cos(uMap.w)+p.z*sin(uMap.w), p.z*cos(uMap.w)-p.y*sin(uMap.w)); if (place) p.xy += uBend.zw; return p;
}
vec3 flat1(vec2 at, float up){       // before it is turned towards you
  float c = max(uBend.x, 1e-3), R = ${GLOBE}/c, a = at.x*c, b = at.y*c; bow = vec3(cos(b)*sin(a), sin(b), cos(b)*cos(a));
  vec3 p = bow*(R+up); p.z += ${GLOBE}*c*c-R; p.xy -= uMap.xy*${GLOBE}*(1.-smoothstep(0., .5, c));
  float saw = abs(fract(at.x/1.5707963+.25)*2.-1.)-.5; p.x *= 1.-.42*uFold.x; p.z += saw*.5*uFold.x; return p;
}
vec3 surf(vec2 at, float up){ vec3 p = turned(flat1(at, up), true); bow = turned(bow, false); return p; }`;
/* Photos and their stories, in the order they pass. To add one: run tools/photo.py on the picture, then add a line here.
   file, name, what is in it (for people who cannot see it), the story, width divided by height (the tool prints it) */
const LARGE = import.meta.glob('./assets/photos/*.webp', { eager: true, import: 'default', query: '?url' }), SMALL = import.meta.glob('./assets/photos/small/*.webp', { eager: true, import: 'default', query: '?url' });
const PHOTOS = [
  ['10-rippled-clouds', 'Rippled clouds', 'Rippled clouds with the sun behind them', 'I took this on the way somewhere, just because it was beautiful.', 0.462],
  ['07-zoo-gate', 'Zoo gate', 'Me leaning on the gate of the National Zoological Park', 'My first outing after I started earning.', 1],
  ['05-yamuna-expressway', 'Yamuna Expressway', 'Me from behind beside the Yamuna Expressway', 'My first trip to my hometown after getting my driving licence. I hadn’t been there in two years, and nobody knew I was coming. No maps. I knew the way.', 1.333],
  ['03-flower-bed', 'Flower bed', 'A bed of flowers in every colour', 'A flower festival in Noida, 2026.', 1.41],
  ['02-flower-temple', 'Flower temple', 'A model of Kedarnath temple and a trident, both covered in flowers', 'The same festival. This is Kedarnath temple, made from flowers.', 1.372],
  ['01-purana-qila-mosque', 'Purana Qila mosque', 'Me in front of the red stone mosque at Purana Qila, late in the day', 'My first metro ride, and a solo day trip to Delhi. I won’t be taking the metro again.', 1.333],
  ['09-butterfly-backdrop', 'Butterfly backdrop', 'My patterned shirt in front of a wall with butterfly wings', 'My favourite photo in this outfit. I have plenty of outfits. This is the coolest one, so it’s the only one here.', 0.974],
  ['08-delicious-burger', 'Delicious Burger', 'A dark restaurant with hanging lamps and a sign that says Delicious Burger', 'Lunch alone at McDonald’s. A random click.', 2.165],
  ['04-bhagavad-gita-and-cubes', 'Bhagavad Gita and cubes', 'My open hand beside puzzle cubes and two copies of the Bhagavad Gita', 'I was reading and solving cubes, then took this on my phone.', 1.333],
  ['11-guess-the-place', 'Guess the place', 'Me on a brown velvet sofa with my arms crossed, next to a glass lamp, in a room with a golden honeycomb wall', 'No one can guess what place this is.', 1.4],
  ['06-red-sunset-city', 'Red sunset', 'The last red line of a sunset over a dark city', 'A random shot from the office. It looked way too good.', 1.988],
].map(([file, name, alt, story, ratio]) => ({ ratio, large: LARGE[`./assets/photos/${file}.webp`], small: SMALL[`./assets/photos/small/${file}.webp`], name, alt, story }));

const ORBIT = `
#define ORBITS ${NOW.length}
uniform float uStep, uTurn[ORBITS];
// orbit n at angle a, \`up\` above it. A new one peels off the outermost; the ones before it draw in around him. Seen a little from above.
vec3 orbit(int n, float a, float out1, float up){
  float rad = pow(.7, max(uStep-float(n), 0.)); vec3 p = vec3(cos(a)*(1.+out1), sin(a)*(1.+out1), up)*rad;
  p.yz = vec2(p.y*.454+p.z*.891, p.z*.454-p.y*.891);
  return vec3(p.x*.985-p.y*.174, p.x*.174+p.y*.985, p.z);
}`;

/* Contact. The globe falls apart, and its dust writes the end of his name and lies down where yours will be. LAST: how long that takes to scroll.
   The words are Tarun's own. */
const EM = 10, LAST = 3.4, REACH = [
  ['Instagram', 'https://www.instagram.com/solo.ktarun/', 'Frames, moments and behind the scenes', instagram],
  ['GitHub', 'https://github.com/solo-ktarun', 'Code, experiments and open work', github],
  ['Discord', 'https://discordapp.com/users/941023352443797637', 'Say hello, directly', discord],
], arrives = (k) => 1.95 + k * 0.24;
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
/* Everything the sky and the city need to know, from how far you have scrolled. */
function dayIn(x, W, H) {
  const A = W / H, tall = A < 0.9, [, gy, size] = standing(SECTIONS[CITY_AT], A), hour = hourAt(x) % 24, sunny = hour > DAY.rise && hour < DAY.set;
  const t = sunny ? 6 + 12 * (hour - DAY.rise) / (DAY.set - DAY.rise) : (18 + 12 * ((hour - DAY.set + 24) % 24) / (24 - DAY.set + DAY.rise)) % 24;   // the same day, stretched to run from 6 to 18
  const day = ease(t, 5.7, 7.6) * (1 - ease(t, 16.2, 17.9)), dawn = ease(t, 4.8, 5.9) * (1 - ease(t, 6.5, 8.2)), gold = ease(t, 15.4, 17) * (1 - ease(t, 18, 19.3)), night = 1 - ease(t, 5, 6.3) * (1 - ease(t, 17.6, 19.2)), sum = day + dawn + gold + night;
  const a = sunny ? (t - 6) / 12 : ((t + 6) % 24) / 12, low = gy + size * 0.16, high = tall ? 0.72 : FINE ? 0.6 : 0.66, up = Math.sin(a * Math.PI);
  const r = (sunny ? 0.095 + 0.075 * (1 - up) : 0.085) * (tall ? 0.8 : FINE ? 1 : 0.85);
  return { x, hour, tones: [night, day, dawn, gold].map((v) => v / sum), sun: [tall ? mix(-0.74, 0.74, a) * A : mix(-0.12, 0.82, a) * A, low + (high - low) * up ** 0.7, r], up: ease(a, 0, 0.05) * (1 - ease(a, 0.95, 1)),
    moon: sunny ? -1 : DAY.moon, word: ease(x, 2.6, 3), grow: ease(x, -0.75, 0.3), floors: mix(2, 12, ease(x, 0.6, 2.1)), now: x >= 3.45 };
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
precision highp float;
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
uniform vec3 uOrb; uniform vec4 uSky, uCity;             // Noida: the sun or moon (x, y, size, phase, or -1 for the sun); how much night, how far the towers have risen, half its width, how high the sun is above the roofs
${CITY}
uniform vec4 uArc;                   // Principles: where the camera is, how close, how far the horizon bends, the applause
uniform vec4 uLook, uStory;          // the photo being looked at and its story: centre, half width, half height
uniform vec3 uFoot;                  // x, y, half a stride
uniform vec4 uWord;                  // the letter: x, baseline, size, how much of it is dust
uniform float uSing;                 // how far the music pulls the letter up
uniform vec4 uMirror;                // the round photo: x, y, radius, how much of its ring is there
uniform vec4 uBuild, uSlots;         // on the way in: how far T, a, r and u have got (1 = written, 2 = solid), and where each begins
uniform vec3 uMood;                  // Hell yeah: loud, noise, calm
uniform float uKnown, uDawn;         // the figure has loaded; how bright the dust is
uniform float uPass, uGift;          // 1 while drawing that ring, 2 the first letters; how high the dust flies from the figure's phone
uniform vec4 uHis, uHers, uRule, uCall, uQuiet; uniform vec2 uEnd;             // Contact: his name and yours (x, baseline, size, how far yours has been written); where the dust keeps clear of small text (centre, half size); the line (x, y, length, how high the dust lies on it); the icon the dust flies to (x, y, strength, size); how much of the globe has fallen apart, a hello on its way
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
/* Where a grain of the second name belongs: in a letter, or, while nobody has written one, on the line like mist in the morning. z is its light. */
vec3 seat(vec2 s, vec4 r, float id){
  if (s.y > -.98) return vec3(uHers.xy+s*${EM.toFixed(1)}*uHers.z, .66+.34*r.z);
  float t = uTime*(1.-uStill), u = fract(s.x*.5+.5+uTime*(1.-uStill)*(.004+.014*r.z)), low = pow(h(id+52.), 2.2), hill = .5+.34*sin(u*6.3+t*.5)+.2*sin(u*14.-t*.37+2.), up = h(id+51.) < .22 ? (r.y-.5)*.011 : low*hill*uRule.w*mix(1., .25, smoothstep(.72, 1., u));
  return vec3(uRule.x+u*uRule.z+.006*sin(t*.7+id), uRule.y+up, (h(id+51.) < .22 ? .9 : mix(.72, .16, low))*smoothstep(0., .04, u)*(1.-smoothstep(.9, 1., u)));
}
// returns position; w carries how much of the accent colour it holds
vec4 shape(int k, vec4 r, float id, out float light){
  light = .55; vec3 p = vec3(0.); float hot = 0.;
  if (k==0) {                                      // him
    p = aP*1.6384*uKnown*(1.+.1*uInside); p.y -= .05*uInside;             // he comes a step closer as you scroll
    p.xz = rot(p.xz, (sin(uTime*.25)*.28 + uPtr.x*.12)*.35);              // the photo has to match
    p.x += .004*sin(uTime*1.3+p.y*9.);
    light = .22+mix(1.-aT.x, aT.x, uDark)*.85+aT.y*.2;
    hot = aT.y*step(.45, r.z);
  } else if (k==8) {                               // contact: the globe falls apart. Its dust writes the last letter of his name, and all of yours
    vec3 ball = surf(aW*vec2(3.14159265,1.57079633), .01+.05*r.w*r.w), U = uFrom==8 ? uA : uB; float go = smoothstep(r.w*.5, r.w*.5+.5, uEnd.x), twinkle = .65+.35*sin(uTime*(.6+r.w)+id);
    vec2 q = vec2((r.y*2.-1.)*(uAspect+.05), r.z*2.-1.); float lit = .08+.5*pow(r.w, 4.)*twinkle, warm = step(.8, h(id+5.));
    if (r.x < .84) {
      bool his = gl_VertexID%6==0; float loose = step(.95, h(id+11.)), fly = 0.;
      if (his) { q = uHis.xy+aS.zw*${EM.toFixed(1)}*uHis.z; lit = .66+.34*r.z; }
      else {
        float m = smoothstep(r.w*.35, r.w*.35+.65, uHers.w); vec3 a = seat(aS.xy, r, id), b = seat(aS.zw, r, id); fly = sin(m*3.14159)*step(.001, length(a.xy-b.xy)); q = mix(a.xy, b.xy, m)+fly*(vec2(h(id+31.), h(id+32.))-.3)*.2; lit = mix(a.z, b.z, m)+fly*.2; loose *= mix(step(-.98, aS.y), step(-.98, aS.w), m);
        if (uCall.z > .01 && h(id+61.) > .86) {    // some of it is always on its way to the icon you point at
          float c = uStill>.5 ? r.x : fract(uTime*.42+r.x), f = c*c*(3.-2.*c), a2 = h(id+63.)*TAU; vec2 to = uCall.xy+vec2(cos(a2), sin(a2))*uCall.w, way = mix(q, to, f); way.y += sin(f*3.14159)*(.03+.1*r.y); q = mix(q, way, uCall.z); lit = mix(lit, (1.-.3*f)*smoothstep(0.,.08,c)*(1.-smoothstep(.86,1.,c)), uCall.z);
        }
      }
      q += .0018*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7))+loose*(vec2(h(id+41.), h(id+42.))-.4)*uHers.z*.5; lit *= 1.-.55*loose;
      if (!his && uEnd.y > 0. && uEnd.y < 1.) {    // a hello is sent: the whole name flies to the icon, goes round it once and comes back
        float out1 = smoothstep(r.w*.22, r.w*.22+.26, uEnd.y), home = smoothstep(.56+r.z*.18, .82+r.z*.18, uEnd.y), k2 = out1*(1.-home), a2 = r.y*TAU+uEnd.y*7.; vec2 ring = uCall.xy+vec2(cos(a2), sin(a2))*uCall.w*(1.02+.3*r.x*r.w);
        q = mix(q, ring, k2)+vec2(0., .16*(r.y-.2))*(sin(out1*3.14159)+sin(home*3.14159)); lit = mix(lit, .9, k2);
      }
      vec2 by = abs(q-uQuiet.xy)-uQuiet.zw; if (!his) lit *= mix(.12, 1., smoothstep(-.01, .05, max(by.x, by.y)));
      warm = step(his ? .3 : .38, r.y); bold = go;
    }
    p = mix(ball, vec3((q-U.xy)/U.z, 0.), go); p.xy += sin(go*3.14159)*vec2((r.z-.5)*.4, .08+.2*r.y);
    light = mix((.3+.4*smoothstep(-.2,.5,bow.z))*step(aW.y, .9), lit, go); hot = mix(step(.72, r.w), warm, go);
  } else if (k==1) {                               // now: orbits around him, one for each thing that has his attention
    int n = int(r.x*float(ORBITS)); float late1 = max(uStep-float(n), 0.), a = r.y*TAU+uTurn[n];
    p = orbit(n, a, (r.z-.5)*(r.z-.5)*(r.z-.5)*.16, (h(id+3.)-.5)*.012);
    float front = smoothstep(-.7, .7, p.z/pow(.7, late1)), now1 = 1.-smoothstep(.2, .8, late1), pulse = pow(1.-fract(uTime*.22+late1*.2), 5.);
    light = mix(.16, .42, front)+now1*.42*front+pulse*.16; hot = step(mix(.93, .3, now1), r.w);
  } else if (k==2) {                               // energy: what matters becomes one loud line. The rest is noise, and is allowed to drop
    float loud = uMood.x, noise = uMood.y, calm = uMood.z, x = (r.y*2.-1.)*(uAspect+.25);
    float low = uAspect<.9 ? step(.5, h(id+15.))*loud : 0., v = x+low*2.1;      // on a tall screen the line splits in two, one for each word
    float wave = (sin(v*2.4+uTime*.9)*.11+sin(v*5.3-uTime*1.4)*.05)*(1.+.55*loud)*(1.-calm)-low*.68;
    vec3 sig = vec3(x, wave+(r.z-.5)*mix(mix(.34,.05,loud), .007, calm), (r.w-.5)*.1*(1.-calm));
    float spark = step(.86, h(id+13.))*loud, up = fract(uTime*(.45+.4*r.w)+r.z);
    sig.y += spark*up*(1.-up)*4.*(.1+.42*r.w*r.w); sig.x += spark*(up-.5)*(r.z-.5)*.3;
    vec3 noi = vec3(x*1.1, (r.z-.5)*1.7+.25, (r.w-.5)*1.6);
    noi.xy += (.06+.05*noise)*vec2(sin(uTime*(3.+5.*noise)+id), cos(uTime*(2.6+6.*noise)+id*1.7))*(1.-uStill);
    float fall = smoothstep(r.w*.45, r.w*.45+.55, calm); noi.y -= fall*fall*2.8;
    float on = mix(step(.42, r.x), 1., smoothstep(r.x*.6, r.x*.6+.4, loud))*(1.-smoothstep(r.w*.4, r.w*.4+.6, noise));
    p = mix(noi, sig, on); light = mix((.34+.26*noise)*(1.-fall), mix(.7,.95,loud)*(1.-spark*up*.7)*(1.-calm*.35), on); hot = on*loud*step(.12, r.z);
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
      int l = r.z<.62 ? 0 : 1; float i = floor((r.y*2.-1.)*uCity.z/rowWide(l)); vec3 b = block(l, i); float H = b.z*rise(l, i, uCity.y), W = b.y-b.x, s = h(id+41.)*(2.*H+W);
      p = vec3(s<H ? vec2(b.x, s) : s<H+W ? vec2(b.x+s-H, H) : vec2(b.y, s-H-W), 0.); p.xy += (r.zw-.5)*.006;
      light = (l==0 ? .5 : .3)*smoothstep(0.,.25,p.y); hot = step(.93, r.w);
    } else if (r.x<.74) {
      float low = step(.45, r.w); p = vec3((r.y*2.-1.)*uCity.z, low>.5 ? .004*(r.z-.5) : pow(r.z,2.5)*.17, 0.); p.x += .02*sin(uTime*.15+id)*(1.-low);
      light = low>.5 ? .6 : .34*(1.-r.z*.6); hot = step(.9, h(id+5.));
    } else {
      vec2 at = vec2((r.y*2.-1.)*(uAspect+.05), mix(U.y+U.z*.5, 1., sqrt(r.z))); p = vec3((at-U.xy)/U.z, 0.);
      light = night*(.16+.6*pow(r.w,3.))*(.65+.35*sin(uTime*(.6+r.w)+id)); hot = step(.8, h(id+5.));
    }
  } else if (k==6) {                               // principles: mist under the arcade, grains that trickle down where stone was laid, applause, and stars
    vec3 U = uFrom==6 ? uA : uB; float cam = uArc.x, zoom = uArc.y, wide = uAspect/U.z;
    if (r.x<.46) {
      float z = (h(id+31.)-.5)*1.8, w = (wide+.4)*(3.-z)/3., y = pow(r.z, 2.4);
      p = vec3(mod((r.y*2.-1.)*w-cam*zoom+uTime*.02*(1.+r.w)+w, 2.*w)-w, (-.97+y*.46+.015*sin(uTime*.3+id)-U.y)/U.z, z); light = .52*(1.-y*.8); hot = step(.92, r.w);
    } else if (r.x<.6) {
      float c = fract(uTime*(.05+.06*r.w)+r.z), n = floor(cam/2.+.5)-floor(h(id+31.)*2.); p = vec3(2.*n+(r.y<.5 ? -.72 : .72)+(r.w-.5)*.03, mix(.4, -2.3, c*c), -.6*h(id+32.));
      light = n<-.5 ? 0. : .5*smoothstep(0., .1, c)*(1.-c); hot = step(.7, r.w); p = vec3((p.x-cam)*zoom, (p.y-.1)*zoom+.1, p.z*zoom);
    } else {
      vec2 at = vec2((r.y*2.-1.)*(uAspect+.05), mix(U.y+.45*U.z, 1.05, sqrt(r.z))); p = vec3((at-U.xy)/U.z, 0.); light = .1+.5*pow(r.w, 4.)*(.65+.35*sin(uTime*(.6+r.w)+id)); hot = step(.85, h(id+5.));
      float t = fract(uTime*(.3+.25*r.w)+r.z), lean = (h(id+34.)-.5)*1.7, high = .55+.75*r.y*r.y, on = smoothstep(h(id+35.)*.6, h(id+35.)*.6+.4, uArc.w);   // the applause goes up around him, and is gone
      vec3 cheer = vec3(4.+(floor(h(id+33.)*7.)-3.)*.42+sin(lean)*high*t, .62+cos(lean)*high*t*1.5-1.35*t*t, (h(id+36.)-.5)*.7); cheer = vec3((cheer.x-cam)*zoom, (cheer.y-.1)*zoom+.1, cheer.z*zoom);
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
  p += arc*(r.xyz-.5)*vec3(.55,.45,.8);            // travel loosely, arrive exactly
  p.y += arc*.12;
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

  p.y += uWind*(.06+r.x*.22);                      // scrolling is weather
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
precision highp float;
in vec4 vC; out vec4 o; uniform float uDark;
void main(){ float l = length(gl_PointCoord-.5), a = vC.a*(1.-smoothstep(.32,.5,l)); if (a<.01) discard; o = vec4(vC.rgb*a, a*mix(1.,.6,uDark)); }`;

/* The photo itself, printed in grains that thin out where he turns to dust. */
const PORTRAIT = [290, 60, 930, 1260].map((v, i) => (i % 2 ? 890 - v : v - 585) / 1640);   // left, top, right, bottom of the cut-out, in the figure's own units
const PHOTO_VERT = `#version 300 es
in vec2 aC; uniform vec3 uA; uniform vec4 uBox; uniform float uAspect, uInside; out vec2 vT, vAt, vQ;
void main(){ vT = aC; vAt = mix(uBox.xy, uBox.zw, aC); vQ = vec2(vAt.x*(1.+.1*uInside), vAt.y*(1.+.1*uInside)-.05*uInside)*uA.z+uA.xy; gl_Position = vec4(vQ.x/uAspect, vQ.y, 0., 1.); }`;
const PHOTO_FRAG = `#version 300 es
precision highp float;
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
precision highp float;
in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform float uTime, uDark, uGrain, uReal, uSoft; uniform vec2 uLean; uniform vec3 uAccent; uniform vec4 uDrop[5];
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
  vec2 spread = vec2(at.x,-at.y)*.393, more = spread*.02*(lens+length(bend)*.5);
  vec3 c = vec3(texture(uTex, .5+spread-more).r, texture(uTex, .5+spread).g, texture(uTex, .5+spread+more).b);      // written out: picking a colour by number comes out grey on some graphics drivers
  float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, 1.25)*mix(1.2, 1.24, uDark)*mix(vec3(1.), vec3(1.06,1.,.92), uDark);
  c *= 1.-mix(.3, .42, uDark)*smoothstep(.55, 1., e);                        // the glass is thick at the edge
  c += mix(uAccent, vec3(1.), .25)*lens*.2;
  vec2 L = vec2(-.55,.835); float up = max(dot(n,L),0.), dn = max(dot(n,-L),0.);
  float line = smoothstep(.93,.968,e)*(1.-smoothstep(.975,1.,e)), wide = smoothstep(.8,.93,e)*(1.-smoothstep(.93,.99,e));
  c += line*(pow(up,3.)*.95+.1)*vec3(1.)+line*pow(dn,4.)*mix(uAccent,vec3(1.),.45)*.75+wide*(pow(up,7.)*.3+pow(dn,9.)*.18);
  c += shine*mix(vec3(1.), uAccent, .35)*.55;
  float part = smoothstep(0., .3, uReal*1.36-.36*e-.0), solid = smoothstep(.72,1.,part), dot0 = 0.;
  if (part < .999) {
    vec2 g = gl_FragCoord.xy/uGrain, cell = floor(g);
    for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 m = cell+vec2(x,y); float a = h(m), q = .62*step(h(m+7.), part*1.15)*(.55+.45*a); dot0 = max(dot0, 1.-smoothstep(q-.16, q, length(g-m-vec2(h(m+3.), h(m+5.))))); }
  }
  float a = max(solid, dot0*step(.02,part))*(1.-smoothstep(1.-uSoft, 1., e));
  o = vec4(clamp(c,0.,1.)*a, a);
}`;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/* A photo in Photos: the dust flies in, takes on the colours of its own spot in the picture and settles into it. On the way out it bursts
   towards you. uForm: 0 = loose, 1 = in place. uRim: the grains that never make it all the way and hang around the edges. */
const SHOT_VERT = `#version 300 es
precision highp float;
uniform sampler2D uTex; uniform vec4 uBox, uCut, uStory; uniform vec2 uGrid; uniform vec3 uInk; uniform float uAspect, uForm, uOut, uDot, uSpeck, uTime, uRim; out vec4 vC;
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
  vec2 near = abs(q-uStory.xy)-uStory.zw; float clear = mix(1., smoothstep(-.02, .07, max(near.x, near.y)), uRim);
  vec3 c = textureLod(uTex, uCut.xy+uv*uCut.zw, 2.).rgb; float l = dot(c, vec3(.3,.59,.11));
  vC = vec4(mix(uInk, mix(vec3(l), c, 1.15), mix(smoothstep(.3, .9, f), 1., uOut)), smoothstep(.02, .3, f)*mix(.35+.65*smoothstep(.2,.8,f), .85, uOut)*(1.-smoothstep(.06, .3, gone)*.8)*clear);
  gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uRim > .5 ? uSpeck*(.6+r.w*.9) : mix(uSpeck*(.7+r.w), uDot, f*f*f), 1.);
}`;
const SHOT_FRAG = `#version 300 es
precision highp float;
in vec4 vC; out vec4 o;
void main(){ float a = vC.a*(1.-smoothstep(.36,.5,length(gl_PointCoord-.5))); if (a<.01) discard; o = vec4(vC.rgb*a, a); }`;
const PRINT_VERT = `#version 300 es
uniform vec4 uBox; uniform float uAspect; out vec2 vT;
void main(){ vT = vec2(gl_VertexID&1, gl_VertexID>>1); vec2 q = uBox.xy+(vT*2.-1.)*vec2(1.,-1.)*uBox.zw; gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); }`;
const PRINT_FRAG = `#version 300 es
precision highp float;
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
precision highp float;
uniform vec3 uA; uniform vec4 uPtr; uniform float uAspect, uTall, uWind, uBeat; uniform int uN; out vec2 vP; out float vNear;
${ORBIT}
void main(){
  float u = float(gl_VertexID>>1)/${SPAN}., side = float(gl_VertexID&1);
  vec3 p = orbit(uN, u*6.2831853+uTurn[uN], 0., (side-.24)*uTall+.022);
  vNear = p.z/pow(.7, max(uStep-float(uN), 0.));
  p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.); p.y += uWind*.1;
  vec2 q = p.xy*3./(3.-p.z), v = q-uPtr.xy;
  q.y += exp(-dot(v,v)*16.)*uPtr.z*smoothstep(0., .5, vNear)*.05+uBeat*.012*sin(u*90.);
  vP = vec2(u, 1.-side); gl_Position = vec4(q.x/uAspect, q.y, 0., 1.);
}`;
const WORDS_FRAG = `#version 300 es
precision highp float;
in vec2 vP; in float vNear; out vec4 o; uniform sampler2D uTex; uniform float uOn, uGrain, uDim1; uniform vec3 uText;
float h(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  float t = texture(uTex, vP).r; if (t < .01) discard;
  float a = t*mix(.05, 1., smoothstep(-.35, .55, vNear))*uDim1;
  a *= uOn > .995 ? 1. : smoothstep(0., .25, uOn*1.25-h(floor(gl_FragCoord.xy/uGrain)));
  o = vec4(uText*a, a);
}`;
/* A year on the road, in letters of dust as tall as a gate. uAt: where it stands and how big its type is. uForm: 0 = loose dust, 1 = the year.
   uGone: it bursts as you walk through. uWet: its reflection on the road. uOpen: from here on the digits are unfinished; grains keep arriving and keep falling off.
   uHow: every year comes together the way it felt. 0 settles quietly from above, 1 is raised out of the road, 2 is an outline before it is filled in,
   3 runs in by itself, row by row, 4 rises over the edge of the world. */
const YEAR_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec2 aS; uniform vec3 uA, uInk, uHot; uniform vec4 uAt, uPtr; uniform float uForm, uGone, uHow, uOpen, uWide, uYaw, uAspect, uPx, uTime, uWet; out vec4 vC;
${EDGE}
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_VertexID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43));
  int how = int(uHow+.5); float wild = step(uOpen, aS.x), c = fract(uTime*.045+r.x);
  float turn = how==0 ? clamp(aS.y*1.3,0.,1.)*.8+r.z*.2 : how==1 ? r.z*.25 : how==2 ? (gl_VertexID%3==0 ? r.z*.3 : .6+r.z*.4) : how==3 ? clamp(aS.x/uWide+.5,0.,1.)*.8+h(floor(aS.y*26.))*.2 : r.z;
  float f = smoothstep(turn*.6, turn*.6+.4, uForm)*mix(1., smoothstep(0.,.12+.08*r.y,c)*(1.-smoothstep(.97,1.,c)), wild);
  vec3 spot = vec3(aS*uAt.w, 0.); spot.z = spot.x*uYaw+(r.w-.5)*.05; spot.xy += (.002+.004*wild)*vec2(sin(uTime*1.1+id), cos(uTime*.9+id*1.7));
  vec3 cloud = vec3((r.x-.5)*3.2, r.y*r.y*1.2, (r.w-.35)*1.7), from = cloud;
  if (wild < .5 && how==0) from = spot+vec3((r.x-.5)*.16+.05*sin(uTime*.7+id), .4+r.y*.9, (r.w-.5)*.4);
  if (wild < .5 && how==1) from = vec3(spot.x, spot.y-uAt.w*.8, spot.z);
  if (wild < .5 && how==3) from = vec3(spot.x+.9+r.x*1.3, (floor(aS.y*26.)+.5)/26.*uAt.w, spot.z);
  float loft = wild>.5 || how==2 || how==4 ? .12 : 0., g = smoothstep(r.z*.5, r.z*.5+.5, uGone);
  vec3 p = mix(from, spot, f); p.y += sin(f*3.14159)*loft*r.w;
  float seen = how==1 ? smoothstep(-.02,.01,p.y) : 1.;                                   // what is still under the road
  p = mix(p, cloud, g); p.y += sin(g*3.14159)*.12*r.w; f *= 1.-g;
  p = mix(p, vec3(p.x+(r.x-.5)*.05, -p.y*.6-(r.y-.3)*.03, p.z), uWet)+uAt.xyz;
  if (how==4) seen = smoothstep(-.02,.04,p.y-edge(p.x));                                 // what is still behind the horizon
  p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.);
  float d = 3.-p.z; vec2 q = p.xy*3./max(d,.05), to = q-uPtr.xy; float near = exp(-dot(to,to)*22.)*uPtr.z; q += to/(length(to)+1e-4)*near*.08;
  float a = mix(.25, 1., f)*seen*smoothstep(-4.9,-3.6,p.z)*(1.-smoothstep(1.7,2.45,p.z))*smoothstep(0.,.12,uForm)*(1.-smoothstep(.88,1.,uGone))*mix(1., .2, uWet);
  vC = vec4(mix(uInk, uHot, max(wild*step(.25,r.y), clamp(near*1.5+(1.-f)*step(.6,r.y),0.,1.))), a);
  gl_Position = d < .2 ? vec4(2.,2.,2.,1.) : vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uPx*(1.7+r.w*.9+near)*clamp(3./d,.45,3.2), 1.);
}`;
const PLATE_VERT = `#version 300 es
precision highp float;
uniform vec3 uA; uniform vec4 uAt, uSpan; uniform float uYaw, uAspect; out vec2 vP; out float vNear;
void main(){
  vP = vec2(gl_VertexID&1, gl_VertexID>>1); vNear = 1.; vec2 e = uSpan.xy+vP*uSpan.zw; vP.y = 1.-vP.y;
  vec3 p = uAt.xyz+vec3(e*uAt.w, e.x*uAt.w*uYaw); p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.);
  gl_Position = vec4(p.xy*3./(3.-p.z)*vec2(1./uAspect, 1.), 0., 1.);
}`;
/* The towers, solid, in front of the dust they came from. Every tower is a grid of windows, and at night the ones that stay lit write a word.
   uWordAt: the left end of the word, its baseline, the size of its type. uTone: how much night, day, dawn and gold. uTrain: where the metro is. */
const CITY_VERT = `#version 300 es
precision highp float;
uniform vec3 uA; uniform float uAspect; out vec2 vP;
void main(){ vec2 c = vec2(gl_VertexID&1, gl_VertexID>>1); vec2 q = vec2((c.x*2.-1.)*uAspect, uA.y+mix(-.02, 1.38, c.y)*uA.z); vP = (q-uA.xy)/uA.z; gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); }`;
const CITY_FRAG = `#version 300 es
precision highp float;
in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform vec4 uWordAt, uTone; uniform vec3 uNear, uFar, uLit, uHot, uGlow, uSun, uPtr; uniform float uGrow, uOn, uWord, uTime, uTrain, uGrain, uPan, uDark, uHalf;
${CITY}
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float pane(vec2 u){ u = abs(u-.5); return (1.-smoothstep(.27,.36,u.x))*(1.-smoothstep(.25,.33,u.y)); }
void main(){
  float g = h2(floor(vP/uGrain)), night = uTone.x, day = uTone.y, gold = uTone.w+.6*uTone.z, a = 0.; vec3 c = vec3(0.);
  // the metro, in front of everything
  float deck = step(.066, vP.y)*step(vP.y, .082), pillar = step(vP.y, .07)*step(abs(fract(vP.x/.31)-.5), .022);
  vec2 car = vec2(vP.x-uTrain, vP.y-.086); float train = step(0., car.y)*step(car.y, .046)*step(abs(car.x), .4-.02*smoothstep(.02,.046,car.y));
  if (deck+pillar+train > 0. && uGrow > .9) {
    a = 1.; c = uNear*mix(.72, 1.35, uDark);
    if (train > .5) { vec2 u = vec2(fract(car.x/.024), (car.y-.014)/.02); float door = step(abs(fract(car.x/.2)-.5), .015); c = mix(mix(uFar, uNear, .35), mix(uLit, uFar*1.05, day*.6), step(0.,u.y)*step(u.y,1.)*step(.14,u.x)*step(u.x,.9)*(1.-door)); if (car.y > .036) c = uHot; }
  } else for (int l=0; l<3; l++) {
    if (vP.y > (l==0 ? 1.15 : l==1 ? 1.38 : .84)) continue;
    float depth = float(l), x = vP.x+uPan*(depth*.5), w = rowWide(l), i = floor(x/w); vec3 b = block(l, i); if (x<b.x || x>b.y || vP.y>b.z+.2) continue;
    float H = b.z*(uGrow<1. ? rise(l, i, uGrow) : 1.), W = b.y-b.x, u = (x-b.x)/W, top = H, k = vP.y>H ? ch(i*5.+depth*31.) : 0.;
    if (l<2 && !(l==0 && i==${SITE}.)) {                    // what stands on the roofs: tanks, stairs, a mast
      if (k<.6 && u>.12 && u<.36) top += .024; if (k>.25 && u>.52 && u<.84) top += .038; if (k>.8 && abs(u-.68)<.012/W*.35) top += .15;
    }
    float d = min(min(x-b.x, b.y-x), top-vP.y); if (d<0. || H<.02) continue;
    a = max(step(g, d/(uGrain*1.6)), .0);
    c = mix(uNear, uFar, l==0 ? 0. : l==1 ? .48 : .8);
    c = mix(c, uFar, (l==0 ? .34 : .2)*smoothstep(.55, 0., vP.y));                            // mist lies between them
    float split = .36+.3*ch(i*9.+depth), side = (u<split) == (uSun.x<x) ? 1. : -1.;
    c *= 1.+side*(.05+.09*(day+gold))*(l==0 ? 1. : .6);
    float rim = side>0. ? (uSun.x<x ? x-b.x : b.y-x) : 9.; c = mix(c, uGlow, gold*.6*smoothstep(.016, 0., rim)*uSun.z);  // the low sun catches one edge
    vec2 cell = l==0 ? vec2(${GX},${GY}) : l==1 ? vec2(.019,.03) : vec2(.016,.026), id = floor(vec2(x,vP.y)/cell), uv = fract(vec2(x,vP.y)/cell);
    if (vP.y < H-cell.y*.35) {
      float r = ch(id.x*13.1+id.y*71.7+depth*7.), lit = step(fract(r+floor(uTime*.03+r*7.)*.37), (l==0 ? .25 : l==1 ? .2 : .14)*smoothstep(.35,1.,night)), p = pane(uv), hot = step(.82, ch(r*91.));
      if (l<2 && uWord>0.) {                                   // the word is written on the front row, and through the gaps on the row behind it
        vec2 grid = vec2(${GX},${GY}), own = floor(vP/grid), at = (own+.5)*grid, t = vec2((at.x-uWordAt.x)/uWordAt.z, (at.y-uWordAt.y)/uWordAt.z); t = vec2(t.x/uWordAt.w, .8-t.y);
        bool in1 = t.x>0. && t.x<1. && t.y>0. && t.y<1.; float word = in1 ? smoothstep(.38,.5,textureLod(uTex, t, 1.).r) : 0., turn = step(r, uWord*1.02);
        if (l==1) { if (word*step(ch(own.x*13.1+own.y*71.7), uWord*1.02) > .5) { lit = 1.43; hot = 0.; p = pane(fract(vP/grid))*1.4; } else lit *= 1.-uWord*.7; }
        else { float room = step(abs(at.x), .94)*step(.14, at.y)*step(at.y, .8); lit = mix(lit, max(word, lit*step(.86, ch(r*37.))*.8*(1.-room)), turn); hot = mix(hot, 0., word*turn); }
        vec2 s = vec2((vP.x-uWordAt.x)/uWordAt.z/uWordAt.w, .8-(vP.y-uWordAt.y)/uWordAt.z); if (s.x>0. && s.x<1. && s.y>0. && s.y<1.) c += uLit*textureLod(uTex, s, 4.5).r*uWord*mix(.07,.2,uDark)*(1.-.5*day);
      }
      if (l==0) {
        vec2 v = vP-uPtr.xy; lit = max(lit, step(ch(r*53.), 1.15*exp(-dot(v,v)*85.)*uPtr.z));
        if (id.x==20. && id.y==${Math.round(0.72 / GY)}.) { lit = 1.; hot = 1.; }             // one window never goes dark
      }
      float glint = gold*uSun.z*step(.55, r)*exp(-pow((x-uSun.x-.12*(r-.5))*3.4, 2.));                                                      // and some of the glass
      c = mix(c, mix(c*mix(.86, .62, uDark), uFar, .3*day), p*(l==2 ? .4 : .8));
      c = mix(c, mix(uLit, uGlow, .45), p*glint*.8); c = mix(c, mix(uLit, uHot, hot*.75), min(p*lit*(l==0 ? 1. : l==1 ? .7 : .45), 1.));
    }
    c *= .955+.09*g; break;
  }
  a *= smoothstep(-.005, .0, vP.y)*step(g*.9, .12+vP.y/.07)*smoothstep(0., .25, uOn*1.25-g);
  if (a < .01) discard; o = vec4(c*a, a);
}`;
/* The arcade in Principles. Every stone is a block with four corners of its own, laid by itself.
   aLow, aTop: its corners. aKind: front, back, which arch it belongs to, what it is (0 wall, 1 ring, 2 walkway, 3 timber). aTurn: when it is laid, how long that takes, a random number, 1 = the one that is a hair out of line. */
const STONE_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aLow; layout(location=1) in vec4 aTop; layout(location=2) in vec4 aKind; layout(location=3) in vec4 aTurn;
uniform vec3 uA; uniform vec4 uArc, uPtr, uRing[3]; uniform float uAspect, uBe, uOut, uWork[7]; out vec2 vU; out vec4 vS, vM; out vec3 vN, vP; flat out float vBay;
vec2 rot(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(v.x*c-v.y*s, v.x*s+v.y*c); }
vec2 seen(vec3 p){ p = vec3((p.x-uArc.x)*uArc.y, (p.y-${PIVOT})*uArc.y+${PIVOT}, p.z*uArc.y); p.y -= uArc.z*p.x*p.x; float d = 3.-p.z*uA.z; return uAspect<.9 ? p.xy*uA.z*3./d+uA.xy : (p.xy*uA.z+uA.xy)*3./d; }
void main(){
  int f = gl_VertexID/6, c = gl_VertexID%6, bay = int(aKind.z), kind = int(aKind.w); vec2 u = c==0 ? vec2(0.) : c==1||c==4 ? vec2(1.,0.) : c==2||c==3 ? vec2(0.,1.) : vec2(1.);
  vec2 k[4] = vec2[4](aLow.xy, aLow.zw, aTop.xy, aTop.zw), mid = (k[0]+k[1]+k[2]+k[3])*.25, a, e; float z = mix(aKind.x, aKind.y, u.y), long1; vec3 n;
  if (f==0) { a = k[int(u.x)+2*int(u.y)]; z = aKind.x; n = vec3(0.,0.,1.); vS = vec4(length(k[1]-k[0]+k[3]-k[2])*.5, length(k[2]-k[0]+k[3]-k[1])*.5, 0., 0.); }
  else {
    int i = f==1 ? 0 : f==2 ? 2 : f==3 ? 0 : 1, j = f==1 ? 1 : f==2 ? 3 : f==3 ? 2 : 3; a = u.x<.5 ? k[i] : k[j]; e = k[j]-k[i]; vS = vec4(length(e), aKind.x-aKind.y, float(f), 0.); e = normalize(e+1e-6);
    n = vec3(f==1||f==4 ? vec2(e.y,-e.x) : vec2(-e.y,e.x), 0.);
  }
  float b = bay<0 ? 1. : uWork[bay], r1 = aTurn.z, r2 = fract(r1*7.13), r3 = fract(r1*13.7), form = bay<0 ? 1. : smoothstep(aTurn.x, aTurn.x+aTurn.y, b), left = 1.-form, spin = 0., odd = 0.; vec3 off = vec3(0.);
  vec2 out1 = normalize(mid-vec2(float(bay)*2., ${CURVE})+1e-4);
  if (bay==0 || bay==6) {                          // out of the dust ahead, before the other side is there. The first version is crooked; the second is straight
    off = vec3(.25+.5*r1, (r2-.4)*.8, (r3-.3)*.8)*left; spin = (r1-.5)*2.6*left+(r2-.5)*.26*(1.-smoothstep(aTurn.x+aTurn.y, aTurn.x+aTurn.y+.2, b))*(1.-smoothstep(.85, 1., b));
  } else if (bay==1) off.y = .2*left;              // the same small move, over and over
  else if (bay==2) off.y = -.26*left;              // quietly, from below
  else if (bay==3) {                               // on a wooden frame, which is then taken away
    if (kind==3) { float g = clamp((b-.78-.07*r1)/.15, 0., 1.); off = vec3((r2-.5)*.7*g, -3.*g*g, .3*g); spin = (r3-.5)*2.4*g; form *= 1.-smoothstep(.75, 1., g); } else off.xy = out1*.3*left;
  } else if (bay==4) { off.z = .45*left; odd = aTurn.w*(1.-smoothstep(.86, .97, b)); off += vec3(out1*.02, .03)*odd; }   // one stone is a hair out of line, until it is not
  else if (bay==5) off = aTurn.w>.5 ? vec3(0., .95*left, 0.) : vec3((r1-.5)*.5, .3+.5*r2, (r3-.5)*.5)*left;   // without hurry, and the last one slowest of all
  float come = smoothstep(r3*.5, r3*.5+.5, uBe), go = smoothstep(r1*.5, r1*.5+.5, uOut);
  off.y -= (1.-come)*.5; off += go*vec3((r1-.5)*1.6, (r2-.25)*1.1, (r3-.4)*1.4); spin += go*(r2-.5)*3.; form *= come*(1.-go);
  vec2 q0 = seen(vec3(mid, 0.)), to = q0-uPtr.xy; float near = exp(-dot(to,to)*26.)*uPtr.z;                       // the stones under the pointer lean out a little
  for (int i=0;i<3;i++) { vec2 v = q0-uRing[i].xy; near += exp(-pow((length(v)-uRing[i].z*1.5)*7.,2.))*uRing[i].w*exp(-uRing[i].z*1.3); }
  off.z += near*.05;
  vec3 p = vec3(mid+rot(a-mid, spin)+off.xy, z+off.z); n.xy = rot(n.xy, spin); vBay = aKind.z; vP = vec3(p.xy, (aKind.x-z)/(aKind.x-aKind.y)); vU = u; vN = n; vS.w = near; vM = vec4(aKind.w, r1, form, kind==1 || bay!=4 ? odd : 0.);
  p = vec3((p.x-uArc.x)*uArc.y, (p.y-${PIVOT})*uArc.y+${PIVOT}, p.z*uArc.y); p.y -= uArc.z*p.x*p.x; p *= uA.z; float d = 3.-p.z;
  p.xy += uA.xy*(uAspect<.9 ? d/3. : 1.); gl_Position = form<.01 ? vec4(3.,3.,3.,1.) : vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.*d, d);
}`;
const STONE_FRAG = `#version 300 es
precision highp float;
in vec2 vU; in vec4 vS, vM; in vec3 vN, vP; flat in float vBay; out vec4 o; uniform vec3 uFace, uTop, uShade, uHot; uniform vec4 uArc; uniform float uGrain, uPxl, uHigh, uDark, uFine;
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){
  float g = h2(floor(gl_FragCoord.xy/uGrain)); vec2 e = min(vU, 1.-vU)*vS.xy; float d = min(e.x, e.y), y = gl_FragCoord.y/uHigh*2.-1.;
  if (g > d/uPxl+.15 || g > vM.z*1.15 || g*.95 > (y+.97)/.3 || g > (vP.y+8.4)/.7) discard;
  float bay = floor(vP.x/2.+.5), lit = mix(exp(-pow((bay*2.-uArc.x)/1.25, 2.)), 1., (1.-uArc.y)*.8), kind = vM.x; vec3 c;
  if (vN.z > .5) {                                 // the front: soft light from above, and every edge a little worn
    c = mix(uShade, uFace, .58+.36*smoothstep(-1.5, .6, vP.y)+.28*(vM.y-.5)); if (kind>.5 && kind<1.5) c = mix(c, uTop, .1);
    c = mix(c, uTop, .4*smoothstep(.018, .0, (1.-vU.y)*vS.y)); c = mix(c, uShade, .45*smoothstep(.02, .0, vU.y*vS.y));
    float ring = length(vP.xy-vec2(bay*2., ${CURVE})); c = mix(c, uHot, step(-.5, vBay)*lit*.2*exp(-max(ring-${SPAN_R}, 0.)*16.)*step(${CURVE}, vP.y)*step(${SPAN_R}-.05, ring));
  } else if (vN.y > .7 && kind > 1.5) c = uTop;
  else c = mix(uShade, uHot, (.1+.62*vP.z*vP.z*vP.z)*lit)*(.92+.16*vM.y);                                          // the inside of the arch: lit from behind
  if (kind > 2.5) c = mix(uTop, uHot, .3+.25*vM.y)*(vN.z > .5 ? 1. : .6);
  float fine = step(3.5, vBay)*step(vBay, 4.5)*step(.5, kind)*step(kind, 1.5)*step(.5, vN.z)*smoothstep(0., .12, uFine-.8*fract(vM.y*5.3));   // the fine work, drawn on every stone of its arch
  if (fine > 0.) { float w = uPxl*.8, l = 1.-smoothstep(w*.4, w*1.3, abs(d-.03)); l = max(l, 1.-smoothstep(.006, .006+w, length((vU-.5)*vS.xy))); c = mix(c, uHot, l*fine*mix(.3, .75, lit)*uArc.y); }
  c = mix(c, uHot, clamp(vM.w*.5+vS.w*.22, 0., .8)); c *= .955+.09*g; o = vec4(c, 1.);
}`;
/* The same arch in dust: the one being laid, and the next one, which is never finished. */
const GHOST_VERT = `#version 300 es
precision highp float;
uniform vec3 uA, uInk, uHot; uniform vec4 uArc, uPtr; uniform float uAspect, uPx, uTime, uBay, uForm, uOut, uOpen; out vec4 vC;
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
  p = vec3((p.x-uArc.x)*uArc.y, (p.y-${PIVOT})*uArc.y+${PIVOT}, p.z*uArc.y); p.y -= uArc.z*p.x*p.x; p *= uA.z; p.xy += uA.xy*(uAspect<.9 ? 1.-p.z/3. : 1.);
  float d = 3.-p.z; vec2 q = p.xy*3./d, to = q-uPtr.xy; float near = exp(-dot(to,to)*22.)*uPtr.z; q += to/(length(to)+1e-4)*near*.07;
  vC = vec4(mix(uInk, uHot, clamp(step(.45, r.z)+near, 0., 1.)), clamp(uForm*3., 0., 1.)*mix(.12, .9, f)*(1.-g)*(s.z<-.1 ? .45 : 1.)*smoothstep(-.98, -.66, q.y));
  gl_Position = vec4(q.x/uAspect, q.y, 0., 1.); gl_PointSize = max(uPx*(1.5+r.w*.8+near)*clamp(3./d, .6, 2.)*mix(.62, 1., uArc.y), 1.);
}`;
/* The paper world in Where to next. uTex: how far every spot is from the coast. uWhen: how far he has to walk before a spot is known. */
const SHEET_VERT = `#version 300 es
precision highp float;
uniform vec3 uA; uniform float uAspect; uniform ivec2 uGrid; out vec2 vAt; out vec3 vN, vP;
${SURF}
void main(){
  int q = gl_VertexID/6, c = gl_VertexID%6; vec2 k = vec2(q%uGrid.x, q/uGrid.x)+(c==0 ? vec2(0.) : c==1||c==4 ? vec2(1.,0.) : c==2||c==3 ? vec2(0.,1.) : vec2(1.));
  vAt = (k/vec2(uGrid)*2.-1.)*vec2(3.14159265, 1.57079633); vec3 p = surf(vAt, 0.); vN = bow; p = p*uA.z; p.xy += uA.xy; vP = p; float d = 3.-p.z; gl_Position = vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d, d);
}`;
const SHEET_FRAG = `#version 300 es
precision highp float;
in vec2 vAt; in vec3 vN, vP; out vec4 o; uniform sampler2D uTex, uWhen; uniform vec3 uPaper, uLand, uSea, uInk, uHot; uniform vec4 uBend, uFold; uniform float uWalk, uGrain, uBe, uDark, uTime;
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
float line(float v, float w){ float f = fwidth(v); v = abs(fract(v+.5)-.5); return (1.-smoothstep(f*w*.5, f*w*.5+f, v))*min(1., .25/f); }
void main(){
  float g = h2(floor(gl_FragCoord.xy/uGrain)), curl = uBend.x, open = smoothstep(.35, .9, curl), top = mix(${rad(NORTH).toFixed(4)}, 1.571, open), foot = mix(${rad(SOUTH).toFixed(4)}, -1.571, open);
  float edge = min(min(top-vAt.y, vAt.y-foot)+open*.2, 3.14159-abs(vAt.x)+open*.2);                                    // the paper has a soft, torn edge, until its two sides meet
  if (g*.05+.012*sin(vAt.x*23.+vAt.y*31.) > edge || g > uBe*1.15) discard;
  float far = mix(smoothstep(-1.75, -.55, vP.z)*smoothstep(-1.02, -.7, vP.y*3./(3.-vP.z)), 1., max(uFold.y, smoothstep(0., .2, curl))); if (g > far*1.1) discard;            // further away it is only dust
  vec2 uv = vec2((vAt.x+${rad(MID).toFixed(5)})/6.2831853+.5, .5-vAt.y/3.14159265); bool front = gl_FrontFacing;
  float d = texture(uTex, uv).r*2.-1., px = fwidth(d)+.004, known; vec2 seen = texture(uWhen, vec2(vAt.x/6.2831853+.5, .5-vAt.y/3.14159265)).rg; seen.x *= 1.75;
  known = smoothstep(-.012, .03, uWalk+.045-seen.x-.03*(g-.5))*smoothstep(-.06, .06, seen.y-.06-.88*g);      // it ends in grains, not in a line
  float lat = line(vAt.y/.2617994, 1.), lon = line(vAt.x/.2617994, 1.)*smoothstep(1.5, 1.2, abs(vAt.y)); vec3 c = mix(uPaper, uInk, max(lat, lon)*mix(.05, .16, smoothstep(.1, .6, curl)));
  if (front && known > .001) {
    float land = smoothstep(-px, px, d), shade = texture(uTex, uv+vec2(-.0022, .0036)).r*2.-1.;                         // land lies a little higher, and throws a shadow
    vec3 sea = mix(uSea, uPaper, .25+.4*smoothstep(0., -1., d)); sea = mix(sea, uInk, max(lat, lon)*.2);
    float wave = (1.-smoothstep(.0, px*1.4, abs(d+.24)))*.5+(1.-smoothstep(.0, px*1.4, abs(d+.5)))*.32+(1.-smoothstep(.0, px*1.4, abs(d+.76)))*.18; sea = mix(sea, uHot, wave*.55); sea *= 1.-.28*smoothstep(-.1, .25, shade)*(1.-land);
    vec3 ground = mix(uLand, uPaper, .22*smoothstep(.0, 1., d))*(1.+.12*smoothstep(.25, -.2, shade)); vec3 m = mix(sea, ground, land); m = mix(m, uHot, (1.-smoothstep(px*.6, px*2., abs(d)))*.8);
    c = mix(c, m, known); float rim = known*(1.-known)*4.; c = mix(c, uHot, rim*.25);
  }
  float col = fract(vAt.x/.7853982+.5)-.5, crease = max(1.-smoothstep(0., .007, abs(col)*.785), 1.-smoothstep(0., .006, abs(vAt.y-.21))), panel = step(.5, fract(vAt.x/1.5707963)), worn = 1.-open;
  c = mix(c, uInk, (.035*panel+.02*step(.21, vAt.y)+.05*exp(-abs(col)*14.))*worn+uFold.x*.22*panel); c = mix(c, uLand, crease*.28*worn);         // where it was folded
  vec3 n = normalize(vN)*(front ? 1. : -1.); float lamp = dot(n, normalize(vec3(-.5, .62, .72))); c *= mix(1., .58+.5*smoothstep(-.35, .85, lamp), smoothstep(0., .5, curl)); if (!front) c = mix(uPaper, uSea, .5)*(.62+.3*max(lamp, 0.));
  c = mix(c, uHot, open*.35*pow(1.-clamp(abs(n.z), 0., 1.), 3.)); c *= .965+.07*g; o = vec4(c, 1.);
}`;
/* The road: solid where he has walked, dashes a little way ahead, and then nothing. */
const ROAD_VERT = `#version 300 es
precision highp float;
layout(location=0) in vec4 aAt; layout(location=1) in vec2 aSide; uniform vec3 uA; uniform float uAspect, uWide; out vec2 vS; out float vRun;
${SURF}
void main(){ vec3 p = surf(aAt.xy+aAt.zw*aSide.x*uWide, .006); vS = vec2(0., aSide.x); vRun = aSide.y; p = p*uA.z; p.xy += uA.xy; float d = 3.-p.z; gl_Position = vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d-.002, d); }`;
/* Dust over the map. What is not known yet floats about loose; when he comes by it settles, and the cities light up. */
const DOTS_VERT = `#version 300 es
precision highp float;
layout(location=3) in vec2 aW; uniform vec3 uA, uInk, uHot; uniform vec4 uPtr; uniform sampler2D uWhen; uniform float uAspect, uPx, uTime, uWalk, uBe, uDark; out vec4 vC;
${SURF}
float h(float n){ uint v=floatBitsToUint(n+.37)*747796405u+2891336453u; v=((v>>((v>>28u)+4u))^v)*277803737u; return float((v>>22u)^v)/4294967295.; }
void main(){
  float id = float(gl_VertexID); vec4 r = vec4(h(id+.5), h(id+.81), h(id+1.17), h(id+1.43)); vec2 at = aW*vec2(3.14159265,1.57079633); bool city = gl_VertexID%3==0;
  vec2 seen = textureLod(uWhen, vec2(at.x/6.2831853+.5, .5-at.y/3.14159265), 0.).rg; float known = smoothstep(0., .05, uWalk+.07-seen.x*1.75-.03*r.x)*step(.1+.8*r.y, seen.y), loose = 1.-known, c = uBend.x;
  at += loose*((r.xy-.5)*vec2(.42,.34)*(1.-.75*c)+.02*vec2(sin(uTime*.4+id), cos(uTime*.33+id*1.3))); at = clamp(at, vec2(-3.1,-1.5), vec2(3.1,1.5));
  vec3 p = surf(at, .004+loose*(.02+(.06+.5*r.w)*r.z*r.z*(1.-.78*c))+sin(known*3.14159)*.12*r.w)*uA.z; p.xy += uA.xy; float d = 3.-p.z; vec2 q = p.xy*3./d, to = q-uPtr.xy; float near = exp(-dot(to,to)*22.)*uPtr.z; q += to/(length(to)+1e-4)*near*.06*loose;
  float open = smoothstep(.35, .9, c), inside = step(mix(${rad(SOUTH).toFixed(4)}, -1.6, open), at.y)*step(at.y, mix(${rad(NORTH).toFixed(4)}, 1.6, open)), light = mix(.34+.5*r.w, city ? .95 : .0, known)*(.75+.25*sin(uTime*(.5+r.y)+id));
  light *= inside*uBe*mix(1., smoothstep(-.12, .3, bow.z), smoothstep(.2, .7, c))*mix(smoothstep(-2.6, -.9, p.z), 1., max(uFold.y, smoothstep(0., .2, c)));
  vC = vec4(mix(uInk, uHot, clamp((city ? known : 0.)+near+step(.8, r.y)*loose, 0., 1.)), clamp(light+near*.4, 0., 1.)); gl_Position = d<.3 ? vec4(3.) : vec4(q.x*d/uAspect, q.y*d, (d-4.)/3.6*d-.02, d); gl_PointSize = max(uPx*(gl_VertexID==0 ? 9.+2.*sin(uTime*2.) : 1.3+(city ? 1.5*known : 0.)+r.w*.9)*clamp(3./d, .5, 2.4)*mix(.6, 1., clamp(uMap.z, 0., 1.)), 1.);
}`;
const ROAD_FRAG = `#version 300 es
precision highp float;
in float vRun; in vec2 vS; out vec4 o; uniform float uWalk, uBe, uAhead; uniform vec3 uHot;
void main(){
  float ahead = vRun-uWalk, dash = step(fract(vRun*70.), .5), a = ahead < 0. ? 1. : dash*(1.-smoothstep(uAhead*.3, uAhead, ahead)); a *= uBe*(1.-smoothstep(.6, 1., abs(vS.y))); if (a < .02) discard; o = vec4(uHot*a, a);
}`;
/* A word printed on the paper, that stands up when he comes by. Drawn as a few layers, so the letters have a thickness. uUp: 0 = lies flat, 1 = stands. */
const POP_VERT = `#version 300 es
precision highp float;
uniform vec3 uA, uSize; uniform vec2 uAt; uniform float uAspect, uUp, uDeep, uFlat; out vec2 vP;
${SURF}
void main(){
  vP = vec2(gl_VertexID&1, gl_VertexID>>1); vec2 e = vec2((vP.x-.5)*uSize.x, (vP.y-.2)*uSize.y)/uMap.z; vP.y = 1.-vP.y; float a = uUp*uMap.w*1.12*(1.-uFlat);
  vec3 p = flat1(uAt, .004); p += vec3(e.x+uFlat*e.y*uUp*.5, e.y*cos(a)*mix(1., mix(1., .55, uUp), uFlat)+uDeep*sin(a)/uMap.z, e.y*sin(a)-uDeep*cos(a)/uMap.z*0.); p = turned(p, true)*uA.z; p.xy += uA.xy; float d = 3.-p.z;
  gl_Position = vec4(p.x*3./uAspect, p.y*3., (d-4.)/3.6*d-.01, d);
}`;
const POP_FRAG = `#version 300 es
precision highp float;
in vec2 vP; out vec4 o; uniform sampler2D uTex; uniform vec4 uTone; uniform float uGrain, uOn;
float h2(vec2 p){ p = fract(p*vec2(.1031,.1030)); p += dot(p, p.yx+33.33); return fract((p.x+p.y)*p.x); }
void main(){ float t = texture(uTex, vP).r; if (t < .02 || h2(floor(gl_FragCoord.xy/uGrain)) > uOn*1.2) discard; o = vec4(uTone.rgb*t*uTone.a, t*uTone.a); }`;
const SHEET = { light: ['#e4ebf0', '#ffffff', '#c3d8e6', '#4d7391'].map(rgb), dark: ['#33251c', '#7d5b43', '#1c130e', '#cbb9a0'].map(rgb) };      // paper, land, sea, ink
const STONE = { light: ['#dce6ed', '#ffffff', '#a9c0d0'].map(rgb), dark: ['#3b2a20', '#8a6248', '#1c120d'].map(rgb) };      // front, edges that catch the light, shade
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
  const near = list.findIndex((s) => s.at[1] < -3);
  return { from: Array.from({ length: RULES.length + 3 }, (_, n) => { const at = list.findIndex((s) => s.bay >= n - 1); return at < 0 || at > near ? near : at; }), all: new Float32Array(list.flatMap((s) => [...s.at, s.front, s.back, s.bay, s.kind, s.from, s.long, s.rnd, s.odd || +(s.bay === SLOW && (s.ring === 9 || (s.crown && s.kind !== 1)))])) };
}
/* On a slow device: the city as it was painted small, stretched to size. */
const COPY_VERT = `#version 300 es
precision highp float; out vec2 vP;
void main(){ vP = vec2(gl_VertexID&1, gl_VertexID>>1); gl_Position = vec4(vP*2.-1., 0., 1.); }`;
const COPY_FRAG = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform sampler2D uTex;
void main(){ o = texture(uTex, vP); if (o.a < .004) discard; }`;
/* The tower that is still going up, in dust, with its crane. uFloors: how many floors it has so far. */
const SITE_VERT = `#version 300 es
precision highp float;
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

const INK = { light: rgb('#34444e'), dark: rgb('#cbb9a0') };
const TEXT = { light: rgb('#0d151a'), dark: rgb('#f4ead9') };
const ACCENT = { light: rgb('#0c5a8d'), dark: rgb('#ff7b3a') };

const IDLE = 20, PHOTO_AT = SECTIONS.findIndex((s) => s.id === 'photos'), ROAD_AT = PHOTO_AT + 1, CITY_AT = ROAD_AT + 1, ARCH_AT = CITY_AT + 1, WORLD_AT = ARCH_AT + 1;

/* The towers at night, by day, at first light and in the low sun: the near ones, then the far ones. */
const TOWN = {
  light: [['#17374e', '#8badc6'], ['#6c97b5', '#d2e0ea'], ['#6a849d', '#f1d6cb'], ['#5c7285', '#efcba8']].map((p) => p.map(rgb)),
  dark: [['#1d130f', '#38241c'], ['#3d291f', '#8b6b56'], ['#2e1c17', '#7c4b3c'], ['#2b160d', '#8f4521']].map((p) => p.map(rgb)),
};

const ORB = { sun: { light: rgb('#ee8a35'), dark: rgb('#ff8a45') }, moon: { light: rgb('#4d7391'), dark: rgb('#f3e6d0') } };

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
  const build = (vert, frag) => {
    const prog = g.createProgram();
    for (const [type, src] of [[g.VERTEX_SHADER, vert], [g.FRAGMENT_SHADER, frag]]) {
      const s = g.createShader(type);
      g.shaderSource(s, src); g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) { console.error(g.getShaderInfoLog(s)); return null; }
      g.attachShader(prog, s);
    }
    g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { console.error(g.getProgramInfoLog(prog)); return null; }
    const at = {}, loc = (n) => (at[n] ??= g.getUniformLocation(prog, n));
    return { prog, loc, f: (n, ...v) => g[`uniform${v.length}f`](loc(n), ...v) };
  };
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
  const prints = {};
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
  const shots = new Map(); let grains = null, print = null;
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
  const showing = (v, last) => {                       // v: -0.5 to 0.5 while this photo is the current one; the last one waits a little, so its grains reach the next section
    const form = v < 0 ? ease(v, -0.86, -0.3) : 1 - ease(v, last ? 0.44 : 0.3, last ? 0.86 : 0.66);
    return { form, scale: v < 0 ? mix(0.62, 1, 1 - (1 - form) ** 2) + Math.max(0, v + 0.3) * 0.05 : 1.015 + v * 0.05 + (1 - form) * 0.35 };
  };

  // the years in Journey: their dust, and for the finished ones the solid type inside it
  let years = null, dusty = null, plate = null;
  const raise = () => {
    years = []; dusty = build(YEAR_VERT, SHOT_FRAG); plate = build(PLATE_VERT, WORDS_FRAG); if (!dusty || !plate) return;
    const px = weak ? 256 : 460;
    YEARS.forEach(([year], n) => spotsIn(year, (weak ? 2000 : 4600) * [1, 1.5, 2.2][Math.max(0, n - YEARS.length + 3)]).then((spots) => {
      if (!spots || g.isContextLost()) return;
      const v = g.createVertexArray(), mid = spots.wide / 2; g.bindVertexArray(v); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
      g.bufferData(g.ARRAY_BUFFER, new Float32Array(spots.flatMap(([a, b]) => [a - mid, b])), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindVertexArray(own);
      const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.ceil((spots.wide + 0.2) * px); c.height = px;
      x.fillStyle = '#000'; x.fillRect(0, 0, c.width, px); x.font = `${px}px "Faculty Glyphic"`; x.fillStyle = '#fff';
      const ahead = n === YEARS.length - 1, done = ahead ? '' : +year < THIS_YEAR ? year : year.slice(0, 3);
      const y = years[n] = { v, ahead, n: spots.length, wide: spots.wide, open: done === year ? 99 : done ? (x.measureText(year).width - x.measureText(year.slice(3)).width) / px - mid : -99 }; if (ahead) return;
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
    arcade = { stone: build(STONE_VERT, STONE_FRAG), ghost: build(GHOST_VERT, FRAG), v: g.createVertexArray(), n: 0 }; if (!arcade.stone || !arcade.ghost) return;
    const { from, all } = quarry(), blocks = g.createBuffer(); g.bindVertexArray(arcade.v); g.bindBuffer(g.ARRAY_BUFFER, blocks); g.bufferData(g.ARRAY_BUFFER, all, g.STATIC_DRAW);
    for (let n = 0; n < 4; n++) { g.enableVertexAttribArray(n); g.vertexAttribDivisor(n, 1); }
    arcade.n = all.length / 16; g.bindVertexArray(own);
    arcade.lay = (first, last) => {                     // only the arches from first to last, or all of them
      const a = first == null ? 0 : from[clamp(first + 1, 0, from.length - 1)], b = first == null ? arcade.n : from[clamp(last + 2, 0, from.length - 1)]; if (b <= a) return;
      g.bindBuffer(g.ARRAY_BUFFER, blocks); for (let n = 0; n < 4; n++) g.vertexAttribPointer(n, 4, g.FLOAT, false, 64, a * 64 + n * 16); g.drawArraysInstanced(g.TRIANGLES, 0, 30, b - a);
    };
  };

  // Where to next: the map, its dust, the road and the words that stand up
  let atlas = null, names = null, seats = null; const empty = g.createVertexArray();
  const places = g.createBuffer(); g.bindVertexArray(own); g.bindBuffer(g.ARRAY_BUFFER, places); g.bufferData(g.ARRAY_BUFFER, Int16Array.from({ length: COUNT * 2 }, () => Math.random() * 65534 - 32767), g.STATIC_DRAW); g.enableVertexAttribArray(3); g.vertexAttribPointer(3, 2, g.SHORT, true, 4, 0);
  const smooth = (wrap) => { for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, wrap], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); };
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
    at[0] = PATH[0][0] / Math.PI * 32767; at[1] = PATH[0][1] / Math.PI * 65534;                   // the first one is home
    g.bindBuffer(g.ARRAY_BUFFER, places); g.bufferSubData(g.ARRAY_BUFFER, 0, at);
    // how far he has to walk before a place is known
    const cols = 192, rows = 96, when = new Uint8Array(cols * rows * 2), steps = PATH.filter((_, i) => i % 5 === 0);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const lon = ((i + 0.5) / cols * 2 - 1) * Math.PI, lat = (0.5 - (j + 0.5) / rows) * Math.PI, wide = 0.31 + 0.06 * Math.sin(lon * 5.3 + lat * 3.1) + 0.045 * Math.sin(lat * 9.7 - lon * 4.3); let best = 9, near = 9;
      for (const [a, b, s] of steps) { const e = (lon - a + (a > Math.PI && lon < 0 ? Math.PI * 2 : 0)) * Math.cos(b), n = lat - b, v = Math.sqrt(e * e + n * n), at = Math.max(s > 1 ? 1.06 : 0, s + (v - 0.2) * 0.32) + Math.max(0, v - wide) * 3; if (at < best) best = at; if (v < near) near = v; }
      when[(j * cols + i) * 2] = Math.min(255, best / 1.75 * 255); when[(j * cols + i) * 2 + 1] = 255 * clamp((wide + 0.02 - near) / 0.12, 0, 1);       // when he comes by, and how far inside the known world it is
    }
    const tex = g.createTexture(), known = g.createTexture(); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, picture); g.generateMipmap(g.TEXTURE_2D); smooth(g.REPEAT); const sharp = g.getExtension('EXT_texture_filter_anisotropic'); if (sharp && !weak) g.texParameterf(g.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    g.bindTexture(g.TEXTURE_2D, known); g.texImage2D(g.TEXTURE_2D, 0, g.RG8, cols, rows, 0, g.RG, g.UNSIGNED_BYTE, when); g.generateMipmap(g.TEXTURE_2D); smooth(g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    const road = g.createVertexArray(); g.bindVertexArray(road); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(PATH.flatMap(([a, b, s], i) => { const p = PATH[Math.max(0, i - 1)], n = PATH[Math.min(PATH.length - 1, i + 1)], l = Math.hypot(n[0] - p[0], n[1] - p[1]), v = [-(n[1] - p[1]) / l, (n[0] - p[0]) / l]; return [a, b, ...v, -1, s, a, b, ...v, 1, s]; })), g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 24, 0); g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 24, 16);
    const pops = POPS.map(({ text, walk, up }) => {
      const px = weak ? 160 : 256, face = `${px}px "Faculty Glyphic"`, sheet = document.createElement('canvas'), y = sheet.getContext('2d'); y.font = face; const wide = y.measureText(text).width; sheet.width = Math.ceil(wide + px * 0.1); sheet.height = Math.round(px * 1.25);
      y.fillStyle = '#000'; y.fillRect(0, 0, sheet.width, sheet.height); y.font = face; y.fillStyle = '#fff'; y.fillText(text, px * 0.05, sheet.height * 0.8); const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, sheet); g.generateMipmap(g.TEXTURE_2D); smooth(g.CLAMP_TO_EDGE);
      const [lon, lat] = onPath(walk); return { tex: t, at: [lon, lat + rad(up)], wide: sheet.width / px, high: 1.25 };
    });
    const parts = { sheet: build(SHEET_VERT, SHEET_FRAG), dots: build(DOTS_VERT, FRAG), line: build(ROAD_VERT, ROAD_FRAG), pop: build(POP_VERT, POP_FRAG) }; g.bindVertexArray(own); g.useProgram(prog);
    if (Object.values(parts).every(Boolean)) Object.assign(atlas, { ...parts, tex, known, road, pops, bare: g.createVertexArray(), ready: true });
  };

  // Start modest on modest devices, then give up particles before giving up smoothness.
  const cores = navigator.hardwareConcurrency || 8, memory = navigator.deviceMemory || 8;
  const weak = cores <= 4 || memory <= 4 || navigator.connection?.saveData;
  let count = Math.round(COUNT * (location.search.includes('full') ? 1 : weak ? 0.45 : FINE ? 1 : 0.65));
  const pinned = location.search.includes('full');   // ?full keeps every particle, for judging the look
  const maxRatio = weak ? 1.25 : 1.75;

  const pal = new Float32Array(12), rect = [0, 0, 0, 0]; let worn = null, known = false;
  const c = { turn: NOW.map(() => 0), known: 0, dawn: 0, pull: [0, 1, 0], lean: [0, 0], drift: REDUCED ? 0 : 1, lite: false, tint: 0, dark: theme.current === 'dark' ? 1 : 0, px: 0, py: 0, on: 0, rest: 0, slow: 0.016, last: 0 };
  const mapped = (put) => { const m = world.map; put('uMap', ...m.look, m.zoom, m.tilt); put('uBend', m.curl, m.spin, ...m.at); put('uFold', m.fold, ease(m.x, 5.4, 5.9), 0, 0); };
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
    f('uMix', REDUCED ? Math.round(k) : k);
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
      c.turn = c.turn.map((a, n) => a - dt * (0.15 + 0.03 * Math.max(0, world.step - n)) * (1 - reading * 0.85) - dt * Math.abs(world.wind) * 1.6);
    }
    f('uStep', world.step); g.uniform1fv(loc('uTurn'), c.turn);
    const orb = (city.moon < 0 ? ORB.sun : ORB.moon), glowing = orb.light.map((v, n) => mix(v, orb.dark[n], c.dark)); f('uSky', ...city.sun, city.moon); f('uOrb', ...glowing); f('uCity', city.tones[0], REDUCED ? 1 : city.grow, A / stand(SECTIONS[CITY_AT])[2] + 0.1, city.up);
    // where nothing is worth reacting to, nothing reacts: not to the pointer, a press or the music
    const deaf = world.mood.calm * clamp(1 - Math.abs(world.section - 2) * 2);
    f('uMood', world.mood.loud, world.mood.noise, world.mood.calm); world.map.spin = REDUCED ? world.map.turn : world.map.turn + (c.roll = world.map.x < 8.3 ? (c.roll || 0) * 0.97 : (c.roll || 0) - (world.end.x > 0 ? 0 : dt * 0.07)); mapped(f); f('uArc', world.arc.cam, world.arc.zoom, world.arc.bow, REDUCED ? 0 : world.arc.clap); f('uTrip', world.trip.d * GAP, world.trip.bend, world.trip.front, world.trip.edge);
    if (deaf) { f('uPtr', c.px, c.py, REDUCED ? 0 : c.on * (1 - deaf), c.rest * (1 - deaf)); f('uBeat', REDUCED ? 0 : world.beat * (1 - deaf)); g.uniform4fv(loc('uRing'), rings.map((v, n) => (n % 4 === 3 ? v * (1 - deaf) : v))); }
    f('uKnown', c.known * c.known * (3 - 2 * c.known)); f('uDawn', c.dawn);
    // Contact: the names, the line, and the icon the dust flies to
    if (world.section > last - 1.4) {
      const e = world.end, call = world.call, spot = call?.el.isConnected ? call.el.getBoundingClientRect() : null, len = (v) => v / H * 2;
      if (!names) { names = scribe(COUNT); seats = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, seats); g.bufferData(g.ARRAY_BUFFER, names.at, g.DYNAMIC_DRAW); g.enableVertexAttribArray(4); g.vertexAttribPointer(4, 4, g.SHORT, true, 0, 0); }
      e.names = names; if (names.dirty) { names.dirty = false; g.bindBuffer(g.ARRAY_BUFFER, seats); g.bufferSubData(g.ARRAY_BUFFER, 0, names.at); }
      c.call = mix(c.call || 0, spot && !REDUCED ? call.power : 0, 1 - Math.exp(-dt * 5)); if (spot) { const to = [X(spot.left + spot.width / 2), Y(spot.top + spot.height / 2), len(spot.width) * 0.64]; c.to = c.to && c.call > 0.05 ? c.to.map((v, n) => mix(v, to[n], 1 - Math.exp(-dt * 9))) : to; }
      if (e.sent) { e.sent = Math.min(1, e.sent + dt / 2.3); if (e.sent === 1) e.sent = 0; }
      f('uCall', ...(c.to ? [c.to[0], c.to[1], c.call, c.to[2]] : [0, 0, 0, 0])); f('uEnd', ease(e.x, 0.2, 1.15), REDUCED ? 0 : e.sent); f('uQuiet', ...(e.quiet ? [X(e.quiet[0]), Y(e.quiet[1]), len(e.quiet[2]), len(e.quiet[3])] : [9, 9, 0, 0]));
      f('uHis', ...(e.his ? [X(e.his[0]), Y(e.his[1]), len(e.his[2]), 1] : [9, 9, 0, 1])); f('uHers', ...(e.hers ? [X(e.hers[0]), Y(e.hers[1]), len(e.hers[2])] : [9, 9, 0]), REDUCED ? 1 : clamp((performance.now() / 1000 - names.since) / 0.65)); f('uRule', ...(e.rule ? [X(e.rule[0]), Y(e.rule[1]), len(e.rule[2]), len(e.rule[3]) * e.mist] : [9, 9, 0, 0]));
    }
    f('uSing', world.sing || 1);
    f('uHem', box && tall ? Y(word.top) - 0.06 : -9);
    const foot = world.foot; f('uFoot', ...(foot ? [X(foot.x), Y(foot.y), 0.075] : [9, 9, 0.001]));
    // the photo being looked at lends the particles its colours
    const follow = 1 - Math.exp(-dt * 4), look = Math.abs(world.section - PHOTO_AT) < 0.5 ? world.look : null;
    if (look) g.uniform4fv(loc('uStory'), look.story);
    if (look) { look.box.forEach((v, n) => { rect[n] = c.tint < 0.02 ? v : mix(rect[n], v, follow); }); }
    g.uniform4fv(loc('uLook'), rect);
    if (look) look.tones.forEach((rgb, n) => { const t = legible(rgb, theme.current === 'dark'); for (let q = 0; q < 3; q++) pal[n * 3 + q] = c.tint < 0.02 ? t[q] : mix(pal[n * 3 + q], t[q], follow); });
    c.tint = mix(c.tint, look ? 1 : 0, follow);
    g.uniform3fv(loc('uPal'), pal); f('uTint', c.tint);
    f('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark)));
    f('uAccent', ...ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)));
    const there = world.real * (1 - c.drift) * clamp(1 - k * 4), shown = (p, wait) => { if (!p || i || intro.since < wait || !known) return 0; p.since = REDUCED ? 1 : clamp(p.since + dt / 1.8); return p.since * there; };
    const real = shown(prints.figure, 0.9), glass = world.mirror ? shown(prints.mirror, 1.3) * clamp((world.real - 0.42) / 0.58) : 0;   // the mirror lets go first, before the letters fly past it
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
      if (grains && print && album < 1) for (const [n, shot] of shots) {
        const v = at - n - 0.5, last = n === PHOTOS.length - 1; if (!shot.tex || v < -0.86 || v > (last ? 0.86 : 0.66)) continue;
        shot.since = REDUCED ? 1 : clamp(shot.since + dt / 0.9);                     // a photo that arrives late still comes together
        const s = showing(v, last), form = Math.min(s.form, shot.since), b = world.shots[n].getBoundingClientRect(), box = [X(b.left + b.width / 2), Y(b.top + b.height / 2), b.width / H, b.height / H];
        if (!b.width || form < 0.01) continue;
        const w = world.shots[n].nextElementSibling.getBoundingClientRect(), story = [X(w.left + w.width / 2), Y(w.top + w.height / 2), w.width / H, w.height / H];
        if (!REDUCED) { box[0] *= mix(0.5, 1, clamp(s.scale)); box[2] *= s.scale; box[3] *= s.scale; }
        const ar = shot.picture.naturalWidth / shot.picture.naturalHeight, to = b.width / b.height, cut = ar > to ? [(1 - to / ar) / 2, 0, to / ar, 1] : [0, (1 - ar / to) / 2, 1, ar / to];
        g.bindTexture(g.TEXTURE_2D, shot.tex);
        const total = weak ? 8000 : Math.max(9000, count * (FINE ? 3 : 2)), cols = Math.round(Math.sqrt(total * to)), rows = Math.floor(total / cols), loose = form < 0.999 && !REDUCED;
        g.useProgram(grains.prog); const q = grains.f;
        q('uBox', ...box); q('uCut', ...cut); q('uGrid', cols, rows); q('uInk', ...INK.light.map((x, m) => mix(x, INK.dark[m], c.dark))); q('uAspect', A); q('uForm', form); q('uOut', v > 0 ? 1 : 0); q('uDot', b.width * s.scale * ratio / cols * 1.5); q('uSpeck', hh / 860 * 1.9); q('uTime', t);
        q('uStory', ...story); q('uRim', 1); g.drawArrays(g.POINTS, 0, weak ? 1600 : 5000);
        if (loose) { q('uRim', 0); g.drawArrays(g.POINTS, 0, cols * rows); }
        const solid = REDUCED ? form : ease(form, 0.8, 1);
        if (solid > 0) {
          g.useProgram(print.prog); const q = print.f;
          shot.lean = [0, 1].map((k) => mix(shot.lean?.[k] || 0, REDUCED ? 0 : clamp((k ? c.py - box[1] : c.px - box[0]) / 2, -1, 1) * (k ? 0.01 : -0.01) * c.on, 1 - Math.exp(-dt * 5)));
          q('uBox', ...box); q('uCut', ...cut); q('uAspect', A); q('uGrain', Math.max(1, hh / 860 * 1.25)); q('uSolid', solid); q('uLean', ...shot.lean);
          g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        }
        if (Math.abs(v) < 0.5 && form > 0.5 && shot.tones) world.look = { box, story, tones: shot.tones };
      }
      g.useProgram(prog);
    }
    // Journey
    const road = Math.abs(world.section - ROAD_AT);
    if (road < 1 && !years) raise();
    if (road < 1 && years?.length && plate) {
      const { d, bend } = world.trip, U = stand(SECTIONS[ROAD_AT]), be = world.section < ROAD_AT ? ease(world.section - ROAD_AT, -0.45, 0) : 1 - ease(world.section - ROAD_AT, 0, 0.5), ink = INK.light.map((v, n) => mix(v, INK.dark[n], c.dark)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)), text = TEXT.light.map((v, n) => mix(v, TEXT.dark[n], c.dark));
      const yaw = c.yaw = mix(c.yaw || 0, REDUCED ? 0 : clamp(c.px / A, -1, 1) * 0.1 * c.on, 1 - Math.exp(-dt * 3));
      years.forEach((y, n) => {
        const e = d - n - 1, form = (y.ahead ? ease(e, -0.72, -0.1) : ease(e, -0.92, -0.2)) * be * (1 - c.drift), gone = clamp((e - 0.1) / 0.36); if (form < 0.01 || gone > 0.99) return;
        const z = y.ahead ? FAR_Z + e * 1.2 : NEAR + e * GAP, back = 1.7 - z, em = (y.ahead ? (tall ? 1.62 : 2.7) : 1.84 * LANE * (tall ? 0.66 : 1)) / y.wide;
        const at = y.ahead ? [tall ? 0 : RIM_X, -0.53 - em * 0.75 * (1 - ease(e, -0.6, -0.02)), z, em] : [bend * back * back * (tall ? 0.72 : 1), -0.62, z, em];
        g.useProgram(dusty.prog); g.bindVertexArray(y.v); const q = dusty.f;
        q('uA', ...U); q('uAt', ...at); q('uInk', ...ink); q('uHot', ...hot); q('uPtr', c.px, c.py, REDUCED ? 0 : c.on, 0); q('uForm', form); q('uGone', gone); q('uHow', y.ahead ? 4 : n % 4); q('uOpen', y.open); q('uWide', y.wide); q('uYaw', yaw); q('uAspect', A); q('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.3 : 1) * (y.ahead ? 1.7 : 1)); q('uTime', t);
        if (!weak && !y.ahead) { q('uWet', 1); g.drawArrays(g.POINTS, 0, y.n >> 1); }
        q('uWet', 0); g.drawArrays(g.POINTS, 0, y.n); g.bindVertexArray(own);
        const solid = ease(e, -0.24, -0.04) * (1 - ease(e, 0.05, 0.2)) * ease(be, 0.6, 1) * (1 - clamp(c.drift * 3));
        if (solid > 0.01 && y.tex) { g.useProgram(plate.prog); const w = plate.f; w('uA', ...U); w('uAt', ...at); w('uSpan', ...y.span); w('uYaw', yaw); w('uAspect', A); w('uOn', solid); w('uGrain', Math.max(1, ratio)); w('uDim1', 1); w('uText', ...text); g.bindTexture(g.TEXTURE_2D, y.tex); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
      });
      g.useProgram(prog); g.bindVertexArray(own);
    }
    // Noida
    const near = Math.abs(world.section - CITY_AT);
    if (near < 1 && !town) build2();
    if (near < 0.7 && town?.tex) {
      const U = stand(SECTIONS[CITY_AT]), be = (world.section < CITY_AT ? ease(world.section, CITY_AT - 0.7, CITY_AT - 0.1) : 1 - ease(world.section, CITY_AT, CITY_AT + 0.4)) * (1 - clamp(c.drift * 3)), local = (x, y) => [(x - U[0]) / U[2], (y - U[1]) / U[2]], at = local(c.px, c.py);
      const blend = (n) => [0, 1, 2].map((q) => [0, 1, 2, 3].reduce((sum, m) => sum + city.tones[m] * mix(TOWN.light[m][n][q], TOWN.dark[m][n][q], c.dark), 0)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark));
      if (be > 0.01) {
        g.useProgram(town.solid.prog); g.bindVertexArray(town.sheet); g.bindTexture(g.TEXTURE_2D, town.tex); const q = town.solid.f, half = A / U[2];
        q('uA', ...U); q('uAspect', A); q('uWordAt', -0.84, 0.22, 1.68 / town.wide, town.wide); q('uTone', ...city.tones); q('uNear', ...blend(0)); q('uFar', ...blend(1)); q('uLit', ...[1, 0.97, 0.87].map((v, n) => mix(v, [1, 0.87, 0.7][n], c.dark))); q('uHot', ...hot); q('uGlow', ...ORB.sun.light.map((v, n) => mix(v, ORB.sun.dark[n], c.dark)));
        q('uSun', ...local(city.sun[0], 0).slice(0, 1), 0, city.moon < 0 ? city.up : 0); q('uPtr', ...at, REDUCED ? 0 : c.on); q('uGrow', REDUCED ? 1 : city.grow); q('uOn', be); q('uWord', city.word); q('uTime', t); q('uTrain', REDUCED ? 0.5 : mix(-half - 0.6, half + 0.6, (t / 15 % 1) * 1.5)); q('uGrain', Math.max(1.35, 1.35 * ratio) / (hh / 2) / U[2]);
        q('uPan', REDUCED ? 0 : (c.px / A) * 0.03 * c.on + (city.x - 2) * 0.035); q('uDark', c.dark); q('uHalf', half);
        if (c.lite && town.copy) {
          const sw = w >> 1, sh = hh >> 1; let s = town.small;
          if (!s || s.w !== sw || s.h !== sh) {
            if (s) { g.deleteTexture(s.tex); g.deleteFramebuffer(s.fb); }
            s = town.small = { w: sw, h: sh, tex: g.createTexture(), fb: g.createFramebuffer() }; g.bindTexture(g.TEXTURE_2D, s.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, sw, sh, 0, g.RGBA, g.UNSIGNED_BYTE, null);
            for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b);
            g.bindFramebuffer(g.FRAMEBUFFER, s.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, s.tex, 0); g.bindTexture(g.TEXTURE_2D, town.tex);
          }
          g.bindFramebuffer(g.FRAMEBUFFER, s.fb); g.viewport(0, 0, sw, sh); g.clear(g.COLOR_BUFFER_BIT); q('uGrain', 2.4 * Math.max(1, ratio) / (hh / 2) / U[2]); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
          g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, w, hh); g.useProgram(town.copy.prog); g.bindTexture(g.TEXTURE_2D, s.tex); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        } else g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
        g.useProgram(town.site.prog); const e = town.site.f; e('uA', ...U); e('uHot', ...hot); e('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark))); e('uAspect', A); e('uFloors', city.floors); e('uOn', be * (REDUCED ? 1 : ease(city.grow, 0.5, 1))); e('uTime', t); e('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.2 : 1));
        g.drawArrays(g.POINTS, 0, weak ? 700 : 1500);
      }
      g.useProgram(prog); g.bindVertexArray(own);
    }
    // Principles
    const by = Math.abs(world.section - ARCH_AT), arc = world.arc;
    if (by < 1 && !arcade) mason();
    if (by < 0.6 && arcade?.n) {
      const U = stand(SECTIONS[ARCH_AT]), be = world.section < ARCH_AT ? ease(world.section, ARCH_AT - 0.55, ARCH_AT - 0.05) : 1, gone = Math.max(ease(world.section, ARCH_AT, ARCH_AT + 0.5), clamp(c.drift * 1.5)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)), ptr = [c.px, c.py, REDUCED ? 0 : c.on, 0], cam = [arc.cam, arc.zoom, arc.bow, 0];
      if (be > 0.01 && gone < 0.99) {
        g.useProgram(arcade.stone.prog); g.bindVertexArray(arcade.v); g.enable(g.DEPTH_TEST); g.clear(g.DEPTH_BUFFER_BIT); const q = arcade.stone.f, [face, top, shade] = STONE.light.map((v, n) => v.map((x, m) => mix(x, STONE.dark[n][m], c.dark)));
        q('uA', ...U); q('uAspect', A); q('uArc', ...cam); q('uPtr', ...ptr); g.uniform4fv(arcade.stone.loc('uRing'), rings); q('uBe', be); q('uOut', gone); g.uniform1fv(arcade.stone.loc('uWork'), arc.work);
        q('uFace', ...face); q('uTop', ...top); q('uShade', ...shade); q('uHot', ...hot); q('uGrain', Math.max(1, ratio)); q('uPxl', 2 / hh / U[2] / arc.zoom * 1.4); q('uHigh', hh); q('uDark', c.dark); q('uFine', ease(arc.work[4], 0.5, 1) * 1.1);
        const half = A / U[2] * 1.22 / arc.zoom + 0.3; if (arc.zoom < 0.88) arcade.lay(); else arcade.lay(Math.floor((arc.cam - half) / BAY - 0.15), Math.ceil((arc.cam + half) / BAY)); g.disable(g.DEPTH_TEST); g.bindVertexArray(own);
        g.useProgram(arcade.ghost.prog); const e = arcade.ghost.f; e('uA', ...U); e('uAspect', A); e('uArc', ...cam); e('uPtr', ...ptr); e('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark))); e('uHot', ...hot); e('uTime', t); e('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.3 : 1)); e('uOut', gone);
        arc.work.forEach((b, n) => {
          const open = n === RULES.length, form = open ? b : ease(b, 0, 0.35) * (1 - ease(b, 0.6, 1)); if (form < 0.01 || (n * BAY - arc.cam) * arc.zoom * U[2] > A + 1.3) return;
          e('uBay', n); e('uForm', form * be); e('uOpen', open ? 1 : 0); g.drawArrays(g.POINTS, 0, (open ? 5200 : 2600) * (weak ? 0.45 : 1));
        });
      }
      g.useProgram(prog); g.bindVertexArray(own);
    }
    // Where to next
    const by2 = Math.max(0, WORLD_AT - world.section);          // the globe stays until Contact has taken it apart
    if (by2 < 1.3 && !atlas) explore().catch(() => { world.lost = true; });
    if (by2 < 0.75 && atlas?.ready) {
      const m = world.map, U = stand(SECTIONS[WORLD_AT]), here7 = world.section < WORLD_AT ? ease(world.section, WORLD_AT - 0.6, WORLD_AT - 0.1) : 1 - ease(world.end.x, 0.15, 0.85), be = here7 * (1 - clamp(c.drift * 2)), pick = (set, n) => set.light[n].map((v, q) => mix(v, set.dark[n][q], c.dark)), hot = ACCENT.light.map((v, n) => mix(v, ACCENT.dark[n], c.dark)), ptr = [c.px, c.py, REDUCED ? 0 : c.on, 0];
      if (here7 > 0.01) {
        const dress = (p) => { g.useProgram(p.prog); mapped(p.f); p.f('uA', ...U); p.f('uAspect', A); }, grid = weak ? [56, 28] : [96, 48];
        g.enable(g.DEPTH_TEST); g.clear(g.DEPTH_BUFFER_BIT); g.bindVertexArray(atlas.bare);
        let q; if (be > 0.01) { dress(atlas.sheet); q = atlas.sheet.f; g.uniform2i(atlas.sheet.loc('uGrid'), ...grid); g.uniform1i(atlas.sheet.loc('uTex'), 0); g.uniform1i(atlas.sheet.loc('uWhen'), 1); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, atlas.known); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, atlas.tex);
        q('uPaper', ...pick(SHEET, 0)); q('uLand', ...pick(SHEET, 1)); q('uSea', ...pick(SHEET, 2)); q('uInk', ...pick(SHEET, 3)); q('uHot', ...hot); q('uWalk', m.walk); q('uGrain', Math.max(1, ratio)); q('uBe', be); q('uDark', c.dark); q('uTime', t); g.drawArrays(g.TRIANGLES, 0, grid[0] * grid[1] * 6); }
        g.depthMask(false);
        if (be > 0.01) { g.bindVertexArray(atlas.road); dress(atlas.line); q = atlas.line.f; q('uWide', mix(0.0085, tall ? 0.009 : 0.012, m.curl) * (tall ? 1.15 : 1) / clamp(m.zoom, 0.4, 1.4)); q('uWalk', m.walk); q('uBe', be); q('uAhead', mix(0.11, 0.5, ease(m.x, 7.2, 7.8))); q('uHot', ...hot); g.drawArrays(g.TRIANGLE_STRIP, 0, PATH.length * 2); }
        if (m.away < 0.99) {
          g.bindVertexArray(atlas.bare); dress(atlas.pop); q = atlas.pop.f; const em = tall ? A * 0.38 : Math.min(0.34, A * 0.21), text = TEXT.light.map((v, n) => mix(v, TEXT.dark[n], c.dark)), side = pick(SHEET, 2).map((v, n) => mix(v, hot[n], 0.75)), size = em * mix(1, tall ? 0.42 : 0.37, ease(m.x, 5.4, 6)); q('uGrain', Math.max(1, ratio));
          g.disable(g.DEPTH_TEST); atlas.pops.forEach((p, n) => {
            const up = m.stand[n], layers = up > 0.02 ? (weak ? 3 : 7) : 1; g.bindTexture(g.TEXTURE_2D, p.tex); q('uSize', p.wide * size, p.high * size, 0); q('uAt', ...p.at); q('uUp', up); q('uOn', mix(be, here7, up) * (1 - m.away));                    // when everything drifts apart, the words that stand stay
            if (up > 0.02) { q('uFlat', 1); q('uDeep', 0); q('uTone', 0, 0, 0, mix(0.16, 0.42, c.dark) * up * be); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); } q('uFlat', 0);
            for (let k = layers - 1; k >= 0; k--) { q('uDeep', k * size * 0.016); q('uTone', ...(k ? side : text.map((v, i) => mix(pick(SHEET, 3)[i], v, up))), k ? 1 : mix(0.5, 1, up)); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
          }); g.enable(g.DEPTH_TEST);
        }
        if (be > 0.01) { g.bindVertexArray(own); dress(atlas.dots); q = atlas.dots.f; g.uniform1i(atlas.dots.loc('uWhen'), 1); q('uInk', ...INK.light.map((v, n) => mix(v, INK.dark[n], c.dark))); q('uHot', ...hot); q('uPtr', ...ptr); q('uPx', hh / 860 * (tall ? 0.8 : 1) * (weak ? 1.3 : 1)); q('uTime', t); q('uWalk', m.walk); q('uBe', be); q('uDark', c.dark); g.drawArrays(g.POINTS, 0, Math.min(count, weak ? 4200 : 9000)); }
        g.depthMask(true); g.disable(g.DEPTH_TEST);
      }
      g.useProgram(prog); g.bindVertexArray(own);
    }
    if (here > 0.6 && band) {
      const { prog: words, f: q, loc: where } = band, text = TEXT.light.map((v, n) => mix(v, TEXT.dark[n], c.dark));
      g.useProgram(words);
      // an orbit's words wait out of sight, so the first of them is just coming round to the front when it appears
      strips.forEach((strip, n) => { const start = -Math.PI / 2 - strip.first * Math.PI * 2 + (REDUCED ? 0 : 0.65); if (world.step < n - 0.55 || here < 0.7 || strip.off == null) strip.off = start - c.turn[n]; });
      g.uniform1fv(where('uTurn'), NOW.map((_, n) => c.turn[n] + (strips[n]?.off || 0)));
      q('uStep', world.step); q('uA', ...S); q('uPtr', c.px, c.py, REDUCED ? 0 : c.on, 0); q('uAspect', A); q('uTall', cut * 1.5); q('uWind', REDUCED ? 0 : world.wind + world.swell); q('uBeat', REDUCED ? 0 : world.beat); q('uGrain', Math.max(1, ratio)); q('uText', ...text);
      strips.forEach((strip, n) => {
        const on = clamp((here - 0.7) / 0.3) * (n ? clamp((world.step - n + 0.55) / 0.5) : 1) * (1 - clamp(c.drift * 3)); if (!strip || on < 0.01) return;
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
      q('uMirror', ...at, glass); q('uAspect', A); q('uTime', t); q('uDark', c.dark); q('uGrain', grain); q('uReal', glass); q('uSoft', 3 / (R * hh)); q('uLean', ...c.lean); q('uPull', ...c.pull);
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
    if (!field) fail();
    else fetch(figureUrl).then((r) => r.json()).then((s) => { if (!gone) { field.fill(Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))); loaded('figure'); } }).catch(() => { if (!gone) { field.stop(); fail(); } });
    const move = () => {
      const i = clamp(Math.floor(world.section), 0, SECTIONS.length - 1), n = SECTIONS[Math.min(i + 1, SECTIONS.length - 1)].glow, a = SECTIONS[i].glow, k = world.section - i;
      const W = innerWidth, H = innerHeight, over = 1 - ease(Math.abs(world.section - CITY_AT), 0.06, 0.45), at = sunAt(W, H);
      gsap.set(glow.current, { x: mix(mix(a[0], n[0], k) * W, at.x, over), y: mix(mix(a[1], n[1], k) * H, at.foot, over) });
      if (over || sky.current.dataset.on) {              // over Noida, the sky of the hour
        sky.current.dataset.on = over ? '1' : ''; if (over) sky.current.style.height = `${Math.round(world.plain ? H : onScreen(CITY_AT, 0, 0, 0, W, H).foot)}px`;
        [...sky.current.children].forEach((e, m) => gsap.set(e, { autoAlpha: over * world.city.tones[m] }));
      }
      const dawn = world.plain ? 0 : ease(world.trip.edge, 0.35, 1) * (1 - ease(Math.abs(world.section - ROAD_AT), 0, 0.5));   // first light, behind the year ahead
      if (dawn) {
        const A = W / H, { x, foot, s } = onScreen(ROAD_AT, A < 0.9 ? 0 : RIM_X, -0.5, FAR_Z, W, H), bow = Math.round(standing(SECTIONS[ROAD_AT], A)[2] * s * H / 2 * (1.9 * A + 0.6) ** 2 / 0.68);
        if (bow !== curve) sun.current.style.setProperty('--bow', `${curve = bow}px`);       // the light stops at the same curve as the horizon
        gsap.set(sun.current, { x, y: foot, opacity: dawn });
      } else if (curve) gsap.set(sun.current, { opacity: 0 });
      if (still.current) gsap.set(still.current, { opacity: clamp(1 - world.section * 1.6), xPercent: -50, x: 0 });
    };
    gsap.ticker.add(move);
    return () => { gone = true; field?.stop(); gsap.ticker.remove(move); };
  }, []);

  // Without view transitions, the new theme spreads from the switch as a ring, and the particles feel it pass.
  useEffect(() => {
    const colour = theme === 'dark' ? '#0e0a08' : '#f1f4f6';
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
   Changing theme. The other theme is a liquid: a drop of it falls (or, on a
   phone, it wells up at the toggle), and the page fills with it from the
   bottom. A view transition holds a picture of the old theme while the new one
   is live underneath, so every letter changes exactly where the surface meets
   it. GSAP is the only clock. Browsers without view transitions get the ring
   of colour in Background instead.
--------------------------------------------------------------------------- */
const POINTS = 64, FRAMES = 30;
function surface(t, x0, W, H) {                      // the waterline from left to right, t from 0 to 1
  const level = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2, swell = Math.sin(Math.PI * t) * H * 0.034, crown = Math.sin(Math.min(1, t * 2.4) * Math.PI) * H * 0.2;
  return Array.from({ length: POINTS + 1 }, (_, i) => {
    const u = i / POINTS, d = (u * W - x0) / (70 + W * 0.3 * t);
    return [u * W, H * (1.07 - level * 1.18) - swell * (0.62 * Math.sin(u * 7 + t * 8) + 0.38 * Math.sin(u * 15 - t * 11)) - crown * Math.exp(-d * d)];
  });
}
const poly = (pts) => `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;

function Flood({ theme, setTheme }) {
  const fall = useRef(null), splash = useRef(null), rim = useRef(null), live = useRef(theme), busy = useRef(false);
  live.current = theme;

  useEffect(() => {
    const root = document.documentElement;
    const change = (x, y) => {
      const next = live.current === 'dark' ? 'light' : 'dark', W = innerWidth, H = innerHeight;
      const swap = (from) => { flushSync(() => setTheme({ name: next, from })); try { localStorage.setItem('theme', next); } catch { /* private window */ } };
      if (REDUCED || !document.startViewTransition) { swap(REDUCED ? null : { x, y }); busy.current = false; return Promise.resolve(); }
      world.cut = true; root.classList.add('pouring');
      const shown = document.startViewTransition(() => swap(null));
      shown.ready.then(() => {
        const lines = Array.from({ length: FRAMES + 1 }, (_, n) => surface(n / FRAMES, x, W, H)), ms = 1000;
        const body = root.animate({ clipPath: lines.map((l) => poly([...l, [W, H + 400], [0, H + 400]])) }, { duration: ms, fill: 'both', pseudoElement: '::view-transition-new(root)' });
        const edge = rim.current.animate({ clipPath: lines.map((l) => poly([...l, ...l.map(([a, b]) => [a, b + 3]).reverse()])) }, { duration: ms, fill: 'both' });
        body.pause(); edge.pause();
        ripple(x, H, 2);
        const clock = { t: 0 };
        gsap.timeline({ onComplete: () => { body.finish(); edge.cancel(); } })
          .to(clock, { t: ms, duration: 1.25, ease: 'none', onUpdate: () => { body.currentTime = edge.currentTime = Math.min(clock.t, ms - 0.1); } }, 0)
          .fromTo(world, { swell: 0 }, { swell: 0.55, duration: 0.45, ease: 'power2.out' }, 0).to(world, { swell: 0, duration: 0.9, ease: 'power2.inOut' }, 0.45);
        [...splash.current.children].forEach((el, n, all) => {   // a few beads thrown up where it lands
          const side = (n / (all.length - 1)) * 2 - 1, high = H * (0.27 + 0.15 * ((n * 5) % 7) / 7) * (1 - 0.35 * Math.abs(side)), long = 0.95;
          gsap.timeline().set(el, { x, y: H + 12, scale: 0.5 + ((n * 3) % 5) / 6, autoAlpha: 1 })
            .to(el, { x: x + side * (50 + W * 0.05), duration: long, ease: 'none' }, 0)
            .to(el, { y: H - high, duration: long * 0.42, ease: 'power2.out' }, 0).to(el, { y: H + 20, duration: long * 0.58, ease: 'power2.in' }, long * 0.42).to(el, { scale: 0, duration: 0.2 }, long * 0.6).set(el, { autoAlpha: 0 });
        });
      }).catch(() => {});                            // skipped, for example because the tab was hidden: the theme has changed anyway
      return shown.finished.catch(() => {}).finally(() => { world.cut = false; busy.current = false; root.classList.remove('pouring'); });
    };
    /* pour({ x, y }): change here. With size, a drop of that size falls from there first. */
    world.pour = ({ x, y, size }) => {
      if (busy.current) return Promise.resolve();
      busy.current = true;
      if (!size || REDUCED) return change(x, y);
      return new Promise((done) => {
        const far = innerHeight - y + size, time = 0.2 + 0.34 * Math.sqrt(far / innerHeight);
        gsap.timeline({ onComplete: () => { gsap.set(fall.current, { autoAlpha: 0 }); change(x, innerHeight).then(done); } })
          .set(fall.current, { x, y, xPercent: -50, yPercent: -50, width: size, height: size, scaleX: 0.9, scaleY: 1.12, autoAlpha: 1, backgroundColor: live.current === 'dark' ? '#f1f4f6' : '#0e0a08' })
          .to(fall.current, { y: innerHeight + size, duration: time, ease: 'power2.in' }, 0)
          .to(fall.current, { scaleX: 0.74, scaleY: 1.42, duration: time, ease: 'power1.in' }, 0);
      });
    };
    return () => { world.pour = null; };
  }, [setTheme]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <i ref={fall} className="invisible absolute left-0 top-0 block rounded-full" />
      <div ref={rim} className="rim absolute inset-0 bg-accent" />
      <div ref={splash} className="splash absolute inset-0">{Array.from({ length: 9 }, (_, n) => <i key={n} className="invisible absolute -left-2 -top-2 block size-4 rounded-full bg-bg" />)}</div>
    </div>
  );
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
  const { label, hug, down } = state, on = state.on && !state.quiet;
  const spring = { type: 'spring', stiffness: 420, damping: 32 };
  return (
    <div aria-hidden="true" className="pointer pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <div ref={ring} className="absolute left-0 top-0">
        <AnimatePresence>
          {on && label && (
            <motion.span
              key={label}
              className="absolute whitespace-nowrap rounded-full bg-accent px-3.5 py-1.5 text-[15px] font-medium leading-tight text-bg"
              style={{ left: hug ? 0 : 24, top: hug ? hug.h / 2 + 8 : 24, translateX: hug ? '-50%' : 0, originX: hug ? 0.5 : 0, originY: 0 }}
              initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.12 } }}
              transition={spring}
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
        <motion.i className="absolute block size-2 rounded-full bg-accent" style={{ x: '-50%', y: '-50%' }} animate={{ opacity: on && !hug ? 1 : 0, scale: down ? 2.2 : 1 }} transition={spring} />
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

const standing = (s, A) => (s.low && !FINE && A > 1.75 ? s.low : A < 0.9 ? (s.fit ? [0, s.tall[1], A / s.fit] : s.tall) : [s.x * A, s.y, s.size * Math.min(1, A / 1.35)]);
const waveAt = (x, t, low = 0) => { const { loud, calm } = world.mood, v = x + low * loud * 2.1; return (Math.sin(v * 2.4 + t * 0.9) * 0.11 + Math.sin(v * 5.3 - t * 1.4) * 0.05) * (1 + 0.55 * loud) * (1 - calm) - low * loud * 0.68; };   // same line as in the shader; low = 1 is its second half on tall screens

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
function placeGuide(i, inside, t, W, H, unit) {
  const A = W / H, tall = A < 0.9;
  switch (SECTIONS[i].id) {
    case 'home': { const b = beside('home'), n = Math.max(b.n, 58); return { x: b.x + n * 0.32, foot: b.foot, s: n / unit, face: 0, look: 'you' }; }
    case 'contact': {                               // from the top of the globe down to the line, where he keeps the place for you and stands beside your name
      const { x, spot, hop, pace } = world.end, { at, top } = world.map, a = onScreen(i, at[0], at[1] + top * 0.985, 0, W, H), go = ease(x, 0.3, 1.15), on = clamp(Math.abs(pace || 0)); if (!spot) return { x: a.x, foot: a.foot, s: 1, face: 1.2, look: null, stroll: 0.5 };
      return { x: mix(a.x, spot[0], go), foot: mix(a.foot, spot[1], go) - (REDUCED ? 0 : Math.sin(go * Math.PI) * 0.9 + (hop || 0) * 0.45) * unit, s: 1, face: go < 0.6 ? 1.2 : Math.sign(pace || 0) * 1.15 * on, look: go < 0.6 ? null : world.end.look || 'you', stroll: go < 0.6 ? 0.5 * (1 - go) : on, hi: x > LAST - 0.6 && !on, cheer: world.end.sent > 0.12 && world.end.sent < 0.7 };
    }
    case 'now': { const c = onScreen(i, 0, 0, 0, W, H); return { x: c.x, foot: c.foot + unit * 0.12, s: 1, face: 0, look: 'you' }; }
case 'energy': {                                // he runs along the line, throws his arms up, and when it is only noise he shrugs and turns away
      const { x, loud } = world.mood, at = world.yeah || { end: W * 0.86, damn: W * 0.7 }, px = mix(mix(W * 0.1, at.end, ease(x, 0.05, 0.75)), at.damn, ease(x, 2.5, 2.85)), line = lineAt(px, t, W, H, tall ? 1 : 0);
      return { x: px, foot: line.foot - 1 - (REDUCED ? 0 : Math.abs(Math.sin(t * 5.5)) * unit * 0.16 * ease(loud, 0.6, 1)), s: 1, face: x < 0.75 ? 0.5 : 0, look: x > 0.8 && x < 2.8 ? 'you' : null, cheer: loud > 0.6, shrug: x > 2.8 };
    }
    case 'photos': {                                // on the edge of the photo in front of you; he jumps across when the next one comes
      const n = clamp(Math.floor(world.roll), 0, PHOTOS.length - 1), v = world.roll - n - 0.5, b = world.shots?.[n]?.getBoundingClientRect(); if (!b?.width) return { x: W / 2, foot: H * 0.2, s: 1, face: 0, look: 'you' };
      const foot = Math.max(b.top, world.shots[n].offsetTop) + Math.min(b.width, b.height) * 0.035, hop = REDUCED ? 0 : Math.max(0, Math.cos(clamp((0.5 - Math.abs(v)) / 0.18) * Math.PI / 2)) * unit * 0.8;
      return { x: clamp(b.left + b.width * (n % 2 ? 0.24 : 0.76), unit * 0.5, W - unit * 0.5), foot: Math.max(foot - hop, Math.min(foot, unit * 1.05 + (FINE ? 80 : 6))), s: 1, face: 0, look: 'you' };
    }
    case 'journey': { const z = 0.75, back = 1.7 - z; return { ...onScreen(i, tall ? world.trip.bend * back * back * 0.72 : world.trip.bend * back * back - 0.075, -0.62, z, W, H), s: 1, face: Math.PI, look: null }; }
    case 'noida': { const x = world.city.x, out = A / standing(SECTIONS[i], A)[2]; return { ...onScreen(i, out * (tall ? mix(-0.7, 0.86, ease(x, 0.2, 3.1)) : mix(-0.2, 0.7, ease(x, 0.2, 3.1))), -0.012, 0, W, H), s: 1, face: x > 0.25 && x < 3 ? 0.75 : 0.2, look: 'sky' }; }   // he walks through the day, along the foot of the city
    case 'principles': { const { gx, pace } = world.arc, on = clamp(Math.abs(pace) * 2.2); return { ...onScreen(i, ...inArc(gx, DECK, 0.03), W, H), s: 1, face: Math.sign(pace) * 1.15 * on, look: 'you', stroll: on }; }   // he walks on what is just being laid
    default: {                                      // along the road on the map, and when the paper has closed, on top of the world
      const { walk, pace, curl, at, top } = world.map, on = clamp(Math.abs(pace) * 2), up = ease(curl, 0.2, 0.75), a = onScreen(i, ...onMap(...onPath(Math.min(walk, 1))), W, H), b = onScreen(i, at[0], at[1] + top * 0.985, 0, W, H);
      return { x: mix(a.x, b.x, up), foot: mix(a.foot, b.foot, up) - (REDUCED ? 0 : Math.sin(up * Math.PI) * unit * 0.8), s: 1, face: mix(Math.sign(pace) * 1.15 * on, 1.2, up), look: up > 0.5 ? null : 'you', stroll: mix(on, 0.5, up) };
    }
  }
}

const VIEW = 2.25, FOOT = 0.913;                      // his world is 2.25 units tall in the canvas; feet sit at 91% of it

async function startGuide(canvas, theme) {
  const [{ WebGLRenderer, Scene, PerspectiveCamera, BufferGeometry, BufferAttribute, SkinnedMesh, Skeleton, Bone, MeshStandardMaterial, HemisphereLight, DirectionalLight, Vector3, Quaternion, Color }, file] = await Promise.all([
    import('three'), fetch(guideUrl).then((r) => { if (!r.ok) throw new Error('guide'); return r.arrayBuffer(); }),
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
  const warm = new Color(), tint = (light, k, a, b) => light.color.set(a).lerp(warm.set(b), k);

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
    let k = raw - i; const air = REDUCED ? 0 : Math.sin(Math.PI * k); k = REDUCED ? Math.round(k) : k * k * (3 - 2 * k);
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
    tint(sky, c.dark, '#ffffff', '#ffedd9'); sky.groundColor.set('#a9b8c2').lerp(warm.set('#4a3022'), c.dark); sky.intensity = mix(2.3, 1.9, c.dark);
    tint(key, c.dark, '#ffffff', '#ffe9d2'); key.intensity = mix(2.4, 3.1, c.dark);
    tint(rim, c.dark, '#5aa6e0', '#ff7b3a'); rim.intensity = mix(2, 3.4, c.dark);
    accent.value.set('#3d9be0').lerp(warm.set('#ff7b3a'), c.dark);

    const e = api.egg, shake = api.charge * api.charge * 0.02 * Math.sin(time * 70), beat = REDUCED ? 0 : world.beat;
    // headphones pop on with a little bounce, in the colour of the theme
    c.speed += (((world.playing ? 1 : 0) - c.phones) * 260 - c.speed * 17) * Math.min(dt, 0.03); c.phones = REDUCED ? +world.playing : c.phones + c.speed * Math.min(dt, 0.03);
    for (const f of [him, other]) { f.j.phones.scale.setScalar(Math.max(c.phones, 0.001)); for (const m of f.worn) { m.visible = c.phones > 0.05; m.color.set('#2f8fd6').lerp(warm.set('#ff7b3a'), c.dark); } }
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
  const active = useActive(), [ready, setReady] = useState(false), [holding, setHolding] = useState(false), [met, setMet] = useState(false), [says, setSays] = useState('');

  const wave = () => { const g = guide.current; if (g && !REDUCED && world.mood.calm * clamp(2 - Math.abs(world.section - 2) * 2) < 0.5 && !gsap.isTweening(g)) gsap.timeline().to(g, { wave: 1, duration: 0.35, ease: 'power2.out' }).to(g, { wave: 0, duration: 0.4, ease: 'power2.inOut' }, 1.5); };

  useEffect(() => { world.say = (text) => { setSays(text); setTimeout(() => setSays((w) => (w === text ? '' : w)), 3200); }; return () => { world.say = null; }; }, []);

  // He greets people by the time where they are. On the first visit he also says what to do with him.
  const hello = () => {
    if (world.section > 0.2) return;
    const t0 = gsap.ticker.time;
    let first = true; try { first = !localStorage.getItem('met-guide'); localStorage.setItem('met-guide', '1'); } catch { /* storage is blocked: say it anyway */ }
    const part = greeting(), lines = [part === 'Up late' ? 'Up late?' : part, ...(first ? ['Tap me'] : [])];
    let at = 0; setSays(lines[0]);
    const step = () => {
      const t = gsap.ticker.time - t0, left = world.section > 0.25, n = left ? lines.length : t < 2.8 ? 0 : t < (first ? 9 : 4) ? (first ? 1 : 0) : lines.length;
      if (n === at) return;
      const was = lines[at]; at = n;
      setSays((w) => (w === was ? lines[n] || '' : w));                              // someone pressed him meanwhile: leave his words alone
      if (n >= lines.length) gsap.ticker.remove(step);
    };
    gsap.ticker.add(step);
  };

  useEffect(() => {
    let gone = false, idle;
    const begin = () => startGuide(canvas.current, live).then((g) => {
      if (gone) { g.stop(); return; }
      guide.current = g; loaded('guide');
      intro.after(1.5, () => { if (gone) return; setReady(true); gsap.to(g.him.born, { value: 1, duration: REDUCED ? 0 : 1.4, ease: 'power1.inOut', onComplete: () => { wave(); hello(); } }); });
      g.other.born.value = 1;
    }).catch(() => loaded('guide'));                 // the page works without him
    const wait = () => { idle = window.requestIdleCallback ? requestIdleCallback(begin, { timeout: 1500 }) : setTimeout(begin, 300); };
    if (intro.on) begin(); else if (document.readyState === 'complete') wait(); else addEventListener('load', wait, { once: true });
    const follow = () => { const b = guide.current?.box; if (b) gsap.set(hit.current, { x: clamp(b.x, 28, innerWidth - 28), y: b.y, width: Math.max(48, b.h * 0.5), height: b.h, xPercent: -50, yPercent: -100 }); const w = talk.current?.querySelector('p')?.offsetWidth; if (b && w) { const at = clamp(b.x, 28, innerWidth - 28), most = innerWidth - 10 - w / 2 - at, free = world.section > SECTIONS.length - 1.3 && world.end.clear, need = free ? Math.max(0, free[0] - at + w / 2) : 0, up = free && need > most ? Math.max(0, b.y - b.h - 4 - free[1]) : 0; gsap.set(talk.current, { x: Math.min(need && !up ? need : 0, most), y: -up }); } };      // his words never cover the name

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
  const end = active === NAMES.length - 1, label = met ? '' : holding ? 'Keep holding' : end ? 'Hold me' : `Next, ${NAMES[active + 1]}`;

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
            {says && <motion.p key={says} className="absolute bottom-0 whitespace-nowrap rounded-full bg-accent px-3.5 py-1.5 text-[15px] font-medium leading-tight text-bg" style={{ x: '-50%' }}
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
const ROUND = Array.from({ length: 40 }, (_, i) => i / 40 * Math.PI * 2);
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
  return { state, toggle, live };
}

const SAYS = { idle: 'Play soundtrack', on: 'Pause', paused: 'Keep playing', done: 'Play again' };

/* The words, with the time that is left. */
function Left({ live }) {
  const time = useRef(null);
  useEffect(() => { let was = ''; const tick = () => { const s = clock(live.current.left); if (s !== was && time.current) time.current.textContent = was = s; }; gsap.ticker.add(tick); return () => gsap.ticker.remove(tick); }, [live]);
  return <span ref={time} aria-hidden="true" className="font-normal tabular-nums text-muted">{clock(live.current.left)}</span>;
}
const Words = ({ state, live, brief }) => <span className="flex items-baseline gap-2.5 whitespace-nowrap text-[17px] font-medium text-ink">{SAYS[state]}{!brief && <Left live={live} />}</span>;
/* Play turns into pause: two halves of a triangle part into two bars. */
function PlayPause({ on, ...rest }) {
  const spring = REDUCED ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 };
  return (
    <g {...rest}>
      <motion.path initial={false} animate={{ d: on ? 'M-6 -7L-2 -7L-2 7L-6 7Z' : 'M-5 -8L2 -4L2 4L-5 8Z' }} transition={spring} />
      <motion.path initial={false} animate={{ d: on ? 'M2 -7L6 -7L6 7L2 7Z' : 'M1.6 -4.2L9 0L9 0L1.6 4.2Z' }} transition={spring} />
    </g>
  );
}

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
    <motion.button ref={root} type="button" onClick={toggle} aria-pressed={on} aria-label={SAYS[state]} data-hug className="glass relative block max-w-full overflow-hidden rounded-full text-left" style={{ height: TALL }}
      initial={false} animate={{ width }} transition={REDUCED ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: wave ? 24 : 30 }}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setNear(true); }} onPointerLeave={() => setNear(false)} onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setNear(true); }} onBlur={() => setNear(false)}>
      <Bars track={track} shape={wave ? 'wave' : on ? 'pause' : near ? 'awake' : 'play'} width={long} height={TALL} />
      <motion.span className="absolute top-0 flex h-full items-center" style={{ left: TALL - 4 }} initial={false} animate={{ opacity: open && !wave ? 1 : 0, x: open && !wave ? 0 : -10 }} transition={{ duration: REDUCED ? 0 : 0.2 }}><span ref={words}><Words state={state} live={live} brief={brief} /></span></motion.span>
      <motion.span aria-hidden="true" className="absolute top-0 flex h-full items-center text-[15px]" style={{ left: long - 54 }} initial={false} animate={{ opacity: wave ? 1 : 0 }} transition={{ duration: REDUCED ? 0 : 0.25, delay: wave && !REDUCED ? 0.2 : 0 }}><Left live={live} /></motion.span>
    </motion.button>
  );
}

/* And the name is an equalizer too. Its five letters stretch up from the line they stand on. */
function useName(live) {
  const high = useRef(new Float32Array(NAME.length)), was = useRef('');
  useSpectrum(live, ({ dt, loud }) => {
    const h = high.current, near = clamp(1 - scrollY / (innerHeight * 0.18));
    for (let i = 0; i < h.length; i++) { const want = loud([0.02, 0.24, 0.44, 0.62, 0.78][i]) * near; h[i] = mix(h[i], want, 1 - Math.exp(-dt * (want > h[i] ? 20 : 8))); }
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
const SPRING = REDUCED ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 34 };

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

/* A sun that melts into a moon. */
function SunMoon({ dark }) {
  const id = useId();
  return (
    <motion.svg viewBox="0 0 24 24" aria-hidden="true" className="size-[22px]" initial={false} animate={{ rotate: dark ? -28 : 90 }} transition={SPRING}>
      <mask id={id}><rect width="24" height="24" fill="#fff" /><motion.circle cy="8" fill="#000" initial={false} animate={{ cx: dark ? 16.5 : 30, r: dark ? 7.2 : 5 }} transition={SPRING} /></mask>
      <motion.circle cx="12" cy="12" fill="currentColor" mask={`url(#${id})`} initial={false} animate={{ r: dark ? 8.6 : 4.8 }} transition={SPRING} />
      <motion.g stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" style={{ transformOrigin: '12px 12px' }} initial={false} animate={{ scale: dark ? 0.2 : 1, opacity: dark ? 0 : 1 }} transition={SPRING}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <path key={a} d="M12 3.6V1.8" transform={`rotate(${a} 12 12)`} />)}
      </motion.g>
    </motion.svg>
  );
}

/* Touch screens: one knob that stretches across its track, front edge first, while its sun melts into a moon. */
function Toggle({ dark }) {
  const fast = REDUCED ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 34 }, slow = REDUCED ? { duration: 0 } : { type: 'spring', stiffness: 190, damping: 24 };
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label="Dark mode" className="relative h-11 w-[72px] shrink-0 rounded-full"
      onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(); world.pour?.({ x: b.left + b.width / 2, y: b.top + b.height / 2 }); }}>
      <i className="absolute inset-x-0 inset-y-1 rounded-full bg-ink/10" />
      <motion.span className="absolute inset-y-1 grid place-items-center overflow-hidden rounded-full bg-accent text-bg" initial={false} animate={{ left: dark ? 36 : 0, right: dark ? 0 : 36 }} transition={{ left: dark ? slow : fast, right: dark ? fast : slow }}><SunMoon dark={dark} /></motion.span>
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
const liquid = (w, l, r, h, s, hang) => {             // s: how far the bottom swings behind the top; hang: the theme drop
  const B = 58, R = 29, f = Math.min(26, h / 2), q = Math.min(30, h / 2), a = B + f, b = B + h - q, m = (b - a) * 0.5;
  const drop = h < 1 ? '' : `H${r + f}Q${r} ${B} ${r} ${a}C${r} ${a + m} ${r + s} ${b - m} ${r + s} ${b}A${q} ${q} 0 0 1 ${r + s - q} ${B + h}H${l + s + q}A${q} ${q} 0 0 1 ${l + s} ${b}C${l + s} ${b - m} ${l} ${a + m} ${l} ${a}Q${l} ${B} ${l - f} ${B}`;
  return `M${R} 0H${w - R}A${R} ${R} 0 0 1 ${w - R} ${B}${hang}${drop}H${R}A${R} ${R} 0 0 1 ${R} 0Z`;
};
/* The theme hangs from the bar as a drop of the other theme: a bulb on a neck that thins as you pull it. Pull far enough and it lets go. */
const REST = 92, SNAP = 104, BULB = 31;
const smooth = (v) => { const t = clamp(v); return t * t * (3 - 2 * t); };
const thread = (p) => p.slice(1, -1).map((a, i) => `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${((a[0] + p[i + 2][0]) / 2).toFixed(1)} ${((a[1] + p[i + 2][1]) / 2).toFixed(1)}`).join('') + `L${p.at(-1)[0].toFixed(1)} ${p.at(-1)[1].toFixed(1)}`;
function drip(x, lean, h) {                          // x: where it hangs, lean: how far the bulb swings aside, h: how far down it reaches
  const B = 58, grow = smooth(h / 66), thin = clamp((h - REST) / SNAP), R = Math.max(0.1, BULB * grow * (1 - thin * 0.08)), cy = B + h - R, neck = mix(R * 0.74, 4, thin ** 0.6), side = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, y = mix(B, cy, t), up = cy - y, ball = up < R ? Math.sqrt(R * R - up * up) : 0, e = Math.max(8 - Math.abs(ball - neck), 0) / 8;
    side.push([x + lean * smooth(t), Math.max(ball, neck) + (e * e * 2 + (8 + 16 * grow) * Math.exp((B - y) / 8)) * (1 - t) ** 1.5, y]);
  }
  const right = side.map(([c, half, y]) => [c + half, y]), left = side.map(([c, half, y]) => [c - half, y]).reverse();
  return { cy, R, d: `H${right[0][0].toFixed(1)}${thread(right)}A${R.toFixed(1)} ${R.toFixed(1)} 0 0 1 ${left[0][0].toFixed(1)} ${cy.toFixed(1)}${thread(left)}` };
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
  const [over, to, leave] = useHover(), list = useRef(null), nav = useRef(null), glass = useRef(null), edge = useRef(null), well = useRef(null), want = useRef(null), last = useRef(active), bead = useRef(null), drop = useRef({ h: 0, v: 0, x: 0, vx: 0 });
  const link = typeof over === 'number', at = link ? over : active;
  if (link && over !== THEME) last.current = over;
  want.current = link && over !== THEME ? over : null;
  drop.current.out = over === THEME;

  useEffect(() => {
    let l = 0, r = 0, h = 0, v = 0, s = 0, sv = 0, was = '';
    const flow = (_, ms) => {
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

      // the theme drop: a loose spring while it hangs, a tight one while it is held or let go
      const t = drop.current, hang = t.gone ? 0 : t.auto ? REST + SNAP * 1.6 : t.held ? REST + t.held.down : t.out && h < 30 ? REST : 0, tight = t.held || t.auto;
      if (REDUCED) { t.h = hang; t.x = t.held?.side ?? 0; } else for (let n = 0; n < 2; n++) {
        t.v += ((hang - t.h) * (tight ? 900 : hang ? 230 : 330) - t.v * (tight ? 50 : hang ? 12 : 26)) * dt / 2; t.h += t.v * dt / 2;
        t.vx += (((t.held?.side ?? 0) - t.x) * (t.held ? 700 : 190) - t.vx * (t.held ? 42 : 9)) * dt / 2; t.x += t.vx * dt / 2;
      }
      if (!hang && t.h < 1) { t.h = 0; t.v = 0; }
      const icon = list.current.lastElementChild, at = list.current.offsetLeft + icon.offsetLeft + 22, dripping = t.h > 0 ? drip(at, t.x, t.h) : null;
      if (dripping) {
        gsap.set(bead.current, { x: at + t.x, y: dripping.cy, scale: dripping.R / BULB, autoAlpha: t.h > 26 && !t.gone ? 1 : 0 });
        if (h) r = Math.min(r, at - 52);
        if (t.h - REST > SNAP * (t.auto ? 0.7 : 0.96) && !t.gone) letGo(at + t.x, dripping.cy);
      } else gsap.set(bead.current, { autoAlpha: 0 });

      const d = liquid(w, l, r, h, s * Math.min(1, h / DEEP), dripping?.d || '');
      if (d === was) return;
      was = d;
      glass.current.style.clipPath = glass.current.style.webkitClipPath = `path('${d}')`;
      edge.current.setAttribute('d', d);
      gsap.set(well.current, { x: l + s * 0.6, width: r - l, height: Math.max(0, h) });
    };
    const letGo = (x, y) => {
      const t = drop.current, b = nav.current.getBoundingClientRect();
      t.gone = true; t.held = null; t.auto = false; t.v = -700;
      world.pour({ x: b.left + x, y: b.top + y, size: 2 * BULB - 14 }).then(() => { t.gone = false; });
    };
    gsap.ticker.add(flow);
    return () => gsap.ticker.remove(flow);
  }, []);

  // pull the drop, or press the icon or the drop and it falls by itself
  const press = () => { const t = drop.current, b = nav.current.getBoundingClientRect(); if (t.gone) return; if (REDUCED) world.pour({ x: b.right, y: b.top }); else t.auto = true; };
  const take = (e) => { if (e.button || drop.current.gone) return; e.currentTarget.setPointerCapture?.(e.pointerId); drop.current.held = { x: e.clientX, y: e.clientY, down: 0, side: 0 }; };
  const pull = (e) => { const g = drop.current.held; if (!g) return; const dy = e.clientY - g.y; g.down = dy > 0 ? dy : dy * 0.25; g.side = clamp((e.clientX - g.x) * 0.8, -90, 90); g.moved ||= Math.hypot(dy, e.clientX - g.x) > 5; };
  const loose = (e) => { const g = drop.current.held; if (!g) return; drop.current.held = null; if (e.type === 'pointerup' && !g.moved) press(); };

  // after a click the bar changes width under a pointer that has not moved: that is not pointing at something else
  const parked = useRef(null), point = (i) => (e) => { const p = parked.current; if (p && Math.hypot(e.clientX - p[0], e.clientY - p[1]) < 3) return; parked.current = null; to(i); };
  const click = (id) => (e) => { go(id)(e); parked.current = e.detail ? [e.clientX, e.clientY] : null; to(null, 0); };
  return (
    <nav ref={nav} aria-label="Sections" {...leave} onKeyDown={(e) => { if (e.key === 'Escape') to(null, 0); }} className="relative flex h-[58px] p-[7px]">
      <div ref={glass} onClick={over === THEME ? undefined : click(NAV[last.current][0])} className="glass liquid absolute left-0 top-0 w-full" style={{ height: 300 }} />
      <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-[300px] w-full overflow-visible"><path ref={edge} fill="none" stroke="color-mix(in srgb, var(--text) 16%, transparent)" /></svg>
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
            <Swell on={at === THEME} name="Theme"><SunMoon dark={theme === 'dark'} /></Swell>
          </button>
        </li>
      </ul>
      <div ref={well} aria-hidden="true" className="pointer-events-none absolute left-0 top-[58px] h-0 overflow-hidden text-ink">
        <AnimatePresence initial={false}>
          <motion.div key={last.current} className="absolute left-1/2 top-0" style={{ width: PEEK[NAV[last.current][0]], height: DEEP, x: '-50%' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: REDUCED ? 0 : 0.25, delay: REDUCED ? 0 : 0.06 } }} exit={{ opacity: 0, transition: { duration: REDUCED ? 0 : 0.1 } }}><Glimpse i={last.current} /></motion.div>
        </AnimatePresence>
      </div>
      <div ref={bead} aria-hidden="true" data-hug data-cursor="Pull" onPointerDown={take} onPointerMove={pull} onPointerUp={loose} onPointerCancel={loose} className="pour invisible absolute -left-6 -top-6 grid size-12 touch-none select-none place-items-center rounded-full"><SunMoon dark={theme !== 'dark'} /></div>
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
    <motion.nav ref={box} aria-label="Sections" className="glass overflow-hidden rounded-[28px] p-1.5" initial={false} animate={{ width: Math.min(open ? 380 : 340, innerWidth - 28) }} transition={SPRING}>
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
        <Toggle dark={theme === 'dark'} />
      </div>
    </motion.nav>
  );
}

function useWide() {
  const q = '(min-width: 1024px) and (hover: hover)';
  const [wide, set] = useState(() => media(q).matches);
  useEffect(() => { const m = media(q), read = () => set(m.matches); m.addEventListener('change', read); return () => m.removeEventListener('change', read); }, []);
  return wide;
}

function Navbar(props) {
  const active = useActive(), wide = useWide();
  return wide
    ? <header className="pointer-events-none fixed inset-x-0 top-5 z-30 flex justify-center text-ink"><div className="enter pointer-events-auto" style={{ '--at': '1.1s', '--from': '-26px' }}><NavLiquid active={active} {...props} /></div></header>
    : <header className="pointer-events-none fixed inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-30 flex justify-center text-ink"><div className="enter pointer-events-auto" style={{ '--at': '1.1s', '--from': '26px' }}><NavTouch active={active} {...props} /></div></header>;
}

/* ---------------------------------------------------------------------------
   Home. The name is not finished: its last letter is dust that the figure keeps
   giving, and Tarun stands beside it at the same height. As you scroll, the
   letter sets, and the name leaves letter by letter for the navbar.
--------------------------------------------------------------------------- */
/* Letter heights in the heading typeface, in em, and how far the "a" tucks under the "T". */
const FACE = { x: 0.563, cap: 0.781, kern: -0.1 };
const NAME = [...'Tarun'];

/* The profile photo in its own round frame. The background's canvas draws it, so it is made of the same dust and light as the page;
   this holds its place, notices what touches the glass, and stands in with a plain picture where there is no 3D. */
function Portrait() {
  const root = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const el = root.current, m = world.mirror = { el, wet: [] };
    const touch = (x, y, power) => { m.wet.unshift({ x, y, power, t: performance.now() / 1000 }); m.wet.length = Math.min(m.wet.length, 5); };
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
      if (world.word) Object.assign(world.word, { em, solid, top: slots[0].getBoundingClientRect().top });
      const now = `${at.map((a) => a.t.toFixed(4))} ${solid.toFixed(3)} ${dust.open.toFixed(3)} ${gone} ${innerWidth} ${innerHeight} ${intro.set.map((v) => v.toFixed(2))} ${intro.last.toFixed(2)}`;
      if (now === key && berths[0] === berth) return;
      key = now; berth = berths[0];
      const seat = (i) => (REDUCED ? +gone : late(at[i].t)), left = REDUCED ? +gone : clamp(at[0].t * 2.2 - 0.8), door = document.querySelector('[data-opens]'), open = REDUCED ? +gone : dust.open;
      gsap.set(ghost, { opacity: 0.16 * (1 - solid) * intro.last ** 4 });
      const before = document.querySelector('[data-before]'); if (before) gsap.set(before, { opacity: 1 - left, scale: 1 - 0.4 * left });      // Home's icon waits in the navbar until the name arrives; on touch there is none
      if (door) gsap.set(door, { width: (door.firstChild.offsetWidth + 1) * open, autoAlpha: open });
      const base = foot.getBoundingClientRect().bottom;
      el.style.setProperty('--floor', `${(base - slots[0].getBoundingClientRect().top).toFixed(1)}px`);
      letters.forEach((l, i) => {
        const t = at[i].t, opacity = (i === last ? solid * intro.last : intro.set[i]) * (1 - late(t));
        gsap.set(berths[i], { opacity: seat(i) });
        if (!t) { gsap.set(l, { x: 0, y: 0, scale: 1, opacity }); return; }
        const a = slots[i].getBoundingClientRect(), b = berths[i].getBoundingClientRect(), tall = em * (i ? FACE.x : FACE.cap), x = a.left + a.width / 2, y = base - tall / 2;
        gsap.set(l, { transformOrigin: `${a.width / 2}px ${y - a.top}px`, x: (b.left + b.width / 2 - x) * across(t), y: (b.top + b.height / 2 - y) * up(t), scale: Math.pow(11.4 / tall, away(t)), opacity });
      });
    };
    let line;
    if (!REDUCED) {
      const below = !wide, words = all('[data-leaves]', el);   // on phones the navbar is below: the words clear the way first
      line = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: el, start: 'top top', end: () => `+=${innerHeight * 0.8}`, scrub: FINE ? true : 0.25 } });
      line.to(dust, { solid: 1, duration: 0.4 }, 0.12).to(dust, { open: 1, duration: 0.35 }, below ? 0.6 : 0.3);
      at.forEach((a, i) => line.to(a, { t: 1, duration: 1 }, (below ? 0.3 : 0.06) + i * 0.13));
      line.to(world, { real: 0, duration: 0.9 }, 0.1);
      line.to(words, { opacity: 0, y: below ? -16 : -36, duration: below ? 0.3 : 0.5, stagger: below ? 0.02 : 0.09 }, below ? 0 : 0.62);
    }
    gsap.ticker.add(place); place();
    return () => { gsap.ticker.remove(place); line?.scrollTrigger.kill(); line?.kill(); gsap.set(all('[data-leaves]', el), { clearProps: 'all' }); world.real = 1; };
  }, [wide]);

  return (
    <section ref={root} id="home" data-section tabIndex={-1} className="relative min-h-[190svh] outline-none"
      onFocus={(e) => { if (e.target !== root.current && e.target.matches(':focus-visible') && scrollY > innerHeight * 0.2) world.go('home', true); /* the keyboard came back to something that has faded out */ }}>
      <div className="sticky top-0 flex h-[100svh] flex-col justify-end gap-6 px-[clamp(18px,5vw,84px)] pb-[max(12svh,104px)] wide:flex-row wide:items-end wide:justify-between wide:gap-0 wide:pb-[max(8svh,92px)] lg:pb-[9svh]">
        <p className="sr-only">A photo of me in a mirror, holding a phone and blurred by movement. From the waist down I turn into dust.</p>
        <h1 aria-label="Tarun" className="display name relative shrink-0 whitespace-nowrap leading-[0.8]">
          {NAME.map((c, i) => (
            <span key={c} data-slot aria-hidden="true" data-cursor={i === NAME.length - 1 ? 'Still building' : undefined} className="relative inline-block" style={i === 1 ? { marginLeft: `${FACE.kern}em` } : undefined}>
              {i === NAME.length - 1 && <><span data-origin className="inline-block h-[1ex] w-0 align-baseline" /><span data-ghost className="absolute left-0 top-0">{c}</span></>}
              <span data-letter className="inline-block will-change-transform"><span data-sing className="inline-block">{c}</span></span>
            </span>
          ))}
          <N of="home" />
        </h1>
        <div className="relative wide:w-[clamp(200px,20vw,330px)]">
          <p className="display text-[clamp(1.3rem,1.95vw,2.1rem)] leading-[1.22]">
            {['Still learning,', 'still building,', 'and nowhere', 'near finished.'].map((l, i) => <span key={l} data-leaves className="wide:block"><span className="enter" style={{ '--at': `${0.7 + i * 0.13}s` }}>{l}</span> </span>)}
          </p>
          <div data-leaves className="mt-5 wide:mt-7"><div className="enter" style={{ '--at': '1.35s' }}><Sound /></div></div>
        </div>
      <div className="portrait absolute"><Portrait /></div>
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
      const mine = ++turn, chars = window.Intl?.Segmenter ? [...new Intl.Segmenter().segment(text)].map((v) => v.segment) : [...text], [n1, ...sets] = await Promise.all(['n', ...chars].map((ch) => (ch.trim() ? glyph(ch) : null))); if (mine !== turn || !n1) return;
      const left = chars.map((ch, n) => widthOf(chars.slice(0, n + 1).join('')) - widthOf(ch)), share = chars.map((ch, n) => (sets[n] ? 0.12 + widthOf(ch) : 0)), all = share.reduce((a, b) => a + b, 0), LINE = chars.length, rest = all ? 0.12 : 1;
      let same = 0; while (was && same < was.length && was[same] === chars[same]) same++;
      const slot = (id) => (letter[id] === -2 ? LINE : letter[id] < same ? letter[id] : -1), want = [...share.map((v) => (all ? v / all * (1 - rest) : 0)), rest], have = want.map(() => 0); let count = 0; for (let id = 0; id < total; id++) if (id % 6) { count++; if (slot(id) >= 0) have[slot(id)]++; }
      const keep = have.map((v, n) => (v ? Math.min(1, want[n] * count / v) : 0)), short = want.map((v, n) => Math.max(0, v * count - have[n] * keep[n])), gap = short.reduce((a, b) => a + b, 0) || 1, k = clamp((now - this.since) / 0.65), m = k * k * (3 - 2 * k);
      for (let id = 0; id < total; id++) {
        const q = id * 4;
        if (id % 6 === 0) { const s = n1[(id / 6 * 7) % n1.length | 0]; at[q] = at[q + 2] = s[0] / EM * 32767; at[q + 1] = at[q + 3] = s[1] / EM * 32767; continue; }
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

function Section({ id, wide, tall = 190, children }) {
  return (
    <section id={id} data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: `${tall}svh` }}>
      <div className={`sticky top-0 flex h-[100svh] flex-col justify-end px-[clamp(18px,5vw,84px)] pb-[max(9svh,92px)] lg:justify-center lg:pb-0 ${wide ? '' : 'lg:w-[56%]'}`}>{children}</div>
    </section>
  );
}

/* Now: one sentence whose verb changes as each orbit forms. Where the orbits stand still or cannot be drawn, their words are written out too. */
function Now() {
  const root = useRef(null), [written, setWritten] = useState(REDUCED);
  useLayoutEffect(() => {
    const all = (q) => [...root.current.querySelectorAll(q)], lines = all('[data-line]'), items = all('[data-verb]').map((n, k) => ({ letters: [...n.children], line: lines[k] })), slow = REDUCED ? 0 : 1;
    let at = -1;
    items.forEach((n) => { gsap.set(n.letters, { yPercent: 125 }); gsap.set(n.line, { opacity: 0, y: 16 }); });
    const tick = () => {
      if (world.plain) setWritten(true);
      const n = world.section < 0.6 ? -1 : Math.round(world.step); if (n === at) return;
      const up = n > at ? 1 : -1, was = items[at], next = items[n]; at = n;
      if (was) { gsap.to(was.letters, { yPercent: -125 * up, duration: 0.4 * slow, stagger: 0.022 * slow, ease: 'power2.in', overwrite: true }); gsap.to(was.line, { opacity: 0, y: -12 * up * slow, duration: 0.3 * slow, ease: 'power1.in', overwrite: true }); }
      if (next) { gsap.fromTo(next.letters, { yPercent: 125 * up }, { yPercent: 0, duration: 0.75 * slow, delay: was ? 0.3 * slow : 0, stagger: 0.03 * slow, ease: 'power3.out', overwrite: true }); gsap.fromTo(next.line, { opacity: 0, y: 16 * up * slow }, { opacity: 1, y: 0, duration: 0.7 * slow, delay: (was ? 0.5 : 0.25) * slow, ease: 'power2.out', overwrite: true }); }
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); items.forEach((n) => gsap.killTweensOf([...n.letters, n.line])); };
  }, []);
  const big = 'display text-[min(2.9rem,9.7vw)] wide:text-[clamp(2.9rem,6.1vw,6.2rem)] leading-[1.02] tracking-[-0.02em]';
  return (
    <Section id="now" tall={80 + NOW.length * 70}>
      <div ref={root}>
        <div className={`${big} flex gap-x-[0.24em] wide:block`}>
          <h2>Now</h2>
          <div aria-hidden="true" className="-mb-[0.24em] grid overflow-clip pb-[0.24em]">{NOW.map((n) => <p key={n.doing} data-verb className="col-start-1 row-start-1 whitespace-nowrap">{[...n.doing].map((l, i) => <span key={i} className="inline-block">{l}</span>)}</p>)}</div>
        </div>
        <div aria-hidden="true" className="mt-4 grid text-[clamp(1.1rem,1.5vw,1.4rem)] leading-normal text-muted wide:mt-6">{NOW.map((n) => <p key={n.doing} data-line className="col-start-1 row-start-1 max-w-[30ch] text-pretty">{n.line}{written && <span className="mt-1 block text-ink">{n.on.join(', ')}</span>}</p>)}</div>
        <dl className="sr-only">{NOW.map((n) => <div key={n.doing}><dt>{n.doing}</dt><dd>{n.line} {n.on.join(', ')}</dd></div>)}</dl>
      </div>
    </Section>
  );
}

/* Hell yeah / I don't give a damn. One is as loud as the page can be, the other as quiet: the size of the words is how much I care.
   The big letters stand on the line and ride it. */
const YEAH = ['Hell', 'yeah'], WHY = [
  ['I’m drawn to things that spark curiosity, ', 'challenge my creativity, ', 'and push me to become better.'],
  ['Whether it’s cars, ', 'technology, ', 'gaming, ', 'design, ', 'fitness, ', 'or building something from scratch, ', 'if it excites me, ', 'I’m all in.'],
];
// the noise: [words, left and top in % on a wide screen, the same on a tall one, size in rem]
const NOISE = [['trends', 13, 22, 10, 10, 2], ['validation', 58, 14, 48, 17, 1.5], ['approval', 80, 38, 64, 50, 1.3], ['superficiality', 32, 36, 14, 24, 1.3], ['unnecessary drama', 40, 53, 20, 57, 1.7], ['empty promises', 9, 58, 8, 44, 1.5], ['things without substance', 72, 82, 16, 70, 1.2]]
function Energy() {
  const root = useRef(null);
  useLayoutEffect(() => {
    const el = root.current, all = (q) => [...el.querySelectorAll(q)], one = (q) => el.querySelector(q);
    const letters = all('[data-big]'), row = one('[data-yeah]'), why = all('[data-why]'), damn = one('[data-damn]'), noise = all('[data-noise]'), first = one('[data-first]'), said = one('[data-said]'), value = one('[data-value]'), litter = all('[data-litter]'), lines = [0, 1].map((k) => why.filter((n) => +n.dataset.why === k));
    const marks = [...row.querySelectorAll('[data-base]')]; let at = [], low = [], base = [], size = 0, key = '';
    const measure = () => {
      at = letters.map((n) => row.offsetLeft + n.offsetLeft + n.offsetWidth / 2); low = letters.map((_, k) => +(k > 3 && innerWidth / innerHeight < 0.9)); base = marks.map((n) => n.offsetTop + n.offsetHeight); size = parseFloat(getComputedStyle(row).fontSize);
      const unit = clamp(innerWidth * 0.065, 58, 104), flat = onScreen(2, 0, 0, 0, innerWidth, innerHeight).foot, mark = damn.querySelector('[data-base]');
      world.yeah = { end: Math.min(row.offsetLeft + marks[1].offsetLeft + unit * 0.42, innerWidth - unit * 0.36), damn: damn.offsetLeft + damn.offsetWidth + unit * 0.3 };
      gsap.set(damn, { y: flat - mark.offsetTop - mark.offsetHeight - 5 }); gsap.set(said, { y: flat + 16 }); gsap.set(value, { y: innerHeight < 520 ? innerHeight * 0.2 : flat + 16 + said.offsetHeight + 8 });
    };
    const tick = (time) => {
      const { x } = world.mood, near = Math.abs(world.section - 2) < 1, now = `${innerWidth} ${innerHeight} ${row.offsetWidth} ${damn.offsetWidth}`;
      if (now !== key) { key = now; measure(); }
      if (!near) return;
      const t = REDUCED ? 8 : time, top = el.getBoundingClientRect().top, H = innerHeight, clock = performance.now() / 1000;
      gsap.set(first, { opacity: 1 - ease(x, 0.5, 0.72), y: -40 * ease(x, 0.5, 0.75) * (REDUCED ? 0 : 1) });
      letters.forEach((n, k) => {
        const grow = REDUCED ? +(x > 1) : ease(x, 0.66 + k * 0.022, 0.92 + k * 0.022), drop = ease(x, 1.9 + (k * 0.37 % 1) * 0.12, 2.14 + (k * 0.37 % 1) * 0.12), on = grow > 0.002 && drop < 0.999;
        const { foot, tilt } = lineAt(at[k], t, innerWidth, H, low[k]), stands = base[k > 3 ? 1 : 0];
        // a press runs along the line and throws the letters up as it passes
        const hop = REDUCED ? 0 : world.rings.reduce((sum, e) => { const age = clock - e.t, d = Math.abs(at[k] - e.x) / H * 2; return age > 2.5 ? sum : sum + Math.exp(-(((d - age * 1.5) * 5) ** 2)) * e.power * Math.exp(-age * 0.9); }, 0) + world.beat * 0.35 * Math.abs(Math.sin(k * 1.9 + Math.floor(world.count)));
        const shake = drop > 0 || REDUCED ? 0 : ease(x, 1.8, 1.92) * Math.sin(time * 60 + k * 2) * 0.012 * size;
        gsap.set(n, { opacity: on ? 1 : 0, transformOrigin: `50% ${stands - n.offsetTop}px`, x: shake, y: foot - top - stands - hop * size * 0.22 + drop * drop * H * 0.9, rotation: -tilt * 27 * (1 - drop) + drop * (k % 2 ? 70 : -55), scaleY: Math.max(grow, 0.001) * (1 + hop * 0.12) });
      });
      lines[0].forEach((n, k) => { n.dataset.lit = x > 1.08 + k * 0.08 ? '1' : ''; });
      lines[1].forEach((n, k) => {                                              // everything that excites me gives the line a kick
        const lit = x > 1.46 + k * 0.045 ? '1' : ''; if (lit && !n.dataset.lit && x < 1.9 && !REDUCED) ripple(at[(k * 5 + 1) % 8], lineAt(at[(k * 5 + 1) % 8], t, innerWidth, H, low[(k * 5 + 1) % 8]).foot, 0.75);
        n.dataset.lit = lit;
      });
      gsap.set(lines[0][0].parentElement, { opacity: ease(x, 0.92, 1.06) * (1 - ease(x, 1.36, 1.42)) }); gsap.set(lines[1][0].parentElement, { opacity: ease(x, 1.4, 1.47) * (1 - ease(x, 1.88, 1.98)) });
      litter.forEach((n, k) => {
        const drop = ease(x, 2.34 + k * 0.02, 2.62 + k * 0.02), on = ease(x, 1.96 + k * 0.03, 2.04 + k * 0.03) * +(drop < 0.98), j = REDUCED ? 0 : 1 - drop;
        gsap.set(n, { opacity: on * 0.85, x: j * Math.sin(time * 31 + k * 9) * 1.6, y: j * Math.cos(time * 27 + k * 5) * 1.6 + drop * drop * H * 1.1, rotation: (k % 2 ? 24 : -18) * drop });
      });
      gsap.set(value, { opacity: ease(x, 2.86, 2.94) });
      gsap.set(noise[0], { opacity: ease(x, 2.02, 2.12) }); gsap.set(noise[1], { opacity: ease(x, 2.58, 2.68) }); gsap.set(damn, { opacity: ease(x, 2.72, 2.8) });
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); world.yeah = null; };
  }, []);
  return (
    <section id="energy" data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: '400svh' }}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <p data-first className="display absolute inset-x-[clamp(18px,5vw,84px)] bottom-[max(9svh,92px)] max-w-[24ch] text-[clamp(1.9rem,4.4vw,4.4rem)] leading-[1.06] tracking-[-0.015em] wide:bottom-auto wide:top-[21svh]">I’m selective about where my time, attention, and energy go.</p>
        <h2 data-yeah className="display yeah absolute top-0 whitespace-nowrap leading-none"><span className="sr-only">Hell yeah</span><span aria-hidden="true">{YEAH.map((w) => <span key={w} className="block wide:mr-[0.24em] wide:inline-block wide:last:mr-0">{[...w].map((l, k) => <span key={k} data-big className="inline-block opacity-0">{l}</span>)}<i data-base className="inline-block h-px w-0 align-baseline" /></span>)}</span></h2>
        {WHY.map((parts, k) => <p key={k} className="why absolute inset-x-[clamp(18px,5vw,84px)] max-w-[34ch] text-[clamp(1.1rem,1.5vw,1.4rem)] leading-normal text-muted opacity-0 wide:max-w-none">{parts.map((w) => <span key={w} data-why={k} className="last:whitespace-nowrap">{w}</span>)}</p>)}
        <p className="sr-only">I don’t chase trends, validation, or approval. I have little patience for superficiality, unnecessary drama, empty promises, or things without substance.</p>
        {NOISE.map(([w, x, y, a, b, size]) => <span key={w} data-litter aria-hidden="true" className="clear absolute left-(--a) top-(--b) whitespace-nowrap opacity-0 wide:left-(--x) wide:top-(--y)" style={{ '--x': `${x}%`, '--y': `${y}%`, '--a': `${a}%`, '--b': `${b}%`, fontSize: `${size}rem` }}>{w}</span>)}
        <h2 data-damn className="display damn clear absolute top-0 whitespace-nowrap text-[clamp(1.25rem,1.7vw,1.6rem)] leading-none opacity-0">I don’t give a damn.<i data-base aria-hidden="true" className="inline-block h-px w-0 align-baseline" /></h2>
        <p data-said className="damn clear absolute top-0 text-[17px] leading-snug text-ink"><span data-noise className="opacity-0">If it’s just noise,</span><span data-noise className="opacity-0"> I couldn’t care less.</span></p>
        <p data-value className="damn clear absolute top-0 max-w-[min(44ch,80vw)] text-[17px] leading-snug text-muted opacity-0">I value authenticity over appearances, individuality over imitation, and meaningful experiences over meaningless noise.</p>
      </div>
    </section>
  );
}

/* Photos: one at a time, each with its own story. The photo is drawn in the background canvas, over the empty place it has here;
   without it, the place holds the picture itself. */
function Photos() {
  const root = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const all = (q) => [...root.current.querySelectorAll(q)], tales = all('[data-tale]'), boxes = world.shots = all('[data-shot]');
    const tick = () => {
      if (world.plain) setPlain(true);
      if (Math.abs(world.section - PHOTO_AT) > 1.1) return;
      tales.forEach((n, k) => { const v = world.roll - k - 0.5, on = REDUCED ? +(Math.abs(v) < 0.4) : v < 0 ? ease(v, -0.46, -0.32) : 1 - ease(v - (k === tales.length - 1) * 0.12, 0.28, 0.4); gsap.set(n, { opacity: on, y: REDUCED ? 0 : (v < 0 ? 26 : -26) * (1 - on) }); if (world.plain) gsap.set(boxes[k], { opacity: on }); });
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); world.shots = null; };
  }, []);
  return (
    <section id="photos" data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: `${PHOTOS.length * 62 + 85}svh` }}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <h2 className="sr-only">Photos</h2>
        {PHOTOS.map((p, k) => (
          <figure key={p.name} className="shot absolute inset-0 m-0 grid">
            <div data-shot {...(plain ? {} : { role: 'img', 'aria-label': p.alt })} className="frame overflow-hidden" style={{ '--r': p.ratio }}>{plain && <img src={p.small} alt={p.alt} loading="lazy" className="h-full w-full object-cover" />}</div>
            <figcaption data-tale className={`clear px-[clamp(18px,5vw,84px)] opacity-0 wide:w-[clamp(210px,23vw,360px)] wide:px-0 ${k % 2 ? 'wide:-order-1' : ''}`}>
              <h3 className="display text-[clamp(1.7rem,max(3.1vw,4.4vmin),3.2rem)] leading-[1.06] tracking-[-0.01em]">{p.name}</h3>
              <p className="mt-2 max-w-[36ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-pretty text-muted wide:mt-3">{p.story}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

/* Journey: the years stand on the road in the background canvas; here are the words beside them. Without the canvas, the year is written out too. */
function Journey() {
  const root = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const words = [...root.current.querySelectorAll('[data-year]')];
    const tick = () => {
      if (world.plain) setPlain(true);
      if (Math.abs(world.section - ROAD_AT) > 1.1) return;
      words.forEach((n, k) => { const v = world.trip.x - k - 0.5, on = REDUCED ? +(Math.abs(v) < 0.4) : v < 0 ? ease(v, k ? -0.42 : -0.6, k ? -0.24 : -0.35) : 1 - (k === words.length - 1 ? ease(v, 0.43, 0.55) : ease(v, 0.22, 0.34)); gsap.set(n, { opacity: on, y: REDUCED ? 0 : (v < 0 ? 26 : -26) * (1 - on) }); });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  const at = `clear absolute inset-x-0 top-[59.5svh] short:top-auto short:bottom-[84px] px-[clamp(18px,5vw,84px)] wide:right-auto wide:top-auto wide:w-[clamp(280px,37vw,640px)] wide:pr-0 ${FINE ? 'wide:bottom-[21svh]' : 'wide:bottom-[25svh]'}`;   // on a wide screen the words stand on the same ground as the year
  return (
    <section id="journey" data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: `${(YEARS.length + 1) * 82 + 85}svh` }}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <h2 className="sr-only">Journey</h2>
        <div className={at}><p data-year className="opacity-0 display max-w-[15ch] text-[clamp(2rem,max(3.6vw,5.4vmin),3.9rem)] leading-[1.08] tracking-[-0.015em] text-balance">{OPENING}</p></div>
        {YEARS.map(([year, title, text]) => (
          <div key={year} className={at}><div data-year className="opacity-0">
            <h3 className="display max-w-[13ch] text-[clamp(1.8rem,max(3.3vw,4.8vmin),3.5rem)] leading-[1.06] tracking-[-0.012em] text-balance"><span className={plain ? 'mb-3 block text-[2.2em] leading-none text-accent' : 'sr-only'}>{year}{plain ? '' : ': '}</span>{title}</h3>
            <p className="mt-3 max-w-[34ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal short:mt-2 short:text-[16px] short:leading-[1.36] wide:max-w-[min(34ch,26vw)] text-pretty text-muted wide:mt-4">{text}</p>
          </div></div>
        ))}
      </div>
    </section>
  );
}

/* Noida: one whole day over the city, ending at the hour it really is there. The time travels with the sun. */
function Noida() {
  const root = useRef(null);
  useEffect(() => {
    const words = [...root.current.querySelectorAll('[data-beat]')], time = root.current.querySelector('[data-time]'); let said = '';
    const tick = () => {
      if (Math.abs(world.section - CITY_AT) > 1.1) return;
      const { x, hour, sun, now, up } = world.city, W = innerWidth, H = innerHeight, at = sunAt(W, H), here = clamp(1 - Math.abs(world.section - CITY_AT) * 2.4);
      words.forEach((n, k) => { const v = x - k - 0.5, on = REDUCED ? +(Math.abs(v) < 0.4) : v < 0 ? ease(v, k ? -0.4 : -0.6, k ? -0.2 : -0.35) : 1 - (k === words.length - 1 ? ease(v, 0.43, 0.55) : ease(v, 0.24, 0.38)); gsap.set(n, { opacity: on, y: REDUCED ? 0 : (v < 0 ? 26 : -26) * (1 - on) }); });
      const text = now ? `${timeOf(hour)} now` : timeOf(hour); if (text !== said) time.textContent = said = text;
      gsap.set(time, { xPercent: -50, yPercent: -100, x: clamp(at.x, 60, W - 60), y: Math.min(at.foot - sun[2] * H / 2 - 14, onScreen(CITY_AT, 0, 1.24, 0, W, H).foot), opacity: here * up * ease(x, 0.08, 0.3) });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  const at = 'clear absolute inset-x-0 top-[60.5svh] short:top-auto short:bottom-[84px] px-[clamp(18px,5vw,84px)] wide:right-auto wide:top-[max(16svh,104px)] low:top-[8svh] wide:pr-0';
  const head = 'display text-[clamp(1.8rem,max(3.3vw,4.8vmin),3.5rem)] leading-[1.06] tracking-[-0.012em] text-balance', small = 'mt-3 max-w-[34ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-pretty text-muted low:mt-2';
  return (
    <section id="noida" data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: `${4 * 88 + 85}svh` }}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <p data-time aria-hidden="true" className="clear absolute left-0 top-0 opacity-0 text-[17px] font-medium tabular-nums" />
        <div className={at}><div data-beat className="opacity-0"><h2 className="display text-[clamp(2.6rem,6.4vw,6rem)] leading-[1.02] tracking-[-0.02em] low:text-[2.6rem]">Noida</h2><p className={small}>This is home, and a big part of who I am.</p></div></div>
        <div className={at}><p data-beat className="opacity-0 display max-w-[24ch] text-[clamp(1.5rem,max(2.3vw,3.4vmin),2.5rem)] leading-[1.16] tracking-[-0.01em] text-pretty low:max-w-[30ch]">Everything on this site was made here, somewhere between ambition and a very long list of small details.</p></div>
        <div className={at}><p data-beat className={`opacity-0 ${head}`}>The light changes.</p></div>
        <div className={at}><div data-beat className="opacity-0"><p className={head}>The place stays home.</p><p className={small}>This is the light here right now.</p></div></div>
      </div>
    </section>
  );
}

/* Principles: the arcade stands in the background canvas; the words stand inside its arches and move with them. */
function Principles() {
  const root = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const words = [...root.current.querySelectorAll('[data-rule]')], when = [[0.5, -0.6, -0.35, 0.12, 0.28], ...RULES.map((r) => [r.at, ...r.say]), [CODA_AT, -0.32, -0.14, 0.42, 0.52]]; let fit = '';
    const tick = () => {
      if (world.plain) setPlain(true);
      if (Math.abs(world.section - ARCH_AT) > 1.1) return;
      const { x, cam } = world.arc, W = innerWidth, H = innerHeight, unit = standing(SECTIONS[ARCH_AT], W / H)[2] * H / 2;
      if (fit !== (fit = `${W} ${H}`)) { const s = root.current.style, crown = onScreen(ARCH_AT, 0, CURVE + SPAN_R, 0, W, H).foot; s.setProperty('--open', `${Math.round(unit * SPAN_R * 2)}px`); s.setProperty('--crown', `${Math.round(crown)}px`); s.setProperty('--bank', `${Math.round(W / 2 + (-1 + 0.29 - arcIn(0, W, H).cam) * unit)}px`); }
      words.forEach((n, k) => {
        const [at, a, b, d, e] = when[k], v = x - at, on = REDUCED ? +(v === 0) : ease(v, a, b) * (1 - ease(v, d, e)), home = k ? (k - 1) * BAY : arcIn(0, W, H).cam;
        gsap.set(n, { autoAlpha: on, xPercent: k ? -50 : 0, x: (world.plain ? 0 : (home - cam) * unit), y: REDUCED ? 0 : (v < 0 ? 18 : -18) * (1 - on) });
      });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  const inside = 'clear absolute left-1/2 top-[calc(var(--crown)+var(--open)*0.27)] short:top-[calc(var(--crown)+var(--open)*0.2)] wide:top-[calc(var(--crown)+var(--open)*0.15)] low:top-[calc(var(--crown)+var(--open)*0.07)] w-[calc(var(--open)*0.8)] wide:w-[calc(var(--open)*0.86)] text-center', body = 'mx-auto mt-3 max-w-[36ch] text-[clamp(17px,calc(var(--open)*0.031),20px)] leading-normal text-balance text-muted wide:mt-4 low:mt-1.5 low:max-w-[37ch] low:text-[15px] low:leading-[1.36] short:mt-2 short:text-[16px] short:leading-[1.36]';
  const head = 'display mx-auto max-w-[14ch] whitespace-pre-line text-[clamp(1.6rem,calc(var(--open)*0.1),3.4rem)] wide:text-[clamp(1.6rem,calc(var(--open)*0.082),3.4rem)] leading-[1.06] tracking-[-0.012em] text-balance short:text-[1.5rem] low:text-[1.5rem]';
  return (
    <section id="principles" data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: `${BEATS * 82 + 85}svh` }}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        {plain && <div aria-hidden="true" className="absolute bottom-0 left-1/2 top-[var(--crown)] w-[var(--open)] -translate-x-1/2 rounded-t-full border border-b-0 border-line" />}
        <div data-rule className="clear invisible absolute left-[calc(var(--bank)+clamp(16px,3.4vw,56px))] right-[clamp(14px,5vw,84px)] top-[calc(var(--crown)+2svh)]">
          <h2 className="display text-[clamp(2.4rem,6.4vw,6rem)] leading-[1.02] tracking-[-0.02em] low:text-[2.6rem]">Principles</h2>
          <p className="mt-3 max-w-[30ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-pretty text-muted wide:mt-4">{CREED}</p>
        </div>
        {RULES.map(({ title, text }) => <div key={title} data-rule className={`invisible ${inside}`}><h3 className={head}>{title}</h3><p className={body}>{text}</p></div>)}
        <div data-rule className={`invisible ${inside}`}><p className={`${head} mt-[calc(var(--open)*0.07)]`}>{CODA}</p></div>
      </div>
    </section>
  );
}
/* Where to next: the words stand in the sky over the map; three of them stand up from the paper itself, in the background canvas. */
function Next() {
  const root = useRef(null), [plain, setPlain] = useState(false);
  useEffect(() => {
    const words = [...root.current.querySelectorAll('[data-next]')];
    const tick = () => {
      if (world.plain || world.lost) setPlain(true);
      if (Math.abs(world.section - WORLD_AT) > 1.1) return;
      const { x } = world.map;
      words.forEach((n, k) => { const [a, b, d, e] = NEXT[k].say, on = REDUCED ? +(x >= a && x <= e) : ease(x, a, b) * (1 - ease(x, d, e)); gsap.set(n, { autoAlpha: on, y: REDUCED ? 0 : (x < b ? 22 : -22) * (1 - on) }); });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);
  const sky = 'top-[9svh] short:top-[5svh] wide:top-[max(15svh,104px)] low:top-[7svh]', big = 'display text-[clamp(1.55rem,max(2.9vw,4.2vmin),3.1rem)] leading-[1.1] tracking-[-0.012em] text-balance short:text-[1.4rem] low:text-[1.45rem]';
  return (
    <section id="next" data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: `${NEXTS * 80 + 85}svh` }}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        {NEXT.map(({ big: first, rest, after, last, huge }, k) => (
          <div key={first} data-next className={`clear invisible absolute inset-x-0 px-[clamp(18px,5vw,84px)] wide:right-auto ${last ? 'top-[64svh] wide:bottom-0 wide:top-0 wide:flex wide:w-[54vw] wide:flex-col wide:justify-center' : `${sky} wide:w-[min(58vw,900px)] low:w-[70vw]`}`}>
            {!k && <h2 className="display mb-4 text-[clamp(2.4rem,6.4vw,6rem)] leading-[1.02] tracking-[-0.02em] low:mb-1.5 low:text-[2.3rem]">Where to next</h2>}
            {last ? <p className="display text-[clamp(2.1rem,max(5vw,7vmin),5rem)] leading-[1.04] tracking-[-0.018em] low:text-[2.3rem]">{first} <span className="block text-accent">{last}</span></p>
              : k ? <p className={huge ? 'display text-[clamp(2.1rem,max(5vw,7vmin),5rem)] leading-[1.04] tracking-[-0.018em] low:text-[2.1rem]' : big}>{first}{after && <span className={plain ? '' : 'sr-only'}>{after}</span>}</p> : <p className="max-w-[32ch] text-[clamp(17px,max(1.5vw,2.6vmin),23px)] leading-normal text-pretty text-muted">{first}</p>}
            {rest && <p className="mt-3 max-w-[44ch] text-[clamp(17px,max(1.25vw,2.3vmin),20px)] leading-normal text-balance text-muted wide:mt-4 wide:text-pretty short:mt-2 short:text-[16px] short:leading-[1.36] low:mt-1.5 low:text-[16px] low:leading-[1.36]">{rest}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

/* Contact: "Tarun &", and a place that is kept for whoever is reading. You write your name there, the dust writes it with you, and it takes your hello to the icon you press.
   The name stays on the visitor's own screen. */
const ROOM = 2.1;                                    // the empty place is this wide, in em. A longer name makes both names smaller
function Contact() {
  const root = useRef(null), field = useRef(null), typed = useRef(''), [name, setName] = useState(''), [copied, setCopied] = useState(false), [plain, setPlain] = useState(false);
  typed.current = name;
  useEffect(() => {
    const el = root.current, one = (q) => el.querySelector(q), all = (q) => [...el.querySelectorAll(q)], [me, you, line, caret, title, lead, note, links, bye] = ['me', 'you', 'line', 'caret', 'title', 'lead', 'note', 'links', 'bye'].map((n) => one(`[data-${n}]`)), rows = all('[data-row]'), icons = all('[data-icon]');
    const pulls = FINE && !REDUCED ? all('[data-pull]').map((n) => [gsap.quickTo(n, 'x', { duration: 0.5, ease: 'power3' }), gsap.quickTo(n, 'y', { duration: 0.5, ease: 'power3' })]) : [];
    let size = null, wrote = null, on = null, since = 0, said = '', was = 0, ring = 0, turn = 0, up = 0, sending = false;
    const show = (n, a, b, from = 18) => { const v = ease(world.end.x, a, b); gsap.set(n, { autoAlpha: v, y: REDUCED ? 0 : from * (1 - v) }); };
    const tick = (time) => {
      if (world.plain) setPlain(true);
      const dt = Math.min(0.1, time - was); was = time; if (world.section < SECTIONS.length - 2.05) return;
      const e = world.end, { x } = e, W = innerWidth, H = el.offsetHeight, A = W / H, tall = A < 0.9, low = !FINE && A > 1.75, unit = clamp(W * 0.065, 58, 104), side = clamp(W * 0.05, 18, 84), word = typed.current, wide = widthOf(word), first = widthOf('Tarun &'), gap = widthOf(' ') * 1.3; up ||= sits();
      // the names lead: as large as the screen allows, and everything else lines up with them
      const want = tall ? Math.min((W - side * 2) / first, H * 0.2) : Math.min((W - side * 2 - unit * 0.9) / (first + gap + Math.max(ROOM, wide + 0.08)), H * (low ? 0.22 : 0.27)), other = tall ? Math.min(want, (W - side * 2 - unit * 0.95) / Math.max(1, wide)) : want, k = REDUCED ? 1 : 0.16; size = size ? [mix(size[0], want, k), mix(size[1], other, k)] : [want, other];
      const [m, y] = size, head = Math.max(H * 0.06, 26), under = tall ? head + title.offsetHeight + 8 : 0, snug = tall && H <= 740, base = snug ? Math.min(H * 0.36, under + lead.offsetHeight + 14 + 0.74 * m) : H * (tall ? 0.35 : low ? 0.46 : 0.535), base2 = tall ? base + Math.max(y * 1.02, m * 0.86) : base, at = tall ? side : side + (first + gap) * m, rule = base2 + (tall ? 0.27 : 0.29) * y, len = W - side - at, top = base - 0.74 * m, below = rule + (low ? 12 : clamp(H * 0.055, 16, 54));
      me.style.cssText = `left:${side}px;top:${base - up * m}px;font-size:${m}px;opacity:${ease(x, 0.75, 1.2)}`; you.style.cssText = `left:${at}px;top:${base2 - up * y}px;font-size:${y}px;width:${len}px;pointer-events:${x > 1.2 ? 'auto' : 'none'}`;
      line.style.cssText = `left:${at}px;top:${rule}px;width:${len}px;transform:scaleX(${REDUCED ? 1 : ease(x, 0.7, 1.45)});opacity:${ease(x, 0.7, 1)}`; caret.style.left = `${(word ? wide + 0.05 : 0.02) * y}px`; caret.style.opacity = ease(x, 1.3, 1.5);
      const over = low ? 18 : clamp(H * 0.075, 12, 76);
      if (tall) { title.style.cssText = `left:${side}px;top:${head}px`; lead.style.cssText = `left:${side}px;right:${side}px;top:${under}px`; note.style.cssText = `left:${side}px;top:${rule + 12}px`; links.style.cssText = `left:${side}px;right:${side}px;bottom:${snug ? 82 : Math.max(H * 0.105, 88)}px`; }
      else { title.style.cssText = `left:${side}px;bottom:${H - top + over}px`; lead.style.cssText = `left:${at}px;right:${side}px;bottom:${H - top + over}px`; note.style.cssText = `left:${at}px;top:${below}px`; links.style.cssText = `left:${side}px;width:${at - side - 12}px;top:${below}px`; }
      show(title, 1.3, 1.7, 20); show(lead, 1.45, 1.85, 14); show(note, 1.6, 2, 12); show(bye, 2.75, 3.05);
      rows.forEach((n, i) => { const v = ease(x, arrives(i), arrives(i) + 0.3); gsap.set(n, { opacity: v, scale: REDUCED ? 1 : mix(0.4, 1, v), y: REDUCED ? 0 : 24 * (1 - v) }); n.style.pointerEvents = v > 0.5 ? '' : 'none'; });
      e.his = [side + widthOf('Taru') * m, base, m]; e.hers = [at, base2, y]; e.rule = [at, rule, len, y * 0.7]; e.mist = mix(e.mist, word ? 0.12 : 1, REDUCED ? 1 : 1 - Math.exp(-dt * 3));
      // he waits at the end of the line, and comes to stand beside your name
      const right = W - side - unit * 0.42, goal = word ? Math.min(at + wide * y + unit * 0.52, right) : right, far = goal - (e.spot?.[0] ?? goal), step = REDUCED || !e.spot || x < 1 ? far : far > 0 || time - since > 0.55 ? clamp(far, -unit * 4 * dt, unit * 4 * dt) : 0;
      e.clear = word && x > 1 ? [at + wide * y + 8, base2 - 0.78 * y] : null; const q = note.getBoundingClientRect(); e.quiet = [q.left + q.width / 2, q.top + q.height / 2, q.width / 2, q.height / 2];
      if (!e.sent && sending && !FINE) aim(-1); sending = e.sent > 0;
      e.spot = [(e.spot?.[0] ?? goal) + step, rule]; e.pace = x < 1 ? 0 : mix(e.pace || 0, clamp(step / Math.max(dt, 0.001) / (unit * 4), -1, 1), 0.3); if (Math.abs(e.pace) < 0.02) e.pace = 0; e.hop = Math.max(0, (e.hop || 0) - dt * 4);
      if (e.names && (wrote !== word || on !== e.names)) { if (word && wrote != null) e.hop = 1; wrote = word; on = e.names; since = time; e.names.write(word, performance.now() / 1000).catch(() => {}); }
      if (word.trim() && said !== word && time - since > 1.1) { said = word; const part = greeting(), words = `${part}, ${word.trim()}${part === 'Up late' ? '?' : ''}`; if ((!tall && !low) || W - 18 - at - wide * y > words.length * 8.2 + 30) world.say?.(words); }          // only where there is room for it
      // dust comes with each icon as it arrives, then goes to the one you point at, and now and then to one of them by itself
      const coming = rows.map((_, i) => ease(x, arrives(i) - 0.25, arrives(i)) * (1 - ease(x, arrives(i) + 0.25, arrives(i) + 0.5))), loudest = coming.indexOf(Math.max(...coming)); if (x < LAST - 0.1 || e.over >= 0) ring = time + 5; else if (time > ring + 2.2) { ring = time + 5; turn = (turn + 1) % rows.length; }
      const n = e.over >= 0 ? e.over : coming[loudest] > 0.02 ? loudest : time > ring ? turn : -1; if (!e.sent) world.call = n < 0 || world.section < SECTIONS.length - 1.02 ? null : { el: icons[n], power: e.over >= 0 ? 1 : Math.max(coming[loudest], time > ring ? 0.75 : 0) };
      const b = e.over >= 0 ? icons[e.over].getBoundingClientRect() : null; e.look = b ? [b.left + b.width / 2, b.top + b.height / 2] : null;
    };
    const aim = (n) => { world.end.over = n; el.dataset.over = n; rows.forEach((v, i) => { v.dataset.dim = n >= 0 && n !== i ? '1' : ''; }); };
    const rowOf = (e) => rows.indexOf(e.target.closest?.('[data-row]')), point = (e) => { if (e.pointerType !== 'touch') aim(rowOf(e)); };
    const lean = (e) => { if (e.pointerType === 'touch') return; const n = rowOf(e); pulls.forEach(([px, py], i) => { const b = rows[i].getBoundingClientRect(); px(i === n ? (e.clientX - b.left - b.width / 2) * 0.16 : 0); py(i === n ? (e.clientY - b.top - b.height / 2) * 0.16 : 0); }); };
    const press = (e) => { const n = rowOf(e); if (n < 0) return; aim(n); world.call = { el: icons[n], power: 1 }; if (!world.end.sent) world.end.sent = 0.001; };
    const leave = () => { aim(-1); pulls.forEach(([px, py]) => { px(0); py(0); }); };
    const focus = (e) => { const n = rowOf(e); aim(n); if (n >= 0 && e.target.matches(':focus-visible') && world.end.x < LAST - 0.1) world.go('contact', true); };
    const key = (e) => { if (e.key.length === 1 && /\p{L}/u.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && world.section > SECTIONS.length - 1.2 && world.end.x > 1.4 && !e.target.closest?.('input, textarea')) field.current?.focus({ preventScroll: true }); };      // with a keyboard you can just start typing
    const hears = [['pointerover', point], ['pointermove', lean], ['click', press], ['pointerleave', leave], ['focusin', focus], ['focusout', leave]]; hears.forEach(([n, f]) => el.addEventListener(n, f, { passive: true })); if (FINE) addEventListener('keydown', key); gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); removeEventListener('keydown', key); hears.forEach(([n, f]) => el.removeEventListener(n, f)); world.call = null; Object.assign(world.end, { over: -1, spot: null, clear: null, sent: 0 }); };
  }, []);
  const hello = `Hello Tarun, I’m ${name.trim()}.`;
  const copy = () => {
    if (!name.trim()) return;
    const was = document.activeElement, box = Object.assign(document.createElement('textarea'), { value: hello, readOnly: true }); box.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(box); box.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed here */ } box.remove(); was?.focus?.({ preventScroll: true });      // this way also works where the newer one is blocked
    if (ok) setCopied(true); else navigator.clipboard?.writeText(hello).then(() => setCopied(true)).catch(() => {});
  };
  return (
    <section id="contact" data-section tabIndex={-1} className="relative outline-none" style={{ minHeight: `${LAST * 76 + 100}svh` }}>
      <div ref={root} className="sticky top-0 h-[100svh] overflow-clip">
        <h2 data-title className="display invisible absolute m-0 text-[clamp(2.2rem,max(3.5vw,5.6vmin),3.7rem)] leading-none tracking-[-0.02em]">Contact me</h2>
        <p data-lead className="clear invisible absolute m-0 max-w-[36ch] text-[clamp(17px,max(1.4vw,2.4vmin),22px)] leading-normal text-pretty text-muted low:max-w-none low:text-[16px] low:leading-[1.36]">If something here made you curious, you’re always welcome to reach out.</p>
        <p data-me className="display absolute m-0 whitespace-pre leading-none opacity-0">Taru<span className={plain ? '' : 'opacity-15'}>n</span> <span className="text-accent">&amp;</span></p>
        <i data-line aria-hidden="true" className="keep pointer-events-none absolute h-[2px] origin-left opacity-0" />
        <div data-you className="display absolute leading-none">
          <input id="your-name" ref={field} value={name} onChange={(e) => { setName(e.target.value.replace(/\s+/g, ' ').trimStart().slice(0, 14)); setCopied(false); }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} aria-label="Your name" maxLength={14} autoComplete="off" autoCapitalize="words" spellCheck="false" enterKeyHint="done" data-cursor="Type your name" className={`peer block h-[1.2em] w-full rounded-none border-0 bg-transparent p-0 leading-none caret-accent outline-none [font:inherit] ${plain ? '' : 'text-transparent'}`} />
          <i data-caret aria-hidden="true" className="blink pointer-events-none absolute top-[0.12em] h-[0.78em] w-[max(3px,0.02em)] bg-accent opacity-0 peer-focus:hidden" />
        </div>
        <label data-note htmlFor="your-name" className="clear invisible absolute block cursor-text">
          <span className={`display block text-[clamp(1.3rem,max(1.9vw,3vmin),2.1rem)] leading-tight transition-colors duration-300 low:text-[1.15rem] ${name ? 'text-ink' : 'text-muted'}`}>Hello Tarun, I’m {name.trim() ? `${name.trim()}.` : '…'}</span>
          <span aria-live="polite" className="mt-1.5 block font-sans text-[16px] leading-snug text-accent wide:mt-2 wide:text-[clamp(16px,1.25vw,19px)] low:mt-1">{copied ? 'Copied. Paste it there.' : name.trim() ? 'Press an icon and it is copied for you.' : 'Type your name.'}</span>
        </label>
        <div data-links className="absolute">
          <ul className="flex gap-[22px] wide:gap-[clamp(24px,2.7vw,46px)]">
            {REACH.map(([title, url, about, icon]) => (
              <li key={title} data-row className="reach opacity-0">
                <a href={url} target="_blank" rel="noreferrer" onClick={copy} data-hug className="-m-2.5 flex flex-col items-center gap-2.5 rounded-[30px] p-2.5 wide:gap-3 low:gap-1.5">
                  <span data-pull className="block"><img data-icon src={icon} alt="" width="104" height="104" draggable="false" className="size-[72px] max-w-none snug:size-[60px] object-contain wide:size-[clamp(64px,min(7vw,12.5svh),112px)] low:size-[54px]" /></span>
                  <span data-word className="clear text-[16px] leading-snug text-muted wide:text-[17px]">{title}</span><span className="sr-only">, {about}</span>
                </a>
              </li>
            ))}
          </ul>
          <p data-bye className="clear invisible relative m-0 mt-4 max-w-[36ch] text-[clamp(16px,max(1.25vw,2.3vmin),20px)] leading-normal text-balance wide:mt-[2.6svh] wide:max-w-none wide:whitespace-nowrap low:hidden short:hidden">
            <span data-say className="block">Every meaningful connection starts with a simple hello.</span>{REACH.map(([title, , about], n) => <span key={title} data-about={n} aria-hidden="true" className="absolute inset-x-0 top-0 block">{about}</span>)}
          </p>
        </div>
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
function useJourney() {
  useEffect(() => {
    const lenis = REDUCED ? null : new Lenis({ lerp: 0.11 });
    const raf = (t) => lenis?.raf(t * 1000);
    if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0); }

    const els = [...document.querySelectorAll('[data-section]')];
    let tops = [], end = 0;
    const measure = () => { tops = els.map((e) => e.getBoundingClientRect().top + scrollY); end = document.documentElement.scrollHeight; };
    const read = () => {
      const y = scrollY, vh = innerHeight;
      let s = 0;
      for (let i = 1; i < tops.length; i++) s += clamp((y + vh * 0.95 - tops[i]) / (vh * 0.8));
      world.section = s;
      const n = Math.round(s), from = n ? tops[n] - vh * 0.35 : 0, to = (tops[n + 1] ?? end) - vh * 0.75;
      world.inside = clamp((y - from) / (to - from));
      if (n === els.length - 1) world.inside = clamp((y - from) / (end - vh - from));
      const now = els.findIndex((e) => e.id === 'now'), x = (y - tops[now] + vh * 0.12) / (tops[now + 1] - tops[now] - vh * 0.85) * NOW.length;
      world.step = NOW.reduce((sum, _, k) => { const v = REDUCED ? +(x > k) : clamp((x - k + 0.3) / 0.6); return k ? sum + v * v * (3 - 2 * v) : 0; }, 0);
      const m = els.findIndex((e) => e.id === 'energy'), far = clamp((y - tops[m] + vh * 0.12) / (tops[m + 1] - tops[m] - vh * 0.85)) * 3, at = REDUCED ? [0.3, 1.7, 2.95, 2.95][Math.floor(far)] : far;
      world.mood = { x: at, loud: ease(at, 0.62, 1) * (1 - ease(at, 1.88, 2.1)), noise: ease(at, 1.85, 2.1) * (1 - ease(at, 2.35, 2.6)), calm: ease(at, 2.35, 2.7) };
      const f = els.findIndex((e) => e.id === 'photos'), roll = (y - tops[f] + vh * 0.12) / (tops[f + 1] - tops[f] - vh * 0.85) * PHOTOS.length;
      world.roll = REDUCED ? clamp(Math.floor(roll), 0, PHOTOS.length - 1) + 0.5 : clamp(roll, -2, PHOTOS.length + 0.4);
      const j = els.findIndex((e) => e.id === 'journey'), way = (y - tops[j] + vh * 0.12) / (tops[j + 1] - tops[j] - vh * 0.85) * (YEARS.length + 1), at5 = REDUCED ? clamp(Math.floor(way), 0, YEARS.length) + 0.5 : way;
      const d = YEARS.reduce((sum, _, k) => sum + ease(at5, k + 0.58, k + 1.42), 0);
      world.trip = { x: at5, d, bend: 0.01925 * Math.cos(Math.PI * Math.min(d, YEARS.length - 1)), edge: ease(d, YEARS.length - 0.8, YEARS.length), front: 0 };
      world.trip.front = mix(mix(-1, 0.35, world.trip.edge), 1.5, ease(at5, YEARS.length + 0.5, YEARS.length + 1));
      const o = els.findIndex((e) => e.id === 'noida'), far2 = (y - tops[o] + vh * 0.12) / (tops[o + 1] - tops[o] - vh * 0.85) * 4;
      world.city = dayIn(REDUCED ? clamp(Math.floor(far2), 0, 3) + 0.5 : clamp(far2, -1, 5), innerWidth, vh);
      const q = els.findIndex((e) => e.id === 'principles'), far3 = (y - tops[q] + vh * 0.12) / (tops[q + 1] - tops[q] - vh * 0.85) * BEATS, stops = [0.5, ...RULES.map((r) => r.at), CODA_AT], was = world.arc.gx, pace = world.arc.pace;
      world.arc = arcIn(REDUCED ? stops.reduce((a, b) => (Math.abs(b - far3) < Math.abs(a - far3) ? b : a)) : clamp(far3, -1, BEATS + 0.5), innerWidth, vh); world.arc.pace = REDUCED ? 0 : mix(pace, clamp((world.arc.gx - was) * 30, -1.5, 1.5), 0.2);
      const u = els.findIndex((e) => e.id === 'next'), far4 = (y - tops[u] + vh * 0.12) / (tops[u + 1] - tops[u] - vh * 0.85) * NEXTS, rests = [0.45, 1.56, 2.6, 3.62, 4.16, 4.66, 5.4, 6.3, 8.4], old = world.map;
      world.map = { ...mapIn(REDUCED ? rests.reduce((a, b) => (Math.abs(b - far4) < Math.abs(a - far4) ? b : a)) : clamp(far4, -1, NEXTS + 0.5), innerWidth, vh), fold: REDUCED ? 0 : 1 - ease(s, WORLD_AT - 0.5, WORLD_AT + 0.02), spin: old.spin }; world.map.pace = REDUCED ? 0 : mix(old.pace, clamp((world.map.walk - old.walk) * 160, -1.5, 1.5), 0.2);
      const v = els.length - 1, far5 = (y - tops[v] + vh * 0.12) / Math.max(1, end - vh - tops[v] + vh * 0.12) * LAST;
      world.end.x = REDUCED ? (far5 < 0.5 ? 0 : LAST) : clamp(far5, -1, LAST);
      world.wind = mix(world.wind, lenis ? clamp(lenis.velocity / 60, -1, 1) : 0, 0.12);
    };
    const st = ScrollTrigger.create({ start: 0, end: 'max', onRefresh: measure });
    measure(); gsap.ticker.add(read);
    world.go = (id, stay, story) => {              // to Contact, that is to the links, unless he takes you there himself
      const el = document.getElementById(id);
      if (!el) return;
      measure();
      const top = tops[els.indexOf(el)], to = id !== 'contact' ? top : story ? top + (end - innerHeight - top) * 0.12 : end - innerHeight, far = Math.abs(to - scrollY) / innerHeight;
      if (lenis) lenis.scrollTo(to, { duration: clamp(0.9 + far * 0.09, 1, 2.4), easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) });
      else scrollTo({ top: to, behavior: 'instant' });
      if (!stay) el.focus({ preventScroll: true });
      try { history.replaceState(null, '', `#${id}`); } catch { /* sandboxed preview */ }
    };
    const tap = (e) => ripple(e.clientX, e.clientY, 1);
    addEventListener('pointerdown', tap);
    let at = '';
    const touched = (e) => { const p = `${e.clientX},${e.clientY}`; if (e.type === 'pointermove' && p === at) return; at = p; world.touched = performance.now() / 1000; };   // browsers send moves without movement
    const signs = ['pointermove', 'pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown'];
    signs.forEach((n) => addEventListener(n, touched, { passive: true })); world.touched = performance.now() / 1000;
    return () => { st.kill(); gsap.ticker.remove(raf); gsap.ticker.remove(read); lenis?.destroy(); removeEventListener('pointerdown', tap); signs.forEach((n) => removeEventListener(n, touched)); };
  }, []);
}

/* For screen readers only: everyone else watches the name being written. */
function Loading() {
  const [on, set] = useState(true);
  useEffect(() => { intro.after(0, () => set(false)); }, []);
  return <p role="status" className="sr-only">{on ? 'Loading' : ''}</p>;
}

export default function App() {
  useEffect(() => {                                    // the page's own first dust hands over to the real one
    const first = document.getElementById('first-dust'); if (!first) return;
    first.style.transition = 'opacity 1.4s'; first.style.opacity = 0;
    const t = setTimeout(() => first.remove(), 1500); return () => clearTimeout(t);
  }, []);
  const [theme, setTheme] = useState(() => {
    const set = document.documentElement.dataset.theme;
    let saved; try { saved = localStorage.getItem('theme'); } catch { /* private window */ }
    return { name: saved || set || (media('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), from: null };
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme.name; document.documentElement.style.background = '';
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme.name === 'dark' ? '#0e0a08' : '#f1f4f6');      // the bars of a phone's browser
  }, [theme]);
  useJourney();

  return (
    <>
      <Background theme={theme.name} from={theme.from} />
      <Cursor theme={theme.name} />
      <Guide theme={theme.name} />
      <Navbar theme={theme.name} />
      <Flood theme={theme.name} setTheme={setTheme} />

      {intro.on && <Loading />}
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

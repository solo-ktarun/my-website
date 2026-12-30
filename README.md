<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/home-dark.webp">
  <img src="src/assets/readme/home-light.webp" width="100%" alt="The opening: the name Tarun with a last letter made of dust, a round mirror photo and a portrait falling into particles">
</picture>

# Tarun Kumar

**Still becoming.**

A personal digital world. Not a portfolio.<br>
One page, one long scroll, one idea: **me vs me.**

[**Enter the site**](https://solo-ktarun.vercel.app)

[The journey](#the-journey) · [How it is made](#how-it-is-made) · [Run it](#run-it) · [Change the words](#change-the-words) · [Put it online](#put-it-online) · [Licence](#licence)

</div>


<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/dust-dark.svg">
  <img src="src/assets/readme/dust-light.svg" width="100%" alt="">
</picture>

## The journey

Nothing on this site is cut. Every section turns into the next one, and dust is what carries it across. These pictures are the site itself, and like the site they have a dark side and a light side. Which one you see depends on your own theme.

### 01 · Home

My name, with a last letter that is still dust. Beside it, a portrait made of particles, a round mirror and the soundtrack.

Scroll, and the mirror opens until you are inside it. The lines are read one by one. Then the picture falls apart, and its dust becomes Now.

### 02 · Now

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/now-dark.webp">
  <img src="src/assets/readme/now-light.webp" width="100%" alt="Now becoming: rings of words turning around a small figure">
</picture>

The dust closes into one ring, and the ring tilts into the first orbit. Everything that has my attention travels on an orbit of its own. Spin them by hand.

At the end the orbits unroll into a single line.

### 03 · Hell yeah

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/hell-yeah-dark.webp">
  <img src="src/assets/readme/hell-yeah-light.webp" width="100%" alt="The words Hell yeah jumping along a line of dust">
</picture>

The line opens into three strands: time, attention, energy. They twist into one, and the big letters jump out of it. What excites me rides along. The noise crowds in and gets dropped.

The quiet line that is left becomes the top edge of the first photo.

### 04 · Photos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/photos-dark.webp">
  <img src="src/assets/readme/photos-light.webp" width="100%" alt="A photo of a temple made of flowers, its edges still dust, with its short story beside it">
</picture>

Eleven photos, each with its own short story. Every one turns into the next grain by grain, in a way that fits it: a gate swings open, a road rushes past, flowers bloom, a cube turns. Press a photo and it opens large.

The last sunset runs out into a horizon.

### 05 · Journey

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/journey-dark.webp">
  <img src="src/assets/readme/journey-light.webp" width="100%" alt="The year 2027 rising on the horizon as first light, with the small figure walking towards it">
</picture>

The horizon belongs to a road, and the years stand on it. Quiet rain in 2023. Needles that find one direction in 2024. Construction lines in 2025. Noise that goes silent in 2026. First light in 2027.

The small me starts out small and grows up on the way. Then the light of the last year comes down as towers.

### 06 · Noida

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/noida-dark.webp">
  <img src="src/assets/readme/noida-light.webp" width="100%" alt="The towers of Noida at night, their lit windows spelling the word home">
</picture>

One whole day in the city. The camera moves in to the windows, where one never goes dark, and steps back at night, when the lights write “home”. It ends in the light Noida has right now. Take the sun and drag it, and the day follows.

On the way out the towers come apart, and their pieces become stones.

### 07 · Principles

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/principles-dark.webp">
  <img src="src/assets/readme/principles-light.webp" width="100%" alt="A stone arch lit from inside, with the words Self-respect over applause">
</picture>

The stones become an arcade, built while the small me walks on it, one arch for each principle. The pointer is a lamp that shows the chisel marks. One stone is out of line. Put it right with a click, or keep scrolling.

At the end the stones lie down flat and become a map.

### 08 · Where to next

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/where-to-next-dark.webp">
  <img src="src/assets/readme/where-to-next-light.webp" width="100%" alt="A globe with one drawn road, beside the words: I’m not done becoming. Not even close.">
</picture>

A paper map of the world, mostly still blank. Many roads could start from home, and only the one he walks gets drawn. When he steps past the edge, new paper is laid under his feet.

Then the paper is sewn into a globe. Spin it.

### 09 · Contact

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/contact-dark.webp">
  <img src="src/assets/readme/contact-light.webp" width="100%" alt="A night sky turning around Tarun’s star, with lines of dust to Instagram, Discord and GitHub">
</picture>

The globe sinks until its top is a hill, and he stands at home under a sky that turns around his star. The dust draws a star for you too. Write your name and it writes along.

Then he offers to take you all the way back to the start.

### And the small me

A tiny me walks through all of it. A tap leads to the next section, and at the end back to the start. Hold him for two seconds and see what happens.


<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/dust-dark.svg">
  <img src="src/assets/readme/dust-light.svg" width="100%" alt="">
</picture>

## How it is made

Every tool has one job, and stays out of the way of the others.

| Tool | What it does here |
| --- | --- |
| React, Vite, Tailwind CSS | The page itself |
| GSAP, ScrollTrigger, Lenis | Everything that follows the scroll |
| Motion | Buttons and menus only |
| WebGL 2 | The dust, the city, the arches and the globe |
| Three.js | Only the tiny me |

GSAP and Motion never move the same element. Motion has three ways to move, at the top of `src/App.jsx`: `SPRING` for what you press, `SOFT` for what is large and `fades` for what only appears.

The build also draws the page once without a browser and writes the result into `index.html`, so every word, heading, link and photo is there before any JavaScript runs. React then takes that page over. Because of this, `src/App.jsx` also runs where there is no window: use `BROWSER` or `useBrowser` around anything that needs one.

```text
index.html          title, sharing picture, first colours, the plain page without JavaScript
404.html            the page for an address that does not exist
privacy.html        only part of the site when visits or errors are counted
src/App.jsx         every section
src/index.css       colours, type, a few effects
src/assets/         photos, fonts, icons, music, 3D data
src/assets/readme/  the pictures on this page, not part of the site
src/assets/root/    site icons, sharing picture, robots.txt, sitemap.xml
tools/photo.py      prepares a new photo
vite.config.js      the build: words into the HTML, content policy, visits and errors
vercel.json         settings and security headers for Vercel
```

### Two themes, one dust

| | Dark | Light |
| --- | --- | --- |
| Ground | near-black brown `#0e0a08` | cloud white `#f1f4f6` |
| Text | warm cream `#f4ead9` | deep ink `#0d151a` |
| Accent | ember `#ff7b3a` | sky `#0c5a8d` |

Each accent has its own scale from 50 to 950 at the top of `src/index.css`, followed by the roles: background, surface, text, muted text, accent and border. After them come the colours of the drawn scenes (`--sheet`, `--stone` and so on) and the glass (`--glass-…`). The canvas and the small me read all of them from there, so a colour is changed in one place.

You change sides by going **through** the dust. The page comes apart at the switch, its grains rush past, and the other side comes closer. On a computer, press Theme in the navbar, or point at it and pull the round window. On a phone, tap the switch.

### For every device, and everyone

- Weak devices start with fewer particles, a lower resolution and solid panes instead of glass. If frames still drop, the site removes more by itself.
- Without WebGL, everything is still there as plain text and photos.
- With reduced motion switched on, the page stops drifting and the opening is skipped.
- Everything can be reached with the keyboard, and screen readers find every text, also the ones that are not on the screen yet.
- A link can open any section, for example `/#photos`. Reloading the page or turning a phone keeps your place, and the back button goes back to where you were.
- The soundtrack loads and plays only when someone presses play. It can be paused from every section, and it stops while the tab is hidden.
- The name a visitor types in Contact stays in their browser.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/dust-dark.svg">
  <img src="src/assets/readme/dust-light.svg" width="100%" alt="">
</picture>

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev      # work on it, with live updates
npm run build    # make the finished site in dist/
npm run preview  # look at the finished site
```

Add `?intro` to the address to see the opening on every reload. It normally plays once a visit, and faster for someone who has been here before. Add `?perf=low`, `?perf=mid` or `?perf=high` to see what a slow, a normal or a fast device gets.

## Change the words

Everything you would want to edit sits in a short list in `src/App.jsx`. Search for its name.

| To change | Search for |
| --- | --- |
| What has my attention now | `const NOW` |
| The glass on the navbar, the panes and the labels | `.glass` in `src/index.css` |
| What excites me, and the noise | `RIDERS =` and `const NOISE` |
| A photo or its story | `const PHOTOS` |
| How one photo turns into the next | `const HOW` and `MORPH_VERT` |
| A year | `YEARS =` |
| A principle | `RULES =` |
| Instagram, GitHub, Discord | `REACH =` |

### Add a photo and its story

1. Blur or crop any face and number plate that should not be public.
2. Run the photo tool. It makes one large and one small copy, and leaves out the location and camera details.

   ```bash
   pip install pillow
   python3 tools/photo.py my-photo.jpg
   ```

3. The tool prints one line. Paste it into `PHOTOS` where the photo should appear, then write its name, what is in the picture, and the story:

   ```js
   ['my-photo', 'Name', 'What is in the photo', 'Your story.', 1.333],
   ```

That is all. The section makes room for it. The dust drifts across from the photo before it. If you want another way in, add one of the words in `HOW` at the end of the line, such as `'bloom'` or `'cube'`.

### Add a year

Add a line to `YEARS`. The last line is always the year ahead, the one on the horizon. The word at the end of a line says what that year is like (`SCENES`). You can leave it out. If the year before it is not the year ahead any more, change its word from `'light'` to another one.

```js
['2028', 'A short title.', 'One or two sentences.'],
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/dust-dark.svg">
  <img src="src/assets/readme/dust-light.svg" width="100%" alt="">
</picture>

## Put it online

`vercel.json` already has the right settings for [Vercel](https://vercel.com), which builds the site itself. Use this folder, unzipped.

- **Try it first:** sign in and drop the folder on [vercel.com/drop](https://vercel.com/drop). That always makes a new project with its own address, so the live site stays as it is.
- **Update the live site:** open its project in the Vercel dashboard and drop the folder onto it. It goes live at the same address. If that project is connected to GitHub, put these files in its repository instead: a branch gets a test address, the main branch goes live.
- **Go back:** Instant Rollback on the project's overview brings the previous version back.

## Visits and errors

Both are off. Nothing is collected until you switch one on, and then a small Privacy link appears in Contact and leads to `privacy.html`.

- **Count visits:** open the project in the Vercel dashboard, go to Analytics, press Enable and deploy again.
- **Hear about errors:** make a free project on [sentry.io](https://sentry.io), copy its DSN, add it in Vercel under Settings, Environment Variables as `SENTRY_DSN`, and deploy again. At most five reports are sent for each visit.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/dust-dark.svg">
  <img src="src/assets/readme/dust-light.svg" width="100%" alt="">
</picture>

## How it became this

| When | What changed |
| --- | --- |
| **27 December 2026** | Version 3 was finished: nine sections, eleven photo stories, a figure made of dust. Then the decision to let the scroll carry all of it. |
| **28 December 2026** | The mirror opening. The theme change through the dust. The glass. Then section by section, from Now to a Contact under the stars, until each one turned into the next. |
| **29 December 2026** | The launch audit: every word in the page before any script runs, a page for lost addresses, security headers, and everything a search engine asks for. |
| **Next** | Still becoming. |


<picture>
  <source media="(prefers-color-scheme: dark)" srcset="src/assets/readme/dust-dark.svg">
  <img src="src/assets/readme/dust-light.svg" width="100%" alt="">
</picture>

## Credits

- Typefaces: [Faculty Glyphic](https://github.com/DylanYoungKoto/FacultyGlyphic) and [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), both under the SIL Open Font License 1.1
- Soundtrack: an instrumental version of "Bilionera", a song by Otilia. All rights belong to its owners.
- World map: made with [Natural Earth](https://www.naturalearthdata.com), public domain
- The Instagram, GitHub and Discord logos belong to their owners.

## Licence

© 2026 Tarun Kumar. All rights reserved. You are welcome to visit the site for as long as you like. Copying or reusing any part of it needs my written permission. The details are in [LICENSE](LICENSE).

<div align="center">
<br>

**I’m not done becoming. Not even close.**

[solo-ktarun.vercel.app](https://solo-ktarun.vercel.app)

</div>

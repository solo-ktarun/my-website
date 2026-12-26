# Tarun Kumar — Still becoming

![The name Tarun, its last letter still made of dust, beside a blurred mirror photo that turns into particles](src/assets/root/share.jpg)

My personal digital world. Not a portfolio. One page, one long scroll and one idea: **me vs me, still becoming.**

Live at [solo-ktarun.vercel.app](https://solo-ktarun.vercel.app)

## The journey

| Section | What happens |
| --- | --- |
| **Home** | My name, with a last letter that is still dust. A portrait made of particles, a round mirror photo and the soundtrack. |
| **Now** | Each thing that has my attention is an orbit, and its words ride along it. |
| **Hell yeah** | A line that gets loud, then goes flat when I don't give a damn. |
| **Photos** | Eleven photos, each with its own short story. The dust around them takes on their colours. |
| **Journey** | A road through the years. This year's last digit stays dust until New Year. |
| **Noida** | A city of dust goes through a whole day and stops at the light in Noida right now. |
| **Principles** | An arcade that is built while you walk on it, one arch for each principle. |
| **Where to next** | A paper map of the world that closes into a globe. |
| **Contact** | The globe falls apart, and visitors write their own name with its dust. |

A tiny me walks through all of it. A tap leads to the next section. Holding for two seconds brings a surprise.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev      # work on it, with live updates
npm run build    # make the finished site in dist/
npm run preview  # look at the finished site
```

Add `?intro` to the address to see the opening on every reload. It normally plays once a visit. Add `?full` to keep every particle on a slow device.

## How it is made

| Tool | What it does here |
| --- | --- |
| React, Vite, Tailwind CSS | The page itself |
| GSAP, ScrollTrigger, Lenis | Everything that follows the scroll |
| Motion | Buttons and menus only |
| WebGL 2 | The dust, the city, the arches and the globe |
| Three.js | Only the tiny me |

GSAP and Motion never move the same element.

```text
index.html          title, sharing picture, first colours
src/App.jsx         every section
src/index.css       colours, type, a few effects
src/assets/         photos, fonts, icons, music, 3D data
src/assets/root/    site icon and sharing picture
tools/photo.py      prepares a new photo
vercel.json         settings for Vercel
```

## Change the words

Everything you would want to edit sits in a short list in `src/App.jsx`. Search for its name.

| To change | Search for |
| --- | --- |
| What has my attention now | `const NOW` |
| A photo or its story | `const PHOTOS` |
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

That is all. The section makes room for it.

### Add a year

Add a line to `YEARS`. The last line is always the year ahead, the one on the horizon.

```js
['2028', 'A short title.', 'One or two sentences.'],
```

## Colours

Dark mode is near-black brown with ember orange. Light mode is cloud white with sky blue. Each accent has its own scale from 50 to 950 at the top of `src/index.css`, followed by the roles: background, surface, text, muted text, accent and border.

## Weak devices and accessibility

- Weak devices start with fewer particles and a lower resolution. If frames still drop, the site removes more by itself.
- Without WebGL, everything is still there as plain text and photos.
- With reduced motion switched on, the page stops drifting and the opening is skipped.
- Everything can be reached with the keyboard.
- The soundtrack loads and plays only when someone presses play.
- The name a visitor types in Contact stays in their browser.

## Put it online

`vercel.json` already has the right settings for [Vercel](https://vercel.com). Import this repository there, or drop the folder on [vercel.com/drop](https://vercel.com/drop).

## Credits

- Typefaces: [Faculty Glyphic](https://github.com/DylanYoungKoto/FacultyGlyphic) and [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), both under the SIL Open Font License 1.1
- Soundtrack: an instrumental version of "Bilionera", a song by Otilia. All rights belong to its owners.
- World map: made with [Natural Earth](https://www.naturalearthdata.com), public domain
- The Instagram, GitHub and Discord logos belong to their owners.

## Licence

© 2026 Tarun Kumar. All rights reserved. This repository is private, and nothing in it may be copied or reused without my written permission. The details are in [LICENSE](LICENSE).

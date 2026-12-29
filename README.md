# Tarun Kumar — Still becoming

![The name Tarun, its last letter still made of dust, beside a blurred mirror photo that turns into particles](src/assets/root/share.jpg)

My personal digital world. Not a portfolio. One page, one long scroll and one idea: **me vs me, still becoming.**

Live at [solo-ktarun.vercel.app](https://solo-ktarun.vercel.app)

## The journey

| Section | What happens |
| --- | --- |
| **Home** | My name, with a last letter that is still dust. A portrait made of particles, a round mirror photo and the soundtrack. As you scroll, the mirror opens until you are inside it, the lines are read one by one, and the picture falls apart into the dust of Now. |
| **Now** | The dust closes into one ring around the word, and the ring tilts into the first orbit. Each thing that has my attention is an orbit, its words ride along it, and a hand can spin them. At the end the orbits unroll into the line of Hell yeah. |
| **Hell yeah** | The line opens into three strands, and the words time, attention and energy ride on them until they are twisted into one. The big letters jump out of it, what excites me rides along it, and the noise crowds in and is dropped. The quiet line that is left becomes the top edge of the first photo, which pours down from it. |
| **Photos** | Eleven photos, each with its own short story. Every photo turns into the next one grain by grain, in a way that fits it: a gate swings open, a road rushes past, flowers bloom, a cube turns. Press one and it opens large, with all the others below it. The last sunset runs out into the horizon of Journey. |
| **Journey** | The years stand on a road, and each one is made from the dust of the one before. The same few hundred strokes are quiet rain in 2023, needles that find one direction in 2024, construction lines in 2025, noise that goes silent in 2026 and first light in 2027. The small me is small at the start and grows up on the way. The light of the last year comes down as the towers of Noida. |
| **Noida** | The small me walks through one whole day in the city. The camera follows, moves in to the windows, where every one has something of its own and one never goes dark, and steps back at night, when the lit windows write "home". It ends at the light in Noida right now. Take the sun and drag it, and the day follows. On the way out the towers come apart, and their pieces become the first stones of Principles. |
| **Principles** | An arcade that is built while the small me walks on it, one arch for each principle. The camera reaches each one in its own way: it looks back, looks up at the wooden support, goes in close to the one stone that is out of line, and steps back at the end to show the whole walk. The pointer is a lamp that shows the chisel marks. The crooked stone can be put right with a click, or the scroll does it. On the way out the stones lie down and become the map of Where to next. |
| **Where to next** | A paper map of the world, mostly still blank. Many roads could start from home, and only the one he walks gets drawn. The pointer is a lantern that shows a little of what is not known yet. The paper gives way where he puts his weight, words stand up from it letter by letter, and when he walks past the edge, new paper is laid under his feet. Then it is sewn into a globe that visitors can spin. |
| **Contact** | The globe sinks until its top is a hill, and he stands at home under a sky that turns around his star. The dust draws a star for the visitor and the lines from both to the three links. Visitors write their name under their star and the dust writes it with them. Pressing a link sends a hello along the lines and copies it. |

A tiny me walks through all of it. A tap leads to the next section, and at the end back through all of it to the start. Holding for two seconds brings a surprise.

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
| The glass on the navbar, the panes and the labels | `.glass` in `src/index.css` |
| What excites me, and the noise | `RIDERS =` and `const NOISE` |
| A photo or its story | `const PHOTOS` |
| How one photo turns into the next | `const HOW` and `MORPH_VERT` |
| A year | `YEARS =` |
| A principle | `RULES =` |
| Instagram, GitHub, Discord | `REACH =` |
| What the letters of the name are made of | `const MADE` and `MADE_FRAG` |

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

## Colours

Dark mode is near-black brown with ember orange. Light mode is cloud white with sky blue. Each accent has its own scale from 50 to 950 at the top of `src/index.css`, followed by the roles: background, surface, text, muted text, accent and border.

### Changing the theme

The page changes between dark and light by going through the dust: the page comes apart at the switch, its grains rush past, and the page in the other colours comes closer. On a computer, point at Theme in the navbar and pull the round window, or press Theme. On a phone, tap the switch.

## Weak devices and accessibility

- Weak devices start with fewer particles and a lower resolution. If frames still drop, the site removes more by itself.
- Without WebGL, everything is still there as plain text and photos.
- With reduced motion switched on, the page stops drifting and the opening is skipped.
- Everything can be reached with the keyboard, and screen readers find every text, also the ones that are not on the screen yet.
- A link can open any section, for example `/#photos`. Reloading the page or turning a phone keeps your place.
- The soundtrack loads and plays only when someone presses play.
- The name a visitor types in Contact stays in their browser.

## Put it online

`vercel.json` already has the right settings for [Vercel](https://vercel.com), which builds the site itself. Use this folder, unzipped.

- **Try it first:** sign in and drop the folder on [vercel.com/drop](https://vercel.com/drop). That always makes a new project with its own address, so the live site stays as it is.
- **Update the live site:** open its project in the Vercel dashboard and drop the folder onto it. It goes live at the same address. If that project is connected to GitHub, put these files in its repository instead: a branch gets a test address, the main branch goes live.
- **Go back:** Instant Rollback on the project's overview brings the previous version back.

## Credits

- Typefaces: [Faculty Glyphic](https://github.com/DylanYoungKoto/FacultyGlyphic) and [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), both under the SIL Open Font License 1.1
- Soundtrack: an instrumental version of "Bilionera", a song by Otilia. All rights belong to its owners.
- World map: made with [Natural Earth](https://www.naturalearthdata.com), public domain
- The Instagram, GitHub and Discord logos belong to their owners.

## Licence

© 2026 Tarun Kumar. All rights reserved. This repository is private, and nothing in it may be copied or reused without my written permission. The details are in [LICENSE](LICENSE).

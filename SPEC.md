# Rave Around the Christmas Tree: EDM & Hardstyle Advent Calendar

> This spec is written to be handed to Claude Code as-is.

**Branding**
- **Site title / main headline:** Rave Around the Christmas Tree 🎄
- **Tagline (under the headline):** *24 drops till Christmas Eve*
- **Repo name / URL slug:** `24-drops` → `https://<username>.github.io/24-drops/`
- **Browser tab `<title>`:** "Rave Around the Christmas Tree · 24 drops till Christmas Eve"
- The headline is long, so on small phones let it wrap onto two lines ("Rave Around / the Christmas Tree") rather than shrinking the type.

## 1. What we're building

A one-page website that works like an advent calendar, but with music. There are 24 doors, one for each day from 1 to 24 December. Each door hides one EDM or Hardstyle Christmas track. When you open a door, you get the track's Spotify player, the artist and title, and a short line about why the track is in the calendar.

Alongside the site there is a **public Spotify playlist**. The owner adds each day's track to it by hand, so the playlist grows day by day.

**Principles**
- Static site with **no backend, no build step, no API keys and no login**.
- Hosted on **GitHub Pages** as a *project site*.
- Song data lives in **one file**, so changing the song list never means touching code.
- Mobile first, because most people will open it from a shared link on their phone.

## 2. Non-goals (do NOT build these)
- No "Login with Spotify" and no Spotify Web API calls. Spotify's 2026 Development Mode rules require a Premium developer account and cap an app at a handful of authorized users. The plain embed needs none of that.
- No server, database, user accounts or comments.
- No automatic playlist updates. A static site can't hold a Spotify token safely, so the playlist is updated by hand (see §7).
- No framework (React, Vue and similar) and no bundler.

## 3. Hosting: GitHub Pages

- A GitHub account can have **one user site** (the repo named `<username>.github.io`) and **any number of project sites**. The existing published thing stays where it is.
- Create a new repo named `24-drops`. The site will live at `https://<username>.github.io/24-drops/`.
- To deploy: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`**.
- ⚠️ Because the site is served from a sub-path (`/24-drops/`), **every asset path must be relative** (`./css/style.css`, not `/css/style.css`). This is the most common GitHub Pages bug.
- Add an empty `.nojekyll` file at the root so GitHub serves the files exactly as they are.

## 4. Tech & file structure

Plain HTML + CSS + vanilla JavaScript (ES modules). No dependencies, except optional Google Fonts.

```
/
├── index.html
├── .nojekyll
├── README.md            # how to edit songs + deploy
├── css/
│   └── style.css
├── js/
│   ├── main.js          # boot, render grid, wire events
│   ├── calendar.js      # date / unlock logic (pure functions, easy to test)
│   ├── player.js        # builds the Spotify embed for a track
│   └── snow.js          # background snow / particle effect
├── data/
│   └── songs.json       # THE content file, see §5
└── assets/
    ├── favicon.svg
    └── og-image.png     # 1200×630 social preview
```

`fetch('./data/songs.json')` fails when you open `index.html` straight from disk (`file://`). For local testing, run `python3 -m http.server` in the folder and open `http://localhost:8000`. Put that in the README.

## 5. Data model: `data/songs.json`

```json
{
  "year": null,
  "playlistId": "PASTE_PLAYLIST_ID_HERE",
  "songs": [
    {
      "day": 1,
      "title": "Santa Claus Is Coming to Town",
      "artist": "Dimitri Vegas & Like Mike, R3HAB",
      "spotifyTrackId": "PASTE_TRACK_ID_HERE",
      "genre": "EDM",
      "note": "Big-room opener to kick off the countdown."
    }
  ]
}
```

| Field | Rule |
|---|---|
| `year` | `null` = always use the current year, so the site works again next December unchanged. A number forces that year. |
| `playlistId` | The ID from the playlist's share link: `https://open.spotify.com/playlist/<THIS_PART>?si=...` |
| `day` | 1–24, unique. |
| `spotifyTrackId` | The ID from **Share → Copy Song Link**: `https://open.spotify.com/track/<THIS_PART>?si=...`. Strip the `?si=` part. |
| `genre` | `"EDM"`, `"Hardstyle"` or `"Hardcore"`. Shown as a small tag. |
| `note` | Optional, one short sentence. |

**Validation:** on load, log a clear console warning for any day that's missing, duplicated, or still has a `PASTE_` placeholder. The door for that day opens to a "Coming soon 🎁" card instead of breaking.

## 6. Unlock logic (`calendar.js`)

- Use the **visitor's local date**.
- Door *N* is **unlocked** when today ≥ *N* December of the calendar year.
- **Past doors stay open**, so a visitor who arrives late can catch up on every earlier day.
- **Future doors are locked.** Tapping one gives a little shake animation and the text "Opens in X days 🔒".
- Before 1 December: every door is locked, and the header shows a countdown to 1 December.
- 1–24 December: the header shows **"X days until Christmas Eve"**. On the 24th it shows "🎄 Christmas Eve! 🎄" (Swedish Christmas is on the 24th).
- 25 December until the end of January: every door is open, with a banner "That's a wrap. Thanks for raving with us."
- February to November: every door is open as an archive, with a "See you next December" banner.
- **Test override:** `?date=2026-12-15` in the URL fakes today's date. This is required, because otherwise you can't test this in December.
- Keep these as pure functions (`getToday()`, `isUnlocked(day, today)`, `daysUntil(...)`) so they're easy to check.

## 7. Spotify integration

### 7a. Embedded player (per door)
Use Spotify's standard embed iframe. Create it **only when a door is opened**, because 24 iframes on load would make the page slow:

```html
<iframe
  src="https://open.spotify.com/embed/track/{TRACK_ID}?utm_source=generator&theme=0"
  width="100%" height="152" frameborder="0" loading="lazy"
  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture">
</iframe>
```

- Keep the `allow="encrypted-media"` attribute. Without it, the embed falls back to preview clips.
- Visitors **logged into Spotify in that browser** get the full track. Everyone else gets a ~30-second preview. Show a small hint under the player: *"Hearing a 30s preview? Log in to Spotify in this browser, or open it in the app ↓"*
- Under the player, add an **"Open in Spotify"** button linking to `https://open.spotify.com/track/{TRACK_ID}`. On phones this opens the app.
- When a door is closed, or a different door is opened, remove the previous iframe so two tracks never play at once.

### 7b. The growing playlist
- The owner creates a **public** Spotify playlist, e.g. "Rave Around the Christmas Tree 2026 🎄🔊".
- A **"Follow the playlist"** button sits in the header/footer and links to `https://open.spotify.com/playlist/{playlistId}`.
- Optionally, embed the playlist in the footer (`https://open.spotify.com/embed/playlist/{playlistId}`, height 352).
- **Owner's daily routine** (goes in the README): each morning, add that day's track to the playlist in the Spotify app. To avoid spoilers, don't add future tracks early.

## 8. Look & feel: "Neon rave Christmas"

**Mood:** a festival main stage at midnight on Christmas Eve. Dark sky, glowing neon, falling snow lit by lasers.

| Token | Value | Use |
|---|---|---|
| `--bg` | `#07060f` | Page background (near-black violet) |
| `--surface` | `#12101f` | Door faces, cards |
| `--neon-red` | `#ff2a5f` | Primary glow, today's door, CTA buttons |
| `--neon-green` | `#2bff9a` | Unlocked / opened state, genre tags |
| `--ice` | `#6ef3ff` | Snow, secondary accents, links |
| `--gold` | `#ffd34d` | Day 24 finale door, small sparkles |
| `--text` | `#f3f1ff` | Body text |
| `--muted` | `#8b87a8` | Locked doors, hints |

- **Typography:** headings in a bold condensed or techno display face (e.g. *Orbitron* or *Bebas Neue* from Google Fonts), body in *Inter*. Door numbers are large and glowing.
- **Glow:** `text-shadow` / `box-shadow` in the neon colors. Today's door **pulses** slowly, like a beat (~128 BPM ≈ 0.47s per beat, so a pulse every 4 beats ≈ 1.9s).
- **Background:** a canvas snow effect (`snow.js`) with ~80 flakes on mobile and ~150 on desktop, some tinted ice-blue, plus a soft red/green radial gradient glow at the top like stage lights.
- **Doors:**
  - Grid: 3 columns on small phones, 4 on phones/tablets, 6 on desktop.
  - **Order is shuffled** like a real advent calendar. Use a fixed shuffle stored in code, not a random one on each load.
  - States: `locked` (dim, muted border), `unlocked` (neon-green border, inviting), `today` (red pulse), `opened` (a door the visitor has already opened, with a small ✓ or the cover mood).
  - Door 24 is **double size** and gold, as the finale.
- **Opening:** the door swings open with a 3D CSS transform (~400ms), then a card/modal slides up with: day number, genre tag, title, artist, note, Spotify embed, "Open in Spotify", and a share button.
- **Motion safety:** respect `prefers-reduced-motion`. When it's on, turn off snow, the pulse and the door swing, and use simple fades.

## 9. Small features (in scope)
1. **Remember opened doors** in `localStorage` (wrap reads and writes in `try/catch`; if storage fails, everything still works).
2. **Deep links:** `#day-7` opens door 7 directly, if it's unlocked. Opening a door updates the hash.
3. **Share button:** uses the Web Share API on mobile and falls back to "Copy link" with a "Copied!" toast.
4. **Meta / social preview:** `<title>` as in Branding above, description ("One EDM or Hardstyle Christmas track behind every door, 1–24 December."), Open Graph + Twitter card tags pointing at `assets/og-image.png`, and a theme-color of `#07060f`.
5. **Favicon:** a simple SVG (e.g. a neon gift box or a speaker with a Santa hat, original art).

## 10. Accessibility
- Every door is a `<button>` with an `aria-label` such as "Day 5, unlocked" or "Day 12, locked, opens in 3 days".
- The modal traps focus, closes on `Esc` and on a backdrop click, and returns focus to the door that opened it.
- Text contrast is ≥ 4.5:1 against the background. Glow is decoration and never the only cue.
- Every door is reachable and openable by keyboard.

## 11. Acceptance checklist
- [ ] Loads with no console errors at `https://<username>.github.io/24-drops/`.
- [ ] `?date=2026-11-28`: every door locked, countdown to 1 Dec shown.
- [ ] `?date=2026-12-03`: doors 1–3 open, 3 pulses as "today", 4–24 locked and shake when tapped.
- [ ] `?date=2026-12-24`: every door open, door 24 gold, "Christmas Eve!" header.
- [ ] `?date=2026-12-28`: "That's a wrap" banner, every door open.
- [ ] Opening a door plays the right track. Opening a second door stops the first.
- [ ] A placeholder track ID shows "Coming soon 🎁" without errors.
- [ ] `#day-2` opens door 2 directly. `#day-20` before the 20th shows it locked.
- [ ] Opened doors are still marked after a reload.
- [ ] Looks right at 360px, 768px and 1440px widths.
- [ ] With reduced motion on: no snow and no pulse.
- [ ] Lighthouse: Performance ≥ 90 and Accessibility ≥ 95 on mobile.

## 12. Suggested build order (for Claude Code)
1. Scaffold the files, `.nojekyll`, README, and `songs.json` with the starter list from §13.
2. `calendar.js` with the `?date=` override, plus a tiny test page or console tests for the date edge cases.
3. Static door grid with all states and the shuffled layout.
4. The modal plus the Spotify embed (created on open, destroyed on close).
5. Styling pass: neon theme, pulse, door-swing animation, responsive grid.
6. Snow canvas, then reduced-motion handling.
7. localStorage, deep links, share, meta tags, favicon.
8. Run the §11 checklist, then deploy to GitHub Pages.

## 13. Starter song list (edit freely)

Ordered to **build intensity**: festive EDM and big-room in the first half, Hardstyle in the second half, harder tracks in the last days, and a big euphoric finale on Christmas Eve. All of these are real releases, but **check that each one is on Spotify in Sweden** when you copy its track link. If one isn't available, swap in an alternate.

| Day | Artist | Track | Genre |
|---|---|---|---|
| 1 | Dimitri Vegas & Like Mike, R3HAB | Santa Claus Is Coming to Town | EDM |
| 2 | Quintino | It's Beginning to Look a Lot Like Christmas | EDM |
| 3 | HBZ & Vion Konger | Jingle Bell Rock | EDM |
| 4 | Blasterjaxx | Wonderful Dream (Holidays Are Coming) | EDM |
| 5 | Bassjackers | Last Christmas | EDM |
| 6 | Dr Phunk | Merry Xmas Everybody | EDM |
| 7 | Harris & Ford | White Christmas | EDM |
| 8 | Ummet Ozcan | Somewhere In My Memory (Home Alone Theme) | EDM |
| 9 | Dr Phunk & F4ST | Feliz Navidad | EDM |
| 10 | Dimitri Vegas & Like Mike, Brennan Heart | All I Want For Christmas Is You | EDM / Hardstyle |
| 11 | Dimitri Vegas & 2WEI | Carol of the Bells | EDM |
| 12 | Ummet Ozcan | Mongolian Jingle Bells | EDM / Techno |
| 13 | Hardstyle Christmas | Let It Snow! Let It Snow! Let It Snow! | Hardstyle |
| 14 | Hardstyle Christmas & Aria | Rudolph The Red-Nosed Reindeer | Hardstyle |
| 15 | Hardstyle Christmas | Underneath the Tree | Hardstyle |
| 16 | Coone | The Nutcracker | Hardstyle |
| 17 | TCM, Max Stealth | We Wish You a Merry Christmas (Hardstyle Version) | Hardstyle |
| 18 | Hardstyle Christmas & Subraver | Christmas Light | Hardstyle |
| 19 | Hardstyle Christmas | Have Yourself a Merry Little Christmas | Hardstyle |
| 20 | Hardstyle Christmas | Home Alone 2024 | Hardstyle |
| 21 | 3 Are Legend vs Brennan Heart & Toneshifterz | Deck the Halls (Timmy Trumpet Edit) | Hardstyle |
| 22 | Jerome Molnar & XEDOX | Gabber Bells | Hardcore |
| 23 | D-ceptor | Hardcore Of The Bells (Christmas Is Here) | Hardcore |
| 24 | Dimitri Vegas & Like Mike, Armin van Buuren, Brennan Heart ft. Jeremy Oceans | Christmas Time | EDM / Hardstyle ⭐ |

**Alternates** (in case a track isn't available, or you want variety):
- PXSEIDON – Carol of the Bells (Hardstyle)
- TCM, Roman Messer – Last Christmas (Hardstyle Version)
- Hardstyle Christmas & THE SAINTS – Last Christmas
- Primeshock – Feliz Navidad (Hardstyle)
- Hardstyle Christmas & ARK8 – All I Want For Christmas Is You
- Dimitri Vegas & Timmy Trumpet – All I Want For Christmas Is You
- Junkie Kid – Somewhere In My Memory (Home Alone Theme)
- Dimitri Vegas & Like Mike – It's Beginning To Look A Lot Like Christmas
- Kayote, Sandëro, Carl Lazy, Karlie Chui – Deck The Halls

## 14. Owner to-do (things Claude Code can't do for you)
1. In Spotify, search each track → **⋯ → Share → Copy Song Link** → paste the ID into `songs.json`.
2. Create the public playlist and paste its ID into `songs.json`.
3. Optional: write a one-line `note` for each day. It's what makes the calendar feel personal.
4. Every morning from 1–24 Dec, add that day's track to the playlist.
5. Make the 1200×630 OG image, or ask Claude Code to generate a simple one in SVG and convert it.

---

### Prompt to paste into Claude Code
> Read `SPEC.md` in this folder and build the site exactly as specified, following the build order in §12. Use plain HTML/CSS/vanilla JS with no build step, and keep all asset paths relative because it will be served from `https://<username>.github.io/24-drops/`. Seed `data/songs.json` with the 24 songs from §13, using `PASTE_TRACK_ID_HERE` placeholders for the Spotify IDs. When you're done, run through the §11 checklist using the `?date=` override and tell me what passed.

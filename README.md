# Rave Around the Christmas Tree 🎄

*24 drops until Christmas Eve.* An EDM & Hardstyle advent calendar: one Christmas track behind every door, 1–24 December.

Plain HTML, CSS and vanilla JavaScript. No build step, no dependencies, no API keys.
Live at `https://<username>.github.io/24-drops/`.

## Editing the songs

All content lives in **`data/songs.json`**. You never need to touch code to change the song list.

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

| Field | What to put there |
|---|---|
| `year` | `null` = always use the current year (works again next December unchanged). A number forces that year. |
| `playlistId` | From the playlist's share link: `https://open.spotify.com/playlist/<THIS_PART>?si=...` |
| `day` | 1–24, each day exactly once. |
| `spotifyTrackId` | In Spotify: **⋯ → Share → Copy Song Link**, giving `https://open.spotify.com/track/<THIS_PART>?si=...`. Paste only the ID, without `?si=...`. |
| `genre` | `"EDM"`, `"Hardstyle"` or `"Hardcore"`. Combine with ` / ` for crossovers, e.g. `"EDM / Hardstyle"`. Shown as small tags. |
| `note` | Optional. One short sentence about why the track is in the calendar. |

Any day that is missing, duplicated, or still has a `PASTE_` placeholder logs a warning in the browser console and opens to a "Coming soon 🎁" card instead of breaking.

## Owner's daily routine (1–24 December)

Each morning, open the Spotify app and add **that day's** track to the public playlist.
Don't add future tracks early, or the playlist spoils the calendar.

## Running it locally

`fetch()` doesn't work on `file://`, so serve the folder:

```sh
python3 -m http.server
```

Then open <http://localhost:8000>.

### Testing other dates

Add `?date=YYYY-MM-DD` to fake today's date:

- <http://localhost:8000/?date=2026-11-28>: before December, every door locked, countdown shown
- <http://localhost:8000/?date=2026-12-03>: doors 1–3 open, door 3 is "today"
- <http://localhost:8000/?date=2026-12-24>: Christmas Eve
- <http://localhost:8000/?date=2026-12-28>: "That's a wrap"

Deep links work too: `#day-7` opens door 7 if it's unlocked.

Unit tests for the date logic: open <http://localhost:8000/tests/> (or run `node tests/calendar.test.js`).

## Deploying to GitHub Pages

1. Push this folder to a repo named `24-drops`.
2. **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)`**.
3. Wait a minute, then open `https://<username>.github.io/24-drops/`.

All asset paths are relative (`./css/style.css`), because the site is served from the `/24-drops/` sub-path. Keep it that way when adding files. The empty `.nojekyll` file makes GitHub serve the files as they are.

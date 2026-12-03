# Notes: what the AI built vs. what I changed

This site was built with Claude Code from a written spec (`SPEC.md`). These notes record which
decisions the AI made on its own and which ones I changed afterwards. It's fun to see what
the AI comes up with first and where my own taste took over.

## Before and after

Both screenshots show 3 December (`?date=2026-12-03`).

| | First version (built by the AI) | After my adjustments |
|---|---|---|
| Desktop | ![First version, desktop](./notes/before-desktop.jpg) | ![After my adjustments, desktop](./notes/after-desktop.jpg) |
| Mobile | ![First version, mobile](./notes/before-mobile.jpg) | ![After my adjustments, mobile](./notes/after-mobile.jpg) |

## Decisions the AI made

Where the spec was open or ambiguous, the AI chose:

- **Fonts:** *Bebas Neue* for headings and door numbers, *Inter* for body text. The spec also suggested
  *Orbitron*, but it's too wide for a long headline on a phone.
- **Header:** a one-line title on desktop (two lines on phones) with 🎄 at the end, an italic ice-blue
  tagline "24 drops till Christmas Eve", and a green pill counting down "21 days until Christmas Eve".
- **Door grid:** a fixed shuffle, with the double-size gold door 24 in the middle of the pack and
  decorative ✦ / 🎄 tiles filling the gaps at the end of the last row.
- **Calendar rules:** November counts down to 1 December (all doors locked), and February–October is an
  open archive. The spec said both "before 1 December" and "February to November", so it had to pick one.
- **Song data:** crossover genres like `"EDM / Hardstyle"` show as two tags. "Techno" was dropped from
  day 12 because the spec only allows EDM, Hardstyle and Hardcore. It also wrote a short note for every day.
- **Forgiving input:** a full Spotify share link works as well as a bare ID, and a placeholder playlist
  shows a disabled "Playlist coming soon 🎁" button instead of a broken link.
- **Sharing:** the native share sheet on touch devices, and "Copy link" with a "Copied!" toast elsewhere.
- **Social image:** an original OG image with a drawn neon tree instead of an emoji.
- **Day 12 replacement:** when I asked for a new day 12, it picked *TCM, Roman Messer – Last Christmas
  (Hardstyle Version)* from the spec's alternates, as a bridge into the hardstyle half.
- **Spreading out "Hardstyle Christmas":** it placed those tracks exactly every third day (5, 8, 11, 14,
  17, 20) and left days 1–3 alone, because it was already 3 December and those doors were live.
- **Cleaning the IDs:** it stripped the pasted Spotify links down to bare IDs, which also drops the
  `?si=` share-tracking code from a public file.
- **The strobe:** one flash per beat at 128 BPM (about 2 a second, under the WCAG limit of 3), white
  rather than red, mouse hover only, and off with reduced motion.
- **Grid corners:** door 24 pinned to the bottom-right corner, with ✦ tiles in the other corners, so the
  grid is an even rectangle at every screen size.
- **Recommended against** putting "Tree" on its own line (I went with it anyway, see below).

## What I changed

- **Day 12:** I didn't like *Ummet Ozcan – Mongolian Jingle Bells*, so I swapped it out.
- **Song order:** too many *Hardstyle Christmas* tracks in a row, so I had them spread out.
- **Tagline:** "24 drops *till* Christmas Eve" felt like Swenglish. I removed it and put
  "24 drops until Christmas Eve" in the pill instead of the day countdown.
- **Colours:** the mix of ice-blue, green and red in the header was too much. It's now just white and red.
- **RAVE:** made it much bigger on its own line, with "around the" small underneath, and added a
  strobe hover effect on it (respecting reduced motion).
- **Emoji:** removed the 🎄 from the end of the title, then brought it back after "TREE" once the title
  was stacked.
- **Desktop layout:** the header was too tall, so desktop is now two columns: title, pill and playlist
  button on the left, a smaller calendar grid on the right.
- **Even grid:** I asked for the grid to be even, with the empty boxes spread out into the corners.
- **Christmas / Tree:** I wanted "Tree" on its own line under "Christmas" on desktop, even though the
  AI suggested keeping one line. I think it looks better.
- **Scroll hint:** I made the gap at the bottom smaller, so the footer heading peeks in and you can tell
  there's more content to scroll to.
- **Screen reader testing:** the playlist button now says "Follow the playlist on Spotify", and the doors
  are announced as "December 3rd door, today, unlocked" instead of "Day 3" (the AI suggested putting
  the date before "door", so the part that differs between the 24 buttons is heard first). The popup
  heading also says "December 3rd" instead of "Day 3".
- **Open in the app:** on my Mac, "Open in Spotify" opened the web player instead of the app. Desktop now
  has "Open in Spotify app" (a `spotify:` link) and "Open in web player". Phones keep the normal link,
  which already opens the app.

## Extract from the conversation

I handed Claude Code the spec and asked it to build the site exactly as written, with plain HTML, CSS
and JavaScript and small commits along the way. It scaffolded the project, wrote and tested the date
logic, built the doors, the Spotify player modal, the neon theme, snow and the small features, then
ran the spec's acceptance checklist in a headless browser: 35 checks passed and Lighthouse scored
100 for performance and accessibility. It was upfront about what it couldn't check: no real audio
playback while the track IDs were placeholders, and nothing on the live URL before deployment.

Then the content work started. I pasted a Spotify link and asked which part was the track ID. I asked
for a different day 12 song and then for the *Hardstyle Christmas* tracks to be spread out. The AI
pointed out that every alternate in the spec repeated a song already in the calendar, and it kept the
days that had already been revealed in place when it reshuffled.

The rest was design, mostly me reacting to what I saw in the browser. The Swenglish "till" went, the
header colours calmed down, RAVE got its own huge line with a strobe that stays within safe flash
limits, and desktop became a two-column layout with an even grid. The AI tried every change at
several screen sizes and showed me screenshots. When it disagreed, like keeping "Christmas Tree" on
one line, it said why, and then built it my way once I'd decided.

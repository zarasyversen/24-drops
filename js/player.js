// Spotify helpers: track IDs, links and (lazily created) embeds.

const TRACK_ID = /^[A-Za-z0-9]{22}$/;

/** True for empty values and the `PASTE_..._HERE` placeholders in songs.json. */
export function isPlaceholder(value) {
  return !value || /^PASTE_/i.test(String(value).trim());
}

/**
 * Returns a clean 22-character Spotify ID, or null.
 * Forgiving: also accepts a full share link and strips `?si=...`.
 */
export function normalizeTrackId(value, kind = 'track') {
  if (isPlaceholder(value)) return null;
  let id = String(value).trim();
  const fromLink = new RegExp(`${kind}[/:]([A-Za-z0-9]{22})`).exec(id);
  if (fromLink) id = fromLink[1];
  id = id.split('?')[0];
  return TRACK_ID.test(id) ? id : null;
}

export const trackUrl = (id) => `https://open.spotify.com/track/${id}`;
export const playlistUrl = (id) => `https://open.spotify.com/playlist/${id}`;
/** Opens the Spotify desktop app directly (https links open the web player on a Mac). */
export const trackAppUrl = (id) => `spotify:track:${id}`;

// Only one embed exists at a time, so two tracks can never play together.
let currentEmbed = null;

/** Creates the Spotify embed for `trackId` inside `container`, replacing any previous one. */
export function mountPlayer(container, trackId, title = 'Spotify player') {
  destroyPlayer();
  const iframe = document.createElement('iframe');
  iframe.src = `https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0`;
  iframe.width = '100%';
  iframe.height = '152';
  iframe.setAttribute('frameborder', '0');
  iframe.loading = 'lazy';
  iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
  iframe.title = title;
  iframe.className = 'player';
  container.append(iframe);
  currentEmbed = iframe;
  return iframe;
}

/** Removes the current embed (which stops playback). */
export function destroyPlayer() {
  currentEmbed?.remove();
  currentEmbed = null;
}

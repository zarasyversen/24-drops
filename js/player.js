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

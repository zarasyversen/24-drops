// Boot: load songs, render the door grid, wire events.
import {
  FIRST_DAY, LAST_DAY, getDateOverride, startOfDay, getStatus, getCalendarYear, isUnlocked, isToday,
  daysUntilUnlock, pluralDays,
} from './calendar.js';
import {
  normalizeTrackId, isPlaceholder, trackUrl, trackAppUrl, playlistUrl, mountPlayer, destroyPlayer,
} from './player.js';
import { startSnow } from './snow.js';

// A fixed "random" door order, like a real advent calendar.
// Door 24 (the double-size finale) comes last: CSS pins it to the bottom-right corner,
// and keeping it last in the DOM keeps keyboard order matching what you see.
const DOOR_ORDER = [7, 15, 2, 20, 11, 4, 18, 9, 23, 1, 13, 6, 16, 3, 21, 10, 14, 5, 19, 8, 22, 12, 17, 24];
// Decorative tiles that sit in the other corners so the grid is a clean rectangle.
const FILLER_TILES = ['✦', '✦', '✦'];
const GENRES = ['EDM', 'Hardstyle', 'Hardcore'];

// The ?date=YYYY-MM-DD test override, read once (null when absent or invalid).
const dateOverride = getDateOverride(location.search);

const state = {
  today: dateOverride ?? startOfDay(new Date()),
  data: { year: null, playlistId: '', songs: [] },
  songsByDay: new Map(),
  opened: new Set(),
};

const $ = (selector) => document.querySelector(selector);
const doorsEl = $('#doors');
const modal = $('#modal');
const modalBody = $('#modal-body');
let returnFocusTo = null;

/** Extra text for screen readers only. */
const srOnly = (text) => h('span', { class: 'visually-hidden' }, text);
const NEW_TAB = ' (opens in a new tab)';

/** 1 → "1st", 2 → "2nd", 3 → "3rd", 11 → "11th", 22 → "22nd". */
function ordinal(n) {
  const suffixes = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]);
}

/** Tiny DOM builder: h('p', { class: 'x' }, 'text', childNode). Text is never parsed as HTML. */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

// ---------------------------------------------------------------- data

async function loadData() {
  try {
    const response = await fetch('./data/songs.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    console.error('[24-drops] Could not load data/songs.json. Every door will show "Coming soon".', error);
    return { year: null, playlistId: '', songs: [] };
  }
}

/** Builds day → song, logging a clear warning for anything that would break a door. */
function validateSongs(songs) {
  const byDay = new Map();
  const warn = (msg) => console.warn(`[24-drops] ${msg}`);

  for (const song of Array.isArray(songs) ? songs : []) {
    const day = Number(song?.day);
    if (!Number.isInteger(day) || day < FIRST_DAY || day > LAST_DAY) {
      warn(`Ignoring a song with invalid day "${song?.day}" (must be 1–24).`);
      continue;
    }
    if (byDay.has(day)) {
      warn(`Day ${day} is duplicated. Keeping the first entry ("${byDay.get(day).title}").`);
      continue;
    }

    const trackId = normalizeTrackId(song.spotifyTrackId);
    let comingSoon = false;
    if (isPlaceholder(song.spotifyTrackId)) {
      warn(`Day ${day} still has a PASTE_ placeholder track ID. It will show "Coming soon".`);
      comingSoon = true;
    } else if (!trackId) {
      warn(`Day ${day} has an unrecognised spotifyTrackId "${song.spotifyTrackId}". It will show "Coming soon".`);
      comingSoon = true;
    }

    const genres = String(song.genre ?? '').split('/').map((g) => g.trim()).filter(Boolean);
    const unknown = genres.filter((g) => !GENRES.includes(g));
    if (unknown.length) warn(`Day ${day} has unexpected genre "${unknown.join(', ')}" (use EDM, Hardstyle or Hardcore).`);

    byDay.set(day, { ...song, day, trackId, genres, comingSoon });
  }

  for (let day = FIRST_DAY; day <= LAST_DAY; day++) {
    if (!byDay.has(day)) warn(`Day ${day} is missing from songs.json. It will show "Coming soon".`);
  }
  return byDay;
}

// ---------------------------------------------------------------- opened doors (localStorage)

// Storage can throw (private mode, disabled cookies, quota); the site works without it.
const storageKey = () => `24-drops:opened:${getCalendarYear(state.today, state.data.year)}`;

function loadOpened() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()) ?? '[]');
    return new Set(Array.isArray(saved) ? saved.filter(Number.isInteger) : []);
  } catch {
    return new Set();
  }
}

function markOpened(day) {
  state.opened.add(day);
  try {
    localStorage.setItem(storageKey(), JSON.stringify([...state.opened].sort((a, b) => a - b)));
  } catch {
    /* not remembered this time, and that's fine */
  }
}

// ---------------------------------------------------------------- header

function renderHeader() {
  const status = getStatus(state.today, state.data.year);
  const statusEl = $('#status');
  const bannerEl = $('#banner');
  bannerEl.hidden = true;

  switch (status.phase) {
    case 'countdown':
      statusEl.textContent = `⏳ ${pluralDays(status.daysToFirstDoor)} until 1 December`;
      break;
    case 'advent':
      statusEl.textContent = status.daysToChristmasEve === 0
        ? '🎄 Christmas Eve! 🎄'
        : '24 drops until Christmas Eve';
      break;
    case 'wrap':
      statusEl.textContent = '';
      bannerEl.textContent = "That's a wrap. Thanks for raving with us. 🎄";
      bannerEl.hidden = false;
      break;
    default: // archive
      statusEl.textContent = '';
      bannerEl.textContent = 'See you next December. 🎧 Every door is open as an archive.';
      bannerEl.hidden = false;
  }
  statusEl.hidden = !statusEl.textContent;
  document.body.dataset.phase = status.phase;
}

function renderPlaylist() {
  const id = normalizeTrackId(state.data.playlistId, 'playlist');
  if (!id) console.warn('[24-drops] playlistId is missing or still a PASTE_ placeholder. The playlist button is disabled.');

  document.querySelectorAll('[data-playlist-cta]').forEach((slot) => {
    slot.replaceChildren(id
      ? h('a', { class: 'btn btn--primary', href: playlistUrl(id), target: '_blank', rel: 'noopener' },
        'Follow the playlist on Spotify', h('span', { 'aria-hidden': 'true' }, ' 🔊'), srOnly(NEW_TAB))
      : h('span', { class: 'btn btn--ghost', 'aria-disabled': 'true' }, 'Playlist coming soon 🎁'));
  });

  const embedSlot = $('#playlist-embed');
  if (id && embedSlot) {
    embedSlot.replaceChildren(h('iframe', {
      class: 'player',
      src: `https://open.spotify.com/embed/playlist/${id}?utm_source=generator&theme=0`,
      width: '100%',
      height: '352',
      frameborder: '0',
      loading: 'lazy',
      allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture',
      title: 'Spotify playlist: Rave Around the Christmas Tree',
    }));
  }
}

// ---------------------------------------------------------------- doors

function doorInfo(day) {
  const unlocked = isUnlocked(day, state.today, state.data.year);
  return {
    day,
    unlocked,
    today: isToday(day, state.today, state.data.year),
    opened: unlocked && state.opened.has(day),
    daysLeft: daysUntilUnlock(day, state.today, state.data.year),
  };
}

// Screen readers hear "December 3rd door, today, unlocked": the date comes first because it's what
// differs between the 24 buttons, and "door" explains what is locked or unlocked.
function doorLabel(info) {
  const date = `December ${ordinal(info.day)} door`;
  if (!info.unlocked) return `${date}, locked, opens in ${pluralDays(info.daysLeft)}`;
  const parts = [date];
  if (info.today) parts.push('today');
  parts.push('unlocked');
  if (info.opened) parts.push('already opened');
  return parts.join(', ');
}

function createDoor(day) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'door';
  button.id = `door-${day}`;
  button.dataset.day = day;
  if (day === LAST_DAY) button.classList.add('door--finale');
  button.innerHTML = `
    <span class="door__inside" aria-hidden="true">✦</span>
    <span class="door__panel" aria-hidden="true">
      <span class="door__num">${day}</span>
      <span class="door__badge"></span>
    </span>`;
  return button;
}

function updateDoor(button) {
  const info = doorInfo(Number(button.dataset.day));
  button.classList.toggle('is-locked', !info.unlocked);
  button.classList.toggle('is-unlocked', info.unlocked);
  button.classList.toggle('is-today', info.today);
  button.classList.toggle('is-opened', info.opened);
  button.setAttribute('aria-label', doorLabel(info));
  button.querySelector('.door__badge').textContent = !info.unlocked ? '🔒' : info.opened ? '✓' : '';
}

function renderDoors() {
  const fragment = document.createDocumentFragment();
  for (const day of DOOR_ORDER) fragment.append(createDoor(day));
  FILLER_TILES.forEach((symbol, i) => {
    const tile = document.createElement('div');
    tile.className = `door-filler door-filler--${i + 1}`;
    tile.setAttribute('aria-hidden', 'true');
    tile.textContent = symbol;
    fragment.append(tile);
  });
  doorsEl.replaceChildren(fragment);
  doorsEl.querySelectorAll('.door').forEach(updateDoor);
}

function refreshDoors() {
  doorsEl.querySelectorAll('.door').forEach(updateDoor);
}

// ---------------------------------------------------------------- feedback

let toastTimer;
function toast(message) {
  const el = $('#toast');
  // The open <dialog> sits in the top layer, so the toast has to live inside it to be seen.
  const host = modal.open ? modal : document.body;
  if (el.parentElement !== host) host.append(el);
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2400);
}

function rejectLockedDoor(button) {
  const info = doorInfo(Number(button.dataset.day));
  button.classList.remove('is-shaking');
  void button.offsetWidth; // restart the animation
  button.classList.add('is-shaking');
  toast(`Opens in ${pluralDays(info.daysLeft)} 🔒`);
}

// ---------------------------------------------------------------- modal

function buildCard(day) {
  const song = state.songsByDay.get(day);
  const dayLabel = h('p', { class: 'modal__day' }, `December ${ordinal(day)}`);

  if (!song || song.comingSoon) {
    return [
      dayLabel,
      h('h2', { id: 'modal-title', class: 'modal__title' }, 'Coming soon 🎁'),
      h('p', { class: 'modal__note' }, 'This drop is still being wrapped. Check back soon!'),
      h('div', { class: 'modal__actions' }, shareButton()),
    ];
  }

  return [
    dayLabel,
    song.genres.length > 0 && h('ul', { class: 'tags', 'aria-label': 'Genre' },
      song.genres.map((g) => h('li', { class: 'tag' }, g))),
    h('h2', { id: 'modal-title', class: 'modal__title' }, song.title ?? ''),
    h('p', { class: 'modal__artist' }, song.artist ?? ''),
    song.note && h('p', { class: 'modal__note' }, song.note),
    h('div', { class: 'modal__player', 'data-player': true }),
    h('p', { class: 'modal__hint' },
      'Hearing a 30s preview? Log in to Spotify in this browser, or open it in the app ↓'),
    // Phones: the https link opens the Spotify app by itself.
    // Desktop: https opens the web player, so offer the app (spotify: link) first and the web player second.
    h('div', { class: 'modal__actions' },
      h('a', { class: 'btn btn--primary only-touch', href: trackUrl(song.trackId), target: '_blank', rel: 'noopener' },
        'Open in Spotify'),
      h('a', { class: 'btn btn--primary only-desktop', href: trackAppUrl(song.trackId) },
        'Open in Spotify app'),
      h('a', { class: 'btn btn--ghost only-desktop', href: trackUrl(song.trackId), target: '_blank', rel: 'noopener' },
        'Open in web player', srOnly(NEW_TAB)),
      shareButton()),
  ];
}

// ---------------------------------------------------------------- share

const canNativeShare = () =>
  typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches;

function shareButton() {
  return h('button', { type: 'button', class: 'btn btn--ghost', 'data-share': true },
    canNativeShare() ? 'Share' : 'Copy link');
}

/** Public link to a door, without the ?date= test override. */
const dayUrl = (day) => `${location.origin}${location.pathname}#day-${day}`;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / insecure contexts: fall back to a hidden textarea.
    const area = h('textarea', { readonly: true, class: 'visually-hidden' });
    area.value = text;
    (modal.open ? modal : document.body).append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    return ok;
  }
}

async function shareDay(day) {
  const song = state.songsByDay.get(day);
  const url = dayUrl(day);
  const text = song && !song.comingSoon
    ? `Day ${day} of Rave Around the Christmas Tree: ${song.title} by ${song.artist} 🎄🔊`
    : `Day ${day} of Rave Around the Christmas Tree 🎄🔊`;

  if (canNativeShare()) {
    try {
      await navigator.share({ title: 'Rave Around the Christmas Tree', text, url });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return; // the visitor closed the share sheet
    }
  }
  toast((await copyText(url)) ? 'Copied! 🔗' : `Copy this link: ${url}`);
}

// ---------------------------------------------------------------- modal

function showCard(day) {
  destroyPlayer(); // never two tracks at once
  modalBody.replaceChildren(...buildCard(day).filter(Boolean));
  modal.dataset.day = day;
  modal.classList.toggle('modal--finale', day === LAST_DAY);

  const song = state.songsByDay.get(day);
  const slot = modalBody.querySelector('[data-player]');
  if (slot && song) mountPlayer(slot, song.trackId, `Spotify player: ${song.title} by ${song.artist}`);

  if (!modal.open) modal.showModal();
  modal.querySelector('.modal__close').focus();

  markOpened(day);
  const door = document.getElementById(`door-${day}`);
  if (door) updateDoor(door);
  history.replaceState(null, '', `${location.pathname}${location.search}#day-${day}`);
}

const SWING_MS = 400;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let swinging = false;

/** Swings the door open (3D, ~400ms), then slides the card up. */
async function openDoor(button) {
  const day = Number(button.dataset.day);
  if (swinging) return;
  if (!modal.open) {
    returnFocusTo = button;
    if (!reducedMotion.matches) {
      swinging = true;
      button.classList.add('is-swinging');
      await new Promise((resolve) => setTimeout(resolve, SWING_MS));
      swinging = false;
    }
  }
  showCard(day);
  // The door quietly swings shut behind the modal.
  requestAnimationFrame(() => button.classList.remove('is-swinging'));
}

function closeModal() {
  if (modal.open) modal.close(); // cleanup runs in the 'close' handler
}

function onModalClosed() {
  destroyPlayer();
  if (location.hash) history.replaceState(null, '', `${location.pathname}${location.search}`);
  modalBody.replaceChildren();
  delete modal.dataset.day;
  returnFocusTo?.focus();
  returnFocusTo = null;
}

/** Keeps Tab / Shift+Tab inside the modal. */
function trapFocus(event) {
  if (event.key !== 'Tab') return;
  const focusable = [...modal.querySelectorAll('a[href], button, iframe, [tabindex]:not([tabindex="-1"])')];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

// ---------------------------------------------------------------- deep links (#day-7)

function openFromHash() {
  const match = /^#day-(\d{1,2})$/.exec(location.hash);
  const day = match ? Number(match[1]) : null;
  const button = day && document.getElementById(`door-${day}`);
  if (!button) {
    closeModal();
    return;
  }
  if (button.classList.contains('is-locked')) {
    closeModal();
    button.scrollIntoView({ block: 'center', behavior: reducedMotion.matches ? 'auto' : 'smooth' });
    button.focus({ preventScroll: true });
    rejectLockedDoor(button);
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  } else if (Number(modal.dataset.day) !== day) {
    openDoor(button);
  }
}

// ---------------------------------------------------------------- midnight

/** Moves "today" on if the date has changed, e.g. in a tab left open overnight. */
function refreshToday() {
  const today = startOfDay(new Date());
  if (today.getTime() === state.today.getTime()) return;
  const oldKey = storageKey();
  state.today = today;
  if (storageKey() !== oldKey) state.opened = loadOpened();
  renderHeader();
  refreshDoors();
}

/** Re-checks the date at local midnight and whenever the tab comes back into view. */
function watchMidnight() {
  if (dateOverride) return; // a test date stays fixed
  let timer;
  const check = () => {
    refreshToday();
    clearTimeout(timer);
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    // Timers stall in background tabs and on sleeping laptops, hence the visibility checks below.
    timer = setTimeout(check, nextMidnight - now + 1000);
  };
  document.addEventListener('visibilitychange', () => document.hidden || check());
  window.addEventListener('pageshow', (event) => event.persisted && check());
  check();
}

// ---------------------------------------------------------------- wiring

// Until songs.json has loaded, a door click is remembered and handled once the data arrives.
// Opening a door earlier would show "Coming soon" for a real track and overwrite the saved ✓s.
let dataReady = false;
let pendingDoor = null;

function handleDoor(button) {
  if (button.classList.contains('is-locked')) rejectLockedDoor(button);
  else openDoor(button);
}

function onDoorClick(event) {
  const button = event.target.closest('.door');
  if (!button) return;
  if (dataReady) handleDoor(button);
  else pendingDoor = button;
}

function wireModal() {
  modal.addEventListener('close', onModalClosed);
  modal.addEventListener('keydown', trapFocus);
  modal.addEventListener('click', (event) => {
    // A click on the <dialog> itself (not the card) is a click on the backdrop.
    if (event.target === modal || event.target.closest('[data-close]')) closeModal();
    else if (event.target.closest('[data-share]')) shareDay(Number(modal.dataset.day));
  });
}

async function boot() {
  const dataPromise = loadData(); // start the fetch before rendering
  renderHeader();
  renderDoors();
  doorsEl.addEventListener('click', onDoorClick);
  doorsEl.addEventListener('animationend', (e) => e.target.classList?.remove('is-shaking'));
  wireModal();
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
  idle(() => startSnow($('#snow')));

  state.data = { year: null, playlistId: '', songs: [], ...(await dataPromise) };
  if (!Number.isInteger(state.data.year)) state.data.year = null;
  state.songsByDay = validateSongs(state.data.songs);
  state.opened = loadOpened();
  renderHeader();
  renderPlaylist();
  refreshDoors();
  dataReady = true;
  watchMidnight();

  window.addEventListener('hashchange', openFromHash);
  if (location.hash) openFromHash();
  else if (pendingDoor) handleDoor(pendingDoor);
  pendingDoor = null;
}

boot();

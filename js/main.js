// Boot: load songs, render the door grid, wire events.
import {
  FIRST_DAY, LAST_DAY, getToday, getStatus, isUnlocked, isToday,
  daysUntilUnlock, pluralDays,
} from './calendar.js';
import {
  normalizeTrackId, isPlaceholder, trackUrl, mountPlayer, destroyPlayer,
} from './player.js';
import { startSnow } from './snow.js';

// A fixed "random" door order, like a real advent calendar.
// Door 24 (the double-size finale) sits in the middle of the pack.
const DOOR_ORDER = [7, 15, 2, 20, 11, 4, 18, 9, 23, 1, 13, 24, 6, 16, 3, 21, 10, 14, 5, 19, 8, 22, 12, 17];
const FILLER_TILES = ['✦', '🎄', '✦']; // decorative, fill the last grid row on wider layouts
const GENRES = ['EDM', 'Hardstyle', 'Hardcore'];

const state = {
  today: getToday(),
  data: { year: null, playlistId: '', songs: [] },
  songsByDay: new Map(),
};

const $ = (selector) => document.querySelector(selector);
const doorsEl = $('#doors');
const modal = $('#modal');
const modalBody = $('#modal-body');
let returnFocusTo = null;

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
        : `${pluralDays(status.daysToChristmasEve)} until Christmas Eve`;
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

// ---------------------------------------------------------------- doors

function doorInfo(day) {
  const unlocked = isUnlocked(day, state.today, state.data.year);
  return {
    day,
    unlocked,
    today: isToday(day, state.today, state.data.year),
    opened: false,
    daysLeft: daysUntilUnlock(day, state.today, state.data.year),
  };
}

function doorLabel(info) {
  if (!info.unlocked) return `Day ${info.day}, locked, opens in ${pluralDays(info.daysLeft)}`;
  const parts = [`Day ${info.day}`];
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
  const dayLabel = h('p', { class: 'modal__day' }, `Day ${day}`);

  if (!song || song.comingSoon) {
    return [
      dayLabel,
      h('h2', { id: 'modal-title', class: 'modal__title' }, 'Coming soon 🎁'),
      h('p', { class: 'modal__note' }, 'This drop is still being wrapped. Check back soon!'),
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
    h('div', { class: 'modal__actions' },
      h('a', { class: 'btn btn--primary', href: trackUrl(song.trackId), target: '_blank', rel: 'noopener' },
        'Open in Spotify')),
  ];
}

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

// ---------------------------------------------------------------- wiring

function onDoorClick(event) {
  const button = event.target.closest('.door');
  if (!button) return;
  if (button.classList.contains('is-locked')) rejectLockedDoor(button);
  else openDoor(button);
}

function wireModal() {
  modal.addEventListener('close', onModalClosed);
  modal.addEventListener('keydown', trapFocus);
  modal.addEventListener('click', (event) => {
    // A click on the <dialog> itself (not the card) is a click on the backdrop.
    if (event.target === modal || event.target.closest('[data-close]')) closeModal();
  });
}

async function boot() {
  renderHeader();
  renderDoors();
  doorsEl.addEventListener('click', onDoorClick);
  doorsEl.addEventListener('animationend', (e) => e.target.classList?.remove('is-shaking'));
  wireModal();
  const idle = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 200));
  idle(() => startSnow($('#snow')));

  state.data = { year: null, playlistId: '', songs: [], ...(await loadData()) };
  if (!Number.isInteger(state.data.year)) state.data.year = null;
  state.songsByDay = validateSongs(state.data.songs);
  renderHeader();
  refreshDoors();
}

boot();

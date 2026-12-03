// Date / unlock logic. Pure functions only (no DOM), so they're easy to test.
//
// Phases of the year, relative to the calendar year Y:
//   countdown  1 Nov Y – 30 Nov Y       every door locked, countdown to 1 Dec
//   advent     1 Dec Y – 24 Dec Y       doors unlock day by day
//   wrap       25 Dec Y – 31 Jan Y+1    every door open, "That's a wrap" banner
//   archive    1 Feb – 31 Oct           every door open, "See you next December"

export const FIRST_DAY = 1;
export const LAST_DAY = 24;

const MS_PER_DAY = 86_400_000;
const DECEMBER = 11;
const NOVEMBER = 10;
const JANUARY = 0;

/** Local midnight of the given date. */
export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Parses a strict YYYY-MM-DD string into a local-midnight Date.
 * Returns null for anything malformed or impossible (e.g. 2026-02-31).
 */
export function parseISODate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value ?? '').trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  const valid =
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
  return valid ? date : null;
}

/** Reads the `?date=YYYY-MM-DD` test override from a query string, or null. */
export function getDateOverride(search = '') {
  const raw = new URLSearchParams(search).get('date');
  if (raw === null) return null;
  const date = parseISODate(raw);
  if (!date) console.warn(`[24-drops] Ignoring invalid ?date=${raw} (expected YYYY-MM-DD).`);
  return date;
}

/**
 * Today's date at local midnight, honouring the `?date=` override.
 * Both arguments are injectable for tests.
 */
export function getToday(search = globalThis.location?.search ?? '', now = new Date()) {
  return getDateOverride(search) ?? startOfDay(now);
}

/** Whole calendar days from `today` until `target` (negative if target is past). */
export function daysUntil(target, today) {
  const utc = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((utc(target) - utc(today)) / MS_PER_DAY);
}

/**
 * The December the calendar belongs to. A number in songs.json forces it;
 * otherwise January still belongs to the previous December's run.
 */
export function getCalendarYear(today, forcedYear = null) {
  if (Number.isInteger(forcedYear)) return forcedYear;
  return today.getMonth() === JANUARY ? today.getFullYear() - 1 : today.getFullYear();
}

/** Local-midnight date of door `day` (1–24) in December of `year`. */
export function dateOfDay(day, year) {
  return new Date(year, DECEMBER, day);
}

/** Which part of the year we're in: 'countdown' | 'advent' | 'wrap' | 'archive'. */
export function getPhase(today, forcedYear = null) {
  const year = getCalendarYear(today, forcedYear);
  const t = today.getTime();
  const firstDoor = dateOfDay(FIRST_DAY, year).getTime();
  const lastDoor = dateOfDay(LAST_DAY, year).getTime();
  const wrapEnd = new Date(year + 1, 1, 1).getTime(); // 1 Feb, exclusive

  if (t < firstDoor) {
    const inNovember = today.getFullYear() === year && today.getMonth() === NOVEMBER;
    // A forced future year also counts down, so it never spoils itself.
    return inNovember || today.getFullYear() < year ? 'countdown' : 'archive';
  }
  if (t <= lastDoor) return 'advent';
  if (t < wrapEnd) return 'wrap';
  return 'archive';
}

/** Door `day` is open when today ≥ `day` December, and always in wrap/archive. */
export function isUnlocked(day, today, forcedYear = null) {
  const phase = getPhase(today, forcedYear);
  if (phase === 'wrap' || phase === 'archive') return true;
  if (phase === 'countdown') return false;
  return daysUntil(dateOfDay(day, getCalendarYear(today, forcedYear)), today) <= 0;
}

/** True only for the door matching today's date during the advent phase. */
export function isToday(day, today, forcedYear = null) {
  return (
    getPhase(today, forcedYear) === 'advent' &&
    daysUntil(dateOfDay(day, getCalendarYear(today, forcedYear)), today) === 0
  );
}

/** Days until door `day` opens (0 when it's already open). */
export function daysUntilUnlock(day, today, forcedYear = null) {
  if (isUnlocked(day, today, forcedYear)) return 0;
  return daysUntil(dateOfDay(day, getCalendarYear(today, forcedYear)), today);
}

/** Everything the header needs, as plain data. */
export function getStatus(today, forcedYear = null) {
  const year = getCalendarYear(today, forcedYear);
  return {
    phase: getPhase(today, forcedYear),
    year,
    daysToFirstDoor: daysUntil(dateOfDay(FIRST_DAY, year), today),
    daysToChristmasEve: daysUntil(dateOfDay(LAST_DAY, year), today),
  };
}

/** "1 day" / "3 days". */
export function pluralDays(n) {
  return `${n} ${n === 1 ? 'day' : 'days'}`;
}

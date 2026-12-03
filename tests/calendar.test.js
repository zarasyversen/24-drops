// Date-logic tests. Run with `node tests/calendar.test.js`, or open tests/ in a browser.
import {
  parseISODate, getDateOverride, getToday, daysUntil, getCalendarYear,
  getPhase, isUnlocked, isToday, daysUntilUnlock, getStatus, pluralDays,
} from '../js/calendar.js';

const d = (s) => parseISODate(s);
const results = [];
function check(name, actual, expected) {
  const pass = Object.is(actual, expected);
  results.push({ name, pass, actual, expected });
}
const unlockedDays = (today, year) =>
  Array.from({ length: 24 }, (_, i) => i + 1).filter((n) => isUnlocked(n, today, year));

// Parsing and the ?date= override
check('parse valid date', d('2026-12-15')?.getDate(), 15);
check('parse rejects 2026-02-31', d('2026-02-31'), null);
check('parse rejects garbage', d('15/12/2026'), null);
check('override from query string', getDateOverride('?date=2026-12-03')?.getDate(), 3);
check('no override → null', getDateOverride('?foo=1'), null);
check('getToday uses override', getToday('?date=2026-12-15', new Date(2026, 5, 1)).getMonth(), 11);
check('getToday falls back to now at midnight', getToday('', new Date(2026, 5, 1, 13, 45)).getHours(), 0);

// daysUntil, including a DST change (late March in Europe)
check('daysUntil same day', daysUntil(d('2026-12-03'), d('2026-12-03')), 0);
check('daysUntil across DST', daysUntil(d('2026-04-01'), d('2026-03-20')), 12);
check('daysUntil negative', daysUntil(d('2026-12-01'), d('2026-12-03')), -2);
check('daysUntil across new year', daysUntil(d('2027-12-01'), d('2026-12-31')), 335);

// Calendar year
check('calendar year in December', getCalendarYear(d('2026-12-10')), 2026);
check('calendar year in January → previous', getCalendarYear(d('2027-01-10')), 2026);
check('forced year wins', getCalendarYear(d('2027-01-10'), 2030), 2030);

// Phases
check('phase 2026-11-28', getPhase(d('2026-11-28')), 'countdown');
check('phase 2026-11-01', getPhase(d('2026-11-01')), 'countdown');
check('phase 2026-10-31', getPhase(d('2026-10-31')), 'archive');
check('phase 2026-12-01', getPhase(d('2026-12-01')), 'advent');
check('phase 2026-12-24', getPhase(d('2026-12-24')), 'advent');
check('phase 2026-12-25', getPhase(d('2026-12-25')), 'wrap');
check('phase 2027-01-31', getPhase(d('2027-01-31')), 'wrap');
check('phase 2027-02-01', getPhase(d('2027-02-01')), 'archive');
check('phase 2027-06-15', getPhase(d('2027-06-15')), 'archive');
check('forced future year counts down', getPhase(d('2026-12-03'), 2027), 'countdown');
check('forced past year is archive', getPhase(d('2026-12-03'), 2025), 'archive');

// Unlocking (§11 dates)
check('11-28: no doors open', unlockedDays(d('2026-11-28')).length, 0);
check('12-03: doors 1–3 open', unlockedDays(d('2026-12-03')).join(), '1,2,3');
check('12-03: door 3 is today', isToday(3, d('2026-12-03')), true);
check('12-03: door 2 is not today', isToday(2, d('2026-12-03')), false);
check('12-24: all open', unlockedDays(d('2026-12-24')).length, 24);
check('12-24: door 24 is today', isToday(24, d('2026-12-24')), true);
check('12-28: all open', unlockedDays(d('2026-12-28')).length, 24);
check('12-28: no door is today', isToday(24, d('2026-12-28')), false);
check('2027-01-15: all open', unlockedDays(d('2027-01-15')).length, 24);
check('2027-07-01: all open (archive)', unlockedDays(d('2027-07-01')).length, 24);
check('12-01 at midnight: door 1 open', isUnlocked(1, d('2026-12-01')), true);
check('11-30: door 1 locked', isUnlocked(1, d('2026-11-30')), false);

// Countdown numbers
check('12-03: door 20 opens in 17 days', daysUntilUnlock(20, d('2026-12-03')), 17);
check('12-03: door 4 opens in 1 day', daysUntilUnlock(4, d('2026-12-03')), 1);
check('12-03: open door → 0', daysUntilUnlock(2, d('2026-12-03')), 0);
check('11-28: 3 days to first door', getStatus(d('2026-11-28')).daysToFirstDoor, 3);
check('12-03: 21 days to Christmas Eve', getStatus(d('2026-12-03')).daysToChristmasEve, 21);
check('12-24: 0 days to Christmas Eve', getStatus(d('2026-12-24')).daysToChristmasEve, 0);
check('plural 1', pluralDays(1), '1 day');
check('plural 3', pluralDays(3), '3 days');

const failed = results.filter((r) => !r.pass);
for (const r of results) {
  const line = `${r.pass ? 'PASS' : 'FAIL'}  ${r.name}${r.pass ? '' : `  (got ${r.actual}, expected ${r.expected})`}`;
  (r.pass ? console.log : console.error)(line);
}
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length && globalThis.process) globalThis.process.exitCode = 1;

export { results };

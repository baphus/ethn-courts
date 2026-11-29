import test from 'node:test';
import assert from 'node:assert/strict';
import { cellPrice, cellWindow, hourLabel, rows, summarize, toggleHour, type Availability } from '../src/app/admin/bookings/new/selection';

const date = '2026-12-01';
const now = Date.parse(`${date}T00:00:00Z`);
const hour = 3_600_000;
const court = { id: '1', name: 'Court 1', windows: [{ opensAt: `${date}T00:30:00Z`, closesAt: `${date}T18:00:00Z`, hourlyRate: '200.00' }], occupied: [] };
const data: Availability = { date, operatingDate: date, serverNow: new Date(now).toISOString(), settings: { version: '1', intervalMinutes: 30, minimumMinutes: 120, anchorMinutes: 420, horizonDays: 30 }, courts: [court, { ...court, id: '2' }] };

test('grid aligns to clock hours, excludes partial conflicts, and labels overnight hours', () => {
  assert.equal(rows(data)[0], now + hour);
  const blocked = { ...court, occupied: [{ startsAt: `${date}T01:30:00Z`, endsAt: `${date}T02:00:00Z`, state: 'held' }] };
  assert.equal(cellWindow(blocked, now + hour, now, 30), undefined);
  assert.ok(cellWindow(blocked, now + 2 * hour, now, 30));
  assert.equal(cellWindow(court, now + hour, now + hour + 1, 30), undefined);
  assert.match(hourLabel(now + 16 * hour, date), /2026-12-02/);
});

test('full admin hour spans a half-hour rate boundary without admitting gaps or conflicts', () => {
  const split: Availability = { ...data, settings: { ...data.settings, minimumMinutes: 60 }, courts: [{ ...court, windows: [
    { opensAt: new Date(now).toISOString(), closesAt: new Date(now + 1.5 * hour).toISOString(), hourlyRate: '150.00' },
    { opensAt: new Date(now + 1.5 * hour).toISOString(), closesAt: new Date(now + 4 * hour).toISOString(), hourlyRate: '250.00' },
  ] }] };
  const start = now + hour;
  assert.ok(rows(split).includes(start));
  assert.ok(cellWindow(split.courts[0], start, now, 30));
  assert.equal(cellPrice(split.courts[0], start, now, 30), '200.00');
  assert.equal(cellPrice(split.courts[0], now + 2 * hour, now, 30), '250.00');
  assert.equal(cellPrice(split.courts[0], start, start + 1, 30), undefined);
  assert.equal(cellPrice({ ...split.courts[0], windows: split.courts[0].windows.map(w => ({ ...w, hourlyRate: 'invalid' })) }, start, now, 30), undefined);
  const [summary] = summarize(split, date, { '1': [start] }, now);
  assert.equal(summary.available, true);
  assert.equal(summary.eligible, true);
  assert.equal(summary.cents, BigInt(20000));
  assert.deepEqual(summary.priceSegments.map(s => [s.startsAt.toISOString(), s.endsAt.toISOString(), s.durationMinutes, s.hourlyRate, s.amount]), [
    [new Date(start).toISOString(), new Date(now + 1.5 * hour).toISOString(), 30, '150.00', '75.00'],
    [new Date(now + 1.5 * hour).toISOString(), new Date(start + hour).toISOString(), 30, '250.00', '125.00'],
  ]);
  assert.equal(summary.hourlyRate, undefined);
  const longer = summarize(split, date, { '1': [start, start + hour] }, now)[0];
  assert.equal(longer.cents, BigInt(45000));
  assert.equal(longer.eligible, true);
  const c = split.courts[0];
  assert.equal(cellWindow({ ...c, windows: [c.windows[0], { ...c.windows[1], opensAt: new Date(now + 1.75 * hour).toISOString() }] }, start, now, 30), undefined);
  assert.equal(cellWindow({ ...c, windows: [c.windows[0], { ...c.windows[1], hourlyRate: null }] }, start, now, 30), undefined);
  assert.equal(cellWindow({ ...c, occupied: [{ startsAt: new Date(now + 1.5 * hour).toISOString(), endsAt: new Date(now + 2 * hour).toISOString(), state: 'held' }] }, start, now, 30), undefined);
  assert.equal(cellWindow(c, start, now, 60), undefined);
});

test('continuous selection spans price windows and sums each hourly rate', () => {
  const split: Availability = { ...data, courts: [{ ...court, windows: [
    { opensAt: new Date(now).toISOString(), closesAt: new Date(now + 2 * hour).toISOString(), hourlyRate: '150.00' },
    { opensAt: new Date(now + 2 * hour).toISOString(), closesAt: new Date(now + 4 * hour).toISOString(), hourlyRate: '250.00' },
  ] }] };
  const [summary] = summarize(split, date, { '1': [now + hour, now + 2 * hour] }, now);
  assert.equal(summary.available, true);
  assert.equal(summary.eligible, true);
  assert.equal(summary.cents, BigInt(40000));
  assert.equal(summary.hourlyRate, undefined);
  const blocked = { ...split, courts: [{ ...split.courts[0], occupied: [{ startsAt: new Date(now + 2 * hour).toISOString(), endsAt: new Date(now + 3 * hour).toISOString(), state: 'confirmed' }] }] };
  assert.equal(summarize(blocked, date, { '1': [now + hour, now + 2 * hour] }, now)[0].available, false);
});

test('separated blocks exclude occupied gaps and enforce minimum per block', () => {
  const start = now + hour;
  const blocked: Availability = { ...data, courts: [{ ...court, occupied: [{ startsAt: new Date(start + 2 * hour).toISOString(), endsAt: new Date(start + 3 * hour).toISOString(), state: 'confirmed' }] }] };
  const summary = summarize(blocked, date, { '1': [start + 4 * hour, start, start + 3 * hour, start + hour] }, now);
  assert.deepEqual(summary.map(s => [s.start, s.end, s.eligible, String(s.cents)]), [
    [start, start + 2 * hour, true, '40000'],
    [start + 3 * hour, start + 5 * hour, true, '40000'],
  ]);
  assert.deepEqual(summarize(data, date, { '1': [start, start + 3 * hour] }, now).map(s => s.eligible), [false, false]);
});

test('selection allows separated hours and middle removal, and prices courts independently', () => {
  const start = now + hour;
  let selection = toggleHour({}, '1', start).selection;
  assert.equal(summarize(data, date, selection, now)[0].eligible, false);
  assert.equal(toggleHour(selection, '1', start + 2 * hour).error, '');
  selection = toggleHour(selection, '1', start + hour).selection;
  selection = toggleHour(selection, '1', start + 2 * hour).selection;
  const removed = toggleHour(selection, '1', start + hour);
  assert.equal(removed.error, '');
  assert.deepEqual(removed.selection['1'], [start, start + 2 * hour]);
  assert.deepEqual(summarize(data, date, removed.selection, now).map(s => s.eligible), [false, false]);
  selection = toggleHour(selection, '1', start + 2 * hour).selection;
  selection = toggleHour(selection, '2', start + hour).selection;
  selection = toggleHour(selection, '2', start + 2 * hour).selection;
  const summary = summarize(data, date, selection, now);
  assert.deepEqual(summary.map(s => [s.courtId, s.start, s.end, s.available, s.eligible, String(s.cents)]), [
    ['1', start, start + 2 * hour, true, true, '40000'],
    ['2', start + hour, start + 3 * hour, true, true, '40000'],
  ]);
});

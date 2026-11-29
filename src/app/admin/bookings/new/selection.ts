import { formatScheduleTime } from "@/lib/booking/schedule-label";
import { priceItems, validateRanges } from "@/lib/booking/core";
import { manilaDateStr } from "@/lib/booking/slots";

export type Availability = { date: string; operatingDate: string; settings: { version: string; intervalMinutes: number; minimumMinutes: number; anchorMinutes: number; horizonDays: number }; serverNow: string; courts: Court[] };
export type Court = { id: string; name: string; windows: { opensAt: string; closesAt: string; hourlyRate: string | null }[]; occupied: { startsAt: string; endsAt: string; state: string }[] };
export type Selection = Record<string, number[]>;
const HOUR = 3_600_000;

export function rows(data: Availability, selection: Selection = {}): number[] {
  const times = new Set(Object.values(selection).flat());
  for (const court of data.courts) {
    const closes = Math.max(...court.windows.map(w => Date.parse(w.closesAt)));
    for (const window of court.windows) {
      for (let t = Math.ceil(Date.parse(window.opensAt) / HOUR) * HOUR; t < Date.parse(window.closesAt) && t + HOUR <= closes; t += HOUR) times.add(t);
    }
  }
  return [...times].sort((a, b) => a - b);
}
export function cellWindow(court: Court, start: number, now: number, interval: number) {
  if (start < now || ![30, 60].includes(interval) || court.occupied.some(o => start < Date.parse(o.endsAt) && start + HOUR > Date.parse(o.startsAt))) return undefined;
  const windows = court.windows.filter(w => start < Date.parse(w.closesAt) && start + HOUR > Date.parse(w.opensAt)).sort((a, b) => Date.parse(a.opensAt) - Date.parse(b.opensAt));
  let cursor = start;
  const segments = [];
  for (const window of windows) {
    const opens = Date.parse(window.opensAt), closes = Date.parse(window.closesAt);
    const end = Math.min(start + HOUR, closes);
    if (window.hourlyRate === null || cursor < opens || (segments.length > 0 && cursor !== opens) || end <= cursor || (cursor - opens) % (interval * 60_000) || (end - opens) % (interval * 60_000)) return undefined;
    segments.push({ ...window, rate: window.hourlyRate, minutes: (end - cursor) / 60_000 });
    cursor = end;
  }
  return cursor === start + HOUR ? segments : undefined;
}
export function cellPrice(court: Court, start: number, now: number, interval: number) {
  const segments = cellWindow(court, start, now, interval);
  try { return segments ? money(priceItems(segments)) : undefined; } catch { return undefined; }
}

export function toggleHour(selection: Selection, courtId: string, hour: number): { selection: Selection; error: string } {
  const selected = selection[courtId] || [];
  const index = selected.indexOf(hour);
  const next = index >= 0 ? selected.filter(t => t !== hour) : [...selected, hour].sort((a, b) => a - b);
  const result = { ...selection }; if (next.length) result[courtId] = next; else delete result[courtId];
  return { selection: result, error: "" };
}
export function summarize(data: Availability, date: string, selection: Selection, now: number) {
  return Object.entries(selection).flatMap(([courtId, selected]) => {
    const blocks: number[][] = [];
    for (const hour of [...new Set(selected)].sort((a, b) => a - b)) {
      const previous = blocks[blocks.length - 1];
      if (previous && hour === previous[previous.length - 1] + HOUR) previous.push(hour);
      else blocks.push([hour]);
    }
    return blocks.map(hours => {
    const court = data.courts.find(c => c.id === courtId);
    const start = hours[0], end = hours[hours.length - 1] + HOUR;
    const windows = hours.map(h => court && cellWindow(court, h, now, data.settings.intervalMinutes));
    const segments: NonNullable<ReturnType<typeof cellWindow>> = [];
    for (const segment of windows.flatMap(w => w ?? [])) {
      const previous = segments[segments.length - 1];
      if (previous?.opensAt === segment.opensAt && previous.closesAt === segment.closesAt && previous.rate === segment.rate) previous.minutes += segment.minutes;
      else segments.push({ ...segment });
    }
    const first = segments[0], last = segments[segments.length - 1];
    const available = hours.length > 0 && windows.every(Boolean) && hours.every((h, i) => i === 0 || h === hours[i - 1] + HOUR);
    const eligible = available && !!first && !!last && validateRanges(date, new Date(now), data.settings.anchorMinutes, data.settings.intervalMinutes, data.settings.minimumMinutes, data.settings.horizonDays, [{ courtId, start: new Date(start), end: new Date(end), opens: new Date(first.opensAt), closes: new Date(last.closesAt) }]);
    let cents: bigint | null = null; try { if (available) cents = priceItems(segments); } catch { /* invalid rate */ }
    const hourlyRate = first?.hourlyRate && segments.every(w => w.hourlyRate === first.hourlyRate) ? first.hourlyRate : undefined;
    const priceSegments = cents === null ? [] : segments.map(segment => {
      const startsAt = Math.max(start, Date.parse(segment.opensAt));
      const endsAt = Math.min(end, Date.parse(segment.closesAt));
      return { startsAt: new Date(startsAt), endsAt: new Date(endsAt), durationMinutes: segment.minutes, hourlyRate: segment.rate, amount: money(priceItems([segment])) };
    });
    return { courtId, name: court?.name || courtId, start, end, hours, available, eligible, cents, hourlyRate, priceSegments };
    });
  }).sort((a, b) => a.courtId.localeCompare(b.courtId) || a.start - b.start);
}
export function money(cents: bigint) { return `${cents / BigInt(100)}.${String(cents % BigInt(100)).padStart(2, "0")}`; }
export function hourLabel(time: number, date: string) {
  const d = new Date(time); const day = manilaDateStr(d);
  const label = formatScheduleTime(d);
  return day === date ? label : `${label} (${day})`;
}

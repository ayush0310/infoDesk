/**
 * Doctor availability.
 *
 * "Available today" = doctor is active AND has a schedule for today's weekday AND is not on
 * leave today. "Today" is computed in the hospital's timezone (default Asia/Kolkata), never
 * in the server's or phone's timezone.
 */

export interface ZonedToday {
  /** Calendar date in the hospital timezone, `YYYY-MM-DD`. */
  date: string;
  /** ISO weekday: 1 = Monday … 7 = Sunday. */
  weekday: number;
  /** Minutes since local midnight. */
  minutes: number;
}

const WEEKDAY_SHORT: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      weekday: 'short',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function zonedToday(now: Date, timeZone: string): ZonedToday {
  const parts: Record<string, string> = {};
  for (const p of formatterFor(timeZone).formatToParts(now)) parts[p.type] = p.value;
  const weekday = WEEKDAY_SHORT[parts.weekday ?? ''];
  if (!weekday) throw new Error(`Could not compute weekday for timezone ${timeZone}`);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** `"09:30"` → 570. Throws on malformed input. */
export function parseTime(hhmm: string): number {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) throw new Error(`Invalid time "${hhmm}", expected HH:mm`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Convert a DATE column value (UTC midnight from the DB driver) to `YYYY-MM-DD`. */
export function toDateKey(value: Date | string): string {
  return typeof value === 'string' ? value.slice(0, 10) : value.toISOString().slice(0, 10);
}

export interface ScheduleLike {
  weekday: number;
  startTime: string;
  endTime: string;
}

export interface LeaveLike {
  /** Inclusive, `YYYY-MM-DD` (or a Date from a DATE column). */
  dateFrom: string | Date;
  /** Inclusive, `YYYY-MM-DD` (or a Date from a DATE column). */
  dateTo: string | Date;
}

export function isOnLeave(leaves: readonly LeaveLike[], date: string): boolean {
  return leaves.some((l) => toDateKey(l.dateFrom) <= date && date <= toDateKey(l.dateTo));
}

export type AvailabilityStatus = 'available' | 'on_leave' | 'not_scheduled' | 'inactive';

export type SlotPhase = 'upcoming' | 'ongoing' | 'finished';

export interface DoctorAvailability<S extends ScheduleLike> {
  status: AvailabilityStatus;
  availableToday: boolean;
  /** Today's schedule entries, sorted by start time (empty when on leave or inactive). */
  todaySlots: S[];
}

export function getDoctorAvailability<S extends ScheduleLike>(
  doctor: { active: boolean; schedules: readonly S[]; leaves: readonly LeaveLike[] },
  today: Pick<ZonedToday, 'date' | 'weekday'>,
): DoctorAvailability<S> {
  if (!doctor.active) return { status: 'inactive', availableToday: false, todaySlots: [] };
  if (isOnLeave(doctor.leaves, today.date)) {
    return { status: 'on_leave', availableToday: false, todaySlots: [] };
  }
  const todaySlots = doctor.schedules
    .filter((s) => s.weekday === today.weekday)
    .sort((a, b) => parseTime(a.startTime) - parseTime(b.startTime));
  if (todaySlots.length === 0) {
    return { status: 'not_scheduled', availableToday: false, todaySlots: [] };
  }
  return { status: 'available', availableToday: true, todaySlots };
}

/** Whether a slot is before, during or after `minutes` (minutes since local midnight). */
export function slotPhase(slot: ScheduleLike, minutes: number): SlotPhase {
  if (minutes < parseTime(slot.startTime)) return 'upcoming';
  if (minutes < parseTime(slot.endTime)) return 'ongoing';
  return 'finished';
}

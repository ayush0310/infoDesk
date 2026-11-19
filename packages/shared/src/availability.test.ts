import { describe, expect, it } from 'vitest';
import {
  getDoctorAvailability,
  isOnLeave,
  parseTime,
  slotPhase,
  toDateKey,
  zonedToday,
} from './availability.js';

const IST = 'Asia/Kolkata';

describe('zonedToday', () => {
  it('uses the hospital timezone, not UTC', () => {
    // 2026-11-15 is a Sunday. 19:00 UTC = 00:30 IST on Monday 16th.
    const now = new Date('2026-11-15T19:00:00Z');
    expect(zonedToday(now, IST)).toEqual({ date: '2026-11-16', weekday: 1, minutes: 30 });
    expect(zonedToday(now, 'UTC')).toEqual({ date: '2026-11-15', weekday: 7, minutes: 19 * 60 });
  });

  it('handles the minute just before midnight IST', () => {
    const now = new Date('2026-11-16T18:29:00Z'); // 23:59 IST Monday
    expect(zonedToday(now, IST)).toEqual({ date: '2026-11-16', weekday: 1, minutes: 23 * 60 + 59 });
  });

  it('handles midnight exactly', () => {
    const now = new Date('2026-11-16T18:30:00Z'); // 00:00 IST Tuesday
    expect(zonedToday(now, IST)).toEqual({ date: '2026-11-17', weekday: 2, minutes: 0 });
  });
});

describe('parseTime', () => {
  it('parses HH:mm', () => {
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('09:30')).toBe(570);
    expect(parseTime('23:59')).toBe(1439);
  });
  it('rejects malformed values', () => {
    expect(() => parseTime('9:30')).toThrow();
    expect(() => parseTime('24:00')).toThrow();
  });
});

describe('isOnLeave', () => {
  const leaves = [{ dateFrom: '2026-11-16', dateTo: '2026-11-18' }];
  it('is inclusive at both ends', () => {
    expect(isOnLeave(leaves, '2026-11-15')).toBe(false);
    expect(isOnLeave(leaves, '2026-11-16')).toBe(true);
    expect(isOnLeave(leaves, '2026-11-17')).toBe(true);
    expect(isOnLeave(leaves, '2026-11-18')).toBe(true);
    expect(isOnLeave(leaves, '2026-11-19')).toBe(false);
  });
  it('accepts Date values from DATE columns (UTC midnight)', () => {
    const fromDb = [
      { dateFrom: new Date('2026-11-16T00:00:00Z'), dateTo: new Date('2026-11-16T00:00:00Z') },
    ];
    expect(isOnLeave(fromDb, '2026-11-16')).toBe(true);
    expect(isOnLeave(fromDb, '2026-11-17')).toBe(false);
  });
  it('handles single-day leave crossing month boundary ranges', () => {
    expect(isOnLeave([{ dateFrom: '2026-11-30', dateTo: '2026-12-02' }], '2026-12-01')).toBe(true);
  });
});

describe('getDoctorAvailability', () => {
  const monday = { date: '2026-11-16', weekday: 1 };
  const schedules = [
    { weekday: 1, startTime: '14:00', endTime: '16:00' },
    { weekday: 1, startTime: '09:00', endTime: '13:00' },
    { weekday: 3, startTime: '09:00', endTime: '13:00' },
  ];

  it('is available when scheduled today and not on leave; slots sorted', () => {
    const r = getDoctorAvailability({ active: true, schedules, leaves: [] }, monday);
    expect(r.status).toBe('available');
    expect(r.availableToday).toBe(true);
    expect(r.todaySlots.map((s) => s.startTime)).toEqual(['09:00', '14:00']);
  });

  it('is not available on a weekday without schedule', () => {
    const r = getDoctorAvailability(
      { active: true, schedules, leaves: [] },
      {
        date: '2026-11-17',
        weekday: 2,
      },
    );
    expect(r).toEqual({ status: 'not_scheduled', availableToday: false, todaySlots: [] });
  });

  it('leave overrides schedule', () => {
    const r = getDoctorAvailability(
      { active: true, schedules, leaves: [{ dateFrom: '2026-11-16', dateTo: '2026-11-16' }] },
      monday,
    );
    expect(r).toEqual({ status: 'on_leave', availableToday: false, todaySlots: [] });
  });

  it('inactive doctors are never available', () => {
    const r = getDoctorAvailability({ active: false, schedules, leaves: [] }, monday);
    expect(r.status).toBe('inactive');
    expect(r.availableToday).toBe(false);
  });

  it('works end-to-end with zonedToday at the IST date boundary', () => {
    // Sunday 23:00 UTC is already Monday in India → the Monday schedule applies.
    const today = zonedToday(new Date('2026-11-15T23:00:00Z'), IST);
    const r = getDoctorAvailability({ active: true, schedules, leaves: [] }, today);
    expect(r.availableToday).toBe(true);
  });
});

describe('slotPhase', () => {
  const slot = { weekday: 1, startTime: '09:00', endTime: '13:00' };
  it('classifies the current time relative to a slot', () => {
    expect(slotPhase(slot, parseTime('08:59'))).toBe('upcoming');
    expect(slotPhase(slot, parseTime('09:00'))).toBe('ongoing');
    expect(slotPhase(slot, parseTime('12:59'))).toBe('ongoing');
    expect(slotPhase(slot, parseTime('13:00'))).toBe('finished');
  });
});

describe('toDateKey', () => {
  it('normalises Dates and strings', () => {
    expect(toDateKey(new Date('2026-01-05T00:00:00Z'))).toBe('2026-01-05');
    expect(toDateKey('2026-01-05T10:00:00Z')).toBe('2026-01-05');
  });
});

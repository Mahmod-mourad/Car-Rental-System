import { calendarDate, calendarDaysBetween, todayUtc } from './calendar-days';

describe('calendarDate', () => {
  it('keeps the date the client wrote, whatever the time or offset', () => {
    expect(calendarDate('2030-03-10')).toBe('2030-03-10');
    expect(calendarDate('2030-03-10T00:00:00Z')).toBe('2030-03-10');
    // 23:30 at UTC-5 is already the next day in UTC; the client meant the 10th.
    expect(calendarDate('2030-03-10T23:30:00-05:00')).toBe('2030-03-10');
    // 00:30 at UTC+3 is the previous day in UTC; the client meant the 10th.
    expect(calendarDate('2030-03-10T00:30:00+03:00')).toBe('2030-03-10');
  });

  it('rejects text that is not a calendar date', () => {
    expect(() => calendarDate('not-a-date')).toThrow('valid calendar date');
    expect(() => calendarDate('2030-02-30')).toThrow('valid calendar date');
    expect(() => calendarDate('2030-13-01')).toThrow('valid calendar date');
  });
});

describe('calendarDaysBetween', () => {
  it('counts whole calendar days', () => {
    expect(calendarDaysBetween('2030-03-10', '2030-03-11')).toBe(1);
    expect(calendarDaysBetween('2030-03-10', '2030-03-17')).toBe(7);
  });

  it('is zero on the same day and negative when the end is before the start', () => {
    expect(calendarDaysBetween('2030-03-10', '2030-03-10')).toBe(0);
    expect(calendarDaysBetween('2030-03-10', '2030-03-08')).toBe(-2);
  });

  it('crosses month, year and leap-day boundaries', () => {
    expect(calendarDaysBetween('2030-01-30', '2030-02-02')).toBe(3);
    expect(calendarDaysBetween('2030-12-30', '2031-01-02')).toBe(3);
    expect(calendarDaysBetween('2032-02-28', '2032-03-01')).toBe(2); // leap year
    expect(calendarDaysBetween('2031-02-28', '2031-03-01')).toBe(1);
  });

  it.each(['America/New_York', 'Europe/London', 'Pacific/Auckland', 'UTC'])(
    'is not affected by daylight saving in %s',
    (zone) => {
      const original = process.env.TZ;
      process.env.TZ = zone;
      try {
        // US spring forward (2030-03-10), US fall back (2030-11-03),
        // EU spring forward (2030-03-31), NZ DST end (2030-04-07).
        expect(calendarDaysBetween('2030-03-09', '2030-03-11')).toBe(2);
        expect(calendarDaysBetween('2030-11-02', '2030-11-04')).toBe(2);
        expect(calendarDaysBetween('2030-03-30', '2030-04-01')).toBe(2);
        expect(calendarDaysBetween('2030-04-06', '2030-04-08')).toBe(2);
        // Spans the whole DST period: 365 days, not 364 or 365.04.
        expect(calendarDaysBetween('2030-01-01', '2031-01-01')).toBe(365);
      } finally {
        if (original === undefined) delete process.env.TZ;
        else process.env.TZ = original;
      }
    },
  );
});

describe('todayUtc', () => {
  it('is the UTC calendar date, independent of the process time zone', () => {
    const original = process.env.TZ;
    process.env.TZ = 'Pacific/Kiritimati'; // UTC+14
    try {
      const now = new Date('2030-06-15T23:30:00Z'); // already the 16th in Kiritimati
      expect(todayUtc(now)).toBe('2030-06-15');
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });
});

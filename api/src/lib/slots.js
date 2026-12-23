/**
 * Pure scheduling helpers, kept free of database code so they are easy to test.
 * Times inside a day are "HH:MM" strings in the business time zone.
 */

export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/** Build a Date for a calendar day + "HH:MM" in the given UTC offset (e.g. "+05:30"). */
export function atTime(date, hhmm, offset) {
  return new Date(`${date}T${hhmm}:00${offset}`);
}

/** Day of week (0 = Sunday) for a "YYYY-MM-DD" calendar date. */
export function dayOfWeek(date) {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Free start times for a service on one day.
 * @param {object} p
 * @param {string} p.date            "YYYY-MM-DD"
 * @param {{day:number,start:string,end:string}[]} p.workingHours
 * @param {number} p.durationMinutes
 * @param {{start:Date,end:Date}[]} p.busy  existing bookings
 * @param {string} p.offset          UTC offset of the business
 * @param {Date}   [p.now]           slots before this are dropped
 * @param {number} [p.stepMinutes]   spacing between start times
 * @returns {{start:Date,end:Date}[]}
 */
export function freeSlots({ date, workingHours, durationMinutes, busy, offset, now = new Date(), stepMinutes = 30 }) {
  const day = dayOfWeek(date);
  const slots = [];

  for (const block of workingHours.filter((w) => w.day === day)) {
    const blockEnd = toMinutes(block.end);
    for (let t = toMinutes(block.start); t + durationMinutes <= blockEnd; t += stepMinutes) {
      const start = atTime(date, minutesToHhmm(t), offset);
      const end = new Date(start.getTime() + durationMinutes * 60_000);
      if (start <= now) continue;
      if (busy.some((b) => overlaps(start, end, b.start, b.end))) continue;
      slots.push({ start, end });
    }
  }
  return slots.sort((a, b) => a.start - b.start);
}

export function minutesToHhmm(total) {
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
}

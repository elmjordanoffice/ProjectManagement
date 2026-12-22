import { parseDay } from '../../lib/dates';
import type { Day } from '../../kit/hand';

/** A day as someone types it. Without a year it is the next time that day comes after today. */
export function typedDay(text: string, today: Day): Day | null {
  const whole = parseDay(text);
  if (whole) return whole;
  const year = Number(today.slice(0, 4));
  const day = text.trim();
  // A 29 February may be some years away.
  for (let ahead = 0; ahead <= 8; ahead += 1) {
    const next = parseDay(`${day} ${year + ahead}`) ?? parseDay(`${day}/${year + ahead}`);
    if (next && next > today) return next;
  }
  return null;
}

/**
 * The times of prayer that somebody keeps free (docs/meetings-and-minutes.md section 5.3): each time, and the minutes after it.
 * The times themselves are computed by packages/calendar. Whether a meeting is clear of somebody else's is settled in the
 * database (app.invitee_availability), which never says whose times or which city; what is here is for the person's own.
 */
export interface PrayerWindow {
  from: Date;
  to: Date;
}

/** Each time with its minutes, in order. Two that touch are one. */
export function prayerWindows(times: readonly Date[], minutes: number): PrayerWindow[] {
  const windows: PrayerWindow[] = [];
  for (const time of [...times].sort((a, b) => a.getTime() - b.getTime())) {
    const to = new Date(time.getTime() + minutes * 60_000);
    const last = windows.at(-1);
    if (last && time <= last.to) last.to = to > last.to ? to : last.to;
    else windows.push({ from: time, to });
  }
  return windows;
}

/** Whether a meeting runs into any of them. One that begins as a window ends is clear of it. */
export const inPrayerTime = (windows: readonly PrayerWindow[], starts: Date, ends: Date): boolean => windows.some((w) => starts < w.to && ends > w.from);

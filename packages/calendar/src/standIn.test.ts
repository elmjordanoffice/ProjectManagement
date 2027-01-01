import { describe, expect, it } from 'vitest';
import type { NewEvent } from './calendar';
import { StandInCalendars } from './standIn';

const LAYLA = { userId: 'layla', orgId: 'sarab' };
const KEY = '01a2309e-9001-7001-8001-000000000001';
const week = { from: new Date('2027-03-14T00:00:00Z'), to: new Date('2027-03-19T00:00:00Z') };
const event: NewEvent = {
  subject: 'Agree the go-live day',
  body: 'Agree the go-live day\nProposed by Layla Haddad through Almodeer',
  starts: new Date('2027-03-18T05:00:00Z'),
  ends: new Date('2027-03-18T05:45:00Z'),
  timeZone: 'Asia/Riyadh',
  people: [
    { address: 'yousef@sarab.example', name: 'Yousef Karim', required: true },
    { address: 'salma@qamar-health.example', name: 'Salma Rahman', required: true },
  ],
  where: { online: true },
};

function stands() {
  const calendars = new StandInCalendars({
    calendars: {
      'yousef@sarab.example': { timeZone: 'Asia/Riyadh', hours: { days: [0, 1, 2, 3, 4], from: '08:00', to: '16:00' }, busy: [{ on: '2027-03-14', from: '09:00', to: '10:30', status: 'tentative' }] },
      'salma@qamar-health.example': { timeZone: 'Asia/Riyadh', closed: true },
    },
    records: {
      'Agree the go-live day': {
        transcripts: [{ transcriptId: 't1', madeAt: new Date('2027-03-18T05:50:00Z'), transcript: { lines: [{ from: 0, to: 1500, speaker: 'Layla Haddad', text: 'Shall we begin?', language: 'en-us' }] } }],
        recordings: [{ recordingId: 'r1', madeAt: new Date('2027-03-18T05:50:00Z'), type: 'video/mp4', bytes: new Uint8Array([1, 2, 3]) }],
      },
    },
  });
  calendars.connect('layla', 'layla@sarab.example');
  return calendars;
}

describe('the stand-in for a calendar', () => {
  it('reads times written on the clock of their own zone, and says which calendar it can’t read', async () => {
    const calendar = await stands().of(LAYLA);
    expect(await calendar.freeBusy({ addresses: ['yousef@sarab.example', 'salma@qamar-health.example', 'dana@sarab.example'], ...week })).toEqual([
      { address: 'yousef@sarab.example', read: true, busy: [{ status: 'tentative', starts: new Date('2027-03-14T06:00:00Z'), ends: new Date('2027-03-14T07:30:00Z') }] },
      { address: 'salma@qamar-health.example', read: false },
      { address: 'dana@sarab.example', read: true, busy: [] },
    ]);
    expect(await calendar.freeBusy({ addresses: ['yousef@sarab.example'], from: new Date('2027-03-15T00:00:00Z'), to: week.to })).toEqual([{ address: 'yousef@sarab.example', read: true, busy: [] }]);
  });

  it('makes one event for one key, and puts it in everybody’s calendar', async () => {
    const calendars = stands();
    const calendar = await calendars.of(LAYLA);
    const made = await calendar.createEvent(event, KEY);
    expect(await calendar.createEvent(event, KEY)).toEqual(made);
    expect([calendars.events.size, calendars.count('createEvent')]).toEqual([1, 2]);
    expect(made.joinUrl).toMatch(/^https:\/\//);
    const busy = await calendar.freeBusy({ addresses: ['layla@sarab.example', 'dana@sarab.example', 'yousef@sarab.example'], from: event.starts, to: event.ends });
    expect(busy.map((b) => b.read && b.busy.map((x) => x.status))).toEqual([['busy'], [], ['tentative']]);
  });

  it('gives no join link in person', async () => {
    const calendar = await stands().of(LAYLA);
    expect((await calendar.createEvent({ ...event, where: { online: false, place: 'Meeting room 2' } }, KEY)).joinUrl).toBeNull();
  });

  it('shows what was done to the event since, and finds it again after a restart as it was booked', async () => {
    const calendars = stands();
    const calendar = await calendars.of(LAYLA);
    const { eventId } = await calendar.createEvent(event, KEY);
    calendars.change(eventId, { starts: new Date('2027-03-18T06:00:00Z'), ends: new Date('2027-03-18T06:45:00Z'), answer: { address: 'yousef@sarab.example', answer: 'accepted' } });
    expect(await calendar.readEvent(eventId)).toMatchObject({ starts: new Date('2027-03-18T06:00:00Z'), answers: [{ answer: 'accepted' }, { answer: 'none' }] });
    const restarted = stands();
    expect(await (await restarted.of(LAYLA)).readEvent(eventId)).toMatchObject({ eventId, starts: event.starts, cancelled: false });
    calendars.change(eventId, { gone: true });
    await expect(calendar.readEvent(eventId)).rejects.toMatchObject({ code: 'not_found' });
    await expect(calendar.readEvent('another')).rejects.toMatchObject({ code: 'not_found' });
  });

  it('reads the transcript and the recording written for the meeting', async () => {
    const calendar = await stands().of(LAYLA, 'recordings');
    const { joinUrl } = await calendar.createEvent(event, KEY);
    const { meetingId } = await calendar.findOnlineMeeting(joinUrl!);
    const [transcript] = await calendar.listTranscripts(meetingId);
    expect((await calendar.readTranscript(meetingId, transcript!.transcriptId)).lines).toHaveLength(1);
    const [recording] = await calendar.listRecordings(meetingId);
    const { type, size, bytes } = await calendar.readRecording(meetingId, recording!.recordingId);
    expect([type, size, new Uint8Array(await new Response(bytes).arrayBuffer())]).toEqual(['video/mp4', 3, new Uint8Array([1, 2, 3])]);
    await expect(calendar.readTranscript(meetingId, 'another')).rejects.toMatchObject({ code: 'not_found' });
  });

  it('belongs to whoever connected it, for what they agreed to', async () => {
    const calendars = stands();
    await expect(calendars.of({ ...LAYLA, userId: 'yousef' })).rejects.toMatchObject({ code: 'not_connected' });
    calendars.connect('yousef', 'yousef@sarab.example', 'meetings');
    await expect(calendars.of({ ...LAYLA, userId: 'yousef' }, 'transcripts')).rejects.toMatchObject({ code: 'consent_needed' });
    calendars.disconnect('layla');
    await expect(calendars.of(LAYLA)).rejects.toMatchObject({ code: 'not_connected' });
  });

  it('fails as it is told to, once, with a code and no words of a provider', async () => {
    const calendars = stands();
    calendars.failures.push({ call: 'createEvent', error: 'throttled', retryAfterSeconds: 30 });
    const calendar = await calendars.of(LAYLA);
    await expect(calendar.createEvent(event, KEY)).rejects.toMatchObject({ name: 'CalendarError', code: 'throttled', message: 'throttled', retryAfterSeconds: 30 });
    expect((await calendar.createEvent(event, KEY)).cancelled).toBe(false);
  });
});

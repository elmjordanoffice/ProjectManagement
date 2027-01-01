/**
 * Benefits after go-live on Qamar lab results app (docs/closure-and-portfolio.md sections 12.1 and 12.2):
 * demo data, fictional and written by us, played through the server's own routes after QLR's own fixture
 * and its knowledge, with the project's day pinned to each day it plays.
 *
 * - 1 March 2026: Hana Aziz adds three benefits of the lab results app of clause 3.1: B1 "Fewer calls to
 *   clinics asking for results." and B2 "Patients see their results sooner.", owned by Omar Saleh, the
 *   sponsor; B3 "Clinic staff print fewer results.", owned by Hana. QLR's reading holds the app as its
 *   scope, not as a deliverable, so no deliverable link is made.
 * - 20 October 2026: Hana sets how B1 and B2 are measured, from when Go-live is done, each month. The day
 *   after, Omar records their starting values for September 2026 (a value needs how often it is measured).
 * - Go-live is marked done on 3 November 2026 (QLR's own fixture), the day its benefits are measured from, so
 *   the first values are November's: Omar records B1's and B2's on 3 December 2026, 5 January 2027 and 4
 *   February 2027.
 * - 1 February 2027: Hana sets how B3 is measured, from that day; on 3 February she records its starting
 *   value for January. On 8 February she marks B2 realised.
 * - 4 March 2027: Hana imports `qlr-benefit-values.xlsx`: B1's and B3's February values are kept; B4 is no
 *   benefit of QLR and April 2027 has not ended.
 */
import { DEMO } from '@almodeer/db';
import { ORG_HEADER, type createApp } from '../src/app';
import { sampleFile } from './sample-files';
import { clientOf, signInDev } from './wadi-ghaim';

type App = ReturnType<typeof createApp>['app'];

/** The values file the fixture imports, in apps/e2e/fixtures. */
export const QLR_BENEFIT_VALUES = 'qlr-benefit-values.xlsx';

/** QLR's benefits as Hana adds them, with how each is measured and its values (section 12.2). */
export const QLR_BENEFITS = [
  {
    key: 'B1',
    title: 'Fewer calls to clinics asking for results.',
    measureWords: 'Calls to Qamar’s clinics asking for lab results, a month.',
    target: '1,500 calls a month by the end of April 2027',
    targetDate: '2027-04-30',
    owner: 'Omar Saleh',
    sharing: 'internal',
    measureOn: '2026-10-20',
    measure: { unit: 'calls a month', better: 'down', decimals: 0, targetValue: 1500, from: 'goLive', every: 'month', valuesFrom: 'Qamar’s monthly call centre report' },
    starting: { for: '2026-09-30', value: '4200', on: '2026-10-21', by: 'omar' },
    values: [
      { for: '2026-11-30', value: '3900', on: '2026-12-03' },
      { for: '2026-12-31', value: '3100', on: '2027-01-05' },
      { for: '2027-01-31', value: '2600', on: '2027-02-04' },
    ],
  },
  {
    key: 'B2',
    title: 'Patients see their results sooner.',
    measureWords: 'Median days from the test to the patient seeing the result.',
    target: '2 days by the end of January 2027',
    targetDate: '2027-01-31',
    owner: 'Omar Saleh',
    sharing: 'external_safe',
    measureOn: '2026-10-20',
    measure: { unit: 'days', better: 'down', decimals: 1, targetValue: 2, from: 'goLive', every: 'month', valuesFrom: 'the lab system’s monthly report' },
    starting: { for: '2026-09-30', value: '4.0', on: '2026-10-21', by: 'omar' },
    values: [
      { for: '2026-11-30', value: '2.5', on: '2026-12-03' },
      { for: '2026-12-31', value: '2.0', on: '2027-01-05' },
      { for: '2027-01-31', value: '1.8', on: '2027-02-04' },
    ],
  },
  {
    key: 'B3',
    title: 'Clinic staff print fewer results.',
    measureWords: 'Results printed at the clinics, a month.',
    target: '2,000 results printed a month by the end of June 2027',
    targetDate: '2027-06-30',
    owner: 'Hana Aziz',
    sharing: 'internal',
    measureOn: '2027-02-01',
    measure: { unit: 'results printed a month', better: 'down', decimals: 0, targetValue: 2000, from: '2027-02-01', every: 'month', valuesFrom: 'the clinics’ print counts' },
    starting: { for: '2027-01-31', value: '9000', on: '2027-02-03', by: 'hana' },
    values: [],
  },
] as const;

/** B2's verdict, recorded by Hana. */
export const QLR_B2_VERDICT = { on: '2027-02-08', reason: 'Met its target in December and held in January.' } as const;
/** The day Hana imports the values file. */
export const QLR_IMPORT_ON = '2027-03-04';

export interface BenefitsOptions {
  app: App;
  /** The server's settings, whose pinned day the play moves. */
  env: { ALMODEER_TODAY?: string; APP_ORIGIN: string };
}

export interface BenefitIds {
  project: string;
  benefits: Record<(typeof QLR_BENEFITS)[number]['key'], string>;
  import: string;
}

/** Plays QLR's benefits, as Hana Aziz, its project manager, and Omar Saleh, its sponsor. */
export async function playBenefits(o: BenefitsOptions): Promise<BenefitIds> {
  const hanaCookie = await signInDev(o.app, DEMO.users.hana.email, o.env.APP_ORIGIN);
  const hana = clientOf(o.app, hanaCookie);
  const omar = clientOf(o.app, await signInDev(o.app, DEMO.users.omar.email, o.env.APP_ORIGIN));
  const by = { hana, omar };
  const on = (day: string) => {
    o.env.ALMODEER_TODAY = day;
  };
  const project = (await hana.projects.list.query()).find((p) => p.code === 'QLR')!.id;
  const people = Object.fromEntries((await hana.projects.people.query({ projectId: project })).parties.flatMap((pa) => pa.people.map((pe) => [pe.name, pe.id] as const)));
  const goLive = (await hana.plan.get.query({ projectId: project })).tasks.find((t) => t.name === 'Go-live')!.id;

  // 1 March 2026: the three benefits, confirmed as Hana adds them.
  on('2026-03-01');
  const ids = {} as BenefitIds['benefits'];
  for (const b of QLR_BENEFITS) {
    const made = await hana.registers.create.mutate({
      projectId: project,
      kind: 'benefit',
      entry: { title: b.title, description: null, ownerPersonId: people[b.owner]!, namedPersonIds: [], reviewOn: null, sharing: b.sharing },
      fields: { measure: b.measureWords, startingValue: null, target: b.target, targetDate: b.targetDate },
    });
    ids[b.key] = made.id;
  }

  const measure = async (b: (typeof QLR_BENEFITS)[number]) => {
    on(b.measureOn);
    const m = b.measure;
    const entry = (await hana.registers.entry.query({ entryId: ids[b.key] })).entry;
    await hana.benefits.setMeasure.mutate({
      id: ids[b.key],
      version: entry.version,
      change: {
        unit: m.unit,
        better: m.better,
        decimals: m.decimals,
        targetValue: m.targetValue,
        measureFrom: m.from === 'goLive' ? { milestone: goLive } : { date: m.from },
        every: m.every,
        valuesFrom: m.valuesFrom,
      },
    });
  };
  const record = async (who: 'hana' | 'omar', key: (typeof QLR_BENEFITS)[number]['key'], kind: 'starting' | 'value', v: { for: string; value: string; on: string }) => {
    on(v.on);
    await by[who].benefits.recordValue.mutate({ id: ids[key], kind, for: v.for, value: v.value, fromWords: null, note: null });
  };

  // How B1 and B2 are measured, and their starting values the day after.
  await measure(QLR_BENEFITS[0]);
  await measure(QLR_BENEFITS[1]);
  for (const b of QLR_BENEFITS.slice(0, 2)) await record(b.starting.by, b.key, 'starting', b.starting);
  // Their values each month since go-live, as Omar records them from Qamar's reports.
  for (const i of [0, 1, 2]) {
    for (const b of QLR_BENEFITS.slice(0, 2)) await record('omar', b.key, 'value', b.values[i]!);
    if (i === 1) {
      // 1 February 2027, between January's and February's values: how B3 is measured, and its starting value on 3 February.
      await measure(QLR_BENEFITS[2]);
      await record('hana', 'B3', 'starting', QLR_BENEFITS[2].starting);
    }
  }

  // 8 February 2027: B2 met its target in December and held in January; Hana marks it realised.
  on(QLR_B2_VERDICT.on);
  await hana.benefits.verdict.mutate({ id: ids.B2, verdict: 'realised', reason: QLR_B2_VERDICT.reason });

  // 4 March 2027: February's values of B1 and B3, imported from the spreadsheet Qamar sends.
  on(QLR_IMPORT_ON);
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(sampleFile(QLR_BENEFIT_VALUES))]), QLR_BENEFIT_VALUES);
  const res = await o.app.fetch(new Request(`http://localhost/api/projects/${project}/benefits/import`, { method: 'POST', headers: { cookie: hanaCookie, [ORG_HEADER]: DEMO.org, origin: o.env.APP_ORIGIN }, body: form }));
  if (res.status !== 200) throw new Error(`Reading the values file failed: ${res.status}`);
  const { file } = (await res.json()) as { file: { key: string; sha256: string; name: string } };
  const preview = await hana.benefits.importPreview.query({ projectId: project, file });
  if (preview.keep !== 2) throw new Error(`The values file should keep 2 rows, not ${preview.keep}.`);
  const applied = await hana.benefits.importApply.mutate({ projectId: project, file, correct: false, reason: null });
  return { project, benefits: ids, import: applied.id };
}

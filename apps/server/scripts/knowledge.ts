/**
 * Knowledge on Qamar lab results app (docs/knowledge-and-archive.md sections 13 to 15 and 21.2): demo
 * data, fictional and written by us, played through the server's own routes after QLR's own fixture
 * (qamar-lab.ts), with the project's day pinned to each day it plays.
 *
 * - 30 November 2026: Hana Aziz opens QLR. The moments of section 13.3 have drafted four lessons from
 *   its history: the go-live date missed, the slip decided, and CR-1 and CR-2 signed. L1 already says
 *   what the missed date and the slip taught, so Hana sets those two aside as "Covered by L1.", and the
 *   two change requests as "Nothing new to learn.", so QLR holds no draft lesson.
 * - L1 to L4 gain their cost or saving and tags, and L1 to L3 are shared with the organisation; L4,
 *   about margin, stays in the project.
 * - 1 March 2026: Hana adds the Library's guide (review on 1 March 2027), two terms, a contact, a client
 *   question and a template file. On 1 December 2026 she marks the contact and the client question still
 *   right, so of the reviewed kinds only the guide is due for a check on 10 March 2027.
 */
import { DEMO } from '@almodeer/db';
import { ORG_HEADER, type createApp } from '../src/app';
import { QLR_LESSONS } from './qamar-lab';
import { sampleFile } from './sample-files';
import { clientOf, signInDev } from './wadi-ghaim';

type App = ReturnType<typeof createApp>['app'];

/** Each QLR lesson's cost or saving, tags and who may learn from it (section 21.2). Amounts in halalas. */
export const QLR_LESSON_KNOWLEDGE = {
  L1: { cost: { kind: 'cost', amountMinor: 6_400_000, currency: 'SAR', how: 'four weeks of the test environment and the team on standby' }, tags: ['hosting', 'approvals'], scope: 'organisation' },
  L2: { cost: null, tags: ['testing', 'arabic'], scope: 'organisation' },
  L3: { cost: { kind: 'saving', amountMinor: 1_800_000, currency: 'SAR', how: 'six trainer days not needed' }, tags: ['training'], scope: 'organisation' },
  L4: { cost: { kind: 'cost', amountMinor: 12_000_000, currency: 'SAR', how: null }, tags: ['pricing'], scope: 'project' },
} as const;

/** The Library's items as the fixture adds them. */
export const QLR_LIBRARY = {
  guide: {
    title: 'Getting a hosting environment approved at Qamar Health Cluster',
    body: [
      "Send the hosting form to Qamar's IT security office in the first week of the project, not to the project sponsor.",
      '',
      '# What the office needs',
      '- The hosting form, signed by our project manager',
      '- The network diagram of the environment',
      '- The name of the person who will hold the administrator account',
      '',
      '# After sending',
      '- Log the approval as a dependency with the date clause 4.1 gives',
      '- Ask the IT lead for the review date in writing',
    ].join('\n'),
  },
  terms: [
    { title: 'Go-live', english: 'Go-live', arabic: 'التشغيل', meaning: 'The day the app is delivered and patients start to use it. The client accepts the delivery after that.' },
    { title: 'Acceptance certificate', english: 'Acceptance certificate', arabic: 'شهادة القبول', meaning: 'The form the client signs to accept a delivery, which starts the final payment.' },
  ],
  contact: { name: 'Khalid Mansour', organisation: 'Qamar Health Cluster', roleTitle: 'IT lead', email: 'khalid@qamar-health.example', askAbout: 'Hosting and network access requests.' },
  question: { title: 'Can patients see results before the doctor reviews them?', client: 'Qamar Health Cluster', answer: 'No. Results are released after the doctor reviews them.' },
  template: { title: 'Handover certificate', description: 'The handover certificate form, filled by hand and signed by both sides at go-live.', file: 'archive/handover-certificate.docx' },
} as const;

export interface KnowledgeOptions {
  app: App;
  /** The server's settings, whose pinned day the play moves. */
  env: { ALMODEER_TODAY?: string; APP_ORIGIN: string };
}

export interface KnowledgeIds {
  project: string;
  lessons: Record<keyof typeof QLR_LESSON_KNOWLEDGE, string>;
  library: { guide: string; terms: string[]; contact: string; question: string; template: string };
}

/** Plays Knowledge onto QLR as its project manager, Hana Aziz. */
export async function playKnowledge(o: KnowledgeOptions): Promise<KnowledgeIds> {
  const cookie = await signInDev(o.app, DEMO.users.hana.email, o.env.APP_ORIGIN);
  const hana = clientOf(o.app, cookie);
  const on = (day: string) => {
    o.env.ALMODEER_TODAY = day;
  };
  const project = (await hana.projects.list.query()).find((p) => p.code === 'QLR')!.id;

  // 30 November 2026: opening the project drafts the missed contract date; the slip and the two change
  // requests drafted theirs when they happened. Each is set aside with its reason.
  on('2026-11-30');
  await hana.drafting.prepare.mutate({ projectId: project, language: 'en' });
  const drafts = (await hana.registers.entries.query({ projectId: project, view: 'lessons' })).drafts;
  for (const d of drafts) {
    const reason = d.origin === 'change_request' ? 'Nothing new to learn.' : 'Covered by L1.';
    await hana.registers.setAside.mutate({ table: 'register_entry', id: d.id, version: d.version, reason });
  }

  // L1 to L4: their cost or saving and tags, and who may learn from them.
  const confirmed = (await hana.registers.entries.query({ projectId: project, view: 'lessons' })).entries;
  const lessons = {} as KnowledgeIds['lessons'];
  for (const l of QLR_LESSONS) {
    const entry = confirmed.find((e) => e.title === l.title)!;
    const k = QLR_LESSON_KNOWLEDGE[l.key];
    const fields = { ...(entry.fields as Record<string, unknown>), costOrSaving: k.cost };
    const corrected = await hana.registers.correct.mutate({
      entryId: entry.id,
      version: entry.version,
      entry: {
        title: entry.title,
        description: entry.description,
        ownerPersonId: entry.owner?.id ?? null,
        namedPersonIds: entry.named.map((p) => p.id),
        reviewOn: entry.reviewOn,
        sharing: entry.sharing,
      },
      fields,
      status: entry.status,
      closedOn: entry.closedOn,
      tags: [...k.tags],
    });
    await hana.lessons.setScope.mutate({ entryId: entry.id, version: corrected.version, scope: k.scope });
    lessons[l.key] = entry.id;
  }

  // 1 March 2026: the Library.
  on('2026-03-01');
  const passages = (await hana.search.find.query({ projectId: project, query: 'hosting environment' })).hits.filter((h) => h.kind === 'passage');
  const hostingClause = passages.find((p) => p.kind === 'passage' && p.text.includes('approve the hosting environment'));
  const files = (await hana.knowledge.linkable.query()).files.filter((f) => f.project === 'Qamar lab results app');
  const letter = files.find((f) => /hosting approval/i.test(f.title));
  const guide = await hana.knowledge.save.mutate({
    id: null,
    version: null,
    item: {
      kind: 'guide',
      title: QLR_LIBRARY.guide.title,
      body: QLR_LIBRARY.guide.body,
      fields: {},
      tags: ['hosting', 'approvals'],
      reviewOn: '2027-03-01',
      links: [...(letter ? [{ type: 'source_document' as const, id: letter.id }] : []), ...(hostingClause ? [{ type: 'passage' as const, id: hostingClause.id }] : [])],
    },
  });
  const terms: string[] = [];
  for (const t of QLR_LIBRARY.terms) {
    terms.push(
      (await hana.knowledge.save.mutate({ id: null, version: null, item: { kind: 'term', title: t.title, body: t.meaning, fields: { english: t.english, arabic: t.arabic }, tags: [], reviewOn: null, links: [] } }))
        .id,
    );
  }
  const c = QLR_LIBRARY.contact;
  const contact = await hana.knowledge.save.mutate({
    id: null,
    version: null,
    item: { kind: 'contact', title: c.name, body: '', fields: { organisation: c.organisation, roleTitle: c.roleTitle, email: c.email, phone: null, askAbout: c.askAbout }, tags: ['hosting'], reviewOn: null, links: [] },
  });
  const guidePassages = (await hana.search.find.query({ projectId: project, query: 'released after the doctor' })).hits.filter((h) => h.kind === 'passage');
  const q = QLR_LIBRARY.question;
  const question = await hana.knowledge.save.mutate({
    id: null,
    version: null,
    item: { kind: 'client_question', title: q.title, body: q.answer, fields: { client: q.client }, tags: ['results'], reviewOn: null, links: guidePassages.slice(0, 1).map((p) => ({ type: 'passage' as const, id: p.id })) },
  });
  const form = new FormData();
  form.set('file', new Blob([new Uint8Array(sampleFile(QLR_LIBRARY.template.file))]), 'Handover certificate.docx');
  const res = await o.app.fetch(new Request('http://localhost/api/knowledge/files', { method: 'POST', headers: { cookie, [ORG_HEADER]: DEMO.org, origin: o.env.APP_ORIGIN }, body: form }));
  if (res.status !== 201) throw new Error(`Adding the template file failed: ${res.status}`);
  const stored = (await res.json()) as { fileKey: string; sha256: string; fileName: string; contentType: string; sizeBytes: number };
  const template = await hana.knowledge.save.mutate({
    id: null,
    version: null,
    item: { kind: 'template_file', title: QLR_LIBRARY.template.title, body: QLR_LIBRARY.template.description, fields: stored, tags: ['handover'], reviewOn: null, links: [] },
  });

  // 1 December 2026: the contact and the client question checked and still right.
  on('2026-12-01');
  await hana.knowledge.stillRight.mutate({ id: contact.id, version: contact.version });
  await hana.knowledge.stillRight.mutate({ id: question.id, version: question.version });

  return { project, lessons, library: { guide: guide.id, terms, contact: contact.id, question: question.id, template: template.id } };
}

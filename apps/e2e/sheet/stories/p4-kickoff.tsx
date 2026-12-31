import type { AppRouterInputs } from '@almodeer/server/router';
import type { ClientEmail, KickoffOutline } from '@almodeer/domain';
import { KickoffPage } from '@/plans/KickoffPage';
import { around, kickoff, lists, type Kickoff } from '../answers/plans';
import sources from '../answers/planSources.json';
import { portal } from '../answers/documents';
import { said } from '../answers/contract';
import { onceAsked, Refused, served, type Answers } from '../served';

type One = Kickoff['drafts'][number];
type Kind = One['kind'];
const read: Answers = { ...around, 'reading.items': sources.items, 'reading.findings': sources.findings, 'projects.document': said['projects.document'], 'plans.list': lists['7'] };
const page = (answers: Answers, email = false) => served({ at: '/plan/plans/kickoff', params: email ? { draft: 'email' } : {}, answers: { ...read, ...answers } }, () => <KickoffPage email={email} />);
const as = (over: Partial<(typeof portal)['projects.list'][number]>) => ({ 'projects.list': portal['projects.list'].map((p) => ({ ...p, ...over })) });

/** The demo's answers were given after its kick-off. These are the same before it. */
const ahead = (of: Kickoff): Kickoff => ({ ...of, started: null });
const after = (of: Kickoff, on: string | null = '2027-01-21'): Kickoff => ({ ...of, started: { on } });
const both = ahead(kickoff['7']);
const draftOf = (of: Kickoff, kind: Kind) => of.drafts.find((d) => d.kind === kind)!.draft!;
const outline = draftOf(both, 'kickoff_outline').outline!;
const email = draftOf(both, 'client_email').email!;
const put = (of: Kickoff, kind: Kind, next: (one: One) => One): Kickoff => ({ ...of, drafts: of.drafts.map((d) => (d.kind === kind ? next(d) : d)) });
const inDraft = (of: Kickoff, kind: Kind, over: Partial<NonNullable<One['draft']>>): Kickoff => put(of, kind, (d) => ({ ...d, draft: { ...d.draft!, handWritten: false, ...over } }));
const worded = (of: Kickoff, next: { outline?: Partial<KickoffOutline>; email?: Partial<ClientEmail> }) =>
  inDraft(inDraft(of, 'kickoff_outline', { outline: { ...outline, ...next.outline } }), 'client_email', { email: { ...email, ...next.email } });
const got = (of: Kickoff): Answers => ({ 'kickoff.state': of });

/** The server's part of writing: what is typed and pressed is kept, as it would keep it. */
const kept = (from: Kickoff): Answers => {
  let at = from;
  return {
    'kickoff.state': () => at,
    'kickoff.edit': ({ kind, content }: AppRouterInputs['kickoff']['edit']) => {
      const { rowVersion } = draftOf(at, kind);
      at = put(at, kind, (d) => ({ ...d, draft: { ...d.draft!, rowVersion: rowVersion + 1, ...(kind === 'client_email' ? { email: content as ClientEmail } : { outline: content as KickoffOutline }) } }));
      return { rowVersion: rowVersion + 1 };
    },
    'kickoff.draft': ({ kind, language }: AppRouterInputs['kickoff']['draft']) => {
      const run = (status: 'running' | 'succeeded') => put(at, kind, (d) => ({ ...d, run: { status, errorCode: null } }));
      at = run('running');
      setTimeout(() => (at = put(run('succeeded'), kind, () => (language === 'ar' ? arabic : both).drafts.find((d) => d.kind === kind)!)), 2500);
      return { runId: 'x' };
    },
    'kickoff.markSent': () => {
      at = inDraft(at, 'client_email', { sentOn: '2027-03-10', sentBy: 'Layla Haddad' });
      return { ok: true };
    },
  };
};

/** Each answer to marking it waits to be let through: it is refused once, and then taken. */
const refusedOnce = () => {
  let asked = 0;
  return onceAsked(() => ((asked += 1) === 1 ? new Refused('INTERNAL_SERVER_ERROR') : { ok: true }));
};

const sent = inDraft(both, 'client_email', { sentOn: '2027-01-18', sentBy: 'Layla Haddad' });
const failed = (of: Kickoff, kind: Kind) => put(of, kind, (d) => ({ ...d, run: { status: 'failed', errorCode: 'unavailable' } }));
const running = (of: Kickoff) => ({ ...of, drafts: of.drafts.map((d) => ({ ...d, run: { status: 'running' as const, errorCode: null } })) });
const without = (of: Kickoff, kind: Kind) => put(of, kind, (d) => ({ ...d, run: null, draft: null }));
/** Values that none of the sources gives. */
const open = worded(both, {
  outline: { slides: outline.slides.map((s, i) => (i === 2 ? { ...s, points: [...s.points, 'Go-live within 23 weeks'] } : s)), unverified: ['23'] },
  email: { body: email.body.replace('two or three times', 'two times before 18 April'), unverified: ['18 April'] },
});
const long = worded(both, {
  outline: { slides: Array.from({ length: 16 }, (_x, i) => ({ ...outline.slides[i % outline.slides.length]!, id: `s${i}`, points: i === 1 ? Array.from({ length: 8 }, () => 'The portal exchanges appointments, test results, prescriptions and messages with the hospital information system of every site of the cluster') : outline.slides[i % outline.slides.length]!.points })) },
  email: { subject: 'Qamar patient portal: who we are, when we could meet for the first time, and the four points of the agreement that only your side can settle', body: `${email.body}\n\n${email.body}\n\n${email.body}` },
});
const arabic = worded(both, {
  outline: {
    language: 'ar',
    slides: outline.slides.slice(0, 4).map((s, i) => ({
      ...s,
      ...[
        { title: 'الترحيب والتعارف', points: ['الحاضرون من كل طرف وأدوارهم', 'المطلوب من اجتماع اليوم'] },
        { title: 'ما تقدمه البوابة', points: ['المواعيد ونتائج الفحوص وتجديد الوصفات والرسائل الآمنة', 'الربط بنظام معلومات المستشفى'] },
        { title: 'المواعيد الرئيسية', points: ['تصميم الحل، والتكامل، والإصدار التجريبي، والتشغيل', 'تأكيد موعد الإصدار التجريبي اليوم'] },
        { title: 'القبول والدفعات', points: ['يُراجَع كل مُخرَج خلال مدة مراجعته', 'تُستحق الدفعات بعد القبول'] },
      ][i]!,
    })),
  },
  email: {
    language: 'ar',
    subject: 'بوابة مرضى قمر: التعارف واجتماع الانطلاق',
    body: 'الأستاذة سلمى، تحية طيبة\n\nأنا ليلى حداد، وأتولى إدارة مشروع بوابة المرضى من سراب للأنظمة. يقود يوسف كريم العمل التقني، وتصلك تقارير التقدم من هناء عزيز.\n\nنودّ عقد اجتماع الانطلاق قريبًا، ونرجو اقتراح موعدين أو ثلاثة تناسب فريقكم.\n\nوقبل الاجتماع أمور لا يحسمها إلا جانبكم:\n1. يذكر البند 4.3 والملحق «ب» تاريخين مختلفين للإصدار التجريبي، فأيهما المعتمد لديكم؟\n2. يشير العقد إلى الملحق «أ»، ولم يصلنا بعد.\n\nمع التقدير،\nليلى حداد',
  },
});

export default {
  /** Both are drafted. Everything typed and pressed is kept. */
  slides: page(kept(both)),
  email: page(kept(both), true),
  sent: page(got(sent), true),
  sentLate: page({ ...kept(both), 'kickoff.markSent': refusedOnce() }, true),
  arabic: page(kept(arabic)),
  arabicEmail: page(kept(arabic), true),
  /** Deputy wrote a value that no source gives. */
  checkSlides: page(kept(open)),
  checkEmail: page(kept(open), true),
  long: page(kept(long)),
  longEmail: page(kept(long), true),
  /** The charter is approved and neither is written. */
  none: page(kept(ahead(kickoff['5']))),
  /** Neither can be asked for. */
  lost: page({ ...got(ahead(kickoff['5'])), 'kickoff.draft': new Refused('INTERNAL_SERVER_ERROR') }),
  onlySlides: page(kept(without(both, 'client_email')), true),
  drafting: page(got(running(ahead(kickoff['5'])))),
  again: page(got(running(both)), true),
  draftFailed: page(kept(failed(ahead(kickoff['5']), 'kickoff_outline'))),
  againFailed: page(kept(failed(both, 'client_email')), true),
  alone: page(got({ ...ahead(kickoff['5']), ai: { available: false } })),
  charter: page(got(ahead(kickoff['1']))),
  /** It was held on 21 January, and both papers are a record of it. */
  held: page(kept(after(both))),
  heldEmail: page(kept(after(both)), true),
  heldSent: page(kept(after(sent)), true),
  heldOneMissing: page(kept(after(without(both, 'client_email'))), true),
  heldNone: page(kept(after(kickoff['5']))),
  heldBeforeCharter: page(got(after(kickoff['1']))),
  noDeputy: page(got({ ...ahead(kickoff['1']), ai: { available: false } })),
  heldFailed: page(kept(after(failed(kickoff['5'], 'kickoff_outline')))),
  heldArabic: page(kept(after(arabic))),
  heldFinished: page({ ...got(after(both)), ...as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }) }, true),
  /** Tasks have started, and the Schedule has no kick-off. */
  started: page(kept(after(both, null))),
  coManager: page({ ...kept(ahead(kickoff.hana)), ...as({ myRole: 'co_manager' }) }, true),
  notSaved: page({ ...got(both), 'kickoff.edit': new Refused('INTERNAL_SERVER_ERROR', 500) }, true),
  meanwhile: page(
    (() => {
      let turn = 0;
      return { 'kickoff.state': () => (turn++ ? inDraft(both, 'client_email', { rowVersion: 9, email: { ...email, subject: 'Qamar patient portal: our first meeting' } }) : both), 'kickoff.edit': new Refused('changedElsewhere', 409) };
    })(),
    true,
  ),
  finished: page({ ...got(both), ...as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }) }, true),
  sponsor: page({ 'kickoff.state': { visible: false }, ...as({ myRole: 'sponsor' }) }),
  loading: page({ 'kickoff.state': undefined }),
  broken: page({ 'kickoff.state': new Refused('INTERNAL_SERVER_ERROR', 500) }),
};

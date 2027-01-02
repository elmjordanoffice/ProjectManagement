import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { ar, en, releaseLeftText, releaseMethod, releaseSoFar, releaseUnderLine, sprintPageWords, workPhrase } from './index';
import { backlogPageAr } from './messages/backlogPageAr';
import { healthPageAr } from './messages/healthPageAr';
import { allFiles, ARABIC, strings } from './test/allStrings';

/**
 * One Arabic word for each idea, on every page (UX-28). The glossary itself is in docs/prd.md
 * ("Vocabulary"); this check flags a word the glossary turned down, so a new string cannot bring
 * back a second name for the same thing.
 */
function leaves(obj: unknown, prefix = ''): [string, string][] {
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? [[key, v] as [string, string]] : leaves(v, key);
  });
}

/** Estimate strings of work in sprints: the counted points, the estimates setting, the forecast's method in points, and the points done a custom report counts. */
const isEstimate = (key: string) => (key.startsWith('agile.') && /points/i.test(key)) || /\.points_done(\.|$)/.test(key);

/** The project conversation's strings, and the words for what a message becomes. */
const isConversation = (key: string) => /^conversation(Records)?\./.test(key);

/** The name that a string stands under among the words, "expected" of `expected: 'المتوقع {date}'`. */
const propertyOf = ({ parent }: ts.Node): string | null => (ts.isPropertyAssignment(parent) ? parent.name.getText() : null);

interface Rule {
  /** The idea, in English, and the Arabic word kept for it. */
  idea: string;
  use: string;
  /** The words turned down for it. */
  rejects: RegExp;
  /** Where the turned-down word is right after all: another idea that shares it. */
  allowed?: (key: string, value: string) => boolean;
}

const RULES: Rule[] = [
  // The forecast's chances are counted from the project's own stretches; «احتمالية» reads as a stated probability (docs/foresight.md section 16.2).
  { idea: 'chances', use: 'الفرص', rejects: /احتمالي/ },
  { idea: 'fact', use: 'معلومة', rejects: /حقيقة|حقائق|حقيقت/ },
  // "ملخص" is a summary written after a meeting; a plan's own Summary section is one.
  { idea: 'meeting brief', use: 'إحاطة', rejects: /ملخص/, allowed: (key) => key.startsWith('planSections.') },
  // Deputy's drafts are progress updates; an owner's own answer is a check-in.
  { idea: 'check-in', use: 'تقدير', rejects: /تحديث/, allowed: (_, value) => !/تحديث/.test(value.replace(/تحديث(?:ات|ًا)? (?:ال|لل)تقدم/g, '')) },
  // The kickoff deck has talking points of its own, and estimates are the one other place the word is used (step 3f).
  {
    idea: 'second-opinion point',
    use: 'ملاحظة',
    rejects: /(?<![\u0621-\u064A])(?:ال|لل|و|ب)?(?:نقطة|نقطت|نقاط)/,
    allowed: (key) => key === 'kickoff.points' || key === 'kickoff.pointsHelp' || isEstimate(key),
  },
  // A sprint is plain Arabic, «دورة», never the transliteration (docs/delivery-and-agile.md section 5.1).
  { idea: 'sprint', use: 'دورة، دورات', rejects: /سبرنت/ },
  // An epic is a piece of work, «محور»: «ملحمة» names a story told in verse.
  { idea: 'epic', use: 'محور، محاور', rejects: /ملحم/ },
  { idea: 'milestone', use: 'مَعلَم، معالم', rejects: /معلَ?م|مرحلة رئيسية|مراحل رئيسية/ },
  { idea: 'draft', use: 'مسودة، مسودات', rejects: /مسوّد/ },
  { idea: 'slack', use: 'الفائض الزمني', rejects: /فسحة/ },
  { idea: 'slack, never the buffer’s word', use: 'الفائض الزمني', rejects: /هامش/, allowed: (key) => !/^(plan\.slack|plan\.noSlack|task\.slackLine)/.test(key) },
  // «موعد التسليم» reads as the Delivering stage's date since that stage is «التسليم» (E23).
  { idea: 'due date, one form', use: 'الاستحقاق {date}', rejects: /مستحق[ةا]? في \{|موعد التسليم \{/ },
  // «التنفيذ» is the Run space (E11); the Delivering stage and the band that runs beside it say «التسليم» (E23).
  { idea: 'the Delivering stage', use: 'التسليم', rejects: /التنفيذ/, allowed: (key) => !/^(stages|stageSummaries|stagesPage)\./.test(key) },
  // A label under a person's avatar cannot know their gender: "ينتظرك" and "تنتظرك" each guess one.
  { idea: 'someone waiting on you', use: 'بانتظارك', rejects: /^[يت]نتظرك$/ },
  // "Past its date" is one short phrase; "تجاوز موعد استحقاقه" read as a word-for-word translation (UX-69).
  // "لا يتجاوز" in the scheduling constraints is a different idea ("no later than") and is not matched.
  { idea: 'past its date', use: 'فات موعده', rejects: /(?:^|\s)تجاوز[تا]?\s[^.،:]*موعد/ },
  // The review card names who owes an obligation "الملتزم به"; a bare "على:" said the same thing another way.
  { idea: 'owed by', use: 'الملتزم به', rejects: /^على: / },
  { idea: 'our side of the contract', use: 'مزوّد الخدمة', rejects: /المورّد|المورد/, allowed: (key) => !key.startsWith('itemValues.owedBy.') },
  { idea: 'a plan, beside the Documents page', use: 'خطة، المستندات', rejects: /وثائق|وثيقة/ },
  // The portfolio counts and never rates: «تقييم» reads as a rating (docs/closure-and-portfolio.md section 14.2).
  { idea: 'the portfolio’s counts, never a rating', use: 'أعداد', rejects: /تقييم/, allowed: (key) => !key.startsWith('portfolio.') },
  // A benefit realised «تحققت»: «إنجاز» is the word for done and for percent complete (docs/closure-and-portfolio.md section 14.2).
  { idea: 'a benefit realised', use: 'تحققت', rejects: /إنجاز|أُنجز|منجز/, allowed: (key) => !key.startsWith('benefits.') },
  // A closure pack is «حزمة الإغلاق», or «الحزمة»; a file is «ملف», so the pack is never «ملف» (decision of 20 December 2026).
  { idea: 'closure pack', use: 'حزمة الإغلاق', rejects: /ملفا? (?:ال)?إغلاق|ملفات (?:ال)?إغلاق|لملف الإغلاق/ },
  // Within the pack's own words «الملف» alone would mean the pack; a file is named for what it is. `document.numbered` is
  // line H1 as Deputy's recorded evaluation reads it, kept until a live run records again; the page shows `packNumbered`.
  {
    idea: 'the pack, within its own words',
    use: 'الحزمة',
    rejects: /(?<![\u0621-\u064A])(?:ال|لل|بال|وال|فال)ملف(?![\u0621-\u064A])(?! (?:المضغوط|المهمة))/,
    allowed: (key) => !key.startsWith('closure.') || key === 'closure.document.numbered',
  },
  // The ZIP of a pack and its files is «الملف المضغوط», a file: «حقيبة» reads as a bag, and «حزمة» is the pack itself.
  { idea: 'package', use: 'الملف المضغوط', rejects: /حقيب/ },
  // The conversation's own words (docs/conversation.md section 16.2): «المحادثة» and «إشارة», and what someone owes is a commitment.
  { idea: 'the conversation', use: 'المحادثة', rejects: /دردش|(?<![\u0621-\u064A])(?:ال)?شات(?![\u0621-\u064A])/ },
  { idea: 'mention', use: 'إشارة، إشارات', rejects: /منشن|منشنة/ },
  { idea: 'commitment, in the conversation', use: 'التزام، التزامات', rejects: /(?<![\u0621-\u064A])(?:ال|و|بال)?وع(?:د|ود)(?![\u0621-\u064A])/, allowed: (key) => !isConversation(key) },
  // No string may say who has read, or that anyone has: «يقرؤها» names the channel's readers, never what they read.
  { idea: 'who has read, which nothing says', use: 'nothing', rejects: /شوهد|شاهد[هت]|قُ?رئت?(?![\u0621-\u064A])|تمت القراءة|اطّلع عليها \{/, allowed: (key) => !isConversation(key) },
  // Go-live is «التشغيل» on every page: «الإطلاق» was a second word for it (decision of 20 December 2026).
  { idea: 'go-live', use: 'التشغيل', rejects: /إطلاق/ },
  // All my projects has one name, the one search already uses for the same projects (docs/one-today.md section 13.2).
  { idea: 'All my projects', use: 'كل مشاريعي', rejects: /(?:جميع|كافة) مشاريعي/ },
  // One word for each fact about a date (docs/architecture.md section 3.19). «متأخر» is kept for behind the plan's pace,
  // «متأخرة عن وتيرتها», and for later than the baseline: other ideas.
  {
    idea: 'late',
    use: 'فات موعده',
    rejects: /متأخّ?ر(?!(?:ة|ان|تان)? (?:[^.،؛]* )?عن (?:وتير|خط الأساس))/,
  },
  { idea: 'due date', use: 'موعد الاستحقاق', rejects: /تاريخ (?:ال)?استحقاق/ },
  { idea: 'due line', use: 'الاستحقاق {date}', rejects: /موعد استحقاق «\{name\}» \{/ },
  { idea: 'needed by', use: 'مطلوب بحلول', rejects: /الموعد المطلوب/ },
  // «وفق الخطة» alone is the plan's own date; a forecast from it is said in full, or its reader takes it for the plan's.
  {
    idea: 'a date if the rest goes to plan',
    use: 'إذا سار باقي العمل وفق الخطة',
    rejects: /(?<!باقي العمل )وفق الخطة/,
    allowed: (key) => key.endsWith('.slipDue'),
  },
  // Only what a person said blocks them, from a stand-up; and the question of the rehearsal room, as its own page asks it: how could it fail?
  { idea: 'stuck', use: 'متعثّر', rejects: /تعثّ?ر/, allowed: (key) => /^(?:nav\.known\.rehearsal$|trouble\.stuck|agile\.(?:board|standup|since)\.|rituals\.|sprints\.sprint\.(?:things\.|nothingListed$))/.test(key) },
];

/**
 * Phase 5's words, the link pages and the conversation address their reader without a gender (decision of 20 December 2026): no
 * imperative such as «اطلب», and no «تملك» or «لديك», whose reader is one gender. A passive or a verbal noun
 * says the same: «يمكن طلب رابط جديد من …», «لا صلاحية للوصول إليها».
 */
const GENDERED = /(?:^|[\s«(،])(?:اطلب|اطلبي|تملك|تملكين|لديك|أنت)(?=[\s.،؛:»)]|$)/;
const NEUTRAL = (key: string) => /^(closure|benefits|portfolio)\./.test(key) || key.startsWith('reportDelivery.page.') || isConversation(key);

/** Commands that open a button's label; buttons are verbal nouns ("إضافة مهمة", not "أضف مهمة") (UX-20). */
const COMMANDS = [
  'أضف', 'اقرأ', 'اعرض', 'افتح', 'أرسل', 'احذف', 'أعد', 'اطلب', 'راجع', 'عدّل', 'اختر', 'انسخ', 'أكّد', 'صحّح', 'صحِّح', 'ارفض',
  'اعتمد', 'صدّر', 'حمّل', 'نزّل', 'ابدأ', 'أنشئ', 'ادعُ', 'حدّث', 'أغلق', 'انقل', 'غيّر', 'اكتب', 'احفظ', 'اعرف', 'أجب', 'اجعله',
  'اجعل', 'ضع', 'أزل', 'استخدم', 'اسأل', 'أظهر', 'اذهب', 'تابع', 'جرّب', 'اقبل', 'ارجع', 'اربط', 'ابحث', 'اطبع', 'أوقف', 'شارك',
  'ألصق', 'استورد', 'أدرج', 'أزِح', 'صُغ', 'حرّر', 'عالجه', 'علّم', 'سجّل',
];
const opensWithCommand = new RegExp(`^(${COMMANDS.join('|')})( |$)`);
/** A sentence (help, an error, a coaching line) may tell the reader what to do; a label may not. */
const isSentence = (value: string) => /[.؟:…]$/.test(value.trim()) || /\. /.test(value);
/** Hints inside or beside a field, which are instructions rather than buttons. */
const isHint = (key: string) => /placeholder|Placeholder|tapTo|Hint|hint|Help|help/.test(key);

/**
 * Where "overdue" stays in English, because it is said of something other than work past its due date,
 * which is "late" everywhere (docs/architecture.md section 3.19): money a client owes, news that has not
 * come by the day it was needed, and a risk past its review date.
 */
const STILL_OVERDUE = [
  'visuals.riskMap.overdue',
  'reporting.readerReasons.payment_overdue',
  'reporting.custom.measures.amount_overdue',
  'customReports.values.amount_overdue',
  'reports.lines.overdue',
];

describe('the English glossary', () => {
  it('says "overdue" of nothing that is late', () => {
    expect(leaves(en).filter(([, value]) => /overdue/i.test(value)).map(([key]) => key.replace(/\.(one|other)$/, ''))).toEqual(STILL_OVERDUE);
  });
});

/** The page of scenarios has one name, "What if…" «ماذا لو…» (E166). Only the words Deputy's recorded evaluation reads keep the other. */
const isRecordedOption = (key: string) => key.startsWith('rehearsal.recordedOptions.');

describe('the page of scenarios', () => {
  it.each([
    ['English', en, /time machine/i],
    ['Arabic', ar, /آلة (?:ال)?زمن/],
  ] as const)('has one name in %s', (_, messages, rejects) => {
    const named = leaves(messages).filter(([, value]) => rejects.test(value));
    expect(named.filter(([key]) => !isRecordedOption(key)).map(([key, value]) => `${key}: ${value}`)).toEqual([]);
    expect(named).toHaveLength(4);
  });
});

describe('the stage a manager set', () => {
  it.each([
    ['English', en, /(?:project is (?:now )?in|while) (?:\{stage\}|Starting up|Planning|Delivering|Closing)/],
    ['Arabic', ar, /المشروع (?:الآن )?في مرحلة|وهو في مرحلة/],
  ] as const)('is never said in %s as where the project is, a fact about the work (E167)', (_, messages, rejects) => {
    expect(leaves(messages).filter(([, value]) => rejects.test(value)).map(([key, value]) => `${key}: ${value}`)).toEqual([]);
  });
});

describe('the Arabic glossary', () => {
  const strings = leaves(ar);

  it.each(RULES)('calls a $idea "$use" everywhere', (rule) => {
    const wrong = strings.filter(([key, value]) => rule.rejects.test(value) && !(rule.allowed?.(key, value) ?? false));
    expect(wrong.map(([key, value]) => `${key}: ${value}`)).toEqual([]);
  });

  it('addresses the reader of Phase 5’s words, the link pages and the conversation without a gender', () => {
    expect(strings.filter(([key, value]) => NEUTRAL(key) && GENDERED.test(value)).map(([key, value]) => `${key}: ${value}`)).toEqual([]);
  });

  it('gives no stage the name of a space', () => {
    const spaces: string[] = Object.values(ar.nav.spaces);
    expect(Object.entries(ar.stages).filter(([, name]) => spaces.includes(name))).toEqual([]);
  });

  it('words buttons and labels as verbal nouns, not commands', () => {
    const commands = strings.filter(([key, value]) => opensWithCommand.test(value) && !isSentence(value) && !isHint(key));
    expect(commands.map(([key, value]) => `${key}: ${value}`)).toEqual([]);
  });

  it('would catch the words it was written against', () => {
    // A check that passes on everything proves nothing: each rule turns down what was there before.
    const before: [string, string][] = [
      ['stagesPage.facts', 'حقائق مؤكدة'],
      ['today.briefsTitle', 'ملخصات الاجتماعات'],
      ['commitments.noCheckin', 'لا تحديث بعد'],
      ['overview.answerReview', 'أجب عن 6 نقاط'],
      ['plan.addMilestone', 'أضف مرحلة رئيسية'],
      ['deputy.intro', 'مسوّدات'],
      ['task.slackLine', 'الفسحة'],
      ['plan.slack.zero', 'لا هامش'],
      ['tasks.due', 'مستحقة في {date}'],
      ['commitments.yourPast.one', 'واحد منها تجاوز موعد استحقاقه'],
      ['overview.ownMilestoneWhy.few', '«{name}» من مسؤوليتك، وقد تجاوز موعده بـ{count} أيام.'],
      ['brief.owedBy', 'على: {side}'],
      ['itemValues.owedBy.supplier', 'المورّد'],
      ['plans.subtitle', 'الوثائق التي يُدار بها المشروع'],
      ['task.line.due', 'موعد التسليم {date}'],
      ['stages.executing', 'التنفيذ'],
      ['stagesPage.band', 'تمتد على طول التخطيط والتنفيذ'],
      ['todayScreen.waitsOnYou', 'ينتظرك'],
      ['agile.sprint.name', 'سبرنت {number}'],
      ['agile.kinds.epic', 'ملحمة'],
      ['agile.burndown.title.running', 'المتبقي 9 نقاط، وأمام الدورة يوما عمل.'],
      ['portfolio.project.question', 'تقييم المشروع'],
      ['closure.package.action', 'تنزيل الحقيبة'],
      // The words Phase 5's screen review found (20 December 2026).
      ['closure.title', 'ملف الإغلاق'],
      ['readinessReasons.handover_waiting.one', 'بانتظار قبول طرف واحد لملف الإغلاق.'],
      ['closure.items.failed', 'تعذّر تحميل هذا الملف.'],
      ['closure.package.body', 'ملف ZIP يضم ملف PDF للملف'],
      ['whatIf.actions.defer', 'نقل عمل إلى ما بعد الإطلاق'],
      ['todayAll.allProjects', 'جميع مشاريعي'],
      ['todayAll.allProjects', 'كافة مشاريعي'],
      // The words for one fact about a date, before each had one (truth first).
      ['commitments.overdue', 'متأخر'],
      ['tasks.filters.late', 'المتأخرة'],
      ['overview.chainLate.few', '«{name}» متأخر {count} أيام.'],
      ['handheld.quickAdd.due', 'تاريخ الاستحقاق'],
      ['overview.guestDue', 'موعد استحقاق «{name}» {date}.'],
      ['notHeard.messageLine', '«{name}»: الموعد المطلوب {date}'],
      ['visuals.workBar.trouble', 'متعثّر {late}'],
      ['readiness.earlyWarning', 'إنذار مبكر بالالتزامات المتعثرة'],
      // What the conversation's words turn down (docs/conversation.md section 16.2).
      ['conversation.title', 'الدردشة'],
      ['conversation.teamChannel', 'شات الفريق'],
      ['conversation.mentions.people', 'منشن'],
      ['conversation.states.emptyHelp', 'ما يقال هنا يمكن أن يصبح وعدًا'],
      ['conversation.message.pinned', 'شوهدت'],
      ['conversation.announcement.gotIt', 'قُرئت'],
    ];
    for (const [key, value] of before) {
      expect(RULES.some((rule) => rule.rejects.test(value) && !(rule.allowed?.(key, value) ?? false)), value).toBe(true);
    }
    // Behind the plan's pace and later than the baseline are not late, and keep their own words.
    for (const kept of ['{count} مهمة متأخرة عن وتيرتها', 'متأخرة {count} أيام عن خط الأساس', 'وواحد متأخر عن وتيرته', 'واثنان متأخران عن وتيرتهما']) {
      expect(RULES.find((rule) => rule.idea === 'late')!.rejects.test(kept), kept).toBe(false);
    }
    expect(opensWithCommand.test('أضف مهمة')).toBe(true);
    // The counted points of an estimate may say «نقاط»; a sentence that writes the word itself may not.
    expect(isEstimate('agile.phrases.points.few')).toBe(true);
    expect(isEstimate('agile.burndown.title.running')).toBe(false);
    expect(opensWithCommand.test('إضافة مهمة')).toBe(false);
    expect(GENDERED.test('انتهت صلاحية هذا الرابط. اطلب رابطًا جديدًا من Sarab Systems.')).toBe(true);
    expect(GENDERED.test('هذه المنفعة غير موجودة، أو لا تملك صلاحية الوصول إليها.')).toBe(true);
    expect(GENDERED.test('ويمكن طلب رابط جديد من Sarab Systems.')).toBe(false);
  });
});

/** The words of `RULES` that a page's own words outside the shared messages could bring back, so they are looked for in every string of the app and the server. */
const EVERYWHERE: Pick<Rule, 'idea' | 'use' | 'rejects' | 'allowed'>[] = [
  // «مواد» is what a kickoff or a training is held with; one «مادة» with its number is a clause under another name.
  { idea: 'clause', use: 'البند', rejects: /(?<![\u0621-\u064A])[وفبك]?(?:ال|لل)?مادة(?![\u0621-\u064A])/ },
  { idea: 'Documents', use: 'المستندات', rejects: /وثائق|وثيقة/ },
  { idea: 'dependency', use: 'اعتمادية', rejects: /(?<![\u0621-\u064A])[وفبك]?(?:ال|لل)?تبعي(?:ة|ات)/ },
  // One word for at risk, of a project, a commitment or a task (decision of 27 December 2026): «معرّض», «معرّضة», «معرّضان للخطر».
  { idea: 'at risk', use: 'معرّض للخطر', rejects: /(?<![\u0621-\u064A])[وف]?في خطر(?![\u0621-\u064A]| ?[«{])/ },
  // A contract's own «يُطلق التطبيق على المتاجر» is named «إطلاق التطبيق على المتاجر»: its words, and not ours for go-live.
  { idea: 'go-live', use: 'التشغيل', rejects: /(?<![\u0621-\u064A])[وفبكل]?(?:ال)?إطلاق|بدء (?:ال)?تشغيل/, allowed: (at) => at.startsWith('apps/app/src/contract/written.ts:') },
];

describe('one word for each idea, in every string of the app, the server and the messages', () => {
  it.each(EVERYWHERE)('calls a $idea "$use"', { timeout: 30_000 }, ({ rejects, allowed }) => {
    const wrong = allFiles()
      .filter(({ text }) => rejects.test(text))
      .flatMap(({ file, text }) => strings(file, text))
      .filter(({ at, said }) => rejects.test(said) && !allowed?.(at, said));
    expect(wrong.map(({ at, said }) => `${at} ${said}`)).toEqual([]);
  });

  it('and the other word for each is found', () => {
    expect(['المادة 6.2', 'فتح الوثائق', 'كما تذكره التبعية «أ»', '{count} في خطر', 'موعد بدء التشغيل'].map((said) => EVERYWHERE.find(({ rejects }) => rejects.test(said))?.idea)).toEqual(['clause', 'Documents', 'dependency', 'at risk', 'go-live']);
    expect(['صاغ مواد الانطلاق', 'المستندات', 'الاعتماديات', 'بعد التشغيل', 'لا مستند بعد', 'معرّض للخطر', 'خطر جديد', 'في المخاطر', 'ذُكر في خطر «{title}»'].filter((said) => EVERYWHERE.some(({ rejects }) => rejects.test(said)))).toEqual([]);
  });
});

/**
 * Late is said of the work, never of whoever has it (decision of 27 December 2026): «يوسف كريم، متأخر 24 يومًا» says that the man
 * is late. So no line puts how late a thing is after a person's name and a comma, in the words themselves or where they are joined.
 */
const AFTER_WHO = /\{(?:who|person|owner|first|holder)\}[»\u2069”]?[,،] [^'"`]{0,20}(?:متأخ|\{late|[^'"`,،]* late\b)/;
const JOINED = /\bpersonName\([^;]{0,160}?['"`}][،,] ?['"`$][^;]{0,160}?\b(?:late\b|[a-z]*Lateness\(|lateBy\()/;
const FILLED = /interpolate\([^;]{0,40}?late[^;]{0,60}?personName\([^;]{0,80}?late/i;
const saysSomebodyIsLate = (text: string) => [AFTER_WHO, JOINED, FILLED].some((pattern) => pattern.test(text));

describe('how late a thing is', () => {
  it('never stands after a person’s name and a comma', () => {
    expect(allFiles().filter(({ text }) => saysSomebodyIsLate(text)).map(({ file }) => file)).toEqual([]);
  });

  it('and a line that says so of a person is found, and one that says it of the work is not', () => {
    const wrong = ["who: '{who}، متأخر {days}'", "late: '{owner}, {late}'", "<>{personName(locale, who.name)}{locale === 'ar' ? '، ' : ', '}{late}</>", 'interpolate(w.lateBy, { name: personName(locale, name), late: slipLateness(locale, days) })'];
    expect(wrong.filter((text) => !saysSomebodyIsLate(text))).toEqual([]);
    expect(["late: '{date}، {late}'", "row: '{name} · {late}'", "names: '{who}، {role}'"].filter(saysSomebodyIsLate)).toEqual([]);
  });
});

/**
 * «البند» is a clause of the contract. An item of the backlog is «بند عمل» wherever a clause can stand on the page: a release and
 * its forecast, project health, and the sprints and releases of a report. On the backlog, the board and in a sprint, where no
 * clause stands, it is «بند» (decision of 27 December 2026). A sentence that has said the full name may say «بند» after it. It is
 * never «عنصر».
 */
const BESIDE_A_CLAUSE: Record<string, unknown> = {
  'foresight.releases': ar.foresight.releases,
  'flow.forecast': ar.flow.forecast,
  'agile.phrases': [ar.agile.phrases.workItems, ar.agile.phrases.workItemsOf],
  'agile.release.left': [ar.agile.release.left.notDone, ar.agile.release.left.waiting],
  'agile.release.method': ar.agile.release.method,
  'rituals.reports': ar.rituals.reports,
  'backlogPage.one': backlogPageAr.one,
  'healthPage.checks': [healthPageAr.checks.items_unanswered, healthPageAr.checks.items_without_criteria],
};
const SHORT_ITEM = /(?<![\u0621-\u064A])[وفبكل]?(?:ال|لل)?(?:بند|بندان|بندين|بندا|بنود|بنودا|عنصر|عنصران|عنصرين|عنصرا|عناصر)(?![\u0621-\u064A])(?! (?:ال)?عمل(?![\u0621-\u064A]))/;
const FULL_ITEM = /(?<![\u0621-\u064A])[وفبكل]?(?:ال|لل)?(?:بند|بندا|بندي|بنود) (?:ال)?عمل(?![\u0621-\u064A])/;
/** A sentence with a short name before any full one. */
const saysItemShort = (said: string) =>
  said
    .replace(/[\u064B-\u0652]/g, '')
    .split(/(?<=\.) /)
    .some((sentence) => SHORT_ITEM.test(sentence.split(FULL_ITEM)[0]!));

describe('an item of the backlog where a clause can stand', () => {
  it('has its full name, «بند عمل»', () => {
    expect(leaves(BESIDE_A_CLAUSE).filter(([, said]) => saysItemShort(said)).map(([key, said]) => `${key}: ${said}`)).toEqual([]);
  });

  it('is counted so, in each number', () => {
    expect([1, 2, 5, 11, 100].map((n) => workPhrase('ar', 'items', n))).toEqual(['بند عمل واحد', 'بندا عمل', '5 بنود عمل', '11 بند عمل', '100 بند عمل']);
    expect(workPhrase('ar', 'items', 2, 'of')).toBe('بندَي عمل');
    expect([workPhrase('ar', 'points', 5), workPhrase('en', 'items', 5)]).toEqual(['5 نقاط', '5 items']);
  });

  it('in the lines of a release', () => {
    const release = { name: '', number: 1, case: 'forecast' as const, unit: 'items' as const, scope: 12, done: 3, leftWithBefore: 9, perSprint: 3, lastThree: [2, 3, 4], sprintsNeeded: 3, likely: '2027-04-22', plannedOn: '2027-04-08', deliveredOn: null };
    const w = sprintPageWords('ar', '2027-03-10');
    const how = releaseMethod('ar', release)!;
    const said = [
      releaseUnderLine('ar', release),
      releaseLeftText('ar', { notDone: 9, waiting: 4 })!,
      ...releaseSoFar({ locale: 'ar', today: '2027-03-10' }, release, '2027-04-30'),
      ...how.lines.flatMap(({ lead, body }) => [lead, body]),
      how.closing,
      w.workDone('items', 3, 12),
      w.workSize('items', 5),
    ];
    expect(said.filter(saysItemShort)).toEqual([]);
    expect(said.join(' ')).toContain('12 بند عمل');
  });

  it('and a short name there is found', () => {
    expect(['5 بنود', 'بند واحد لم يكتمل', 'بندًا منجزًا', 'من فترات العناصر المنجزة', 'البنود المتبقية'].filter((said) => !saysItemShort(said))).toEqual([]);
    expect(['5 بنود عمل', 'بندا عمل', 'بندَي عمل', 'بنود العمل المتبقية', 'في بند العمل نفسه'].filter(saysItemShort)).toEqual([]);
  });
});

/**
 * A role is named for what it is, never for the man who might have it: «إدارة المشروع», «إدارة مشاركة», «قيادة المحفظة»,
 * «إدارة النظام», «قيادة الفريق» (decision of 27 December 2026). «المدير» between its marks is the app's own name.
 */
const A_MAN = /(?<![\u0621-\u064A])[وفبلك]?(?:ال|لل)?(?:مدير(?:و|ي|ا|ة|ان|ين|ون)?|مدراء|قائدة?|قادة|مشرف(?:و|ي|ة|ون|ين)?)(?![\u0621-\u064A])|مسؤول[\u0621-\u064A]* (?:ال)?نظام/;
const namesAMan = (said: string) => said !== 'المدير' && A_MAN.test(said.replaceAll('«المدير»', '').replace(/[\u064B-\u0652]/g, ''));

describe('a role in Arabic', () => {
  it('is named for the role in every string of the app, the server and the messages', { timeout: 30_000 }, () => {
    const wrong = allFiles()
      // What somebody typed as a job title is compared with these words there; nothing says them.
      .filter(({ file, text }) => ARABIC.test(text) && !file.endsWith('people/roleLine.ts'))
      .filter(({ text }) => A_MAN.test(text.replace(/[\u064B-\u0652]/g, '')))
      .flatMap(({ file, text }) => strings(file, text))
      .filter(({ said }) => namesAMan(said));
    expect(wrong.map(({ at, said }) => `${at} ${said}`)).toEqual([]);
  });

  it('and one that names a man is found', () => {
    expect(['مدير المشروع', 'مدير مشارك', 'لدى مديرَي المشروع', 'قائد المحفظة', 'مسؤول النظام', 'لمديري المشروع', 'لا يقرؤه إلا المديرون'].filter((said) => !namesAMan(said))).toEqual([]);
    expect(['إدارة المشروع', 'إدارة مشاركة', 'قيادة المحفظة', 'إدارة النظام', 'المسؤول عنه', 'لا يصل شيء إلى «المدير»', 'المدير'].filter(namesAMan)).toEqual([]);
  });
});

it('calls a day expected only where a person gave it: a day worked out from the plan is the earliest, and one from the pace says so', () => {
  // `{likely}` comes with what it rests on, "8 December 2027 at the pace so far" (finishWords).
  const given = (node: Parameters<typeof propertyOf>[0]) => /^(?:expected|expects|told)$/.test(propertyOf(node) ?? '');
  const wrong = allFiles()
    .flatMap(({ file, text }) => (/متوق/.test(text) ? strings(file, text) : []))
    .filter(({ said, node }) => /متوق[\u064B-\u0652]*ع(?: إنجازه| الآن)? \{(?!likely\})/.test(said) && !/الوتيرة الحالية/.test(said) && !given(node))
    .map(({ at, said }) => `${at} ${said}`);
  expect(wrong).toEqual([]);
});

/**
 * All my projects' lines (docs/one-today.md sections 5.1 to 5.3): each project's digest turned into the
 * lines its own Today shows the person, with the composers and words that Today uses, each line led by
 * its project, then ordered across projects by the domain's rule (`acrossOrder`, `riskFirst`). Nothing
 * here moves a line because of who owns it, and nothing groups by person. Pure, so each rule is checked
 * on its own (lines.test.ts).
 */
import { acrossOrder, ringKeys, riskFirst, type SponsorQuestion, type TodayArchivedDue, type TodayCommitment, type TodayDelivery, type TodayDigest, type TodayLessonOffer, type TodayPlace } from '@almodeer/domain';
import { askCaption, benefitDueCaption, benefitDueLine, interpolate, pluralise, suggestionWords, troubleReason, waitsForText, waitsOnItText, type Locale, type Messages } from '@almodeer/i18n';
import { briefTitle } from '../commitments/briefWords';
import { decisionAction, decisionRows } from '../commitments/decisions';
import { troubleFlag } from '../commitments/estimateWords';
import { askNote, lineWords } from '../foresight/lines';
import { milestoneInSentence } from '../foresight/reviewNames';
import { occurrenceWords, rowTitle } from '../living/words';
import { momentButton, sprintCardItems } from '../rituals/todayItems';
import { PAGE_HREF } from '../shell/navOrder';
import { warningText } from '../status/words';

/** What a line opens: a page of its project, or a sheet over All my projects for its project (docs/one-today.md section 4.3). */
export type LineOpen =
  | { kind: 'page'; href: string }
  | { kind: 'task'; taskId: string }
  | { kind: 'checkIn'; taskId: string }
  | { kind: 'standup' }
  | { kind: 'people' }
  | { kind: 'answer'; ask: SponsorQuestion }
  | { kind: 'delivery'; delivery: TodayDelivery }
  | { kind: 'record'; benefitId: string; period: string };

/** One line of All my projects: its project, the date it is ordered by, its words, its one button and what it opens. */
export interface Line {
  /** Unique across projects: the project's id, then the key the line has on its project. */
  key: string;
  projectId: string;
  date: string | null;
  /** A caption above the words, as the project's own card has one: a question's kind and date, a value's "due since". */
  caption?: string;
  /** The caption's date is past: said in red, with the words that say so. */
  captionLate?: boolean;
  title: string;
  /** The title is words a person typed, a task's or a question's, whose direction is its own. */
  userTitle?: boolean;
  detail?: string;
  flag?: { word: string; tone: 'red' | 'amber' };
  /** A lock beside it: the line is kept for the person alone. */
  lock?: boolean;
  action: { label: string; open: LineOpen } | null;
  /** The key the project's Today ring counts it under, where it counts. */
  ringKey?: string;
}

/** A project's offers under "Show more", as its project's Today offers them: a lesson from an earlier project, the rehearsal, moving unfinished work. */
export interface ProjectOffers {
  projectId: string;
  lesson: TodayLessonOffer | null;
  /** How many more lessons wait after the first. */
  more: number;
  rehearse: boolean;
  moveUnfinished: boolean;
}

/** Every card of All my projects, in Today's order, each already ordered across projects. */
export interface AllLines {
  notices: Line[];
  decision: Line[];
  yours: Line[];
  atRisk: Line[];
  /** Each project's own five at risk, for "Show more". */
  atRiskEach: { projectId: string; lines: Line[] }[];
  reviews: Line[];
  notHeard: Line[];
  /** Each project's own three, and how many more it holds, for "Show more". */
  notHeardEach: { projectId: string; lines: Line[]; more: number }[];
  due: Line[];
  /** Contract dates gone by and not marked, apart from those coming up. */
  passed: Line[];
  comingUp: Line[];
  prepared: Line[];
  offers: ProjectOffers[];
  /** What the cards offer to set up when nothing is open: rehearsals offered and approaches to choose. */
  setUp: number;
  /**
   * Late commitments across the projects. Null when none is known but it cannot be said that nothing is
   * late: a project here is not the person's to manage, or a plan holds unfinished work whose days have passed.
   */
  late: number | null;
}

const AT_RISK_SHOWN = 5;
const NOT_HEARD_SHOWN = 3;
const COMING_UP_SHOWN = 5;

const line = (projectId: string, key: string, rest: Omit<Line, 'key' | 'projectId'>): Line => ({ key: `${projectId}:${key}`, projectId, ...rest });

/** A commitment's reason in words, with the names its project's Today gives the work that holds it up. */
const reasonOf = (locale: Locale, c: TodayCommitment) => troubleReason(locale, { ...c, kept: false });

/** A guest's: what it waits for, by the names on their own page alone, or that its date has passed; nothing else is told them. */
const guestReason = (m: Messages, locale: Locale, c: TodayCommitment) =>
  c.heldUp ? waitsForText(locale, c.heldUpBy.map((h) => h.name), c.forProjectTeam) : c.overdue ? m.riskReasons.overdue : null;

/** What waits for the person's decision on one project: the managers' rows, choosing how the work runs, the Scrum moments of those who keep the sprint, the sponsor's questions and a client's deliveries. */
function decisionLines(m: Messages, locale: Locale, d: TodayDigest, counted: ReadonlySet<string>): Line[] {
  const id = d.project.id;
  const out: Line[] = [];
  for (const r of decisionRows(m, locale, d.counts)) {
    const open: LineOpen | null = r.opens === 'people' ? { kind: 'people' } : r.task ? { kind: 'task', taskId: r.task } : r.href ? { kind: 'page', href: r.href as string } : null;
    out.push(line(id, `row:${r.key}`, { date: null, title: r.label, detail: r.hint, action: open ? { label: r.action ?? decisionAction(m, r.kind), open } : null, ringKey: `row:${r.key}` }));
  }
  // The choice is made on the project's Today, where the suggestion and the choices are.
  if (d.chooseApproach) out.push(line(id, 'approach', { date: null, title: suggestionWords(locale, null).title, action: { label: m.todayAll.chooseApproach, open: { kind: 'page', href: PAGE_HREF.today } } }));
  // The moments of those who keep the sprint; each person's own stand-up is theirs, in Your commitments.
  const cards = (d.moments?.cards ?? []).filter((c) => c.kind !== 'standup');
  for (const item of sprintCardItems(locale, cards, d.moments?.sprint ?? null)) {
    const href = item.target && 'href' in item.target ? item.target.href : null;
    out.push(line(id, item.key, { date: null, title: item.label, action: href ? { label: momentButton(m, item.key), open: { kind: 'page', href } } : null, ringKey: item.key }));
  }
  for (const ask of d.asks) {
    const caption = askCaption(locale, ask);
    out.push(
      line(id, `ask:${ask.id}`, {
        date: ask.decideBy,
        caption: caption.date ? `${caption.kind} · ${caption.date}` : caption.kind,
        captionLate: ask.late,
        title: ask.question,
        userTitle: true,
        detail: ask.why ?? undefined,
        action: { label: ask.asks === 'approve' ? m.sponsor.home.asks.buttons.approve : m.sponsor.home.asks.buttons.decide, open: { kind: 'answer', ask } },
        ringKey: `ask:${ask.id}`,
      }),
    );
  }
  if (d.role === 'client_rep') {
    for (const delivery of d.guest?.deliveries ?? []) {
      out.push(
        line(id, `delivery:${delivery.id}`, {
          date: delivery.reviewDue,
          title: delivery.taskName,
          userTitle: true,
          detail: m.acceptance.client.title,
          // Its sheet offers both answers, accepting it or listing what must change, as the project's Today does.
          action: { label: m.todayAll.answerDelivery, open: { kind: 'delivery', delivery } },
          ringKey: `delivery:${delivery.id}`,
        }),
      );
    }
  }
  return out.map((l) => (l.ringKey && !counted.has(l.ringKey) ? { ...l, ringKey: undefined } : l));
}

/**
 * A commitment of the person's own, or their side's, with its one-tap check-in. While earlier work holds
 * it up nothing is asked of them, so it opens the task, or a guest's own list, instead.
 */
function ownLine(m: Messages, locale: Locale, d: TodayDigest, c: TodayCommitment, guest: boolean): Line {
  const reason = guest ? guestReason(m, locale, c) : reasonOf(locale, c);
  // To a client or vendor ours are the project team, neither named nor counted (E165).
  const waiting = c.waiting > 0 ? pluralise(locale, c.teamWaits ? m.todayAll.yoursAndTeamWait : m.todayAll.peopleWait, c.waiting) : waitsOnItText(locale, [], c.teamWaits);
  return line(d.project.id, `commitment:${c.taskId}`, {
    date: c.due,
    title: c.name,
    userTitle: true,
    detail: [reason, waiting].filter(Boolean).join(' · ') || undefined,
    flag: guest && !c.overdue && !c.heldUp ? undefined : troubleFlag(locale, c, true),
    action: !c.heldUp
      ? { label: m.notHeard.checkInNow, open: { kind: 'checkIn', taskId: c.taskId } }
      : guest
        ? { label: m.overview.guestOpen, open: { kind: 'page', href: PAGE_HREF.commitments } }
        : { label: m.overview.openTask, open: { kind: 'task', taskId: c.taskId } },
    ringKey: `commitment:${c.taskId}`,
  });
}

/** The places of the person's projects, for the order across them. */
export function placesOf(digests: readonly TodayDigest[]): TodayPlace[] {
  return digests.map((d) => ({ projectId: d.project.id, status: d.status?.status ?? null, contract: d.status?.contract ?? d.project.finishesOn, name: d.project.name }));
}

/**
 * Every card's lines across the person's projects. `digests` are the projects that loaded; `archived`
 * the values due on archived projects (decision E142). A line counts in the ring where its project's
 * own Today counts it (`ringKeys`).
 */
export function allLines(m: Messages, locale: Locale, digests: readonly TodayDigest[], archived: readonly TodayArchivedDue[]): AllLines {
  const places = placesOf(digests);
  const byDate = (lines: readonly Line[]) => acrossOrder(lines, places);
  const notices: Line[] = [];
  const decision: Line[] = [];
  const own: (Line & { risk: TodayCommitment })[] = [];
  const standups: Line[] = [];
  const asks: Line[] = [];
  const atRisk: (Line & { risk: TodayCommitment })[] = [];
  const atRiskEach: AllLines['atRiskEach'] = [];
  const reviews: Line[] = [];
  const notHeard: Line[] = [];
  const notHeardEach: AllLines['notHeardEach'] = [];
  const due: Line[] = [];
  const passed: Line[] = [];
  const comingUp: Line[] = [];
  const prepared: Line[] = [];
  const offers: ProjectOffers[] = [];
  let setUp = 0;
  const managesAll = digests.every((d) => d.role === 'manager' || d.role === 'co_manager');

  for (const d of digests) {
    const id = d.project.id;
    const counted = new Set(ringKeys(d));
    const manages = d.role === 'manager' || d.role === 'co_manager';

    // The sponsor-change warning, a notice above the three things, as on the project's Today.
    const warned = d.warning ? warningText(locale, d.warning).worse : null;
    if (warned && d.warning?.worse) {
      const key = `sponsorWarning:${d.warning.worse.on}:${d.warning.worse.status}`;
      notices.push(line(id, key, { date: d.warning.worse.on, title: warned, action: { label: m.reporting.warning.seeWhy, open: { kind: 'page', href: PAGE_HREF.sponsorView } }, ringKey: counted.has(key) ? key : undefined }));
    }

    decision.push(...decisionLines(m, locale, d, counted));
    if (d.chooseApproach) setUp += 1;

    for (const c of d.own) {
      const l = ownLine(m, locale, d, c, false);
      own.push({ ...l, ringKey: counted.has(l.ringKey!) ? l.ringKey : undefined, risk: c });
    }
    for (const c of d.guest?.owes ?? []) {
      const l = ownLine(m, locale, d, c, true);
      own.push({ ...l, ringKey: counted.has(l.ringKey!) ? l.ringKey : undefined, risk: c });
    }
    for (const item of sprintCardItems(locale, (d.moments?.cards ?? []).filter((c) => c.kind === 'standup'), d.moments?.sprint ?? null)) {
      standups.push(line(id, item.key, { date: null, title: item.label, action: { label: momentButton(m, item.key), open: { kind: 'standup' } }, ringKey: counted.has(item.key) ? item.key : undefined }));
    }
    for (const a of d.wordAsks) {
      asks.push(line(id, `word:${a.id}`, { date: a.askedOn, title: askNote(m, locale, a.askedBy, a.taskName), action: { label: m.notHeard.checkInNow, open: { kind: 'checkIn', taskId: a.taskId } } }));
    }

    const risky = d.atRisk.map((c) => ({
      ...line(id, `atRisk:${c.taskId}`, {
        date: c.due,
        title: c.name,
        userTitle: true,
        detail: [reasonOf(locale, c), c.owners.length > 0 ? c.owners.map((o) => o.name).join(locale === 'ar' ? '، ' : ', ') : null].filter(Boolean).join(' · ') || undefined,
        flag: troubleFlag(locale, c, c.mine),
        action: { label: m.overview.openTask, open: { kind: 'task', taskId: c.taskId } },
      }),
      risk: c as TodayCommitment,
    }));
    atRisk.push(...risky);
    if (risky.length > 0) atRiskEach.push({ projectId: id, lines: risky.slice(0, AT_RISK_SHOWN) });

    for (const r of d.reviews) {
      reviews.push(
        line(id, `review:${r.id}`, {
          date: r.milestoneOn,
          title: interpolate(m.privateReview.card, { milestone: milestoneInSentence(locale, { name: r.milestone, on: r.milestoneOn }) }),
          lock: true,
          action: { label: m.privateReview.open, open: { kind: 'page', href: `/today/review/${r.id}` } },
        }),
      );
    }

    const heard = (d.notHeard?.lines ?? []).filter((l) => l.parentKey === null);
    const heardLines = heard.map((l) => {
      const words = lineWords(m, locale, l, false, d.today);
      return line(id, `notHeard:${l.key}`, {
        date: l.neededOn,
        title: words.title ?? words.sentence,
        detail: words.title ? words.sentence : undefined,
        flag: words.overdue ? { word: m.notHeard.overdue, tone: 'red' } : undefined,
        action: { label: m.notHeard.todayOpen, open: { kind: 'page', href: PAGE_HREF.notHeard } },
      });
    });
    notHeard.push(...heardLines);
    if (heardLines.length > 0) notHeardEach.push({ projectId: id, lines: heardLines.slice(0, NOT_HEARD_SHOWN), more: d.notHeard?.more ?? 0 });

    for (const v of d.due) {
      due.push(
        line(id, `due:${v.benefitId}`, {
          date: v.since,
          caption: d.role === 'sponsor' ? benefitDueCaption(locale, v.since) : undefined,
          title: d.role === 'sponsor' ? v.title : benefitDueLine(locale, v.title, v.every, v.period),
          userTitle: d.role === 'sponsor',
          action: { label: m.benefits.due.record, open: { kind: 'record', benefitId: v.benefitId, period: v.period } },
        }),
      );
    }

    for (const row of d.comingUp) {
      const on = row.occurrence?.on ?? null;
      (row.group === 'passed' ? passed : comingUp).push(
        line(id, `coming:${row.label}:${on ?? ''}`, {
          date: on,
          title: rowTitle(m, row),
          userTitle: true,
          detail: (row.occurrence && occurrenceWords(locale, m, row.occurrence)) ?? undefined,
          action: { label: m.today.comingUpSeeAll, open: { kind: 'page', href: '/plan/contract?view=dates' } },
        }),
      );
    }

    for (const b of d.briefs) {
      prepared.push(line(id, `brief:${b.id}`, { date: b.meetsOn, title: briefTitle(locale, m, b), userTitle: !!b.title, action: { label: m.overview.openBrief, open: { kind: 'page', href: `/today/brief/${b.id}` } } }));
    }

    // The offers under "Show more" are drawn as the project's own Today draws them, each in its project (AllToday).
    if (manages && d.offers && (d.offers.lesson || d.offers.rehearse || d.offers.moveUnfinished)) {
      offers.push({ projectId: id, lesson: d.offers.lesson, more: d.offers.moreLessons, rehearse: d.offers.rehearse, moveUnfinished: !!d.offers.moveUnfinished });
      if (d.offers.rehearse) setUp += 1;
    }
  }

  // Archived projects give their values due alone (decision E142); each opens the benefit on its archived project.
  for (const a of archived) {
    for (const v of a.due) {
      due.push(line(a.project.id, `due:${v.benefitId}`, { date: v.since, title: benefitDueLine(locale, v.title, v.every, v.period), action: { label: m.benefits.due.record, open: { kind: 'record', benefitId: v.benefitId, period: v.period } } }));
    }
  }

  const risk = (a: Line & { risk: TodayCommitment }, b: Line & { risk: TodayCommitment }) => riskFirst(a.risk, b.risk);
  const lateNow = atRisk.filter((l) => l.risk.overdue).length;
  const strip = ({ risk: _risk, ...rest }: Line & { risk: TodayCommitment }): Line => rest;
  return {
    notices: byDate(notices),
    decision: byDate(decision),
    // Your commitments: the person's own by risk, overdue first, then those more wait on, then the soonest due; then their stand-ups and the asks for word.
    yours: [...acrossOrder(own, places, risk).map(strip), ...byDate(standups), ...byDate(asks)],
    atRisk: acrossOrder(atRisk, places, risk).slice(0, AT_RISK_SHOWN).map(strip),
    atRiskEach: atRiskEach.map((e) => ({ ...e, lines: e.lines.map((l) => strip(l as Line & { risk: TodayCommitment })) })),
    reviews: byDate(reviews),
    notHeard: byDate(notHeard).slice(0, NOT_HEARD_SHOWN),
    notHeardEach,
    due: byDate(due),
    passed: byDate(passed.filter((l) => l.date !== null)).slice(0, COMING_UP_SHOWN),
    comingUp: byDate(comingUp.filter((l) => l.date !== null)).slice(0, COMING_UP_SHOWN),
    prepared: byDate(prepared),
    offers: acrossOrder(offers, places),
    setUp,
    late: lateNow > 0 || (managesAll && !digests.some((d) => d.offers?.moveUnfinished)) ? lateNow : null,
  };
}

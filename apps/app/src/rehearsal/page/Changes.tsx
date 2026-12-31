import type { ReactNode } from 'react';
import { agreeLetter, isolateName, questionLetter, sponsorLetter, type Locale, type RehearsalPageWords } from '@almodeer/i18n';
import { Act, Tries, useLook, useTell, Words, type Person } from '../../kit';
import { toChoose } from '../../lib/toChoose';
import { useLetter } from '../../matters/letter';
import { askQuestion, type OpenQuestion } from '../../matters/questions';
import { sideOf } from '../../registers/log/who';
import { initialsOf } from '../../ui/initials';
import type { Sign } from '../data';
import type { Change, Item } from './items';
import { bends, type Picture } from './picture';
import type { RoomPage } from './usePage';

interface Side {
  item: Item;
  page: RoomPage;
  w: RehearsalPageWords;
}

/** What could change it. One that moves a date the drawing shows is tried on it; each of the rest has what a person can do about it now. */
export function Changes({ item, picture, tried, onTry, page, w }: Side & { picture: Picture | null; tried: boolean; onTry: (on: boolean) => void }) {
  const tell = useTell();
  const sooner = picture?.kind === 'reach' ? picture.sooner : null;
  const bend = sooner ? bends(item) : null;
  const goLive = page.asIs?.key.contract ?? null;
  const live = !!page.asIs;
  return (
    <Tries
      label={live ? w.couldChange : w.couldHave}
      tries={bend && sooner ? [{ id: bend.id, words: bend.words, note: <Back plan={sooner.goLive.plan} pace={sooner.goLive.pace} due={goLive} w={w} /> }] : []}
      chosen={tried && bend ? bend.id : null}
      onTry={(id) => {
        onTry(!!id);
        if (!id) tell(w.notTried);
      }}
      others={item.changes
        .filter((c) => c !== bend)
        .map((c) => ({ id: c.id, words: c.words, note: c.moves ?? (c.tries && live ? w.inWhatIf : undefined), action: live ? doing({ change: c, item, picture, page, w }) : null }))}
    />
  );
}

/** Go-live with the change on, on both bases, each red only where it is past its day in the contract. */
function Back({ plan, pace, due, w }: { plan: string; pace: string | null; due: string | null; w: RehearsalPageWords }) {
  const date = (on: string) =>
    due && on > due ? (
      <Words key={on} weight="600" tone="lateInk" piece>
        {w.day(on)}
      </Words>
    ) : (
      w.day(on)
    );
  const parts = (pace && pace !== plan ? w.goLive.both : w.goLive.plan).split(/\{(date|later)\}/);
  return <>{parts.map((part, i) => (i % 2 ? date(part === 'date' ? plan : pace!) : part))}</>;
}

/** The one thing a person can do about a change from here: a letter that code writes from the records, or the page where it is done. */
function doing({ change, item, picture, page, w }: Side & { change: Change; picture: Picture | null }): ReactNode {
  const { option, sign } = change;
  if (!sign) return null;
  const { facts } = sign;
  const question = page.questions?.questions.find((q) => (item.way && q.ways.some((x) => x.id === item.id)) || (q.dated && facts.taskIds?.includes(q.dated.taskId)) || q.entries.some((e) => facts.entryIds?.includes(e.id)));
  const entry = sign.sources.find((s) => s.kind === 'entry');
  const openTo = (to?: 'check' | 'set') => (entry?.id ? <Act small href={`/plan/risks?entry=${entry.id}`}>{w.openEntry(entry.label, to)}</Act> : null);
  switch (option) {
    case 'agree_dates_in_writing':
      return facts.task && page.parties.some((p) => p.name === facts.party) ? <AskForDates sign={sign} page={page} w={w} /> : null;
    case 'ask_which_governs':
    case 'ask_for_word':
      return question ? (
        <>
          <AskClient question={question} page={page} w={w} />
          {item.way ? null : openTo()}
        </>
      ) : (
        openTo()
      );
    case 'verify_now':
      return openTo('check');
    case 'plan_if_wrong':
      return openTo('set');
    case 'raise_with_sponsor':
    case 'prepare_sponsor':
      return page.asIs && facts.task && facts.date && (facts.finish || facts.likely) ? <TellSponsor sign={sign} item={item} picture={picture} page={page} w={w} /> : null;
    case 'move_by_change_request':
      return <Act small href="/plan/scope?view=changes">{w.open.changes}</Act>;
    case 'enter_holidays':
      return <Act small href="/plan/schedule">{w.open.schedule}</Act>;
    default:
      return null;
  }
}

/** Everyone the page's letters may go to, with whose side they stand on. */
const everyone = (page: RoomPage) => page.parties.flatMap((party) => toChoose(party.people).map((p) => ({ ...p, party })));
const personAt = (name: string, side: Person['side']): Person => ({ name, initials: initialsOf(name), side });
/** The contract's language, which its people read, where a question quotes it. */
const languageOf = (page: RoomPage, locale: Locale): Locale => page.questions?.questions.find((q) => q.quotes.length)?.quotes[0]!.language ?? locale;

function Letter({ id, name, to, language, subject, body }: { id: string; name: string; to: Person; language: Locale; subject: string; body: string }) {
  const { button, panel } = useLetter(id, { to, language, subject, body });
  return (
    <>
      {button({ as: 'act', small: true, name })}
      {panel}
    </>
  );
}

/** To whoever has the work at the party that owes it. */
function AskForDates({ sign, page, w }: Omit<Side, 'item'> & { sign: Sign }) {
  const { locale } = useLook();
  const { facts } = sign;
  const task = page.plan?.tasks.find((t) => t.id === facts.taskIds?.[0]);
  const party = page.parties.find((p) => p.name === facts.party)!;
  const has = everyone(page).find((p) => p.party.id === party.id && task?.assignees.some((a) => a.personId === p.id));
  const person = has?.name ?? (party.kind === 'client' ? (page.questions?.for?.person?.name ?? null) : null);
  const language = languageOf(page, locale);
  const lands = task && page.asIs?.of.dates.get(task.id);
  const letter = agreeLetter(language, person, { task: facts.task!, party: party.name, runs: lands ? [lands.start, lands.finish] : null });
  return <Letter id={`rehearsal:agree:${facts.taskIds?.[0] ?? sign.id}`} name={w.messageTo(person ?? isolateName(locale, party.name))} to={personAt(person ?? party.name, sideOf(party.kind))} language={language} {...letter} />;
}

/** The question the contract leaves open, to the client's person. */
function AskClient({ question, page, w }: Omit<Side, 'item'> & { question: OpenQuestion }) {
  const { locale } = useLook();
  const person = page.questions?.for?.person?.name ?? null;
  const called = person ?? page.questions?.for?.partyName ?? '';
  const language = question.quotes[0]?.language ?? languageOf(page, locale);
  const nameOf = (id: string) => page.plan?.tasks.find((t) => t.id === id)?.name ?? null;
  const letter = questionLetter(language, page.today, person, [askQuestion(language, page.today, question, { missing: [], nameOf }).words]);
  return <Letter id={`question:${question.key}`} name={w.messageTo(person)} to={personAt(called, 'client')} language={language} {...letter} />;
}

/** The slip as the sponsor needs it: the date, go-live on both bases where work leads to it, and what would bring it back. */
function TellSponsor({ sign, item, picture, page, w }: Side & { sign: Sign; picture: Picture | null }) {
  const { locale } = useLook();
  const { facts } = sign;
  const sponsor = everyone(page).find((p) => p.projectRole === 'sponsor');
  const { dates, unlinked } = page.asIs!.key;
  const sooner = picture?.kind === 'reach' ? picture.sooner : null;
  const back = sooner ? { date: sooner.goLive.plan, change: bends(item)?.words ?? '' } : null;
  const letter = sponsorLetter(locale, page.today, sponsor?.name ?? null, { task: facts.task!, due: facts.date!, or: facts.altDate ?? null, lands: (facts.finish ?? facts.likely)!, goLive: unlinked ? null : { plan: dates.earliest, pace: dates.likely === dates.earliest ? null : dates.likely }, back });
  return <Letter id={`rehearsal:sponsor:${facts.taskIds?.[0] ?? sign.id}`} name={w.noteTo(sponsor?.name ?? null)} to={personAt(sponsor?.name ?? w.to.nobody, sponsor ? sideOf(sponsor.party.kind) : 'none')} language={locale} {...letter} />;
}

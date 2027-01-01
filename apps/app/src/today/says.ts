import type { Matter } from '@almodeer/domain';
import { firstName, headlines, mineDayWords, unlinkedOfThem, type DayWords, type Locale, type Messages } from '@almodeer/i18n';
import type { Headline } from '../kit';
import { asideOf, isAside } from './aside';

/** What the words of a matter need to know of the page they stand on. */
export interface SaidAt {
  locale: Locale;
  m: Messages;
  say: DayWords;
  today: string;
}

/** The words of a large thing on one line: the name of a part or of a row, or a note in a drawing. */
export const spoken = ({ lines }: Headline): string => lines.join(' ');

/** A matter by the words of its heading. `open` is how many of its questions still wait for an answer. */
export function matterSays(matter: Matter, { locale, m, say, today }: SaidAt, open = matter.kind === 'questions' ? matter.questions.length : 0): Headline {
  if (isAside(matter)) return asideOf(matter, { locale, m, say, today }).says;
  const mine = mineDayWords(locale, today);
  const at = { locale, today };
  switch (matter.kind) {
    case 'chain':
      return headlines.today.waits(at, { held: matter.holds, late: matter.tasks.length });
    case 'late':
      return headlines.today.late(at, { n: matter.tasks.length });
    case 'questions':
      return open ? headlines.matters.questions(at, { n: open, who: matter.for?.person ? firstName(matter.for.person.name) : null }) : headlines.matters.answered(at);
    case 'facts':
      return headlines.today.facts(at, { n: matter.count });
    case 'unassigned':
      return headlines.matters.nobody(at, { n: matter.work.length });
    case 'past_contract':
      return headlines.matters.past(at, { n: matter.milestones.length });
    case 'unlinked':
      return { lines: [unlinkedOfThem(locale, matter.milestones).title] };
    case 'replan':
      return headlines.matters.moves(at, { n: matter.replan.plannedBeforeToday });
    case 'look_back':
      return headlines.matters.look(at);
    case 'own':
      return matter.state === 'late' ? headlines.mine.past(at, { n: 1 }) : mine.lines(mine.lead.mayMiss);
    case 'asked':
      return mine.lines(mine.lead.asked);
    case 'decide':
      return headlines.sponsor.decide(at, { n: 1 });
    case 'answer':
      return headlines.client.answer(at, { n: 1 });
  }
}

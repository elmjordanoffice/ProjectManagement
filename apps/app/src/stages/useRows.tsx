import { markLine, readinessName, readinessReason, stagesPageWords, type SlipReader } from '@almodeer/i18n';
import { useLanding, useLook, useTell } from '../kit';
import type { ReadinessItem } from '@almodeer/domain';
import { wayOf } from '../plans/readinessNext';
import type { CheckRowProps, MarkAs } from './CheckRow';
import { hasEarlier, packSays, standingOf } from './compose';
import type { CheckOpen, Checks, Shown, StagesActs, StagesSeen } from './contract';
import { Handover, handoverWay } from './Handover';

export interface ChecksOf {
  seen: StagesSeen;
  checks: Checks;
  shown: Shown;
  acts: StagesActs;
  opens?: CheckOpen | undefined;
}

/** One check as the page shows it, wherever it stands: how it stands and why, what would settle it, and what can be said of it. `leaving` offers one that is ready too. */
export function useRows({ seen, checks, shown, acts, opens }: ChecksOf): (item: ReadinessItem, leaving?: boolean) => CheckRowProps {
  const { locale, m } = useLook();
  const w = stagesPageWords(locale);
  const at: SlipReader = { locale, today: seen.today };
  const [tell, land] = [useTell(), useLanding()];
  const canMark = checks.canMark && !seen.archivedOn;
  const packs = shown === 'closing' ? seen.packs : null;
  return (item, leaving = false) => {
    const { key, status, auto } = item;
    const mark = checks.marks.find((one) => one.key === key);
    // Almodeer's own word stands over a mark on what it can check itself, except where the check isn't needed.
    const marked = mark && status !== 'missing' && !(auto && status === 'ready') ? mark : null;
    const mine = marked?.markedBy === seen.me;
    // An archived project's packs are still opened; everything else is settled by whoever may change the project.
    const way = (key === 'handover' ? handoverWay(m, packs, acts) : null) ?? (canMark ? wayOf(m, item) : null);
    const kept = !canMark || status === 'not_applicable' || (status === 'ready' && (!leaving || !!mark));
    const marks: MarkAs[] = kept ? [] : auto || status === 'ready' ? ['not_applicable'] : ['ready', 'not_applicable'];
    const landing = `check:${key}`;
    return {
      name: readinessName(locale, key),
      stands: standingOf(item),
      why: !marked && key === 'handover' && packSays(packs, status === 'ready') ? null : marked ? markLine(at, { status: marked.status, on: marked.markedOn, by: marked.markedBy }, mine) : readinessReason(locale, item, canMark),
      note: item.note,
      way,
      more: key === 'handover' && packs ? <Handover packs={packs} acts={acts} /> : null,
      also: key === 'handover' && packs && packs !== 'unread' && hasEarlier(packs) ? { words: m.closure.card.earlier, href: '/report/stages/closure' } : null,
      marks,
      onMark: async (as, note) => {
        await acts.mark(key, as, note);
        tell(as === 'ready' ? w.marked.readyToday : w.marked.outToday);
        land(landing);
      },
      back:
        canMark && marked
          ? {
              is: marked.markedOn === seen.today && mine ? 'undo' : 'reopen',
              take: async () => {
                await acts.clear(key);
                tell(w.reopened);
                land(landing);
              },
            }
          : null,
      landing,
      opens: opens?.key === key ? opens.as : undefined,
    };
  };
}

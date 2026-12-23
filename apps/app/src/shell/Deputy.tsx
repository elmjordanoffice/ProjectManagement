/**
 * Deputy's panel (docs/ui/pages/sheets-states.md section 8): what it drafted and waits for the person, what is on the open page
 * first; questions that fit the page; what it did, and how it works.
 */
import { runsProject } from '@almodeer/domain';
import { frameWords } from '@almodeer/i18n';
import { DeputyPanel, useLook, type Draft, type Press } from '../kit';
import { DeputyLog, readsDeputyLog } from '../living/DeputyLog';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { questionsFor } from './deputyQuestions';
import type { DeputyItem } from './deputyWork';
import { useNav } from './nav';
import type { DeputyWork } from './useDeputyWork';

export function Deputy({ work, page, onAsk, onHow, onClose }: {
  work: DeputyWork;
  /** The page that is open, by its name in the navigation. */
  page: string | undefined;
  /** Null for whoever can't ask. */
  onAsk: ((question: string) => void) | null;
  onHow: () => void;
  onClose: () => void;
}) {
  const { layout, locale } = useLook();
  const { projectRole } = useSession();
  const { pages } = useNav();
  const sheet = useTaskSheet();
  const w = frameWords(locale).deputy;
  // Beside a desktop's page the panel stays while the person acts on what it lists; over a page it makes room for it.
  const leave = layout === 'desktop' ? undefined : onClose;
  const opens = (target: DeputyItem['target']): Press =>
    'task' in target
      ? {
          onPress: () => {
            leave?.();
            sheet.open(target.task);
          },
        }
      : { href: target.href as string, onPress: leave };
  const drafts = [...work.here, ...work.elsewhere].map((item): Draft => ({ id: item.key, kind: item.title, words: item.why, open: item.state === 'ready' ? opens(item.target) : null }));
  const has = (key: string) => pages.some((p) => p.key === key);
  return (
    <DeputyPanel
      onClose={onClose}
      drafts={drafts}
      questions={questionsFor(w.questions, page, { documents: has('documents'), decisions: has('decisions') || runsProject(projectRole) })}
      onAsk={onAsk}
      did={readsDeputyLog(projectRole) ? <DeputyLog onOpen={leave} /> : null}
      how={{ onPress: onHow, words: w.how }}
    />
  );
}

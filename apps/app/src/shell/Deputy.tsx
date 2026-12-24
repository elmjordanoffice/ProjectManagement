/**
 * Deputy's panel (docs/ui/pages/sheets-states.md section 8): what it drafted and waits for the person, what is on the open page
 * first, each draft of an entry in its own words and opened in the panel itself; questions that fit the page; what it did, and how it works.
 */
import { useState } from 'react';
import { runsProject } from '@almodeer/domain';
import { deputyDraftWords, frameWords } from '@almodeer/i18n';
import { DeputyPanel, Loading, NotLoaded, useLanding, useLook, type Draft, type Press } from '../kit';
import { DeputyLog, readsDeputyLog } from '../living/DeputyLog';
import { useTaskSheet } from '../plan/TaskSheet';
import { useWaitingDrafts } from '../registers/data';
import { useSession } from '../state/session';
import { questionsFor } from './deputyQuestions';
import type { DeputyItem } from './deputyWork';
import { nextOf, type WaitingDraft } from './deputyDraft';
import { useNav } from './nav';
import { useOpenDraft } from './useOpenDraft';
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
  const { project, projectRole } = useSession();
  const { pages } = useNav();
  const sheet = useTaskSheet();
  const w = frameWords(locale).deputy;
  // Beside a desktop's page the panel stays while the person acts on what it lists; over a page it makes room for it.
  const leave = layout === 'desktop' ? undefined : onClose;
  const opens = (target: DeputyItem['target']): Press =>
    'task' in target ? { onPress: () => task(target.task) } : { href: target.href as string, onPress: leave };
  const land = useLanding();
  const waiting = useWaitingDrafts();
  const [chosen, setChosen] = useState<{ of: string | undefined; draft: WaitingDraft; stood: string[] } | null>(null);
  const open = chosen?.of === project?.id ? chosen : null;
  const { drafts: entries = [], today = '' } = waiting.data ?? {};
  const kinds = deputyDraftWords(locale, today);
  const openOne = (draft: WaitingDraft) => setChosen({ of: project?.id, draft, stood: entries.map(({ id }) => id) });
  const task = (id: string) => {
    leave?.();
    sheet.open(id);
  };
  const one = useOpenDraft({
    open: open?.draft ?? null,
    today,
    next: open ? nextOf(entries, open.draft.id, open.stood) : null,
    onOpen: openOne,
    onBack: () => {
      setChosen(null);
      if (open) land(`draft-${open.draft.id}`);
    },
    onLeave: leave,
    onTask: task,
  });
  const listed = (items: readonly DeputyItem[]) => items.map((item): Draft => ({ id: item.key, kind: item.title, words: item.why, open: item.state === 'ready' ? opens(item.target) : null }));
  const written = entries.map((draft): Draft => ({ id: draft.id, kind: kinds.of(draft.kind).kind, words: draft.title, open: { onPress: () => openOne(draft) }, landing: `draft-${draft.id}` }));
  // What belongs to the open page stands first.
  const drafts = work.onPage ? [...listed(work.here), ...written, ...listed(work.elsewhere)] : [...written, ...listed(work.here)];
  const has = (key: string) => pages.some((p) => p.key === key);
  return (
    <DeputyPanel
      onClose={onClose}
      drafts={drafts}
      reading={!work.entries || waiting.data ? null : waiting.isError ? <NotLoaded error={waiting.error} onRetry={() => void waiting.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: Math.min(work.entries, 4) }]} />}
      questions={questionsFor(w.questions, page, { documents: has('documents'), decisions: has('decisions') || runsProject(projectRole) })}
      onAsk={onAsk}
      did={readsDeputyLog(projectRole) ? <DeputyLog onOpen={leave} /> : null}
      how={{ onPress: onHow, words: w.how }}
      one={one}
    />
  );
}

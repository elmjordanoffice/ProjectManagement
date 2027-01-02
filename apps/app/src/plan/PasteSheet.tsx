/**
 * Rows pasted into the Schedule from a spreadsheet (UX-60): the server reads them as it reads an Excel file, and the
 * manager sees what adding them would do before anything is written. They go right after the chosen row, at its level, as
 * one change that one undo takes back out.
 */
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { Go, Loading, Panel } from '../kit/parts';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { whyNotTaken } from '../lib/readErrorText';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { useSaid } from './said';
import { CouldNot, PreviewBody } from './Transfer';
import { MAX_IMPORT_TASKS, type ImportPlan, type ImportPreview } from './transferFiles';

type PasteError = 'noTasks' | 'noTaskColumn' | 'tooMany' | 'failed';
type Step = { at: 'reading' } | { at: 'failed'; error: PasteError; refused?: unknown } | { at: 'preview'; plan: ImportPlan; preview: ImportPreview };

export function PasteSheet({ snapshot, text, afterTaskId, onClose }: { snapshot: PlanSnapshot; text: string; afterTaskId: string | null; onClose: () => void }) {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const say = useSaid();
  const actions = usePlanActions();
  const { project } = useSession();
  const { mutateAsync } = useMutation(trpc.transfer.readPaste.mutationOptions());
  const [step, setStep] = useState<Step>({ at: 'reading' });
  const [adding, setAdding] = useState(false);
  const p = m.plan.paste;
  const anchor = afterTaskId ? snapshot.tasks.find((x) => x.id === afterTaskId) : undefined;
  const after = anchor?.id ?? null;
  const projectId = project?.id;

  useEffect(() => {
    if (!projectId) return;
    let current = true;
    mutateAsync({ projectId, text, afterTaskId: after })
      .then((result) => {
        if (!current) return;
        if (result.ok) setStep({ at: 'preview', plan: result.plan, preview: result.preview });
        else setStep({ at: 'failed', error: result.error === 'noTasks' || result.error === 'noTaskColumn' || result.error === 'tooMany' ? result.error : 'failed' });
      })
      .catch((refused: unknown) => current && setStep({ at: 'failed', error: 'failed', refused }));
    return () => {
      current = false;
    };
  }, [projectId, text, after, mutateAsync]);

  const add = async () => {
    if (step.at !== 'preview') return;
    setAdding(true);
    const done = await actions.importPlan(step.plan, after);
    setAdding(false);
    if (!done) return;
    say.success(pluralise(locale, p.done, done.imported), { label: m.plan.undo, run: done.saved.undo });
    onClose();
  };

  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={p.title}
      foot={
        step.at === 'preview' ? (
          <Go wide waiting={adding} onPress={() => void add()}>
            {pluralise(locale, p.apply, step.preview.counts.tasks)}
          </Go>
        ) : undefined
      }
    >
      {step.at === 'reading' ? (
        <>
          <Words as="note" tone="mute">
            {p.reading}
          </Words>
          <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />
        </>
      ) : step.at === 'failed' ? (
        <CouldNot why={step.error === 'tooMany' ? interpolate(p.errors.tooMany, { max: String(MAX_IMPORT_TASKS) }) : whyNotTaken(m, p.errors, step.error, step.refused)} how={step.error === 'noTaskColumn' ? m.transfer.excelColumns : undefined} />
      ) : (
        <PreviewBody heading={p.heading} where={anchor ? interpolate(p.whereAfter, { name: anchor.name }) : p.whereEnd} preview={step.preview} />
      )}
    </Panel>
  );
}

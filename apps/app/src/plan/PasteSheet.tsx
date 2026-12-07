/**
 * Rows pasted into the Project plan from a spreadsheet (UX-60): the server reads them as it reads an
 * Excel file, and the manager sees what adding them would do before anything is written. They go
 * right after the chosen row, at its level, as one change that one undo takes back out.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Sheet, Skeleton, Text, useToast } from '../ui';
import { usePlanActions } from './actions';
import type { PlanSnapshot } from './data';
import { PreviewBody } from './Transfer';
import { MAX_IMPORT_TASKS, type ImportPlan, type ImportPreview } from './transferFiles';

type PasteError = 'noTasks' | 'noTaskColumn' | 'tooMany' | 'failed';
type Step = { at: 'reading' } | { at: 'failed'; error: PasteError } | { at: 'preview'; plan: ImportPlan; preview: ImportPreview };

export function PasteSheet({ snapshot, text, afterTaskId, onClose }: { snapshot: PlanSnapshot; text: string; afterTaskId: string | null; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const actions = usePlanActions();
  const { project } = useSession();
  const read = useMutation(trpc.transfer.readPaste.mutationOptions());
  const [step, setStep] = useState<Step>({ at: 'reading' });
  const [adding, setAdding] = useState(false);
  const p = t.m.plan.paste;
  const phone = t.layout === 'phone';
  const anchor = afterTaskId ? snapshot.tasks.find((x) => x.id === afterTaskId) : undefined;

  useEffect(() => {
    if (!project) return;
    let current = true;
    read
      .mutateAsync({ projectId: project.id, text, afterTaskId: anchor?.id ?? null })
      .then((result) => {
        if (!current) return;
        if (result.ok) setStep({ at: 'preview', plan: result.plan, preview: result.preview });
        else setStep({ at: 'failed', error: result.error === 'noTasks' || result.error === 'noTaskColumn' || result.error === 'tooMany' ? result.error : 'failed' });
      })
      .catch(() => current && setStep({ at: 'failed', error: 'failed' }));
    return () => {
      current = false;
    };
    // Read once for the text pasted; a new paste opens a new sheet.
  }, [text]);

  const add = async () => {
    if (step.at !== 'preview') return;
    setAdding(true);
    const done = await actions.importPlan(step.plan, anchor?.id ?? null);
    setAdding(false);
    if (!done) return;
    toast.success(pluralise(t.locale, p.done, done.imported), { label: t.m.plan.undo, run: done.saved.undo });
    onClose();
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={p.title}
      width={600}
      bodyFocusable={step.at === 'preview'}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          {step.at === 'preview' ? (
            <Button label={pluralise(t.locale, p.apply, step.preview.counts.tasks)} variant="primary" loading={adding} onPress={() => void add()} block={phone} />
          ) : null}
        </>
      }
    >
      {step.at === 'reading' ? (
        <View style={{ gap: space[2] }} role="status" aria-label={p.reading}>
          <Text variant="footnote" tone="muted">
            {p.reading}
          </Text>
          <Skeleton width="60%" />
          <Skeleton />
        </View>
      ) : step.at === 'failed' ? (
        <View style={{ gap: space[2] }} role="alert">
          <Text variant="body" weight="500" tone="danger">
            {step.error === 'tooMany' ? interpolate(p.errors.tooMany, { max: String(MAX_IMPORT_TASKS) }) : p.errors[step.error]}
          </Text>
          {step.error === 'noTaskColumn' ? (
            <Text variant="footnote" tone="muted">
              {t.m.transfer.excelColumns}
            </Text>
          ) : null}
        </View>
      ) : (
        <PreviewBody heading={p.heading} where={anchor ? interpolate(p.whereAfter, { name: anchor.name }) : p.whereEnd} preview={step.preview} />
      )}
    </Sheet>
  );
}

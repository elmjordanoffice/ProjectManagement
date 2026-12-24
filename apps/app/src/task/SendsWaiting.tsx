/** Sends the answers that were given without a connection, from wherever in the app the person is by then, and says so where one can't be recorded. */
import { useEffect, useRef } from 'react';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { interpolate, isolate } from '@almodeer/i18n';
import { createClient, useTRPC } from '../lib/trpc';
import { refreshFromPlan } from '../plan/refresh';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { useToast } from '../ui/Toast';
import { onWaiting, sendWaiting, wordsBackOf, type Send } from './waiting';

/** While the server gives no answer, though the device has a connection. */
const AGAIN_MS = 30_000;

/** Each goes to the organisation it was given in, whichever is open now. */
const send: Send = ({ org, projectId, taskId, personId, confidence, expectedOn, percent, note, draftId }, waited) => {
  const { commitments } = createClient(org);
  const answer = { projectId, taskId, personId, percent, note, draftId, waited };
  return expectedOn ? commitments.expectLanding.mutate({ ...answer, expectedOn }) : commitments.checkIn.mutate({ ...answer, confidence: confidence! });
};

export function SendsWaiting() {
  const { me, org, projects } = useSession();
  const { m } = useTheme();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const toast = useToast();
  const sheet = useTaskSheet();
  const userId = me.user.id;
  const told = {
    recorded: ({ org: of }: { org: string }) => void (of === org.id && refreshFromPlan(qc, trpc)),
    refused: ({ task, taskId, projectId }: { task: string; taskId: string; projectId: string }) =>
      toast.error(interpolate(m.waiting.refused, { task: isolate(task) }), projects.some((p) => p.id === projectId) ? { label: m.waiting.see, run: () => sheet.open(taskId, projectId) } : undefined),
  };
  const now = useRef(told);
  now.current = told;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = async () => {
      clearTimeout(timer);
      if (!onlineManager.isOnline()) return;
      const later = await sendWaiting(userId, send, { recorded: (answer) => now.current.recorded(answer), refused: (answer) => now.current.refused(answer) });
      if (later) timer = setTimeout(go, AGAIN_MS);
    };
    wordsBackOf(userId);
    void go();
    const stop = [onlineManager.subscribe(() => void go()), onWaiting(() => void go())];
    return () => {
      clearTimeout(timer);
      stop.forEach((end) => end());
    };
  }, [userId]);
  return null;
}

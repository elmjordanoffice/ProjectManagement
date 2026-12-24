import type { Matter } from '@almodeer/domain';

/** What a project's list says once some of its late work was asked about: the matter ends when nothing of it still needs a day. */
export const afterAsking = (matters: readonly Matter[], asked: readonly string[], today: string): Matter[] =>
  matters.flatMap((m): Matter[] => {
    if (m.kind !== 'chain' && m.kind !== 'late') return [m];
    const tasks = m.tasks.map((t) => (asked.includes(t.taskId) ? { ...t, askedOn: today, needsDay: false } : t));
    return tasks.some((t) => t.needsDay) ? [{ ...m, tasks }] : [];
  });

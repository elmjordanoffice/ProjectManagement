/** What a manager does with one closure pack. Each step is read back from the server before the page shows it, and says itself why it failed. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Locale } from '@almodeer/i18n';
import { useChangeOf } from '../../lib/changeOf';
import { errorCode, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useSession } from '../../state/session';
import { useClosureRefresh, type ManagerPack } from '../data';
import { ItemChanged } from '../refusals';

type Client = ReturnType<typeof useTRPCClient>;
export type PickedItem = Parameters<Client['closurePack']['setItems']['mutate']>[0]['items'][number];
type Sent = Omit<Parameters<Client['closurePack']['markSent']['mutate']>[0], 'id' | 'version'>;
type Answer = Omit<Parameters<Client['closurePack']['recordAnswer']['mutate']>[0], 'id' | 'version'>;
type Reasons = Parameters<Client['closurePack']['sayWhyLate']['mutate']>[0]['reasons'];
export type Sentences = Parameters<Client['closurePack']['editLetter']['mutate']>[0]['sentences'];

/** What a change of several files at once goes by, and of one its own id. */
export const together = (items: readonly { id: string }[]): string => items.map(({ id }) => id).sort().join(' ');

/** A step that a file stops which changed since the pack was approved. */
const held = <T extends { ok: boolean }>(pack: ManagerPack, said: T): Extract<T, { ok: true }> => {
  if (said.ok) return said as Extract<T, { ok: true }>;
  throw new ItemChanged('item' in said && typeof said.item === 'string' ? said.item : '', pack.sheet.items);
};

export function usePackSteps(pack: ManagerPack) {
  const client = useTRPCClient().closurePack;
  const { project } = useSession();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const closure = useClosureRefresh();
  // Documents shows the same pack with its state, and its first page.
  const refresh = () => Promise.all([closure(), qc.invalidateQueries(trpc.shelf.pathFilter())]);
  const at = { id: pack.id, version: pack.version };
  const now = async () => {
    const read = await client.get.query({ projectId: project!.id, id: pack.id });
    if (read.view !== 'manager') throw new Error('notFound');
    return read;
  };
  /** Deputy's words arrive while the page is open and move the pack's version, so what was asked is asked once more of the pack as it is then. */
  const onNow = async <T,>(ask: (at: { id: string; version: number }, pack: ManagerPack) => Promise<T>): Promise<T> => {
    try {
      return await ask(at, pack);
    } catch (e) {
      if (errorCode(e) !== 'changedElsewhere') throw e;
      const read = await now();
      if (!read.actions.edit) throw e;
      return ask({ id: read.id, version: read.version }, read);
    }
  };
  const put = (items: readonly PickedItem[], adds: boolean) => (on: { id: string; version: number }, of: ManagerPack) => {
    const others = of.sheet.items.filter((i) => !items.some((x) => x.id === i.id)).map(({ type, id }) => ({ type, id }));
    return client.setItems.mutate({ ...on, items: adds ? [...others, ...items] : others });
  };
  const line = (lineId: string, restore: boolean) => (on: { id: string; version: number }) => client.removeLine.mutate({ ...on, lineId, restore });
  // Where another change came first, the page reads what it is now, for the reader to look at before they try again.
  const said = { onSuccess: refresh, onError: () => void refresh(), meta: { saysWhy: true } } as const;
  const fresh = { mutationFn: () => onNow((on) => client.composeAgain.mutate(on)), ...said };
  return {
    refresh,
    approve: useMutation({ mutationFn: async (includeOnPurpose: boolean) => held(pack, await client.approve.mutate({ ...at, includeOnPurpose })), ...said }),
    reopen: useMutation({ mutationFn: () => client.reopen.mutate(at), ...said }),
    cancel: useMutation({ mutationFn: () => client.cancel.mutate(at), ...said }),
    fresh: useMutation(fresh),
    /** The same, pressed at the note of what has been paid since, so that one that fails says so there. */
    withPaid: useMutation(fresh),
    write: useMutation({ mutationFn: () => client.draftLetter.mutate({ id: pack.id }), ...said }),
    /** `version`: the one it was written over. */
    letter: useMutation({ mutationFn: (of: { language: Locale; sentences: Sentences; version: number }) => client.editLetter.mutate({ id: pack.id, ...of }), ...said }),
    /** `over`: the reasons it takes the place of, as the person saw them, or null where a colleague's have just been shown to them. Asked once more only over those. */
    why: useMutation({
      mutationFn: async ({ reasons, version, over }: { reasons: Reasons; version: number; over: Readonly<Record<string, string>> | null }) => {
        try {
          return await client.sayWhyLate.mutate({ id: pack.id, version, reasons });
        } catch (e) {
          if (errorCode(e) !== 'changedElsewhere' || over === null) throw e;
          const read = await now();
          if (!read.actions.edit || read.sheet.milestones.some((m) => (over[m.id] ?? '') !== (m.lateWhy ?? ''))) throw e;
          return client.sayWhyLate.mutate({ id: read.id, version: read.version, reasons });
        }
      },
      ...said,
    }),
    /** `over`: the day it takes the place of, as the person saw it, or null where a colleague's day has just been shown to them. The client reads this day, so it is asked once more only over that one. */
    answerBy: useMutation({
      mutationFn: async ({ on, version, over }: { on: string; version: number; over: string | null }) => {
        try {
          return await client.setAnswerBy.mutate({ id: pack.id, version, on });
        } catch (e) {
          if (errorCode(e) !== 'changedElsewhere' || over === null) throw e;
          const read = await now();
          if (!read.actions.edit || read.answerBy !== over) throw e;
          return client.setAnswerBy.mutate({ id: read.id, version: read.version, on });
        }
      },
      ...said,
    }),
    files: useChangeOf({ mutationFn: ({ items, adds }: { items: readonly PickedItem[]; adds: boolean }) => onNow(put(items, adds)), ...said }, ({ items }) => together(items)),
    newer: useChangeOf({ mutationFn: (of: { itemId: string; newerId: string }) => onNow((on) => client.useNewerVersion.mutate({ ...on, ...of })), ...said }, ({ itemId }) => itemId),
    line: useMutation({ mutationFn: ({ id, back }: { id: string; back: boolean }) => onNow(line(id, back)), ...said }),
    entry: useMutation({ mutationFn: (entryId: string) => onNow((on) => client.includeEntry.mutate({ ...on, entryId })), ...said }),
    link: useMutation({ mutationFn: async (days: number) => held(pack, await client.makeLink.mutate({ id: pack.id, days })), ...said }),
    stop: useMutation({ mutationFn: (linkId: string) => client.revokeLink.mutate({ linkId }), ...said }),
    markSent: useMutation({ mutationFn: async (how: Sent) => held(pack, await client.markSent.mutate({ ...at, ...how })), ...said }),
    record: useMutation({ mutationFn: (answer: Answer) => client.recordAnswer.mutate({ ...at, ...answer }), ...said }),
    again: useMutation({ mutationFn: () => client.prepareFrom.mutate({ id: pack.id }), ...said }),
    /** The same, made again later from the words that say what was done, on the pack as it is then. */
    later: {
      files: async (items: readonly PickedItem[], adds: boolean) => { const read = await now(); await put(items, adds)({ id: read.id, version: read.version }, read); await refresh(); },
      line: async (id: string, back: boolean) => { const read = await now(); await line(id, back)({ id: read.id, version: read.version }); await refresh(); },
    },
  };
}
export type PackSteps = ReturnType<typeof usePackSteps>;

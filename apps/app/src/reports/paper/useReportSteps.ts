/** What a manager does with one report. Each step is read back from the server before the page shows it, and says itself why it failed. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ShareRole } from '@almodeer/domain';
import { asItStood } from '../../lib/asItStood';
import { useChangeOf } from '../../lib/changeOf';
import { errorCode, useTRPC, useTRPCClient } from '../../lib/trpc';
import { useRefreshReports, type LaidBlock, type ManagedReport } from '../data';
import { useRefreshDelivery } from '../delivery/data';
import type { FigureValue } from '../figures';

type Client = ReturnType<typeof useTRPCClient>;
export type BlockKey = LaidBlock['key'];
export type SprintPart = ManagedReport['parts']['added'][number];
/** With the version whose words they were written over. */
type Words = Omit<Parameters<Client['reports']['editWords']['mutate']>[0], 'id'>;
/** How a draft is set up otherwise: its languages, its days, or the client it is for. */
type SetUp = Omit<Parameters<Client['reports']['setUp']['mutate']>[0], 'id' | 'version'>;
export type Recipient = Parameters<Client['reportDelivery']['markSent']['mutate']>[0]['recipients'][number];

/** Something added to the report, or taken out of it. */
export type Change = { of: 'block'; key: BlockKey } | { of: 'entry'; ids: string[] } | { of: 'custom'; id: string } | { of: 'part'; key: SprintPart };

/** What the links of a reopened report do once it is approved: they show it, or they are stopped with the same press. */
export type LinksThen = NonNullable<Parameters<Client['reports']['approve']['mutate']>[0]['links']>;

/** What became of putting it in the report, or of taking it out, is kept by this. */
export const putOf = (change: Change, adds: boolean) => `${adds ? 'in' : 'out'} ${JSON.stringify(change)}`;

export function useReportSteps(page: ManagedReport) {
  const client = useTRPCClient();
  const qc = useQueryClient();
  const trpc = useTRPC();
  const [reports, delivery] = [useRefreshReports(), useRefreshDelivery()];
  // Documents shows the same report with its state, and its first page.
  const refresh = () => Promise.all([reports(), delivery(), qc.invalidateQueries(trpc.shelf.pathFilter()), qc.invalidateQueries(trpc.archive.pathFilter())]);
  const at = { id: page.id, version: page.version };
  const reread = () => client.reports.get.query({ projectId: page.projectId, id: page.id, locale: 'en' });
  /** What is undone later is undone on the report as it is then. */
  const now = async () => {
    const read = await reread();
    return { id: page.id, version: read.view === 'manager' ? read.version : page.version };
  };
  /** Turns a figure back, and makes the change again. It stands on the page so at once (`stands`), where nothing else of the report was changed since that left it `at`. */
  const turning = (key: string, at: number, stands: ReturnType<typeof asItStood>) => async (value: FigureValue) => {
    const on = await now();
    const { version } = await client.reports.editFigure.mutate({ ...on, key, value });
    if (on.version === at) stands([{ id: page.id, version: (at = version) }]);
    await refresh();
  };
  /**
   * Deputy's words arrive while the page is open and move the report's version, so a change that takes nobody's words away is asked
   * once more of the report as it is then. `still`: what the change takes the place of is as the person saw it.
   */
  const onNow = async <T,>(ask: (on: typeof at) => Promise<T>, still: (read: ManagedReport) => boolean = () => true): Promise<T> => {
    try {
      return await ask(at);
    } catch (e) {
      if (errorCode(e) !== 'changedElsewhere') throw e;
      const read = await reread();
      if (read.view !== 'manager' || !read.actions.edit || !still(read)) throw e;
      return ask({ id: read.id, version: read.version });
    }
  };
  const setUp = (to: SetUp) =>
    onNow(
      (on) => client.reports.setUp.mutate({ ...on, ...to }),
      (read) => (!to.language || read.setUp.language === page.setUp.language) && (!to.partyId || read.setUp.partyId === page.setUp.partyId) && (!to.period || (read.period.from === page.period.from && read.period.to === page.period.to)),
    );
  const set = (on: typeof at, { of, ...what }: Change, adds: boolean) => {
    const put = <T,>(ids: T[]) => ({ add: adds ? ids : [], remove: adds ? [] : ids });
    if (of === 'block') return client.reports.setBlocks.mutate({ ...on, ...put([(what as { key: BlockKey }).key]) });
    if (of === 'entry') return client.reports.setEntries.mutate({ ...on, ...put((what as { ids: string[] }).ids) });
    if (of === 'custom') return client.reports.setCustom.mutate({ ...on, ...put([(what as { id: string }).id]) });
    return client.reports.setParts.mutate({ ...on, ...put([(what as { key: SprintPart }).key]) });
  };
  // Where another change came first, the page reads what it is now, for the reader to look at before they try again.
  const said = { onSuccess: refresh, onError: () => void refresh(), meta: { saysWhy: true } } as const;
  return {
    /** `links`: where one was given before the report was reopened and still opens. */
    approve: useMutation({ mutationFn: (how: { includeOnPurpose: boolean; links?: LinksThen | undefined }) => client.reports.approve.mutate({ ...at, ...how }), ...said }),
    reopen: useMutation({ mutationFn: () => client.reports.reopen.mutate(at), ...said }),
    cancel: useMutation({ mutationFn: () => client.reports.cancel.mutate(at), ...said }),
    fresh: useMutation({ mutationFn: () => onNow((on) => client.reports.composeAgain.mutate(on)), ...said }),
    /** How a draft is set up: its languages, its days, and the client it is for. */
    setUp: useMutation({ mutationFn: setUp, ...said }),
    /** Open again with today's facts, once something in it has changed since it was approved. */
    takeOver: useMutation({ mutationFn: () => client.reports.takeOver.mutate(at), ...said }),
    write: useMutation({ mutationFn: () => client.reports.draftWords.mutate({ id: page.id }), ...said }),
    /** `version`: the one it was written over. */
    words: useMutation({ mutationFn: (words: Words & { version: number }) => client.reports.editWords.mutate({ id: page.id, ...words }), ...said }),
    /** Nothing takes the records' own value back. It gives what turns it back later, and makes it again. */
    figure: useChangeOf(
      {
        mutationFn: async (of: { key: string; value: FigureValue; version: number }) => {
          const stands = asItStood(qc, [page.id]);
          return turning(of.key, (await client.reports.editFigure.mutate({ id: page.id, ...of })).version, stands);
        },
        ...said,
      },
      ({ key }) => key,
    ),
    set: useChangeOf({ mutationFn: ({ change, adds }: { change: Change; adds: boolean }) => onNow((on) => set(on, change, adds)), ...said }, ({ change, adds }) => putOf(change, adds)),
    markSent: useMutation({ mutationFn: (how: { sentOn: string; share: ShareRole[]; recipients: Recipient[] }) => client.reportDelivery.markSent.mutate({ ...at, ...how }), ...said }),
    link: useMutation({ mutationFn: (days: number) => client.reportDelivery.makeLink.mutate({ id: page.id, days }), ...said }),
    stop: useMutation({ mutationFn: (linkId: string) => client.reportDelivery.revokeLink.mutate({ linkId }), ...said }),
    stopAll: useMutation({ mutationFn: async (ids: readonly string[]) => { for (const linkId of ids) await client.reportDelivery.revokeLink.mutate({ linkId }); }, ...said }),
    /** The same, made again later from the words that say what was done. */
    later: {
      set: async (change: Change, adds: boolean) => (await set(await now(), change, adds), await refresh()),
    },
  };
}
export type ReportSteps = ReturnType<typeof useReportSteps>;

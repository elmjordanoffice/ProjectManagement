/**
 * "Report to Qamar Health Cluster": one press makes the report from today's facts and opens it as its reader will see it
 * (docs/reports-and-sponsor.md section 12.2). Nothing is asked first: its days, its language and its parts are the last one's, and
 * each is changed on the paper. A draft that waits is brought up to today and opened, and one approved today opens and says so. Between several clients the press opens a menu.
 */
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { interpolate, isolate, madeWords, reportsPageWords } from '@almodeer/i18n';
import { Go, Menu, NotSaved, Second, useLook } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useGoOn } from '../state/goOn';
import { useSession } from '../state/session';
import { useRefreshReports, type ReportListRow } from './data';
import { reportPage, todaysPage } from './page/hrefs';
import { useReportRefusal } from './page/refusals';

/** The kinds that one press makes. A milestone report asks first which milestone it is about. */
export type NowKind = Exclude<ReportListRow['kind'], 'milestone_closure'>;
export const madeNow = (kind: ReportListRow['kind']): kind is NowKind => kind !== 'milestone_closure';

/** The project's client companies, by name, once they are read. */
export function useClients(asked = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reports.offer.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && asked, select: (offer) => offer.parties }));
}

interface ReportNowProps {
  /** Which report: the client's progress report where nobody says. */
  kind?: NowKind;
  /** The company it is for, where that is known: nobody chooses between clients then. */
  partyId?: string | null;
  /** In place of "Report to Qamar Health Cluster", where the company is named beside it. A report that isn't for a client needs its own. */
  words?: string;
  /** The page's one orange press, or the outlined one. */
  look?: 'go' | 'second';
  small?: boolean;
  arrow?: boolean;
}

export function ReportNow({ kind = 'client_progress', partyId = null, words, look = 'second', small = false, arrow = false }: ReportNowProps) {
  const { locale } = useLook();
  const w = reportsPageWords(locale).now;
  const client = useTRPCClient();
  const router = useRouter();
  const atPress = useGoOn();
  const refresh = useRefreshReports();
  const why = useReportRefusal();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const toClient = kind === 'client_progress';
  const clients = useClients(toClient).data ?? [];
  const make = useMutation({
    mutationFn: (to: string | null) => client.reports.now.mutate({ projectId, kind, language: locale, ...(to ? { partyId: to } : null) }),
    onMutate: atPress,
    onSuccess: ({ id, approved }, _to, goOn) => {
      // First there and then the list: once that is read the report stands where the press was, and nobody would be led to it.
      goOn(() => router.push(approved ? todaysPage(id) : reportPage(id)), madeWords(locale).report);
      return refresh();
    },
    meta: { saysWhy: true },
  });
  const to = toClient ? (clients.find((c) => c.id === partyId) ?? (clients.length === 1 ? clients[0]! : null)) : null;
  // A project with no client has nobody to report to, and until its clients are read there is nothing to say of them.
  if (!project || project.archivedOn || (toClient && !clients.length)) return null;
  const said = words ?? (to ? interpolate(w.to, { client: isolate(to.name) }) : w.toClient);
  const button = (way: { onPress: () => void; opens?: { menu: true; open: boolean } }) => {
    const all = { ...way, landing: 'report-now', waiting: make.isPending };
    return look === 'go' ? (
      <Go arrow={arrow} {...all}>
        {said}
      </Go>
    ) : (
      <Second small={small} {...all}>
        {said}
      </Second>
    );
  };
  return (
    <>
      {toClient && !to ? (
        <Menu label={w.which} groups={[clients.map((c) => ({ words: c.name, record: true, onPress: () => make.mutate(c.id) }))]} button={button} />
      ) : (
        button({ onPress: () => make.mutate(to?.id ?? null) })
      )}
      {make.error ? <NotSaved error={make.error} why={why(make.error)} /> : null}
    </>
  );
}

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
import { useRefreshReports, type ReportRule } from './data';
import { reportPage, todaysPage } from './page/hrefs';
import { useReportRefusal } from './page/refusals';

/** The project's client companies, by name, once they are read. */
export function useClients(asked = true) {
  const trpc = useTRPC();
  const { project } = useSession();
  return useQuery(trpc.reports.offer.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && asked, select: (offer) => offer.parties }));
}

/** Makes a report and opens it. */
function useMake<V>(make: (of: V) => Promise<{ id: string; approved?: boolean }>) {
  const { locale } = useLook();
  const router = useRouter();
  const atPress = useGoOn();
  const refresh = useRefreshReports();
  const why = useReportRefusal();
  const { mutate, isPending, error } = useMutation({
    mutationFn: make,
    onMutate: atPress,
    onSuccess: ({ id, approved }, _of, goOn) => {
      // First there and then the list: once that is read the report stands where the press was, and nobody would be led to it.
      goOn(() => router.push(approved ? todaysPage(id) : reportPage(id)), madeWords(locale).report);
      return refresh();
    },
    onError: () => void refresh(),
    meta: { saysWhy: true },
  });
  return { make: mutate, waiting: isPending, refused: error ? <NotSaved error={error} why={why(error)} /> : null };
}

interface ReportNowProps {
  /** The page's one orange press, or the outlined one. */
  look?: 'go' | 'second';
  small?: boolean;
  arrow?: boolean;
}

/** The client's progress report, from today's facts. */
export function ReportNow({ look = 'second', small = false, arrow = false }: ReportNowProps) {
  const { locale } = useLook();
  const w = reportsPageWords(locale).now;
  const client = useTRPCClient();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const clients = useClients().data ?? [];
  const { make, waiting, refused } = useMake((partyId: string) => client.reports.now.mutate({ projectId, kind: 'client_progress', language: locale, partyId }));
  // A project with no client has nobody to report to, and until its clients are read there is nothing to say of them.
  if (!project || project.archivedOn || !clients.length) return null;
  const only = clients.length === 1 ? clients[0]! : null;
  const said = only ? interpolate(w.to, { client: isolate(only.name) }) : w.toClient;
  const button = (way: { onPress: () => void; opens?: { menu: true; open: boolean } }) => {
    const all = { ...way, landing: 'report-now', waiting };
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
      {only ? button({ onPress: () => make(only.id) }) : <Menu label={w.which} groups={[clients.map((c) => ({ words: c.name, record: true, onPress: () => make(c.id) }))]} button={button} />}
      {refused}
    </>
  );
}

/** "Prepare it now" beside a day that a rule owes a report on: the report of that day, so that the rule makes no other. */
export function PrepareNow({ rule, on }: { rule: ReportRule; on: string }) {
  const client = useTRPCClient();
  const projectId = useSession().project?.id ?? '';
  const { go } = reportsPageWords(useLook().locale);
  const { make, waiting, refused } = useMake<void>(() => client.reports.prepare.mutate({ projectId, ruleId: rule.id, on }));
  return (
    <>
      <Go arrow landing="report-now" waiting={waiting} onPress={() => make()}>
        {go.prepareNow}
      </Go>
      {refused}
    </>
  );
}

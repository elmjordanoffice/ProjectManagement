/** What a contract that is being read is made of, put together from the server's own answers. The sheet is there as soon as its words are; what stands beside them comes after. */
import { useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { sumWords } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useManages } from '../../living/data';
import { moneyWords } from '../../living/words';
import { askQuestion, type AskedQuestion } from '../../matters/questions';
import { markContractOpened } from '../../overview/contractOpened';
import { useSession } from '../../state/session';
import { milestoneOf } from '../terms';
import { settledPoints, useContract } from '../useContract';
import { besideClauses, isKept, isOpen, type BesideClause } from './beside';

const NOTHING: ReadonlyMap<string, BesideClause> = new Map();

export function usePaperDocument(documentId: string) {
  const trpc = useTRPC();
  const { me } = useSession();
  const document = useQuery(
    trpc.projects.document.queryOptions({ documentId }, { refetchInterval: (q) => (q.state.data?.status === 'uploaded' || q.state.data?.status === 'parsing' ? 2000 : false) }),
  );
  // Once someone has the contract's words in front of them, Start stops offering to read it.
  const shown = document.data?.kind === 'contract' && document.data.access === 'content' ? document.data.id : null;
  useEffect(() => {
    if (shown) markContractOpened(me.user.id, shown);
  }, [shown, me.user.id]);
  return document;
}

/** What was read from this file, for the managers. Null for whoever only reads the file. */
export function useBeside(document: NonNullable<ReturnType<typeof usePaperDocument>['data']>) {
  const { locale } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  const projectId = project?.id ?? '';
  const on = { enabled: !!project && manages };
  const contract = useContract();
  const items = useQuery(trpc.reading.items.queryOptions({ projectId }, on));
  const findings = useQuery(trpc.reading.findings.queryOptions({ projectId }, on));
  const questions = useQuery(trpc.reading.questions.queryOptions({ projectId }, on));
  const { data } = contract;

  const asked = useMemo<AskedQuestion[]>(() => {
    if (!data) return [];
    const rows = Object.values(data.dates.groups).flat();
    const nameOf = (taskId: string) => rows.flatMap((r) => milestoneOf(r) ?? []).find((t) => t.id === taskId)?.name ?? null;
    return data.questions.questions.map((q) => askQuestion(locale, data.dates.today, q, { missing: data.view.missing, nameOf }));
  }, [data, locale]);

  const beside = useMemo(() => {
    if (!data || !items.data || !findings.data || !questions.data) return NOTHING;
    const { setup } = data.setup;
    const found = data.proposal?.fees[0];
    const fee = setup?.fee?.quote
      ? { passageId: setup.fee.quote.passageId, quote: setup.fee.quote.quote, sum: sumWords(locale, setup.fee.minor, setup.fee.digits, setup.fee.currency), confirmed: true }
      : found && !setup
        ? { passageId: found.passageId, quote: found.quote, sum: moneyWords(locale, found.amount, found.currency), confirmed: false }
        : null;
    return besideClauses({ document, facts: items.data, asked, settled: settledPoints(questions.data, findings.data), undated: data.view.undated, fee });
  }, [data, items.data, findings.data, questions.data, document, asked, locale]);

  const counts = useMemo(() => {
    const facts = new Map([...beside.values()].flatMap((b) => b.facts.map(({ fact }) => [fact.id, fact] as const)));
    const all = [...beside.values()];
    return {
      confirmed: [...facts.values()].filter(isKept).length,
      toCheck: [...facts.values()].filter(isOpen).length,
      toSettle: all.reduce((n, b) => n + b.points.length, 0),
      settled: all.reduce((n, b) => n + b.settled.length, 0),
    };
  }, [beside]);

  const failed = contract.failed ?? [items, findings, questions].map((q) => (q.isError && !q.data ? { error: q.error, retry: () => void q.refetch() } : null)).find(Boolean) ?? null;
  return {
    manages,
    today: data?.dates.today ?? null,
    data,
    asked,
    facts: items.data,
    beside,
    counts,
    failed: manages ? failed : null,
    ready: !manages || (!!data && !!items.data && !!findings.data && !!questions.data),
    clauses: contract.clauses,
  };
}

export type Beside = ReturnType<typeof useBeside>;

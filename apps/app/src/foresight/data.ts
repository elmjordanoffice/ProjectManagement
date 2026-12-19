/**
 * Not heard yet and the private review, as the app reads them (docs/foresight.md sections 8 and 9).
 * Not heard yet is asked for by the managers only, and the private reviews by their holder only: for
 * anyone else nothing is asked, so no one learns from a refusal that either exists.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate, interpolate, type Locale, type Messages } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { freshen } from '../lib/freshen';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';

export type NotHeardLine = AppRouterOutputs['notHeard']['list']['lines'][number];
export type PrivateReview = AppRouterOutputs['privateReview']['get'];
export type ReviewSummary = AppRouterOutputs['privateReview']['list'][number];

/** The managers' lines; nothing is asked for anyone else, nor on an archived project. */
export function useNotHeard() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const managing = projectRole === 'manager' || projectRole === 'co_manager';
  const query = useQuery(trpc.notHeard.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && managing && !project.archivedOn }));
  return { managing: managing && !project?.archivedOn, query };
}

/** The asks for word on the person's own commitments, read beside them. */
export function useMyWordRequests() {
  const trpc = useTRPC();
  const { project, projectRole } = useSession();
  const owns = projectRole !== null && projectRole !== 'observer' && projectRole !== 'sponsor';
  return useQuery(trpc.notHeard.mine.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && owns && !project.archivedOn }));
}

/** Answers and asks, each reading the lines again once kept. */
export function useNotHeardActions() {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { project } = useSession();
  const refresh = () => freshen(qc, [trpc.notHeard.pathFilter()]);
  return {
    answer: useMutation({
      mutationFn: (v: { key: string; answer: 'heard' | 'not_needed'; note: string }) => client.notHeard.answer.mutate({ projectId: project!.id, ...v }),
      onSuccess: refresh,
    }),
    ask: useMutation({ mutationFn: (key: string) => client.notHeard.askForWord.mutate({ projectId: project!.id, key }), onSuccess: refresh }),
  };
}

/**
 * The project manager's reviews, prepared once when they open Today (as people prompts are), and
 * listed for them alone. No one else asks.
 */
export function usePrivateReviews(prepare: boolean) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const { project, projectRole } = useSession();
  const pm = projectRole === 'manager';
  const asked = useRef<string | null>(null);
  const [preparedFor, setPreparedFor] = useState<string | null>(null);
  useEffect(() => {
    if (!project || !pm || !prepare || project.archivedOn || asked.current === project.id) return;
    asked.current = project.id;
    client.privateReview.prepare
      .mutate({ projectId: project.id })
      // The list may already be on its way from "Your private reviews", read before the reviews were made.
      .then(() => freshen(qc, [trpc.privateReview.list.pathFilter()]))
      .catch(() => undefined)
      .finally(() => setPreparedFor(project.id));
  }, [project, pm, prepare, client, qc, trpc]);
  const ready = !prepare || !pm || preparedFor === project?.id || !!project?.archivedOn;
  // A project manager who has since left the role still reads the reviews they hold: the list is theirs whatever their role.
  return useQuery(trpc.privateReview.list.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project && ready }));
}

const long = (locale: Locale, on: string) => formatDate(locale, on, 'long');

/** A document a reply is awaited on, named as the project names it. */
function documentName(m: Messages, locale: Locale, l: NotHeardLine): string {
  const w = m.notHeard.documents;
  if (l.documentKind === 'payment_request') return interpolate(w.payment_request, { number: l.sequence ?? '' });
  if (l.documentKind === 'change_request') return interpolate(w.change_request, { number: l.sequence ?? '' });
  return interpolate(w.question, { title: l.name });
}

/** The first letter lowered, for a duty set inside an English sentence; Arabic has no case. */
const lowerFirst = (locale: Locale, s: string) => (locale === 'en' && s.length > 1 && s[1] !== s[1]!.toUpperCase() ? s[0]!.toLowerCase() + s.slice(1) : s);

/** A record's name set inside a sentence, without the full stop it may end with. */
const inSentence = (name: string) => name.replace(/[.。]\s*$/, '');

/** A clause named as the contract names it: "clause 5.2", or as the record holds it when it already says so. */
const clauseName = (m: Messages, clause: string) => (/^[0-9A-Z]{1,3}(\.[0-9]+)*$/.test(clause) ? interpolate(m.notHeard.clause, { clause }) : clause);

/** A line's sentence: a record and the date of the last word on it, never a person. `under` drops the party's name below its own line. */
export function lineSentence(m: Messages, locale: Locale, l: NotHeardLine, under: boolean): string {
  const w = m.notHeard.lines;
  const party = l.party?.name ?? m.notHeard.theParty;
  switch (l.kind) {
    case 'commitment': {
      const due = long(locale, l.neededOn);
      if (under) return l.lastWordOn ? interpolate(w.commitmentUnder, { date: long(locale, l.lastWordOn), due }) : interpolate(w.commitmentUnderNever, { due });
      return l.lastWordOn ? interpolate(w.commitment, { task: l.name, date: long(locale, l.lastWordOn), due }) : interpolate(w.commitmentNever, { task: l.name, due });
    }
    case 'party':
      return l.lastWordOn ? interpolate(w.party, { party, date: long(locale, l.lastWordOn) }) : interpolate(w.partyNever, { party });
    case 'review': {
      const first = under ? interpolate(w.reviewUnder, { deliverable: l.name, date: long(locale, l.neededOn) }) : interpolate(w.review, { party, deliverable: l.name, date: long(locale, l.neededOn) });
      return l.silenceAccepts && l.clause ? `${first} ${interpolate(w.reviewSilence, { clause: clauseName(m, l.clause) })}` : first;
    }
    case 'reply':
      return interpolate(w.reply, { document: documentName(m, locale, l), date: long(locale, l.sentOn ?? l.neededOn) });
    case 'dependency':
      return interpolate(w.dependency, { dependency: inSentence(l.name), date: long(locale, l.neededOn), last: long(locale, l.lastWordOn ?? l.neededOn) });
    case 'duty':
      // Beneath its party's line, under its own name: the party and the duty are already said.
      if (under) return l.clause ? interpolate(w.dutyUnder, { clause: clauseName(m, l.clause), date: long(locale, l.neededOn) }) : interpolate(w.dutyUnderNoClause, { date: long(locale, l.neededOn) });
      return l.clause
        ? interpolate(w.duty, { clause: clauseName(m, l.clause), party, duty: lowerFirst(locale, inSentence(l.name)), date: long(locale, l.neededOn) })
        : interpolate(w.dutyNoClause, { party, duty: lowerFirst(locale, inSentence(l.name)), date: long(locale, l.neededOn) });
    case 'risk':
      return interpolate(w.risk, { risk: inSentence(l.name), date: long(locale, l.neededOn) });
  }
}

/** Where a line stands after an ask, in words; null when it has not been asked about. */
export function askedText(m: Messages, locale: Locale, l: NotHeardLine): string | null {
  if (!l.asked) return null;
  return 'on' in l.asked ? interpolate(m.notHeard.asked, { date: long(locale, l.asked.on) }) : interpolate(m.notHeard.prepared, { date: long(locale, l.asked.prepared) });
}

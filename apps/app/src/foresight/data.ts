/**
 * Not heard yet and the private review, as the app reads them (docs/foresight.md sections 8 and 9).
 * Not heard yet is asked for by the managers only, and the private reviews by their holder only: for
 * anyone else nothing is asked, so no one learns from a refusal that either exists.
 */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatDate, interpolate, isolate, type Locale, type Messages } from '@almodeer/i18n';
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

/** A record's name set inside a sentence, without the full stop it may end with. */
const inSentence = (name: string) => name.replace(/[.。]\s*$/, '');

/** A clause named as the contract names it: "clause 5.2", or as the record holds it when it already says so. */
const clauseName = (m: Messages, clause: string) => (/^[0-9A-Z]{1,3}(\.[0-9]+)*$/.test(clause) ? interpolate(m.notHeard.clause, { clause }) : clause);

/**
 * A line in words (docs/foresight.md section 8.2): its record's name, said once as its title, then
 * what has not been heard, with the date it is needed by; never a person. A party's line is its
 * sentence alone, its party named in it. `under` drops the party from a line beneath its party's own.
 * `overdue` is whether the date it was needed by has passed, said beside it in words.
 */
export function lineWords(m: Messages, locale: Locale, l: NotHeardLine, under: boolean, today: string): { title: string | null; sentence: string; overdue: boolean } {
  const w = m.notHeard.lines;
  // A party's name in another script keeps its own direction inside the sentence (UX-49).
  const party = l.party ? (locale === 'ar' ? isolate(l.party.name) : l.party.name) : m.notHeard.theParty;
  const overdue = l.neededOn < today;
  const named = (sentence: string, title: string = inSentence(l.name)) => ({ title, sentence, overdue });
  switch (l.kind) {
    case 'commitment': {
      const due = long(locale, l.neededOn);
      return named(l.lastWordOn ? interpolate(w.commitment, { date: long(locale, l.lastWordOn), due }) : interpolate(w.commitmentNever, { due }), l.name);
    }
    case 'party': {
      const needed = long(locale, l.neededOn);
      return { title: null, sentence: l.lastWordOn ? interpolate(w.party, { party, date: long(locale, l.lastWordOn), needed }) : interpolate(w.partyNever, { party, needed }), overdue };
    }
    case 'review': {
      const first = under ? interpolate(w.reviewUnder, { date: long(locale, l.neededOn) }) : interpolate(w.review, { party, date: long(locale, l.neededOn) });
      return named(l.silenceAccepts && l.clause ? `${first} ${interpolate(w.reviewSilence, { clause: clauseName(m, l.clause) })}` : first, l.name);
    }
    case 'reply':
      return named(interpolate(w.reply, { date: long(locale, l.sentOn ?? l.neededOn), needed: long(locale, l.neededOn) }), documentName(m, locale, l));
    case 'dependency':
      return named(interpolate(w.dependency, { date: long(locale, l.neededOn), last: long(locale, l.lastWordOn ?? l.neededOn) }));
    case 'duty':
      // Beneath its party's line the party is already said.
      if (under) return named(l.clause ? interpolate(w.dutyUnder, { clause: clauseName(m, l.clause), date: long(locale, l.neededOn) }) : interpolate(w.dutyUnderNoClause, { date: long(locale, l.neededOn) }));
      return named(
        l.clause ? interpolate(w.duty, { clause: clauseName(m, l.clause), party, date: long(locale, l.neededOn) }) : interpolate(w.dutyNoClause, { party, date: long(locale, l.neededOn) }),
      );
    case 'risk':
      return named(interpolate(w.risk, { date: long(locale, l.neededOn) }));
  }
}

/** A line read whole, its name and its sentence, as a screen reader or the "We heard" sheet reads it. */
export function lineText(m: Messages, locale: Locale, l: NotHeardLine, under: boolean, today: string): string {
  const words = lineWords(m, locale, l, under, today);
  const title = words.title && !/[.?!؟。]["”»]?$/.test(words.title) ? `${words.title}.` : words.title;
  return [title, words.sentence].filter(Boolean).join(' ');
}

/** Where a line stands after an ask, in words; null when it has not been asked about. */
export function askedText(m: Messages, locale: Locale, l: NotHeardLine): string | null {
  if (!l.asked) return null;
  return 'on' in l.asked ? interpolate(m.notHeard.asked, { date: long(locale, l.asked.on) }) : interpolate(m.notHeard.prepared, { date: long(locale, l.asked.prepared) });
}

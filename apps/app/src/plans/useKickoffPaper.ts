/** One of the two papers for the kick-off, with what is being typed in it, and everything that can be done with it. */
import { useMemo, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { SectionValue } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { useLook } from '../kit';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { isRunning, planErrorText, type KickoffDrafts, type KickoffState } from './data';
import { contentWith, keptOf, lacks, tidySlides, type Content, type Kept } from './kickoffContent';
import { useRefreshPlans } from './usePlansPage';
import { useDraftName } from '../drafts/useDraft';
import { keepUnsaved, useWriting, type Writing } from './useWriting';
import { planWriter, type PlanWriter } from './writer';

export type KickoffPages = Extract<KickoffState, { visible: true }>;
export type KickoffDraft = KickoffDrafts[number];
export type Draft = NonNullable<KickoffDraft['draft']>;
export type KickoffKind = KickoffDraft['kind'];

const contentOf = ({ outline, email }: Draft): Content => (email ? { outline: null, email } : { outline: outline!, email: null });

export interface KickoffDesk extends Writing {
  kind: KickoffKind;
  draft: Draft;
  of: Content;
  language: 'en' | 'ar';
  /** Its words, with what is being typed. */
  kept: Kept;
  /** Sent, being written anew, or the project is archived: nothing in it changes. */
  editable: boolean;
  /** What stops it from being kept as it stands. */
  lacks: 'slide' | 'email' | null;
  at: PlanWriter['at'];
  write: (section: string, value: SectionValue) => void;
  keep: PlanWriter['keep'];
  rowVersion: () => number;
}

/** Something is still missing, so nothing was sent to the server. */
class Unfit extends Error {}

export function useKickoffDesk({ kind, draft, run }: KickoffDraft & { draft: Draft }): KickoffDesk {
  const client = useTRPCClient();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const refresh = useRefreshPlans();
  const latest = useRef({ refresh, draft });
  latest.current = { refresh, draft };
  const place = useDraftName('kickoffWords', kind);
  const writer = useMemo(() => {
    // The server keeps a paper as a whole, so each save has the other words as they were last kept.
    let known: { of: Content; kept: Kept } | null = null;
    const now = () => (known ??= { of: contentOf(latest.current.draft), kept: keptOf(contentOf(latest.current.draft)) });
    return planWriter({
      save: async (section, value, rowVersion) => {
        const { of, kept } = now();
        const next = { ...kept, [section]: value };
        if (lacks(of, next)) throw new Unfit();
        const saved = await client.kickoff.edit.mutate({ projectId, kind, rowVersion, content: contentWith(of, next) });
        known = { of, kept: next };
        return saved.rowVersion;
      },
      load: async () => {
        const state = await client.kickoff.state.query({ projectId });
        const found = state.visible ? state.drafts.find((d) => d.kind === kind)?.draft : null;
        if (!found) throw new Error('notFound');
        const of = contentOf(found);
        known = { of, kept: keptOf(of) };
        return { rowVersion: found.rowVersion, sections: known.kept };
      },
      tidy: kind === 'kickoff_outline' ? tidySlides : undefined,
      changed: (error) => errorCode(error) === 'changedElsewhere',
      onSaved: () => {
        known = null;
        void latest.current.refresh();
      },
      onUnsaved: keepUnsaved(place),
    });
  }, [client, projectId, kind, place]);
  const of = useMemo(() => contentOf(draft), [draft]);
  const given = useMemo(() => ({ rowVersion: draft.rowVersion, sections: keptOf(of) }), [draft.rowVersion, of]);
  const editable = !draft.sentOn && !isRunning(run?.status) && !project?.archivedOn;
  const { written, flush } = useWriting(writer, given, { place, may: editable });
  const kept = useMemo(() => (editable ? { ...given.sections, ...written.mine } : given.sections), [editable, given, written.mine]);
  return {
    kind,
    draft,
    of,
    language: (of.email ?? of.outline).language,
    kept,
    editable,
    lacks: editable ? lacks(of, kept) : null,
    written,
    flush,
    at: writer.at,
    write: writer.write,
    keep: writer.keep,
    rowVersion: () => writer.rowVersion() ?? draft.rowVersion,
  };
}

/** Having them written, and saying that the email went. */
export function useKickoffChanges() {
  const { m } = useLook();
  const client = useTRPCClient();
  const { project } = useSession();
  const projectId = project?.id ?? '';
  const refresh = useRefreshPlans();
  const settled = { onSettled: () => refresh(), meta: { saysWhy: true } };
  const have = useMutation({
    /** `language`: another one than the charter's. */
    mutationFn: async ({ kinds, language }: { kinds: readonly KickoffKind[]; language?: Locale }) => {
      for (const kind of kinds) await client.kickoff.draft.mutate({ projectId, kind, language });
    },
    ...settled,
  });
  const sent = useMutation({ mutationFn: (rowVersion: number) => client.kickoff.markSent.mutate({ projectId, rowVersion }), ...settled });
  return { have, sent, why: (error: unknown) => planErrorText(m, error) };
}
export type KickoffChanges = ReturnType<typeof useKickoffChanges>;

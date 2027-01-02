/**
 * What the Documents page reads, put together from the server's own answers: every file with its state and its day, the
 * first words and the pictures its covers are drawn from, how far their reading is, what the contract names and nobody has
 * added, and, once a project closes, what the archive still asks for.
 */
import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { readingOf } from '@almodeer/i18n';
import { fileUrl, useArchiveCheck, useArchiveItems, useThumbnails } from '../archive/data';
import { useClosureList } from '../closure/data';
import { canRead, unwritten } from '../contract/reading';
import { useLook } from '../kit';
import type { CoverOf } from '../kit/sheet';
import { useTRPC } from '../lib/trpc';
import { useManages } from '../living/data';
import { useDocuments, useReadingState } from '../screens/hooks';
import { useSession } from '../state/session';
import { lostOf } from '../ui/untilHere';
import { changeCode, heldOf, plainCover, type FirstWords, type Held } from './held';

export type MissingFile = AppRouterOutputs['contractPage']['missing'][number];
export type SourceFile = AppRouterOutputs['projects']['documents'][number];

/** What the page says first: the one thing the project's files need, or that they need nothing. */
export type Asks =
  | { is: 'none' }
  /** `sent`: how many more stand in the conversation, or that all of them do. */
  | { is: 'open'; n: number; sent: number | 'all' }
  | { is: 'contract' }
  | { is: 'missing'; files: readonly MissingFile[] }
  | { is: 'unread'; files: readonly Held[] }
  | { is: 'unsigned'; file: Held; code: string }
  | { is: 'full'; n: number }
  | { is: 'reading' }
  | { is: 'here' };

export interface Shelved {
  /** What the archive holds, which is what is counted. */
  files: Held[];
  /** The files sent in the project's conversation, for whoever reads it. One that was kept in the archive is among `files` alone. */
  talk: Held[];
  /** The contract and what came with it, the contract first. */
  sources: { file: Held; of: SourceFile }[];
  asks: Asks;
  /** What the contract names and nobody has added. */
  missing: readonly MissingFile[];
  reading: boolean;
  canRead: boolean;
  /** Its answers are written by hand, and none is for the files that are here. */
  unwritten: boolean;
  today: string;
  archived: boolean;
  parties: { id: string; name: string }[];
  tags: { project: string[]; organisation: string[] };
  /** The first page of a file, and its stored picture where it has one. */
  cover: (f: Held) => { of: CoverOf; picture: string | null };
  /** How far a source's reading is. */
  readingOf: (f: Held) => string | null;
  /** What was read from them, for the managers. */
  read: { toCheck: number; confirmed: number; toSettle: number } | null;
  /** Once the project closes: how the archive check stands, and what its pack holds. */
  before: { met: number; total: number; pack: { id: string; files: number } | null } | null;
  /** Whom a file is asked for at the client: their first named person there, and the client's name. */
  person: { name: string; client: string } | null;
}

export function useShelf() {
  const { locale, m } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const manages = useManages();
  const projectId = project?.id ?? '';
  const archived = !!project?.archivedOn;
  const closing = archived || project?.phase === 'closing';
  const items = useArchiveItems();
  const documents = useDocuments();
  const covers = useQuery(trpc.shelf.covers.queryOptions({ projectId }, { enabled: !!project }));
  const pictures = useThumbnails();
  const on = { enabled: !!project && manages };
  const state = useReadingState();
  const missing = useQuery(trpc.contractPage.missing.queryOptions({ projectId }, on));
  const questions = useQuery(trpc.matters.questions.queryOptions({ projectId }, on));
  // While a project closes, what the archive still lacks decides what the page asks for.
  const lacks = closing && manages;
  const check = useArchiveCheck(lacks);
  const packs = useClosureList();

  // A cover that isn't here yet leaves the page's shape as it is; only the files themselves are waited for.
  const main = [items, documents, covers, ...(manages ? [missing, state] : []), ...(lacks ? [check, packs] : [])] as const;
  const failed = main.find((q) => q.isError && !q.data);
  const data = useMemo<Shelved | null>(() => {
    if (!items.data || !documents.data || !covers.data || (manages && (!missing.data || !state.data))) return null;
    if (lacks && (!check.data || !packs.data)) return null;
    const words = covers.data.covers as Record<string, FirstWords | undefined>;
    const files = items.data.items.map((i) => heldOf(locale, m, i, words[i.id]));
    const talk = items.data.conversationFiles.map((i) => heldOf(locale, m, i));
    const sourceOf = new Map(documents.data.map((d) => [d.id, d]));
    const sources = files
      .flatMap((file) => (file.item.type === 'source' && sourceOf.has(file.id) ? [{ file, of: sourceOf.get(file.id)! }] : []))
      .sort((a, b) => Number(b.of.kind === 'contract') - Number(a.of.kind === 'contract') || a.file.on.localeCompare(b.file.on) || a.file.name.localeCompare(b.file.name));
    const running = state.data?.run?.status === 'queued' || state.data?.run?.status === 'running';
    const waiting = documents.data.some((d) => d.status === 'uploaded' || d.status === 'parsing');
    const reads = !!state.data && canRead(state.data);
    // Where Deputy isn't set up, a person goes through the dates, and nothing is left to read once something was kept from them.
    const byHand = !reads && documents.data.some((d) => d.facts.total > 0);
    const unread = byHand ? [] : sources.filter(({ of }) => of.status === 'parsed' && of.access === 'content' && !of.readOn).map(({ file }) => file);
    const gap = lacks ? check.data?.lines.find((l) => l.check === 'signed_copy_missing' && l.state === 'gap')?.items[0] : undefined;
    const unsigned = gap ? files.find((f) => f.id === gap.id) : undefined;
    const named = missing.data ?? [];
    const toRead = running || waiting ? [] : unread;
    // Everything else here rests on what the contract says, so it is read before anyone looks for what it names.
    const contractFirst = reads && toRead.some((f) => sourceOf.get(f.id)?.kind === 'contract');
    const shared = files.filter((f) => f.shared).length;
    const asks: Asks = !files.length && !talk.length
      ? { is: 'none' }
      : !manages
        ? { is: 'open', ...(shared || !talk.length ? { n: shared, sent: talk.length } : { n: talk.length, sent: 'all' }) }
        : !documents.data.some((d) => d.kind === 'contract')
          ? { is: 'contract' }
          : unsigned
            ? { is: 'unsigned', file: unsigned, code: unsigned.item.subKind === 'change_request' ? changeCode(unsigned.item.label) : unsigned.name }
            : named.length && !contractFirst
              ? { is: 'missing', files: named }
              : toRead.length
                ? { is: 'unread', files: toRead }
                : closing
                  ? { is: 'full', n: files.length }
                  : (running || waiting) && !state.data?.stands
                    ? { is: 'reading' }
                    : { is: 'here' };
    const pack = packs.data?.packs[0];
    const facts = documents.data.reduce((n, d) => ({ total: n.total + d.facts.total, confirmed: n.confirmed + d.facts.confirmed }), { total: 0, confirmed: 0 });
    const counts = state.data?.counts;
    const signer = questions.data?.for;
    return {
      files,
      talk,
      sources,
      asks,
      missing: named,
      reading: running || waiting,
      canRead: reads,
      unwritten: !!state.data && unwritten(state.data),
      today: covers.data.today,
      archived,
      parties: items.data.parties,
      tags: { project: [...new Set(files.flatMap((f) => f.item.tags))], organisation: items.data.orgTags },
      cover: (f) => ({ of: words[f.id] ?? plainCover(locale, f), picture: pictures.data?.[f.id] ? fileUrl(pictures.data[f.id]!) : null }),
      readingOf: (f) => {
        const d = sourceOf.get(f.id);
        if (!d) return null;
        return readingOf(locale, { status: d.status, shared: d.access === 'content', reading: manages ? { now: running, read: !!d.readOn, toCheck: Math.max(0, d.facts.total - d.facts.confirmed), confirmed: d.facts.confirmed } : null })?.words ?? null;
      },
      read: manages && facts.total ? { toCheck: counts?.proposed ?? 0, confirmed: facts.confirmed, toSettle: questions.data?.questions.length ?? 0 } : null,
      before: lacks && check.data ? { met: check.data.summary.met, total: check.data.summary.total, pack: pack ? { id: pack.id, files: pack.items } : null } : null,
      person: signer ? { name: signer.person?.name ?? '', client: signer.partyName ?? '' } : null,
    };
  }, [items.data, documents.data, covers.data, pictures.data, missing.data, questions.data, state.data, check.data, packs.data, manages, archived, closing, lacks, locale, m]);

  return { manages, data, lost: lostOf(questions), failed: failed ? { error: failed.error, retry: () => main.forEach((q) => void (q.isError && q.refetch())) } : null };
}

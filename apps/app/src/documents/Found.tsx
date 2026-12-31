/**
 * What the project's files hold of the words that were typed: first the files that are called so, then what they say. A file
 * whose words can be read answers with the sentence, and the contract's with its clause; a paper we wrote with the line it
 * stands in; any other file by its name and what is said of it.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { clausePlace, documentsPageWords, isolate, pluralise, saysLine } from '@almodeer/i18n';
import { Act, Acts, Loading, NotLoaded, useFound, useLook, Words, type Press } from '../kit';
import { Speaks } from '../kit/look';
import { Cover, FiledRow, placesOf } from '../kit/sheet';
import { clauseHref } from '../contract/clauses';
import { useTRPC } from '../lib/trpc';
import { useSearchEverywhere } from '../shell/everywhere';
import { useSession } from '../state/session';
import { web } from '../ui/web';
import { named, type Held } from './held';
import type { Shelved } from './useShelf';

const LEAST = 2;

function useSettled(words: string): string {
  const [now, setNow] = useState(words);
  useEffect(() => {
    const wait = setTimeout(() => setNow(words), 200);
    return () => clearTimeout(wait);
  }, [words]);
  return now;
}

export function Found({ words, of, files, open, onClear }: { words: string; of: Shelved; files: readonly Held[]; open: (f: Held) => Press | null; onClear: () => void }) {
  const { c, locale } = useLook();
  const w = documentsPageWords(locale);
  const trpc = useTRPC();
  const { project } = useSession();
  const everywhere = useSearchEverywhere();
  const typed = words.trim();
  const term = useSettled(typed);
  const search = useQuery(trpc.search.find.queryOptions({ projectId: project?.id ?? '', query: term }, { enabled: !!project && term.length >= LEAST }));
  const byId = new Map(files.map((f) => [f.id, f]));
  const hits = search.data?.hits ?? [];
  // Search also finds words like these; here a sentence is shown only where it holds the word.
  const said = hits.flatMap((h) => (h.kind === 'passage' && byId.has(h.documentId) && placesOf(h.text, term).length ? [{ ...h, file: byId.get(h.documentId)! }] : []));
  const wrote = hits.flatMap((h) => (h.kind === 'document' && byId.has(h.id) && placesOf(h.snippet, term).length ? [{ ...h, file: byId.get(h.id)! }] : []));
  const byName = named(files, term);
  const places = said.reduce((n, h) => n + placesOf(h.text, term).length, 0);
  const none = !search.isFetching && !said.length && !wrote.length && !byName.length;
  const titles = {
    named: byName.length ? pluralise(locale, w.found.named, byName.length, { word: isolate(term) }) : null,
    said: said.length ? saysLine(locale, term, new Set(said.map((h) => h.file.id)).size, places, said.every((h) => h.file.item.type === 'source')) : null,
    wrote: wrote.length ? pluralise(locale, w.found.records, wrote.length, { word: isolate(term) }) : null,
  };
  const nothing = w.found.none.replace('{word}', isolate(term));
  useFound(term, search.isFetching || search.isError ? null : Object.values(titles).filter(Boolean).join('. ') || nothing, '');
  const row = (key: string, i: number, body: React.ReactNode) => (
    <View key={key} role="listitem" style={i ? { borderTopWidth: 1, borderTopColor: c.hair } : null}>
      {body}
    </View>
  );
  const part = (title: string | null, rows: React.ReactNode[]) =>
    title ? (
      <View>
        <Words as="name" heading={2} style={{ marginBottom: 2 }}>
          {title}
        </Words>
        <View role="list">{rows}</View>
      </View>
    ) : null;
  const cover = (f: Held) => () => <Cover {...of.cover(f)} photo={f.photo} width={56} />;
  return (
    <View aria-busy={search.isFetching} style={{ marginTop: 28, gap: 32 }}>
      {/* A file that is called what was typed is what most people look for, so the names stand before the sentences. */}
      {part(
        titles.named,
        byName.map((f, i) => row(f.id, i, <FiledRow cover={cover(f)} name={f.name} record={f.record} notes={[f.what]} to={open(f)} />)),
      )}
      {part(
        titles.said,
        said.map((h, i) =>
          row(
            h.id,
            i,
            <FiledRow high={96} cover={cover(h.file)} name={h.file.name} record notes={[]} to={{ href: clauseHref({ documentId: h.documentId, passageId: h.id, quote: '' }) }}>
              <Sentence text={h.text} term={term} />
              <Place of={h} />
            </FiledRow>,
          ),
        ),
      )}
      {part(
        titles.wrote,
        wrote.map((h, i) =>
          row(
            h.id,
            i,
            <FiledRow cover={cover(h.file)} name={h.file.name} record={h.file.record} notes={[]} to={open(h.file)}>
              <Sentence text={h.snippet} term={term} />
            </FiledRow>,
          ),
        ),
      )}
      {search.isError && !search.data ? <NotLoaded error={search.error} onRetry={() => void search.refetch()} /> : null}
      {!none || search.isError ? null : <Words as="name" heading={2}>{nothing}</Words>}
      {search.isFetching && !said.length && !wrote.length && !byName.length ? <Loading blocks={[{ kind: 'rows', count: 3 }]} /> : null}
      <Acts>
        {everywhere ? <Act onPress={() => everywhere(typed)}>{w.found.every}</Act> : null}
        <Act onPress={onClear}>{w.find.clear}</Act>
      </Acts>
    </View>
  );
}

/** Its clause, or the annex it is in. Any other file is named above its sentence already. */
function Place({ of }: { of: { clauseRef: string | null; documentTitle: string } }) {
  const { locale } = useLook();
  const place = clausePlace(locale, of.clauseRef, of.documentTitle);
  return place ? (
    <Words as="note" tone="mute">
      {place}
    </Words>
  ) : null;
}

/** A sentence in its own language, with the word that was looked for marked in it. */
function Sentence({ text, term }: { text: string; term: string }) {
  const { c } = useLook();
  const hits = placesOf(text, term);
  // Enough of a long clause to see the word in its place.
  const from = Math.max(0, (hits[0]?.start ?? 0) - 110);
  const start = from ? text.indexOf(' ', from) + 1 : 0;
  const parts: { words: string; on: boolean }[] = [];
  let at = start;
  for (const hit of hits.filter((h) => h.start < start + 260)) {
    parts.push({ words: text.slice(at, hit.start), on: false }, { words: text.slice(hit.start, hit.end), on: true });
    at = hit.end;
  }
  const end = Math.max(at, Math.min(text.length, start + 260));
  parts.push({ words: `${text.slice(at, end)}${end < text.length ? '…' : ''}`, on: false });
  const arabic = /[\u0600-\u06ff]/.test(text);
  return (
    <Speaks language={arabic ? 'ar' : 'en'}>
      <Words style={{ marginTop: 2 }}>
        {start ? '…' : ''}
      {parts.map((p, i) =>
        p.on ? (
          <Words key={i} weight="600" style={[{ textDecorationLine: 'underline', textDecorationColor: c.ink }, web({ textDecorationThickness: '2px', textUnderlineOffset: '3px' })]}>
            {p.words}
          </Words>
        ) : (
          p.words
        ),
      )}
      </Words>
    </Speaks>
  );
}

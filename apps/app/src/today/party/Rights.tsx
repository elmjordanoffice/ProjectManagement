import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { clausePlace, interpolate, isolate, partyDayWords, type Locale } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Term as Days } from '../../drawings';
import { Rows, SourceCard, SourceLink, Sources, Tile, useLook, Words, type Source } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useDayPage } from '../day';
import { quotedIn } from '../quoted';
import { Give } from './Lead';
import type { Owe, Terms } from './party';
import { usePartySides, usePartyWords } from './usePartyDay';

type Term = Terms[number];

/** The clauses the reader's side may hold us to, each opening the contract's own words. */
export function ClauseCards({ children }: { children: ReactNode }) {
  const { between, reads } = usePartySides();
  return (
    <Sources
      card={({ source, onClose }) => {
        const term = between.terms.find((t) => t.passageId === source.id);
        return term ? <TermCard term={term} language={reads.papers.data?.find((d) => d.id === term.documentId)?.language ?? 'en'} source={source} onClose={onClose} /> : null;
      }}
    >
      {children}
    </Sources>
  );
}

function TermCard({ term, language, source, onClose }: { term: Term; language: Locale; source: Source; onClose: () => void }) {
  const { locale } = useLook();
  const { today } = useDayPage();
  const say = partyDayWords(locale, today).rights;
  const document = useQuery(useTRPC().projects.document.queryOptions({ documentId: term.documentId }));
  const page = document.data?.passages.find((p) => p.id === term.passageId)?.page;
  const title = isolate(term.documentTitle);
  return (
    <SourceCard
      source={source}
      place={page ? interpolate(say.place, { title, page: String(page) }) : title}
      quote={quotedIn(term.text, term.text, language)}
      ways={[{ words: say.read, href: `/plan/documents/${term.documentId}?${new URLSearchParams({ passage: term.passageId, quote: term.text })}` }]}
      onClose={onClose}
    />
  );
}

/** How long they have to answer a delivery, and what counts as accepting it, as the contract says it. */
export function RightsTile({ size, give = null }: { size: TileSize; /** The reader's review, which can't start yet: its days are drawn, and a day for it can be given already. */ give?: Owe | null }) {
  const { locale } = useLook();
  const { between } = usePartySides();
  const say = usePartyWords();
  const source = (t: Term): Source => ({ id: t.passageId, label: clausePlace(locale, t.clause, t.documentTitle) ?? isolate(t.documentTitle) });
  const answer = between.terms.find((t) => t.term === 'answer' && t.days !== null);
  return (
    <Tile size={size} name={say.rights.title}>
      {give && answer ? (
        <View style={{ marginTop: 20, marginBottom: 8 }}>
          <Days days={answer.days!} from={say.time.from} to={say.time.to} />
        </View>
      ) : null}
      <View style={{ marginTop: 4 }}>
        <Rows>
          {between.terms.map((t) => (
            <View key={`${t.term}:${t.passageId}`} style={{ gap: 2, alignItems: 'flex-start', paddingVertical: 11 }}>
              {t.term === 'answer' && t.days !== null ? (
                <Words>
                  <Words weight="600">{say.days(t.days)}</Words> {say.rights.answer} <SourceLink source={source(t)} />
                </Words>
              ) : (
                <>
                  {/* The clause in its own words: what counts as accepting is the contract's to say. */}
                  <Words record="whole">{t.text}</Words>
                  <SourceLink source={source(t)} />
                </>
              )}
            </View>
          ))}
        </Rows>
      </View>
      {give ? <Give c={give} words={say.time.give} /> : null}
    </Tile>
  );
}

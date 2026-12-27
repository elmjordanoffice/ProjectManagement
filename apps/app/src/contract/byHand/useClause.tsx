/** The clause that a typed fact stands on, for whoever knows it: found by its number or its words, then the sentence that says it. */
import { useState, type ComponentType } from 'react';
import { View } from 'react-native';
import { byHandWords, clausePlace, type Locale } from '@almodeer/i18n';
import { Act, Acts, Choices, Go, Quote, useLanding, useLook, Words, type PanelProps } from '../../kit';
import { sentencesOf } from '../../living/rules';
import type { Picked } from '../FromClause';
import type { Fact } from '../facts/useFacts';
import { quotedIn } from '../quoted';

/** Finds a clause in the project's papers. Null where there is none that can be read, and then none is asked for. */
export type FindClause = ComponentType<{ onPick: (clause: Picked) => void }> | null;

/** The words of a clause that say what was typed. */
export interface NamedClause {
  passageId: string;
  quote: string;
  /** The whole clause, its language and where it stands. */
  text: string;
  language: Locale;
  place: string;
}

const LANDING = 'typed-clause';
/** A quote is long enough to be found again, and no longer than what is kept of one. */
const quotable = (words: string) => words.length >= 10 && words.length <= 2000;

/** What a panel shows instead of its own while a clause is chosen in it. */
type Step = Pick<PanelProps, 'title' | 'back' | 'step' | 'foot' | 'children'>;

export interface ClauseOf {
  /** The one that is chosen, or that it has: where it stands on more than one, the first. */
  named: NamedClause | null;
  name: (clause: NamedClause | null) => void;
  /** Goes to choosing one. */
  open: () => void;
  step: Step | null;
  /** Somebody chose another here, or none. */
  changed: boolean;
  /** What is kept of it. */
  kept: Pick<NamedClause, 'passageId' | 'quote'>[];
}

const NONE: Fact['citations'] = [];

/** `form` is what the panel is called, for the way back to it, and `now` what the fact stands on already. */
export function useClause(Find: FindClause, form: string, now = NONE): ClauseOf {
  const { locale, m } = useLook();
  const w = byHandWords(locale).clause;
  const land = useLanding();
  const placeOf = (clause: string | null, title: string) => clausePlace(locale, clause, title) ?? m.dates.clause.opening;
  const [chosen, name] = useState<NamedClause | null | undefined>(undefined);
  const first = now[0];
  const named = chosen !== undefined ? chosen : first ? { passageId: first.passageId, quote: first.quote, text: first.passageText, language: first.language, place: placeOf(first.clauseRef, first.documentTitle) } : null;
  const [at, setAt] = useState<{ clause: Picked | null; words: string | null } | null>(null);
  const shut = () => {
    setAt(null);
    land(LANDING);
  };
  const open = () => setAt({ clause: null, words: null });
  const of = { named, name, open, changed: chosen !== undefined, kept: chosen ? [{ passageId: chosen.passageId, quote: chosen.quote }] : [] };
  if (!at || !Find) return { ...of, step: null };
  const { clause, words } = at;
  const back = { words: form, onPress: shut };
  if (!clause) return { ...of, step: { title: w.which, back, step: 'clause', children: <Find onPick={(picked) => setAt({ clause: picked, words: null })} /> } };
  const place = placeOf(clause.clauseRef, clause.documentTitle);
  return {
    ...of,
    step: {
      title: w.words,
      back: { words: w.which, onPress: open },
      step: 'words',
      foot: (
        <Go
          wide
          notYet={words ? null : w.needs}
          onPress={() => {
            name({ passageId: clause.id, quote: words!, text: clause.text, language: clause.language, place });
            shut();
          }}
        >
          {w.use}
        </Go>
      ),
      children: (
        <View style={{ gap: 12 }}>
          <Words weight="600">{place}</Words>
          <Choices
            label={w.words}
            choices={sentencesOf(clause.text)
              .filter(quotable)
              .map((s) => ({ id: s, words: s }))}
            chosen={words}
            onChoose={(s) => setAt({ clause, words: s })}
          />
        </View>
      ),
    },
  };
}

/** The place for it in a form: the words that were chosen, or the way to choose them. */
export function ClauseField({ of: { named, name, open } }: { of: Pick<ClauseOf, 'named' | 'name' | 'open'> }) {
  const { locale } = useLook();
  const w = byHandWords(locale).clause;
  const land = useLanding();
  return (
    <View style={{ gap: 6 }}>
      <Words as="note" weight="600">
        {w.label}
      </Words>
      {named ? (
        <View style={{ gap: 2 }}>
          <Quote of={quotedIn(named.text, named.quote, named.language)} />
          <Words as="note" tone="mute">
            {named.place}
          </Words>
        </View>
      ) : (
        <Words as="note" tone="mute">
          {w.help}
        </Words>
      )}
      <Acts>
        <Act small landing={LANDING} onPress={open}>
          {named ? w.other : w.choose}
        </Act>
        {named ? (
          <Act
            small
            onPress={() => {
              name(null);
              land(LANDING);
            }}
          >
            {w.without}
          </Act>
        ) : null}
      </Acts>
    </View>
  );
}

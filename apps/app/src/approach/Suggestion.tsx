import { APPROACH_CHOICES, type ApproachChoice } from '@almodeer/domain';
import { View } from 'react-native';
import { approachLine, approachName, interpolate, keptDroppedText, quotesMatched, settingsPageWords, suggestionWords } from '@almodeer/i18n';
import { Act, NotSaved, SourceLink, useLook, Words } from '../kit';
import { DeputyStone } from '../ui';
import { web } from '../ui/web';
import { useSaving } from '../lib/useSaving';
import { useTRPCClient } from '../lib/trpc';
import { Clause, ClauseSources } from '../registers/clauses';
import { citedAt, clauseSource } from '../registers/clauseAt';
import { useSession } from '../state/session';
import { Held } from '../settings/Section';
import { citedIn } from './cited';
import { useRefreshApproach, type ApproachView } from './data';
import { whyNot } from './refusals';
import { WayPicture } from './WayPicture';

type Passage = Omit<ApproachView['passages'][number], 'words'>;

/**
 * For a project made with the choice left for later: what Deputy suggests and the clauses it rests on, or the passages that
 * code finds, and the four ways to choose from. None is chosen for the person.
 */
export function Choosing({ data, onChosen }: { data: ApproachView; onChosen: (words: string) => void }) {
  const { locale, m, c } = useLook();
  const w = m.projects;
  const client = useTRPCClient();
  const refresh = useRefreshApproach();
  const { project } = useSession();
  const { busy, error, save } = useSaving();
  const { latest = null } = data.suggestion ?? {};
  const suggested = latest?.state === 'suggested' ? latest.choice : null;
  // What the reasons above speak for comes first.
  const offered = suggested ? [suggested, ...APPROACH_CHOICES.filter((choice) => choice !== suggested)] : APPROACH_CHOICES;
  const choose = (choice: ApproachChoice) => () =>
    save(async () => {
      await client.approach.choose.mutate({ projectId: project!.id, choice, version: data.projectVersion, language: locale }).finally(refresh);
      onChosen(interpolate(w.choose.chosen, { approach: approachName(locale, choice) }));
    });
  return (
    <ClauseSources>
      <View style={{ gap: 20 }} testID="choose-approach">
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {suggested ? <DeputyStone size={24} /> : null}
          <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
            <Words weight="600" heading={3}>
              {settingsPageWords(locale).way.ask}
            </Words>
            <Suggested data={data} />
          </View>
        </View>
        <View role="list" aria-label={w.howTheWorkWillRun}>
          {offered.map((choice) => {
            const name = approachName(locale, choice);
            return (
              <View key={choice} role="listitem" style={{ borderTopWidth: 1, borderColor: c.hair }}>
                <Held
                  before={<WayPicture of={choice} />}
                  value={
                    <Words weight="600">
                      {name}
                      {choice === suggested ? (
                        <Words as="note" weight="400" tone="mute">
                          {` · ${w.suggestion.suggested}`}
                        </Words>
                      ) : null}
                    </Words>
                  }
                  note={approachLine(locale, choice)}
                  end={
                    data.can.choose ? (
                      <Act ends onPress={choose(choice)} waiting={busy} said={interpolate(w.choose.chooseNamed, { approach: name })}>
                        {w.suggestion.choose}
                      </Act>
                    ) : undefined
                  }
                />
              </View>
            );
          })}
        </View>
        {error ? <NotSaved error={error} why={whyNot(m, error)} /> : null}
        {data.can.choose ? null : (
          <Words as="note" tone="mute">
            {w.settings.pmOnly}
          </Words>
        )}
      </View>
    </ClauseSources>
  );
}

/** What Deputy suggests in its sentences, each with its clauses; or why nothing is suggested, with the passages that bear on it. */
function Suggested({ data: { suggestion, passages, deputy } }: { data: ApproachView }) {
  const { locale, m } = useLook();
  const w = m.projects;
  const latest = suggestion?.latest ?? null;
  if (latest?.state === 'suggested') {
    const { head } = suggestionWords(locale, { approach: latest.choice, kept: latest.kept, dropped: latest.dropped });
    const under = [quotesMatched(locale, latest.kept, latest.dropped), latest.handWritten ? m.money.decisions.handWritten : null].filter(Boolean).join(' · ');
    return (
      <View style={{ gap: 10 }} testID="approach-suggestion">
        <Words>{head}</Words>
        {latest.sentences.map((sentence, i) => (
          <Sentence key={i} words={sentence.texts?.[locale] ?? sentence.text} quotes={sentence.quotes} />
        ))}
        {under ? (
          <Words as="note" tone="mute">
            {under}
          </Words>
        ) : null}
      </View>
    );
  }
  const why =
    latest?.state === 'nothing_kept'
      ? `${w.suggestion.nothingKept} ${keptDroppedText(locale, 0, latest.dropped)}`
      : suggestion?.pending
        ? w.choose.suggesting
        : latest?.state === 'stopped'
          ? w.choose.stopped
          : passages.length
            ? null
            : deputy
              ? w.choose.reading
              : w.choose.nothing;
  return (
    <>
      {why ? <Words tone="mute">{why}</Words> : null}
      {passages.length ? (
        <View testID="approach-passages">
          <Words as="note" tone="mute">
            {w.suggestion.passages}
          </Words>
          <Words>
            <Clauses of={passages} first />
          </Words>
        </View>
      ) : null}
    </>
  );
}

/** A sentence as Deputy wrote it. The clauses it names open where it names them. */
function Sentence({ words, quotes }: { words: string; quotes: readonly Passage[] }) {
  const { locale } = useLook();
  const { parts, rest } = citedIn(words, quotes);
  return (
    <Words record="whole">
      {parts.map((part, i) => {
        if (typeof part === 'string') return part;
        const source = clauseSource(locale, citedAt(part.quote));
        // A bracket never stands alone at a line's end, nor a full stop at the start of one.
        return (
          <Words key={i} style={web({ whiteSpace: 'nowrap' })}>
            {part.before}
            {source ? <SourceLink source={source} named={part.words} /> : part.words}
            {part.after}
          </Words>
        );
      })}
      <Clauses of={rest} />
    </Words>
  );
}

function Clauses({ of, first = false }: { of: readonly Passage[]; first?: boolean }) {
  return of.map((passage, i) => <Clause key={`${passage.passageId}-${passage.start}`} at={citedAt(passage)} first={first && i === 0} />);
}

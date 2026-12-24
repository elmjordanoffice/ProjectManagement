import { useState } from 'react';
import { View } from 'react-native';
import { approachLine, approachName, conversionLine, convertedLine, formatDate, interpolate, personName, settingsPageWords } from '@almodeer/i18n';
import { Act, Done, NotLoaded, useLook, Words } from '../kit';
import { Held, Section } from '../settings/Section';
import { ChangePanel } from './ChangePanel';
import { useApproach, type ApproachView } from './data';
import { DefinitionOfDone, SetupOf } from './Setup';
import { Choosing } from './Suggestion';
import { WayPicture } from './WayPicture';

/** How the project's work runs, drawn, with who chose it; what is set up for work in sprints or flow; and the ways it ran before. */
export function WayOfWorking() {
  const { locale } = useLook();
  const { way: w } = settingsPageWords(locale);
  const { data, error, refetch } = useApproach();
  const [changing, setChanging] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  if (!data) return error ? <Section name={w.title}><NotLoaded error={error} onRetry={() => void refetch()} /></Section> : null;
  const { choice, setup, can, history } = data;
  const changes = can.choose && (can.change || (can.convert && data.conversions.length > 0));
  return (
    <Section name={w.title} list={!data.asks}>
      {data.asks && data.suggestion ? (
        <Choosing data={data} onChosen={setSaid} />
      ) : (
        <>
          <Held
            before={<WayPicture of={choice} />}
            value={approachName(locale, choice)}
            note={
              <Words as="note" tone="mute">
                {approachLine(locale, choice)}
              </Words>
            }
            end={
              changes ? (
                <Act ends onPress={() => setChanging(true)} said={`${w.change}: ${w.title}`} landing="way">
                  {w.change}
                </Act>
              ) : undefined
            }
          />
          <WhoChose data={data} />
        </>
      )}
      {said ? <Done words={said} landing="way" /> : null}
      {setup ? (
        <>
          <SetupOf data={data} setup={setup} />
          <DefinitionOfDone data={data} setup={setup} />
        </>
      ) : null}
      {history.length ? (
        <View style={{ marginTop: 24, gap: 6 }}>
          <Words as="note" weight="600" heading={3}>
            {w.past}
          </Words>
          {history.map((h) => {
            const { line, rows } = conversionLine(locale, { from: h.from, to: h.to, on: h.on, by: h.by, rows: h.rowsChanged, sprintsAdded: h.sprintsAdded, sprintsEnded: h.sprintsEnded });
            return (
              <Words key={h.id} as="note" tone="mute">
                {[line, rows].filter(Boolean).join(' · ')}
              </Words>
            );
          })}
        </View>
      ) : null}
      {changing ? (
        <ChangePanel
          data={data}
          onClose={() => setChanging(false)}
          onDone={(words) => {
            setChanging(false);
            setSaid(words);
          }}
        />
      ) : null}
    </Section>
  );
}

function WhoChose({ data: { converted, chosen, chosenOn, chosenBy, setup } }: { data: ApproachView }) {
  const { locale, m } = useLook();
  const { way } = settingsPageWords(locale);
  const w = m.projects.settings;
  const who = converted
    ? convertedLine(locale, converted)
    : chosen && chosenOn
      ? interpolate(w.chosenBy, { name: personName(locale, chosenBy ?? ''), date: formatDate(locale, chosenOn, 'long') })
      : w.notChosen;
  return (
    <Words as="note" tone="mute" style={{ paddingBottom: 8 }}>
      {[who, setup?.fromTemplate ? way.fromTemplate : null].filter(Boolean).join(' · ')}
    </Words>
  );
}

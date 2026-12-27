import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import {
  budgetWords,
  chancesLine,
  chancesMethod,
  finishSteps,
  flowReleaseForecastLines,
  flowRuleParagraph,
  forecastMethod,
  forecastSentence,
  projectStatusWord,
  releaseChancesLine,
  releaseForecastLines,
  releaseNameOf,
  ruleWording,
  sponsorDayWords,
  sprintRuleParagraph,
  stretchRows,
  updatedLine,
  type FlowReleaseForWords,
} from '@almodeer/i18n';
import { Act, Panel, Row, Rows, Unfolds, useLook, Words } from '../kit';
import type { ForecastView, SponsorHome, StatusView } from './data';
import { Talk } from './Talk';
import { buildingLines, whyLines } from './words';

/** A title and what it says, the way the panel tells each thing. */
function Told({ title, part = true, children }: { title: string; /** A part of the panel, rather than one of a part. */ part?: boolean; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Words weight="600" heading={part ? 3 : 4}>
        {title.replace(/[.:]$/, '')}
      </Words>
      {children}
    </View>
  );
}

const Para = ({ children }: { children: ReactNode }) => <Words tone="mute">{children}</Words>;

/** The method behind a line, for whoever asks for it. */
function More({ words, children }: { words: string; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ alignItems: 'flex-start' }}>
      <Act small opens={{ id, open }} onPress={() => setOpen(!open)}>
        {words}
      </Act>
      <Unfolds open={open} id={id} style={{ alignSelf: 'stretch', gap: 14, paddingTop: 8, paddingBottom: 4 }}>
        {children}
      </Unfolds>
    </View>
  );
}

/** Why the status is what it is, what still builds up, when it was worked out, and the rule itself. */
function Why({ view }: { view: StatusView }) {
  const { locale, m } = useLook();
  const say = sponsorDayWords(locale, view.updated.on);
  const why = whyLines(locale, view);
  const building = buildingLines(locale, view);
  const rule = ruleWording(locale, { key: view.rule.key, timeZone: view.timeZone, rule: { version: view.rule.version, since: view.rule.since } });
  const agile = view.rule.agile === 'flow' ? flowRuleParagraph(locale) : view.rule.agile === 'sprints' ? sprintRuleParagraph(locale) : null;
  return (
    <View style={{ gap: 6 }}>
      <Told title={view.shown ? say.why(projectStatusWord(locale, view.shown)) : say.know.whyNone}>
        {why.length ? why.map((line) => <Para key={line.key}>{line.text}</Para>) : <Para>{rule.onTrack}</Para>}
        {view.shown ? (
          <Words as="note" tone="mute">
            {updatedLine(locale, view.updated.at, view.timeZone, view.updated.on)}
          </Words>
        ) : null}
      </Told>
      {building.length ? (
        <Told title={m.reporting.status.notCountingYet} part={false}>
          {building.map((line) => (
            <Para key={line.key}>{[line.text, line.countsFrom].filter(Boolean).join(' ')}</Para>
          ))}
        </Told>
      ) : null}
      <More words={rule.title}>
        <Para>{rule.intro}</Para>
        {[rule.offTrack, rule.atRisk].map((group) => (
          <Told key={group.heading} title={group.heading} part={false}>
            <View role="list" style={{ gap: 6 }}>
              {group.lines.map((line) => (
                <View key={line} role="listitem">
                  <Para>{line}</Para>
                </View>
              ))}
            </View>
          </Told>
        ))}
        <Para>{rule.onTrack}</Para>
        <Para>{rule.noneYet}</Para>
        {agile ? (
          <Told title={agile.heading} part={false}>
            <Para>{agile.body}</Para>
          </Told>
        ) : null}
        <Para>{rule.closing}</Para>
        <Words as="note" tone="mute">
          {rule.version}
        </Words>
      </More>
    </View>
  );
}

/** Where each date comes from: the pace, the plan, the releases, and how the rest went when it went like the weeks so far. */
function Dates({ forecast }: { forecast: ForecastView }) {
  const { locale, m } = useLook();
  const { agile } = forecast;
  // Its last milestone delivered, nothing of when it finishes is worked out any more: the sentence says that day.
  const method = forecast.delivered ? null : forecastMethod(locale, forecast, forecast.calendar);
  const chances = forecast.delivered ? null : forecast.chances;
  const releases = !agile ? [] : agile.method === 'flow' ? flowReleaseForecastLines(locale, agile.releases.filter((r): r is typeof r & FlowReleaseForWords => 'flow' in r)) : releaseForecastLines(locale, agile.releases);
  // With no pace to work from yet, what the days beside the releases are counted at.
  const steps = agile && !method && forecast.case === 'range' && !forecast.delivered ? finishSteps(locale, { pace: null, agile }) : [];
  const line = chances ? chancesLine(locale, chances) : null;
  const each = (forecast.delivered ? [] : (forecast.releaseChances ?? [])).flatMap((rc) => {
    const release = agile?.releases.find((r) => r.releaseId === rc.releaseId);
    return (release && releaseChancesLine(locale, rc, releaseNameOf(locale, { name: release.name, number: release.number }))) ?? [];
  });
  const how = chances ? chancesMethod(locale, chances, forecast.key?.name ?? null, 'other') : null;
  const stretches = chances ? stretchRows(locale, chances) : null;
  return (
    <>
      {method ? (
        <>
          <Told title={method.likely}>
            <Para>{method.likelyBody}</Para>
          </Told>
          <Told title={method.earliest}>
            <Para>{method.earliestBody}</Para>
          </Told>
        </>
      ) : null}
      <Told title={m.reporting.forecast.method.title}>
        {method ? null : <Para>{forecastSentence(locale, forecast, 'other')}</Para>}
        {[...releases, ...steps].map((words) => (
          <Para key={words}>{words}</Para>
        ))}
        {method ? (
          <>
            <Para>{method.closing}</Para>
            <Words as="note" tone="mute">
              {method.basis}
            </Words>
          </>
        ) : null}
        {[line, ...each].map((words) => (words ? <Para key={words}>{words}</Para> : null))}
        {how && stretches ? (
          <More words={how.title}>
            {[
              [how.stretchesTitle, how.stretchesBody],
              [how.replayTitle, how.replayBody],
              [how.criticalTitle, how.critical],
            ].map(([title, body]) => (
              <Told key={title} title={title!} part={false}>
                <Para>{body}</Para>
              </Told>
            ))}
            <Para>{how.limits}</Para>
            {stretches.rows.length ? (
              <More words={stretches.show}>
                <Rows label={m.foresight.list.caption}>
                  {stretches.rows.map((row) => (
                    <Row key={row.dates} name={<Words weight="500">{row.dates}</Words>} note={[row.share, row.date].filter(Boolean).join(' · ')} />
                  ))}
                </Rows>
              </More>
            ) : null}
          </More>
        ) : null}
      </Told>
    </>
  );
}

/** What the money comes to, from what was spent and the work done for it. */
function Money({ budget }: { budget: NonNullable<SponsorHome['budget']> }) {
  const { locale } = useLook();
  const words = budgetWords(locale, budget.forecast, budget.money, 'sponsor');
  return (
    <Told title={words.rate ?? words.costsTo ?? words.sentence}>
      {words.rate || words.costsTo ? <Para>{words.sentence}</Para> : null}
      {words.asBudgeted ? <Para>{words.asBudgeted}</Para> : null}
      {words.rate && words.costsTo ? (
        <Words as="note" tone="mute">
          {words.costsTo}
        </Words>
      ) : null}
    </Told>
  );
}

/** `How we know`: the working behind the status, its dates and its money, and what was said about it. */
export function HowWeKnow({ open, onClose, view, budget, first, talk = true }: { open: boolean; onClose: () => void; view: StatusView; budget: SponsorHome['budget']; /** What stands over the rest: the sums behind a page's own drawing. */ first?: ReactNode; /** What was said about it is between the managers, the team and the sponsor. */ talk?: boolean }) {
  const { locale, m } = useLook();
  const say = sponsorDayWords(locale, view.updated.on);
  return (
    <Panel open={open} onClose={onClose} title={say.status.how}>
      <View style={{ gap: 22 }}>
        {first}
        <Why view={view} />
        {view.forecast ? <Dates forecast={view.forecast} /> : null}
        {budget ? <Money budget={budget} /> : null}
        <Words as="note" tone="mute">
          {say.know.from}
        </Words>
        {talk && view.snapshotId ? (
          <View style={{ gap: 12 }}>
            <Words weight="600" heading={3}>
              {m.sponsor.comments.heading}
            </Words>
            <Talk target={{ projectId: view.projectId, subjectType: 'status_snapshot', subjectId: view.snapshotId, readers: { kind: 'status' } }} />
          </View>
        ) : null}
      </View>
    </Panel>
  );
}

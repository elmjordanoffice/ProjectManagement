import type { ReactNode } from 'react';
import { View } from 'react-native';
import {
  behindUpdatedLine,
  budgetWords,
  chancesMethod,
  finishSteps,
  flowReleaseForecastLines,
  flowRuleParagraph,
  forecastMethod,
  forecastSentence,
  healthPageWords,
  projectStatusWord,
  releaseChancesLine,
  releaseForecastLines,
  releaseNameOf,
  ruleWording,
  sponsorDayWords,
  sprintRuleParagraph,
  stretchRows,
  type FlowReleaseForWords,
  type Locale,
} from '@almodeer/i18n';
import { Panel, Row, Rows, useLook, Words } from '../kit';
import type { ForecastView, SponsorHome, StatusView } from './data';
import { Chances } from './Chances';
import { More } from './More';
import { Talk } from './Talk';
import { buildingLines, whyLines, workingSaid } from './words';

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

/** Why the status is what it is, what still builds up, when it was worked out, and the rule itself. */
function Why({ view }: { view: StatusView }) {
  const { locale, m } = useLook();
  const say = sponsorDayWords(locale, view.updated.on);
  const why = whyLines(locale, view);
  const building = buildingLines(locale, view);
  const rule = ruleOf(locale, view);
  return (
    <View style={{ gap: 6 }}>
      <Told title={view.shown ? say.why(projectStatusWord(locale, view.shown)) : say.know.whyNone}>
        {why.length ? why.map((line) => <Para key={line.key}>{line.text}</Para>) : <Para>{rule.onTrack}</Para>}
        {view.shown ? (
          <Words as="note" tone="mute">
            {behindUpdatedLine(locale, view.updated.at, view.timeZone, view.updated.on)}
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
        <Rule view={view} />
      </More>
    </View>
  );
}

/** Whoever is given no reason isn't told which milestone the rule looks at either. */
const ruleOf = (locale: Locale, { reader, rule: { key, version, since }, timeZone }: StatusView) => ruleWording(locale, { key: reader === 'leader' ? 'untold' : key, timeZone, rule: { version, since } });

/** The rule itself, the same for every reader. */
function Rule({ view }: { view: StatusView }) {
  const { locale } = useLook();
  const rule = ruleOf(locale, view);
  const agile = view.rule.agile === 'flow' ? flowRuleParagraph(locale) : view.rule.agile === 'sprints' ? sprintRuleParagraph(locale) : null;
  return (
    <>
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
      <Para>{rule.first}</Para>
      {agile ? (
        <Told title={agile.heading} part={false}>
          <Para>{agile.body}</Para>
        </Told>
      ) : null}
      <Para>{rule.closing}</Para>
      <Words as="note" tone="mute">
        {rule.version}
      </Words>
    </>
  );
}

/** Where each date comes from: the pace, the plan, the releases, and how the rest went when it went like the weeks so far. */
function Dates({ forecast }: { forecast: ForecastView }) {
  const { locale, m } = useLook();
  const w = healthPageWords(locale);
  const { agile } = forecast;
  // Its last milestone delivered, nothing of when it finishes is worked out any more: the sentence says that day.
  const method = forecast.delivered ? null : forecastMethod(locale, forecast, forecast.calendar);
  const chances = forecast.delivered ? null : forecast.chances;
  const releases = !agile ? [] : agile.method === 'flow' ? flowReleaseForecastLines(locale, agile.releases.filter((r): r is typeof r & FlowReleaseForWords => 'flow' in r)) : releaseForecastLines(locale, agile.releases);
  // With no pace to work from yet, what the days beside the releases are counted at.
  const steps = agile && !method && forecast.case === 'range' && !forecast.delivered ? finishSteps(locale, { pace: null, agile }) : [];
  const each = (forecast.delivered ? [] : (forecast.releaseChances ?? [])).flatMap((rc) => {
    const release = agile?.releases.find((r) => r.releaseId === rc.releaseId);
    return (release && releaseChancesLine(locale, rc, releaseNameOf(locale, { name: release.name, number: release.number }))) ?? [];
  });
  const how = chances ? chancesMethod(locale, chances, forecast.key?.name ?? null, 'other') : null;
  const stretches = chances ? stretchRows(locale, chances) : null;
  const follows = (lines: readonly string[]) => lines.map((words) => <Para key={words}>{words}</Para>);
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
          {releases.length ? <View style={{ gap: 4 }}>{follows(releases)}</View> : null}
          <Words as="note" tone="mute">
            {method.basis}
          </Words>
          <More words={method.title}>
            <Para>{method.closing}</Para>
            <Told title={method.paceTitle} part={false}>
              <Para>{method.paceBody}</Para>
            </Told>
          </More>
        </>
      ) : (
        <Told title={m.reporting.forecast.method.title}>
          <Para>{forecastSentence(locale, forecast, 'other')}</Para>
          {follows([...releases, ...steps])}
        </Told>
      )}
      {(chances && chances.case !== 'none') || each.length ? (
        <Told title={chances?.case === 'chances' ? w.chances.title : w.early.chances}>
          {chances ? <Chances of={chances} /> : null}
          {each.map((words) => (
            <Para key={words}>{words}</Para>
          ))}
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
      ) : null}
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

/** `How we know`: the working behind the status, its dates and its money, and what was said about it. For the organisation's leaders the rule alone. */
export function HowWeKnow({ open, onClose, view, budget, first, talk = true }: { open: boolean; onClose: () => void; view: StatusView; budget: SponsorHome['budget']; /** What stands over the rest: the sums behind a page's own drawing. */ first?: ReactNode; /** What was said about it is between the managers, the team and the sponsor. */ talk?: boolean }) {
  const { locale, m } = useLook();
  const say = sponsorDayWords(locale, view.updated.on);
  if (view.reader === 'leader')
    return (
      <Panel open={open} onClose={onClose} title={workingSaid(locale, view)}>
        <View style={{ gap: 14 }}>
          <Rule view={view} />
        </View>
      </Panel>
    );
  return (
    <Panel open={open} onClose={onClose} title={workingSaid(locale, view)}>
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

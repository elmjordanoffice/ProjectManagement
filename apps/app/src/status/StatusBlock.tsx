/**
 * The status as Report's home shows it (docs/reports-and-sponsor.md sections 9.6 and 9.7): the word
 * with its stone, then "Since", "Last changed" and "Why", and "How this status is set", which opens the
 * rule's plain words, the same for every reader. "Why" lists the reasons that count in the reader's
 * words and, for the managers, those still building up under "Not counting yet".
 */
import { useState } from 'react';
import { View } from 'react-native';
import { flowRuleParagraph, projectStatusWord, ruleWording, sinceLine, sprintRuleParagraph, updatedLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { Unfolds } from '../kit/parts';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Sheet, Status, Text } from '../ui';
import { CaretDownIcon, CaretUpIcon } from '../ui/icons';
import type { StatusView } from './data';
import { buildingLines, statusTone, whyLines } from './words';

/**
 * "How this status is set": the rule in plain words, as section 9.3 writes it, the same on every screen.
 * Version 2, for work in sprints or in continuous flow, adds its one paragraph after the statuses
 * (docs/delivery-and-agile.md section 17.3).
 */
function HowSetSheet({ open, onClose, view }: { open: boolean; onClose: () => void; view: Pick<StatusView, 'rule' | 'timeZone'> }) {
  const t = useTheme();
  const rule = ruleWording(t.locale, { key: view.rule.key, timeZone: view.timeZone, rule: { version: view.rule.version, since: view.rule.since } });
  const agile = view.rule.agile === 'flow' ? flowRuleParagraph(t.locale) : view.rule.agile === 'sprints' ? sprintRuleParagraph(t.locale) : null;
  return (
    <Sheet open={open} onClose={onClose} title={rule.title} detent="full" bodyFocusable>
      <View style={{ gap: space[4] }} testID="status-rule">
        <Text variant="body">{rule.intro}</Text>
        {[rule.offTrack, rule.atRisk].map((group) => (
          <View key={group.heading} style={{ gap: space[2] }}>
            <Text variant="headline" level={3}>
              {group.heading}
            </Text>
            {group.lines.map((line) => (
              <View key={line} style={{ flexDirection: 'row', gap: space[2] }}>
                <Text variant="body" aria-hidden>
                  •
                </Text>
                <Text variant="body" style={{ flex: 1 }}>
                  {line}
                </Text>
              </View>
            ))}
          </View>
        ))}
        <Text variant="body">{rule.onTrack}</Text>
        {agile ? (
          <Text variant="body" testID="status-rule-agile">
            <Text variant="body" weight="600">
              {agile.heading}
            </Text>{' '}
            {agile.body}
          </Text>
        ) : null}
        <Text variant="body">{rule.closing}</Text>
        <Text variant="footnote" tone="muted">
          {rule.version}
        </Text>
      </View>
    </Sheet>
  );
}

/** "Why": the reasons that count and, for the managers, those still building up. */
function WhyList({ view }: { view: StatusView }) {
  const t = useTheme();
  const why = whyLines(t.locale, view);
  const building = buildingLines(t.locale, view);
  return (
    <View style={{ gap: space[3] }} testID="status-why">
      {why.map((l) => (
        <Text key={l.key} variant="body">
          {l.text}
        </Text>
      ))}
      {building.length > 0 ? (
        <View style={{ gap: space[2] }} testID="status-building">
          <Text variant="headline" level={3}>
            {t.m.reporting.status.notCountingYet}
          </Text>
          {building.map((l) => (
            <View key={l.key} style={{ gap: space[1] }}>
              <Text variant="body">{l.text}</Text>
              {l.countsFrom ? (
                <Text variant="footnote" tone="muted">
                  {l.countsFrom}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * The status as a line beside a space's sentence, on Report's home (docs/reports-and-sponsor.md
 * section 9.6): the word and its stone, "Since" and "Last changed", then "Why", with the managers' "Not
 * counting yet", and "How this status is set". No card of its own: the sentence above it already
 * says who sees it.
 */
export function StatusLine({ view }: { view: StatusView }) {
  const t = useTheme();
  const [why, setWhy] = useState(false);
  const [rule, setRule] = useState(false);
  const full = view.reader !== 'leader';
  const hasWhy = full && (view.reasons.length > 0 || view.building.length > 0);
  return (
    <View style={{ gap: space[1] }} testID="report-status">
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: space[3], rowGap: space[1] }}>
        <View testID="status-word">
          <Status tone={statusTone(view.shown)} label={projectStatusWord(t.locale, view.shown)} />
        </View>
        {view.shown === 'finished' ? null : (
          <Text variant="caption" weight="500" tone="muted" testID="status-since">
            {sinceLine(t.locale, view.since)}
          </Text>
        )}
        <Text variant="caption" weight="500" tone="muted" tabular testID="status-updated">
          {updatedLine(t.locale, view.updated.at, view.timeZone, view.updated.on)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space[1], marginStart: -space[3] }}>
        {hasWhy ? (
          <Button label={t.m.reporting.status.why} variant="quiet" size="small" icon={why ? CaretUpIcon : CaretDownIcon} iconEnd aria-expanded={why} onPress={() => setWhy(!why)} />
        ) : null}
        <Button label={t.m.reporting.status.howSet} variant="quiet" size="small" onPress={() => setRule(true)} />
      </View>
      <Unfolds open={why && hasWhy}>
        <WhyList view={view} />
      </Unfolds>
      <HowSetSheet open={rule} onClose={() => setRule(false)} view={view} />
    </View>
  );
}

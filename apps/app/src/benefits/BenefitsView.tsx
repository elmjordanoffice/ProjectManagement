/**
 * Plan → Scope and quality → Benefits once a benefit's measuring has started (docs/closure-and-portfolio.md
 * section 5.6). It answers "Is the project delivering what it was for?" first: "3 benefits: 1 realised,
 * 1 short of its target, 1 too early to say.", over the benefit progress visual, whose title answers for
 * the benefit most worth a look, and "Show as a list" for its text, where each benefit's name wraps in
 * full. Each row opens the benefit; the managers see "Due" beside each benefit with a value due, and
 * "Import values" under the benefits in either view. Before any benefit's measuring starts, step 3b's
 * page stays as it is (ScopeScreen).
 */
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';
import { stateCounts } from '@almodeer/domain';
import { benefitProgressTitle, benefitsStatesSentence, detailLine, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Group, GroupRow, Tag, Text } from '../ui';
import { FileArrowUpIcon } from '../ui/icons';
import { ShowAsList, useShowAsList } from '../ui/ShowAsList';
import { AnswerCard } from '../registers/Page';
import type { BenefitItem, BenefitsList } from './data';
import { BenefitProgress } from './ProgressRows';
import { nameOf, periodOf, stateLine, stateWord } from './words';

/** Whether the Benefits page answers with what the values show: once any benefit's measuring has started, or a verdict is recorded. */
export function measuringStarted(list: BenefitsList | undefined): boolean {
  return !!list && list.benefits.some((b) => b.state !== 'not_started' || b.verdict !== null);
}

/** The benefit most worth a look, for the visual's title: the one that missed its date; else the one with a value due longest; else how many met. */
function titleOf(t: ReturnType<typeof useTheme>, benefits: readonly BenefitItem[]): string {
  const missed = benefits.find((b) => b.state === 'missed');
  const due = [...benefits].filter((b) => b.due.length > 0).sort((a, b) => a.due[0]!.localeCompare(b.due[0]!))[0];
  const met = benefits.filter((b) => b.state === 'met' || b.state === 'realised').length;
  return benefitProgressTitle(t.locale, {
    missed: missed ? (missed.label ?? missed.title) : null,
    due: due ? { label: due.label ?? due.title, every: due.measure.every, period: due.due[0]! } : null,
    met,
    total: benefits.length,
  });
}

/** A benefit's name and what its values show are read whole on a row, never cut short. */
const NAME_LINES = 8;

export function MeasuredBenefits({ list, children }: { list: BenefitsList; children?: React.ReactNode }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const router = useRouter();
  const asList = useShowAsList();
  const p = t.m.benefits.progress;
  const benefits = list.benefits;
  const sentence = benefitsStatesSentence(t.locale, stateCounts(benefits.map((b) => b.state)));
  const open = (id: string) => router.push(`/plan/scope/benefits/${id}` as Href);
  const summary = pluralise(t.locale, p.summary, benefits.filter((b) => b.state !== 'not_started').length);
  return (
    <View style={{ gap: space[4] }}>
      <AnswerCard sentence={sentence} testID="register-answer" sentenceTestID="benefits-sentence">
        <View style={{ gap: space[3] }}>
          <ShowAsList list={asList} toList={p.showList} toVisual={p.showVisual} />
          {asList ? null : (
            <>
              <Text variant="headline" level={3}>
                {titleOf(t, benefits)}
              </Text>
              <BenefitProgress benefits={benefits} title={titleOf(t, benefits)} summary={summary} showDue={list.manages} onOpen={open} />
            </>
          )}
        </View>
      </AnswerCard>
      {asList ? (
        <Group label={t.m.registerPages.names.benefits}>
          {benefits.map((b) => {
            const due = list.manages && b.due.length > 0 ? interpolate(p.dueFor, { period: periodOf(w, b, b.due[0]!) }) : null;
            const word = stateWord(w, b);
            return (
              <GroupRow
                key={b.id}
                title={nameOf(b)}
                subtitle={detailLine(t.locale, [due, stateLine(w, b)])}
                titleLines={NAME_LINES}
                subtitleLines={NAME_LINES}
                trailing={<Tag label={word} outline={b.state !== 'realised'} />}
                description={word}
                onPress={() => open(b.id)}
              />
            );
          })}
        </Group>
      ) : null}
      {list.archivedOn ? (
        <Text variant="footnote" tone="muted">
          {t.m.benefits.view.archived}
        </Text>
      ) : null}
      {list.manages ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={t.m.benefits.import.open} icon={FileArrowUpIcon} variant="secondary" onPress={() => router.push('/plan/scope/benefits/import' as Href)} />
        </View>
      ) : null}
      {children}
    </View>
  );
}

/**
 * The time machine's loading states (docs/design-system.md section 9: a skeleton is shaped like the
 * content it replaces, with no shift when the content arrives): the list's sentence and its rows; a
 * scenario's changes beside its result, the answer and the key date's rows over the result's sections,
 * stacked where the page stacks them; and Compare's sentence over its options.
 */
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Skeleton } from '../ui';

function Busy({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <View aria-busy aria-label={t.m.common.loading} role="progressbar" style={{ gap: space[5] }}>
      {children}
    </View>
  );
}

function Title() {
  return (
    <View style={{ gap: space[2], marginBottom: space[3] }}>
      <Skeleton width={120} height={12} />
      <Skeleton width={320} height={40} round={radius.s} />
    </View>
  );
}

/** Two lines of a sentence, the second shorter. */
function Sentence() {
  return (
    <View style={{ gap: space[2] }}>
      <Skeleton width="92%" height={22} round={radius.s} />
      <Skeleton width="64%" height={22} round={radius.s} />
    </View>
  );
}

/** The list of scenarios: the answer, then a card per scenario with its name, sentence and line of facts. */
export function ListSkeleton() {
  return (
    <Busy>
      <Title />
      <Sentence />
      {[0, 1, 2].map((i) => (
        <Card key={i} padding={space[4]}>
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            <Skeleton width={24} height={24} round={6} />
            <View style={{ flex: 1, gap: space[2] }}>
              <Skeleton width="48%" height={18} />
              <Skeleton width="86%" height={14} />
              <Skeleton width="34%" height={12} />
            </View>
          </View>
        </Card>
      ))}
    </Busy>
  );
}

/** A change's card: its kind, a picker and a control. */
function ChangeShape() {
  return (
    <Card padding={space[4]}>
      <View style={{ gap: space[3] }}>
        <Skeleton width="58%" height={18} />
        <Skeleton width={80} height={12} />
        <Skeleton height={44} round={radius.s} />
        <Skeleton width={110} height={12} />
        <Skeleton height={44} round={radius.s} />
      </View>
    </Card>
  );
}

/** The key date's rows, as the visual draws them: a name, its dates and a band. */
function KeyDateShape() {
  return (
    <Card padding={space[5]}>
      <View style={{ gap: space[3] }}>
        {[0, 1].map((i) => (
          <View key={i} style={{ gap: space[1] }}>
            <Skeleton width="30%" height={12} />
            <Skeleton width="62%" height={10} />
            <Skeleton height={16} round={8} />
          </View>
        ))}
      </View>
    </Card>
  );
}

/** A result's section: its heading and a few lines. */
function SectionShape() {
  return (
    <View style={{ gap: space[2] }}>
      <Skeleton width={120} height={18} />
      <Skeleton width="80%" height={14} />
      <Skeleton width="70%" height={14} />
      <Skeleton width="50%" height={12} />
    </View>
  );
}

/** A scenario: its changes on the start side and its result on the other, stacked on a tablet upright and a phone. */
export function ScenarioSkeleton() {
  const t = useTheme();
  const wide = t.layout === 'desktop' || (t.layout === 'tablet' && t.width > t.height);
  const editor = (
    <View style={{ gap: space[4], width: wide ? 400 : '100%' }}>
      <Skeleton width={60} height={12} />
      <Skeleton height={44} round={radius.s} />
      <Skeleton width={240} height={36} round={radius.pill} />
      <Skeleton width={90} height={18} />
      <ChangeShape />
    </View>
  );
  const result = (
    <View style={{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%', gap: space[5] }}>
      <Sentence />
      <KeyDateShape />
      <SectionShape />
      <SectionShape />
    </View>
  );
  return (
    <Busy>
      <Title />
      {t.layout === 'phone' ? (
        <View style={{ gap: space[5] }}>
          <Sentence />
          {editor}
        </View>
      ) : (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: space[8], alignItems: 'flex-start' }}>
          {editor}
          {result}
        </View>
      )}
    </Busy>
  );
}

/** Compare: the answer, the key date's rows and the options side by side, or one card on a phone. */
export function CompareSkeleton() {
  const t = useTheme();
  const columns = t.layout === 'desktop' ? 4 : t.layout === 'tablet' ? 2 : 1;
  return (
    <Busy>
      <Title />
      <Sentence />
      <KeyDateShape />
      <View style={{ flexDirection: 'row', gap: space[4] }}>
        {Array.from({ length: columns }, (_, i) => (
          <Card key={i} padding={space[4]} style={{ flex: 1 }}>
            <View style={{ gap: space[3] }}>
              <Skeleton width="70%" height={18} />
              {[0, 1, 2, 3, 4].map((j) => (
                <View key={j} style={{ gap: space[1] }}>
                  <Skeleton width="50%" height={10} />
                  <Skeleton width="40%" height={14} />
                </View>
              ))}
            </View>
          </Card>
        ))}
      </View>
    </Busy>
  );
}

/**
 * "Risks and issues" on the managers' Today, under "Show more" (docs/spaces-and-registers.md section
 * 4; UX-51, step 2): the live risk register, read as its row-level rules let the reader read it. The
 * risk map of the open risks, titled with how many are open and how many of them need attention; the
 * three open risks that most need attention by the register's one fixed rule (section 6.2), each with
 * its owner and early sign; then the issue log's open issues and the contract's own from the reading,
 * each line naming its list. Each opens where it lives: a risk its sheet in the register, the issue
 * log its view, the contract's issues their review. Only confirmed entries are read, so a draft never
 * counts here.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { IMPACT_WORDS, LIKELIHOOD_WORDS } from '@almodeer/domain';
import { interpolate, openRisksSentence } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { mapRisks } from '../registers/compute';
import { useEntries } from '../registers/data';
import { ENTRY_PLACE, registerHref } from '../registers/registerHref';
import { useReadingState } from '../screens/hooks';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ErrorState, Icon, ListRow, Skeleton, Text } from '../ui';
import { ArrowRightIcon } from '../ui/icons';
import { RiskMap } from '../visuals';
import { issueLines, todayRisks, type IssueLine } from './risks';

/**
 * An entry is written in the language of whoever wrote it, which may not be the reader's. Each value is
 * set apart (a first-strong isolate) so it keeps its own direction inside the line: an English early
 * sign in an Arabic line ends with its own full stop rather than at the far side of the line.
 */
const apart = (text: string) => `⁨${text}⁩`;

export function RisksCard() {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const router = useRouter();
  const entries = useEntries('raid');
  const reading = useReadingState();
  const all = entries.data?.entries ?? [];
  const { open, attention, top, issues } = todayRisks(all, entries.data?.today ?? '');
  const lines = issueLines(t.m, t.locale, { log: issues, contract: reading.data?.counts?.findingsOpen });
  const arrow = <Icon icon={ArrowRightIcon} size={16} color={t.c.inkMuted} directional />;
  const registerOf = (id?: string) => registerHref(ENTRY_PLACE.risk, id);

  const risks = () => {
    if (entries.isError && !entries.data) return <ErrorState onRetry={() => void entries.refetch()} detail={entries.error?.message} />;
    if (!entries.data) {
      return (
        <View style={{ gap: space[3], padding: space[3] }} aria-busy>
          <Skeleton width="50%" />
          <Skeleton width="70%" />
        </View>
      );
    }
    const sentence = openRisksSentence(w, { total: all.filter((e) => e.kind === 'risk').length, open: open.length, attention: attention.length });
    if (open.length === 0) {
      return (
        <Text variant="body" tone="muted" style={{ padding: space[3] }}>
          {sentence}
        </Text>
      );
    }
    // Rated on five points, folded into 3 by 3 on a phone, as the register's own map is (section 6.2).
    const { placed } = mapRisks(open, t.layout === 'phone' ? 3 : 5);
    return (
      <>
        {/* The map's title states its answer, as the register's own page does (design-system section 14.5). */}
        <View style={{ padding: space[3], gap: space[3] }}>
          <Text variant="headline" level={3}>
            {sentence}
          </Text>
          <RiskMap
            risks={placed}
            scale={5}
            top={top.map((e) => e.id)}
            title={sentence}
            words={{ likelihood: LIKELIHOOD_WORDS.map((x) => p.likelihood[x]), impact: IMPACT_WORDS.map((x) => p.impact[x]) }}
            onCellPress={() => router.push(registerOf() as Href)}
          />
        </View>
        {top.length > 0 ? (
          <View role="list" aria-label={t.m.today.risksTop}>
            {top.map((e) => {
              const sign = (e.fields as { earlySign?: unknown }).earlySign;
              return (
                <View key={e.id} role="listitem">
                  <ListRow
                    title={apart(e.title)}
                    subtitle={[e.owner ? interpolate(t.m.today.riskOwner, { name: apart(e.owner.name) }) : t.m.today.riskNoOwner, typeof sign === 'string' && sign.trim() ? interpolate(t.m.today.riskSign, { sign: apart(sign.trim()) }) : null]
                      .filter(Boolean)
                      .join(' · ')}
                    href={registerOf(e.id)}
                    trailing={arrow}
                  />
                </View>
              );
            })}
          </View>
        ) : null}
      </>
    );
  };

  const issueLine = (line: IssueLine, href: string) =>
    line.open ? (
      <ListRow title={line.text} href={href} trailing={arrow} />
    ) : (
      <Text variant="body" tone="muted" style={{ padding: space[3] }}>
        {line.text}
      </Text>
    );

  return (
    <View style={{ gap: space[3] }} testID="overview-risks">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 36 }}>
        <Text variant="title2" level={2} style={{ flex: 1 }}>
          {t.m.today.risksTitle}
        </Text>
        <Button label={t.m.today.openRegister} variant="quiet" size="small" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push(registerOf() as Href)} />
      </View>
      <Card padding={space[2]}>
        {risks()}
        {entries.data ? issueLine(lines.log, registerHref(ENTRY_PLACE.issue)) : null}
        {lines.contract ? issueLine(lines.contract, '/plan/documents/review?tab=issues') : null}
      </Card>
    </View>
  );
}

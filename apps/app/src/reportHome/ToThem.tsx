import type { Stage } from '@almodeer/domain';
import { dayWords, givenSaid, interpolate, managementStage, reportHomeWords, reportsPageWords } from '@almodeer/i18n';
import { Coming, PageHead, TilePage, useLook } from '../kit';
import { unanswered } from '../lib/waiting';
import { useReportsList } from '../reports/data';
import { SentTiles } from '../reports/page/ToYou';
import type { Reports } from '../reports/page/compose';
import { sentToYou } from '../reports/page/words';
import { useReportHomeFacts } from '../status/data';
import { PagesOnPhone, StagesTile } from './Tiles';

/** Whoever follows from outside: the reports that were sent to them, and where the project is. That there is a status isn't said. */
export function ToThem({ stage }: { stage: Stage }) {
  const { locale, m } = useLook();
  const w = reportsPageWords(locale);
  const [sent, facts] = [useReportsList('sent'), useReportHomeFacts()];
  if (!sent.data || unanswered([facts])) return <Coming title={m.nav.spaces.report} failed={sent.error} onRetry={() => void sent.refetch()} />;
  const of: Reports = { today: sent.data.today, waiting: [], sent: sent.data.reports, rules: [] };
  const [latest, oldest] = [of.sent[0], of.sent.at(-1)];
  const given = latest?.sentOn ? givenSaid({ locale, today: of.today }, { count: of.sent.length, party: facts.data?.kind === 'party' ? facts.data.party : null, on: latest.sentOn }) : undefined;
  // How many there are is the page's own line, so their tile says since when.
  const pages = <PagesOnPhone facts={{ reports: oldest?.sentOn ? { words: interpolate(reportHomeWords(locale).since, { date: dayWords(locale, of.today).date(oldest.sentOn) }) } : null, stages: { words: managementStage(locale, stage) } }} />;
  return (
    <TilePage head={<PageHead title={sentToYou(locale, of)} line={given ?? (latest ? undefined : w.reader.empty)} />}>
      {of.sent.length ? <SentTiles of={of} dated={!given} under={pages} /> : pages}
      <StagesTile stage={stage} today={of.today} size="full" />
    </TilePage>
  );
}

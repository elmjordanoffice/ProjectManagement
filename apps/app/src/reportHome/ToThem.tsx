import type { Stage } from '@almodeer/domain';
import { givenSaid, reportsPageWords } from '@almodeer/i18n';
import { Coming, PageHead, Tile, TilePage, useLook, Words } from '../kit';
import { unanswered } from '../lib/waiting';
import { useReportsList } from '../reports/data';
import { SentTiles } from '../reports/page/ToYou';
import type { Reports } from '../reports/page/compose';
import { sentToYou } from '../reports/page/words';
import { useReportHomeFacts } from '../status/data';
import { StagesTile } from './Tiles';

/** The reports that were sent to a client's or a vendor's people, or to whoever follows from outside, and where the project is. That there is a status isn't said. */
export function ToThem({ stage }: { stage: Stage }) {
  const { locale, m } = useLook();
  const w = reportsPageWords(locale);
  const [sent, facts] = [useReportsList('sent'), useReportHomeFacts()];
  if (!sent.data || unanswered([facts])) return <Coming title={m.nav.spaces.report} failed={sent.error} onRetry={() => void sent.refetch()} />;
  const of: Reports = { today: sent.data.today, waiting: [], sent: sent.data.reports, rules: [] };
  const [latest] = of.sent;
  const given = latest?.sentOn ? givenSaid({ locale, today: of.today }, { count: of.sent.length, party: facts.data?.kind === 'party' ? facts.data.party : null, on: latest.sentOn }) : undefined;
  return (
    <TilePage head={<PageHead title={sentToYou(locale, of)} line={given} />}>
      {of.sent.length ? (
        <SentTiles of={of} dated={!given} />
      ) : (
        <Tile size="full" name={m.reports.page.title}>
          <Words tone="mute" style={{ marginTop: 6 }}>
            {w.reader.empty}
          </Words>
        </Tile>
      )}
      <StagesTile stage={stage} today={of.today} size="full" />
    </TilePage>
  );
}

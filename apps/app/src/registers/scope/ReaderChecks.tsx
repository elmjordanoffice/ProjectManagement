import { useState } from 'react';
import { checkSaid, headlines, scopePageWords } from '@almodeer/i18n';
import { FootLinks, Row, Rows, Tile, useLook, Words } from '../../kit';
import { checksBySubject } from '../compute';
import type { Check } from '../data';
import { ExportPanel, type ExportPanelProps } from '../ExportPanel';
import { ScopeFrame, type ScopeViews } from './ScopeFrame';

/** What someone who doesn't manage the project reads of its quality: the checks, by what they check. Delivery and acceptance stay the managers'. */
export function ReaderChecks({ checks, today, views, exportLink }: { checks: readonly Check[]; today: string; views: ScopeViews; exportLink: ExportPanelProps['link'] }) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale);
  const [exporting, setExporting] = useState(false);
  const groups = checksBySubject(checks);
  const passed = checks.filter(({ status }) => status === 'passed').length;
  const state = (check: Check) => m.registerPages.deliverables.checkStatuses[check.status];
  return (
    <>
      <ScopeFrame views={views} says={headlines.scope.checks({ locale, today }, { n: checks.length, passed })}>
        {groups.length ? (
          groups.map((group) => (
            <Tile key={group.key} size={groups.length === 1 ? 'full' : 'half'} name={group.subject} record>
              <Rows label={group.subject}>
                {group.checks.map((check) => (
                  <Row key={check.id} plain name={check.check} note={checkSaid({ locale, today }, { state: state(check), on: check.checkedOn, by: check.checkedBy })} />
                ))}
              </Rows>
            </Tile>
          ))
        ) : (
          <Tile size="full">
            <Words tone="mute">{w.reader.none}</Words>
          </Tile>
        )}
        {groups.length ? <FootLinks ways={[{ words: w.table.export, onPress: () => setExporting(true) }]} /> : null}
      </ScopeFrame>
      <ExportPanel open={exporting} onClose={() => setExporting(false)} title={w.reader.exportTitle} link={exportLink} />
    </>
  );
}

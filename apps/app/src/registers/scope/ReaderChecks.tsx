import { useState } from 'react';
import { View } from 'react-native';
import { headlines, interpolate, pluralise, scopePageWords, slipDay } from '@almodeer/i18n';
import { Act, Heading, Lines, Row, Rows, useLook } from '../../kit';
import { checksBySubject } from '../compute';
import type { Check } from '../data';
import { ExportPanel, type ExportPanelProps } from '../ExportPanel';
import { ScopeFrame, type ScopeViews } from './ScopeFrame';

/** What someone who doesn't manage the project reads of its quality: the checks, by what they check. Delivery and acceptance stay the managers'. */
export function ReaderChecks({ checks, today, views, exportLink }: { checks: readonly Check[]; today: string; views: ScopeViews; exportLink: ExportPanelProps['link'] }) {
  const { locale, m } = useLook();
  const w = scopePageWords(locale);
  const [exporting, setExporting] = useState(false);
  const passed = checks.filter(({ status }) => status === 'passed').length;
  const state = (check: Check) => m.registerPages.deliverables.checkStatuses[check.status];
  return (
    <>
      <ScopeFrame
        views={views}
        says={headlines.scope.checks({ locale, today }, { n: checks.length, passed })}
        top={
          <View style={{ marginTop: 28, gap: 32 }}>
            {checksBySubject(checks).map((group) => (
              <View key={group.key}>
                <Heading size="name">{group.subject}</Heading>
                <Rows label={group.subject}>
                  {group.checks.map((check) => (
                    <Row key={check.id} plain name={check.check} note={<Lines of={[check.checkedOn ? interpolate(w.one.checked, { state: state(check), day: slipDay({ locale, today }, check.checkedOn) }) : state(check)]} />} />
                  ))}
                </Rows>
              </View>
            ))}
            {checks.length ? (
              <Act small onPress={() => setExporting(true)}>
                {w.table.export}
              </Act>
            ) : null}
          </View>
        }
      />
      <ExportPanel open={exporting} onClose={() => setExporting(false)} title={pluralise(locale, w.reader.title, checks.length)} link={exportLink} />
    </>
  );
}

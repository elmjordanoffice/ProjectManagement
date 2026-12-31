import { View } from 'react-native';
import type { RaidKind } from '@almodeer/domain';
import { headlines, type RiskPageWords } from '@almodeer/i18n';
import { Stone } from '../../drawings';
import { Act, Acts, Band, Brief, Col, Cols, Go, LargeThing, NotSaved, Row, Rows, useLook, useTell, Words } from '../../kit';
import { useSession } from '../../state/session';
import { useDraftingState, useStartRegisters } from '../data';
import { ByDeputy } from './Part';
import type { LogPage } from './useLog';

/** In the order a person meets them: what may happen, what has, what we take as true, what we wait for. */
const KINDS: readonly RaidKind[] = ['risk', 'issue', 'assumption', 'dependency'];

/** Risks and issues before anything is in it: how it starts, and what it will hold. */
export function FirstDay({ page, w, onAdd }: { page: LogPage; w: RiskPageWords; onAdd: () => void }) {
  const { locale, layout } = useLook();
  const { project } = useSession();
  const tell = useTell();
  const drafting = useDraftingState();
  const state = drafting.data?.visible ? drafting.data : null;
  const deputy = !!state?.deputy.available;
  const start = useStartRegisters(
    () => tell(w.first.drafting),
    () => undefined,
  );
  const running = page.drafting || start.isPending;
  const phone = layout === 'phone';
  // Nothing more comes into an archived project, so nothing is promised of it.
  if (project?.archivedOn) return <Brief name={w.title} top={<LargeThing says={headlines.risks.noneEver({ locale, today: page.log.today })} />} />;
  return (
    <Brief
      name={w.title}
      top={
        <>
          <LargeThing says={headlines.risks.none({ locale, today: page.log.today })} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
            {page.manages && running && deputy ? <ByDeputy size={18} /> : null}
            <Words tone="mute" style={{ flexShrink: 1, maxWidth: 640 }}>
              {!page.manages ? w.first.reader : running ? w.first.drafting : deputy ? w.first.body : w.first.plain}
            </Words>
          </View>
          {page.edits ? (
            <View style={{ marginTop: phone ? 20 : 26 }}>
              {running ? (
                <Acts>
                  <Act onPress={onAdd}>{w.first.one}</Act>
                </Acts>
              ) : page.started ? (
                <Go wide={phone} onPress={onAdd}>
                  {w.first.one}
                </Go>
              ) : (
                <Acts>
                  <Go wide={phone} waiting={start.isPending} onPress={() => project && start.mutate({ projectId: project.id, language: locale })} landing="start-registers">
                    {w.first.start}
                  </Go>
                  <Act onPress={onAdd}>{w.first.one}</Act>
                </Acts>
              )}
              {start.error ? <NotSaved error={start.error} /> : null}
            </View>
          ) : null}
        </>
      }
    >
      <Band ground="quiet">
        <Words as="title" heading={2}>
          {w.first.title}
        </Words>
        <View style={{ marginTop: 8 }}>
          <Cols>
            <Col of={7}>
              <Rows label={w.first.title}>
                {KINDS.map((kind) => (
                  <Row key={kind} mark={<Stone state="open" />} name={w.first[kind][0]} plain note={w.first[kind][1]} />
                ))}
              </Rows>
            </Col>
          </Cols>
        </View>
      </Band>
    </Brief>
  );
}

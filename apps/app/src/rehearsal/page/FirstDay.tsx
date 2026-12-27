import { View } from 'react-native';
import { headlines, type RehearsalPageWords } from '@almodeer/i18n';
import { Stone } from '../../drawings';
import { Act, Acts, Band, Brief, Col, Cols, Go, LargeThing, NotSaved, Row, Rows, useLook, Words } from '../../kit';
import { useEntries } from '../../registers/data';
import type { RoomPage } from './usePage';

/** Nothing rehearsed yet. What a rehearsal reads is shown as it stands, so it is plain why one held now would find less; it can be held all the same. */
export function FirstDay({ page, w, starting, error, onStart, onChosen }: { page: RoomPage; w: RehearsalPageWords; starting: boolean; error: unknown; /** Null on an archived project, where none can be held. */ onStart: (() => void) | null; onChosen: () => void }) {
  const { locale, layout } = useLook();
  const phone = layout === 'phone';
  const { deputyOn, reads } = page.room;
  const { schedule } = reads;
  // With no Deputy nobody is about to read the contract: what counts is that nothing of it is confirmed.
  const contract = reads.contract === 'unread' && !deputyOn ? 'unconfirmed' : reads.contract;
  const entries = useEntries('raid');
  const n = entries.data?.entries.length;
  const none = contract === 'none' && !schedule;
  const lacks = none ? w.needs.both : contract === 'none' ? w.needs.contract : !schedule ? w.needs.schedule : contract === 'ready' ? null : w.needs.confirmed;
  return (
    <Brief
      name={w.title}
      top={
        <>
          <LargeThing says={(none ? headlines.rehearsal.plan : headlines.rehearsal.none)({ locale, today: page.today })} />
          <Words tone="mute" style={{ marginTop: 8, maxWidth: 640 }}>
            {[w.asks, deputyOn ? null : w.deputy.alone, lacks].filter(Boolean).join(' ')}
          </Words>
          <View style={{ marginTop: phone ? 24 : 28 }}>
            <Acts>
              {!onStart ? null : none ? (
                <>
                  <Go wide={phone} href="/plan/contract">
                    {w.addContract}
                  </Go>
                  <Act small={phone} waiting={starting} onPress={onStart} landing="rehearse">
                    {w.start}
                  </Act>
                </>
              ) : (
                <Go wide={phone} waiting={starting} onPress={onStart} landing="rehearse">
                  {w.start}
                </Go>
              )}
              {/* The rules are for the ways that Deputy writes. */}
              {deputyOn ? (
                <Act small={phone} onPress={onChosen}>
                  {w.ways.more}
                </Act>
              ) : null}
            </Acts>
            {error ? <NotSaved error={error} /> : null}
          </View>
        </>
      }
    >
      <Band ground="quiet">
        <Words as="title" heading={2}>
          {w.reads.title}
        </Words>
        <View style={{ marginTop: 8 }}>
          <Cols>
            <Col of={7}>
              <Rows label={w.reads.title}>
                <Row mark={<Stone state={contract === 'ready' ? 'done' : 'open'} />} name={w.reads.contract} plain end={w.reads[contract]} />
                <Row mark={<Stone state={schedule ? 'done' : 'open'} />} name={w.reads.schedule} plain end={schedule ? w.reads.ready : w.reads.none} />
                <Row mark={<Stone state={n ? 'done' : 'open'} />} name={w.reads.registers} plain end={n === undefined ? undefined : w.entries(n)} />
              </Rows>
            </Col>
          </Cols>
        </View>
      </Band>
    </Brief>
  );
}

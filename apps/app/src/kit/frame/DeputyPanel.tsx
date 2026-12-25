import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { frameWords, pluralise } from '@almodeer/i18n';
import { Stone } from '../../drawings/marks';
import { DeputyStone } from '../../ui/DeputyStone';
import { Icon, type IconComponent } from '../../ui/Icon';
import { CaretDownIcon, CaretRightIcon, CaretUpIcon } from '../../ui/icons';
import type { Press } from '../hand';
import { useLook } from '../look';
import { usePlace } from '../parts/landing';
import { Opened } from '../parts/Panel';
import { useRest } from '../parts/Fold';
import { Unfolds } from '../parts/Unfolds';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import { AskField } from './AskField';
import type { DeputyPanelProps, Draft } from './contract';
import { stoneMark } from './stoneMark';

/** How many drafts stand before the rest are asked for. */
const MOST = 10;

/** Deputy's panel: what it drafted and waits for a person, questions that fit the page, what it did, and the field. It drafts and finds; a person decides. */
export function DeputyPanel({ onClose, drafts, reading, questions, onAsk, did, how, one }: DeputyPanelProps) {
  const { c, locale, m } = useLook();
  const w = frameWords(locale).deputy;
  const [all, setAll] = useState(false);
  const rest = useRest();
  const ready = drafts.filter((d) => d.open);
  const working = drafts.filter((d) => !d.open);
  const shown = all ? ready : ready.slice(0, MOST);
  return (
    <Opened
      inFrame
      shut={m.deputy.close}
      onClose={onClose}
      {...(one ?? {
        title: m.deputy.title,
        step: 'all',
        mark: (
          <View {...stoneMark('here')}>
            <DeputyStone size={22} />
          </View>
        ),
        foot: (
          <>
            {onAsk ? <AskField label={w.field} ask={w.ask} onAsk={onAsk} /> : null}
            <Words as="small" weight="500" tone="mute">
              {w.foot}
            </Words>
          </>
        ),
      })}
    >
      {one ? (
        one.children
      ) : (
        <>
          {drafts.length || reading ? null : (
            <View role="status" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
              <Stone state="done" />
              <Words weight="500">{w.clear}</Words>
            </View>
          )}
          {ready.length ? (
            <Group title={w.drafted} count={ready.length}>
              {shown.map((draft, i) => (
                <DraftRow key={draft.id} draft={draft} first={i === 0} />
              ))}
              {ready.length > shown.length ? <Row to={{ onPress: () => rest(ready[shown.length]!.landing, () => setAll(true)) }} words={pluralise(locale, w.more, ready.length - shown.length)} icon={CaretDownIcon} /> : null}
            </Group>
          ) : null}
          {reading}
          {working.length ? (
            <Group title={w.working} apart={ready.length > 0 || !!reading}>
              {working.map((draft, i) => (
                <DraftRow key={draft.id} draft={draft} first={i === 0} />
              ))}
            </Group>
          ) : null}
          {onAsk && questions.ask.length ? (
            <Group title={questions.about === 'page' ? w.askPage : w.askProject} apart>
              {questions.ask.map((question, i) => (
                <Row key={question} to={{ onPress: () => onAsk(question) }} words={question} icon={CaretRightIcon} first={i === 0} />
              ))}
            </Group>
          ) : null}
          {did ? <Fold title={w.did}>{did}</Fold> : null}
          {how ? (
            <View style={line(c.hair)}>
              <Leads to={how} words={how.words} icon={CaretRightIcon} />
            </View>
          ) : null}
        </>
      )}
    </Opened>
  );
}

function Group({ title, count, apart = false, children }: { title: string; count?: number; apart?: boolean; children: ReactNode }) {
  return (
    <View style={{ marginTop: apart ? 26 : 0, marginBottom: 4 }}>
      <Words as="note" weight="600" heading={3}>
        {count === undefined ? title : `${title} ${count}`}
      </Words>
      <View role="list" aria-label={title}>
        {children}
      </View>
    </View>
  );
}

/** The line over a row, for all but the first of a group. */
const line = (colour: string) => ({ borderTopWidth: 1, borderColor: colour });

function DraftRow({ draft, first }: { draft: Draft; first: boolean }) {
  const { c } = useLook();
  const node = usePlace<TargetNode>(draft.landing);
  const words = (
    <>
      <View style={{ flex: 1 }}>
        <Words as="small" weight="500" tone="mute">
          {draft.kind}
        </Words>
        <Words record="whole" tight balance={false} weight="500">
          {draft.words}
        </Words>
      </View>
      {draft.open ? <Icon icon={CaretRightIcon} directional weight="bold" size={14} color={c.mute} /> : null}
    </>
  );
  const look = { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 10 } as const;
  return (
    <View role="listitem" style={first ? null : line(c.hair)}>
      {draft.open ? (
        <Target ref={node} to={draft.open} style={look}>
          {words}
        </Target>
      ) : (
        <View style={look}>{words}</View>
      )}
    </View>
  );
}

function Row({ first = false, ...leads }: { to: Press; words: string; icon: IconComponent; first?: boolean }) {
  const { c } = useLook();
  return (
    <View role="listitem" style={first ? null : line(c.hair)}>
      <Leads {...leads} />
    </View>
  );
}

/** Words that lead somewhere, as wide as the panel. */
function Leads({ to, words, icon }: { to: Press; words: string; icon: IconComponent }) {
  const { c } = useLook();
  return (
    <Target to={to} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, paddingVertical: 10 }}>
      <View style={{ flex: 1 }}>
        <Words tight weight="500">
          {words}
        </Words>
      </View>
      <Icon icon={icon} directional weight="bold" size={14} color={c.mute} />
    </Target>
  );
}

/** What stands closed until it is asked for: what Deputy did. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const { c } = useLook();
  const [open, setOpen] = useState(false);
  return (
    <View style={[line(c.hair), { marginTop: 22 }]}>
      <Target to={{ onPress: () => setOpen(!open) }} aria-expanded={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52 }}>
        <View style={{ flex: 1 }}>
          <Words tight weight="500">
            {title}
          </Words>
        </View>
        <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={14} color={c.mute} />
      </Target>
      <Unfolds open={open} style={{ paddingBottom: 16 }}>
        {children}
      </Unfolds>
    </View>
  );
}

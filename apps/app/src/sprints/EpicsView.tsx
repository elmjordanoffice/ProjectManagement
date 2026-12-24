/** The epics: how much of each is done, and under each what is in it. */
import { useState, type ComponentRef, type RefObject } from 'react';
import { View } from 'react-native';
import { countedInItemsText, epicsSentenceText, type SprintPageWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Field, Go, NotSaved, Panel, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { RowStyle } from '../schedule/RowStyle';
import { useSession } from '../state/session';
import type { BacklogPage } from './data';
import { GroupHead, ItemLine, Some } from './ItemRows';
import { homeOf } from './Panels';
import { StripOf } from './ReleaseStrip';
import { useLineKeys } from './useLineKeys';
import { useSave } from './useWork';
import { releaseLabel } from './words';

export function EpicsView({ page, w, area, onOpen, onAdd }: { page: BacklogPage; w: SprintPageWords; area: RefObject<ComponentRef<typeof View> | null>; onOpen: (id: string) => void; onAdd: (() => void) | undefined }) {
  const { c, locale, layout, scale } = useLook();
  const { epics } = page;
  const b = w.backlog.epics;
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useLineKeys(area);
  if (!epics.length)
    return (
      <View style={{ gap: 14, paddingTop: 12, maxWidth: 480 }}>
        <View style={{ gap: 4 }}>
          <Words as="title" heading={2}>
            {b.none.title}
          </Words>
          <Words tone="mute">{b.none.words}</Words>
        </View>
        {onAdd ? (
          <View style={{ flexDirection: 'row' }}>
            <Second onPress={onAdd}>{w.backlog.addEpic}</Second>
          </View>
        ) : null}
      </View>
    );
  const done = epics.filter((e) => e.scope > 0 && e.done >= e.scope).length;
  const beside = layout !== 'phone' && scale < 1.5;
  return (
    <View style={{ gap: 18, paddingTop: 8 }}>
      <RowStyle hover={c.hover} />
      <View testID="epics-sentence">
        <Words as="title" heading={2}>
          {epicsSentenceText(locale, { total: epics.length, done })}
        </Words>
      </View>
      <View>
        {epics.map((e) => {
          const shown = open[e.id] ?? false;
          const strip = <StripOf items={e.items} unit={e.unit} most={320} />;
          const unsized = e.unit === 'items' && e.unestimated > 0 && page.estimates === 'points';
          const note = [e.scope ? w.doneOf(w.tally, e.unit, e.done, e.scope) : null, e.release ? w.fill(b.most, { release: releaseLabel(locale, e.release) }) : null].filter(Boolean).join(' · ') || b.empty;
          return (
            <View key={e.id} role="group" aria-label={e.name}>
              <GroupHead id={e.id} name={e.name} record note={note} folded={!shown} onFold={() => setOpen({ ...open, [e.id]: !shown })} end={beside && e.scope ? <View style={{ width: layout === 'desktop' ? 320 : 220 }}>{strip}</View> : null} />
              {beside || !e.scope ? null : <View style={{ paddingVertical: 8 }}>{strip}</View>}
              {shown ? (
                <View style={{ paddingBottom: 18 }}>
                  {unsized ? (
                    <Words as="note" tone="mute" style={{ paddingVertical: 8 }}>
                      {countedInItemsText(locale, e.unestimated)}
                    </Words>
                  ) : null}
                  {e.items.length ? (
                    <Some of={e.items} w={w}>
                      {(item) => {
                        const at = item.status === 'done' ? w.backlog.groups.done : item.sprint ? w.sprint(item.sprint) : null;
                        return <ItemLine key={item.id} item={item} w={w} chosen={item.status === 'done'} note={[item.release ? releaseLabel(locale, item.release) : null, at].filter(Boolean).join(' · ') || null} onOpen={() => onOpen(item.id)} />;
                      }}
                    </Some>
                  ) : (
                    <Words as="note" tone="mute" style={{ paddingVertical: 14 }}>
                      {b.empty}
                    </Words>
                  )}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function AddEpicPanel({ page, w, onClose }: { page: BacklogPage; w: SprintPageWords; onClose: () => void }) {
  const client = useTRPCClient();
  const { project } = useSession();
  const save = useSave();
  const [name, setName] = useState('');
  const { epics, addEpic } = w.backlog;
  const add = () => name.trim() && save.run(() => client.backlog.add.mutate({ projectId: project!.id, kind: 'epic', name: name.trim(), parentId: homeOf(page), criteria: [] }), w.named(epics.added, name.trim()), onClose);
  return (
    <Panel
      open
      onClose={onClose}
      title={addEpic}
      sub={
        <Words as="note" tone="mute">
          {epics.none.words}
        </Words>
      }
      fills
      foot={
        <Go wide waiting={save.busy} notYet={name.trim() ? null : epics.name} onPress={add}>
          {w.add.add}
        </Go>
      }
    >
      <View style={{ gap: 14 }}>
        <Field label={epics.name} value={name} onChange={(v) => setName(v.slice(0, 300))} onSubmit={add} focused />
        {save.why ? <NotSaved why={save.why} /> : null}
      </View>
    </Panel>
  );
}

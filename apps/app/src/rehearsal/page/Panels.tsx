import type { RehearsalPageWords } from '@almodeer/i18n';
import { ListPanel, Panel, Words } from '../../kit';
import type { Rehearsal, Room } from '../data';

/** The rules behind the order of the ways, and why one is dropped. */
export function Chosen({ open, onClose, of, w }: { open: boolean; onClose: () => void; of: Rehearsal | null; w: RehearsalPageWords }) {
  const dropped = of?.waysState === 'done' && of.dropped ? w.keptOf(of.kept ?? 0, of.dropped) : null;
  return (
    <Panel open={open} onClose={onClose} title={w.ways.more}>
      <Words>{w.order}</Words>
      <Words style={{ marginTop: 14 }}>{w.droppedWhy}</Words>
      {dropped ? (
        <Words weight="600" style={{ marginTop: 14 }}>
          {dropped}
        </Words>
      ) : null}
    </Panel>
  );
}

/** Every rehearsal before the one that is open, the latest first. Each opens as it was kept. */
export function Earlier({ open, onClose, room, w }: { open: boolean; onClose: () => void; room: Room; w: RehearsalPageWords }) {
  return (
    <ListPanel
      open={open}
      onClose={onClose}
      title={w.ways.earlier}
      note={w.earlierNote}
      groups={[{ id: 'earlier', items: room.earlier.map((e) => ({ id: e.id, name: w.day(e.heldOn), note: e.heldBy ?? undefined, open: { href: `/plan/rehearsal/${e.id}` } })) }]}
    />
  );
}

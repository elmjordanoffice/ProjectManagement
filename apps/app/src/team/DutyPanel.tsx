import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { RACI, type RaciLetter } from '@almodeer/domain';
import type { TeamOwed, TeamPageWords } from '@almodeer/i18n';
import { Bits } from '../health/Bits';
import { Go, NotSaved, Panel, Words } from '../kit';
import { WhoPick, WhoPicks, type Pickable } from '../registers/log/WhoPick';
import { Asks } from '../stakeholders/panelParts';
import { faceOf } from './useTeam';
import { changesOf, inOrder, withPart, type Duty, type Party } from './view';

const SIDES: readonly Party['kind'][] = ['internal', 'sponsor', 'client', 'vendor', 'partner'];

/** Who answers for a piece of work, who does it, who is asked and who is told: one part a person, all kept with one press. */
export function DutyPanel({ of: duty, due, parties, me, w, saving, error, onSave, onClose }: { of: Duty; due: TeamOwed | null; parties: readonly Party[]; me: string; w: TeamPageWords; saving: boolean; error: unknown; onSave: (parts: Record<RaciLetter, readonly string[]>) => void; onClose: () => void }) {
  const [parts, setParts] = useState<Record<RaciLetter, string[]>>(() => Object.fromEntries(RACI.map((l) => [l, duty.parts[l].map((p) => p.id)])) as Record<RaciLetter, string[]>);
  const people = useMemo((): Pickable[] => {
    const all = [...parties].sort((a, b) => SIDES.indexOf(a.kind) - SIDES.indexOf(b.kind)).flatMap((party) => inOrder(party.people).map((p) => ({ id: p.id, onProject: p.onProject, ...faceOf(p, party.kind, me) })));
    // Whoever has left the project and still holds a part of it can be let go here.
    const gone = RACI.flatMap((l) => duty.parts[l]).filter((p) => !all.some((x) => x.id === p.id));
    return [...all, ...gone.map((p) => ({ id: p.id, onProject: false, ...faceOf({ name: p.name, email: null }, 'internal', me) }))];
  }, [parties, duty, me]);
  const give = (letter: RaciLetter, ids: readonly string[]) => setParts(withPart(parts, letter, ids));
  const changed = changesOf(duty.parts, parts).length > 0;
  const d = w.duties;
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={duty.name}
      named
      sub={due ? <Bits of={w.owedOf(due).line} /> : undefined}
      foot={
        <View style={{ gap: 10 }}>
          {error ? <NotSaved error={error} /> : null}
          <Go wide onPress={() => onSave(parts)} waiting={saving} notYet={changed ? null : d.nothing}>
            {d.save}
          </Go>
        </View>
      }
    >
      <View style={{ gap: 26, paddingBottom: 12 }}>
        <Asks label={d.parts.A} {...(parts.A.length > 1 ? { error: d.several } : null)}>
          {parts.A.length > 1 ? (
            // Two people hold it already: letting go of one is the only way on.
            <WhoPicks label={d.parts.A} people={people} chosen={parts.A} onChoose={(ids) => give('A', ids)} others={d.others} />
          ) : (
            <WhoPick label={d.parts.A} people={people} chosen={parts.A[0] ?? null} onChoose={(id) => give('A', id ? [id] : [])} others={d.others} />
          )}
        </Asks>
        {(['R', 'C', 'I'] as const).map((letter) => (
          <Asks key={letter} label={d.parts[letter]}>
            <WhoPicks label={d.parts[letter]} people={people} chosen={parts[letter]} onChoose={(ids) => give(letter, ids)} others={d.others} />
          </Asks>
        ))}
        <Words as="note" tone="mute">
          {d.one}
        </Words>
      </View>
    </Panel>
  );
}

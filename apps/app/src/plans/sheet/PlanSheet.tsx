/**
 * A plan as its reader gets it: whose it is, its name, and its sections in its own language. The one who writes it has the
 * same sheet with a way into each section; the one who approves it and the one who reads it see it as it is.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { SectionValue } from '@almodeer/domain';
import { interpolate, planPageWords } from '@almodeer/i18n';
import { Loading, Part, useLook, Words } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { Letterhead, SheetTitle } from '../../kit/sheet';
import { useGrowth } from '../../kit/useGrowth';
import { partName, sectionWordsIn, type PlanPart } from '../parts';
import { DatesPart } from './Dates';
import { ColumnsPart, EntriesPart } from './Entries';
import { ListPart, TextPart } from './Lines';
import { useOnSheet } from './onSheet';
import { PaymentsPart } from './Payments';
import { Pencil } from './Pencil';
import { PeoplePart } from './People';
import { RaciPart } from './Raci';

/** What the pencil takes beside a section's name, with the room before it. */
const PENCIL = 40;

export interface PlanSheetProps {
  name: string;
  from: string;
  project: string;
  parts: readonly PlanPart[];
  onChange?: ((part: PlanPart) => void) | undefined;
  /** What stands under a section's heading before its words: what someone else wrote in it meanwhile. */
  before?: ((part: PlanPart) => ReactNode) | undefined;
  foot?: ReactNode;
}

export function PlanSheet({ name, from, project, parts, onChange, before, foot }: PlanSheetProps) {
  return (
    <>
      <Part first>
        <Letterhead from={from} project={project} />
        <SheetTitle>{name}</SheetTitle>
      </Part>
      {parts.map((part) => (
        <Section key={part.key} part={part} alone={parts.length === 1} onChange={onChange && (() => onChange(part))} before={before?.(part)} />
      ))}
      {foot}
    </>
  );
}

function Section({ part, alone, onChange, before }: { part: PlanPart; /** Its plan has no other, so the plan's own name says what it is. */ alone: boolean; onChange: (() => void) | undefined; before: ReactNode }) {
  const { locale } = useLook();
  const { desk, inPlace, spot } = useOnSheet();
  const { reader, words } = useSheet();
  const [near, setNear] = useState(false);
  const title = partName(locale, desk.page.kind, part);
  const grows = useGrowth(words - (onChange ? PENCIL : 0), [{ words: title, as: 'name' }]);
  const { content } = desk;
  // What is typed over in place needs its pencil only when someone is there. A table is changed nowhere else.
  const always = !inPlace || part.defs.some((d) => d.block === 'table');
  return (
    <Part ref={spot(`part:${part.key}`)}>
      <View onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)}>
        {alone ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 8, marginBottom: 10 }}>
            <Words as="name" heading={3} landing grows={grows} style={{ flexShrink: 1, flexGrow: 1 }}>
              {title}
            </Words>
            {onChange ? <Pencil label={interpolate(planPageWords(reader).edit.open, { section: partName(reader, desk.page.kind, part) })} shown={always || near} onPress={onChange} landing={`pencil:${part.key}`} /> : null}
          </View>
        )}
        {before}
        <Body part={part} title={title} value={content.sections[part.defs[0]!.key]!} />
      </View>
    </Part>
  );
}

const unwritten = (value: SectionValue) => (value.block === 'text' ? !value.text.trim() : value.block === 'list' ? !value.items.length : !value.rows.length);

function Body({ part, title, value }: { part: PlanPart; title: string; value: SectionValue }): ReactNode {
  const { locale } = useLook();
  const { desk } = useOnSheet();
  const { kind } = desk.page;
  const [def] = part.defs;
  const { sections } = desk.content;
  // Deputy is still writing: what it has yet to write shows as words on their way.
  if (desk.drafting && part.defs.every((d) => unwritten(sections[d.key]!))) return <Loading blocks={[{ kind: 'words', count: 1 }]} />;
  if (part.key === 'dates') {
    const [deliverables, milestones] = part.defs.map((d) => sections[d.key]!);
    return deliverables?.block === 'table' && milestones?.block === 'table' ? <DatesPart deliverables={deliverables} milestones={milestones} /> : null;
  }
  switch (value.block) {
    case 'text':
      return <TextPart section={part.key} title={title} value={value} lede={kind === 'charter' && part.key === 'purpose'} />;
    case 'list':
      return <ListPart section={part.key} title={title} value={value} />;
    case 'matrix':
      return <RaciPart section={part.key} value={value} />;
    case 'table': {
      if (def?.block !== 'table') return null;
      if (part.key === 'payments') return <PaymentsPart value={value} />;
      if (part.key === 'people') return <PeoplePart value={value} />;
      const names = sectionWordsIn(locale, kind, part.key).columns ?? {};
      const table = { section: part.key, value, columns: def.columns, names };
      if (kind !== 'schedule') return <EntriesPart {...table} />;
      if (part.key === 'milestones') return <ColumnsPart {...table} />;
      // Releases follow the milestones: where each has the days of its own milestone above, they aren't said again.
      const above = sections.milestones?.block === 'table' ? sections.milestones.rows : [];
      const again = value.rows.every(({ cells }) => above.some((m) => m.cells.milestone === cells.milestone && m.cells.contract === cells.due && m.cells.planned === cells.planned));
      return again ? <ColumnsPart {...table} columns={def.columns.filter((x) => x.key !== 'due' && x.key !== 'planned')} /> : <EntriesPart {...table} />;
    }
  }
}


/**
 * A plan as its reader gets it: whose it is, its name, and its sections in its own language. The one who writes it has the
 * same sheet with a way into each section; the one who approves it and the one who reads it see it as it is.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { SectionValue } from '@almodeer/domain';
import { interpolate, planPageWords } from '@almodeer/i18n';
import { Loading, Part, Target, useLook, Words, type TargetNode } from '../../kit';
import { useSheet } from '../../kit/Paper';
import { usePlace } from '../../kit/parts/landing';
import { Letterhead, SheetTitle } from '../../kit/sheet';
import { Icon } from '../../ui/Icon';
import { PencilSimpleIcon } from '../../ui/icons';
import { partName, sectionWordsIn, type PlanPart } from '../parts';
import { DatesPart } from './Dates';
import { ColumnsPart, EntriesPart } from './Entries';
import { ListPart, TextPart } from './Lines';
import { useOnSheet } from './onSheet';
import { PaymentsPart } from './Payments';
import { PeoplePart } from './People';
import { RaciPart } from './Raci';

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
  const { reader } = useSheet();
  const [near, setNear] = useState(false);
  const title = partName(locale, desk.page.kind, part);
  const { content } = desk;
  // What is typed over in place needs its pencil only when someone is there. A table is changed nowhere else.
  const always = !inPlace || part.defs.some((d) => d.block === 'table');
  return (
    <Part ref={spot(`part:${part.key}`)}>
      <View onPointerEnter={() => setNear(true)} onPointerLeave={() => setNear(false)} onFocus={() => setNear(true)} onBlur={() => setNear(false)}>
        {alone ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', columnGap: 8, marginBottom: 10 }}>
            <Words as="name" heading={3} landing style={{ flexShrink: 1, flexGrow: 1 }}>
              {title}
            </Words>
            {onChange ? <Pencil section={partName(reader, desk.page.kind, part)} shown={always || near} onPress={onChange} landing={`pencil:${part.key}`} /> : null}
          </View>
        )}
        {before}
        <Body part={part} title={title} value={content.sections[part.defs[0]!.key]!} />
      </View>
    </Part>
  );
}

/** The way into a section. It stands in its heading's line and makes it no taller. */
function Pencil({ section, shown, onPress, landing }: { section: string; shown: boolean; onPress: () => void; landing: string }) {
  const { c, letters, layout, scale } = useLook();
  const { reader } = useSheet();
  const node = usePlace<TargetNode>(landing);
  const [on, setOn] = useState(false);
  const line = letters('name').lineHeight;
  return (
    <Target
      ref={node}
      to={{ onPress }}
      aria-label={interpolate(planPageWords(reader).edit.open, { section })}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      style={({ hovered }) => ({ width: 44, height: 44, marginVertical: (line - 44) / 2, marginEnd: layout === 'phone' ? -12 : -13, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: hovered ? c.hover : undefined, opacity: shown || on ? 1 : 0 })}
    >
      {({ hovered }) => <Icon icon={PencilSimpleIcon} size={18 * Math.min(scale, 1.4)} color={hovered ? c.ink : c.mute} />}
    </Target>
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
      return kind === 'schedule' && part.key === 'milestones' ? <ColumnsPart {...table} /> : <EntriesPart {...table} />;
    }
  }
}


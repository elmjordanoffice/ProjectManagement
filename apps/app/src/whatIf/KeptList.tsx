import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { useLook } from '../kit/look';
import { Drop, Menu } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { domProps } from '../ui/web';
import { gainOf, type Option, type WhatIf } from './useWhatIf';

/** What stands under an option's name: what it does to the end date, and whether it is kept. */
export function underOf({ w, base }: Pick<WhatIf, 'w' | 'base'>, option: Option): string {
  if (option.state === 'moved') return option.record?.applied ? w.fill(w.list.moved, { date: w.day(option.record.applied.on) }) : w.list.inPlan;
  const gain = option.dates ? gainOf(w, option.dates, base) : w.list.waiting;
  return option.state === 'kept' ? gain : `${gain} · ${option.state === 'fresh' ? w.list.fresh : w.list.edited}`;
}

const listed = (options: readonly Option[]) => [
  { id: 'kept', of: options.filter((o) => o.state !== 'moved') },
  { id: 'moved', of: options.filter((o) => o.state === 'moved') },
];

/** Every change that was kept or is being tried, each with what it does to the end date on the forecast that is chosen. */
export function KeptList({ page }: { page: WhatIf }) {
  const { w, options, chosen, see, base, hrefOf, dates } = page;
  const { c } = useLook();
  const [kept, moved] = listed(options);
  const item = (option: Option) => {
    const open = chosen?.key === option.key;
    return (
      <Target
        key={option.key}
        to={{ href: hrefOf(option) as string, before: () => see(option) }}
        ring="inside"
        {...domProps({ 'aria-current': open ? 'true' : undefined })}
        style={({ hovered }) => ({ marginStart: -14, paddingVertical: 10, paddingHorizontal: 12, borderRadius: corners.card, borderWidth: 2, borderColor: open ? c.ink : 'transparent', backgroundColor: hovered && !open ? c.hover : 'transparent', gap: 3 })}
      >
        <Words as="note" weight="500" record="longer" balance>
          {option.name}
        </Words>
        <Words as="small" tone="mute">
          {underOf(page, option)}
        </Words>
      </Target>
    );
  };
  return (
    <View role="navigation" aria-label={w.list.label}>
      {kept!.of.length ? (
        <View style={{ marginBottom: 4 }}>
          <Words as="small" tone="mute">
            {w.keyed(base === 'pace' ? w.list.eachPace : w.list.eachPlan, dates.planAsIs.key.name)}
          </Words>
        </View>
      ) : null}
      {kept!.of.map(item)}
      {moved!.of.length ? (
        <View style={{ marginTop: 18, marginBottom: 4 }}>
          <Words as="small" tone="mute">
            {w.list.inPlan}
          </Words>
        </View>
      ) : null}
      {moved!.of.map(item)}
    </View>
  );
}

/** The same on a tablet and a phone: the open one's name, and the others under it. */
export function KeptMenu({ page }: { page: WhatIf }) {
  const { w, options, chosen, see } = page;
  if (!chosen) return null;
  return (
    <Menu
      label={w.list.label}
      button={(way) => (
        <Drop record said={`${w.list.label}: ${w.name1(chosen.name)}`} {...way}>
          {chosen.name}
        </Drop>
      )}
      groups={listed(options).map(({ of }) => of.map((option) => ({ words: option.name, record: true, note: underOf(page, option), on: option.key === chosen.key, onPress: () => see(option) })))}
    />
  );
}

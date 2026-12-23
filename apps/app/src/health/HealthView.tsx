/**
 * Project health (docs/ui/pages/roles.md section 16): seven areas, each with its checks as stones and its reason in one
 * line. The worst is open and shows what is wrong in it, with the one thing that helps most and everything that was
 * checked; the finish shows how it is worked out under Schedule. It explains a project and decides nothing: no area sets
 * the status. Managers only.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { healthHeadline, healthPageWords, type RingDomainWord } from '@almodeer/i18n';
import { Band, Brief, LargeThing, StonesKey, useInFrame, useLook, Words } from '../kit';
import { Icon } from '../ui/Icon';
import { LockSimpleIcon } from '../ui/icons';
import { scrollToPart } from '../ui/web';
import { Areas } from './Areas';
import { areasOf, countAreas, firstOpen, healthAt, keyOf } from './compose';
import type { HealthActs, HealthSeen } from './contract';
import { Finish } from './Finish';
import { AREA, OpenArea } from './OpenArea';

export interface HealthViewProps {
  seen: HealthSeen;
  acts: HealthActs;
  /** The area its link names, and what stands open. */
  opens?: { area?: RingDomainWord | undefined; list?: boolean; method?: boolean } | undefined;
}

export function HealthView({ seen, acts, opens }: HealthViewProps) {
  const { c, locale, m, layout, scale, still } = useLook();
  const w = healthPageWords(locale);
  const name = m.sponsor.report.pages.health;
  useInFrame({ name, back: { words: m.nav.spaces.report, href: '/report' } });
  const at = healthAt(locale, seen);
  const areas = areasOf(at, seen.rings);
  const [chosen, setChosen] = useState<RingDomainWord | null>(opens?.area ?? null);
  const area = areas.find(({ domain }) => domain === chosen) ?? firstOpen(areas);
  const phone = layout === 'phone';
  // Large letters leave no room for it beside the page's name on a phone.
  const under = phone && scale >= 1.25;
  const only = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon icon={LockSimpleIcon} size={16} color={c.mute} />
      <Words as="note" tone="mute">
        {w.only}
      </Words>
    </View>
  );
  const open = (domain: RingDomainWord) => {
    setChosen(domain);
    // Its areas fill a phone's screen, so what one holds is brought into sight. The keyboard stays on it.
    if (phone) requestAnimationFrame(() => scrollToPart(AREA, still));
  };
  return (
    <Brief
      name={name}
      end={under ? undefined : only}
      ends={area.domain === 'schedule' ? 'paper' : 'quiet'}
      top={
        <>
          <LargeThing says={healthHeadline(at, countAreas(seen.rings))} />
          {under ? <View style={{ marginTop: 6 }}>{only}</View> : null}
          <View style={{ marginTop: phone ? 16 : 40 }}>
            <Areas areas={areas} open={area.domain} onOpen={open} />
          </View>
          <View style={{ marginTop: phone ? 0 : 6 }}>
            <StonesKey of={keyOf(locale, seen.rings)} />
          </View>
        </>
      }
    >
      <Band ground="quiet">
        <OpenArea key={area.domain} at={at} seen={seen} area={area} acts={acts} opens={opens} />
      </Band>
      {area.domain === 'schedule' ? (
        <Band>
          <Finish at={at} seen={seen} opens={opens} />
        </Band>
      ) : null}
    </Brief>
  );
}

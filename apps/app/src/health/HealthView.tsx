/**
 * Project health (docs/ui/pages/roles.md section 16) as a page of tiles: the area that is worst off first, with the one
 * thing that helps it most, then the next, then the other areas. Each says its one reason and counts its checks, and the
 * arrow opens what stands behind it. It explains a project and decides nothing: no area sets the status. Managers only.
 */
import { healthHeadline, healthPageWords, reportHomeWords } from '@almodeer/i18n';
import { CountKey, GroupHeading, PageHead, TilePage, useLook, useTilesInFrame } from '../kit';
import { AsSponsor, AsSponsorBelow } from '../status/AsSponsor';
import { AreaTile, IS, LeadArea } from './AreaTile';
import { areasOf, countAreas, healthAt, standsFirst, tallyOf } from './compose';
import type { HealthActs, HealthSeen } from './contract';

export function HealthView({ seen, acts }: { seen: HealthSeen; acts: HealthActs }) {
  const { locale, m, layout } = useLook();
  const w = healthPageWords(locale);
  const name = m.sponsor.report.pages.health;
  useTilesInFrame({ name, back: { words: m.nav.spaces.report, href: '/report' } });
  const at = healthAt(locale, seen);
  const areas = areasOf(at, seen.rings);
  const { lead, next, others } = standsFirst(at, areas, seen);
  const each = { at, seen, acts };
  // One key for the marks of all of them: a tile's own line leaves out what is fine and what isn't known.
  const { key } = reportHomeWords(locale);
  const marks = tallyOf(areas.flatMap(({ checks }) => checks)).map(({ state }) => ({ is: IS[state], words: key[IS[state] === 'due' ? 'none' : IS[state]] }));
  return (
    <TilePage head={<PageHead title={healthHeadline(at, countAreas(areas)).lines.join(' ')} line={`${name}. ${w.only}`} end={layout === 'phone' ? undefined : <AsSponsor />} below={layout === 'phone' ? <AsSponsorBelow /> : undefined} />}>
      {lead ? <LeadArea {...each} area={lead} size={next ? 'lead' : 'full'} /> : null}
      {next ? <AreaTile {...each} area={next} size="beside" asks /> : null}
      {lead ? <GroupHeading end={<CountKey parts={marks} />}>{w.others}</GroupHeading> : null}
      {others.map((area) => (
        // Two to a phone's row are too narrow for an area's name and the line under it.
        <AreaTile key={area.domain} {...each} area={area} size={lead || layout === 'phone' ? 'third' : 'small'} />
      ))}
    </TilePage>
  );
}

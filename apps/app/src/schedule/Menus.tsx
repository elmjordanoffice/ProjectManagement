import type { ScheduleWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Drop, Menu, Tool, type MenuWay } from '../kit/parts';
import { weekdayName } from '../plan/format';
import { useCanUndo } from '../plan/actions';
import type { PlanSnapshot } from '../plan/data';
import type { PlanFilter } from '../plan/visibleRows';
import {
  ArrowUUpLeftIcon,
  ArrowUUpRightIcon,
  CalendarDotsIcon,
  CalendarPlusIcon,
  CheckCircleIcon,
  ClipboardTextIcon,
  DiamondIcon,
  DotsThreeIcon,
  DownloadSimpleIcon,
  FunnelSimpleIcon,
  LinkSimpleIcon,
  ListBulletsIcon,
  PathIcon,
  StackIcon,
  UploadSimpleIcon,
  UserPlusIcon,
} from '../ui/icons';
import type { Zoom } from './layout';
import { useFinger } from './mark';
import type { SchedulePage } from './useSchedule';

/** The words and numbers of the filters. What is late has a red number; one that would leave nothing isn't offered. */
export function filtersOf(page: Pick<SchedulePage, 'w' | 'counts' | 'toStartOnly'>, short: boolean): { id: PlanFilter; words: string; count: number; late?: boolean }[] {
  const { w, counts, toStartOnly } = page;
  const words = short ? w.filtersShort : w.filters;
  return [
    { id: 'all', words: words.all, count: counts.all },
    { id: 'late', words: words.late, count: counts.late, late: true },
    { id: 'behind', words: toStartOnly ? words.toStart : words.behind, count: counts.behind },
    { id: 'conflicts', words: words.conflicts, count: counts.conflicts },
    { id: 'dates', words: words.dates, count: counts.dates },
    { id: 'critical', words: words.critical, count: counts.critical },
    { id: 'mine', words: words.mine, count: counts.mine },
  ];
}

/** "Sunday to Thursday" where the days follow each other, else each by name; and how many holidays are set. */
export function weekOf({ workingWeekdays, holidays }: PlanSnapshot['calendar'], w: ScheduleWords, locale: 'en' | 'ar'): string {
  const on = new Set(workingWeekdays);
  const first = [...on].find((d) => !on.has((d + 6) % 7));
  const run = first === undefined ? [...on] : Array.from({ length: on.size }, (_, i) => (first + i) % 7);
  const follows = run.length > 2 && run.every((d) => on.has(d));
  const name = (d: number) => weekdayName(locale, d);
  const week = follows ? w.fill(w.week.run, { first: name(run[0]!), last: name(run.at(-1)!) }) : w.list([...on].sort().map(name));
  return holidays.length ? w.count(w.holidays, holidays.length, { week }) : w.fill(w.noHolidays, { week });
}

/** What can be drawn over the days besides the work. */
function layersOf({ w, layers, toggleLayer, counts, snapshot, every }: SchedulePage, desktop: boolean): MenuWay[] {
  const { baseline } = snapshot;
  const moved = every.filter((row) => row.work.baseline).length;
  const l = w.layers;
  return [
    { words: l.path, note: counts.critical ? w.count(l.pathNote, counts.critical) : l.pathDone, icon: PathIcon, on: layers.path, onPress: () => toggleLayer('path') },
    { words: l.links, note: l.linksNote, icon: LinkSimpleIcon, on: layers.links, onPress: () => toggleLayer('links') },
    ...(desktop ? [{ words: l.names, note: l.namesNote, icon: UserPlusIcon, on: layers.names, onPress: () => toggleLayer('names') }] : []),
    baseline
      ? { words: l.baseline, note: moved ? w.count(l.baselineMoved, moved, { date: w.day(baseline.savedOn) }) : w.fill(l.baselineSame, { date: w.day(baseline.savedOn) }), icon: StackIcon, on: layers.baseline, onPress: () => toggleLayer('baseline') }
      : { words: l.baseline, note: l.baselineNone, icon: StackIcon, off: true, onPress: () => undefined },
  ];
}

export function ZoomMenu({ page, onToday }: { page: SchedulePage; onToday: () => void }) {
  const { w, zoom, setZoom } = page;
  const all: Zoom[] = ['fit', 'months', 'weeks'];
  return (
    <Menu
      label={w.zoomSaid}
      button={(way) => (
        <Drop label={w.zoomSaid} {...way}>
          {w.zoom[zoom]}
        </Drop>
      )}
      groups={[all.map((id) => ({ words: w.zoom[id], on: id === zoom, onPress: () => setZoom(id) })), zoom === 'fit' ? [] : [{ words: w.toToday, onPress: onToday }]]}
    />
  );
}

export function LayersMenu({ page }: { page: SchedulePage }) {
  const { layout } = useLook();
  return <Menu many label={page.w.show} button={(way) => <Drop {...way}>{page.w.show}</Drop>} groups={[layersOf(page, layout === 'desktop')]} />;
}

/** A phone has no room for a line of filters, so they stand in a menu with their numbers. */
export function FilterMenu({ page }: { page: SchedulePage }) {
  const { filter, setFilter, w } = page;
  const all = filtersOf(page, false);
  const words = filtersOf(page, true).find((x) => x.id === filter)!.words;
  return (
    <Menu
      label={w.show}
      button={(way) => (
        <Drop icon={FunnelSimpleIcon} label={w.show} {...way}>
          {words}
        </Drop>
      )}
      groups={[all.filter((x) => x.count > 0 || x.id === filter).map((x) => ({ words: x.words, end: String(x.count), on: x.id === filter, onPress: () => setFilter(x.id) }))]}
    />
  );
}

/** Everything else, in words. What stands in the line on a desktop is here where there is no room for it, so no size does less. */
export function MoreMenu({ page }: { page: SchedulePage }) {
  const { w, snapshot, canEdit, actions, setOpen, view, phoneView } = page;
  const { layout, locale } = useLook();
  const finger = useFinger();
  const can = useCanUndo();
  const desktop = layout === 'desktop';
  const phone = layout === 'phone';
  const several: MenuWay = { words: page.several ? w.stopChoosing : w.chooseSeveral, icon: CheckCircleIcon, onPress: page.several ? page.chooseNone : page.chooseSeveral };
  const back: MenuWay[] = [
    { words: w.undo, icon: ArrowUUpLeftIcon, directional: true, off: !can.undo, onPress: () => void actions.undo() },
    { words: w.redo, icon: ArrowUUpRightIcon, directional: true, off: !can.redo, onPress: () => void actions.redo() },
    several,
  ];
  const drawn = phone ? phoneView === 'phase' : view === 'timeline';
  const adds: MenuWay[] = [
    { words: w.addMilestone, icon: DiamondIcon, onPress: () => void page.add(true) },
    ...(page.lane?.onAdd ? [{ words: w.addSprints, icon: CalendarPlusIcon, onPress: page.lane.onAdd }] : []),
  ];
  const groups: MenuWay[][] = [
    !canEdit ? [] : !desktop ? back : finger ? [several] : [],
    !desktop && !phone && drawn ? layersOf(page, false) : [],
    canEdit ? adds : (page.lane?.onAdd ? [{ words: w.addSprints, icon: CalendarPlusIcon, onPress: page.lane.onAdd }] : []),
    canEdit
      ? [
          { words: w.workingDays, note: weekOf(snapshot.calendar, w, locale), icon: CalendarDotsIcon, onPress: () => setOpen('days') },
          { words: w.saveBaseline, note: w.saveBaselineNote, icon: StackIcon, onPress: () => void actions.saveBaseline().then((ok) => ok && page.showBaseline()) },
        ]
      : [],
    [
      ...(canEdit ? [{ words: w.import, icon: UploadSimpleIcon, onPress: () => setOpen('import') }] : []),
      ...(canEdit ? [{ words: w.paste, note: w.pasteNote, icon: ClipboardTextIcon, onPress: page.pasteNow }] : []),
      { words: w.export, icon: DownloadSimpleIcon, onPress: () => setOpen('export') },
    ],
    phone ? [] : [{ words: w.shortcuts, icon: ListBulletsIcon, onPress: () => setOpen('keys') }],
  ];
  return <Menu many label={w.more} button={(way) => <Tool icon={DotsThreeIcon} label={w.more} {...way} />} groups={groups} />;
}

import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import Svg from 'react-native-svg';
import { PROJECT_LINE, projectLine, projectsCalendar, type ProjectsCalendar } from '@almodeer/charts';
import { BAR_GROWS, corners } from '@almodeer/tokens';
import { formatNumber, frameWords, goLiveDays, slipText } from '@almodeer/i18n';
import { Stone } from '../../drawings/marks';
import { Shapes } from '../../drawings/Shapes';
import { GoLiveDay } from '../../drawings/slip/GoLive';
import { Icon } from '../../ui/Icon';
import { CheckIcon, ClockCounterClockwiseIcon, MagnifyingGlassIcon } from '../../ui/icons';
import { domProps, web } from '../../ui/web';
import { edge } from '../edge';
import { useFollow } from '../follow';
import type { Press } from '../hand';
import { useLook } from '../look';
import { closing, MenuRow, MenuRule } from '../MenuRow';
import { Unfolds } from '../parts/Unfolds';
import { Target } from '../Target';
import { Words } from '../Words';
import type { ProjectChoice, ProjectMenuProps } from './contract';
import { VERY_LARGE } from './fold';
import { heardAs } from '../Heard';
import { Menu, MenuGroup } from './Menu';

const WIDE = 392;
/** Inside the menu on each side, and inside its rows. */
const INSIDE = 24;
/** Past this many projects a person looks for a name, so there is a field for it. */
const FIND_FROM = 8;

/**
 * The person's projects, each with its state in words and its line on one calendar, so that they can be read against each
 * other. Under them: those that are finished, every project, a new one, and this project's settings.
 */
export function ProjectMenu({ open, projects, onProject, organisations, onOrganisation, ways, onClose }: ProjectMenuProps) {
  const { c, locale, window, scale } = useLook();
  const w = frameWords(locale);
  const follow = useFollow();
  const [find, setFind] = useState('');
  const [past, setPast] = useState(false);
  const running = projects.filter((p) => !p.finished);
  const finished = projects.filter((p) => p.finished);
  const wide = WIDE * Math.min(scale, BAR_GROWS);
  const width = Math.min(wide, window.width - 16) - INSIDE * 2;
  const calendar = useMemo(() => {
    const dates = projects.filter((p) => !p.finished).flatMap((p) => (p.goLive ? [p.goLive] : []));
    return dates.length ? projectsCalendar(dates, width) : null;
  }, [projects, width]);
  const today = running.find((p) => p.goLive)?.goLive?.today;
  const sought = find.trim().toLocaleLowerCase(locale);
  const shown = sought ? running.filter((p) => p.name.toLocaleLowerCase(locale).includes(sought)) : running;
  const choose = (id: string) => closing({ onPress: () => onProject(id) }, onClose);
  const rest = [
    [ways.together, ways.all, ways.start],
    [ways.settings, ways.organisation, ways.knowledge],
  ].map((group) => group.filter((way) => way !== null));
  const field =
    running.length >= FIND_FROM ? (
      <>
        <FindField value={find} onChange={setFind} words={w.menu.find} onEnter={() => (sought && shown[0] ? follow(choose(shown[0].id)) : undefined)} />
        {/* It stands there empty from the start, so that a screen reader hears it when it speaks. */}
        <View role="status" style={sought && !shown.length ? { paddingVertical: 11, paddingHorizontal: 12 } : undefined}>
          {sought && !shown.length ? <Words tone="mute">{w.menu.noneFound}</Words> : null}
        </View>
      </>
    ) : null;
  return (
    <Menu of="projects" label={w.menu.projects} width={wide} onClose={onClose} find={field}>
      {calendar && today && !sought ? <CalendarHead at={calendar.at(today)} words={w.today} scale={scale} /> : null}
      {shown.map((project) => (
        <ProjectRow key={project.id} project={project} open={project.id === open} calendar={calendar} width={width} to={choose(project.id)} />
      ))}
      {finished.length ? (
        <>
          <Target
            to={{ onPress: () => setPast(!past) }}
            ring="inside"
            role="menuitem"
            aria-expanded={past}
            style={({ hovered }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 8, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: hovered ? c.hover : undefined })}
          >
            <Icon icon={ClockCounterClockwiseIcon} color={c.ink} />
            <View style={{ flex: 1 }}>
              <Words tight weight="500">
                {w.menu.finished}
              </Words>
            </View>
            <Words as="small" weight="400" tone="mute">
              {formatNumber(locale, finished.length)}
            </Words>
          </Target>
          <Unfolds open={past}>
            {finished.map((project) => (
              <ProjectRow key={project.id} project={project} open={project.id === open} calendar={null} width={width} to={choose(project.id)} />
            ))}
          </Unfolds>
        </>
      ) : null}
      {organisations.length ? (
        <>
          <MenuRule />
          <MenuGroup words={w.menu.organisations}>
            {organisations.map((o) => (
              <MenuRow key={o.id} words={o.name} record to={closing({ onPress: () => onOrganisation(o.id) }, onClose)} />
            ))}
          </MenuGroup>
        </>
      ) : null}
      {rest.map((group, i) =>
        group.length ? (
          <View key={i}>
            {i > 0 || projects.length ? <MenuRule /> : null}
            {group.map((way) => (
              <MenuRow key={way.words} words={way.words} said={way.said} icon={way.icon} record={way === ways.organisation} to={closing(way, onClose)} chosen={way === ways.together ? ways.together?.chosen : undefined} />
            ))}
          </View>
        ) : null,
      )}
    </Menu>
  );
}

function FindField({ value, onChange, words, onEnter }: { value: string; onChange: (value: string) => void; words: string; onEnter: () => void }) {
  const { c, letters, rtl } = useLook();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, marginBottom: 6, paddingHorizontal: 12, borderRadius: corners.field, ...edge(c.control) }}>
      <Icon icon={MagnifyingGlassIcon} color={c.mute} />
      <TextInput
        value={value}
        onChangeText={onChange}
        aria-label={words}
        placeholder={words}
        placeholderTextColor={c.mute}
        autoCorrect={false}
        onSubmitEditing={onEnter}
        style={[letters('body'), { flex: 1, minWidth: 0, minHeight: 44, padding: 0, color: c.ink, textAlign: rtl ? 'right' : 'left' }, web({ outlineStyle: 'none' })]}
      />
    </View>
  );
}

/** "Today" over the lines, where every one of them has it. */
function CalendarHead({ at, words, scale }: { at: number; words: string; scale: number }) {
  const wide = 80 * scale;
  return (
    <View aria-hidden style={{ paddingTop: 4, paddingHorizontal: 12, minHeight: 24 }}>
      <View style={{ width: wide, marginStart: Math.max(0, at - wide / 2), alignItems: at < wide / 2 ? 'flex-start' : 'center' }}>
        <Words as="small" weight="600" tone="today">
          {words}
        </Words>
      </View>
    </View>
  );
}

function ProjectRow({ project, open, calendar, width, to }: { project: ProjectChoice; open: boolean; calendar: ProjectsCalendar | null; width: number; to: Press }) {
  const { c, locale, rtl, scale } = useLook();
  const { name, state, goLive } = project;
  const days = goLive ? goLiveDays({ locale, today: goLive.today }, goLive.due, goLive.lands, goLive.metOn, goLive.unread) : [];
  // In the order their marks stand on the line.
  const inOrder = goLive?.lands?.pace && goLive.lands.pace < goLive.due.on ? [...days].reverse() : days;
  const line = goLive && calendar ? projectLine(width, goLive, calendar) : null;
  const standing = state ? (
    <View aria-hidden style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}>
      <Stone state={state.stone} />
      <Words as="small" piece>
        {state.words}
      </Words>
    </View>
  ) : null;
  const heard = heardAs([name, ...(state ? [state.words] : []), ...days.map(slipText)].join(locale === 'ar' ? '، ' : ', '));
  return (
    <Target
      to={to}
      ring="inside"
      role="menuitem"
      aria-label={heard.label}
      aria-checked={open}
      {...domProps({ role: 'menuitemradio' })}
      style={({ hovered }) => ({ gap: 6, paddingTop: 9, paddingBottom: 11, paddingHorizontal: 12, borderRadius: corners.field, backgroundColor: hovered || open ? c.hover : undefined })}
    >
      {heard.words}
      {/* The state stands on the name's first line, however many the name takes. */}
      <View aria-hidden style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Words record tight weight="600">
            {name}
          </Words>
        </View>
        {scale < VERY_LARGE ? standing : null}
        {open ? <Icon icon={CheckIcon} weight="bold" size={14} color={c.ink} /> : null}
      </View>
      {scale < VERY_LARGE ? null : standing}
      {line ? (
        <View aria-hidden style={{ height: PROJECT_LINE.height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
          <Svg width={width} height={PROJECT_LINE.height} viewBox={`0 0 ${width} ${PROJECT_LINE.height}`} style={{ overflow: 'visible' }}>
            <Shapes of={line.shapes} />
          </Svg>
        </View>
      ) : null}
      {days.length ? (
        <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 }}>
          {inOrder.map((day) => (
            <GoLiveDay key={slipText(day)} of={day} />
          ))}
        </View>
      ) : null}
    </Target>
  );
}

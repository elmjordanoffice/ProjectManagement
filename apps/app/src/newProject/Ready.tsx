import { useState } from 'react';
import { View } from 'react-native';
import { firstName, headlines, interpolate, isolateName, joinList, personName, pluralise, type Locale } from '@almodeer/i18n';
import { Act, Acts, Go, Heading, LargeThing, Row, Rows, useLook, Words } from '../kit';
import { Warning } from '../kit/parts/Warning';
import { ORG_PAGE_HREF } from '../organisation/pages';
import { PAGE_HREF } from '../shell/navOrder';
import { useSession } from '../state/session';
import { Icon, type IconComponent } from '../ui/Icon';
import { CalendarBlankIcon, FileTextIcon, LinkSimpleIcon, ListChecksIcon, PathIcon } from '../ui/icons';
import { Spinner } from '../ui/Spinner';
import { useReadingOf, useStartProject, type Made, type ReadingStands } from './data';
import type { Form } from './draft';
import type { SoFarFacts } from './SoFar';

/** Where what the reading found is settled. */
const REVIEW = `${PAGE_HREF.documents}/review`;

export interface Started {
  made: Made;
  form: Form;
  way: SoFarFacts['way'];
  sprints: boolean;
  manager: SoFarFacts['manager'];
}

/** The project has begun: what waits for the person now, and what can follow when they are ready. */
export function Ready({ w, today, started, onChanged }: Pick<SoFarFacts, 'w'> & { today: string; started: Started; onChanged: (made: Made) => void }) {
  const { locale } = useLook();
  const { made, way, sprints, manager } = started;
  const { todayHref } = useSession();
  const r = w.ready;
  const stands = useStands(started);
  const waits = stands.kind === 'found' && stands.count > 0;
  const next: { id: string; icon: IconComponent; words: string; note?: string; href: string }[] = made.joined
    ? [
        ...(made.invited.length ? [{ id: 'invite', icon: LinkSimpleIcon, words: pluralise(locale, r.invite, made.invited.length), note: joinList(locale, made.invited.map((name) => isolateName(locale, firstName(name)))), href: PAGE_HREF.team }] : []),
        ...(made.uploaded || made.notUploaded.length ? [] : [{ id: 'contract', icon: FileTextIcon, words: r.add, note: r.addNote, href: PAGE_HREF.documents }]),
        ...(way ? [] : [{ id: 'way', icon: PathIcon, words: r.choose, note: r.chooseNote, href: '/settings/project' }]),
        sprints ? { id: 'sprint', icon: CalendarBlankIcon, words: r.sprint, note: r.sprintNote, href: PAGE_HREF.sprint } : { id: 'plan', icon: ListChecksIcon, words: r.plan, note: r.planNote, href: PAGE_HREF.schedule },
      ]
    : [];
  return (
    <>
      <LargeThing says={headlines.newProject.ready({ locale, today })} landing="step" />
      <View style={{ marginTop: 18, flexDirection: 'row', alignItems: 'flex-start', gap: 10, maxWidth: 520 }}>
        {stands.kind === 'reading' ? <Spinner label={null} /> : null}
        <Words style={{ flexShrink: 1 }}>{saysOf(locale, w, stands, manager.name)}</Words>
      </View>
      <View style={{ marginTop: 22 }}>
        <Acts>
          {!made.joined ? (
            <Go href={ORG_PAGE_HREF.projects}>{r.projects}</Go>
          ) : waits ? (
            <>
              <Go href={REVIEW}>{r.review}</Go>
              <Act href={todayHref}>{r.open}</Act>
            </>
          ) : (
            <>
              <Go href={todayHref}>{r.open}</Go>
              {stands.kind === 'unread' ? <Act href={PAGE_HREF.documents}>{r.documents}</Act> : null}
            </>
          )}
        </Acts>
      </View>
      <NotDone w={w} made={made} onChanged={onChanged} />
      {next.length ? (
        <View role="region" aria-label={r.when} style={{ marginTop: 44, gap: 4 }}>
          <Heading>{r.when}</Heading>
          <Rows>
            {next.map(({ id, icon, words, note, href }) => (
              <Row key={id} face={<Before icon={icon} />} name={<>{words}</>} note={note} open={{ href }} caret />
            ))}
          </Rows>
        </View>
      ) : null}
    </>
  );
}

function Before({ icon }: { icon: IconComponent }) {
  const { c, scale } = useLook();
  return <Icon icon={icon} size={20 * Math.min(scale, 1.6)} color={c.ink} />;
}

/** Whether the contract is still being read, and what waits when it is. */
type Stands = { kind: 'theirs' | 'without' } | ReadingStands;

function useStands({ made }: Started): Stands {
  const reading = useReadingOf(made);
  return !made.joined ? { kind: 'theirs' } : made.uploaded ? reading : { kind: 'without' };
}

function saysOf(locale: Locale, { ready }: SoFarFacts['w'], stands: Stands, manager: string): string {
  if (stands.kind === 'found') return stands.count ? pluralise(locale, ready.found, stands.count) : ready.nothing;
  return stands.kind === 'theirs' ? interpolate(ready.theirs, { name: personName(locale, manager) }) : ready[stands.kind];
}

/** What didn't follow the project: a file, an invitation. Each is tried again by itself. */
function NotDone({ w, made, onChanged }: Pick<SoFarFacts, 'w'> & { made: Made; onChanged: (made: Made) => void }) {
  const { locale } = useLook();
  const { invite, upload } = useStartProject();
  const [busy, setBusy] = useState<string | null>(null);
  const again = (key: string, act: () => Promise<Made>) => {
    setBusy(key);
    void act()
      .then(onChanged)
      .finally(() => setBusy(null));
  };
  const lines = [
    ...made.notUploaded.map((file) => ({ key: file.key, words: interpolate(w.ready.fileFailed, { name: file.name }), act: () => upload(made, file) })),
    ...made.notInvited.map((person) => ({ key: person.personId, words: interpolate(w.ready.inviteFailed, { name: personName(locale, person.name) }), act: () => invite(made, person) })),
  ];
  if (!lines.length) return null;
  return (
    <View role="alert" style={{ marginTop: 20 }}>
      {lines.map(({ key, words, act }) => (
        <View key={key} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, flexShrink: 1 }}>
            <Warning beside="body" size={18} />
            <Words weight="500" style={{ flexShrink: 1 }}>
              {words}
            </Words>
          </View>
          <Act waiting={busy === key} onPress={() => busy ?? again(key, act)}>
            {w.ready.again}
          </Act>
        </View>
      ))}
    </View>
  );
}

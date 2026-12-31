import type { ReactNode } from 'react';
import { View } from 'react-native';
import { firstName, isolateName, joinList, newProjectPageWords, pluralise } from '@almodeer/i18n';
import { Band, Heading, Row, Rows, useLook } from '../kit';
import { usePlan } from '../plan/data';
import { usePeople, useProject } from '../screens/hooks';
import { PAGE_HREF } from '../shell/navOrder';
import { useInvitations } from '../team/useTeam';
import { Icon, type IconComponent } from '../ui/Icon';
import { CalendarBlankIcon, LinkSimpleIcon, ListChecksIcon, PathIcon } from '../ui/icons';
import { stillNeeds } from './stillNeeds';

/** What can follow the start of a project, whenever its managers are ready: it goes once there is a plan. */
export function AfterStart() {
  const { locale } = useLook();
  const about = useProject().data;
  const plan = usePlan().data;
  const people = usePeople().data;
  const invitations = useInvitations().data;
  const r = newProjectPageWords(locale).ready;
  // Nothing is said to be missing before all of it is known.
  const of = about?.can.manage && !about.archived && plan && people && invitations ? stillNeeds({ plan, approach: about.approachChoice, parties: people.parties, invitations }) : null;
  if (!of) return null;
  const names = (all: readonly string[]) => joinList(locale, all.map((name) => isolateName(locale, name.includes('@') ? name : firstName(name))));
  const line = (icon: IconComponent, words: string, note: string, href: string): ReactNode => <Row key={words} face={<Before icon={icon} />} name={<>{words}</>} note={note} open={{ href }} caret />;
  return (
    <Band>
      <Heading>{r.when}</Heading>
      <View style={{ marginTop: 6 }}>
        <Rows label={r.when}>
          {of.invite.length ? line(LinkSimpleIcon, pluralise(locale, r.invite, of.invite.length), names(of.invite), PAGE_HREF.team) : null}
          {of.uninvited.length ? line(LinkSimpleIcon, pluralise(locale, r.uninvited, of.uninvited.length), names(of.uninvited), PAGE_HREF.team) : null}
          {of.way ? line(PathIcon, r.choose, r.chooseNote, '/settings/project') : null}
          {of.next === 'sprint' ? line(CalendarBlankIcon, r.sprint, r.sprintNote, PAGE_HREF.sprint) : line(ListChecksIcon, r.plan, r.planNote, PAGE_HREF.schedule)}
        </Rows>
      </View>
    </Band>
  );
}

function Before({ icon }: { icon: IconComponent }) {
  const { c, scale } = useLook();
  return <Icon icon={icon} size={20 * Math.min(scale, 1.6)} color={c.ink} />;
}

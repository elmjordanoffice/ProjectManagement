import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { pluralise } from '@almodeer/i18n';
import { brand, layout, radius, space } from '@almodeer/tokens';
import { useTaskSheet } from '../plan/TaskSheet';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DeputyStone, Divider, IconButton, Material, Sheet, Status, Text, web } from '../ui';
import { CaretDownIcon, CaretRightIcon, XIcon } from '../ui/icons';
import { DeputyLog } from '../living/DeputyLog';
import type { DeputyItem } from './deputyWork';
import { useDeputyWork } from './useDeputyWork';

/**
 * What Deputy does, worded for the reader: a team member hears only what it does for them (drafting
 * their progress updates), and a client or vendor representative that it is the project team's
 * assistant and does nothing on their behalf. Everyone else hears what it does on the project.
 */
export function useDeputyText(): { intro: string; notYet: string } {
  const t = useTheme();
  const { projectRole } = useSession();
  if (projectRole === 'team') return { intro: t.m.deputy.teamIntro, notYet: t.m.deputy.teamNotYet };
  if (projectRole === 'client_rep' || projectRole === 'vendor_rep') return { intro: t.m.deputy.guestIntro, notYet: t.m.deputy.guestNotYet };
  return { intro: t.m.deputy.intro, notYet: t.m.deputy.notYet };
}

/** One piece of Deputy's work: its state, what it is, why it matters now and where to act on it. */
function WorkItem({ item, onLeave }: { item: DeputyItem; onLeave: () => void }) {
  const t = useTheme();
  const router = useRouter();
  const sheet = useTaskSheet();
  const go = () => {
    onLeave();
    const target = item.action.target;
    if ('task' in target) sheet.open(target.task);
    else router.navigate(target.href);
  };
  return (
    <View style={{ gap: space[2] }}>
      <Status tone={item.state === 'ready' ? 'ink' : 'grey'} label={t.m.deputy.states[item.state]} />
      <Text variant="body" weight="600" level={3}>
        {item.title}
      </Text>
      <Text variant="footnote" tone="muted">
        {item.why}
      </Text>
      <View style={{ alignSelf: 'flex-start' }}>
        <Button label={item.action.label} variant={item.state === 'ready' ? 'secondary' : 'quiet'} onPress={go} />
      </View>
    </View>
  );
}

/**
 * The panel's body (UX-16): what waits for the person from Deputy, with the work still running
 * after it; on a plan's page or with a task open, only what belongs there, the rest a tap away.
 * The log of what Deputy did on the project comes next. What Deputy does and its promise follow,
 * folded once the person has work to see. A client or vendor representative, for whom Deputy does
 * nothing, reads only what it is.
 */
function DeputyBody({ onLeave }: { onLeave: () => void }) {
  const t = useTheme();
  const text = useDeputyText();
  const { projectRole } = useSession();
  const guest = projectRole === 'client_rep' || projectRole === 'vendor_rep';
  const work = useDeputyWork();
  const [all, setAll] = useState(false);
  const [how, setHow] = useState(false);
  const explanation = (
    <View style={{ gap: space[4] }}>
      <Text variant="body">{text.intro}</Text>
      <Card deputy>
        <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
          <View style={{ paddingTop: 6 }}>
            <DeputyStone size={18} />
          </View>
          <Text variant="body" style={{ flex: 1 }}>
            {text.notYet}
          </Text>
        </View>
      </Card>
    </View>
  );
  if (guest) {
    return (
      <View style={{ gap: space[4] }}>
        {explanation}
        <Text variant="footnote" tone="muted">
          {t.m.deputy.promise}
        </Text>
      </View>
    );
  }
  const shown = all ? [...work.here, ...work.elsewhere] : work.here;
  return (
    <View style={{ gap: space[5] }}>
      <View style={{ gap: space[3] }}>
        <Text variant="headline" level={2}>
          {t.m.deputy.waitingTitle}
        </Text>
        {shown.length === 0 ? (
          <Text variant="body" tone="muted">
            {t.m.deputy.nothing}
          </Text>
        ) : (
          <View role="list" aria-label={t.m.deputy.waitingTitle} style={{ gap: space[4] }}>
            {shown.map((item, i) => (
              // The item is the list's own child, with the line between items inside it.
              <View key={item.key} role="listitem" style={{ gap: space[4] }}>
                {i > 0 ? <Divider /> : null}
                <WorkItem item={item} onLeave={onLeave} />
              </View>
            ))}
          </View>
        )}
        {work.elsewhere.length > 0 ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button
              variant="quiet"
              aria-expanded={all}
              label={all ? t.m.deputy.onlyHere : pluralise(t.locale, t.m.deputy.moreElsewhere, work.elsewhere.length)}
              onPress={() => setAll((v) => !v)}
            />
          </View>
        ) : null}
      </View>
      <DeputyLog onOpen={onLeave} />
      <View style={{ gap: space[3] }}>
        <View style={{ alignSelf: 'flex-start' }}>
          <Button variant="quiet" aria-expanded={how} icon={how ? CaretDownIcon : CaretRightIcon} iconDirectional label={t.m.deputy.howItWorks} onPress={() => setHow((v) => !v)} />
        </View>
        {how ? explanation : null}
        <Text variant="footnote" tone="muted">
          {t.m.deputy.promise}
        </Text>
      </View>
    </View>
  );
}

/** The Deputy panel: floating glass on the end side of the desktop window, lit from below by Deputy's light. */
export function DeputyPanel({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  return (
    <Material variant="floating" level={3} borderRadius={radius.xl} style={{ flex: 1, width: layout.deputyPanelWidth }}>
      <View role="complementary" aria-label={t.m.deputy.title} style={{ flex: 1 }}>
        <View
          aria-hidden
          style={[
            {
              position: 'absolute',
              top: 0,
              start: space[8],
              end: space[8],
              height: 2,
              borderRadius: 1,
            },
            web({
              backgroundImage: `linear-gradient(90deg, transparent, ${brand.glow.join(', ')}, transparent)`,
            }),
          ]}
        />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: space[3],
            height: 64,
            paddingHorizontal: space[5],
          }}
        >
          <DeputyStone size={20} />
          <Text variant="title2" level={2} display style={{ flex: 1 }}>
            {t.m.deputy.title}
          </Text>
          <IconButton icon={XIcon} label={t.m.deputy.close} onPress={onClose} />
        </View>
        {/* The log grows with the project, so the panel's body scrolls under its title. */}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: space[5], paddingTop: space[1], paddingBottom: space[5] }}>
          {/* Beside the page, the panel stays open while the person acts on what it lists. */}
          <DeputyBody onLeave={() => undefined} />
        </ScrollView>
      </View>
    </Material>
  );
}

/** Deputy as a sheet, on phones and tablets. */
export function DeputySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTheme();
  return (
    <Sheet open={open} onClose={onClose} title={t.m.deputy.title}>
      {/* Over the page, the sheet closes so the page or task the person chose is in view. */}
      <DeputyBody onLeave={onClose} />
    </Sheet>
  );
}

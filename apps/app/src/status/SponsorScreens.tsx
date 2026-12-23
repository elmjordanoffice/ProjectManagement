/**
 * The sponsor's home at /sponsor, which takes the place of their Today and keeps Today's name, and
 * Report → What the sponsor sees, the managers' preview of it (docs/reports-and-sponsor.md sections 3,
 * 11.4 and 11.6). A sponsor of two or more projects opens on a short list, worst first; a row opens
 * that project's home. A sponsor of one project opens on its home directly.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { formatNumber, interpolate, pluralise, projectStatusWord, sinceLine, sponsorDayWords, sponsorFinishLine, updatedLine } from '@almodeer/i18n';
import { projectIdentity, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { BackTo, Brief, Nothing, useInFrame, useLook } from '../kit';
import { landingFor, PAGE_HREF, SPACE_HOME } from '../shell/navOrder';
import { Button, Card, Dot, ErrorState, Group, GroupRow, PageHeader, PageSkeleton, Status, Text } from '../ui';
import { CaretDownIcon, CaretRightIcon } from '../ui/icons';
import { useManages, useSponsorChoice, useSponsorHome, useSponsorProjects, type SponsorProject } from './data';
import { statusTone } from './words';
import { SponsorWaiting } from '../today/SponsorWaiting';
import { SponsorPreview, SponsorToday } from '../today/sponsor/SponsorToday';

/** One project on the short list: its colour dot and name, its status since when, its likely finish against the contract, what waits for the sponsor, and "Last changed". */
function ProjectRow({ p, onOpen }: { p: SponsorProject; onOpen: () => void }) {
  const t = useTheme();
  const s = t.m.sponsor.home.projects;
  // A finished project's line is its finish, as every screen says it; never a likely date.
  const finished = p.finish?.finished?.on ? sponsorFinishLine(t.locale, p.finish) : null;
  const lines = [
    // A finished project's sentence starts with its word ("Finished on …"), so the word is not said twice.
    p.shown === 'finished' ? (finished ? null : projectStatusWord(t.locale, p.shown)) : `${projectStatusWord(t.locale, p.shown)} · ${sinceLine(t.locale, p.since)}`,
    finished ?? (p.finish && !p.finish.finished ? sponsorFinishLine(t.locale, p.finish) : null),
    p.waiting > 0 ? pluralise(t.locale, s.waiting, p.waiting) : null,
    updatedLine(t.locale, p.updated.at, p.timeZone, p.updated.on),
  ].filter((x): x is string => !!x);
  return (
    <GroupRow
      title={p.name}
      subtitle={lines.join(' · ')}
      leading={<Dot color={projectIdentity(p.identity)} size={10} />}
      // An archived project is marked so in words, in place of a status it no longer keeps up (docs/knowledge-and-archive.md section 3.1).
      trailing={p.archivedOn ? <Status tone="grey" label={t.m.archive.badge} /> : <Status tone={statusTone(p.shown)} label={projectStatusWord(t.locale, p.shown)} />}
      onPress={onOpen}
      description={interpolate(s.open, { name: p.name })}
    />
  );
}

/** /sponsor: the sponsor's home, or the short list of their projects. */
export function SponsorScreen() {
  const { project, projectRole, setProject } = useSession();
  const { sponsor, chosen } = useSponsorChoice();
  // The project opened becomes the current one, so Plan, Run and Report show it too; this page stays open.
  useEffect(() => {
    if (chosen && project?.id !== chosen) setProject(chosen, { stay: true });
  }, [chosen, project?.id, setProject]);
  if (!sponsor && !chosen) return <Redirect href={landingFor(projectRole) as Href} />;
  // The page reads the project that is open, so it waits for the one its link names to be that.
  if (chosen) return project?.id === chosen ? <SponsorToday projectId={chosen} /> : null;
  return <EveryProject />;
}

/** Every project of theirs, worst first. */
function EveryProject() {
  const t = useTheme();
  const router = useRouter();
  const projects = useSponsorProjects(true);
  const list = projects.data ?? [];
  const [showArchived, setShowArchived] = useState(false);
  if (projects.isPending) return <PageSkeleton rows={3} />;
  if (!projects.data) return <ErrorState onRetry={() => void projects.refetch()} detail={projects.error?.message} />;
  const s = t.m.sponsor.home.projects;
  return (
    <View>
      <PageHeader title={t.m.nav.spaces.today} />
      {list.length === 0 ? (
        <Card>
          <Text variant="body">{s.none}</Text>
        </Card>
      ) : (
        <View testID="sponsor-projects" style={{ gap: space[4] }}>
          {/* The questions and values due across their projects, above the rows (docs/one-today.md section 5.6). */}
          <SponsorWaiting projects={list} />
          <Group title={s.title}>
            {list
              .filter((p) => !p.archivedOn)
              .map((p) => (
                <ProjectRow key={p.id} p={p} onOpen={() => router.push(`${PAGE_HREF.sponsorHome}?project=${p.id}` as Href)} />
              ))}
          </Group>
          {/* Archived projects leave the worst-first list and sit under their own row, folded until opened (docs/knowledge-and-archive.md section 3.1). */}
          {list.some((p) => p.archivedOn) ? (
            <View>
              <Button
                label={`${t.m.archive.switcher.archived} (${formatNumber(t.locale, list.filter((p) => p.archivedOn).length)})`}
                icon={showArchived ? CaretDownIcon : CaretRightIcon}
                variant="quiet"
                onPress={() => setShowArchived((v) => !v)}
              />
              {showArchived ? (
                // Named for screen readers; on screen the button above already says "Archived".
                <Group label={t.m.archive.switcher.archived}>
                  {list
                    .filter((p) => p.archivedOn)
                    .map((p) => (
                      <ProjectRow key={p.id} p={p} onOpen={() => router.push(`${PAGE_HREF.sponsorHome}?project=${p.id}` as Href)} />
                    ))}
                </Group>
              ) : null}
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

/** Report → What the sponsor sees, for the managers: the sponsor's page as the sponsor reads it, and a place for the note beside the status. */
export function SponsorPreviewScreen() {
  const { m } = useLook();
  const { project } = useSession();
  const manages = useManages();
  const home = useSponsorHome(manages ? (project?.id ?? null) : null);
  if (!manages || !project) return <Redirect href={'/report' as Href} />;
  if (home.data && !home.data.sponsorName) return <NoSponsor name={m.sponsor.report.pages.sponsorView} />;
  return <SponsorPreview projectId={project.id} />;
}

/** Nobody is the sponsor yet, so there is no view of theirs to show. */
function NoSponsor({ name }: { name: string }) {
  const { locale, m } = useLook();
  const back = { words: m.nav.spaces.report, href: SPACE_HOME.report! };
  const w = sponsorDayWords(locale, '').preview;
  useInFrame({ name, back });
  return <Brief name={name} back={<BackTo {...back} />} top={<Nothing words={w.none} start={{ words: w.invite, href: PAGE_HREF.team }} />} />;
}

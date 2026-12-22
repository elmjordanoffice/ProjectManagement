/**
 * The sponsor's home at /sponsor, which takes the place of their Today and keeps Today's name, and
 * Report → What the sponsor sees, the managers' preview of it (docs/reports-and-sponsor.md sections 3,
 * 11.4 and 11.6). A sponsor of two or more projects opens on a short list, worst first; a row opens
 * that project's home. A sponsor of one project opens on its home directly.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Redirect, useRouter, type Href } from 'expo-router';
import { finishedSentence, formatDate, formatNumber, interpolate, pluralise, projectStatusWord, sinceLine, updatedLine } from '@almodeer/i18n';
import { projectIdentity, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { landingFor, PAGE_HREF } from '../shell/nav';
import { Button, Card, Dot, ErrorState, Group, GroupRow, PageHeader, PageSkeleton, Status, Text } from '../ui';
import { CaretDownIcon, CaretRightIcon } from '../ui/icons';
import { useSponsorChoice, useSponsorHome, type SponsorProject } from './data';
import { SponsorHomeView } from './SponsorHome';
import { statusTone } from './words';
import { SponsorWaiting } from '../today/SponsorWaiting';

/** One project on the short list: its colour dot and name, its status since when, its likely finish against the contract, what waits for the sponsor, and "Updated". */
function ProjectRow({ p, onOpen }: { p: SponsorProject; onOpen: () => void }) {
  const t = useTheme();
  const s = t.m.sponsor.home.projects;
  const date = (d: string) => formatDate(t.locale, d, 'long');
  // A finished project's line is its finish, as every screen says it; never a likely date.
  const finished = p.finished ? finishedSentence(t.locale, { case: 'finished', key: null, contract: p.contract ? { date: p.contract, source: null } : null, done: p.finished }) : null;
  const lines = [
    // A finished project's sentence starts with its word ("Finished on …"), so the word is not said twice.
    p.shown === 'finished' ? (finished ? null : projectStatusWord(t.locale, p.shown)) : `${projectStatusWord(t.locale, p.shown)} · ${sinceLine(t.locale, p.since)}`,
    finished ?? (p.likely ? (p.contract ? interpolate(s.likely, { likely: date(p.likely), contract: date(p.contract) }) : interpolate(s.likelyNoContract, { likely: date(p.likely) })) : null),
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
  const t = useTheme();
  const router = useRouter();
  const { project, projectRole, setProject } = useSession();
  const { sponsor, projects, list, chosen } = useSponsorChoice();
  const [showArchived, setShowArchived] = useState(false);
  // The project opened becomes the current one, so Plan, Run and Report show it too; this page stays open.
  useEffect(() => {
    if (chosen && project?.id !== chosen) setProject(chosen, { stay: true });
  }, [chosen, project?.id, setProject]);
  if (!sponsor) return <Redirect href={landingFor(projectRole) as Href} />;
  if (projects.isPending) return <PageSkeleton rows={3} />;
  if (!projects.data) return <ErrorState onRetry={() => void projects.refetch()} detail={projects.error?.message} />;
  if (!chosen) {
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
  return (
    <View>
      <PageHeader title={t.m.nav.spaces.today} />
      <SponsorHomeView projectId={chosen} preview={false} />
    </View>
  );
}

/** Report → What the sponsor sees: the sponsor's home exactly as the sponsor sees it, with their buttons inert. */
export function SponsorPreviewScreen() {
  const t = useTheme();
  const { project, projectRole } = useSession();
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  const home = useSponsorHome(manages ? (project?.id ?? null) : null);
  const p = t.m.sponsor.home.preview;
  if (!manages) return <Redirect href={'/report' as Href} />;
  if (!project || home.isPending) return <PageSkeleton rows={4} />;
  const name = home.data?.sponsorName ?? null;
  return (
    <View>
      <PageHeader title={t.m.sponsor.report.pages.sponsorView} subtitle={t.m.sponsor.report.pageLines.sponsorView} />
      {home.data && !name ? (
        <Card>
          <Text variant="body">{p.noSponsor}</Text>
        </Card>
      ) : (
        <View style={{ gap: space[5] }}>
          <Card>
            <View style={{ gap: space[1] }} testID="sponsor-preview-banner">
              <Text variant="headline" level={2}>
                {name ? interpolate(p.banner, { name }) : p.bannerNoName}
              </Text>
              <Text variant="footnote" tone="muted">
                {p.inert}
              </Text>
            </View>
          </Card>
          <SponsorHomeView projectId={project.id} preview />
        </View>
      )}
    </View>
  );
}

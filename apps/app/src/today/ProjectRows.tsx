/**
 * Your projects «مشاريعك» (docs/one-today.md sections 4.4, 5.3 and 6): the person's projects worst
 * first, as the sponsor's list and the portfolio order them, each with its colour dot, its status as the
 * person reads it, its finish, each date with what it rests on, against the contract date (a finished
 * project, the day it finished and no other date), since when it holds that status, how many things need
 * the person there, and "Changes since your last visit" while its own "Since you last looked" holds a
 * line not yet opened. A guest reads no live status: their rows give the contract date alone. A row opens
 * that project's Today, in the role held there, and scopes Today to it, as the switcher does. Nothing
 * here names or orders by a person.
 */
import { View } from 'react-native';
import { type TodayDigest } from '@almodeer/domain';
import { finishDateLabel, finishLine, formatDate, interpolate, pluralise, projectStatusWord, sinceLine } from '@almodeer/i18n';
import { projectIdentity, space } from '@almodeer/tokens';
import { useSession, type ProjectSummary } from '../state/session';
import { statusTone } from '../status/words';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Dot, Group, GroupRow, Skeleton, Status, Text } from '../ui';

export interface ProjectRow {
  project: ProjectSummary;
  digest: TodayDigest | undefined;
  loading: boolean;
  failed: boolean;
  retry: () => void;
  /** Things that need the person there, as its ring counts them; null while it loads. */
  open: number | null;
}

/** A project whose lines did not arrive: said in its row, with Try again, which asks for that project alone. */
function FailedRow({ row }: { row: ProjectRow }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 44, paddingHorizontal: space[4], paddingVertical: space[2] }} testID="project-failed">
      <Dot color={projectIdentity(row.project.identity)} size={10} />
      <Text variant="body" tone="danger" style={{ flex: 1 }}>
        {interpolate(t.m.todayAll.couldNotLoad, { project: row.project.name })}
      </Text>
      <Button label={t.m.common.retry} size="small" onPress={row.retry} />
    </View>
  );
}

/** A project still loading: its dot and name, and the shape of its lines. */
function LoadingRow({ row }: { row: ProjectRow }) {
  return (
    <View aria-busy style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 44, paddingHorizontal: space[4], paddingVertical: space[2] + 2 }}>
      <Dot color={projectIdentity(row.project.identity)} size={10} />
      <View style={{ flex: 1, gap: space[1] }}>
        <Text variant="body" autoDirection>
          {row.project.name}
        </Text>
        <Skeleton width="60%" />
      </View>
    </View>
  );
}

/** The row's second line: where the project stands as the person reads it, then what needs them there. */
function rowLines(t: ReturnType<typeof useTheme>, d: TodayDigest, open: number | null): string {
  const s = d.status;
  // The status's word is on its stone beside the row, and read with the row's title.
  const contract = s?.contract ? finishDateLabel(t.locale, 'contract', s.contract, 'medium') : null;
  const first = s
    ? s.finish?.finished
      ? finishLine(t.locale, s.finish)
      : [s.finish ? finishLine(t.locale, s.finish, 'medium').replace(/\.$/, '') : null, contract].filter(Boolean).join(' · ')
    : d.project.finishesOn
      ? interpolate(t.m.overview.stripContract, { date: formatDate(t.locale, d.project.finishesOn, 'medium') })
      : null;
  const second = [s && s.shown !== 'finished' ? sinceLine(t.locale, s.since) : null, open && open > 0 ? pluralise(t.locale, t.m.sponsor.home.projects.waiting, open) : null, d.since ? t.m.todayAll.changesSince : null]
    .filter((x): x is string => !!x)
    .join(' · ');
  return [first, second].filter(Boolean).join('\n');
}

export function ProjectRows({ rows }: { rows: readonly ProjectRow[] }) {
  const t = useTheme();
  const { setProject } = useSession();
  return (
    <View testID="your-projects" style={{ gap: space[3] }}>
      <View style={{ minHeight: 36, justifyContent: 'center' }}>
        <Text variant="title2" level={2}>
          {t.m.todayAll.yourProjects}
        </Text>
      </View>
      <Group label={t.m.todayAll.yourProjects}>
        {rows.map((row) => {
          if (row.failed) return <FailedRow key={row.project.id} row={row} />;
          if (!row.digest) return <LoadingRow key={row.project.id} row={row} />;
          const d = row.digest;
          const status = d.status;
          return (
            <GroupRow
              key={row.project.id}
              title={d.project.name}
              subtitle={rowLines(t, d, row.open)}
              // Its finish, then since when and what needs the person, whole even in a tablet's narrow column.
              subtitleLines={5}
              leading={<Dot color={projectIdentity(d.project.identity)} size={10} />}
              // The status's stone with its word, as the sponsor's list draws it; a guest reads none.
              trailing={status ? <Status tone={statusTone(status.shown)} label={projectStatusWord(t.locale, status.shown)} /> : undefined}
              description={status ? projectStatusWord(t.locale, status.shown) : undefined}
              onPress={() => setProject(d.project.id)}
            />
          );
        })}
      </Group>
    </View>
  );
}

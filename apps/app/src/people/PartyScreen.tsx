/**
 * A party's page (UX-18), opened from its heading on Team, from a person's sheet, from By party on
 * Commitments and from search. Everything between that organisation and the project in one place,
 * laid out as the client's own Commitments page is: what they owe us and what we owe them, then
 * their people and, for those who manage the project, the documents shared with them.
 *
 * The commitments come from the plan, so the page is for those who see the Project plan; anyone
 * else reaching it by its address is told it is not shared with them.
 */
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { interpolate, pluralise } from '@almodeer/i18n';
import { partyColor, radius, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { useDocuments, useProject } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, Button, Card, EmptyState, ErrorState, ListRow, PageHeader, PageSkeleton, Tag, Text } from '../ui';
import { ArrowLeftIcon, BuildingsIcon, FileTextIcon } from '../ui/icons';
import { PartySides } from '../commitments/CommitmentsScreen';
import { useCommitments } from '../commitments/data';
import { usePlanLive, useSeesPlan } from '../plan/data';
import { PersonButton } from './PersonSheet';
import { roleLine } from './roleLine';

export default function PartyScreen() {
  const t = useTheme();
  const router = useRouter();
  const sees = useSeesPlan();
  const back = (
    <View style={{ alignItems: 'flex-start', marginBottom: -space[4] }}>
      <Button label={t.m.team.title} variant="quiet" size="small" icon={ArrowLeftIcon} iconDirectional onPress={() => router.push('/team')} />
    </View>
  );
  if (!sees) {
    return (
      <View style={{ gap: space[5] }}>
        {back}
        <EmptyState icon={BuildingsIcon} title={t.m.find.party.hiddenTitle} body={t.m.find.party.hiddenBody} />
      </View>
    );
  }
  return <PartyPage back={back} />;
}

function PartyPage({ back }: { back: React.ReactNode }) {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const session = useSession();
  const { partyId } = useLocalSearchParams<{ partyId: string }>();
  const projectId = session.project?.id ?? '';
  const project = useProject();
  const people = useQuery(trpc.projects.people.queryOptions({ projectId }, { enabled: !!projectId }));
  const commitments = useCommitments();
  usePlanLive();
  const manages = !!project.data?.can.manage;
  const documents = useDocuments();

  if (people.isPending || commitments.isPending) return <PageSkeleton rows={5} />;
  if (!people.data || !commitments.data) {
    return <ErrorState onRetry={() => void Promise.all([people.refetch(), commitments.refetch()])} detail={(people.error ?? commitments.error)?.message} />;
  }
  const party = people.data.parties.find((p) => p.id === partyId);
  if (!party) {
    return (
      <View style={{ gap: space[5] }}>
        {back}
        <EmptyState icon={BuildingsIcon} title={t.m.find.party.gone} body={t.m.find.party.goneBody} />
      </View>
    );
  }
  const outside = party.kind !== 'internal';
  const shared = (documents.data ?? []).filter((d) => d.sharedWithParties?.includes(party.id));
  const p = t.m.find.party;

  return (
    <View style={{ gap: space[5] }}>
      {back}
      <PageHeader
        eyebrow={`${t.m.partyKinds[party.kind]} · ${pluralise(t.locale, t.m.team.count, party.people.length)}`}
        title={party.name}
        subtitle={interpolate(p.intro, { party: party.name })}
      />
      {outside ? (
        <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
          <View style={{ gap: space[4] }}>
            <PartySides data={commitments.data} partyId={party.id} level={2} />
          </View>
        </Card>
      ) : null}

      <View style={{ gap: space[2] }}>
        <Text variant="headline" level={2}>
          {p.people}
        </Text>
        {party.people.length === 0 ? (
          <Text variant="body" tone="muted">
            {t.m.team.emptyParty}
          </Text>
        ) : (
          <View role="list" aria-label={p.people} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {party.people.map((person) => (
              <View key={person.id} role="listitem" style={{ flexGrow: 1, flexBasis: 260, maxWidth: t.layout === 'phone' ? undefined : 380 }}>
                <PersonButton
                  personId={person.id}
                  style={({ hovered }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[3],
                    minHeight: 56,
                    padding: space[3],
                    borderRadius: radius.m,
                    backgroundColor: hovered ? t.c.glassHover : t.c.surface,
                  })}
                >
                  <Avatar name={person.name} color={partyColor[party.kind]} size={36} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="body" weight="600" numberOfLines={1} autoDirection>
                      {person.name}
                    </Text>
                    {person.roleTitle || person.projectRole ? (
                      <Text variant="footnote" tone="muted" numberOfLines={1} autoDirection>
                        {roleLine(t.m, person.roleTitle, person.projectRole)}
                      </Text>
                    ) : null}
                  </View>
                  {!person.hasAccount ? <Tag label={t.m.team.noAccount} outline /> : null}
                </PersonButton>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Who may read a document is the managers' decision, so only they see what is shared. */}
      {outside && manages ? (
        <View style={{ gap: space[2] }}>
          <Text variant="headline" level={2}>
            {p.documents}
          </Text>
          {shared.length === 0 ? (
            <Text variant="body" tone="muted">
              {p.noDocuments}
            </Text>
          ) : (
            <Card padding={space[1]}>
              <View role="list" aria-label={p.documents}>
                {shared.map((d) => (
                  <View key={d.id} role="listitem">
                    <ListRow
                      leading={<FileTextIcon size={20} color={t.c.inkMuted} />}
                      title={d.title}
                      titleLang={d.language}
                      subtitle={t.m.documentKinds[d.kind]}
                      onPress={() => router.push(`/documents/${d.id}`)}
                    />
                  </View>
                ))}
              </View>
            </Card>
          )}
        </View>
      ) : null}
    </View>
  );
}

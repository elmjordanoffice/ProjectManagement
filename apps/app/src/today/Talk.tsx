import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { readsTeamChannel, runsProject } from '@almodeer/domain';
import { todayTalkWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { SaidWords } from '../conversation/Saying';
import { CountList, NotSaved, Second, Tile, useLook, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { PAGE_HREF } from '../shell/navOrder';
import { useSession } from '../state/session';
import { Icon } from '../ui/Icon';
import { MegaphoneIcon } from '../ui/icons';
import { useDayPage } from './day';

type Marks = AppRouterOutputs['conversation']['marks'];

/** What the project's conversation has for this reader alone (docs/conversation.md section 5), and nothing for whoever doesn't read it. */
export function useMarks(): Marks | null {
  const { projectId, day } = useDayPage();
  const { orgRole } = useSession();
  return useQuery(useTRPC().conversation.marks.queryOptions({ projectId }, { enabled: readsTeamChannel({ orgRole, projectRole: day.list!.role }) })).data ?? null;
}

/** A message that names the reader, then what was said there and isn't in the plan yet: any of it for a manager, their own words for the team. */
export function useTalkRows(marks: Marks | null): { id: string; count: number; words: string; href: string }[] {
  const { locale } = useLook();
  const { day, today } = useDayPage();
  if (!marks) return [];
  const say = todayTalkWords(locale, today);
  const { mentions, waiting } = marks;
  const kind = runsProject(day.list!.role) ? 'waits' : 'yours';
  return [
    ...(mentions.count ? [{ id: 'mentions', count: mentions.count, words: say.waitsOf('mentions', mentions.count), href: `${PAGE_HREF.conversation}${mentions.first ? `?message=${mentions.first}` : ''}` }] : []),
    ...(waiting ? [{ id: 'said', count: waiting, words: say.waitsOf(kind, waiting), href: PAGE_HREF.conversation }] : []),
  ];
}

/** The same for someone on the team, whose page has no other list of what can wait. */
export function TalkTile({ of, name }: { of: ReturnType<typeof useTalkRows>; /** Where not all of it was said in the conversation. */ name?: string }) {
  const { locale } = useLook();
  const { go, today } = useDayPage();
  return (
    <Tile size="full" name={name ?? todayTalkWords(locale, today).name}>
      <CountList none="" rows={of.map(({ id, count, words, href }) => ({ id, count, words, open: go({ href }) }))} />
    </Tile>
  );
}

/** What was announced to the team, first on the page until its reader says they have it. Nobody is told that they do. */
export function AnnouncedTile({ of }: { of: Marks['announcements'] }) {
  return (
    <Tile size="full">
      <View style={{ gap: 20 }}>
        {of.map((said) => (
          <Announced key={said.id} said={said} />
        ))}
      </View>
    </Tile>
  );
}

function Announced({ said }: { said: Marks['announcements'][number] }) {
  const { c, layout, locale } = useLook();
  const { projectId, today } = useDayPage();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const say = todayTalkWords(locale, today);
  const key = trpc.conversation.marks.queryKey({ projectId });
  const got = useMutation(
    trpc.conversation.gotIt.mutationOptions({
      onSuccess: async () => {
        qc.setQueryData(key, (was) => was && { ...was, announcements: was.announcements.filter((one) => one.id !== said.id) });
        await qc.invalidateQueries({ queryKey: key });
      },
    }),
  );
  const phone = layout === 'phone';
  return (
    <View role="region" aria-label={say.announcement} style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', columnGap: 24, rowGap: 14 }}>
      <View style={{ flex: phone ? undefined : 1, minWidth: 0, flexDirection: 'row', gap: 14 }}>
        <Icon icon={MegaphoneIcon} size={22} color={c.ink} />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Words as="note" tone="mute">
            {say.announcedBy(said.author, said.announcement!.until)}
          </Words>
          <SaidWords said={said} />
          {got.isError ? <NotSaved error={got.error} /> : null}
        </View>
      </View>
      <Second wide={phone} onPress={() => got.mutate({ messageId: said.id })} waiting={got.isPending}>
        {say.gotIt}
      </Second>
    </View>
  );
}

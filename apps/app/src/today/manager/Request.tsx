import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import { scopePageWords } from '@almodeer/i18n';
import { useLook, Words } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useDayPage } from '../day';
import { dating } from '../hand/done';
import { NewDay } from './NewDay';
import { RecordTile, type Placed } from './Record';

type RequestMatter = Extract<Matter, { kind: 'request' }>;

function useRequest({ request: { changeId } }: RequestMatter) {
  const { projectId } = useDayPage();
  const { data, isPending } = useQuery(useTRPC().changes.get.queryOptions({ projectId, id: changeId }));
  return { request: data?.request ?? null, isPending };
}

/** A change somebody asked for. What it would do is worked out on its own page; the day it is answered by can be moved here, where no clause sets it. */
export function RequestTile({ matter, place }: { matter: RequestMatter; place: Placed }) {
  const { locale } = useLook();
  const { go, hand, open, over, say, visit } = useDayPage();
  const { request, isPending } = useRequest(matter);
  const page = { ...go({ href: `/plan/scope/changes/${matter.request.changeId}` }), children: say.matter.openRequest };
  const dated = visit.of(dating(matter.key));
  const inPanel = over !== null && typeof over === 'object' && 'newDay' in over;
  const day = { children: request?.assessBy ? hand.newDay.another : scopePageWords(locale).weigh.set, onPress: () => open({ newDay: matter.key }), landing: dating(matter.key) };
  return (
    <RecordTile matter={matter} place={place} acts={isPending ? null : request && !request.assessRule ? [page, day] : [page]} error={visit.of(matter.key).error ?? (inPanel ? null : dated.error)}>
      {request ? <Words tone="mute">{hand.cameFrom(request.from?.name ?? null, request.receivedOn)}</Words> : null}
    </RecordTile>
  );
}

/** The day it is answered by. It is still to be answered, so it stays on the page under its new day. */
export function RequestDay({ matter }: { matter: RequestMatter }) {
  const { locale } = useLook();
  const { acts, hand, shut, visit } = useDayPage();
  const { request } = useRequest(matter);
  const key = dating(matter.key);
  const { title } = matter.request;
  const give = async (on: string) => {
    if (!request) return;
    const move = acts.moveRequest(request, on);
    await visit.act(key, async () => {
      const undo = await move();
      shut();
      return { words: hand.answerBy(on, title), still: true, ...(undo ? { undo } : {}) };
    });
  };
  return <NewDay of={key} asks={scopePageWords(locale).weigh.setTitle} about={title} onGive={give} />;
}

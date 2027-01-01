/** What is done with one item of the Library. Its keeper changes it, says it is still right, hands it on or takes it out; anybody else asks them to check it. */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { KnowledgeInput } from '@almodeer/domain';
import { interpolate, isolateName, knowledgePageWords, termName } from '@almodeer/i18n';
import { Linking } from 'react-native';
import { useLook } from '../../kit';
import { apiUrl } from '../../lib/config';
import { openFileLink } from '../../lib/openFile';
import { ownVersions } from '../../lib/ownVersions';
import { asksForFile } from '../../lib/query';
import { useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useDid } from '../../state/history';
import { isWeb } from '../../ui/web';
import { useRefreshKnowledge, type LibraryItem } from '../data';

export function useItemSteps(item: LibraryItem) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale);
  const { knowledge } = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const say = useSaid();
  const did = useDid();
  const [own] = useState(ownVersions);
  const at = () => ({ id: item.id, version: own.of(item.id, item.version) });
  const name = (who: string) => isolateName(locale, who);
  const undoing = (words: string, undo: () => Promise<unknown>, redo?: () => Promise<unknown>) => say.success(words, { label: m.plan.undo, run: did(words, () => undo().then(refresh), redo && (() => redo().then(refresh))) });
  const saysWhy = { meta: { saysWhy: true }, onError: () => void refresh() };

  const stillRight = useMutation({
    ...saysWhy,
    mutationFn: () => knowledge.stillRight.mutate(at()),
    onSuccess: async () => {
      await refresh();
      say.success(w.item.saidRight);
    },
  });
  const askKeeper = useMutation({ ...saysWhy, mutationFn: (on: boolean) => knowledge.askKeeper.mutate({ id: item.id, on }), onSuccess: () => refresh() });
  const handOn = useMutation({
    ...saysWhy,
    mutationFn: (to: { id: string; name: string }) => knowledge.handOn.mutate({ ...at(), keeperId: to.id }),
    onSuccess: async (_, to) => {
      await refresh();
      say.success(interpolate(w.hand.done, { name: name(to.name) }));
    },
  });
  const retire = useMutation({
    ...saysWhy,
    mutationFn: () => knowledge.retire.mutate(at()),
    onSuccess: async () => {
      await refresh();
      say.success(interpolate(w.leave.done, { name: isolateName(locale, termName(locale, item)) }));
    },
  });
  const change = useMutation({
    ...saysWhy,
    /** `version`: the one it was written over, so that nobody else's change is written over unseen, and none just taken back comes in again from a form that still shows it. */
    mutationFn: ({ to, version }: { to: KnowledgeInput; was: KnowledgeInput | null; version: number }) => knowledge.save.mutate({ id: item.id, version, item: to }),
    onSuccess: async (kept, { to, was }) => {
      await refresh();
      if (!was) return say.success(w.add.saved);
      // Undone, it goes over what was saved here, and over nothing that came after it.
      let { version } = kept;
      const put = async (input: KnowledgeInput) => {
        ({ version } = await knowledge.save.mutate({ id: item.id, version, item: input }));
        own.keep(item.id, { version });
      };
      undoing(w.add.saved, () => put(was), () => put(to));
    },
  });
  const download = useMutation({ meta: { ...asksForFile, saysWhy: true }, mutationFn: () => knowledge.fileLink.mutate({ id: item.id }), onSuccess: async ({ url }) => (isWeb ? void Linking.openURL(`${apiUrl()}${url}`) : openFileLink(url)) });
  return { stillRight, askKeeper, handOn, retire, change, download };
}

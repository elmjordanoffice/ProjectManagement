/** Adding to the Library: what it is first, then only what that kind needs. Whoever adds it keeps it. */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { KNOWLEDGE_KINDS, type KnowledgeKind } from '@almodeer/domain';
import { interpolate, isolateName, knowledgePageWords, lacksLine, messages } from '@almodeer/i18n';
import { Acts, Go, NotSaved, Panel, Row, Rows, useLook, Words } from '../../kit';
import { useTRPCClient } from '../../lib/trpc';
import { useSaid } from '../../plan/said';
import { useGoOn } from '../../state/goOn';
import { useSession } from '../../state/session';
import { useRefreshKnowledge } from '../data';
import { KNOWLEDGE_HOME } from '../place';
import { ItemFields, useItemForm, type ItemForm } from './ItemForm';

/** What stops the form from being kept, in words. */
export const stops = (locale: 'en' | 'ar', form: ItemForm): string | null => {
  const w = knowledgePageWords(locale).add;
  if (form.lacks.length) return lacksLine(locale, form.lacks);
  if (form.wrong.tag) return messages(locale).archive.add.errors[form.wrong.tag];
  return form.wrong.email ? w.badEmail : form.wrong.phone ? w.badPhone : form.wrong.reviewOn ? messages(locale).dates.rule.errors.anchorDate : null;
};

export function AddPanel({ kind: known, tags, onAdded, onClose }: { kind: KnowledgeKind | null; tags: string[]; onAdded: (id: string) => void; onClose: () => void }) {
  const { locale, m } = useLook();
  const w = knowledgePageWords(locale).add;
  const { org } = useSession();
  const [kind, setKind] = useState(known);
  const form = useItemForm(kind ?? 'guide', null);
  const { knowledge } = useTRPCClient();
  const refresh = useRefreshKnowledge();
  const say = useSaid();
  const router = useRouter();
  const atPress = useGoOn();
  const save = useMutation({
    mutationFn: () => knowledge.save.mutate({ id: null, version: null, item: form.input }),
    onMutate: () => ({ goOn: atPress(), words: interpolate(w.done, { name: isolateName(locale, form.input.title) }) }),
    onSuccess: async ({ id }, _given, { goOn, words }) => {
      await refresh();
      goOn(
        () => {
          say.success(words);
          onAdded(id);
        },
        words,
        'success',
        () => router.push(`${KNOWLEDGE_HOME}/library/${id}`),
      );
    },
    meta: { saysWhy: true },
  });
  const note = (
    <Words as="note" tone="mute">
      {interpolate(w.note, { organisation: isolateName(locale, org.name) })}
    </Words>
  );
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={kind ? m.knowledge.library.addKind[kind] : w.title}
      step={kind ?? 'what'}
      {...(kind ? { back: { words: w.what, onPress: () => setKind(null) } } : {})}
      foot={
        <>
          {kind ? (
            <Acts>
              <Go waiting={save.isPending} notYet={stops(locale, form)} onPress={() => void save.mutateAsync().then(form.done, () => undefined)}>
                {w.go}
              </Go>
            </Acts>
          ) : null}
          {save.error ? <NotSaved error={save.error} /> : note}
        </>
      }
    >
      {kind ? (
        <ItemFields form={form} tags={tags} />
      ) : (
        <Rows label={w.what}>
          {KNOWLEDGE_KINDS.map((id) => (
            <Row key={id} name={<>{m.knowledge.library.kind[id]}</>} note={w.of[id]} open={{ onPress: () => setKind(id) }} caret />
          ))}
        </Rows>
      )}
    </Panel>
  );
}

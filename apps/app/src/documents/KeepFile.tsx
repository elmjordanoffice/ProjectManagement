/** A file that came with something else, kept with the project as well: the same file, with a name, a state and readers of its own. It stays where it came. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { ArchiveFileKind } from '@almodeer/domain';
import { documentsPageWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Field, Go, NotSaved, Panel, useLook, Words } from '../kit';
import { errorCode } from '../lib/trpc';
import { KindField, ReaderFields, StateFields, TagsField, useKeptFields, WordsField, type KeptFields } from './FileFields';
import { tagsOf, tagWaits } from './tags';

/** What is said of it, as the server keeps it. */
export interface Keeping extends Pick<KeptFields, 'kind' | 'lifecycle' | 'tags' | 'roles'> {
  title: string;
  datedOn: string | null;
  description: string | null;
}

export interface KeepFileProps {
  title: string;
  /** Where it came from, which its draft is kept under. */
  record: string;
  file: { name: string; /** What it is, where it is no picture. */ kind: ArchiveFileKind };
  /** What its bytes are, once they are read: a scan is found by what is said of it alone. */
  bytes: AppRouterOutputs['archive']['taskFileKind']['textState'] | undefined;
  /** Where it stays. */
  note: string;
  tags: { project: string[]; organisation: string[] };
  keep: (said: Keeping) => Promise<unknown>;
  busy: boolean;
  error: unknown;
  /** Why it wasn't kept, in words of the page it came from. */
  why?: string | undefined;
  /** What stands over the form. */
  over?: ReactNode;
  /** A way to where it came from. */
  way?: { words: string; onPress: () => void };
  onClose: () => void;
}

const isPicture = (name: string) => /\.(png|jpe?g|heic)$/i.test(name);

export function KeepFile({ title, record, file, bytes, note, tags, keep, busy, error, why, over, way, onClose }: KeepFileProps) {
  const { locale, m } = useLook();
  const page = documentsPageWords(locale);
  const picture = isPicture(file.name);
  const name = file.name.replace(/\.[a-z0-9]{2,5}$/i, '');
  const form = useKeptFields(record, picture ? 'photo' : file.kind, { title: name, named: name });
  const { of, put } = form;
  const refused = errorCode(error) === 'descriptionNeeded';
  const needed = picture || refused || bytes === 'scan' || bytes === 'image';
  const called = of.title.trim();
  const said = of.description.trim();
  const waits = tagWaits(of);
  const go = async () => {
    if (form.day === undefined) return;
    await keep({ kind: of.kind, title: called, lifecycle: of.lifecycle, datedOn: form.day, description: said || null, tags: tagsOf(of), roles: of.roles }).then(form.letGo, () => undefined);
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      foot={
        <>
          {error && !refused ? <NotSaved error={error} why={why} /> : null}
          <Acts>
            <Go waiting={busy} notYet={!called ? page.add.named : needed && !said ? page.add.linesFirst : waits ? m.archive.add.errors[waits] : form.day === undefined ? m.dates.rule.errors.anchorDate : null} onPress={() => void go()}>
              {page.keep.go}
            </Go>
            {way ? (
              <Act small onPress={way.onPress}>
                {way.words}
              </Act>
            ) : null}
          </Acts>
        </>
      }
    >
      <View style={{ gap: 24 }}>
        {over}
        <Brought of={form} />
        <Words as="note" tone="mute">
          {note}
        </Words>
        <Field label={page.add.name} value={of.title} onChange={(v) => put({ title: v.slice(0, 200) })} />
        <KindField form={form} />
        <WordsField form={form} needed={needed} error={refused && !said ? m.archive.add.errors.description_needed : null} />
        <StateFields form={form} />
        <TagsField form={form} tags={tags} />
        <ReaderFields form={form} parties={[]} />
      </View>
    </Panel>
  );
}

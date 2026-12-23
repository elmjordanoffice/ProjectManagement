/**
 * "The document" (docs/closure-and-portfolio.md section 4.3): the pack as the party reads it, in six
 * sections: the covering letter, what was delivered and accepted, what is handed over, payments, what is
 * still open and handed on, and the certificate to sign. For the managers each line opens its record, a line
 * of payments or of what is still open can be removed (kept in the history copy, struck through, with who
 * removed it), the letter says who wrote each sentence, and the date an answer is asked by can be changed
 * while the pack is a draft. Each paragraph takes its direction from its own text.
 */
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { interpolate, keptDroppedText } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { useTaskSheet } from '../plan/TaskSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, DeputyStone, Icon, Spinner, Text, useToast } from '../ui';
import { FlagIcon, PencilSimpleIcon, PlusIcon } from '../ui/icons';
import { closureErrorText, useClosureRefresh, type ManagerPack, type PackDocument } from './data';

type Line = PackDocument['sections'][number]['lines'][number];

/** Where a line's record opens for the managers. */
function hrefOf(record: NonNullable<Line['record']>, changes: Record<string, string>): Href | null {
  switch (record.kind) {
    case 'file':
    case 'source':
    case 'task_file':
      return `/plan/documents/${record.id}` as Href;
    case 'plan':
      return `/plan/plans/${record.sub ?? ''}` as Href;
    case 'outgoing':
      if (record.sub === 'report') return `/report/reports/${record.id}` as Href;
      if (record.sub === 'change_request') return changes[record.id] ? (`/plan/scope/changes/${changes[record.id]}` as Href) : null;
      return `/plan/documents/outgoing/${record.id}` as Href;
    default:
      return null;
  }
}

/** Opens a line's record for the managers: a task in its sheet, anything else on its own page. */
export function useOpenRecord(pack: ManagerPack) {
  const router = useRouter();
  const sheet = useTaskSheet();
  return (line: Line) => {
    if (!line.record) return;
    if (line.record.kind === 'task') return sheet.open(line.record.id);
    const href = hrefOf(line.record, pack.changeRequests);
    if (href) router.push(href);
  };
}

export function DocumentView({
  doc,
  pack,
  onOpen,
  onEditLetter,
  onAnswerBy,
  onAddEntry,
}: {
  doc: PackDocument;
  /** The managers' pack: lines open, remove, and the letter is edited; null for a reader of the sent pack. */
  pack: ManagerPack | null;
  onOpen?: (line: Line) => void;
  onEditLetter?: () => void;
  onAnswerBy?: () => void;
  /** "Add an entry from the registers", to what is still open and handed on, while a draft. */
  onAddEntry?: () => void;
}) {
  const t = useTheme();
  const w = t.m.closure;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useClosureRefresh();
  const lang = doc.language;
  const draft = pack?.actions.edit ?? false;
  const remove = useMutation({
    mutationFn: (a: { lineId: string; restore: boolean }) => client.closurePack.removeLine.mutate({ id: pack!.id, version: pack!.version, ...a }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(closureErrorText(t, e, pack?.party ?? '')),
  });
  const redraft = useMutation({
    mutationFn: () => client.closurePack.draftLetter.mutate({ id: pack!.id }),
    onSuccess: () => refresh(),
    onError: (e) => toast.error(closureErrorText(t, e, pack?.party ?? '')),
  });
  const open = (line: Line) => onOpen?.(line);
  const letter = doc.letter;
  const origin = (s: (typeof letter.sentences)[number]) =>
    s.origin === 'deputy' ? w.letter.byDeputy : s.origin === 'code' ? w.letter.byCode : s.origin === 'edited' ? interpolate(w.letter.edited, { name: s.by ?? '' }) : interpolate(w.letter.added, { name: s.by ?? '' });

  return (
    <View style={{ gap: space[4] }} testID={`pack-document-${lang}`}>
      <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
        <View style={{ gap: space[1] }}>
          <Text variant="title2" level={2} lang={lang}>
            {doc.title}
          </Text>
          {doc.meta.map((m, i) => (
            <Text key={i} variant="footnote" tone="muted" lang={lang} autoDirection>
              {m}
            </Text>
          ))}
        </View>
      </Card>
      {doc.sections.map((s) => (
        <View key={s.key} testID={`pack-section-${s.key}`}>
          <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
            <View style={{ gap: space[3] }}>
              <Text variant="headline" level={2} lang={lang}>
                {s.heading}
              </Text>
              {s.key === 'summary' ? (
                <View style={{ gap: space[3] }}>
                  {pack && draft && pack.letter.drafting ? (
                    <View style={{ flexDirection: 'row', gap: space[2], alignItems: 'center' }} role="status">
                      <Spinner />
                      <Text variant="footnote" tone="muted">
                        {w.letter.drafting}
                      </Text>
                    </View>
                  ) : null}
                  {letter.sentences.map((sentence, i) => (
                    <View key={i} style={{ gap: 2 }}>
                      <Text variant="body" lang={lang} autoDirection>
                        {sentence.text}
                      </Text>
                      {pack ? (
                        <View style={{ flexDirection: 'row', gap: space[1], alignItems: 'center' }}>
                          {sentence.origin === 'deputy' ? <DeputyStone size={12} /> : null}
                          <Text variant="caption" tone="muted">
                            {origin(sentence)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  ))}
                  {pack && letter.kept + letter.dropped > 0 ? (
                    <Text variant="footnote" tone="muted">
                      {keptDroppedText(t.locale, letter.kept, letter.dropped)}
                    </Text>
                  ) : null}
                  {pack && letter.handWritten ? (
                    <Text variant="footnote" tone="muted">
                      {w.letter.handWritten}
                    </Text>
                  ) : null}
                  {pack && draft && letter.stale ? <Notice tone="warning">{w.letter.stale}</Notice> : null}
                  {pack && draft && pack.letter.failed && !pack.letter.drafting ? <Notice tone="warning">{w.letter.failed}</Notice> : null}
                  {pack && draft && !pack.letter.deputy ? (
                    <Text variant="footnote" tone="muted">
                      {w.letter.deputyOff}
                    </Text>
                  ) : null}
                  {pack && draft ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
                      {onEditLetter ? <Button label={w.letter.edit} icon={PencilSimpleIcon} size="small" onPress={onEditLetter} /> : null}
                      {pack.letter.deputy ? (
                        <Button label={pack.letterFrom === 'code' ? w.letter.draft : w.letter.redraft} size="small" variant="quiet" loading={redraft.isPending || pack.letter.drafting} onPress={() => redraft.mutate()} />
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}
              {s.lines.length > 0 ? (
                <View role="list" style={{ gap: space[2] }}>
                  {s.lines.map((line) => (
                    <View key={line.id} role="listitem" style={{ flexDirection: 'row', gap: space[2], alignItems: 'flex-start' }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        {line.record && pack && onOpen && !line.removedBy ? (
                          // The record's name is the link; the rest of the line reads as text, so a section is not a wall of underline.
                          <Text variant="body" lang={lang} autoDirection>
                            <Text
                              variant="body"
                              lang={lang}
                              role="link"
                              onPress={() => open(line)}
                              aria-label={interpolate(w.document.openRecord, { name: line.lead ?? line.text })}
                              style={{ textDecorationLine: 'underline', textDecorationColor: t.c.controlLine }}
                            >
                              {line.lead ?? line.text}
                            </Text>
                            {line.lead ? line.text.slice(line.lead.length) : ''}
                          </Text>
                        ) : (
                          <Text variant="body" lang={lang} autoDirection tone={line.removedBy ? 'muted' : undefined} style={line.removedBy ? { textDecorationLine: 'line-through' } : undefined}>
                            {line.text}
                          </Text>
                        )}
                        {line.removedBy ? (
                          <Text variant="caption" tone="muted">
                            {interpolate(w.document.removedBy, { name: line.removedBy })}
                          </Text>
                        ) : null}
                        {line.flagged ? (
                          <View style={{ flexDirection: 'row', gap: space[1], alignItems: 'center' }}>
                            <Icon icon={FlagIcon} size={14} color={t.c.amberEdge} />
                            <Text variant="caption" style={{ color: t.c.amberEdge }}>
                              {s.key === 'handed' ? interpolate(w.items.flag, { party: pack?.party ?? '' }) : w.document.entryFlag}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {pack && draft && line.removable ? (
                        <Button label={w.document.remove} aria-label={interpolate(w.document.removeLine, { text: line.text })} size="small" variant="quiet" onPress={() => remove.mutate({ lineId: line.id, restore: false })} />
                      ) : null}
                      {pack && draft && line.removedBy ? <Button label={w.document.restore} size="small" variant="quiet" onPress={() => remove.mutate({ lineId: line.id, restore: true })} /> : null}
                    </View>
                  ))}
                </View>
              ) : null}
              {s.takenOut && pack ? <Notice>{w.document.takenOut}</Notice> : null}
              {s.empty ? (
                <Text variant="body" tone="muted" lang={lang} autoDirection>
                  {s.empty}
                </Text>
              ) : null}
              {s.key === 'open' && pack && draft && onAddEntry ? (
                <View style={{ flexDirection: 'row' }}>
                  <Button label={w.document.includeEntry} icon={PlusIcon} size="small" onPress={onAddEntry} />
                </View>
              ) : null}
              {s.key === 'certificate' ? (
                <View style={{ gap: space[3] }}>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
                    <Text variant="body" weight="600" lang={lang}>
                      {doc.certificate.answerBy}
                    </Text>
                    {pack && draft && onAnswerBy ? <Button label={w.document.changeAnswerBy} size="small" variant="quiet" onPress={onAnswerBy} /> : null}
                  </View>
                  <Text variant="body" lang={lang} autoDirection>
                    {doc.certificate.text}
                  </Text>
                  <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[4] }}>
                    {[
                      { heading: doc.certificate.forParty, fields: doc.certificate.fields },
                      { heading: doc.certificate.handedFor, fields: [doc.certificate.manager ? `${w.document.name}: ${doc.certificate.manager}` : w.document.name, w.document.signature, w.document.date] },
                    ].map((box, i) => (
                      // Each takes an equal share of a row; stacked on a phone, each is as tall as what it holds.
                      <View key={i} testID="pack-signature" style={{ ...(t.layout === 'phone' ? null : { flex: 1 }), gap: space[2], padding: space[3], borderRadius: radius.s, borderWidth: 1, borderColor: t.c.cardEdge }}>
                        <Text variant="body" weight="600" lang={lang} autoDirection>
                          {box.heading}
                        </Text>
                        {box.fields.map((f) => (
                          <View key={f} style={{ borderBottomWidth: 1, borderBottomColor: t.c.controlLine, paddingBottom: space[2] }}>
                            <Text variant="footnote" tone="muted" lang={lang} autoDirection>
                              {f}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          </Card>
        </View>
      ))}
    </View>
  );
}

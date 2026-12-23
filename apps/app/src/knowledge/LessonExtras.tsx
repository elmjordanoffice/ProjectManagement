/**
 * What step 3h-b adds to a lesson in its project (docs/knowledge-and-archive.md sections 13.1 and
 * 13.2): its cost or saving, typed by a manager and never drafted; its tags; and who may learn from it,
 * asked when it is confirmed, "The whole organisation" first, with what the organisation will read
 * beneath. A manager changes the answer later; each change is kept in the lesson's history.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { currencyDigits, DEFAULT_LESSON_SCOPE, minorToDecimal, toMinor, type CostKind, type CostOrSaving, type LessonScope } from '@almodeer/domain';
import { space } from '@almodeer/tokens';
import { errorCode, useTRPC } from '../lib/trpc';
import { useRefreshRegisters, type Entry } from '../registers/data';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, RadioGroup, Segmented, Sheet, Tag, Text, TextField, useToast } from '../ui';
import { useRefreshKnowledge } from './data';
import { costLines } from './words';

type CostChoice = CostKind | 'none';

/** The cost or saving as typed: its kind, the amount as decimal text in the project's currency, and how it was worked out. */
export interface CostDraft {
  kind: CostChoice;
  amount: string;
  how: string;
}

export function costDraftOf(cost: CostOrSaving | null | undefined): CostDraft {
  if (!cost) return { kind: 'none', amount: '', how: '' };
  return { kind: cost.kind, amount: minorToDecimal(BigInt(cost.amountMinor), currencyDigits(cost.currency)), how: cost.how ?? '' };
}

/** The cost or saving to save, or undefined while the amount typed is not one the currency holds. */
export function costFromDraft(d: CostDraft, currency: string): CostOrSaving | null | undefined {
  if (d.kind === 'none') return null;
  try {
    const minor = toMinor(d.amount.replace(/[,\s]/g, ''), currencyDigits(currency));
    if (minor <= 0n) return undefined;
    return { kind: d.kind, amountMinor: Number(minor), currency, how: d.how.trim() || null };
  } catch {
    return undefined;
  }
}

export function CostFields({ value, onChange, currency, tried }: { value: CostDraft; onChange: (d: CostDraft) => void; currency: string; tried: boolean }) {
  const t = useTheme();
  const c = t.m.knowledge.costOrSaving;
  const bad = tried && costFromDraft(value, currency) === undefined;
  return (
    <View style={{ gap: space[3] }}>
      <Segmented
        label={c.label}
        value={value.kind}
        segments={(['none', 'cost', 'saving'] as const).map((k) => ({ value: k, label: c.kinds[k] }))}
        onChange={(kind) => onChange({ ...value, kind })}
      />
      {value.kind !== 'none' ? (
        <>
          <TextField label={`${c.amount} (${currency})`} value={value.amount} onChangeText={(amount) => onChange({ ...value, amount })} keyboardType="decimal-pad" error={bad ? c.invalid : null} />
          <TextField label={c.how} help={c.howHint} value={value.how} onChangeText={(how) => onChange({ ...value, how })} maxLength={200} />
        </>
      ) : null}
      <Text variant="footnote" tone="muted">
        {c.typedOnly}
      </Text>
    </View>
  );
}

/** "Who may learn from it?", with what the organisation will read when it is shared. */
export function ScopeChoice({ value, onChange, preview }: { value: LessonScope; onChange: (s: LessonScope) => void; preview: { title: string; lines: (string | null)[]; tags: string[] } }) {
  const t = useTheme();
  const s = t.m.knowledge.scope;
  return (
    <View style={{ gap: space[3] }}>
      <RadioGroup
        label={s.question}
        value={value}
        options={[
          { value: 'organisation' as const, label: s.organisation, hint: s.organisationLine },
          { value: 'project' as const, label: s.project, hint: s.projectLine },
        ]}
        onChange={onChange}
      />
      {value === 'organisation' ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600" tone="muted">
            {s.preview}
          </Text>
          <Card padding={space[4]}>
            <View style={{ gap: space[2] }} testID="scope-preview">
              <Text variant="headline" level={3} autoDirection align="own">
                {preview.title}
              </Text>
              {preview.lines.filter((l): l is string => !!l).map((l) => (
                <Text key={l} variant="footnote" autoDirection align="own">
                  {l}
                </Text>
              ))}
              {preview.tags.length > 0 ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
                  {preview.tags.map((tag) => (
                    <Tag key={tag} label={tag} />
                  ))}
                </View>
              ) : null}
              <Text variant="caption" tone="muted">
                {t.m.knowledge.lessons.orgCopy}
              </Text>
            </View>
          </Card>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Confirms a draft lesson with who may learn from it, or changes who may for a confirmed one, at the
 * version the manager read.
 */
export function LessonScopeSheet({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const toast = useToast();
  const refresh = useRefreshRegisters();
  const refreshKnowledge = useRefreshKnowledge();
  const p = t.m.registerPages;
  const s = t.m.knowledge.scope;
  const phone = t.layout === 'phone';
  const drafting = entry.state === 'draft';
  const [scope, setScope] = useState<LessonScope>(drafting ? DEFAULT_LESSON_SCOPE : entry.scope);
  const done = async (words: string) => {
    await Promise.all([refresh(), refreshKnowledge()]);
    toast.success(words);
    onClose();
  };
  const failed = (e: unknown) => toast.error(errorCode(e) === 'CONFLICT' ? p.form.changedElsewhere : p.form.invalid);
  const confirm = useMutation(trpc.registers.confirm.mutationOptions({ onSuccess: () => done(p.drafts.confirmed), onError: failed }));
  const change = useMutation(trpc.lessons.setScope.mutationOptions({ onSuccess: () => done(p.form.saved), onError: failed }));
  const f = entry.fields as Record<string, unknown>;
  const text = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : null);
  const cost = costLines(t.locale, f.costOrSaving as CostOrSaving | null | undefined);
  const save = () => {
    if (drafting) confirm.mutate({ table: 'register_entry', id: entry.id, version: entry.version, scope });
    else change.mutate({ entryId: entry.id, version: entry.version, scope });
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title={drafting ? s.confirm : s.change}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={drafting ? p.drafts.confirm : p.form.save} variant="primary" block={phone} loading={confirm.isPending || change.isPending} onPress={save} />
        </>
      }
    >
      <ScopeChoice
        value={scope}
        onChange={setScope}
        preview={{ title: entry.title, lines: [text('whatHappened'), text('learned'), text('nextTime'), cost?.amount ?? null, cost?.how ?? null], tags: entry.tags }}
      />
    </Sheet>
  );
}

/** The project's currency, which a lesson's cost or saving is typed in. */
export function useProjectCurrency(): string {
  const { project } = useSession();
  return project?.currency ?? 'SAR';
}

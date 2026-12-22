import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import { interpolate, pluralise } from '@almodeer/i18n';
import { REVIEW_REJECTION_REASONS, itemTitle, type AnyItem, type ReviewRejectionReason } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { useTheme } from '../../theme/ThemeProvider';
import { Button, Card, DeputyStone, Icon, RadioGroup, Segmented, Sheet, Status, Switch, Tag, Text, TextField } from '../../ui';
import { ArrowCounterClockwiseIcon, CheckIcon, PencilSimpleIcon, WarningIcon, XIcon } from '../../ui/icons';
import { enumLabel, fieldLabel, fieldRows, fieldSpecs, formatField, fromDraft, toDraft, type Draft, type DraftErrors } from './fields';
import { PassageList } from './Passage';
import { FACT_TONE } from '../../ui/statusColours';

export type Fact = AppRouterOutputs['reading']['items'][number];

export const asItem = (fact: Pick<Fact, 'kind' | 'fields'>): AnyItem => ({ kind: fact.kind, fields: fact.fields }) as AnyItem;


export function FactStatus({ fact }: { fact: Fact }) {
  const t = useTheme();
  return <Status tone={FACT_TONE[fact.reviewStatus]} label={t.m.review.statuses[fact.reviewStatus]} />;
}

/** Who the fact comes from: Deputy's reading (with its stone), the PM's answer, or the PM. */
function Origin({ fact }: { fact: Fact }) {
  const t = useTheme();
  if (fact.origin === 'manual') return <Tag label={t.m.review.addedByYou} outline />;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <DeputyStone size={10} />
      <Text variant="footnote" tone="deputy" weight="500">
        {fact.origin === 'answered' ? t.m.review.fromAnswer : t.m.review.readByDeputy}
      </Text>
    </View>
  );
}

/** Label and value, one under the other: reads the same in both languages and at any width. */
function FieldRow({ label, value, lang }: { label: string; value: string; lang?: 'en' | 'ar' }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="footnote" tone="muted">
        {label}
      </Text>
      <Text variant="body" lang={lang} autoDirection={!lang}>
        {value}
      </Text>
    </View>
  );
}

function Notice({ children }: { children: string }) {
  const t = useTheme();
  return (
    <View
      role="note"
      style={{
        flexDirection: 'row',
        gap: space[2],
        alignItems: 'flex-start',
        padding: space[3],
        borderRadius: radius.s,
        backgroundColor: t.c.surface,
        borderStartWidth: 3,
        borderStartColor: t.c.amber,
      }}
    >
      <Icon icon={WarningIcon} size={18} color={t.c.amberEdge} weight="fill" />
      <Text variant="footnote" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

/** For a corrected fact: what Deputy read, field by field, where it differs from the correction. */
function DeputyRead({ fact }: { fact: Fact }) {
  const t = useTheme();
  if (fact.reviewStatus !== 'corrected' || !fact.extractedFields) return null;
  const now = asItem(fact);
  const read = asItem({ kind: fact.kind, fields: fact.extractedFields });
  const changed = fieldSpecs(fact.kind).filter((f) => formatField(t.m, t.locale, read, f.key) !== formatField(t.m, t.locale, now, f.key));
  if (changed.length === 0) return null;
  return (
    <View style={{ gap: space[2], padding: space[3], borderRadius: radius.s, backgroundColor: t.c.surface }}>
      <Text variant="footnote" weight="600">
        {t.m.review.deputyRead}
      </Text>
      {changed.map((f) => (
        <FieldRow key={f.key} label={fieldLabel(t.m, fact.kind, f.key)} value={formatField(t.m, t.locale, read, f.key) ?? t.m.review.notStated} />
      ))}
    </View>
  );
}

export interface FactActions {
  confirm: (fact: Fact) => void;
  correct: (fact: Fact) => void;
  reject: (fact: Fact) => void;
  reopen: (fact: Fact) => void;
  busy: boolean;
}

/**
 * One fact under review: what was read, beside the passages it cites (side by side on wide
 * screens, the passages below on phones), and the three decisions.
 */
export function FactCard({ fact, actions }: { fact: Fact; actions: FactActions }) {
  const t = useTheme();
  const wide = t.layout === 'desktop';
  const phone = t.layout === 'phone';
  const item = asItem(fact);
  const rows = fieldRows(t.m, t.locale, item);
  const pad = phone ? space[5] : space[6];
  const reason = fact.rejectionReason as ReviewRejectionReason | null;

  return (
    <Card padding={0}>
      <View style={{ flexDirection: wide ? 'row' : 'column' }}>
        <View style={{ flex: wide ? 5 : undefined, padding: pad, gap: space[4] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[3] }}>
            <Tag label={t.m.itemKinds[fact.kind]} />
            <FactStatus fact={fact} />
            <Origin fact={fact} />
          </View>
          <Text variant="title2" level={2} autoDirection>
            {itemTitle(item) || t.m.itemKinds[item.kind]}
          </Text>
          {rows.length > 0 ? (
            <View style={{ gap: space[3] }}>
              {rows.map((r) => (
                <FieldRow key={r.key} label={r.label} value={r.value} />
              ))}
            </View>
          ) : null}
          {fact.reviewStatus === 'proposed' && fact.needsConfirmation ? <Notice>{t.m.review.confirmations[fact.needsConfirmation]}</Notice> : null}
          <DeputyRead fact={fact} />
          {fact.reviewStatus === 'rejected' && reason ? (
            <Text variant="body" tone="muted">
              {interpolate(t.m.review.rejectedBecause, { reason: t.m.review.rejectReasons[reason] })}
            </Text>
          ) : null}
          {fact.note ? <FieldRow label={t.m.review.yourNote} value={fact.note} /> : null}
          <View style={{ flexDirection: phone ? 'column' : 'row', flexWrap: 'wrap', gap: space[2], marginTop: space[1] }}>
            {fact.reviewStatus === 'proposed' ? (
              <>
                <Button label={t.m.review.confirm} variant="primary" icon={CheckIcon} onPress={() => actions.confirm(fact)} disabled={actions.busy} block={phone} />
                <Button label={t.m.review.correct} icon={PencilSimpleIcon} onPress={() => actions.correct(fact)} disabled={actions.busy} block={phone} />
                <Button label={t.m.review.reject} icon={XIcon} onPress={() => actions.reject(fact)} disabled={actions.busy} block={phone} />
              </>
            ) : (
              <>
                {fact.reviewStatus !== 'rejected' ? (
                  <Button label={t.m.review.correct} icon={PencilSimpleIcon} onPress={() => actions.correct(fact)} disabled={actions.busy} block={phone} />
                ) : null}
                <Button label={t.m.review.reopen} icon={ArrowCounterClockwiseIcon} onPress={() => actions.reopen(fact)} disabled={actions.busy} block={phone} />
              </>
            )}
          </View>
        </View>
        <View
          style={{
            flex: wide ? 7 : undefined,
            padding: pad,
            gap: space[3],
            backgroundColor: t.c.surface,
            borderStartWidth: wide ? 1 : 0,
            borderTopWidth: wide ? 0 : 1,
            borderColor: t.c.cardEdge,
            borderTopEndRadius: wide ? radius.l : 0,
            borderBottomEndRadius: radius.l,
            borderBottomStartRadius: wide ? 0 : radius.l,
          }}
        >
          <Text variant="caption" weight="600" tone="muted" level={3} style={t.locale === 'en' ? { textTransform: 'uppercase', letterSpacing: 0.9 } : undefined}>
            {fact.citations.length === 1 ? t.m.review.source : pluralise(t.locale, t.m.review.sources, fact.citations.length)}
          </Text>
          <PassageList citations={fact.citations} />
        </View>
      </View>
    </Card>
  );
}

/** Rejecting a fact needs a reason, which the person chooses: none is chosen for them. A note is optional. */
export function RejectSheet({
  fact,
  onClose,
  onSubmit,
  busy,
}: {
  fact: Fact | null;
  onClose: () => void;
  onSubmit: (reason: ReviewRejectionReason, note: string) => void;
  busy: boolean;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [reason, setReason] = useState<ReviewRejectionReason | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    setReason(null);
    setNote('');
  }, [fact?.id]);
  return (
    <Sheet
      open={fact !== null}
      onClose={onClose}
      title={t.m.review.rejectTitle}
      description={t.m.review.rejectBody}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={t.m.review.reject} variant="destructive" onPress={() => reason && onSubmit(reason, note)} disabled={reason === null} loading={busy} block={phone} />
        </>
      }
    >
      {fact ? (
        <Text variant="headline" autoDirection>
          {itemTitle(asItem(fact)) || t.m.itemKinds[fact.kind]}
        </Text>
      ) : null}
      <RadioGroup
        label={t.m.review.rejectTitle}
        value={reason}
        options={REVIEW_REJECTION_REASONS.map((r) => ({ value: r, label: t.m.review.rejectReasons[r] }))}
        onChange={setReason}
      />
      <TextField label={t.m.review.note} help={t.m.review.noteHelp} value={note} onChangeText={setNote} multiline maxLength={2000} />
    </Sheet>
  );
}

/** The fields of a fact as a form. What Deputy read stays stored beside the correction. */
export function CorrectSheet({
  fact,
  onClose,
  onSubmit,
  busy,
  serverError,
}: {
  fact: Fact | null;
  onClose: () => void;
  onSubmit: (fields: Record<string, unknown>, note: string) => void;
  busy: boolean;
  serverError: string | null;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [draft, setDraft] = useState<Draft>({});
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<DraftErrors>({});
  useEffect(() => {
    setDraft(fact ? toDraft(asItem(fact)) : {});
    setNote(fact?.note ?? '');
    setErrors({});
  }, [fact?.id, fact?.version]);

  const save = () => {
    if (!fact) return;
    const result = fromDraft(t.m, fact.kind, draft);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSubmit(result.fields, note);
  };
  const set = (key: string, value: string | boolean) => setDraft((d) => ({ ...d, [key]: value }));
  const formError = serverError ?? (Object.keys(errors).length > 0 ? t.m.review.invalidFields : null);

  return (
    <Sheet
      open={fact !== null}
      onClose={onClose}
      title={t.m.review.correctTitle}
      description={t.m.review.correctBody}
      width={600}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={t.m.review.save} variant="primary" onPress={save} loading={busy} block={phone} />
        </>
      }
    >
      {formError ? (
        <Text variant="footnote" tone="danger" role="alert">
          {formError}
        </Text>
      ) : null}
      {fact
        ? fieldSpecs(fact.kind).map((f) => {
            const label = fieldLabel(t.m, fact.kind, f.key);
            const value = draft[f.key];
            if (f.type === 'boolean') {
              return <Switch key={f.key} label={label} value={Boolean(value)} onChange={(v: boolean) => set(f.key, v)} />;
            }
            if (f.type === 'enum' && f.options) {
              const options = [...(f.optional ? [''] : []), ...f.options];
              const labelFor = (o: string) => (o === '' ? t.m.review.notStated : enumLabel(t.m, fact.kind, f.key, o));
              return options.length <= 4 ? (
                <View key={f.key} style={{ gap: 6 }}>
                  <Text variant="footnote" weight="600">
                    {label}
                  </Text>
                  <Segmented label={label} value={String(value ?? '')} segments={options.map((o) => ({ value: o, label: labelFor(o) }))} onChange={(v) => set(f.key, v)} />
                </View>
              ) : (
                <RadioGroup key={f.key} label={label} value={String(value ?? '')} options={options.map((o) => ({ value: o, label: labelFor(o) }))} onChange={(v) => set(f.key, v)} />
              );
            }
            const help = f.type === 'date' ? t.m.review.dateHelp : f.type === 'currency' ? t.m.review.currencyHelp : undefined;
            return (
              <TextField
                key={f.key}
                label={label}
                help={help}
                error={errors[f.key] ?? null}
                value={typeof value === 'string' ? value : ''}
                onChangeText={(v) => set(f.key, v)}
                multiline={f.type === 'longText'}
                inputMode={f.type === 'number' || f.type === 'percent' ? 'decimal' : 'text'}
                autoCapitalize={f.type === 'currency' ? 'characters' : 'sentences'}
                maxLength={f.type === 'currency' ? 3 : 2000}
              />
            );
          })
        : null}
      <TextField label={t.m.review.note} help={t.m.review.noteHelp} value={note} onChangeText={setNote} multiline maxLength={2000} />
    </Sheet>
  );
}

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { radius, space } from '@almodeer/tokens';
import type { EntryCheck, EntryOrigin, PlanRef } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DeputyStone, Icon, Segmented, Sheet, Spinner, Status, Text, type IconComponent } from '../ui';
import { ChartBarHorizontalIcon, FileTextIcon, InfoIcon, PencilSimpleIcon, UsersThreeIcon, WarningIcon } from '../ui/icons';
import type { PlanItem } from './data';
import { refLabel } from './refLabel';
import { PLAN_STATUS_TONE } from '../ui/statusColours';

type NoticeTone = 'info' | 'warning' | 'deputy';

/** A short notice inside a page or card: an icon, the words, and at most one action. */
export function Notice({ tone = 'info', children, action, busy, below }: { tone?: NoticeTone; children: string; action?: ReactNode; busy?: boolean; below?: ReactNode }) {
  const t = useTheme();
  const edge = tone === 'warning' ? t.c.amber : tone === 'deputy' ? t.c.deputy : t.c.controlLine;
  return (
    <View
      role="note"
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: space[3],
        alignItems: 'center',
        paddingVertical: space[3],
        paddingHorizontal: space[4],
        borderRadius: radius.s,
        backgroundColor: t.c.surface,
        borderStartWidth: 3,
        borderStartColor: edge,
      }}
    >
      {busy ? (
        <Spinner />
      ) : tone === 'deputy' ? (
        <DeputyStone size={14} />
      ) : (
        <Icon icon={tone === 'warning' ? WarningIcon : InfoIcon} size={18} color={tone === 'warning' ? t.c.amberEdge : t.c.inkMuted} weight="fill" />
      )}
      <Text variant="footnote" style={{ flex: 1, minWidth: 200 }}>
        {children}
      </Text>
      {action}
      {/* What the notice lists, such as the rows changed since approval, set under its words. */}
      {below ? <View style={{ flexBasis: '100%', paddingStart: 18 + space[3] }}>{below}</View> : null}
    </View>
  );
}

/**
 * A label in the interface's language followed by text in whatever language it was written in. The
 * text is set apart, so an English reason keeps its punctuation in an Arabic sentence, and the reverse.
 */
export function LabelledText({ label, text, tone = 'muted' }: { label: string; text: string; tone?: 'muted' | 'primary' }) {
  return (
    <Text variant="footnote" tone={tone}>
      {`${label}: `}
      <Text variant="footnote" tone={tone} autoDirection>
        {text}
      </Text>
    </Text>
  );
}

/** Says the Deputy text on a screen is hand-written test text, never Deputy's work. */
export function HandWrittenNote() {
  const t = useTheme();
  return <Notice tone="warning">{t.m.plans.handWritten}</Notice>;
}

const ORIGIN_ICONS: Record<Exclude<EntryOrigin, 'deputy'>, IconComponent> = {
  contract: FileTextIcon,
  plan: ChartBarHorizontalIcon,
  team: UsersThreeIcon,
  manager: PencilSimpleIcon,
};

/**
 * What an entry marked as Deputy's is, on the plan being shown: a suggestion still to weigh, one a manager
 * has confirmed in the register the plan is composed from, or text written by hand for the demo, which is
 * never called Deputy's.
 */
export type DeputyWords = 'suggested' | 'confirmed' | 'handWritten';
export const DeputyWordsContext = createContext<DeputyWords>('suggested');

/** An origin's name, and whether it carries Deputy's mark. */
function useOrigin(origin: EntryOrigin): { label: string; deputys: boolean } {
  const t = useTheme();
  const words = useContext(DeputyWordsContext);
  const o = t.m.plans.origins;
  if (origin !== 'deputy') return { label: o[origin], deputys: false };
  return { label: words === 'handWritten' ? o.handWritten : words === 'confirmed' ? o.deputyConfirmed : o.deputy, deputys: words !== 'handWritten' };
}

/** An origin's icon: hand-written text has the hand's. */
const iconOf = (origin: EntryOrigin): IconComponent => ORIGIN_ICONS[origin === 'deputy' ? 'manager' : origin];

/** Where an entry came from: Deputy's stone for its suggestions, an icon for the rest. */
export function Origin({ origin }: { origin: EntryOrigin }) {
  const t = useTheme();
  const { label, deputys } = useOrigin(origin);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      {deputys ? <DeputyStone size={10} /> : <Icon icon={iconOf(origin)} size={14} color={t.c.inkMuted} />}
      <Text variant="footnote" tone={deputys ? 'deputy' : 'muted'} weight="500" style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </View>
  );
}

/** The facts, answers and issues an entry relies on, as small labels in the reader's language where they are known wording. */
export function RefChips({ refs }: { refs: readonly PlanRef[] }) {
  const t = useTheme();
  if (refs.length === 0) return null;
  return (
    <View role="list" aria-label={t.m.plans.sources} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {refs.map((r) => (
        <View
          key={`${r.kind}:${r.id}`}
          role="listitem"
          aria-label={`${t.m.plans.refKinds[r.kind]}: ${refLabel(t.locale, t.m, r.label)}`}
          style={{ paddingHorizontal: space[2], paddingVertical: 2, borderRadius: radius.xs, borderWidth: 1, borderColor: t.c.controlLine, maxWidth: 280 }}
        >
          <Text variant="caption" tone="muted" autoDirection numberOfLines={1}>
            {refLabel(t.locale, t.m, r.label)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Where an entry came from as a mark alone, for a table's rows: the key above the table names each
 * mark once, so the orange of Deputy's mark is not a line of words repeated on every row (UX-65).
 */
export function OriginMark({ origin }: { origin: EntryOrigin }) {
  const t = useTheme();
  const { label, deputys } = useOrigin(origin);
  return (
    <View role="img" aria-label={label} style={{ width: 14, alignItems: 'center' }}>
      {/* The named wrapper is the picture; what draws it is hidden, so the mark reads as one image, not two. */}
      <View aria-hidden>{deputys ? <DeputyStone size={8} /> : <Icon icon={iconOf(origin)} size={12} color={t.c.inkMuted} />}</View>
    </View>
  );
}

/** The key to the marks a table's rows carry: each origin among them, named once. */
export function OriginKey({ origins }: { origins: readonly EntryOrigin[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[4] }}>
      {[...new Set(origins)].map((o) => (
        <Origin key={o} origin={o} />
      ))}
    </View>
  );
}

/** Deputy's reason for an entry and anything to check about it. */
export function EntryNotes({ why, check }: { why: string | null; check: EntryCheck | null }) {
  const t = useTheme();
  const words = useContext(DeputyWordsContext);
  return (
    <>
      {why ? <LabelledText label={words === 'handWritten' ? t.m.secondOpinion.reasonLabel : t.m.plans.why} text={why} /> : null}
      {check ? (
        <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
          <Icon icon={WarningIcon} size={16} color={t.c.amberEdge} weight="fill" />
          <Text variant="footnote" style={{ flex: 1 }}>
            {t.m.planChecks[check]}
          </Text>
        </View>
      ) : null}
    </>
  );
}

/** Under an entry: where it came from, its sources, Deputy's reason and anything to check. */
export function EntryMeta({ origin, refs, why, check }: { origin: EntryOrigin; refs: readonly PlanRef[]; why: string | null; check: EntryCheck | null }) {
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
        <Origin origin={origin} />
        <RefChips refs={refs} />
      </View>
      <EntryNotes why={why} check={check} />
    </View>
  );
}

export function PlanStatus({ status }: { status: PlanItem['status'] }) {
  const t = useTheme();
  return <Status tone={PLAN_STATUS_TONE[status]} label={t.m.plans.statuses[status]} />;
}

/**
 * Asks Deputy to draft: what will happen, and the language to write in (the interface's language
 * by default; a plan can be written in the other).
 */
export function DraftSheet({
  open,
  title,
  body,
  confirmLabel,
  busy,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  busy: boolean;
  onClose: () => void;
  onConfirm: (language: Locale) => void;
}) {
  const t = useTheme();
  const phone = t.layout === 'phone';
  const [language, setLanguage] = useState<Locale>(t.locale);
  useEffect(() => {
    if (open) setLanguage(t.locale);
  }, [open, t.locale]);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={body}
      width={480}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={confirmLabel} variant="primary" onPress={() => onConfirm(language)} loading={busy} block={phone} />
        </>
      }
    >
      <Segmented
        label={t.m.plans.draftLanguage}
        value={language}
        onChange={setLanguage}
        segments={[
          { value: 'en', label: 'English', lang: 'en' },
          { value: 'ar', label: 'العربية', lang: 'ar' },
        ]}
      />
    </Sheet>
  );
}

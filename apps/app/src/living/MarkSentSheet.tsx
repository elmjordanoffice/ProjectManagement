/**
 * Mark as sent (docs/living-plans.md 7): the project manager sent the document from their own email
 * and records the day. Almodeer sends nothing. The client's representatives can read it in the app
 * from then on; the team, the sponsor and observers only when ticked. With the day the invoice was
 * received, code counts the due date on the project's calendar. Both days start empty: nothing is
 * recorded as sent, or counted from an invoice, on a day the project manager did not enter.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { enteredDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { Chip } from '../plan/TaskSheet';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, Sheet, Text, useToast } from '../ui';
import { dayProblemText, livingErrorText, useRefreshLiving } from './data';
import { occurrenceWords } from './words';

const ROLES = ['team', 'sponsor', 'observer'] as const;
type ShareRole = (typeof ROLES)[number];

export function MarkSentSheet({
  id,
  version,
  title,
  today,
  approvedOn,
  onClose,
}: {
  id: string;
  version: number;
  title: string;
  today: string;
  /** Nothing leaves before it is approved, so it was sent on that day or later. */
  approvedOn: string | null;
  onClose: () => void;
}) {
  const t = useTheme();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const o = t.m.outgoing;
  const phone = t.layout === 'phone';
  const [sentOn, setSentOn] = useState('');
  const [invoiceOn, setInvoiceOn] = useState('');
  const [share, setShare] = useState<ShareRole[]>([]);
  const sent = enteredDay(sentOn, { today, from: approvedOn });
  // The invoice day is optional: left empty, the due date waits for "Invoice received".
  const invoice = invoiceOn.trim() ? enteredDay(invoiceOn, { today }) : null;
  const ready = sent.ok && (invoice === null || invoice.ok);

  const save = useMutation({
    mutationFn: async () => {
      if (!sent.ok || (invoice !== null && !invoice.ok)) return null;
      return client.outgoing.markSent.mutate({ id, version, sentOn: sent.day, share, invoiceReceivedOn: invoice?.day });
    },
    onSuccess: async (r) => {
      if (!r) return;
      toast.success(r.dueOn ? `${o.sentSaved} ${interpolate(o.dueSaved, { date: occurrenceWords(t.locale, t.m, { on: r.dueOn, candidates: null, nonWorking: r.dueNonWorking }) ?? r.dueOn })}` : o.sentSaved);
      await refresh();
      onClose();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });

  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(o.markSentTitle, { title })}
      description={o.markSentBody}
      width={520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={o.markSent} variant="primary" disabled={!ready} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <Notice>{o.nothingSent}</Notice>
      <DateField label={o.sentField} value={sentOn} onChangeText={setSentOn} error={dayProblemText(t, sent.ok ? null : sent.problem, t.m.contractErrors.beforeApproval)} />
      <DateField label={o.invoiceField} value={invoiceOn} onChangeText={setInvoiceOn} help={o.invoiceHelp} error={dayProblemText(t, invoice && !invoice.ok ? invoice.problem : null)} />
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {o.shareWith}
        </Text>
        <Text variant="footnote" tone="muted">
          {o.shareParty}
        </Text>
        <View role="group" aria-label={o.shareWith} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
          {ROLES.map((r) => (
            <Chip
              key={r}
              role="checkbox"
              label={o.shareRoles[r]}
              selected={share.includes(r)}
              onPress={() => setShare((s) => (s.includes(r) ? s.filter((x) => x !== r) : [...s, r]))}
            />
          ))}
        </View>
      </View>
    </Sheet>
  );
}

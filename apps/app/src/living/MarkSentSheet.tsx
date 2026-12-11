/**
 * Mark as sent (docs/living-plans.md 7): the project manager sent the document from their own email
 * and records the day. Almodeer sends nothing. The client's representatives can read it in the app
 * from then on; the team, the sponsor and observers only when ticked. With the day the invoice was
 * received, code counts the due date on the project's calendar. Both days start empty: nothing is
 * recorded as sent, or counted from an invoice, on a day the project manager did not enter.
 *
 * A report (docs/reports-and-sponsor.md sections 12.5 and 12.9) has no invoice. It records who it
 * went to instead, picked from the project's people and the stakeholder register and frozen as names
 * and parties, and a role is ticked to read it in the app only when it may read everything the report
 * holds: a refused tick is greyed out with the database's reason, and the database refuses it too.
 */
import { useId, useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { interpolate } from '@almodeer/i18n';
import type { RoleRefusal } from '@almodeer/domain';
import { radius, space } from '@almodeer/tokens';
import { enteredDay } from '../lib/dates';
import { useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { Chip } from '../plan/TaskSheet';
import { allowedShare, recipientLabel, shareTicks } from '../reports/delivery/words';
import { deliveryErrorText, useRefreshDelivery } from '../reports/delivery/data';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DateField, Press, Sheet, Text, domProps, useToast } from '../ui';
import { dayProblemText, livingErrorText, useRefreshLiving } from './data';
import { occurrenceWords } from './words';

const ROLES = ['team', 'sponsor', 'observer'] as const;
type ShareRole = (typeof ROLES)[number];

/** Who a report may have gone to, as the server offers them, each with what to send back when picked. */
export interface RecipientChoice {
  key: string;
  pick: { personId: string } | { stakeholderId: string };
  name: string;
  party: string;
}

/** What marking a report sent needs besides the day: who may be ticked, and who it may have gone to. */
export interface ReportSending {
  audience: 'client' | 'sponsor' | 'team';
  refusals: RoleRefusal[];
  recipients: RecipientChoice[];
}

export function MarkSentSheet({
  id,
  version,
  title,
  today,
  approvedOn,
  report,
  onClose,
}: {
  id: string;
  version: number;
  title: string;
  today: string;
  /** Nothing leaves before it is approved, so it was sent on that day or later. */
  approvedOn: string | null;
  /** Set for a report: its recipients and the roles that may read it, in place of the invoice. */
  report?: ReportSending;
  onClose: () => void;
}) {
  const t = useTheme();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const refreshDelivery = useRefreshDelivery();
  const toast = useToast();
  const o = t.m.outgoing;
  const r = t.m.reportDelivery.send;
  const phone = t.layout === 'phone';
  const [sentOn, setSentOn] = useState('');
  const [invoiceOn, setInvoiceOn] = useState('');
  const [share, setShare] = useState<ShareRole[]>([]);
  const [recipients, setRecipients] = useState<string[]>([]);
  const sent = enteredDay(sentOn, { today, from: approvedOn });
  // The invoice day is optional: left empty, the due date waits for "Invoice received".
  const invoice = !report && invoiceOn.trim() ? enteredDay(invoiceOn, { today }) : null;
  const ready = sent.ok && (invoice === null || invoice.ok) && (!report || recipients.length > 0);
  const ticks = report ? shareTicks(t.locale, report.refusals) : ROLES.map((role) => ({ role, reasons: [] as string[] }));

  const save = useMutation({
    mutationFn: async () => {
      if (!sent.ok || (invoice !== null && !invoice.ok)) return null;
      if (report) {
        const picks = report.recipients.filter((c) => recipients.includes(c.key)).map((c) => c.pick);
        await client.reportDelivery.markSent.mutate({ id, version, sentOn: sent.day, share: allowedShare(share, report.refusals), recipients: picks });
        return { dueOn: null, dueNonWorking: false };
      }
      return client.outgoing.markSent.mutate({ id, version, sentOn: sent.day, share, invoiceReceivedOn: invoice?.day });
    },
    onSuccess: async (saved) => {
      if (!saved) return;
      toast.success(saved.dueOn ? `${o.sentSaved} ${interpolate(o.dueSaved, { date: occurrenceWords(t.locale, t.m, { on: saved.dueOn, candidates: null, nonWorking: saved.dueNonWorking }) ?? saved.dueOn })}` : o.sentSaved);
      await Promise.all([refresh(), report ? refreshDelivery() : null]);
      onClose();
    },
    onError: (e) => toast.error(report ? deliveryErrorText(t, e) : livingErrorText(t, e)),
  });

  const parties = report ? [...new Set(report.recipients.map((c) => c.party))] : [];

  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(o.markSentTitle, { title })}
      description={o.markSentBody}
      width={report ? 600 : 520}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={o.markSent} variant="primary" disabled={!ready} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <Notice>{o.nothingSent}</Notice>
      <DateField label={o.sentField} value={sentOn} onChangeText={setSentOn} error={dayProblemText(t, sent.ok ? null : sent.problem, t.m.contractErrors.beforeApproval)} />
      {report ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" weight="600">
            {r.recipients}
          </Text>
          <Text variant="footnote" tone="muted">
            {r.recipientsHelp}
          </Text>
          {parties.map((party) => (
            <View key={party} role="group" aria-label={party} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
              {report.recipients
                .filter((c) => c.party === party)
                .map((c) => (
                  <Chip
                    key={c.key}
                    role="checkbox"
                    label={recipientLabel(t.locale, t.m, c)}
                    selected={recipients.includes(c.key)}
                    onPress={() => setRecipients((s) => (s.includes(c.key) ? s.filter((x) => x !== c.key) : [...s, c.key]))}
                  />
                ))}
            </View>
          ))}
        </View>
      ) : (
        <DateField label={o.invoiceField} value={invoiceOn} onChangeText={setInvoiceOn} help={o.invoiceHelp} error={dayProblemText(t, invoice && !invoice.ok ? invoice.problem : null)} />
      )}
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" weight="600">
          {report ? r.readers : o.shareWith}
        </Text>
        <Text variant="footnote" tone="muted">
          {report ? (report.audience === 'client' ? r.readersClient : r.readersOurs) : o.shareParty}
        </Text>
        <View role="group" aria-label={report ? r.readers : o.shareWith} style={{ flexDirection: report ? 'column' : 'row', flexWrap: 'wrap', gap: space[1] }}>
          {ticks.map(({ role, reasons }) =>
            reasons.length > 0 ? (
              <RefusedTick key={role} label={o.shareRoles[role]} reasons={reasons} />
            ) : (
              <View key={role} style={{ alignItems: 'flex-start' }}>
                <Chip role="checkbox" label={o.shareRoles[role]} selected={share.includes(role)} onPress={() => setShare((s) => (s.includes(role) ? s.filter((x) => x !== role) : [...s, role]))} />
              </View>
            ),
          )}
        </View>
      </View>
    </Sheet>
  );
}

/** A role that may not read the report: its tick greyed out and unavailable, with the reason beside it in words. */
function RefusedTick({ label, reasons }: { label: string; reasons: string[] }) {
  const t = useTheme();
  const why = useId();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] }}>
      <Press
        role="checkbox"
        aria-checked={false}
        aria-disabled
        disabled
        aria-label={label}
        {...domProps({ 'aria-describedby': why })}
        style={{
          paddingHorizontal: space[3],
          minHeight: t.touch ? 44 : 32,
          justifyContent: 'center',
          borderRadius: radius.pill,
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: t.c.controlLine,
        }}
      >
        <Text variant="footnote" weight="500" tone="muted">
          {label}
        </Text>
      </Press>
      <Text nativeID={why} variant="footnote" tone="muted" style={{ flexShrink: 1 }}>
        {reasons.join(' ')}
      </Text>
    </View>
  );
}

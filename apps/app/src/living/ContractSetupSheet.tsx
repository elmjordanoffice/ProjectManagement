/**
 * About the contract (docs/living-plans.md 4.5): the client party, the fee, VAT and the payment
 * period that payment requests are composed from. Code lists every candidate it found, each with its
 * sentence; the project manager chooses and confirms, and nothing is chosen for them. The
 * co-manager reads what was confirmed.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { formatMoneyMinor, interpolate, isolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { Notice } from '../plans/Bits';
import { Passage } from '../screens/reading/Passage';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState, RadioGroup, Sheet, Skeleton, Text, useToast } from '../ui';
import { presetClientParty } from './contract';
import { livingErrorText, useRefreshLiving, type ContractProposal, type ContractSetup } from './data';
import { moneyWords } from './words';

const NONE = 'none';

/** "45 days to pay", or why the days can't be counted when the term doesn't say which days. */
function payDaysWords(t: ReturnType<typeof useTheme>, days: number, unit: 'calendar_days' | 'working_days' | null): string {
  const c = t.m.contractSetup;
  if (unit === 'working_days') return pluralise(t.locale, c.paymentWorkingDays, days);
  if (unit === 'calendar_days') return pluralise(t.locale, c.paymentDays, days);
  return t.m.payment.problems.payment_period_unclear;
}

function Part({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ gap: 2 }}>
        <Text variant="headline" level={3}>
          {title}
        </Text>
        {hint ? (
          <Text variant="footnote" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function ContractSetupSheet({ onClose }: { onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const setup = useQuery(trpc.contract.setup.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const [editing, setEditing] = useState(false);
  const phone = t.layout === 'phone';
  const c = t.m.contractSetup;

  if (editing && setup.data) return <ConfirmSetup current={setup.data} onDone={() => setEditing(false)} onClose={onClose} />;
  return (
    <Sheet
      open
      onClose={onClose}
      title={c.title}
      description={c.intro}
      width={560}
      footer={
        <>
          <Button label={t.m.common.close} onPress={onClose} block={phone} />
          {setup.data?.canConfirm ? (
            <Button label={setup.data.setup ? c.change : c.confirm} variant="primary" block={phone} disabled={setup.data.clientParties.length === 0} onPress={() => setEditing(true)} />
          ) : null}
        </>
      }
    >
      {setup.isPending ? (
        <View style={{ gap: space[3] }} aria-busy>
          <Skeleton width="50%" />
          <Skeleton height={64} />
          <Skeleton width="70%" />
        </View>
      ) : !setup.data ? (
        <ErrorState message={livingErrorText(t, setup.error)} onRetry={() => void setup.refetch()} />
      ) : (
        <SetupSummary data={setup.data} />
      )}
    </Sheet>
  );
}

function SetupSummary({ data }: { data: ContractSetup }) {
  const t = useTheme();
  const c = t.m.contractSetup;
  const s = data.setup;
  return (
    <View style={{ gap: space[5] }}>
      {!data.canConfirm ? <Notice>{c.readOnly}</Notice> : null}
      {data.clientParties.length === 0 ? <Notice tone="warning">{c.noClient}</Notice> : null}
      {!s ? (
        <Text variant="body" tone="muted">
          {c.notConfirmed}
        </Text>
      ) : (
        <>
          <Part title={c.client}>
            <Text variant="body" autoDirection>
              {data.clientParties.find((p) => p.id === s.clientPartyId)?.name ?? ''}
            </Text>
          </Part>
          <Part title={c.fee}>
            {s.fee ? (
              <>
                <Text variant="title2" tabular>
                  {formatMoneyMinor(t.locale, s.fee.minor, s.fee.digits, s.fee.currency)}
                </Text>
                {s.fee.quote ? <Passage citation={s.fee.quote} /> : null}
              </>
            ) : (
              <Text variant="body" tone="muted">
                {c.feeNoneChosen}
              </Text>
            )}
          </Part>
          <Part title={c.vat}>
            <Text variant="body">{c.vatBasis[s.vat.basis]}</Text>
            {s.vat.quote ? <Passage citation={s.vat.quote} /> : null}
          </Part>
          <Part title={c.payment}>
            {s.payment ? (
              <>
                {s.payment.daysToPay !== null ? <Text variant="body">{payDaysWords(t, s.payment.daysToPay, s.payment.unit)}</Text> : null}
                <Text variant="footnote" tone="muted" autoDirection>
                  {[s.payment.fact.label, s.payment.clause ? interpolate(t.m.dates.source.clause, { clause: s.payment.clause }) : null].filter(Boolean).join(' · ')}
                </Text>
                {s.payment.state === 'changed' ? <Notice tone="warning">{c.paymentChanged}</Notice> : null}
                {s.payment.state === 'gone' ? <Notice tone="warning">{c.paymentGone}</Notice> : null}
              </>
            ) : (
              <Text variant="body" tone="muted">
                {c.paymentNoneChosen}
              </Text>
            )}
          </Part>
        </>
      )}
    </View>
  );
}

/**
 * The project manager's choices, from every candidate code found. Only what they had confirmed before
 * is selected, apart from a sole client party, which there is no choosing between.
 */
function ConfirmSetup({ current, onDone, onClose }: { current: ContractSetup; onDone: () => void; onClose: () => void }) {
  const t = useTheme();
  const trpc = useTRPC();
  const { project } = useSession();
  const proposal = useQuery(trpc.contract.propose.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const c = t.m.contractSetup;
  const phone = t.layout === 'phone';
  if (!proposal.data) {
    return (
      <Sheet open onClose={onClose} title={c.title} width={560}>
        {proposal.isError ? (
          <ErrorState message={livingErrorText(t, proposal.error)} onRetry={() => void proposal.refetch()} />
        ) : (
          <View style={{ gap: space[3] }} aria-busy>
            <Skeleton width="50%" />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        )}
      </Sheet>
    );
  }
  return <ConfirmForm current={current} proposal={proposal.data} onDone={onDone} onClose={onClose} phone={phone} />;
}

function ConfirmForm({ current, proposal, onDone, onClose, phone }: { current: ContractSetup; proposal: ContractProposal; onDone: () => void; onClose: () => void; phone: boolean }) {
  const t = useTheme();
  const client = useTRPCClient();
  const refresh = useRefreshLiving();
  const toast = useToast();
  const { project } = useSession();
  const c = t.m.contractSetup;
  const s = current.setup;
  const feeAt = s?.fee?.quote ? proposal.fees.findIndex((f) => f.passageId === s.fee!.quote!.passageId && f.quote.includes(s.fee!.quote!.quote)) : -1;
  const vatAt = s?.vat.quote ? proposal.vat.findIndex((v) => v.passageId === s.vat.quote!.passageId && v.basis === s.vat.basis) : -1;
  const [party, setParty] = useState<string | null>(presetClientParty(s?.clientPartyId, proposal.clientParties));
  const [fee, setFee] = useState<string | null>(s ? (feeAt >= 0 ? String(feeAt) : s.fee ? null : NONE) : null);
  const [vat, setVat] = useState<string | null>(s ? (vatAt >= 0 ? String(vatAt) : s.vat.basis === 'not_stated' ? NONE : null) : null);
  const [pay, setPay] = useState<string | null>(s ? (proposal.paymentPeriods.find((p) => p.fact.key === s.payment?.fact.key)?.fact.id ?? (s.payment ? null : NONE)) : null);
  const ready = party !== null && fee !== null && vat !== null && pay !== null;

  const confirm = useMutation({
    mutationFn: () => {
      const f = fee !== NONE ? proposal.fees[Number(fee)] : undefined;
      const v = vat !== NONE ? proposal.vat[Number(vat)] : undefined;
      return client.contract.confirm.mutate({
        projectId: project!.id,
        version: s?.version,
        clientPartyId: party!,
        fee: f ? { passageId: f.passageId, quote: f.quote, amount: f.amount, currency: f.currency } : null,
        vat: v ? { basis: v.basis, passageId: v.passageId, quote: v.quote } : { basis: 'not_stated' },
        payFactId: pay !== NONE ? pay : null,
      });
    },
    onSuccess: async () => {
      toast.success(c.confirmed);
      await refresh();
      onDone();
    },
    onError: (e) => toast.error(livingErrorText(t, e)),
  });

  const where = (clause: string | null, document: string) => (clause ? interpolate(c.inDocument, { clause: interpolate(t.m.dates.source.clause, { clause }), document }) : document);
  return (
    <Sheet
      open
      onClose={onClose}
      title={c.title}
      description={c.intro}
      width={600}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onDone} block={phone} />
          <Button label={c.confirm} variant="primary" disabled={!ready} loading={confirm.isPending} block={phone} onPress={() => confirm.mutate()} />
        </>
      }
    >
      <Part title={c.client}>
        {proposal.clientParties.length === 0 ? (
          <Notice tone="warning">{c.noClient}</Notice>
        ) : (
          <RadioGroup label={c.client} value={party} options={proposal.clientParties.map((p) => ({ value: p.id, label: p.name }))} onChange={setParty} />
        )}
      </Part>
      <Part title={c.fee} hint={c.feeHint}>
        {proposal.fees.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {c.noFee}
          </Text>
        ) : null}
        {/* Each quote keeps its own direction, so an English sentence reads in order in the Arabic interface. */}
        <RadioGroup
          label={c.fee}
          value={fee}
          options={[
            ...proposal.fees.map((f, i) => ({ value: String(i), label: moneyWords(t.locale, f.amount, f.currency), hint: `“${isolate(f.quote)}” · ${where(f.clause, f.documentTitle)}` })),
            { value: NONE, label: c.feeNone },
          ]}
          onChange={setFee}
        />
      </Part>
      <Part title={c.vat} hint={c.vatHint}>
        <RadioGroup
          label={c.vat}
          value={vat}
          options={[
            ...proposal.vat.map((v, i) => ({ value: String(i), label: c.vatBasis[v.basis], hint: `“${isolate(v.quote)}” · ${where(v.clause, v.documentTitle)}` })),
            { value: NONE, label: c.vatNotStated },
          ]}
          onChange={setVat}
        />
      </Part>
      <Part title={c.payment} hint={c.paymentHint}>
        {proposal.paymentPeriods.length === 0 ? (
          <Text variant="footnote" tone="muted">
            {c.noPayment}
          </Text>
        ) : null}
        <RadioGroup
          label={c.payment}
          value={pay}
          options={[
            ...proposal.paymentPeriods.map((p) => ({
              value: p.fact.id,
              label: p.fact.label,
              hint: [
                payDaysWords(t, p.daysToPay, p.unit),
                p.clause ? interpolate(t.m.dates.source.clause, { clause: p.clause }) : null,
              ]
                .filter(Boolean)
                .join(' · '),
            })),
            { value: NONE, label: c.paymentNone },
          ]}
          onChange={setPay}
        />
      </Part>
    </Sheet>
  );
}

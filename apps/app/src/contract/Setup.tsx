/**
 * What a payment request rests on (docs/living-plans.md 4.5): the client, the fee, value added tax and the days to pay. Code
 * finds each in the contract with its sentence; the project manager confirms them. Where the contract gives one of each they
 * are confirmed together; where it gives more, or none, each is chosen, and nothing is chosen for them.
 */
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { clausePlace, contractPageWords, inMarks, isolate, pluralise, sumWords, type Locale } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Choices, Done, Go, Loading, NotLoaded, NotSaved, Panel, Second, useLook, useTell, Words } from '../kit';
import { useTRPC } from '../lib/trpc';
import { presetClientParty } from '../living/contract';
import type { ContractProposal, ContractSetup } from '../living/data';
import { moneyWords } from '../living/words';
import { useWrittenOver } from '../registers/Stands';
import { useSession } from '../state/session';
import { citedAt, Clause, type ClauseAt } from './clauses';
import { Pairs } from './Pairs';
import { useRefusal } from './RulePanel';
import { useRefreshContract } from './useContract';

const daysWords = (locale: Locale, days: number, unit: 'calendar_days' | 'working_days' | null): string => {
  const w = contractPageWords(locale).before;
  return pluralise(locale, unit === 'working_days' ? w.workingDays : w.days, days);
};

const foundAt = (f: { passageId: string; clause: string | null; documentTitle: string; quote: string }, documentIdOf: (passageId: string) => string | null): ClauseAt | null => {
  const documentId = documentIdOf(f.passageId);
  return documentId ? { documentId, passageId: f.passageId, documentTitle: f.documentTitle, clause: f.clause, quote: f.quote } : null;
};

type Confirming = { projectId: string; version?: number; clientPartyId: string; fee: { passageId: string; quote: string; amount: string; currency: string } | null; vat: { basis: 'excluded' | 'included'; passageId: string; quote: string } | { basis: 'not_stated' }; payFactId: string | null };

function useConfirm(onDone?: () => void) {
  const trpc = useTRPC();
  const { locale } = useLook();
  const refresh = useRefreshContract();
  const tell = useTell();
  const confirm = useMutation(
    trpc.contract.confirm.mutationOptions({
      onSuccess: async () => {
        await refresh();
        tell(contractPageWords(locale).before.confirmed);
        onDone?.();
      },
    }),
  );
  return { ...confirm, confirm: (given: Confirming, onError?: (error: unknown) => void, then?: () => void) => void confirm.mutateAsync(given, { onError }).then(then, () => undefined) };
}

/** The four that the contract gives one of each, ready to confirm in one press. */
function oneOfEach(projectId: string, p: ContractProposal | null): Confirming | null {
  const [party, fee, vat, pay] = [p?.clientParties, p?.fees, p?.vat, p?.paymentPeriods].map((of) => (of?.length === 1 ? of[0]! : null)) as [ContractProposal['clientParties'][number] | null, ContractProposal['fees'][number] | null, ContractProposal['vat'][number] | null, ContractProposal['paymentPeriods'][number] | null];
  if (!party || !fee || !vat || !pay || pay.unit === null) return null;
  return {
    projectId,
    clientPartyId: party.id,
    fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency },
    vat: { basis: vat.basis, passageId: vat.passageId, quote: vat.quote },
    payFactId: pay.fact.id,
  };
}

/** The four, as the contract gives them or as they were confirmed. */
export function BeforePayment({ setup, proposal, readOnly, documentIdOf, onChoose }: { setup: ContractSetup; proposal: ContractProposal | null; readOnly: boolean; documentIdOf: (passageId: string) => string | null; onChoose: () => void }) {
  const { locale } = useLook();
  const w = contractPageWords(locale).before;
  const refusal = useRefusal();
  const { project } = useSession();
  const { confirm, isPending, error } = useConfirm();
  const s = setup.setup;
  const one = oneOfEach(project?.id ?? '', proposal);
  const found = (n: number | undefined) => (n ? pluralise(locale, w.toChoose, n) : w.notFound);
  const fee = s ? null : proposal?.fees.length === 1 ? proposal.fees[0]! : null;
  const vat = s ? null : proposal?.vat.length === 1 ? proposal.vat[0]! : null;
  const pay = s ? null : proposal?.paymentPeriods.length === 1 ? proposal.paymentPeriods[0]! : null;
  const quoted = (q: Parameters<typeof citedAt>[0] | null | undefined) => <Clause at={q ? citedAt(q) : null} />;
  const quiet = (words: string) => <Words tone="mute" weight="400">{words}</Words>;
  const check = (
    <Words as="note" tone="mute">
      {w.check}
    </Words>
  );
  const rows = [
    {
      label: w.client,
      value: s ? isolate(setup.clientParties.find((p) => p.id === s.clientPartyId)?.name ?? w.notFound) : setup.clientParties.length === 1 ? isolate(setup.clientParties[0]!.name) : quiet(found(setup.clientParties.length)),
    },
    {
      label: w.fee,
      value: s ? (
        s.fee ? (
          <>
            {sumWords(locale, s.fee.minor, s.fee.digits, s.fee.currency)}
            {quoted(s.fee.quote)}
          </>
        ) : (
          quiet(w.notFound)
        )
      ) : fee ? (
        <>
          {moneyWords(locale, fee.amount, fee.currency)}
          <Clause at={foundAt(fee, documentIdOf)} />
        </>
      ) : (
        quiet(found(proposal?.fees.length))
      ),
    },
    {
      label: w.vat,
      value: s ? (
        <>
          {w.vatIs[s.vat.basis]}
          {quoted(s.vat.quote)}
        </>
      ) : vat ? (
        <>
          {w.vatIs[vat.basis]}
          <Clause at={foundAt(vat, documentIdOf)} />
        </>
      ) : (
        quiet(proposal && proposal.vat.length === 0 ? w.vatIs.not_stated : found(proposal?.vat.length))
      ),
    },
    {
      label: w.paid,
      value:
        s?.payment && s.payment.daysToPay !== null ? (
          daysWords(locale, s.payment.daysToPay, s.payment.unit)
        ) : pay ? (
          <>
            {daysWords(locale, pay.daysToPay, pay.unit)}
            {quoted(pay.quotes[0])}
          </>
        ) : (
          quiet(s ? w.notFound : found(proposal?.paymentPeriods.length))
        ),
      under: s?.payment && s.payment.state !== 'current' ? check : undefined,
    },
  ];
  return (
    <View>
      <View style={{ marginTop: 8 }}>
        <Pairs of={rows} />
      </View>
      <View style={{ marginTop: 14 }}>
        {s ? (
          <Acts>
            <Done words={w.confirmed} landing="setup" />
            {setup.canConfirm && !readOnly ? <Act onPress={onChoose}>{w.changeOne}</Act> : null}
          </Acts>
        ) : readOnly ? null : !setup.canConfirm ? (
          <Words as="note" tone="mute">
            {w.readOnly}
          </Words>
        ) : one ? (
          <Acts>
            <Second waiting={isPending} onPress={() => confirm(one)} landing="setup">
              {w.confirm}
            </Second>
            <Act onPress={onChoose}>{w.changeOne}</Act>
          </Acts>
        ) : (
          <Acts>
            <Second onPress={onChoose} landing="setup">
              {w.choose}
            </Second>
          </Acts>
        )}
        {error ? <NotSaved error={error} why={refusal(error)} /> : null}
      </View>
    </View>
  );
}

const NONE = 'none';
/** What is chosen of each; null while it waits. */
type Four = { party: string | null; fee: string | null; vat: string | null; pay: string | null };
/** What tells one found in the contract from another, whatever else is found later. */
const feeId = (f: ContractProposal['fees'][number]) => [f.passageId, f.quote, f.amount, f.currency].join(' ');
const vatId = (v: ContractProposal['vat'][number]) => [v.passageId, v.basis, v.quote].join(' ');
/** A sentence that says one sum twice offers it once. */
const once = <T,>(all: readonly T[], idOf: (one: T) => string): T[] => all.filter((one, i) => all.findIndex((x) => idOf(x) === idOf(one)) === i);

/** The panel is named as the page names what it opens from. */
const titleOf = (locale: Locale, { setup }: ContractSetup): string => contractPageWords(locale).before[setup ? 'titleOnce' : 'title'];

/** Each of the four chosen from every candidate the contract gives, with its own sentence. */
export function SetupPanel({ setup, onClose }: { setup: ContractSetup; onClose: () => void }) {
  const { m, locale } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const proposal = useQuery(trpc.contract.propose.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  if (proposal.data) return <Choosing setup={setup} proposal={proposal.data} onClose={onClose} />;
  return (
    <Panel open fills onClose={onClose} title={titleOf(locale, setup)}>
      {proposal.isError ? <NotLoaded error={proposal.error} onRetry={() => void proposal.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />}
      {proposal.isError ? null : <Words hidden>{m.common.loading}</Words>}
    </Panel>
  );
}

function Choosing({ setup, proposal, onClose }: { setup: ContractSetup; proposal: ContractProposal; onClose: () => void }) {
  const { m, locale } = useLook();
  const c = m.contractSetup;
  const w = contractPageWords(locale).before;
  const refusal = useRefusal();
  const { project } = useSession();
  const { confirm, isPending, error } = useConfirm(onClose);
  const s = setup.setup;
  const feeThen = s?.fee?.quote && proposal.fees.find((f) => f.passageId === s.fee!.quote!.passageId && f.quote.includes(s.fee!.quote!.quote));
  const vatThen = s?.vat.quote && proposal.vat.find((v) => v.passageId === s.vat.quote!.passageId && v.basis === s.vat.basis);
  // Only what was confirmed before is chosen, and a client who is the only one.
  const now: Four = {
    party: presetClientParty(s?.clientPartyId, proposal.clientParties),
    fee: s ? (feeThen ? feeId(feeThen) : s.fee ? null : NONE) : null,
    vat: s ? (vatThen ? vatId(vatThen) : s.vat.basis === 'not_stated' ? NONE : null) : null,
    pay: s ? (proposal.paymentPeriods.find((p) => p.fact.key === s.payment?.fact.key)?.fact.id ?? (s.payment ? null : NONE)) : null,
  };
  const form = useWrittenOver<Four>('contractTerms', 'four', s?.version ?? 0, now, {
    party: { label: w.client, said: proposal.clientParties.find((p) => p.id === now.party)?.name ?? null },
    fee: { label: w.fee, said: s?.fee ? sumWords(locale, s.fee.minor, s.fee.digits, s.fee.currency) : null },
    vat: { label: w.vat, said: s ? w.vatIs[s.vat.basis] : null },
    pay: { label: w.paid, said: s?.payment?.daysToPay ? daysWords(locale, s.payment.daysToPay, s.payment.unit) : null },
  });
  // One chosen earlier may be gone from the contract since: then it waits to be chosen again.
  const there = (id: string | null, ids: readonly string[]) => (id === NONE || (id && ids.includes(id)) ? id : null);
  const chosen: Four = {
    party: there(form.draft.party, proposal.clientParties.map((p) => p.id)),
    fee: there(form.draft.fee, proposal.fees.map(feeId)),
    vat: there(form.draft.vat, proposal.vat.map(vatId)),
    pay: there(form.draft.pay, proposal.paymentPeriods.map((p) => p.fact.id)),
  };
  const { party, fee, vat, pay } = chosen;
  // Where more than one file gives them, each says which: two files can have a clause of the same number.
  const files = new Set([...proposal.fees, ...proposal.vat, ...proposal.paymentPeriods.flatMap((p) => p.quotes.slice(0, 1))].map((f) => f.documentTitle));
  const said = (quote: string, clause: string | null, title: string) => {
    const annex = clausePlace(locale, null, title) !== null;
    const place = [clausePlace(locale, clause, title), files.size > 1 && !annex ? isolate(title) : null].filter(Boolean).join(' · ');
    return (
      <View style={{ gap: 2 }}>
        {/* The marks are the quote's own, so they stand at its ends whichever way the page reads. */}
        <Words as="small" tone="mute" record="whole">
          {inMarks(quote)}
        </Words>
        {place ? (
          <Words as="small" tone="mute">
            {place}
          </Words>
        ) : null}
      </View>
    );
  };
  const part = (key: keyof Four, title: string, none: string | null, choices: Omit<Parameters<typeof Choices<string>>[0], 'label' | 'chosen' | 'onChoose'>) => (
    <View style={{ gap: 8 }}>
      <Words as="name" heading={3}>
        {title}
      </Words>
      {none ? (
        <Words as="note" tone="mute">
          {none}
        </Words>
      ) : null}
      {choices.choices.length ? <Choices {...choices} label={title} chosen={chosen[key]} onChoose={(id) => form.set({ [key]: id })} /> : null}
      {form.under(key)}
    </View>
  );
  const send = () => {
    const f = proposal.fees.find((x) => feeId(x) === fee);
    const v = proposal.vat.find((x) => vatId(x) === vat);
    confirm({
      projectId: project!.id,
      // Nothing was confirmed when it was opened: where something is now, the server says so.
      ...(form.version ? { version: form.version } : {}),
      clientPartyId: party!,
      fee: f ? { passageId: f.passageId, quote: f.quote, amount: f.amount, currency: f.currency } : null,
      vat: v ? { basis: v.basis, passageId: v.passageId, quote: v.quote } : { basis: 'not_stated' },
      payFactId: pay !== NONE ? pay : null,
    }, form.failed, form.done);
  };
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={titleOf(locale, setup)}
      foot={
        <>
          <Go waiting={isPending} notYet={party && fee && vat && pay ? null : w.needsAll} onPress={send}>
            {w.confirm}
          </Go>
          {error ? <NotSaved error={error} why={form.why ?? refusal(error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 28 }}>
        <Brought of={form} changed={form.clashes.length > 0} />
        {part('party', w.client, proposal.clientParties.length ? null : c.noClient, { choices: proposal.clientParties.map((p) => ({ id: p.id, words: p.name })) })}
        {part('fee', w.fee, proposal.fees.length ? null : c.noFee, {
          choices: [...once(proposal.fees, feeId).map((f) => ({ id: feeId(f), words: moneyWords(locale, f.amount, f.currency), note: said(f.quote, f.clause, f.documentTitle) })), { id: NONE, words: c.feeNone }],
        })}
        {part('vat', w.vat, null, {
          choices: [...once(proposal.vat, vatId).map((v) => ({ id: vatId(v), words: c.vatBasis[v.basis], note: said(v.quote, v.clause, v.documentTitle) })), { id: NONE, words: c.vatNotStated }],
        })}
        {part('pay', w.paid, proposal.paymentPeriods.length ? null : c.noPayment, {
          choices: [
            ...proposal.paymentPeriods.map((p) => ({ id: p.fact.id, words: p.unit ? daysWords(locale, p.daysToPay, p.unit) : m.payment.problems.payment_period_unclear, note: p.quotes[0] ? said(p.quotes[0].quote, p.clause, p.quotes[0].documentTitle) : p.fact.label })),
            { id: NONE, words: c.paymentNone },
          ],
        })}
      </View>
    </Panel>
  );
}

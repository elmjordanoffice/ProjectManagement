/**
 * What a payment request rests on (docs/living-plans.md 4.5): the client, the fee, value added tax and the days to pay. Code
 * finds each in the contract with its sentence; the project manager confirms them. Where the contract gives one of each they
 * are confirmed together; where it gives more, each is chosen, and nothing is chosen for them. What it doesn't give, or what
 * a project with no contract here has, they write themselves, and the page says so.
 */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { AppRouterInputs } from '@almodeer/server/router';
import { currencyDigits, minorToDecimal } from '@almodeer/domain';
import { clausePlace, contractPageWords, formatDate, formatMoneyMinor, inMarks, interpolate, isolate, personName, pluralise, type Locale } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { Act, Acts, Choices, Done, Field, Go, Loading, NotLoaded, NotSaved, Panel, Second, useLook, useTell, Words } from '../kit';
import { useProjectCurrency } from '../knowledge/cost';
import { westernDigits } from '../lib/dates';
import { useTRPC } from '../lib/trpc';
import { presetClientParty } from '../living/contract';
import type { ContractProposal, ContractSetup } from '../living/data';
import { moneyWords } from '../living/words';
import { typedMinor, typedOf } from '../money/budget/typed';
import { FromChange, useSignedChange, type SignedChange } from '../registers/scope/change/carry';
import { useWrittenOver } from '../registers/Stands';
import { useSession } from '../state/session';
import { citedAt, Clause, type ClauseAt } from './clauses';
import { Pairs } from './Pairs';
import { Ask, useRefusal } from './RulePanel';
import { useRefreshContract } from './useContract';

type Counted = 'calendar_days' | 'working_days';

const daysWords = (locale: Locale, days: number, unit: Counted | null): string => {
  const w = contractPageWords(locale).before;
  return pluralise(locale, unit === 'working_days' ? w.workingDays : w.days, days);
};

const foundAt = (f: { passageId: string; clause: string | null; documentTitle: string; quote: string }, documentIdOf: (passageId: string) => string | null): ClauseAt | null => {
  const documentId = documentIdOf(f.passageId);
  return documentId ? { documentId, passageId: f.passageId, documentTitle: f.documentTitle, clause: f.clause, quote: f.quote } : null;
};

type Confirming = AppRouterInputs['contract']['confirm'];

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

/** What the contract gives of the days to pay: a term that somebody confirmed, or a sentence that says them and is none yet. */
type Paid = { id: string; days: number; unit: Counted | null; quote: string | null; clause: string | null; documentTitle: string; label: string; at: ClauseAt | null; send: Pick<Confirming, 'payFactId' | 'payWords'> };
const paidIn = (p: ContractProposal, documentIdOf: (passageId: string) => string | null = () => null): Paid[] => [
  ...p.paymentPeriods.map(({ fact, daysToPay, unit, clause, quotes: [q] }) => ({ id: fact.id, days: daysToPay, unit, quote: q?.quote ?? null, clause, documentTitle: q?.documentTitle ?? '', label: fact.label, at: q ? citedAt(q) : null, send: { payFactId: fact.id } })),
  ...p.paymentWords.map((q) => ({ ...q, id: `${q.passageId} ${q.quote}`, label: q.quote, at: foundAt(q, documentIdOf), send: { payFactId: null, payWords: { passageId: q.passageId, quote: q.quote } } })),
];

/** The four that the contract gives one of each, ready to confirm in one press. */
function oneOfEach(projectId: string, p: ContractProposal | null): Confirming | null {
  const [party, fee, vat, pay] = [p?.clientParties, p?.fees, p?.vat, p && paidIn(p)].map((of) => (of?.length === 1 ? of[0]! : null)) as [ContractProposal['clientParties'][number] | null, ContractProposal['fees'][number] | null, ContractProposal['vat'][number] | null, Paid | null];
  if (!party || !fee || !vat || !pay || pay.unit === null) return null;
  return {
    projectId,
    clientPartyId: party.id,
    fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency },
    vat: { basis: vat.basis, passageId: vat.passageId, quote: vat.quote },
    ...pay.send,
  };
}

/** Whose word stands behind what has no clause, and the day they gave it. */
function writtenBy(locale: Locale, { by, on }: { by: string | null; on: string }): string {
  const w = contractPageWords(locale).before.write;
  const date = formatDate(locale, on, 'medium');
  return by ? interpolate(w.by, { name: personName(locale, by), date }) : interpolate(w.byNobody, { date });
}

/** The four, as the contract gives them or as they were confirmed. */
export function BeforePayment({ setup, proposal, noFile, readOnly, documentIdOf, onChoose }: { setup: ContractSetup; proposal: ContractProposal | null; /** The contract itself isn't here, so nothing was looked for in it. */ noFile: boolean; readOnly: boolean; documentIdOf: (passageId: string) => string | null; onChoose: () => void }) {
  const { locale } = useLook();
  const w = contractPageWords(locale).before;
  const refusal = useRefusal();
  const { project } = useSession();
  const { confirm, isPending, error } = useConfirm();
  const s = setup.setup;
  const one = oneOfEach(project?.id ?? '', proposal);
  const missing = noFile ? w.unknown : w.notFound;
  const found = (n: number | undefined) => (n ? pluralise(locale, w.toChoose, n) : missing);
  const paid = proposal ? paidIn(proposal, documentIdOf) : [];
  const none = !proposal?.fees.length && !proposal?.vat.length && !paid.length;
  const fee = s ? null : proposal?.fees.length === 1 ? proposal.fees[0]! : null;
  const vat = s ? null : proposal?.vat.length === 1 ? proposal.vat[0]! : null;
  const pay = s ? null : paid.length === 1 ? paid[0]! : null;
  const quoted = (q: Parameters<typeof citedAt>[0] | null | undefined) => <Clause at={q ? citedAt(q) : null} />;
  const quiet = (words: string) => <Words tone="mute" weight="400">{words}</Words>;
  const check = (
    <Words as="note" tone="mute">
      {w.check}
    </Words>
  );
  const vatSaid = (basis: keyof typeof w.vatIs) => (basis === 'not_stated' && noFile ? w.unknown : w.vatIs[basis]);
  const written = !!s && ((s.fee && !s.fee.quote) || (s.vat.basis !== 'not_stated' && !s.vat.quote) || (s.payment && s.payment.daysToPay !== null && !s.payment.quote));
  const rows = [
    {
      label: w.client,
      value: s ? isolate(setup.clientParties.find((p) => p.id === s.clientPartyId)?.name ?? missing) : setup.clientParties.length === 1 ? isolate(setup.clientParties[0]!.name) : quiet(found(setup.clientParties.length)),
    },
    {
      label: w.fee,
      value: s ? (
        s.fee ? (
          <>
            {formatMoneyMinor(locale, s.fee.minor, s.fee.digits, s.fee.currency)}
            {quoted(s.fee.quote)}
          </>
        ) : (
          quiet(missing)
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
          {vatSaid(s.vat.basis)}
          {quoted(s.vat.quote)}
        </>
      ) : vat ? (
        <>
          {w.vatIs[vat.basis]}
          <Clause at={foundAt(vat, documentIdOf)} />
        </>
      ) : (
        quiet(proposal && proposal.vat.length === 0 ? vatSaid('not_stated') : found(proposal?.vat.length))
      ),
    },
    {
      label: w.paid,
      value:
        s?.payment && s.payment.daysToPay !== null ? (
          <>
            {daysWords(locale, s.payment.daysToPay, s.payment.unit)}
            {quoted(s.payment.quote)}
          </>
        ) : pay ? (
          <>
            {daysWords(locale, pay.days, pay.unit)}
            <Clause at={pay.at} />
          </>
        ) : (
          quiet(s ? missing : found(paid.length))
        ),
      under: s?.payment && s.payment.state !== 'current' ? check : undefined,
    },
  ];
  return (
    <View>
      <View style={{ marginTop: 8 }}>
        <Pairs of={rows} />
      </View>
      {s && written ? (
        <Words as="note" tone="mute" style={{ marginTop: 10 }}>
          {writtenBy(locale, s.confirmed)}
        </Words>
      ) : null}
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
              {none ? w.write.start : w.choose}
            </Second>
          </Acts>
        )}
        {error ? <NotSaved error={error} why={refusal(error)} /> : null}
      </View>
    </View>
  );
}

const NONE = 'none';
/** Written by the person, where no clause gives it. */
const OWN = 'own';
type Basis = ContractProposal['vat'][number]['basis'];
const BASES: readonly Basis[] = ['excluded', 'included'];
const COUNTS: readonly Counted[] = ['calendar_days', 'working_days'];
const ownBasis = (basis: Basis) => `${OWN}:${basis}`;
/** What is chosen of each, null while it waits, and what is written where the choice is their own. */
type Four = { party: string | null; fee: string | null; amount: string; currency: string; vat: string | null; pay: string | null; days: string; counted: Counted | null };
/** What tells one found in the contract from another, whatever else is found later. */
const feeId = (f: ContractProposal['fees'][number]) => [f.passageId, f.quote, f.amount, f.currency].join(' ');
const vatId = (v: ContractProposal['vat'][number]) => [v.passageId, v.basis, v.quote].join(' ');
/** A sentence that says one sum twice offers it once. */
const once = <T,>(all: readonly T[], idOf: (one: T) => string): T[] => all.filter((one, i) => all.findIndex((x) => idOf(x) === idOf(one)) === i);

/** The panel is named as the page names what it opens from. */
const titleOf = (locale: Locale, { setup }: ContractSetup): string => contractPageWords(locale).before[setup ? 'titleOnce' : 'title'];

/** Each of the four chosen from every candidate the contract gives, with its own sentence. */
export function SetupPanel({ setup, noFile, change, onClose }: { setup: ContractSetup; noFile: boolean; /** The signed change that gives another fee, where it was opened from one. */ change: string | null; onClose: () => void }) {
  const { m, locale } = useLook();
  const trpc = useTRPC();
  const { project } = useSession();
  const proposal = useQuery(trpc.contract.propose.queryOptions({ projectId: project?.id ?? '' }, { enabled: !!project }));
  const signed = useSignedChange(change, 'fee');
  if (proposal.data && !signed.coming) return <Choosing setup={setup} proposal={proposal.data} noFile={noFile} change={signed.change} onClose={onClose} />;
  return (
    <Panel open fills onClose={onClose} title={titleOf(locale, setup)}>
      {proposal.isError ? <NotLoaded error={proposal.error} onRetry={() => void proposal.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 4 }]} />}
      {proposal.isError ? null : <Words hidden>{m.common.loading}</Words>}
    </Panel>
  );
}

function Choosing({ setup, proposal, noFile, change, onClose }: { setup: ContractSetup; proposal: ContractProposal; noFile: boolean; change: SignedChange | null; onClose: () => void }) {
  const { m, locale } = useLook();
  const c = m.contractSetup;
  const w = contractPageWords(locale).before;
  const refusal = useRefusal();
  const { project } = useSession();
  const usual = useProjectCurrency();
  const { confirm, isPending, error } = useConfirm(onClose);
  const s = setup.setup;
  const feeThen = s?.fee?.quote && proposal.fees.find((f) => f.passageId === s.fee!.quote!.passageId && f.quote.includes(s.fee!.quote!.quote));
  const vatThen = s?.vat.quote && proposal.vat.find((v) => v.passageId === s.vat.quote!.passageId && v.basis === s.vat.basis);
  // Only what was confirmed before is chosen, and a client who is the only one.
  const paid = paidIn(proposal);
  const now: Four = {
    party: presetClientParty(s?.clientPartyId, proposal.clientParties),
    fee: s ? (feeThen ? feeId(feeThen) : !s.fee ? NONE : s.fee.quote ? null : OWN) : null,
    amount: s?.fee && !s.fee.quote ? typedOf(s.fee.minor, s.fee.digits) : '',
    currency: s?.fee && !s.fee.quote ? s.fee.currency : usual,
    vat: s ? (vatThen ? vatId(vatThen) : s.vat.basis === 'not_stated' ? NONE : s.vat.quote ? null : ownBasis(s.vat.basis)) : null,
    pay: s ? (proposal.paymentPeriods.find((p) => p.fact.key === s.payment?.fact.key)?.fact.id ?? (s.payment ? null : NONE)) : null,
    days: '',
    counted: s?.payment?.unit ?? null,
  };
  const form = useWrittenOver<Four>('contractTerms', 'four', s?.version ?? 0, now, {
    party: { label: w.client, said: proposal.clientParties.find((p) => p.id === now.party)?.name ?? null },
    fee: { label: w.fee, said: s?.fee ? formatMoneyMinor(locale, s.fee.minor, s.fee.digits, s.fee.currency) : null },
    vat: { label: w.vat, said: s ? w.vatIs[s.vat.basis] : null },
    pay: { label: w.paid, said: s?.payment?.daysToPay ? daysWords(locale, s.payment.daysToPay, s.payment.unit) : null },
    amount: { label: w.write.sum, said: now.amount || null },
    currency: { label: w.write.currency, said: now.currency },
    days: { label: w.write.many, said: null },
    counted: { label: w.write.counted, said: now.counted ? w.write.count[now.counted] : null },
  });
  // A basis that the contract gives is chosen with its sentence, and not over again without it.
  const bases = BASES.filter((basis) => !proposal.vat.some((v) => v.basis === basis));
  // One chosen earlier may be gone from the contract since: then it waits to be chosen again.
  const there = (id: string | null, ids: readonly string[]) => (id === NONE || (id && ids.includes(id)) ? id : null);
  const chosen = {
    party: there(form.draft.party, proposal.clientParties.map((p) => p.id)),
    fee: there(form.draft.fee, [OWN, ...proposal.fees.map(feeId)]),
    vat: there(form.draft.vat, [...bases.map(ownBasis), ...proposal.vat.map(vatId)]),
    pay: there(form.draft.pay, [OWN, ...paid.map((p) => p.id)]),
  };
  const { party, fee, vat, pay } = chosen;
  const { amount, counted } = form.draft;
  const currency = form.draft.currency.trim().toUpperCase();
  const known = /^[A-Z]{3}$/.test(currency);
  const minor = known ? typedMinor(amount, currencyDigits(currency)) : null;
  const typedDays = /^\d{1,4}$/.test(westernDigits(form.draft.days.trim())) ? Number(westernDigits(form.draft.days.trim())) : 0;
  const term = paid.find((p) => p.id === pay);
  // Its own words say which days count, or the person does.
  const asksCount = pay === OWN || (!!term && term.unit === null);
  const waitsFor =
    !(party && fee && vat && pay) ? w.needsAll
    : fee === OWN && !known ? w.write.needsCurrency
    : fee === OWN && !(minor !== null && minor > 0n) ? w.write.needsSum
    : pay === OWN && !(typedDays >= 1 && typedDays <= 3650) ? w.write.needsDays
    : asksCount && !counted ? w.write.needsCounted
    : null;
  // Where more than one file gives them, each says which: two files can have a clause of the same number.
  const files = new Set([...proposal.fees, ...proposal.vat, ...paid.filter((p) => p.quote)].map((f) => f.documentTitle));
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
  const part = (key: keyof typeof chosen, title: string, none: string | null, choices: Omit<Parameters<typeof Choices<string>>[0], 'label' | 'chosen' | 'onChoose'>, own?: ReactNode) => (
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
      {own}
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
      fee:
        f ? { passageId: f.passageId, quote: f.quote, amount: f.amount, currency: f.currency }
        : fee === OWN && minor !== null ? { amount: minorToDecimal(minor, currencyDigits(currency)), currency }
        : null,
      vat: v ? { basis: v.basis, passageId: v.passageId, quote: v.quote } : { basis: bases.find((basis) => ownBasis(basis) === vat) ?? 'not_stated' },
      ...(term?.send ?? { payFactId: null }),
      ...(pay === OWN ? { payDays: typedDays } : {}),
      ...(asksCount && counted ? { payUnit: counted } : {}),
      ...(change ? { changeId: change.id } : {}),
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
          <Go waiting={isPending} notYet={waitsFor} onPress={send}>
            {s ? w.save : w.confirm}
          </Go>
          {error ? <NotSaved error={error} why={form.why ?? refusal(error)} /> : null}
        </>
      }
    >
      <View style={{ gap: 28 }}>
        <FromChange change={change} />
        <Brought of={form} changed={form.clashes.length > 0} />
        {part('party', w.client, proposal.clientParties.length ? null : c.noClient, { choices: proposal.clientParties.map((p) => ({ id: p.id, words: p.name })) })}
        {part('fee', w.fee, proposal.fees.length || noFile ? null : c.noFee, {
          choices: [...once(proposal.fees, feeId).map((f) => ({ id: feeId(f), words: moneyWords(locale, f.amount, f.currency), note: said(f.quote, f.clause, f.documentTitle) })), { id: OWN, words: w.write.fee }, { id: NONE, words: proposal.fees.length ? c.feeNone : w.write.noFee }],
        }, fee === OWN ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8 }}>
            <View style={{ flexGrow: 2, flexBasis: 180 }}>
              <Field kind="number" label={w.write.sum} value={amount} onChange={(next) => form.set({ amount: next })} />
              {form.under('amount')}
            </View>
            <View style={{ flexGrow: 1, flexBasis: 120 }}>
              <Field label={w.write.currency} help={w.write.currencyHelp} value={form.draft.currency} onChange={(next) => form.set({ currency: next.slice(0, 3) })} />
              {form.under('currency')}
            </View>
          </View>
        ) : null)}
        {part('vat', w.vat, null, {
          choices: [...once(proposal.vat, vatId).map((v) => ({ id: vatId(v), words: c.vatBasis[v.basis], note: said(v.quote, v.clause, v.documentTitle) })), ...bases.map((basis) => ({ id: ownBasis(basis), words: c.vatBasis[basis] })), { id: NONE, words: noFile ? w.write.vatNone : c.vatNotStated }],
        })}
        {part('pay', w.paid, paid.length || noFile ? null : c.noPayment, {
          choices: [
            ...paid.map((p) => ({ id: p.id, words: daysWords(locale, p.days, p.unit), note: p.quote ? said(p.quote, p.clause, p.documentTitle) : p.label })),
            { id: OWN, words: w.write.days },
            { id: NONE, words: paid.length ? c.paymentNone : w.write.noDays },
          ],
        }, asksCount ? (
          <View style={{ gap: 14, marginTop: 8 }}>
            {pay === OWN ? <Field kind="number" label={w.write.many} value={form.draft.days} onChange={(next) => form.set({ days: next })} /> : null}
            <View>
              <Ask label={w.write.counted} answers={COUNTS.map((id) => ({ id, words: w.write.count[id] }))} chosen={counted} onAnswer={(id) => form.set({ counted: id })} />
              {form.under('counted')}
            </View>
          </View>
        ) : null)}
      </View>
    </Panel>
  );
}

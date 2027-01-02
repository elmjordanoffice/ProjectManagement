/** One fact on the page of facts: beside the words it was read from while nobody has checked it, and in one line after that. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { byHandWords, contractPaperWords, factSaid, factsPageWords, formatDate, gaveWaySaid, handSaid, interpolate, isolate, type FactSaid } from '@almodeer/i18n';
import { Act, Done, Menu, NotSaved, QuietWay, Quote, Second, Tool, useLook, usePage, Words } from '../../kit';
import { fieldRows } from '../../screens/reading/fields';
import { Icon } from '../../ui';
import { DotsThreeIcon, WarningIcon } from '../../ui/icons';
import { wordsOf } from '../paper/beside';
import { Clause, citedAt, clauseHref } from '../clauses';
import { TwoDays, useOtherDay, type SaysDate } from '../OpenDates';
import { quotedIn } from '../quoted';
import type { OpenDate } from '../written';
import { asItem } from './FactPanels';
import { waitsForItsDay } from './byKind';
import type { Fact, Facts } from './useFacts';
import { wasRead } from './wasRead';

export interface FactRowOf {
  fact: Fact;
  today: string;
  facts: Facts;
  readOnly: boolean;
  /** The figures that its day is written in, where they can be read two ways, and how that is said. */
  figures: OpenDate | null;
  says: SaysDate | null;
  /** What was said of it on this visit, which can be taken back where it stands. */
  now: string | null;
  /** Takes back what was said of it on this visit. */
  onBack: () => void;
  onConfirm: () => void;
  onReopen: () => void;
  onChange: () => void;
  onLeave: () => void;
}

const useSaid = (fact: Fact, today: string): FactSaid => factSaid(useLook().locale, today, wordsOf(fact, [], false));

/** The fact in the app's own words: what stands first in ink, what it is after it. */
function Said({ of, quiet = false }: { of: FactSaid; quiet?: boolean }) {
  return of.own ? (
    <Words weight={quiet ? '500' : '600'} record="whole" tone={quiet ? 'mute' : 'ink'}>
      {of.value}
    </Words>
  ) : (
    <Words tone="mute" balance={false}>
      <Words weight="600" tone={quiet ? 'mute' : 'ink'}>
        {of.value}
      </Words>
      {of.rest ? ` ${of.rest}` : null}
    </Words>
  );
}

/** What else was read with it, where its first line hasn't said it: whose it is, what it must contain, when it falls due. */
function useMore(fact: Fact, said: FactSaid): string[] {
  const { locale, m } = useLook();
  const { owes } = contractPaperWords(locale).fact;
  const line = [said.value, said.rest, said.under].join(' ');
  const owed = (fact.fields as { owedBy?: keyof typeof owes | null }).owedBy;
  const rows = fieldRows(m, locale, asItem(fact)).filter((r) => r.text && !line.includes(r.value) && r.key !== 'rateBase');
  return [...(owed ? [owes[owed]] : []), ...(said.under ? [said.under] : []), ...rows.map((r) => isolate(r.value))];
}

function useWays({ fact, readOnly, onChange, onLeave, onReopen }: FactRowOf, name: string): ReactNode {
  const { locale } = useLook();
  const w = factsPageWords(locale);
  const { change, not, notFile } = contractPaperWords(locale).fact;
  const byHand = fact.origin === 'manual';
  const c = fact.citations[0];
  const open = fact.reviewStatus === 'proposed';
  const read = c ? [{ words: w.read, href: clauseHref(citedAt(c)) }] : [];
  const says = readOnly ? [] : [{ words: change, onPress: onChange }, { words: byHand ? byHandWords(locale).away : !c || c.documentKind === 'contract' ? not : notFile, onPress: onLeave }, ...(open || byHand ? [] : [{ words: w.look, onPress: onReopen }])];
  if (!read.length && !says.length) return null;
  return (
    <Menu
      label={interpolate(w.more, { fact: name })}
      button={({ opens, onPress }) => <Tool icon={DotsThreeIcon} label={interpolate(w.more, { fact: name })} opens={opens} onPress={onPress} />}
      groups={[says, read].filter((g) => g.length)}
    />
  );
}

/** A fact that waits: what was read, the file's own words beside it, and the two ways on. */
export function OpenFact(of: FactRowOf) {
  const { fact, today, facts, readOnly, figures, says, onConfirm } = of;
  const { c, layout, locale, scale } = useLook();
  const { width } = usePage();
  const w = factsPageWords(locale);
  const paper = contractPaperWords(locale);
  const said = useSaid(fact, today);
  const more = useMore(fact, said);
  const name = [said.value, said.rest].filter(Boolean).join(' ');
  const ways = useWays(of, name);
  const cited = fact.citations[0];
  const beside = width >= 760 && scale < 1.5;
  const quote = cited ? <Quote of={quotedIn(cited.passageText, cited.quote, cited.language, layout === 'phone' ? 70 : 110)} /> : null;
  const waits = waitsForItsDay(fact);
  const other = useOtherDay(figures, today, readOnly ? null : says);
  // Nothing is confirmed whose day nobody has said. Its two days stand under its words.
  const confirm = readOnly || waits ? null : fact.needsConfirmation ? (
    <Second small waiting={facts.busy.includes(fact.id)} landing={`fact:${fact.id}`} onPress={onConfirm}>
      {paper.fact.confirm}
    </Second>
  ) : (
    <Act small waiting={facts.busy.includes(fact.id)} landing={`fact:${fact.id}`} said={interpolate(w.confirm, { fact: name })} onPress={onConfirm}>
      {paper.fact.confirm}
    </Act>
  );
  return (
    <View style={{ paddingVertical: 16, gap: 10 }}>
      <View style={beside ? { flexDirection: 'row', columnGap: 32 } : { gap: 8 }}>
        <View style={[{ gap: 4 }, beside ? { flex: 5, minWidth: 0 } : null]}>
          <Said of={said} />
          {more.map((line) => (
            <Words key={line} as="note" tone="mute" record={said.own ? undefined : 'whole'}>
              {line}
            </Words>
          ))}
          {fact.origin === 'answered' ? (
            <Words as="note" tone="mute">
              {paper.fact.answer}
            </Words>
          ) : null}
          {fact.sameAs ? (
            <Words as="note" weight="500">
              {byHandWords(locale).again}
            </Words>
          ) : null}
          {fact.needsConfirmation ? (
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <View style={{ paddingTop: 2 }}>
                <Icon icon={WarningIcon} size={16} color={c.ink} />
              </View>
              <Words as="note" weight="500" style={{ flexShrink: 1 }}>
                {paper.fact.look[fact.needsConfirmation]}
              </Words>
            </View>
          ) : null}
        </View>
        <View style={beside ? { flex: 6, minWidth: 0 } : null}>
          {quote}
          {cited ? (
            <Words>
              <Clause first at={citedAt(cited)} />
              {other ? <> {<QuietWay {...other} />}</> : null}
            </Words>
          ) : null}
          {waits && figures && says && !readOnly ? (
            <View style={{ marginTop: 12 }}>
              <TwoDays of={figures} today={today} says={says} />
            </View>
          ) : null}
        </View>
        {beside ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: -10, width: 128 * scale, justifyContent: 'flex-end' }}>
            {confirm}
            {ways}
          </View>
        ) : null}
      </View>
      {beside ? null : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {confirm ?? <View />}
          {ways}
        </View>
      )}
      {facts.failed?.id === fact.id ? <NotSaved error={facts.failed.error} why={facts.elsewhere ? paper.elsewhere : undefined} /> : null}
    </View>
  );
}

/** A fact somebody has checked, with its clause and the day. Said on this visit, it can be taken back where it stands. */
export function KeptFact(of: FactRowOf) {
  const { fact, today, now, facts, readOnly, onReopen, onBack } = of;
  const { layout, locale, m } = useLook();
  const w = factsPageWords(locale);
  const paper = contractPaperWords(locale);
  const said = useSaid(fact, today);
  const name = [said.value, said.rest].filter(Boolean).join(' ');
  const ways = useWays(of, name);
  const left = fact.reviewStatus === 'rejected';
  const cited = fact.citations[0];
  const reason = left && fact.rejectionReason ? m.review.rejectReasons[fact.rejectionReason as keyof typeof m.review.rejectReasons] : null;
  const changed = !now && fact.reviewStatus === 'corrected' && fact.reviewedOn ? interpolate(paper.fact.changed, { date: formatDate(locale, fact.reviewedOn, 'medium') }) : null;
  const under = [fact.gaveWayTo ? gaveWaySaid(locale, today, fact.gaveWayTo) : null, reason, fact.added ? handSaid(locale, fact.added) : null, changed, wasRead(m, locale, fact), fact.note ? isolate(fact.note) : null].filter(Boolean);
  const end = now ? (
    <Done words={now} landing={`fact:${fact.id}`} {...(readOnly ? {} : { undo: onBack })} />
  ) : left ? (
    readOnly ? null : (
      <Act small waiting={facts.busy.includes(fact.id)} landing={`fact:${fact.id}`} said={interpolate(w.left.backSaid, { fact: name })} onPress={onReopen}>
        {w.left.back}
      </Act>
    )
  ) : (
    ways
  );
  return (
    <View style={{ paddingVertical: 8, minHeight: 56, justifyContent: 'center' }}>
      <View style={layout === 'phone' && (now || left) ? { gap: 2 } : { flexDirection: 'row', alignItems: 'center', columnGap: 16 }}>
        <View style={{ flexShrink: 1, flexGrow: 1, minWidth: 0, gap: 2 }}>
          <Words tone="mute" balance={false}>
            <Said of={said} quiet={left || !!fact.gaveWayTo} />
            {cited ? <Clause at={citedAt(cited)} /> : null}
          </Words>
          {under.length ? (
            <Words as="note" tone="mute">
              {under.join(' · ')}
            </Words>
          ) : null}
        </View>
        {end}
      </View>
      {facts.failed?.id === fact.id ? <NotSaved error={facts.failed.error} why={facts.elsewhere ? paper.elsewhere : undefined} /> : null}
    </View>
  );
}

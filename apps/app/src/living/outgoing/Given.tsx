/**
 * Beside the sheet once it is approved: giving it to the client, then what is known of it since. The app sends nothing
 * itself, so a person downloads it or copies its words, and says that they sent it. After that come the invoice and the
 * payment, each on the day a person says.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { dayNumber } from '@almodeer/charts';
import { addCalendarDays } from '@almodeer/domain';
import { interpolate, outgoingPageWords, partsWords, personName, pluralise, slipDay, whoReads, type Locale } from '@almodeer/i18n';
import { Act, Acts, Go, NotSaved, Second, useCopy, useLanding, useLook, useTell, Words, type TextNode } from '../../kit';
import { EventPanel } from '../../contract/EventPanel';
import { PayTerm } from '../../drawings';
import { usePlace } from '../../kit/parts/landing';
import { PAGE_HREF } from '../../shell/nav';
import { useSession } from '../../state/session';
import type { ManagerPage } from '../data';
import { DayPanel, SentPanel, type HowSent } from './DayPanels';
import { ForClient } from './ForClient';
import { Unrequested } from './Unrequested';
import type { RecordedDay, SignedCopy, Steps } from './useOutgoingPage';

interface GivenProps {
  page: ManagerPage;
  steps: Steps;
  /** The language the sheet is shown in, which its words are copied in. */
  language: Locale;
  manager: string | null;
  signed: SignedCopy;
  readOnly: boolean;
  /** It was downloaded or its words were copied, so the next thing is to say it went. */
  taken: boolean;
  onTaken: () => void;
  onDownload: () => void;
}

/** Something under it changed after it was approved, so the server lets it go no further. */
export const isStale = (page: ManagerPage) => page.status === 'approved' && !page.actions.export;

function Block({ title, children, first = false, size = 'name', late = false, place }: { title: string; children?: ReactNode; first?: boolean; size?: 'name' | 'body'; late?: boolean; /** The key `useLanding` finds it by. */ place?: string }) {
  const node = usePlace<TextNode>(place);
  return (
    <View style={{ marginTop: first ? 0 : 28 }}>
      <Words as={size} weight="600" heading={first ? 2 : 3} landing ref={node} tone={late ? 'lateInk' : 'ink'}>
        {title}
      </Words>
      {children}
    </View>
  );
}

const Note = ({ children }: { children: string }) => (
  <Words as="note" tone="mute">
    {children}
  </Words>
);

/** Its file and its words, to take along. The first of them is orange until one has been taken. */
function Take({ go, steps: { text, why }, language, onTaken, onDownload }: { go: boolean } & Pick<GivenProps, 'steps' | 'language' | 'onTaken' | 'onDownload'>) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale).give;
  const { copy, byHand } = useCopy();
  const [copied, setCopied] = useState(false);
  return (
    <View style={{ marginTop: 10, gap: 8 }}>
      <Acts>
        {go ? (
          <Go landing="download" onPress={onDownload}>
            {w.download}
          </Go>
        ) : (
          <Act landing="download" onPress={onDownload}>
            {w.download}
          </Act>
        )}
        <Act
          landing="copy"
          onPress={() =>
            void copy(text.mutateAsync(language), w.copied).then(
              (ok) => {
                setCopied(ok);
                if (ok) onTaken();
              },
              () => undefined,
            )
          }
        >
          {copied ? w.copied : w.copy}
        </Act>
      </Acts>
      {byHand}
      {text.error ? <NotSaved error={text.error} why={why(text.error)} /> : null}
    </View>
  );
}

export function Given(props: GivenProps) {
  const { page, steps, manager, readOnly } = props;
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  if (page.status === 'cancelled')
    return (
      <Block first title={w.cancelled.title}>
        <Instead page={page} manager={manager} readOnly={readOnly} />
      </Block>
    );
  if (isStale(page))
    return (
      <Block first title={w.give.stale.title}>
        <Note>{page.actions.reopen ? w.give.stale.body : w.give.stale.bodyOther}</Note>
        {page.actions.reopen && !readOnly ? (
          <View style={{ marginTop: 12 }}>
            <Go waiting={steps.reopen.isPending} onPress={() => steps.reopen.mutate(undefined, { onSuccess: () => tell(w.told.reopened) })}>
              {w.give.stale.go}
            </Go>
            {steps.reopen.error ? <NotSaved error={steps.reopen.error} why={steps.why(steps.reopen.error)} /> : null}
          </View>
        ) : null}
      </Block>
    );
  return (
    <>
      {/* "Reopen" is in the page's menu. */}
      {steps.reopen.error ? <NotSaved error={steps.reopen.error} why={steps.why(steps.reopen.error)} /> : null}
      {page.status === 'approved' ? <ToGive {...props} manager={manager} /> : <Has {...props} />}
    </>
  );
}

/** What stands in the place of a cancelled request, or the way to a new one. */
function Instead({ page, manager, readOnly }: Pick<GivenProps, 'page' | 'manager' | 'readOnly'>) {
  const { locale } = useLook();
  const { cancelled, none } = outgoingPageWords(locale);
  const router = useRouter();
  const { projectRole } = useSession();
  // A day given by hand is given again with what was written then, and stays open for its answer.
  const [event, setEvent] = useState<NonNullable<NonNullable<ManagerPage['instead']>['event']> | null>(null);
  const isManager = projectRole === 'manager';
  const at = (id: string) => `${PAGE_HREF.documents}/outgoing/${id}`;
  const { request, delivery, event: day } = page.instead ?? { request: null, delivery: null, event: null };
  const number = { number: String(request?.sequence ?? '') };
  return (
    <>
      <Note>{request ? interpolate(cancelled.replaced, number) : cancelled.body}</Note>
      <View style={{ marginTop: 14 }}>
        {request ? (
          <Acts>
            <Act href={at(request.id)}>{interpolate(cancelled.open, number)}</Act>
          </Acts>
        ) : delivery ? (
          <Unrequested of={delivery} isManager={isManager} manager={manager} onDrafted={(id) => id && router.push(at(id) as Href)} />
        ) : day && isManager && !readOnly ? (
          <Acts>
            <Second onPress={() => setEvent(day)}>{none.again}</Second>
          </Acts>
        ) : null}
      </View>
      {event ? <EventPanel key={event.factId} factId={event.factId} label={event.trigger} was={{ on: event.on, note: event.note }} signed={event.signed} today={page.today} onClose={() => setEvent(null)} /> : null}
    </>
  );
}

function ToGive({ page, steps, manager, readOnly, taken, ...take }: GivenProps) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  const { today } = page;
  const from = page.approvedOn ?? today;
  const [how, setHow] = useState<HowSent>({ on: today, share: [] });
  const [open, setOpen] = useState(false);
  const day = slipDay({ locale, today }, how.on);
  const says = how.on === today ? w.give.today : interpolate(w.give.on, { date: day });
  const mark = () => {
    land('has');
    steps.markSent.mutate({ sentOn: how.on, share: how.share }, { onSuccess: () => tell(interpolate(w.told.sent, { date: day })) });
  };
  return (
    <Block first title={w.give.title}>
      <Note>{w.give.fixed}</Note>
      <Take go={!taken && !readOnly} steps={steps} {...take} />
      <ForClient />
      {readOnly ? null : page.actions.markSent ? (
        <View style={{ marginTop: 18, gap: 12 }}>
          <Acts>
            {taken ? (
              <Go waiting={steps.markSent.isPending} landing="mark" onPress={mark}>
                {says}
              </Go>
            ) : (
              <Second waiting={steps.markSent.isPending} landing="mark" onPress={mark}>
                {says}
              </Second>
            )}
          </Acts>
          {steps.markSent.error ? <NotSaved error={steps.markSent.error} why={steps.why(steps.markSent.error)} /> : null}
          <View>
            <Note>{whoReads(locale, how.share, false)}</Note>
            <Acts>
              <Act small landing="how" onPress={() => setOpen(true)}>
                {from === today ? w.give.more : w.give.how}
              </Act>
            </Acts>
          </View>
        </View>
      ) : (
        <View style={{ marginTop: 18 }}>
          <Note>{manager ? interpolate(w.give.waits, { name: personName(locale, manager) }) : w.give.waitsAnyone}</Note>
        </View>
      )}
      {open ? (
        <SentPanel
          within={{ today, from }}
          how={how}
          onClose={() => setOpen(false)}
          onKeep={(kept) => {
            setHow(kept);
            setOpen(false);
          }}
        />
      ) : null}
    </Block>
  );
}

function Has({ page, steps, signed, readOnly, taken: _taken, manager: _manager, ...take }: GivenProps) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const sentOn = page.sentOn ?? page.today;
  // What was pressed here just now, with its way back. After that a day is corrected from the page's menu.
  const [did, setDid] = useState<RecordedDay | null>(null);
  return (
    <View>
      <Payment page={page} steps={steps} readOnly={readOnly} did={did} onDid={setDid} />
      <Block first={!followed(page)} size={followed(page) ? 'body' : 'name'} title={w.has.title} place="has">
        <Note>{sentOn === page.today ? w.has.sentToday : interpolate(w.has.sent, { date: slipDay({ locale, today: page.today }, sentOn) })}</Note>
        <ForClient />
        <View style={{ marginTop: 12 }}>
          <Note>{whoReads(locale, page.readers, true)}</Note>
        </View>
        {page.actions.export ? <Take go={false} steps={steps} {...take} /> : null}
        {signed.id ? (
          <Acts>
            <Act href={`${PAGE_HREF.documents}/${signed.id}`}>{w.has.signed}</Act>
          </Acts>
        ) : (
          signed.lost
        )}
      </Block>
      {followed(page) ? null : <Awaits page={page} steps={steps} readOnly={readOnly} onDid={setDid} />}
    </View>
  );
}

/** The invoice came, or it was paid: that now leads the column. */
const followed = (page: ManagerPage) => page.invoiceReceivedOn !== null || page.outcome === 'paid';

interface Pressed {
  /** What was recorded just now, or nothing once that was taken back. */
  onDid: (day: RecordedDay | null) => void;
}

/** Before the invoice came: the days that the client has to pay in, which wait for it. */
function Awaits({ page, steps, readOnly, onDid }: Pick<GivenProps, 'page' | 'steps' | 'readOnly'> & Pressed) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const asks = !readOnly && (page.actions.invoiceReceived || page.actions.outcome);
  return (
    <Block title={pluralise(locale, page.due.unit === 'working_days' ? w.invoice.titleWorking : w.invoice.title, page.due.days)} size="body">
      <Note>{w.invoice.body}</Note>
      {asks ? (
        <View style={{ marginTop: 12 }}>
          <Acts>
            {page.actions.invoiceReceived ? <Invoice page={page} steps={steps} onDid={onDid} /> : null}
            {page.actions.outcome ? <Paid page={page} steps={steps} as="act" onDid={onDid} /> : null}
          </Acts>
        </View>
      ) : null}
    </Block>
  );
}

/** From the invoice to the day it is due, and to the day it was paid. */
function Payment({ page, steps, readOnly, did, onDid }: Pick<GivenProps, 'page' | 'steps' | 'readOnly'> & Pressed & { did: RecordedDay | null }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  if (!followed(page)) return null;
  const { today, dueOn, invoiceReceivedOn } = page;
  const date = (day: string, brief = false) => slipDay({ locale, today }, day, brief);
  const paid = page.outcome === 'paid' ? page.outcomeOn : null;
  const late = !paid && dueOn !== null && dueOn < today ? dayNumber(today) - dayNumber(dueOn) : 0;
  const title = paid ? interpolate(w.paid.title, { date: date(paid) }) : late ? pluralise(locale, w.due.late, late) : dueOn ? interpolate(w.due.title, { date: date(dueOn) }) : w.has.title;
  const from = invoiceReceivedOn && page.due.days ? pluralise(locale, page.due.unit === 'working_days' ? w.due.fromWorking : w.due.from, page.due.days, { date: date(invoiceReceivedOn) }) : null;
  return (
    <Block first title={title} late={late > 0}>
      {paid && dueOn ? <Note>{interpolate(w.paid.was, { date: date(dueOn) })}</Note> : null}
      {late && dueOn ? <Note>{interpolate(w.due.lateBody, { date: date(dueOn) })}</Note> : null}
      {!paid && from ? <Note>{from}</Note> : null}
      {invoiceReceivedOn && dueOn && !paid ? (
        <View style={{ marginTop: 16 }}>
          <PayTerm
            from={invoiceReceivedOn}
            due={dueOn}
            today={today}
            said={interpolate(w.due.said, { from: date(invoiceReceivedOn), to: date(dueOn) })}
            words={{ from: date(invoiceReceivedOn, true), due: date(dueOn, true), today: w.due.today }}
          />
        </View>
      ) : null}
      {!paid && !late && dueOn && page.dueNonWorking ? (
        <View style={{ marginTop: 10 }}>
          <Note>{interpolate(w.due.dayOff, { date: date(dueOn), after: date(addCalendarDays(dueOn, 1)) })}</Note>
        </View>
      ) : null}
      {page.actions.outcome && !readOnly ? (
        <View style={{ marginTop: 14 }}>
          <Acts>
            <Paid page={page} steps={steps} as={late ? 'go' : 'second'} onDid={onDid} />
          </Acts>
        </View>
      ) : null}
      {did && page.actions.correct[did] && !readOnly ? <TakeBack which={did} steps={steps} onDid={onDid} /> : null}
    </Block>
  );
}

/** Takes back what was pressed just now: nothing had come after all. */
function TakeBack({ which, steps: { correct, why }, onDid }: Pick<GivenProps, 'steps'> & Pressed & { which: RecordedDay }) {
  const { locale } = useLook();
  const tell = useTell();
  const land = useLanding();
  const undo = () =>
    correct.mutate(
      { which, on: null },
      {
        onSuccess: () => {
          onDid(null);
          tell(outgoingPageWords(locale).told.undone);
          land(which);
        },
      },
    );
  return (
    <View style={{ marginTop: 6 }}>
      <Acts>
        <Act small waiting={correct.of(which).isPending} onPress={undo}>
          {partsWords(locale).undo}
        </Act>
      </Acts>
      {correct.of(which).error ? <NotSaved error={correct.of(which).error} why={why(correct.of(which).error)} /> : null}
    </View>
  );
}

function Invoice({ page, steps: { invoice, why }, onDid }: Pick<GivenProps, 'page' | 'steps'> & Pressed) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const land = useLanding();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Second onPress={() => setOpen(true)} landing="invoice">
        {w.invoice.go}
      </Second>
      {open ? (
        <DayPanel
          title={w.invoice.ask}
          about={page.title}
          within={{ today: page.today, from: null }}
          early=""
          saving={invoice.isPending}
          error={invoice.error}
          why={why(invoice.error)}
          onClose={() => setOpen(false)}
          onSave={(on) =>
            invoice.mutate(on, {
              onSuccess: ({ dueOn }) => {
                tell(interpolate(w.told.due, { date: slipDay({ locale, today: page.today }, dueOn) }));
                setOpen(false);
                onDid('invoice');
                land('paid');
              },
            })
          }
        />
      ) : null}
    </>
  );
}

function Paid({ page, steps: { paid, why }, as, onDid }: Pick<GivenProps, 'page' | 'steps'> & Pressed & { as: 'go' | 'second' | 'act' }) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const tell = useTell();
  const [open, setOpen] = useState(false);
  const Button = as === 'go' ? Go : as === 'second' ? Second : Act;
  const sentOn = page.sentOn ?? page.today;
  return (
    <>
      <Button onPress={() => setOpen(true)} landing="paid">
        {w.due.go}
      </Button>
      {open ? (
        <DayPanel
          title={w.due.ask}
          about={page.title}
          within={{ today: page.today, from: sentOn }}
          early={interpolate(w.due.early, { date: slipDay({ locale, today: page.today }, sentOn) })}
          saving={paid.isPending}
          error={paid.error}
          why={why(paid.error)}
          onClose={() => setOpen(false)}
          onSave={(on) =>
            paid.mutate(on, {
              onSuccess: () => {
                tell(w.told.paid);
                setOpen(false);
                onDid('paid');
              },
            })
          }
        />
      ) : null}
    </>
  );
}

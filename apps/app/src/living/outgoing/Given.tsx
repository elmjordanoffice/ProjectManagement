/**
 * Beside the sheet once it is approved: giving it to the client, then what is known of it since. The app sends nothing
 * itself, so a person downloads it or copies its words, and says that they sent it. After that come the invoice and the
 * payment, each on the day a person says.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { dayNumber } from '@almodeer/charts';
import { alsoReads, interpolate, outgoingPageWords, personName, pluralise, slipDay, type Locale } from '@almodeer/i18n';
import { Act, Acts, Go, NotSaved, Second, useLanding, useLook, useTell, Words, type TextNode } from '../../kit';
import { Face, PayTerm } from '../../drawings';
import { usePlace } from '../../kit/parts/landing';
import { usePeople } from '../../screens/hooks';
import { initialsOf } from '../../ui';
import { PAGE_HREF } from '../../shell/nav';
import type { ManagerPage } from '../data';
import { DayPanel, SentPanel, type HowSent } from './DayPanels';
import type { Steps } from './useOutgoingPage';

interface GivenProps {
  page: ManagerPage;
  steps: Steps;
  /** The language the sheet is shown in, which its words are copied in. */
  language: Locale;
  manager: string | null;
  signed: string | null;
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

/** Who at the client it is for: a fact, read from the project's people. */
function ForClient() {
  const people = usePeople().data;
  const person = people?.parties.flatMap((p) => p.people).find((p) => p.projectRole === 'client_rep');
  if (!person) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 10, marginTop: 18 }}>
      <Face initials={initialsOf(person.name)} side="client" size="small" />
      <View style={{ flexShrink: 1 }}>
        <Words as="note" weight="600" record>
          {person.name}
        </Words>
        {person.roleTitle ? (
          <Words as="note" tone="mute" record>
            {person.roleTitle}
          </Words>
        ) : null}
      </View>
    </View>
  );
}

/** Its file and its words, to take along. The first of them is orange until one has been taken. */
function Take({ go, steps: { copy, copyWhy }, language, onTaken, onDownload }: { go: boolean } & Pick<GivenProps, 'steps' | 'language' | 'onTaken' | 'onDownload'>) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale).give;
  const tell = useTell();
  const land = useLanding();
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
            copy.mutate(language, {
              onSuccess: () => {
                tell(w.copied);
                onTaken();
                // Some browsers copy from a field of their own, which takes the keyboard with it.
                land('copy');
              },
            })
          }
        >
          {copy.isSuccess ? w.copied : w.copy}
        </Act>
      </Acts>
      {copy.error ? <NotSaved error={copy.error} why={copyWhy(copy.error)} /> : null}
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
        <Note>{w.cancelled.body}</Note>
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
  return page.status === 'approved' ? <ToGive {...props} manager={manager} /> : <Has {...props} />;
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
            <Note>{how.share.length ? `${w.give.reads} ${alsoReads(locale, how.share)}` : w.give.reads}</Note>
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
  return (
    <View>
      <Payment page={page} steps={steps} readOnly={readOnly} />
      <Block first={!followed(page)} size={followed(page) ? 'body' : 'name'} title={w.has.title} place="has">
        <Note>{sentOn === page.today ? w.has.sentToday : interpolate(w.has.sent, { date: slipDay({ locale, today: page.today }, sentOn) })}</Note>
        <ForClient />
        <View style={{ marginTop: 12 }}>
          <Note>{page.readers.length ? `${w.give.readNow} ${alsoReads(locale, page.readers)}` : w.give.readNow}</Note>
        </View>
        {page.actions.export ? <Take go={false} steps={steps} {...take} /> : null}
        {signed ? (
          <Acts>
            <Act href={`${PAGE_HREF.documents}/${signed}`}>{w.has.signed}</Act>
          </Acts>
        ) : null}
      </Block>
      {followed(page) ? null : <Awaits page={page} steps={steps} readOnly={readOnly} />}
    </View>
  );
}

/** The invoice came, or it was paid: that now leads the column. */
const followed = (page: ManagerPage) => page.invoiceReceivedOn !== null || page.outcome === 'paid';

/** Before the invoice came: the days that the client has to pay in, which wait for it. */
function Awaits({ page, steps, readOnly }: Pick<GivenProps, 'page' | 'steps' | 'readOnly'>) {
  const { locale } = useLook();
  const w = outgoingPageWords(locale);
  const asks = !readOnly && (page.actions.invoiceReceived || page.actions.outcome);
  return (
    <Block title={pluralise(locale, page.due.unit === 'working_days' ? w.invoice.titleWorking : w.invoice.title, page.due.days)} size="body">
      <Note>{w.invoice.body}</Note>
      {asks ? (
        <View style={{ marginTop: 12 }}>
          <Acts>
            {page.actions.invoiceReceived ? <Invoice page={page} steps={steps} /> : null}
            {page.actions.outcome ? <Paid page={page} steps={steps} as="act" /> : null}
          </Acts>
        </View>
      ) : null}
    </Block>
  );
}

/** From the invoice to the day it is due, and to the day it was paid. */
function Payment({ page, steps, readOnly }: Pick<GivenProps, 'page' | 'steps' | 'readOnly'>) {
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
          <Note>{interpolate(w.due.dayOff, { date: date(dueOn) })}</Note>
        </View>
      ) : null}
      {page.actions.outcome && !readOnly ? (
        <View style={{ marginTop: 14 }}>
          <Acts>
            <Paid page={page} steps={steps} as={late ? 'go' : 'second'} />
          </Acts>
        </View>
      ) : null}
    </Block>
  );
}

function Invoice({ page, steps: { invoice, why } }: Pick<GivenProps, 'page' | 'steps'>) {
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
                land('paid');
              },
            })
          }
        />
      ) : null}
    </>
  );
}

function Paid({ page, steps: { paid, why }, as }: Pick<GivenProps, 'page' | 'steps'> & { as: 'go' | 'second' | 'act' }) {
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
              },
            })
          }
        />
      ) : null}
    </>
  );
}

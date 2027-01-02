/**
 * One item of the Library, beside the page: its words, what it goes with and who keeps it. Everybody reads it and can ask for it
 * to be checked; whoever keeps it is asked one thing, whether it is still right. Where they have left, nobody can be asked, and an
 * owner or admin hands it on.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { REVIEWED_KINDS } from '@almodeer/domain';
import { firstName, interpolate, isolateName, knowledgePageWords, slipDay, termName } from '@almodeer/i18n';
import { Face } from '../../drawings';
import { Act, Acts, Choices, Done, Go, Lines, Loading, NotLoaded, NotSaved, Panel, Row, Rows, Second, useCopy, useLanding, useLook, Words, type MenuProps } from '../../kit';
import { errorCode, useTRPC } from '../../lib/trpc';
import { WritePanel } from '../../matters/WriteTo';
import { useSession } from '../../state/session';
import { initialsOf } from '../../ui';
import { useLibraryItem, type ItemDetail } from '../data';
import { stops } from './AddPanel';
import { ItemFields, useItemForm, useItemStands } from './ItemForm';
import { contactFace, fieldOf, Reach } from './Things';
import { useItemSteps } from './useItemSteps';
import { linesOf } from './ways';

interface ItemPanelProps {
  id: string;
  today: string;
  tags: string[];
  /** Everything else that carries a tag. */
  onTag: (tag: string) => void;
  onClose: () => void;
}

export function ItemPanel({ id, ...rest }: ItemPanelProps) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).item;
  const detail = useLibraryItem(id);
  if (detail.data) return <Open key={id} of={detail.data} {...rest} />;
  const gone = detail.error && errorCode(detail.error) === 'notFound';
  return (
    <Panel open onClose={rest.onClose} title={gone ? w.notFound : knowledgePageWords(locale).library.title}>
      {gone ? null : detail.error ? <NotLoaded error={detail.error} onRetry={() => void detail.refetch()} /> : <Loading blocks={[{ kind: 'rows', count: 3 }]} />}
    </Panel>
  );
}

type Step = 'read' | 'change' | 'hand' | 'leave' | 'write';

function Open({ of, today, tags, onTag, onClose }: Omit<ItemPanelProps, 'id'> & { of: ItemDetail }) {
  const { item } = of;
  const { locale, m } = useLook();
  const words = knowledgePageWords(locale);
  const w = words.item;
  const steps = useItemSteps(item);
  const form = useItemForm(item.kind, of);
  const stands = useItemStands(form, of);
  const [step, setStep] = useState<Step>('read');
  const [keeper, setKeeper] = useState<string | null>(null);
  const trpc = useTRPC();
  const keepers = useQuery(trpc.knowledge.keepers.queryOptions(undefined, { enabled: step === 'hand' }));
  const { me, org } = useSession();
  const land = useLanding();
  const { copy: put, byHand } = useCopy();
  const kept = item.status === 'published';
  const mine = item.canEdit && kept;
  const name = termName(locale, item);
  const kind = m.knowledge.library.kind[item.kind];
  const read = () => setStep('read');
  const back = { words: name, onPress: read };
  const day = (on: string) => slipDay({ locale, today }, on);
  const who = (person: string) => isolateName(locale, person);

  if (step === 'change') {
    const save = () => {
      if (form.same) return (form.done(), read());
      void steps.change
        .mutateAsync({ to: form.input, was: form.was, version: form.correction.version }, { onSuccess: read, onError: (why) => void (errorCode(why) === 'changedElsewhere' && form.correction.refused()) })
        .then(form.done, () => undefined);
    };
    return (
      <Panel
        open
        fills
        onClose={onClose}
        title={w.change}
        about={name}
        sub={name}
        step={step}
        back={back}
        foot={
          <>
            <Acts>
              <Go waiting={steps.change.isPending} notYet={stops(locale, form)} onPress={save}>
                {words.add.save}
              </Go>
            </Acts>
            {steps.change.error ? <NotSaved error={steps.change.error} why={errorCode(steps.change.error) === 'changedElsewhere' ? stands.why : undefined} /> : null}
          </>
        }
      >
        <ItemFields form={form} tags={tags} stands={stands} />
      </Panel>
    );
  }
  if (step === 'hand') {
    const others = (keepers.data ?? []).filter((k) => k.id !== item.keeper.id);
    const to = others.find((k) => k.id === keeper);
    return (
      <Panel
        open
        fills
        onClose={onClose}
        title={words.hand.title}
        about={name}
        sub={name}
        step={step}
        back={back}
        foot={
          <>
            <Acts>
              <Go waiting={steps.handOn.isPending} notYet={to ? null : words.hand.needs} onPress={() => to && steps.handOn.mutate(to, { onSuccess: read })}>
                {words.hand.go}
              </Go>
            </Acts>
            {steps.handOn.error ? <NotSaved error={steps.handOn.error} /> : null}
          </>
        }
      >
        <View style={{ gap: 10 }}>
          <Words as="note" weight="600">
            {words.hand.who}
          </Words>
          {keepers.data ? (
            <Choices label={words.hand.who} whole choices={others.map((k) => ({ id: k.id, words: k.name, ...(k.id === me.user.id ? { note: words.owner.you } : {}) }))} chosen={keeper} onChoose={setKeeper} />
          ) : keepers.error ? (
            <NotLoaded error={keepers.error} onRetry={() => void keepers.refetch()} />
          ) : (
            <Loading blocks={[{ kind: 'rows', count: 4 }]} />
          )}
        </View>
      </Panel>
    );
  }
  if (step === 'leave')
    return (
      <Panel
        open
        onClose={onClose}
        title={words.leave.title}
        about={name}
        sub={name}
        step={step}
        back={back}
        foot={
          <>
            <Acts>
              <Second waiting={steps.retire.isPending} onPress={() => steps.retire.mutate(undefined, { onSuccess: onClose })}>
                {words.leave.go}
              </Second>
              <Act onPress={read}>{words.leave.keep}</Act>
            </Acts>
            {steps.retire.error ? <NotSaved error={steps.retire.error} /> : null}
          </>
        }
      >
        <Words>{words.leave.body}</Words>
      </Panel>
    );

  const text = [name, item.body || fieldOf(item, 'askAbout')].filter(Boolean).join('\n\n');
  const copy = (
    <Act small onPress={() => void put(text, w.copied)}>
      {w.copy}
    </Act>
  );
  const asked = item.asked;
  const checks = mine && (item.due || !!asked);
  const left = item.keeperLeft ? interpolate(mine ? w.left : w.leftAsk, { name: who(item.keeper.name) }) : null;
  const why = asked && !asked.byMe ? interpolate(w.youAsked, { name: who(asked.by), date: day(asked.on) }) : item.due && item.reviewOn && !left ? (item.keeper.id === me.user.id ? interpolate(w.youDue, { date: day(item.reviewOn) }) : interpolate(w.theirsDue, { name: who(item.keeper.name), date: day(item.reviewOn) })) : null;
  const first = who(firstName(item.keeper.name));
  /** They left while this was open: the refusal says so, and the panel doesn't say it twice. */
  const unasked = !!steps.askKeeper.error && errorCode(steps.askKeeper.error) === 'keeperLeft';
  const ask = (on: boolean) => steps.askKeeper.mutate(on, { onSuccess: () => land('ask') });
  const foot = !kept ? null : checks ? (
    <View style={{ gap: 10 }}>
      <View>
        <Words weight="600" heading={3}>
          {w.still}
        </Words>
        {[why, left].map((line) =>
          line ? (
            <Words key={line} as="note" tone="mute">
              {line}
            </Words>
          ) : null,
        )}
      </View>
      <Acts>
        <Go waiting={steps.stillRight.isPending} onPress={() => steps.stillRight.mutate(undefined, { onSuccess: () => land('change') })}>
          {w.stillRight}
        </Go>
        <Act onPress={() => setStep('change')}>{w.change}</Act>
        {left ? <Act onPress={() => setStep('hand')}>{w.handOn}</Act> : null}
      </Acts>
      {steps.stillRight.error ? <NotSaved error={steps.stillRight.error} /> : null}
    </View>
  ) : mine ? (
    <View style={{ gap: 8 }}>
      {byHand}
      {left ? (
        <Words as="note" tone="mute">
          {left}
        </Words>
      ) : null}
      <Acts>
        {left ? <Second onPress={() => setStep('hand')}>{w.handOn}</Second> : null}
        <Second landing="change" onPress={() => setStep('change')}>
          {w.change}
        </Second>
        {copy}
      </Acts>
    </View>
  ) : (
    <View style={{ gap: 8 }}>
      {byHand}
      {left && !unasked ? (
        <Words as="note" tone="mute">
          {left}
        </Words>
      ) : null}
      <Acts>
        {asked?.byMe ? (
          <>
            <Done words={interpolate(w.asked, { name: first })} landing="ask" />
            <Act small waiting={steps.askKeeper.isPending} onPress={() => ask(false)}>
              {w.takeBack}
            </Act>
          </>
        ) : asked || left ? null : (
          <Second landing="ask" waiting={steps.askKeeper.isPending} onPress={() => ask(true)}>
            {interpolate(w.askKeeper, { name: first })}
          </Second>
        )}
        {copy}
      </Acts>
      {steps.askKeeper.error ? <NotSaved error={steps.askKeeper.error} why={unasked ? interpolate(w.leftAsk, { name: who(item.keeper.name) }) : undefined} /> : null}
    </View>
  );
  const more: MenuProps['groups'] | undefined = mine
    ? [...(left ? [] : [[{ words: w.handOn, onPress: () => setStep('hand') }]]), [{ words: w.retire, onPress: () => setStep('leave'), quiet: true }]]
    : undefined;
  const email = fieldOf(item, 'email');
  if (step === 'write' && email) return <WritePanel to={contactFace(item, org.name)} email={email} about="" back={{ words: name, onPress: () => setStep('read') }} onClose={onClose} />;
  return (
    <Panel open onClose={onClose} title={name} named sub={kept ? kind : `${kind}. ${w.retired}`} step={step} more={more} foot={foot}>
      <View style={{ gap: 28 }}>
        <Body of={of} onWrite={() => setStep('write')} />
        {item.kind === 'template_file' ? (
          <View style={{ gap: 8 }}>
            <Words record weight="500">
              {fieldOf(item, 'fileName') ?? ''}
            </Words>
            <Acts>
              <Second waiting={steps.download.isPending} onPress={() => steps.download.mutate()}>
                {w.download}
              </Second>
            </Acts>
            {steps.download.error ? <NotSaved asked="file" error={steps.download.error} /> : null}
          </View>
        ) : null}
        {item.tags.length ? (
          <Part label={w.tags}>
            <Acts>
              {item.tags.map((tag) => (
                <Act key={tag} small said={interpolate(words.more.about, { tag })} onPress={() => onTag(tag)}>
                  {tag}
                </Act>
              ))}
            </Acts>
          </Part>
        ) : null}
        <Links of={of} />
        <Row
          face={<Face initials={initialsOf(item.keeper.name)} side={item.keeper.id === me.user.id ? 'you' : 'us'} size="small" />}
          name={item.keeper.name}
          note={
            <Lines
              of={[
                left ? w.kept : w.keeps,
                REVIEWED_KINDS.includes(item.kind) && item.reviewOn ? interpolate(item.due ? w.due : w.next, { date: day(item.reviewOn) }) : null,
                item.lastCheckedOn ? interpolate(w.checked, { date: day(item.lastCheckedOn) }) : null,
                asked && !asked.byMe && !checks ? interpolate(w.someAsked, { name: who(asked.by), date: day(asked.on) }) : null,
              ].filter((line) => line !== null)}
            />
          }
        />
      </View>
    </Panel>
  );
}

function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 2 }}>
      <Words as="note" tone="mute">
        {label}
      </Words>
      {children}
    </View>
  );
}

/** Its own words, each kind's as it is made. */
function Body({ of: { item }, onWrite }: { of: ItemDetail; onWrite: () => void }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).item;
  const said = (label: string, key: string) => {
    const value = fieldOf(item, key);
    return value ? (
      <Part key={key} label={label}>
        <Words record="whole">{value}</Words>
      </Part>
    ) : null;
  };
  if (item.kind === 'guide')
    return (
      <View style={{ gap: 8 }}>
        {linesOf(item.body).map((line, i) =>
          line.as === 'item' ? (
            <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
              <Words tone="mute" hidden>
                –
              </Words>
              <Words record="whole" style={{ flex: 1 }}>
                {line.text}
              </Words>
            </View>
          ) : (
            <Words key={i} record="whole" {...(line.as === 'heading' ? { weight: '600' as const, heading: 3 as const, style: { marginTop: i ? 12 : 0 } } : {})}>
              {line.text}
            </Words>
          ),
        )}
      </View>
    );
  if (item.kind === 'contact') {
    const email = fieldOf(item, 'email');
    return (
      <View style={{ gap: 16 }}>
        {said(w.ask, 'askAbout')}
        {said(w.role, 'roleTitle')}
        {said(w.organisation, 'organisation')}
        {said(w.phone, 'phone')}
        {said(w.email, 'email')}
        {email ? <Reach name={item.title} email={email} onWrite={onWrite} /> : null}
      </View>
    );
  }
  return (
    <View style={{ gap: 16 }}>
      {item.body ? <Words record="whole">{item.body}</Words> : null}
      {/* The panel is titled by the name in the reader's language: only the other one is left to say. */}
      {item.kind === 'term' ? (['english', 'arabic'] as const).map((key) => (fieldOf(item, key) === termName(locale, item) ? null : said(w[key], key))) : null}
      {item.kind === 'client_question' ? said(w.client, 'client') : null}
    </View>
  );
}

/** What it goes with. A record opens in its own project for who is on it, and says nothing of itself to anyone else. */
function Links({ of }: { of: ItemDetail }) {
  const { locale } = useLook();
  const w = knowledgePageWords(locale).item;
  const { setProject } = useSession();
  if (!of.links.length) return null;
  const href = ({ type, targetId }: ItemDetail['links'][number]) =>
    type === 'source_document' ? `/plan/documents/${targetId}` : type === 'register_entry' ? `/plan/risks?entry=${targetId}` : type === 'decision' ? `/run/decisions/${targetId}` : '/plan';
  return (
    <Part label={w.goesWith}>
      <Rows label={w.goesWith}>
        {of.links.map((l) =>
          l.reads && l.projectId ? (
            <Row key={l.id} name={l.label ?? ''} note={l.project} open={{ href: href(l), before: () => setProject(l.projectId!, { stay: true }) }} caret />
          ) : (
            <View key={l.id} testID="link-closed">
              <Row plain name={<>{w.closed}</>} />
            </View>
          ),
        )}
      </Rows>
    </Part>
  );
}

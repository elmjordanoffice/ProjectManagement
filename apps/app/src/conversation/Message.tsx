import { useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { announcementStands } from '@almodeer/domain';
import { removedMessageLine, saidElsewhereName } from '@almodeer/i18n';
import { corner, corners } from '@almodeer/tokens';
import { Act, Acts, Menu, NotSaved, Target, Tool, useCopy, useLook, Words, type MenuWay } from '../kit';
import { siteUrl } from '../lib/config';
import { useSaid } from '../plan/said';
import { linkTo } from '../state/address';
import { FaceOf } from '../task/parts';
import { Icon } from '../ui/Icon';
import { ArchiveIcon, ArrowBendUpLeftIcon, DotsThreeIcon, LinkSimpleIcon, ListChecksIcon, MegaphoneIcon, PencilSimpleIcon, PushPinIcon, PushPinSlashIcon, QuotesIcon, TrashIcon, WarningCircleIcon } from '../ui/icons';
import { isWeb } from '../ui/web';
import { Card } from './Card';
import type { Said } from './hold';
import type { Unsent } from './outbox';
import { lineOf } from './record';
import { Became, FileLine, Files, RecordCards, SaidWords } from './Saying';
import { threadIn, useTalk } from './talk';

/** Between a face and what its person said. */
const GAP = 14;

/** Everything that can be done with a message, in groups. */
function useWays(said: Said, onCopy: () => void): MenuWay[][] {
  const { w, held, waiting, manages, keeps, acts, open, answer } = useTalk();
  const { touch } = useLook();
  const a = w.conversation.actions;
  const { write, run } = held.channel.may;
  const thread = threadIn(held, said);
  const first: MenuWay[] = [
    ...(waiting?.does ? [{ words: w.records.turnInto, icon: ListChecksIcon, onPress: () => open({ is: 'turn', from: { messageId: said.id } }) }] : []),
    ...(write ? [{ words: a.reply, icon: ArrowBendUpLeftIcon, directional: true, onPress: () => answer({ how: 'reply', said: thread }) }] : []),
  ];
  return [
    touch ? first : [],
    [
      ...(said.may.edit ? [{ words: a.edit, icon: PencilSimpleIcon, onPress: () => answer({ how: 'edit', said }) }] : []),
      ...(write ? [{ words: said.pinned ? a.unpin : a.pin, icon: said.pinned ? PushPinSlashIcon : PushPinIcon, onPress: () => void acts.pin(said) }] : []),
      ...(keeps && said.files.length ? [{ words: said.files.length > 1 ? w.files.keepOne : w.conversation.files.keep, icon: ArchiveIcon, onPress: () => open({ is: 'keep', files: said.files }) }] : []),
      ...(isWeb ? [{ words: w.menu.copy, icon: LinkSimpleIcon, onPress: onCopy }] : []),
      ...(run && manages && announcementStands(said, held.today) ? [{ words: w.conversation.announcement.end, icon: MegaphoneIcon, onPress: () => void acts.endAnnouncement(said) }] : []),
    ],
    said.may.remove ? [{ words: a.remove, icon: TrashIcon, onPress: () => open({ is: 'remove', said }) }] : [],
  ].filter((group) => group.length > 0);
}

/** After the name: when it was said, or where, and what else is so of it. */
function useAfter(said: Said, day: string): string {
  const { w } = useTalk();
  const when = said.said ? w.elsewhere(said.said.where, said.said.on, said.author) : said.at ? w.when(said.at, said.onDay, day) : null;
  const { edited, pinned } = w.conversation.message;
  return [when, said.announcement && !said.removed ? w.announcedMark(said.announcement.ended ? null : said.announcement.until) : null, said.edited ? edited : null, said.pinned ? pinned : null].filter(Boolean).join(' · ');
}

/** One message: who, when, what was said, and what came of it. `day` is the day whose line it stands under. */
export function Message({ said, answers, fresh, day, place }: { said: Said; answers: Said | null; /** New by itself, under a message that isn't. */ fresh: boolean; day: string; place: (id: string) => (node: ComponentRef<typeof View> | null) => void }) {
  const { c, locale, touch } = useLook();
  const { w, projectId, held, waiting, beside, acts, lit, to, open, answer } = useTalk();
  const [pointed, setPointed] = useState(false);
  // Its menu opens elsewhere in the document, and what has the keyboard there still counts as within it.
  const [within, setWithin] = useState(false);
  const say = useSaid();
  const { copy, byHand } = useCopy(true);
  const ways = useWays(
    said,
    () =>
      void copy(linkTo(siteUrl(), projectId, '/run/conversation', { message: said.id })).then((ok) => {
        if (ok) say.success(w.copied);
      }),
  );
  const after = useAfter(said, day);
  const name = w.nameOf(said.said ? said.saidBy : said.author);
  const own = said.authorId === held.me.userId && !said.said;
  const known = said.said ? held.readers.some((r) => r.personId === said.said!.personId) : true;
  const why = acts.why(said.id);
  const cards = beside ? [] : (waiting?.cards ?? []).filter((card) => card.messageIds[0] === said.id);
  const heard = said.said ? saidElsewhereName(locale, { name: said.saidBy, by: said.author }) : `${name}${locale === 'ar' ? '، ' : ', '}${after}`;
  const does = waiting?.does ?? null;
  return (
    <View
      ref={place(said.id)}
      role="article"
      aria-label={heard}
      {...(isWeb
        ? ({ tabIndex: -1, onMouseEnter: () => setPointed(true), onMouseLeave: () => setPointed(false), onFocus: () => setWithin(true), onBlur: () => setWithin(false) } as object)
        : null)}
      style={[{ flexDirection: 'row', gap: GAP, alignItems: 'flex-start', paddingVertical: 10, marginHorizontal: -GAP, paddingHorizontal: GAP, borderRadius: corners.choice, ...corner }, lit === said.id ? { backgroundColor: c.quiet } : null]}
    >
      <View>
        <FaceOf name={said.said ? said.saidBy : said.author} side={own ? 'you' : known ? 'us' : undefined} />
        {said.said ? (
          <View style={{ position: 'absolute', bottom: -5, end: -5, width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: c.paper }}>
            <Icon icon={QuotesIcon} weight="bold" size={12} color={c.ink} />
          </View>
        ) : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, paddingEnd: touch ? 36 : 0 }}>
          <Words as="note" weight="600">
            {name}
          </Words>
          {after ? (
            <Words as="small" tone="mute" figures>
              {after}
            </Words>
          ) : null}
          {fresh ? (
            <Words as="small" weight="600">
              {w.conversation.newLine}
            </Words>
          ) : null}
        </View>
        {answers ? (
          <Target to={{ onPress: () => to(answers.id) }} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%', minHeight: touch ? 44 : 28 }}>
            {({ hovered }) => (
              <>
                <Icon icon={ArrowBendUpLeftIcon} size={14} directional color={c.mute} />
                <Words as="note" tone="mute" record={1} style={[{ flexShrink: 1, maxWidth: 480 }, hovered ? { textDecorationLine: 'underline' } : null]}>
                  {answers.removed ? removedMessageLine(locale, answers.removed) : lineOf(locale, answers, w.conversation.message.closedRecord)}
                </Words>
              </>
            )}
          </Target>
        ) : null}
        {said.removed ? (
          <Words tone="mute">{removedMessageLine(locale, said.removed)}</Words>
        ) : (
          <>
            <SaidWords said={said} cards />
            <RecordCards records={said.records} />
            <Files files={said.files} />
            <Became said={said} />
          </>
        )}
        {why ? <NotSaved {...why} /> : null}
        {byHand}
        {cards.map((card) => (
          <Card key={card.id} card={card} />
        ))}
      </View>
      {said.removed || !ways.length ? null : (
        <View
          style={[
            { position: 'absolute', flexDirection: 'row' },
            // Pointed at, a message shows its ways; the keyboard finds them there all the same. On a screen that is touched they stay, beside the name.
            touch ? { top: 0, end: GAP - 12 } : { top: 6, end: GAP - 6, borderRadius: corners.field, backgroundColor: lit === said.id ? c.quiet : c.paper, opacity: pointed || within ? 1 : 0 },
          ]}
        >
          {touch || !does ? null : <Tool icon={ListChecksIcon} label={w.records.turnInto} onPress={() => open({ is: 'turn', from: { messageId: said.id } })} />}
          {touch || !held.channel.may.write ? null : <Tool icon={ArrowBendUpLeftIcon} directional label={w.conversation.actions.reply} onPress={() => answer({ how: 'reply', said: threadIn(held, said) })} />}
          <Menu
            label={touch ? w.waysOf(said.said ? said.saidBy : said.author, said.at) : w.more}
            groups={ways}
            button={(way) => <Tool icon={DotsThreeIcon} label={touch ? w.waysOf(said.said ? said.saidBy : said.author, said.at) : w.more} {...way} />}
          />
        </View>
      )}
    </View>
  );
}

/** What was written here and isn't among the messages yet: on its way, or not sent, with the ways on from there. */
export function UnsentMessage({ one, name }: { one: Unsent; name: string }) {
  const { c } = useLook();
  const { w, acts, held } = useTalk();
  const failed = one.failed;
  const over = one.replyTo ? held.messages.find((m) => m.id === one.replyTo) : undefined;
  return (
    <View role="article" aria-label={name} style={{ flexDirection: 'row', gap: GAP, alignItems: 'flex-start', paddingVertical: 10 }}>
      <FaceOf name={name} side="you" />
      <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-start' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}>
          <Words as="note" weight="600">
            {w.nameOf(name)}
          </Words>
          {failed ? null : (
            <Words as="small" tone="mute">
              {w.sending}
            </Words>
          )}
        </View>
        {over ? (
          <Words as="note" tone="mute">
            {w.replyingTo(over.said ? over.saidBy : over.author)}
          </Words>
        ) : null}
        {one.text.trim() ? (
          <Words record="whole" balance={false} tone={failed ? 'ink' : 'mute'} style={{ maxWidth: 560 }}>
            {one.text.trim()}
          </Words>
        ) : null}
        {one.files.map((file) => (
          <FileLine key={file.id} file={file} />
        ))}
        {failed ? (
          <View role="alert" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon icon={WarningCircleIcon} weight="fill" size={16} color={c.lateInk} />
              <Words as="note" weight="600" style={{ flexShrink: 1 }}>
                {failed.why ? `${w.notSent}. ${failed.why}` : w.notSent}
              </Words>
            </View>
            <Acts>
              <Act small onPress={() => void acts.sendAgain(one)}>
                {w.again}
              </Act>
              <Act small onPress={() => acts.takeAway(one)}>
                {w.conversation.actions.remove}
              </Act>
            </Acts>
          </View>
        ) : null}
      </View>
    </View>
  );
}

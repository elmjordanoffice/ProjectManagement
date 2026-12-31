import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { partsWords, wordRequest, wordRequestText, type HeardWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Act, Acts, edge, Go, Loading, NotLoaded, NotSaved, Panel, useCopy, useLook, useTell, Words } from '../../kit';
import { freshen } from '../../lib/freshen';
import { useTRPC, useTRPCClient } from '../../lib/trpc';

/** A second press this soon was meant for what stood there before. */
const TWICE = 600;

/**
 * The message that asks another company for word (docs/foresight.md section 8.3): the project it is about, the records it
 * names and their dates, in the contract's language and signed by the project manager. It is kept as it was prepared, so it is read here and not changed. The project manager sends it
 * from their own email, which approves it, and then says so; a co-manager reads it and is told whose it is to send.
 */
export function Letter({ id, party, today, w, onClose }: { id: string; party: string; today: string; w: HeardWords; onClose: () => void }) {
  const { c, locale } = useLook();
  const say = partsWords(locale).message;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const tell = useTell();
  const { copy, byHand } = useCopy();
  const read = useQuery(trpc.notHeard.message.queryOptions({ id }));
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<unknown>(null);
  const mailed = useRef(0);
  const d = read.data;
  const body = d && wordRequestText(wordRequest(d.language, d, d.from));
  // A letter stands as it is read by whom it goes to, whatever language the page is in.
  const side = d?.language === locale ? 'start' : 'end';

  /** Sends one step of it, and reads it and its line again. */
  const step = async (what: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setRefused(null);
    try {
      await what();
      await freshen(qc, [trpc.notHeard.pathFilter()]);
      return true;
    } catch (error) {
      setRefused(error);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const mail = async () => {
    if (!d) return;
    if (d.canApprove && !(await step(() => client.notHeard.approveMessage.mutate({ id, version: d.version })))) return;
    mailed.current = Date.now();
    tell(say.noteSent);
    void Linking.openURL(`mailto:?subject=${encodeURIComponent(d.title)}&body=${encodeURIComponent(body!)}`);
  };
  const sent = async () => {
    if (!d || Date.now() - mailed.current < TWICE) return;
    if (await step(() => client.notHeard.markMessageSent.mutate({ id, version: d.version, sentOn: today }))) {
      tell(w.wentOn(today));
      onClose();
    }
  };
  const drop = async () => {
    if (d && (await step(() => client.notHeard.cancelMessage.mutate({ id, version: d.version })))) {
      tell(w.letter.dropped);
      onClose();
    }
  };
  return (
    <Panel
      open
      onClose={onClose}
      title={w.messageTo(party)}
      sub={d?.sentOn ? w.wentOn(d.sentOn) : undefined}
      foot={
        d && (
          <>
            {refused ? <NotSaved error={refused} /> : null}
            {byHand}
            <Acts>
              {d.canApprove ? (
                <Go onPress={() => void mail()} waiting={busy}>
                  {say.open}
                </Go>
              ) : d.canMarkSent ? (
                <Go onPress={() => void sent()} waiting={busy}>
                  {say.sent}
                </Go>
              ) : null}
              {d.canMarkSent ? <Act onPress={() => void mail()}>{say.again}</Act> : null}
              <Act onPress={() => void copy(`${d.title}\n\n${body!}`, say.copied)}>{say.copy}</Act>
              {d.canCancel ? <Act onPress={() => void drop()}>{w.letter.drop}</Act> : null}
            </Acts>
            {d.status === 'draft' || d.status === 'approved' ? (
              <Words as="small" tone="mute">
                {d.canApprove ? say.note : d.canMarkSent ? say.noteSent : w.letter.other}
              </Words>
            ) : null}
          </>
        )
      }
    >
      {d ? (
        <View style={[{ gap: 12, padding: 18, borderRadius: corners.choice, backgroundColor: c.paper }, edge(c.hair)]}>
          <Words weight="600" record="whole" align={side}>
            {d.title}
          </Words>
          <Words record="whole" align={side}>
            {body}
          </Words>
        </View>
      ) : read.isError ? (
        <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'rows', count: 3 }]} />
      )}
    </Panel>
  );
}

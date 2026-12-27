import { useState } from 'react';
import { View } from 'react-native';
import { interpolate, personName, reportPaperWords, slipDay } from '@almodeer/i18n';
import { Act, Acts, Answers, ByHand, Field, Go, Loading, NotLoaded, NotSaved, Panel, Row, Rows, useLook, Words } from '../kit';
import { Asked } from '../reports/paper/panels';
import { Note, opened } from './giving';
import type { Made } from './made';

export interface MadeLink {
  id: string;
  madeBy: string;
  madeOn: string;
  expiresOn: string;
  revokedOn: string | null;
  lastOpenedOn: string | null;
  opens: number;
  /** Older: it was made for the paper as it was approved before. */
  state: 'live' | 'expired' | 'revoked' | 'older';
}

interface LinksProps {
  title: string;
  sub: string;
  read: { data?: { links: readonly MadeLink[] } | undefined; isPending: boolean; error: unknown; refetch: () => unknown };
  today: string;
  /** Whether this person makes links and stops them, and why no new one is made now. */
  may: boolean;
  shut: string;
  limits: { min: number; max: number; standard: number };
  /** The one just made, which is shown only now. */
  made: Made | null;
  link: { isPending: boolean; error: unknown };
  stop: { isPending: boolean; variables: string | undefined; error: unknown };
  /** Stopping one stays possible where no new one is made. */
  stops?: boolean;
  why: (error: unknown) => string | undefined;
  onLink: (days: number) => Promise<boolean>;
  onStop: (id: string) => void;
  onClose: () => void;
}

const OTHER = 'other';

/** Every link that was made to a paper: how long each opens, how often it was opened, and the way to stop one. A new one opens as long as is said here. */
export function Links({ title, sub, read, today, may, shut, limits, made, link, stop, stops = may, why, onLink, onStop, onClose }: LinksProps) {
  const { locale } = useLook();
  const w = reportPaperWords(locale).links;
  const [choice, setChoice] = useState<string>(String(limits.standard));
  const [typed, setTyped] = useState('');
  const [refused, setRefused] = useState(false);
  const date = (day: string) => slipDay({ locale, today }, day);
  const days = Number(choice === OTHER ? typed : choice);
  const right = Number.isInteger(days) && days >= limits.min && days <= limits.max;
  const { data } = read;
  return (
    <Panel
      open
      onClose={onClose}
      title={title}
      sub={sub}
      foot={
        may ? (
          <>
            <Acts>
              <Go waiting={link.isPending} notYet={right ? null : w.range} onPress={() => void onLink(days).then((ok) => setRefused(!ok))}>
                {link.isPending ? w.making : w.make}
              </Go>
            </Acts>
            {link.error ? <NotSaved asked="link" error={link.error} why={why(link.error)} /> : null}
          </>
        ) : undefined
      }
    >
      {read.isPending ? (
        <Loading blocks={[{ kind: 'rows', count: 2 }]} />
      ) : !data ? (
        <NotLoaded error={read.error} onRetry={() => void read.refetch()} />
      ) : (
        <View style={{ gap: 26 }}>
          {may ? (
            <Asked title={w.days}>
              <Answers label={w.days} answers={[...([7, 30, 90] as const).map((n) => ({ id: String(n), words: w.choices[n] })), { id: OTHER, words: w.choices.other }]} chosen={choice} onAnswer={setChoice} />
              {choice === OTHER ? (
                <View style={{ marginTop: 14 }}>
                  <Field label={w.days} kind="number" focused help={w.range} value={typed} onChange={setTyped} />
                </View>
              ) : null}
            </Asked>
          ) : (
            <Note>{shut}</Note>
          )}
          {made ? (
            <Asked title={w.shown} note={w.shownNote}>
              <View testID="live-link-url">
                {refused ? (
                  <ByHand words={made.url} link />
                ) : (
                  <Words as="note" record="whole">
                    {made.url}
                  </Words>
                )}
              </View>
            </Asked>
          ) : null}
          <Asked title={w.made}>
            {data.links.length ? (
              <Rows label={w.made}>
                {data.links.map((l) => (
                  <Row
                    key={l.id}
                    name={<>{interpolate({ live: w.until, expired: w.ended, revoked: w.stopped, older: w.older }[l.state], { date: date(l.state === 'revoked' ? (l.revokedOn ?? l.expiresOn) : l.expiresOn) })}</>}
                    note={`${interpolate(w.by, { date: date(l.madeOn), name: personName(locale, l.madeBy) })}. ${opened(locale, date, l)}`}
                    end={
                      stops && l.state === 'live' ? (
                        <Act small waiting={stop.isPending && stop.variables === l.id} said={interpolate(w.stopSaid, { date: date(l.madeOn) })} onPress={() => onStop(l.id)}>
                          {w.stop}
                        </Act>
                      ) : undefined
                    }
                  />
                ))}
              </Rows>
            ) : (
              <Note>{w.none}</Note>
            )}
            {stop.error ? <NotSaved error={stop.error} why={why(stop.error)} /> : null}
          </Asked>
        </View>
      )}
    </Panel>
  );
}

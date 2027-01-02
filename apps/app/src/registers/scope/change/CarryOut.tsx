import { View } from 'react-native';
import type { ChangePart } from '@almodeer/domain';
import { interpolate, scopePageWords, slipDay } from '@almodeer/i18n';
import { Act, Heading, Menu, Row, Rows, useLook, Words } from '../../../kit';
import { useSaving } from '../../../lib/useSaving';
import { Refused } from '../../Refused';
import type { ChangeActs, ChangeSeen } from './contract';
import { carryHref } from './hrefs';

/**
 * What a signed change asks for in the project, since signing it changes nothing by itself: each part in the change request's own words, with
 * the one press that does it. What was done or set aside says so, and can be taken back.
 */
export function CarryOut({ seen: { page, readOnly, backlog }, acts }: { seen: ChangeSeen; acts: ChangeActs }) {
  const { locale, m } = useLook();
  const change = scopePageWords(locale).change;
  const w = change.carry;
  const { busy, error, save } = useSaving();
  const { parts, id } = page.request;
  if (!parts?.length) return null;
  const pm = page.isPm && !readOnly;
  const toBacklog = (part: ChangePart) => part === 'work' && !!backlog?.canAdd;
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <Heading size="name">{w.title}</Heading>
        <Words>{w.note}</Words>
        {page.isPm ? null : <Words tone="mute">{w.waits}</Words>}
      </View>
      <Rows label={w.title}>
        {parts.map(({ part, words, carried }) => (
          <Row
            key={part}
            name={<>{w.part[part]}</>}
            note={<Words record="whole">{words}</Words>}
            acts={
              carried ? (
                <>
                  <Words as="note" tone="mute">
                    {interpolate(carried.as === 'done' ? w.isDone : w.isAside, { day: slipDay({ locale, today: page.today }, carried.on) })}
                  </Words>
                  {pm ? <Act small waiting={busy} said={`${w.back}: ${w.part[part]}`} onPress={() => save(() => acts.carry(part, null))}>{w.back}</Act> : null}
                </>
              ) : pm ? (
                <>
                  {toBacklog(part) ? <Act waiting={busy} onPress={() => save(acts.toBacklog)}>{m.sprints.request.add}</Act> : <Act href={carryHref(part, id)}>{w.act[part]}</Act>}
                  <Menu
                    label={`${change.menu}: ${w.part[part]}`}
                    button={(way) => (
                      <Act {...way} said={`${change.menu}: ${w.part[part]}`}>
                        {change.menu}
                      </Act>
                    )}
                    groups={[
                      [
                        { words: w.done, onPress: () => save(() => acts.carry(part, 'done')) },
                        { words: w.aside, onPress: () => save(() => acts.carry(part, 'aside')) },
                      ],
                    ]}
                  />
                </>
              ) : undefined
            }
          />
        ))}
      </Rows>
      {error ? <Refused error={error} /> : null}
    </View>
  );
}

import { useId, useState } from 'react';
import { View } from 'react-native';
import { signInWords } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Second } from '../kit/parts/Buttons';
import { Field } from '../kit/parts/Fields';
import { Row } from '../kit/parts/Rows';
import { Unfolds } from '../kit/parts/Unfolds';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { Face, type Side } from '../drawings/marks';
import type { ServerConfig } from '../lib/auth';
import { Spinner } from '../ui/Spinner';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretUpIcon, EnvelopeSimpleIcon } from '../ui/icons';
import { initialsOf } from '../ui/initials';
import { domProps } from '../ui/web';
import { WhatWentWrong } from './WhatWentWrong';
import type { Wrong } from './useSignIn';

type Person = ServerConfig['devUsers'][number];

/** Two columns of names from this width, in the reader's own size of letters. */
const TWO = 480;
const GAP = 24;

const sideOf = ({ orgRole, projectRole }: Person): Side => (projectRole === 'client_rep' ? 'client' : projectRole === 'vendor_rep' ? 'vendor' : orgRole === 'guest' ? 'none' : 'us');

/**
 * The demo organisation's people, one press from being signed in as them, where the server allows it. Beside other ways in it
 * stands folded, since it is for those who build the app. Where it is the only one it is open, and nothing folds it away.
 */
export function Development({ people, only, going, wrong, onChoose }: { people: readonly Person[]; only: boolean; going: string | null; wrong: Wrong | null; onChoose: (email: string) => void }) {
  const { c, locale, m, scale } = useLook();
  const w = signInWords(locale).dev;
  const [unfolded, setUnfolded] = useState(false);
  const open = only || unfolded;
  const [width, setWidth] = useState(0);
  const [address, setAddress] = useState<string | null>(null);
  const [lacking, setLacking] = useState(false);
  const list = useId();
  const share = width / scale >= TWO ? (width - GAP) / 2 : width;
  const choose = (email: string) => () => (going ? undefined : onChoose(email));
  const typed = address?.trim() ?? '';
  const go = () => (typed.includes('@') ? choose(typed)() : setLacking(true));
  const cell = { width: share, borderTopWidth: 1, borderColor: c.hair };
  return (
    <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ alignSelf: 'stretch' }}>
      {only ? (
        <Words as="note" weight="500" tone="mute" style={{ marginBottom: 8 }}>
          {w.title}
        </Words>
      ) : (
        <Target to={{ onPress: () => setUnfolded(!open) }} aria-expanded={open} {...domProps({ 'aria-controls': open ? list : undefined })} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
          {({ hovered }) => (
            <>
              <Words as="note" weight="500" tone={hovered ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
                {w.title}
              </Words>
              <Icon icon={open ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={c.mute} />
            </>
          )}
        </Target>
      )}
      {wrong?.why === 'dev' ? (
        <View style={{ marginTop: 4, marginBottom: 16 }}>
          <WhatWentWrong why={wrong.why} />
        </View>
      ) : null}
      <Unfolds open={open && width > 0}>
        <View role="list" id={list} aria-label={w.title} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP }}>
          {people.map((one) => (
            <View key={one.email} role="listitem" style={cell}>
              <Row
                face={<Face initials={initialsOf(one.name)} side={sideOf(one)} size="small" />}
                name={one.name}
                plain
                note={one.projectRole ? m.projectRoles[one.projectRole] : m.orgRoles[one.orgRole]}
                end={going === one.email ? <Spinner color={c.ink} label={null} /> : undefined}
                open={{ onPress: choose(one.email) }}
              />
            </View>
          ))}
          {address === null ? (
            <View role="listitem" style={cell}>
              <Row
                face={
                  <View style={{ width: 32, alignItems: 'center' }}>
                    <Icon icon={EnvelopeSimpleIcon} size={20} color={c.mute} />
                  </View>
                }
                name={<Words weight="500">{w.other}</Words>}
                open={{ onPress: () => setAddress('') }}
              />
            </View>
          ) : null}
        </View>
        {address === null ? null : (
          <View style={{ marginTop: 20, gap: 16, maxWidth: 440 * scale }}>
            <Field label={w.address} help={w.help} kind="email" value={address} onChange={(to) => { setLacking(false); setAddress(to); }} error={lacking ? w.lacking : undefined} onSubmit={go} focused />
            <Second onPress={go} waiting={!!typed && going === typed}>
              {w.go}
            </Second>
          </View>
        )}
      </Unfolds>
    </View>
  );
}

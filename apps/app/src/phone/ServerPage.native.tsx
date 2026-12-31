import { useState } from 'react';
import { View } from 'react-native';
import { serverPageWords, type AddressFault } from '@almodeer/i18n';
import { Alone } from '../kit/Alone';
import { useLook } from '../kit/look';
import { Act, Go } from '../kit/parts/Buttons';
import { Field } from '../kit/parts/Fields';
import { LargeThing } from '../kit/parts/LargeThing';
import { Words } from '../kit/Words';
import { Top } from '../signIn/Top';
import { serverOf, shown } from './address';
import { useSaysOpened } from './opened.native';
import { goTo, stayHere } from './server.native';

/** The first opening of the phone app: which server it talks to. `now`: the one it has, where somebody wants another. */
export function ServerPage({ now }: { now: string }) {
  useSaysOpened();
  const { columns, layout, locale } = useLook();
  const w = serverPageWords(locale);
  const [typed, setTyped] = useState('');
  const [asking, setAsking] = useState(false);
  const [wrong, setWrong] = useState<{ why: AddressFault; at: string } | null>(null);
  const go = async () => {
    if (asking) return;
    setAsking(true);
    setWrong(null);
    const why = await goTo(typed);
    // Where it worked, this page is gone.
    if (!why) return;
    setWrong({ why, at: shown(serverOf(typed) ?? '') });
    setAsking(false);
  };
  return (
    <Alone
      head={
        // Where sign-in has it too, so that it stands still from one to the other.
        <View style={layout === 'phone' ? { padding: 12 } : { paddingTop: 24, paddingBottom: 16, paddingStart: columns.start, paddingEnd: columns.end }}>
          <Top />
        </View>
      }
      foot={
        <View style={{ gap: 12 }}>
          <Go wide waiting={asking} onPress={() => void go()}>
            {w.go}
          </Go>
          {now ? (
            <View style={{ alignSelf: 'center' }}>
              <Act onPress={stayHere}>{w.stayAt(shown(now))}</Act>
            </View>
          ) : null}
        </View>
      }
    >
      <View style={{ gap: 24 }}>
        <View style={{ gap: 10 }}>
          <LargeThing says={{ lines: w.large }} />
          <Words tone="mute">{w.says}</Words>
        </View>
        <Field
          kind="address"
          label={w.address}
          placeholder={w.looksLike}
          value={typed}
          onChange={(value) => {
            setTyped(value);
            setWrong(null);
          }}
          onSubmit={() => void go()}
          help={w.help}
          error={wrong && w.wrongAt(wrong.why, wrong.at)}
        />
      </View>
    </Alone>
  );
}

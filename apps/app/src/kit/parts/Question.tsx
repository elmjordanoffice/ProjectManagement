import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { Quiet, useLook } from '../look';
import { Words } from '../Words';
import { Settled } from './Choosing';
import type { QuestionProps } from './contract';
import { SourceLink } from './Source';
import { useTell } from './tell';

/**
 * One question to another company: as a person would ask it, the fact that makes it matter, its answers, and what it
 * stands on. An answered one stays where it is until the page is left, with only the answer in ink, so nothing moves
 * under someone who is on the phone. "Not yet" is recorded and answers nothing: it keeps its ink.
 */
export function Question({ id, title, size = 'name', level = size === 'title' ? 2 : 3, source, proof, answers, note, state, recorded }: QuestionProps) {
  const { locale } = useLook();
  const tell = useTell();
  const answered = state === 'answered';
  const record = recorded ?? (answered ? partsWords(locale).recorded : null);
  const said = typeof record === 'string' ? record : null;
  const was = useRef(state);
  useEffect(() => {
    if (was.current !== state && state !== 'open' && said) tell(said);
    was.current = state;
  }, [state, said, tell]);
  return (
    <View id={id} role="group" aria-label={title} style={{ alignSelf: 'stretch' }}>
      <Quiet on={answered}>
        <Words as={size} heading={level} landing>
          {title}
          {source ? ' ' : null}
          {source ? <SourceLink source={source} /> : null}
        </Words>
        {proof}
      </Quiet>
      <Settled.Provider value={answered}>
        <View style={{ marginTop: 14 }}>{answers}</View>
      </Settled.Provider>
      {note && !answered ? (
        <Words as="note" tone="mute" balance style={{ marginTop: 12 }}>
          {note}
        </Words>
      ) : null}
      {record ? (
        <Words as="note" tone={answered ? 'mute' : 'ink'} style={{ marginTop: 8 }}>
          {record}
        </Words>
      ) : null}
    </View>
  );
}

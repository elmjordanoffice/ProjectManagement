import { useEffect, useId, useRef } from 'react';
import { View } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import { useLook } from '../look';
import { Act, Acts, Done, Go, Second } from './Buttons';
import type { MessageButtonProps, MessageStep } from './contract';
import { useTell } from './tell';

/**
 * One place for one message: the button that asks for it, "Read and send" in the same weight once it is drafted, and
 * what was done once it was sent, each with its way back.
 */
export function MessageButton({ name, step, as, wide, small, arrow, onDraft, onRead, onUndo }: MessageButtonProps) {
  const { locale } = useLook();
  const w = partsWords(locale);
  const tell = useTell();
  const place = useId();
  const was = useRef<MessageStep>(step);
  useEffect(() => {
    if (step === 'drafted' && was.current !== 'drafted' && was.current !== 'sent') tell(w.send.drafted);
    was.current = step;
  }, [step, tell, w]);
  if (step === 'sent') return <Done words={w.send.sent} undo={onUndo} landing={place} />;
  const drafted = step === 'drafted';
  const words = drafted ? w.send.read : name;
  const press = drafted ? onRead : onDraft;
  const waiting = step === 'drafting';
  const button =
    as === 'act' ? (
      <Act small={small} onPress={press} landing={place} waiting={waiting}>
        {words}
      </Act>
    ) : as === 'go' ? (
      <Go onPress={press} arrow={arrow} wide={wide} small={small} waiting={waiting} landing={place}>
        {words}
      </Go>
    ) : (
      <Second onPress={press} wide={wide} small={small} waiting={waiting} landing={place}>
        {words}
      </Second>
    );
  const undo = drafted ? (
    <Act small onPress={onUndo} landing={place} leaves>
      {w.undo}
    </Act>
  ) : null;
  if (!wide) {
    return (
      <Acts>
        {button}
        {undo}
      </Acts>
    );
  }
  return (
    <View style={{ alignSelf: 'stretch', gap: 2 }}>
      {button}
      {undo ? <Acts centred>{undo}</Acts> : null}
    </View>
  );
}

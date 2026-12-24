import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Text } from 'react-native';
import { keepTogether } from '@almodeer/i18n';
import { domProps, isWeb, web } from '../../ui/web';
import { useLook } from '../look';
import { Words, type TextNode, type WordsProps } from '../Words';
import { stretches, type Marked, type Stretch } from './runs';

export interface DottedProps extends Omit<WordsProps, 'children'> {
  /** What stands before the rest in a heavier weight: the name of the thing that the sentence is about. */
  lead?: string;
  text: string;
  /** The places in `text` that open where they came from. */
  marks: readonly Marked[];
  onOpen?: ((mark: string) => void) | undefined;
  /** What a press does, for someone who can't see the dotted line: "15 June 2027, open where it comes from". */
  opens: (words: string) => string;
}

/** A sentence of a sheet whose figures open where they came from: a dotted line under each. */
export function Dotted({ lead, text, marks, onOpen, opens, ...words }: DottedProps) {
  const [lit, setLit] = useState(false);
  const cut = useMemo(() => stretches(text, marks), [text, marks]);
  return (
    <Words record="whole" balance={false} {...words}>
      {lead ? <Words weight="600">{lead}</Words> : null}
      {cut.map((s) => (
        <Said key={s.start} of={s} lit={lit} setLit={setLit} press={onOpen} opens={opens} name={text} ref={undefined} />
      ))}
    </Words>
  );
}

/** Words of a sheet that have one mark, or none. */
export function Said({ of, lit, setLit, press, opens, name, ref }: { of: Stretch; lit: boolean; setLit: (lit: boolean) => void; press: ((mark: string) => void) | undefined; opens: ((words: string) => string) | undefined; name: string; ref: Ref<TextNode> | undefined }) {
  const { c, rtl, keyboard, focusRing } = useLook();
  const [focused, setFocused] = useState(false);
  const { mark } = of;
  const button = mark && press && opens;
  const node = useRef<TextNode>(null);
  useImperativeHandle(ref, () => node.current as TextNode);
  // Words that are a button's own element stand in a box, and break the line they are in. So the role is written on them here.
  useLayoutEffect(() => {
    if (isWeb && button) (node.current as unknown as HTMLElement).setAttribute('role', 'button');
  });
  const words = of.runs.map((r, i) =>
    r.hit ? (
      <Text key={i} style={[{ backgroundColor: r.hit.on ? undefined : c.fill }, web({ borderRadius: 4, boxShadow: `0 0 0 ${r.hit.on ? `1.5px ${c.ink}` : `1px ${c.fill}`}`, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }), isWeb || !r.hit.on ? null : { backgroundColor: c.planned }]}>
        {keepTogether(r.text)}
      </Text>
    ) : (
      keepTogether(r.text)
    ),
  );
  if (!mark) return words;
  const own = name.slice(of.start, of.start + of.runs.reduce((n, r) => n + r.text.length, 0));
  return (
    <Text
      ref={node}
      onPress={press ? () => press(mark.id) : undefined}
      role={button && !isWeb ? 'button' : undefined}
      aria-label={button ? button(own) : undefined}
      {...domProps({ tabIndex: button ? 0 : undefined, 'aria-haspopup': button ? 'dialog' : undefined, 'data-mark': mark.id })}
      {...(isWeb
        ? {
            onMouseEnter: () => setLit(true),
            onMouseLeave: () => setLit(false),
            onFocus: button ? () => setFocused(true) : undefined,
            onBlur: button ? () => setFocused(false) : undefined,
            onKeyDown: button
              ? (e: { key: string; preventDefault: () => void }) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  press(mark.id);
                }
              : undefined,
          }
        : null)}
      style={[
        { textDecorationLine: 'underline', textDecorationStyle: mark.asks ? 'solid' : 'dotted', textDecorationColor: mark.asks || lit || focused ? c.ink : c.control },
        web({
          textDecorationThickness: mark.asks ? '2px' : '1px',
          textUnderlineOffset: rtl ? '7px' : '5px',
          textDecorationSkipInk: 'none',
          cursor: press ? 'pointer' : undefined,
          outline: focused && keyboard ? `${focusRing}px solid ${c.focus}` : 'none',
          outlineOffset: '2px',
          borderRadius: 4,
        }),
      ]}
    >
      {words}
    </Text>
  );
}

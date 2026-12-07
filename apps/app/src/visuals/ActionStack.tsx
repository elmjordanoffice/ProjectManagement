/**
 * The stack of action cards under the Today ring (docs/redesign.md section 3): each card says one
 * thing that needs the person, with one button. The first few show; the rest wait under the last
 * card, which shows the edges of the cards beneath it, until the person opens them.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, Press, Reveal, Status, Text } from '../ui';
import { stackWindow } from './names';

export interface ActionCard {
  key: string;
  title: string;
  /**
   * The title is words a person typed, such as a task's name, whose direction is not known: it takes
   * its direction from its first letter. A sentence the app writes runs in the interface's direction,
   * even when it opens with an English name on an Arabic page (docs/design-system.md section 11).
   */
  userTitle?: boolean;
  /** A line above the title: what kind of thing this is, or whose. */
  eyebrow?: string;
  detail?: string;
  /** Late or at risk, always with its word (docs/design-system.md section 14.2). */
  flag?: { word: string; tone: 'red' | 'amber' };
  /** An avatar or a stone before the words. */
  leading?: ReactNode;
  /** The card's one button; a card that says nothing needs the person has none. */
  action?: { label: string; onPress: () => void };
  /** Opens what the card is about. */
  onOpen?: () => void;
  /** How the card's words are announced when they open something: a link to a page, or a button that acts on this screen. */
  opens?: 'link' | 'button';
  testID?: string;
}

/** The edges of the cards still in the stack, under the last one shown. Decorative: the button below counts them. */
function Edges({ count }: { count: number }) {
  const t = useTheme();
  return (
    <View aria-hidden pointerEvents="none">
      {Array.from({ length: Math.min(count, 2) }, (_, i) => (
        <View
          key={i}
          style={{
            height: 6,
            marginHorizontal: space[3] * (i + 1),
            borderBottomStartRadius: radius.s,
            borderBottomEndRadius: radius.s,
            borderCurve: 'continuous',
            backgroundColor: t.c.card,
            borderWidth: 1,
            borderTopWidth: 0,
            borderColor: t.prefs.moreContrast ? t.c.controlLine : t.c.cardEdge,
          }}
        />
      ))}
    </View>
  );
}

function ActionCardView({ card, primary }: { card: ActionCard; primary: boolean }) {
  const t = useTheme();
  const words = (
    <View style={{ flex: 1, gap: space[1] }}>
      {card.eyebrow ? (
        // On a phone no word is smaller than 13 points.
        <Text variant={t.layout === 'phone' ? 'footnote' : 'caption'} tone="muted">
          {card.eyebrow}
        </Text>
      ) : null}
      <Text variant="headline" autoDirection={card.userTitle} testID={card.testID}>
        {card.title}
      </Text>
      {card.detail ? (
        <Text variant="body" tone="muted">
          {card.detail}
        </Text>
      ) : null}
      {card.flag ? <Status tone={card.flag.tone} label={card.flag.word} /> : null}
    </View>
  );
  return (
    <Card padding={space[4]}>
      <View style={{ gap: space[3] }}>
        <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
          {card.leading}
          {card.onOpen ? (
            <Press role={card.opens ?? 'link'} onPress={card.onOpen} style={{ flex: 1, borderRadius: radius.s }}>
              {words}
            </Press>
          ) : (
            words
          )}
        </View>
        {card.action ? <Button label={card.action.label} variant={primary ? 'primary' : 'secondary'} onPress={card.action.onPress} /> : null}
      </View>
    </Card>
  );
}

/**
 * `primary`: whether the first card's button is the screen's one main action, in orange; a stack
 * under another that already holds it gives every card a quiet button.
 */
export function ActionStack({ cards, label, max = 3, primary = true }: { cards: readonly ActionCard[]; label: string; max?: number; primary?: boolean }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const { shown, hidden } = stackWindow(cards, max, open);
  if (cards.length === 0) return null;
  return (
    <View style={{ gap: space[3] }}>
      <View role="list" aria-label={label} style={{ gap: space[3] }}>
        {shown.map((card, i) => (
          <Reveal key={card.key} order={i}>
            <View role="listitem">
              <ActionCardView card={card} primary={primary && i === 0} />
              {i === shown.length - 1 && hidden > 0 ? <Edges count={hidden} /> : null}
            </View>
          </Reveal>
        ))}
      </View>
      {cards.length > max ? (
        <Button
          variant="quiet"
          label={open ? t.m.visuals.stack.fewer : pluralise(t.locale, t.m.visuals.stack.more, hidden)}
          aria-expanded={open}
          onPress={() => setOpen((o) => !o)}
        />
      ) : null}
    </View>
  );
}

/** One slide, or the email, opened to be changed: its words in fields, and for a slide its place among the others. What is typed is kept as it is typed. */
import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';
import { LIMITS } from '@almodeer/domain';
import { interpolate, kickoffPageWords, planPageWords } from '@almodeer/i18n';
import { Act, Acts, Field, NotSaved, Panel, Second, useLanding, useLook, useTell, Words } from '../kit';
import { letterOf, MOST, slidesOf, withSlides, type Slide } from './kickoffContent';
import { BothStand } from './SectionPanel';
import { CitesList } from './sheet/Cites';
import type { KickoffDesk } from './useKickoffPaper';
import { useTakeOut } from './useTakeOut';

interface PaperPanelProps {
  desk: KickoffDesk;
  why: (error: unknown) => string;
  onClose: () => void;
}

/** What has to be there before the words can be kept, in the reader's words. */
export function useLacks({ lacks }: KickoffDesk): string | null {
  const { locale } = useLook();
  return lacks && kickoffPageWords(locale).unfit[lacks];
}

function Kept({ desk, title, why, onClose, children }: PaperPanelProps & { title: string; children: ReactNode }) {
  const { locale } = useLook();
  const w = planPageWords(locale);
  const { failed, saving } = desk.written;
  const needs = useLacks(desk);
  return (
    <Panel
      open
      fills
      onClose={onClose}
      title={title}
      foot={
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16, rowGap: 6 }}>
            <Second onPress={onClose}>{w.edit.done}</Second>
            {failed && !needs ? (
              <Act onPress={() => void desk.flush()}>{w.saveAgain}</Act>
            ) : (
              <Words as="note" tone={needs ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
                {needs ?? (saving ? w.saving : w.saves)}
              </Words>
            )}
          </View>
          {failed && !needs ? <NotSaved error={failed} why={why(failed)} /> : null}
        </>
      }
    >
      {children}
    </Panel>
  );
}

export function SlidePanel({ slide: id, ...of }: PaperPanelProps & { slide: string }) {
  const { desk, onClose } = of;
  const { locale } = useLook();
  const land = useLanding();
  const tell = useTell();
  const takeOut = useTakeOut(desk);
  const w = kickoffPageWords(locale);
  const slides = slidesOf(desk.kept);
  const at = slides.findIndex((s) => s.id === id);
  const slide = slides[at];
  // Someone else took it out meanwhile, so there is nothing left to change here.
  const gone = !slide;
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (gone) close.current();
  }, [gone]);
  if (!slide) return null;
  const write = (next: Slide[]) => desk.write('slides', withSlides(next));
  const put = (next: Partial<Slide>) => write(slides.map((s) => (s.id === id ? { ...s, ...next } : s)));
  // One that nobody wrote in is no slide.
  const blank = !slide.title.trim() && !slide.points.some((p) => p.trim());
  const out = () => {
    if (blank) write(slides.filter((s) => s.id !== id));
    else takeOut('slides', id, interpolate(w.edit.took, { number: String(at + 1) }));
    onClose();
    land('slide:add');
  };
  const move = () => {
    const next = [...slides];
    [next[at - 1], next[at]] = [slide, next[at - 1]!];
    write(next);
    tell(interpolate(w.edit.place, { number: String(at), count: String(slides.length) }));
    // First, it can't go further up, and one Enter too many does nothing in its title.
    if (at === 1) land('slide:title');
  };
  return (
    <Kept {...of} onClose={blank ? out : onClose} title={interpolate(w.edit.slide, { number: String(at + 1) })}>
      <BothStand of={desk} section="slides" title={w.edit.slides} />
      <View style={{ rowGap: 20 }}>
        <Field label={w.outline.begin} landing="slide:title" focused value={slide.title} onChange={(title) => put({ title: title.slice(0, LIMITS.cell) })} />
        <Field label={w.outline.points} help={interpolate(w.outline.perLine, { most: String(MOST.points) })} kind="lines" value={slide.points.join('\n')} onChange={(said) => put({ points: said ? said.split('\n').slice(0, MOST.points).map((p) => p.slice(0, LIMITS.item)) : [] })} />
        <CitesList refs={slide.refs} across />
        <Acts>
          {at ? (
            <Act landing="slide:up" onPress={move}>
              {w.edit.up}
            </Act>
          ) : null}
          <Act landing="slide:out" onPress={out}>
            {w.edit.out}
          </Act>
        </Acts>
      </View>
    </Kept>
  );
}

export function EmailPanel(of: PaperPanelProps) {
  const { desk } = of;
  const { locale } = useLook();
  const w = kickoffPageWords(locale);
  const { subject, body } = letterOf(desk.kept);
  const { subject: about, body: text } = desk.kept;
  return (
    <Kept {...of} title={w.edit.email}>
      <BothStand of={desk} section="subject" title={w.email.subject} />
      <BothStand of={desk} section="body" title={w.email.text} />
      <View style={{ rowGap: 20 }}>
        <Field label={w.email.subject} value={subject} onChange={(said) => about?.block === 'text' && desk.write('subject', { ...about, text: said.slice(0, LIMITS.cell) })} />
        <Field label={w.email.text} kind="lines" focused value={body} onChange={(said) => text?.block === 'text' && desk.write('body', { ...text, text: said.slice(0, LIMITS.text) })} />
      </View>
    </Kept>
  );
}

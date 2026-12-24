import { View } from 'react-native';
import { scopePageWords, type Locale } from '@almodeer/i18n';
import { Filter, Heading, useLook, Words } from '../../../kit';
import { Ground } from '../../../kit/Ground';
import { Speaks } from '../../../kit/look';
import { domProps } from '../../../ui/web';
import type { RequestDocument } from './contract';
import { Said } from './Said';

type Document = RequestDocument['doc'];
type Block = Document['sections'][number]['blocks'][number];

const SHEET = 720;
const INSIDE = { desktop: 64, tablet: 48, phone: 20 } as const;

/** The change request as its reader gets it: a sheet on the page's quiet ground, in the language it is read in. */
export function DocSheet({ doc, language, onLanguage }: { doc: Document; language: Locale; onLanguage: (language: Locale) => void }) {
  const { c, locale, layout, lift, m } = useLook();
  const w = scopePageWords(locale).change;
  const phone = layout === 'phone';
  return (
    <View style={{ gap: 16, maxWidth: SHEET }}>
      <Heading
        end={
          <Filter
            label={w.read}
            kinds={[
              { id: 'en', words: m.plans.english },
              { id: 'ar', words: m.plans.arabic },
            ]}
            chosen={language}
            onChoose={onLanguage}
          />
        }
      >
        {w.asRead}
      </Heading>
      <Ground of="raised" style={{ alignSelf: 'stretch', borderRadius: 4, boxShadow: lift, paddingVertical: phone ? 28 : 56, paddingHorizontal: INSIDE[layout] }}>
        <Speaks language={doc.language}>
          <View {...domProps({ lang: doc.language, dir: doc.language === 'ar' ? 'rtl' : 'ltr' })} style={{ gap: phone ? 26 : 32, direction: doc.language === 'ar' ? 'rtl' : 'ltr' }}>
            <View style={{ gap: 6 }}>
              <Words as="title" heading={3}>
                {doc.title}
              </Words>
              {doc.meta.map((line) => (
                <Words key={line} as="note" tone="mute">
                  {line}
                </Words>
              ))}
            </View>
            {doc.sections.map(({ heading, blocks }) => (
              <View key={heading} style={{ gap: 10 }}>
                <Words as="name" heading={3}>
                  {heading}
                </Words>
                {blocks.map((block, i) => (
                  <Laid key={i} block={block} />
                ))}
              </View>
            ))}
            {doc.footer ? (
              <Words as="small" tone="mute" style={{ paddingTop: 14, borderTopWidth: 1, borderColor: c.hair }}>
                {doc.footer}
              </Words>
            ) : null}
          </View>
        </Speaks>
      </Ground>
    </View>
  );
}

function Laid({ block }: { block: Block }) {
  const { c, layout } = useLook();
  const across = layout === 'phone' ? null : ({ flexDirection: 'row', columnGap: 24 } as const);
  switch (block.type) {
    case 'paragraph':
      return <Said>{block.text}</Said>;
    case 'note':
      return (
        <Words as="note" tone="mute">
          {block.text}
        </Words>
      );
    case 'fields':
      return (
        <View>
          {block.rows.map(({ label, value }, i) => (
            <View key={label} style={[across, { alignItems: across ? 'baseline' : 'stretch', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderColor: c.hair }]}>
              <Words as="note" tone="mute" style={across ? { flexGrow: 2, flexShrink: 1, flexBasis: 0 } : undefined}>
                {label}
              </Words>
              <Said style={across ? { flexGrow: 5, flexShrink: 1, flexBasis: 0 } : undefined}>{value}</Said>
            </View>
          ))}
        </View>
      );
    case 'signatures':
      return (
        <View style={[across, { rowGap: 28 }]}>
          {block.parties.map(({ heading, lines }) => (
            <View key={heading} style={{ flexGrow: 1, flexShrink: 1, flexBasis: across ? 0 : undefined }}>
              <Words weight="600">{heading}</Words>
              {lines.map((line) => (
                <Words key={line} as="note" tone="mute" style={{ paddingTop: 22, paddingBottom: 6, borderBottomWidth: 1, borderColor: c.planned }}>
                  {line}
                </Words>
              ))}
            </View>
          ))}
        </View>
      );
    // A change request is laid out from the four above and nothing else.
    default:
      return null;
  }
}

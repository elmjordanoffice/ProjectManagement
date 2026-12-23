import { Text } from 'react-native';
import { useLook } from '../../kit';
import { domProps } from '../../ui/web';
import { sentenceAt, type ClauseAt } from '../clauseAt';

/** The contract's own sentence where the page is about it: in ink, in its marks and in its own language, whatever the reader's. It still starts at the reading side. */
export function Contracted({ at }: { at: ClauseAt }) {
  const { c, rtl, letters } = useLook();
  const own = at.language === 'ar' ? 'rtl' : 'ltr';
  const [opening, closing] = at.language === 'ar' ? ['«', '»'] : ['“', '”'];
  return (
    <Text {...domProps({ lang: at.language, dir: own })} style={[letters('body', { script: at.language }), { color: c.ink, textAlign: rtl ? 'right' : 'left', writingDirection: own }]}>
      {`${opening}${sentenceAt(at).replace(/\b(Annex|clause|Clause) (?=[A-Z\d])/g, '$1\u00a0')}${closing}`}
    </Text>
  );
}

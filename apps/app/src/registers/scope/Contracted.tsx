import { Text } from 'react-native';
import { keepTogether } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { begins } from '../../kit/side';
import { domProps } from '../../ui/web';
import { sentenceAt, type ClauseAt } from '../clauseAt';

/** The contract's own sentence where the page is about it: in ink, in its marks and in its own language, whatever the reader's. It still starts at the reading side. */
export function Contracted({ at }: { at: ClauseAt }) {
  const { c, rtl, letters } = useLook();
  const own = at.language === 'ar' ? 'rtl' : 'ltr';
  const [opening, closing] = at.language === 'ar' ? ['«', '»'] : ['“', '”'];
  return (
    <Text {...domProps({ lang: at.language, dir: own })} style={[letters('body', { script: at.language }), { color: c.ink, textAlign: begins(rtl), writingDirection: own }]}>
      {`${opening}${keepTogether(sentenceAt(at)).replace(/\bclause (?=\d)/g, 'clause\u00a0')}${closing}`}
    </Text>
  );
}

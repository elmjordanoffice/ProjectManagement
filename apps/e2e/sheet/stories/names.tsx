import { useState } from 'react';
import { View } from 'react-native';
import { Act, PageHead, Tile, TilePage, useTilesInFrame, Words } from '@/kit';
import { useSay, type Stories } from '../story';
import { manager, whole } from './frame';

/** Names that people write out in full, in both languages, of many lengths, so that at any width some are cut and some fit. */
const NAMES = [
  'National appointments and referrals platform for the health clusters of the central and eastern regions, first phase and the handover to operations',
  'Interface specification of the hospital information system, with the message formats, the error codes and the limits of each call, agreed with the vendor',
  'Usability sessions with the clinicians of both hospitals before the pilot wave starts, and one more with the front desk after the first week',
  'Write the solution design document',
  'منصة المواعيد والإحالات الوطنية للتجمعات الصحية في المنطقتين الوسطى والشرقية، المرحلة الأولى والتسليم إلى فرق التشغيل في كل تجمع',
  'جلسات قابلية الاستخدام مع الأطباء في المستشفيين قبل بدء الموجة التجريبية، وجلسة إضافية مع موظفي الاستقبال بعد الأسبوع الأول',
  'كتابة وثيقة تصميم الحل',
];

/** What a page of the older look gives up beside Deputy's panel (`PageHost`). A page of tiles keeps its width under it. */
const PANEL_ROOM = 456;

function Long({ beside: from = false }: { beside?: boolean }) {
  const say = useSay();
  const [beside, setBeside] = useState(from);
  const title = say('Long names', 'أسماء طويلة');
  useTilesInFrame({ name: title });
  return (
    <TilePage head={<PageHead title={title} end={<Act onPress={() => setBeside(!beside)}>{say('Room beside', 'مساحة جانبية')}</Act>} />}>
      <Tile size="lead" name={say('In two lines', 'في سطرين')}>
        <View style={{ gap: 12, paddingEnd: beside ? PANEL_ROOM : 0 }}>
          {NAMES.map((name) => (
            <Words key={name} record>
              {name}
            </Words>
          ))}
        </View>
      </Tile>
      <Tile size="beside" name={say('In one line, and in three', 'في سطر واحد، وفي ثلاثة')}>
        <View style={{ gap: 12 }}>
          {NAMES.map((name) => (
            <View key={name}>
              <Words as="note" record={1}>
                {name}
              </Words>
              <Words tight="panel" record="longer">
                {name}
              </Words>
            </View>
          ))}
        </View>
      </Tile>
    </TilePage>
  );
}

const stories: Stories = {
  page: whole({ facts: manager(), behind: <Long /> }),
  /** The same with room for a panel beside its names from the start. */
  beside: whole({ facts: manager(), behind: <Long beside /> }),
};
export default stories;

import type { Plural } from '../format';
import type { troubleEn } from './troubleEn';

const plural = (p: Plural): Plural => p;

/**
 * The same words in Arabic: «فات موعده» for late, «في خطر» for a commitment at risk («معرّض للخطر» is a
 * project's status), «ينتظر» for work that cannot start, «معطّل» for held up, and «متعثّر» only when a
 * person said that something blocks them.
 */
export const troubleAr: typeof troubleEn = {
  places: { done: 'أُنجز', late: 'فات موعده', at_risk: 'في خطر', on_track: 'في موعده', later: 'يبدأ لاحقًا' },
  open: 'مفتوح',
  waiting: 'ينتظر',
  stuck: 'متعثّر',
  pastPlannedDay: 'فات يومه المخطط له',
  shouldHaveStarted: 'كان ينبغي أن يبدأ',
  behind: 'أقل من المخطط له',
  reasons: {
    overdue: 'فات موعده',
    will_miss: 'المسؤول عنه يتوقع أن يفوته الموعد',
    lands_late: 'ينتهي في الخطة بعد موعد استحقاقه',
    at_risk: 'المسؤول عنه يراه في خطر',
    stuck_today: 'المسؤول عنه ذكر في الوقفة اليومية أن شيئًا يعيقه',
    held_up: 'لا يمكن أن يبدأ حتى يُنجز عمل قبله',
    behind: 'المنجز أقل مما تتوقعه الخطة حتى الآن',
  },
  days: plural({ zero: 'لا أيام', one: 'يوم واحد', two: 'يومان', few: '{count} أيام', many: '{count} يومًا', other: '{count} يوم' }),
  daysLate: plural({
    zero: 'لم يفت موعده',
    one: 'فات موعده قبل يوم واحد',
    two: 'فات موعده قبل يومين',
    few: 'فات موعده قبل {count} أيام',
    many: 'فات موعده قبل {count} يومًا',
    other: 'فات موعده قبل {count} يوم',
  }),
  piece: '«{name}» ({detail})',
  pieceAlone: '«{name}»',
  pieceLate: '«{name}»، {days}',
  yourPiece: 'عملك «{name}» ({detail})',
  yourPieceAlone: 'عملك «{name}»',
  detail: '{owners}، {days}',
  heldUpBy: 'معطّل بسبب {piece}',
  waitsFor: 'ينتظر {pieces}',
  heldUpByTwoLate: 'معطّل بسبب عملين فات موعدهما: {pieces}',
  heldUpByManyLate: plural({ few: 'معطّل بسبب {count} أعمال فات موعدها: {pieces}', many: 'معطّل بسبب {count} عملًا فات موعدها: {pieces}', other: 'معطّل بسبب {count} عمل فات موعدها: {pieces}' }),
  heldUpByTwo: 'معطّل بسبب عملين: {pieces}',
  heldUpByMany: plural({ few: 'معطّل بسبب {count} أعمال: {pieces}', many: 'معطّل بسبب {count} عملًا: {pieces}', other: 'معطّل بسبب {count} عمل: {pieces}' }),
  projectTeam: 'فريق المشروع',
  projectTeamAlone: 'فريق المشروع',
  fromTeam: plural({ one: 'تسليم واحد من فريق المشروع', two: 'تسليمين من فريق المشروع', few: '{count} تسليمات من فريق المشروع', many: '{count} تسليمًا من فريق المشروع', other: '{count} تسليم من فريق المشروع' }),
  teamWaitsOnIt: 'ينتظره فريق المشروع',
  waitOnIt: plural({ one: 'بانتظاره: {who}', two: 'بانتظاره: {who}', few: 'بانتظاره: {who}', many: 'بانتظاره: {who}', other: 'بانتظاره: {who}' }),
};

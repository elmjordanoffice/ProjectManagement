/**
 * What the phone app says of the copy of Almodeer that it talks to: at its first opening, where it has to be told which, and at
 * sign-in and where nothing answers, where another can be chosen. In a browser nobody reads this, as the address is what opened the page.
 */
import { interpolate, isolate, type Locale } from './format';

const words = {
  en: {
    large: ['Where is', 'your Almodeer?'],
    says: 'Each organisation has its own. Type the address you open it at in a browser.',
    address: 'Address',
    /** How one looks. It belongs to nobody. */
    looksLike: 'almodeer.example.com',
    help: 'The link in your invitation works here too.',
    go: 'Continue',
    stay: 'Stay with {address}',
    wrong: {
      none: 'This isn’t an address. One looks like {address}.',
      silent: 'Nothing answers at {address}. Check the address, and your connection.',
      other: 'What is at {address} isn’t Almodeer. Check the address, or ask whoever invited you.',
    },
    at: 'You sign in at {address}.',
    /** Where nothing came from it. */
    asked: 'The address in use: {address}',
    another: 'Use another address',
  },
  ar: {
    large: ['ما عنوان «المدير»', 'في مؤسستك؟'],
    says: 'لكل مؤسسة نسختها الخاصة. والعنوان المطلوب هو الذي تُفتح به في المتصفح.',
    address: 'العنوان',
    looksLike: 'almodeer.example.com',
    help: 'يصلح هنا أيضًا الرابط الوارد في الدعوة.',
    go: 'المتابعة',
    stay: 'البقاء على {address}',
    wrong: {
      none: 'هذا ليس عنوانًا. مثال على العنوان: {address}',
      silent: 'لا رد من {address}. يُرجى التحقق من العنوان ومن الاتصال بالإنترنت.',
      other: 'الموجود على {address} ليس «المدير». يُرجى التحقق من العنوان، أو سؤال صاحب الدعوة.',
    },
    at: 'تسجيل الدخول على {address}.',
    asked: 'العنوان المستخدم: {address}',
    another: 'استخدام عنوان آخر',
  },
} as const satisfies Record<Locale, unknown>;

export type AddressFault = keyof (typeof words)['en']['wrong'];

export function serverPageWords(locale: Locale) {
  const w = words[locale];
  return {
    ...w,
    stayAt: (address: string) => interpolate(w.stay, { address: isolate(address) }),
    wrongAt: (why: AddressFault, address: string) => interpolate(w.wrong[why], { address: isolate(why === 'none' ? w.looksLike : address) }),
    signInAt: (address: string) => interpolate(w.at, { address: isolate(address) }),
    askedAt: (address: string) => interpolate(w.asked, { address: isolate(address) }),
  };
}

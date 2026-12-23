/**
 * One person gets one letter. Whatever page asks for a message to the client opens this same draft, under this same name: the open questions of the contract, as the shared
 * kit writes them, and what we owe before the review can start. Once it is drafted every page says "Read and send" in its place, so nobody is asked the same thing twice.
 */
import { L, keep } from '../lib/env.mjs';
import { LETTERS as SHARED } from '../lib/letters.mjs';

export const WRITE = () => L('Message to Salma', 'رسالة إلى العميل');
export const CALL = () => L('Brief for the call', 'إحاطة المكالمة');
export const LETTERS = { questions: (state) => { const own = SHARED.questions(state); const [hello, ...rest] = own.lines; const name = rest.pop(); return { ...own, subject: keep(`${own.subject}, and your design review`), lines: [hello, ...rest, keep('The two designs your review needs, the solution design document and the prototype, are late on our side. I will tell you the day both are finished. The ten working days Clause 7.1 gives you start when you receive them.'), name] }; } };
export const MADE = { questions: WRITE };

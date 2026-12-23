import { env, L, count } from '../lib/env.mjs';
export const points = (n) => count(n, ['point', 'points'], ['نقطة واحدة', 'نقطتان', 'نقاط', 'نقطة', 'نقطة']);
export const pointsOf = (n) => count(n, ['point', 'points'], ['نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة', 'نقطة']);
export { env, L };

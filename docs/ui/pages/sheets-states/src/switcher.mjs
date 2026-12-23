/**
 * The project switcher and the account menu. Each project carries its own go-live line, so the choice is made on what it says and not on its name alone.
 * state: (none) the projects · account
 */
import today from '../../src/today.mjs';
import { over } from '../../../kit/sheets-states/moments.mjs';

/* It opens by itself for a picture, and again after a redraw, until somebody touches the page. */
let touched = false; for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { touched = true; }, { once: true, capture: true });
export default over(today, {}, { state: (o) => ({ which: o.state === 'account' ? 'account' : 'projects' }), after: (s) => { if (touched) return; setTimeout(() => { if (document.getElementById(s.which)?.hidden === false) return; [...document.querySelectorAll(`[data-menu="${s.which}"]`)].find((b) => b.getClientRects().length)?.click(); }, 60); } });

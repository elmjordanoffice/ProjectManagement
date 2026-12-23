/** The pictures beyond both languages in light at 1440 and 390: [page, state, size, language, look, more]. Dark where a page has the most colour, 820 where the layout changes, and the states a person reaches. */
const ar = (page, size, look = 'light', state = null) => [page, state, size, 'ar', look];
const en = (page, size, look = 'light', state = null) => [page, state, size, 'en', look];
export default [
  /* Arabic in the dark, where a page has the most colour. */
  ar('sponsor', 'phone', 'dark'), ar('contract', 'phone', 'dark'),
  /* Dark. */
  en('mine', 'phone', 'dark'), en('sponsor', 'desktop', 'dark'), en('client', 'desktop', 'dark'), en('budget', 'desktop', 'dark'), en('team', 'phone', 'dark'), en('health', 'desktop', 'dark'), en('stakeholders', 'phone', 'dark'), en('benefits', 'phone', 'dark'),
  /* The tablet, where the rail stands beside its own layout. */
  ...['mine', 'sponsor', 'client', 'all', 'team', 'contract', 'health', 'scope', 'budget', 'party'].map((p) => en(p, 'tablet')),
  /* States. */
  en('mine', 'desktop', 'light', 'told'), en('mine', 'phone', 'light', 'asked'), en('mine', 'phone', 'light', 'done'),
  en('sponsor', 'phone', 'light', 'picked'), en('sponsor', 'desktop', 'light', 'clear'), en('client', 'phone', 'light', 'asked'), en('client', 'desktop', 'light', 'told'), en('client', 'desktop', 'light', 'delivery'),
  en('all', 'phone', 'light', 'clear'), en('all', 'desktop', 'light', 'asked'), en('all', 'desktop', 'light', 'failed'), en('all', 'phone', 'light', 'loading'), en('portfolio', 'desktop', 'light', 'archived'),
  en('run', 'phone', 'light', 'asked'), en('unheard', 'desktop', 'light', 'drafted'), en('unheard', 'phone', 'light', 'clear'), en('team', 'desktop', 'light', 'roles'), en('team', 'phone', 'light', 'roles'), en('team', 'phone', 'light', 'invited'), en('scope', 'desktop', 'light', 'asked'), en('party', 'phone', 'light', 'drafted'), en('stakeholders', 'desktop', 'light', 'dismissed'), en('stakeholders', 'desktop', 'light', 'map'),
  en('stages', 'phone', 'light', 'mark'), en('stages', 'desktop', 'light', 'planning'), en('health', 'desktop', 'light', 'finance'), en('health', 'phone', 'light', 'scope'), ar('health', 'desktop', 'light', 'risk'), en('health', 'desktop', 'light', 'resources'), en('benefit', 'desktop', 'light', 'verdict'),
  en('contract', 'desktop', 'light', 'settled'), ar('scope', 'desktop', 'light', 'changes'), en('scope', 'phone', 'light', 'changes'), en('scope', 'desktop', 'light', 'set'),
];

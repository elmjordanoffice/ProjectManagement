/**
 * The first answer: what stands in the window while the app is on its way, which takes seconds on a slow line. The ground that
 * every page has and the logo in its middle, as the app draws them next itself (apps/app/src/shell/Launch.tsx), and for
 * whoever opens a link to a paper the outline of its sheet (outline.ts). It stands behind the place the app is drawn in, and
 * the app takes it away once it has drawn a ground of its own (apps/app/src/kit/PageGround.tsx).
 *
 * It also names what the browser is to fetch at once: the letters, and the parts that this page is made of. Otherwise each
 * part is heard of only when the one that asks for it has come and run.
 */
import { createHash } from 'node:crypto';
import { pageLightAnywhere, tileColours } from '@almodeer/tokens';
import { opensPaper, outline, OUTLINE } from './outline';

/** What the build says of itself (apps/app/scripts/first.mts). */
export interface Built {
  /** What starts the app. It is written at the page's foot, where a browser would fetch it after all that is named before it. */
  starts: string[];
  files: string[];
  /** By their address, with [name] for what differs: the places of their parts in `files`. */
  pages: Record<string, number[]>;
  letters: { every: string[]; arabic: string[] };
  /** English and then Arabic, each on light and then on dark. */
  logos: string[];
}

/**
 * Which language and which look, as the app decides it too (`initialLocale` and `initialAppearance` in
 * apps/app/src/theme/ThemeProvider.tsx): what was chosen on this device, and otherwise what the browser asks for. Then it asks
 * for the rest itself, once the logo is there: links written in the page would be found before it, and the logo would come
 * last. What starts the app fills the line until then. The page's own parts give way to what the frame round it needs, and to
 * the first call of the app.
 */
const LOOKS = `(f=>{const k=n=>{try{return localStorage.getItem('almodeer.'+n)}catch{return null}},has=n=>(f.dataset[n]||'').split(' ').filter(Boolean);
let l=k('locale'),a=k('appearance');
if(l!=='ar'&&l!=='en')l=/^ar\\b/i.test(navigator.languages[0])?'ar':'en';
if(a!=='light'&&a!=='dark')a=matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';
f.dir=l==='ar'?'rtl':'ltr';f.dataset.look=a;
const ask=(href,as,more)=>document.head.append(Object.assign(document.createElement('link'),{rel:'preload',href,as},more));
for(const href of has('starts'))ask(href,'script');
const rest=()=>{for(const href of [...has('inter'),...(l==='ar'?has('arabic'):[])])ask(href,'font',{type:'font/woff2',crossOrigin:''});
for(const href of has('frame'))ask(href,'script');
for(const href of has('parts'))ask(href,'script',{fetchPriority:'low'})};
const logo=f.querySelector('img'),src=has('logos')[(l==='ar'?2:0)+(a==='dark'?1:0)];
if(logo&&src){logo.onload=logo.onerror=rest;ask(src,'image',{fetchPriority:'high'});logo.src=src}else rest()
})(document.getElementById('first'))`;

/** The page runs no script that is written in it but this one, which the browser knows by its sum. */
export const LOOKS_SUM = `'sha256-${createHash('sha256').update(LOOKS).digest('base64')}'`;

/** As wide as the app draws it, and as high as the files are: 1600 by 254, and 1600 by 588 in Arabic. */
const GROUND = `
#first{position:fixed;inset:0;z-index:-1;overflow:hidden}
.ground{height:100%;display:flex;align-items:center;justify-content:center;background:${pageLightAnywhere(false)},${tileColours('light').under}}
[dir=rtl] .ground{background:${pageLightAnywhere(true)},${tileColours('light').under}}
[data-look=dark] .ground{background:${tileColours('dark').under}}
@media (prefers-contrast:more),(prefers-reduced-transparency:reduce){[data-look=light] .ground{background:${tileColours('light').under}}}
.ground img{width:200px;height:31.75px}
[dir=rtl] .ground img{width:140px;height:51.45px}`.replaceAll('\n', '');

/** What the frame round this page is made of, and the page itself. An address that says more than another is found first. */
function partsOf({ files, pages }: Built, address: string, signedIn: boolean): { frame: string[]; parts: string[] } {
  const asked = address.split('/').filter(Boolean);
  const fits = (name: string) => {
    const said = name.split('/').filter(Boolean);
    return said.length === asked.length && said.every((part, i) => part === asked[i] || part.startsWith('['));
  };
  const page = Object.hasOwn(pages, address) ? address : (Object.keys(pages).filter(fits).sort((a, b) => a.split('[').length - b.split('[').length)[0] ?? null);
  const outside = page !== null && /^(?:sign-in|invite|[pr])(?:\/|$)/.test(page);
  // The app's own address leads on to Today, and whoever isn't signed in is led to the page where they do that.
  const frame = new Set(pages[outside ? page : ''] ?? []);
  const own = pages[!signedIn ? 'sign-in' : page === '' ? 'today' : (page ?? '')] ?? [];
  const named = (of: Iterable<number>) => [...of].map((i) => files[i]!);
  return { frame: named(frame), parts: outside ? [] : named(own.filter((i) => !frame.has(i))) };
}

/** What stands in the page after the place where the app is drawn. Without `built`, which a tree that was never built hasn't got, there is no logo. */
export function first(address: string, { built, signedIn }: { built: Built | null; signedIn: boolean }): string {
  const paper = opensPaper(address);
  const has: Record<string, readonly string[]> = built ? { logos: built.logos, starts: built.starts, inter: built.letters.every, arabic: built.letters.arabic, ...partsOf(built, address.replace(/^\/|\/$/g, ''), signedIn) } : {};
  const says = Object.entries(has).map(([name, files]) => ` data-${name}="${files.join(' ')}"`).join('');
  const stands = paper ? outline() : `<div class="ground">${built ? '<img alt="" fetchpriority="high">' : ''}</div>`;
  return `<div id="first" aria-hidden="true"${says}><style>${GROUND}${paper ? OUTLINE : ''}</style>${stands}</div><script>${LOOKS}</script>`;
}

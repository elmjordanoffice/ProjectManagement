/**
 * What Apple's own glass does to the words on it: `pnpm exec tsx apps/e2e/phone/glass.ts <folder>`, on a Mac with a simulated iPhone
 * running (simulator.sh). It builds a small program (glass/Trial.swift) that lays the system's glass over each ground our pages have,
 * bare and with a ground of ours in it, takes a picture of each, and says how well our ink is read on it and how its edge is seen.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRatio, liquidGlass, parseColor, roles } from '../../../packages/tokens/src/index';
import { wait } from './phone';

const NAME = 'app.almodeer.trial';
/** Points of the screen: where the first ground begins, under the phone's own clock, and how high each is. */
const FROM = 62;
const HIGH = 112;
const run = (tool: string, ...args: string[]) => execFileSync(tool, args, { maxBuffer: 64_000_000 }).toString();

const GROUNDS = [
  { is: 'white', colour: '#FFFFFF' },
  { is: 'white with words', colour: '#FFFFFF', words: '#1D1D1F' },
  { is: 'the page’s grey', colour: '#F1F1F5' },
  { is: 'the dark tile', colour: '#1D1D1F' },
  { is: 'the dark tile with words', colour: '#1D1D1F', words: '#FFFFFF' },
  { is: 'the orange button', colour: '#FF5F1A' },
  { is: 'a face in violet', colour: '#6E4BD8' },
] as const;

/** What lies in the glass under our words, `ours` being the ground of a phone's tab bar. */
const WAYS: readonly { is: string; laid: { tints: boolean; inset: number; spread: number; blur: number } | null; part?: number }[] = [
  { is: 'Apple’s glass alone', laid: null },
  { is: 'our ground whole, a point from the edge', laid: { tints: false, inset: 1, spread: 0, blur: 0 } },
  { is: 'our ground going out towards the edge', laid: { tints: false, inset: 9, spread: 3, blur: 4 } },
  { is: 'the same, half as strong', part: 0.5, laid: { tints: false, inset: 9, spread: 3, blur: 4 } },
  { is: 'our ground as the glass’s own tint', laid: { tints: true, inset: 0, spread: 0, blur: 0 } },
];

function build(): string {
  const app = path.join(mkdtempSync(path.join(tmpdir(), 'glass-')), 'Trial.app');
  mkdirSync(app);
  const about = { CFBundleIdentifier: NAME, CFBundleExecutable: 'Trial', CFBundleName: 'Trial', CFBundlePackageType: 'APPL', CFBundleShortVersionString: '1', CFBundleVersion: '1', LSRequiresIPhoneOS: true, MinimumOSVersion: '26.0', UIDeviceFamily: [1], UILaunchScreen: {}, CFBundleSupportedPlatforms: ['iPhoneSimulator'] };
  writeFileSync(path.join(app, 'about.json'), JSON.stringify(about));
  run('plutil', '-convert', 'xml1', '-o', path.join(app, 'Info.plist'), path.join(app, 'about.json'));
  const source = path.join(path.dirname(fileURLToPath(import.meta.url)), 'glass/Trial.swift');
  run('xcrun', '--sdk', 'iphonesimulator', 'swiftc', '-parse-as-library', '-swift-version', '5', '-target', 'arm64-apple-ios26.0-simulator', source, '-o', path.join(app, 'Trial'));
  run('codesign', '--force', '--sign', '-', app);
  return app;
}

interface Picture {
  width: number;
  at: (x: number, y: number) => string;
}

/** A picture's dots, from a file that has them one after the other. */
function dots(bmp: Buffer): Picture {
  const [from, width, high, deep] = [bmp.readUInt32LE(10), bmp.readInt32LE(18), bmp.readInt32LE(22), bmp.readUInt16LE(28) / 8];
  const line = Math.ceil((width * deep) / 4) * 4;
  return {
    width,
    at: (x, y) => {
      const start = from + (high < 0 ? y : high - 1 - y) * line + x * deep;
      return `#${[2, 1, 0].map((part) => bmp[start + part]!.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    },
  };
}

const [folder = 'glass'] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
run('xcrun', 'simctl', 'install', 'booted', build());
let shot = 0;
for (const look of ['light', 'dark'] as const) {
  const { ink } = roles[look];
  const [red, green, blue, strong] = parseColor(liquidGlass[look].panes.tabs.ground);
  for (const { is, laid, part = 1 } of WAYS) {
    const asked = { dark: look === 'dark', from: FROM, high: HIGH, rows: GROUNDS.map((one) => ({ colour: parseColor(one.colour), words: 'words' in one ? parseColor(one.words) : null })), laid: laid && { colour: [red, green, blue, strong * part], ...laid } };
    run('xcrun', 'simctl', 'launch', '--terminate-running-process', 'booted', NAME, JSON.stringify(asked));
    await wait(4_000);
    const file = path.join(folder, `${String(++shot).padStart(2, '0')}-${look}.png`);
    run('xcrun', 'simctl', 'io', 'booted', 'screenshot', '--type=png', file);
    run('sips', '-s', 'format', 'bmp', '--matchTo', '/System/Library/ColorSync/Profiles/sRGB Profile.icc', file, '--out', `${file}.bmp`);
    const picture = dots(readFileSync(`${file}.bmp`));
    const dense = picture.width / 402;
    const dot = (x: number, y: number) => picture.at(Math.round(x * dense), Math.round(y * dense));
    console.log(`\n${look}, ${is}  (${path.basename(file)})`);
    GROUNDS.forEach(({ is: over }, row) => {
      const middle = FROM + row * HIGH + HIGH / 2;
      // Where words and marks stand: ten points and more from every edge, in the bar and in the round beside it.
      const inside = [...Array(120)].flatMap((_, i) => [-20, -12, -4, 4, 12, 20].map((down) => dot(50 + i * 1.9, middle + down)));
      const least = inside.reduce((worst, one) => (contrastRatio(ink, one) < contrastRatio(ink, worst) ? one : worst));
      const round = dot(354, middle - 18);
      // From a little outside the pane inwards, at the middle of its lower edge.
      const edge = [-10, -5, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 8, 10, 14].map((deep) => dot(165, middle + 32 - deep));
      const seen = Math.max(...edge.slice(1, 11).map((one) => contrastRatio(one, edge[0]!)));
      console.log(`  over ${over.padEnd(26)} ink at least ${contrastRatio(ink, least).toFixed(1)}:1 on ${least}, in the round ${contrastRatio(ink, round).toFixed(1)}:1 on ${round}; the edge ${seen.toFixed(2)}:1, inwards ${edge.join(' ')}`);
    });
  }
}

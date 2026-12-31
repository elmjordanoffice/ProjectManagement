import './net';
import { useEffect, useState, type ReactNode } from 'react';
import { AppRegistry, View, type RootTag } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { rolesFor } from '@almodeer/tokens';
import { LookProvider, useLook } from '@/kit';
import { chosen } from '@/lib/chosen';
import { local } from '@/lib/local';
import { useLetters } from '@/theme/faces';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { fromHash, TEXTS, toHash, WIDTHS, type View as Choice } from './options';
import type { Stories, Story } from './story';

/** Opens the sheet on the stories of every track. */
export function open(tracks: Record<string, Stories>): void {
  const stories = new Map<string, Story>(Object.entries(tracks).flatMap(([track, own]) => Object.entries(own).map(([name, story]) => [`${track}/${name}`, story] as const)));
  const names = [...stories.keys()];
  document.documentElement.dataset.stories = names.join(' ');
  const { view, alone } = fromHash(location.hash, names[0] ?? '');
  if (!alone) {
    show(() => <Choices names={names} first={view} />);
    return;
  }
  const story = stories.get(view.story);
  if (!story) throw new Error(`No story called ${view.story}. There are: ${names.join(', ')}`);
  // The app's own providers read these as they start, exactly as they read what a person chose.
  local.set('locale', view.lang);
  local.set('appearance', view.look);
  // A story of a whole page has an account too, and what was chosen here goes before what that says.
  chosen.add({ locale: view.lang, appearance: view.look });
  document.documentElement.style.fontSize = `${view.text}%`;
  document.documentElement.dataset.covers = JSON.stringify(Object.keys(story.covers ?? {}));
  document.documentElement.dataset.paper = rolesFor(view.look).paper;
  addEventListener('hashchange', () => location.reload());
  show(() => (
    <SafeAreaProvider>
      <ThemeProvider>
        <LookProvider>
          <Lettered>{'page' in story ? <story.page /> : <OnPaper of={story} />}</Lettered>
        </LookProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  ));
}

function show(App: () => ReactNode) {
  AppRegistry.registerComponent('sheet', () => App);
  // In a browser the root is an element; the types know only the apps' own.
  AppRegistry.runApplication('sheet', { rootTag: document.getElementById('root') as unknown as RootTag, initialProps: {} });
}

/** As in the app, nothing is drawn before the letters of its language are there. */
function Lettered({ children }: { children: ReactNode }) {
  const ready = useLetters(useTheme().locale);
  useEffect(() => {
    if (ready) document.documentElement.dataset.ready = 'yes';
  }, [ready]);
  return ready ? children : null;
}

function OnPaper({ of: Content }: { of: () => ReactNode }) {
  const { c, dir, layout } = useLook();
  return (
    <View style={{ minHeight: '100%', padding: layout === 'phone' ? 20 : 40, backgroundColor: c.paper, direction: dir }}>
      <Content />
    </View>
  );
}

/** The line of choices, and the story in a window of the chosen width. */
function Choices({ names, first }: { names: readonly string[]; first: Choice }) {
  const [view, setView] = useState(first);
  useEffect(() => history.replaceState(null, '', toHash(view)), [view]);
  const pick = <K extends keyof Choice>(key: K, from: readonly Choice[K][], says: (value: Choice[K]) => string = String) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      {key}
      <select value={from.indexOf(view[key])} onChange={(e) => setView({ ...view, [key]: from[Number(e.target.value)] })} style={{ font: 'inherit', height: 32 }}>
        {from.map((value, i) => (
          <option key={String(value)} value={i}>
            {says(value)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, padding: '10px 16px', font: '14px system-ui', background: '#f5f5f7', color: '#1d1d1f' }}>
        {pick('story', names)}
        {pick('lang', ['en', 'ar'], (lang) => (lang === 'en' ? 'English' : 'Arabic'))}
        {pick('look', ['light', 'dark'])}
        {pick('width', WIDTHS)}
        {pick('text', TEXTS, (text) => `${text}%`)}
      </div>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', background: '#d8d8dc', padding: 16 }}>
        <iframe title={view.story} src={`index.html${toHash(view, true)}`} style={{ display: 'block', width: view.width, height: '100%', margin: '0 auto', border: 0 }} />
      </div>
    </>
  );
}

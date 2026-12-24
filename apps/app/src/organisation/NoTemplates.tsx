import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { layoutOutline, OUTLINE } from '@almodeer/charts';
import { organisationPageWords } from '@almodeer/i18n';
import { Drawing, Shapes } from '../drawings';
import { Row, Rows, useLook, Words } from '../kit';
import { Section, Sections } from '../settings/Section';
import { useSession } from '../state/session';

/** Before the organisation has a template: what one holds, drawn as the outline it is, and where the first is made. */
export function NoTemplates() {
  const { locale } = useLook();
  const router = useRouter();
  const { projects, setProject } = useSession();
  const { templates: w } = organisationPageWords(locale);
  const mine = projects.filter(({ myRole, archivedOn }) => !archivedOn && (myRole === 'manager' || myRole === 'co_manager'));
  return (
    <Sections>
      <Section name={w.none} note={w.noneWhat}>
        <View style={{ gap: 14 }}>
          <Outline />
          <Words as="note" tone="mute">
            {`${w.also} ${w.never}`}
          </Words>
        </View>
      </Section>
      <Section list={mine.length > 0} name={w.make} note={mine.length ? w.makeNote : undefined}>
        {mine.length ? (
          <Rows label={w.make}>
            {mine.map(({ id, name, code }) => (
              <Row
                key={id}
                name={name}
                note={code}
                caret
                open={{
                  onPress: () => {
                    setProject(id, { stay: true });
                    router.push('/settings/project?save=template');
                  },
                }}
              />
            ))}
          </Rows>
        ) : (
          <Words tone="mute">{w.makeOthers}</Words>
        )}
      </Section>
    </Sections>
  );
}

/** One phase of an outline, which names its own parts. */
function Outline() {
  const { locale } = useLook();
  const { outline: w } = organisationPageWords(locale).templates;
  return (
    <Drawing
      said={w.said}
      draw={({ width, scale, sizeOf }) => {
        const { height, shapes, labels } = layoutOutline(width, scale, (part) => sizeOf(part)?.height ?? 0);
        return {
          height,
          under: <Shapes of={shapes} />,
          labels: labels.map(({ part, ...at }) => ({ ...at, key: part, mid: true, bare: true, silent: true, words: <Words weight={part === OUTLINE[0] ? '600' : undefined}>{w[part]}</Words> })),
        };
      }}
    />
  );
}

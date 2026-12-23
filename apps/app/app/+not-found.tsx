import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { Centered } from '../src/shell/Launch';
import { useTheme } from '../src/theme/ThemeProvider';
import { PressLink, Text, useDocumentTitle } from '../src/ui';

/** An address that is no page of Almodeer: it says so in the person's language, with one way on. */
export default function UnknownPage() {
  const t = useTheme();
  const w = t.m.unknownPage;
  useDocumentTitle(w.title, t.m.common.appName);
  return (
    <Centered>
      <View style={{ gap: space[3], alignItems: 'flex-start' }}>
        <Text variant="title1" level={1} display>
          {w.title}
        </Text>
        <Text variant="body" tone="muted">
          {w.body}
        </Text>
        <PressLink href="/today" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text variant="body" weight="600" tone="link">
            {w.open}
          </Text>
        </PressLink>
      </View>
    </Centered>
  );
}

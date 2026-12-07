/** The pieces both settings pages are built from: a section on its own card, and a read-only value. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { space } from '@almodeer/tokens';
import { useTheme } from '../theme/ThemeProvider';
import { Card, Text } from '../ui';

/** Settings read best in one column a line's length wide, whatever the window's width. */
export const SETTINGS_WIDTH = 760;

/** One section of a settings page: its heading, what it is for, and its controls. */
export function SettingsCard({ title, body, leading, children, testID }: { title: string; body?: string; leading?: ReactNode; children: ReactNode; testID?: string }) {
  const t = useTheme();
  return (
    <Card padding={t.layout === 'phone' ? space[4] : space[6]}>
      <View testID={testID} style={{ gap: space[5] }}>
        <View style={{ gap: space[1] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            {leading}
            <Text variant="title2" level={2} style={{ flexShrink: 1 }}>
              {title}
            </Text>
          </View>
          {body ? (
            <Text variant="footnote" tone="muted">
              {body}
            </Text>
          ) : null}
        </View>
        {children}
      </View>
    </Card>
  );
}

/** A value that can be read here but not changed: its label above it, as a field's would be. */
export function Fact({ label, value, lang, help }: { label: string; value: string; lang?: 'en' | 'ar'; help?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text variant="footnote" weight="600">
        {label}
      </Text>
      {/* A name or code in the other script still sits at the start of the line, under its label. */}
      <Text variant="body" lang={lang} autoDirection>
        {value}
      </Text>
      {help ? (
        <Text variant="footnote" tone="muted">
          {help}
        </Text>
      ) : null}
    </View>
  );
}

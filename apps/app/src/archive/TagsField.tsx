/**
 * Tags on a file (docs/knowledge-and-archive.md section 5.4): up to ten, each up to 40 characters,
 * none twice once folded as search folds Arabic («موافقات» and «الموافقات» are one tag). The field
 * suggests the project's own tags first, then the organisation's. An eleventh tag is refused in words.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { foldTag, MAX_TAG_LENGTH, MAX_TAGS, suggestTags } from '@almodeer/domain';
import { radius, space } from '@almodeer/tokens';
import { interpolate } from '@almodeer/i18n';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Icon, Press, Text, TextField } from '../ui';
import { XIcon } from '../ui/icons';

export function TagsField({ value, onChange, project, organisation }: { value: string[]; onChange: (tags: string[]) => void; project: string[]; organisation: string[] }) {
  const t = useTheme();
  const w = t.m.archive.add;
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  const add = (raw: string) => {
    const tag = raw.trim();
    if (!tag) return;
    if (tag.length > MAX_TAG_LENGTH) return setError(w.errors.tagTooLong);
    if (value.some((v) => foldTag(v) === foldTag(tag))) return setError(w.errors.duplicateTag);
    if (value.length >= MAX_TAGS) return setError(w.errors.tooManyTags);
    setError(null);
    setTyped('');
    onChange([...value, tag]);
  };
  const suggestions = suggestTags(typed, project, organisation, value);
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space[2] }}>
        <View style={{ flex: 1 }}>
          <TextField
            label={w.tags}
            help={w.tagsHint}
            error={error}
            value={typed}
            onChangeText={(v) => {
              setTyped(v);
              setError(null);
            }}
            onSubmitEditing={() => add(typed)}
            maxLength={MAX_TAG_LENGTH + 1}
          />
        </View>
        <View style={{ paddingBottom: error ? 28 : 24 }}>
          <Button label={w.addTag} onPress={() => add(typed)} />
        </View>
      </View>
      {value.length > 0 ? (
        <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
          {value.map((tag) => (
            <View key={tag} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingStart: space[2], borderRadius: radius.xs, backgroundColor: t.c.fill }}>
              <Text variant="footnote" autoDirection>
                {tag}
              </Text>
              <Press
                aria-label={interpolate(w.removeTag, { tag })}
                onPress={() => onChange(value.filter((v) => v !== tag))}
                style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon icon={XIcon} size={12} color={t.c.ink} />
              </Press>
            </View>
          ))}
        </View>
      ) : null}
      {suggestions.length > 0 ? (
        <View style={{ gap: space[1] }}>
          <Text variant="caption" tone="muted">
            {w.suggested}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }}>
            {suggestions.map((s) => (
              <Button key={s} label={s} size="small" variant="quiet" onPress={() => add(s)} />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

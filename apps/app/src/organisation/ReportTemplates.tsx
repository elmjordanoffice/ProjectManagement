import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { formatDate, interpolate, isolate, organisationPageWords, personName, pluralise, type Locale } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Act, Acts, Answers, Facts, Go, NotSaved, Nothing, Panel, Row, Rows, Second, useLook, Words } from '../kit';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSaving } from '../lib/useSaving';
import { useSaid } from '../plan/said';
import { TEMPLATE_FILE_TYPES, useRefreshDelivery } from '../reports/delivery/data';
import { Section, Sections } from '../settings/Section';
import { useShut, useTurn } from '../state/goOn';
import { Read } from './Area';
import { RefusedFile, useUpload } from './Upload';

type ReportTemplate = AppRouterOutputs['organisation']['settings']['templates'][number];

/** The Word and PowerPoint files that reports are written into, each with the fields it fills. */
export function ReportTemplates({ adding, onAdding }: { adding: boolean; onAdding: (on: boolean) => void }) {
  const { locale, m } = useLook();
  const read = useQuery(useTRPC().organisation.settings.queryOptions());
  const [open, setOpen] = useState<string | null>(null);
  const shut = useShut(open, setOpen);
  const turn = useTurn(adding, onAdding);
  const { reports: w } = organisationPageWords(locale);
  const old = m.reportDelivery.organisation.templates;
  return (
    <>
      <Read of={read}>
        {({ templates }) => {
          const chosen = templates.find(({ id }) => id === open);
          return (
            <>
              <Sections>
                <Section list={templates.length > 0} name={w.name}>
                  {templates.length ? (
                    <Rows label={w.name}>
                      {templates.map(({ id, name, type, language, fields }) => (
                        <Row key={id} name={name} note={<Facts of={[old.kind[type], old.languages[language], pluralise(locale, w.fields, fields.length)]} />} open={{ onPress: () => setOpen(id) }} caret />
                      ))}
                    </Rows>
                  ) : (
                    <Nothing words={old.none} />
                  )}
                </Section>
              </Sections>
              {chosen ? <TemplatePanel key={chosen.id} template={chosen} onClose={shut} /> : null}
            </>
          );
        }}
      </Read>
      {adding ? <Adding onClose={() => turn(false)} /> : null}
    </>
  );
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Words as="note" weight="600" heading={3}>
        {name}
      </Words>
      {children}
    </View>
  );
}

/** Adding one: the language its fields are filled in, then the file, which is checked before it is kept. */
function Adding({ onClose }: { onClose: () => void }) {
  const { locale, m } = useLook();
  const { reports: w } = organisationPageWords(locale);
  const old = m.reportDelivery.organisation.templates;
  const say = useSaid();
  const refresh = useRefreshDelivery();
  const [language, setLanguage] = useState<Locale>(locale);
  const { busy, refused, upload } = useUpload('templates', TEMPLATE_FILE_TYPES);
  const add = () =>
    void upload({ language }, async (name) => {
      say.success(interpolate(old.uploaded, { name }));
      onClose();
      await refresh();
    });
  return (
    <Panel
      open
      onClose={onClose}
      title={w.upload}
      foot={
        <Go wide waiting={busy} onPress={add}>
          {w.choose}
        </Go>
      }
    >
      <View style={{ gap: 24 }}>
        {refused ? <RefusedFile {...refused} /> : null}
        <Part name={w.file}>
          <Words>{old.body}</Words>
        </Part>
        <Part name={old.language}>
          <Answers label={old.language} answers={(['en', 'ar'] as const).map((id) => ({ id, words: old.languages[id] }))} chosen={language} onAnswer={setLanguage} />
          <Words as="note" tone="mute">
            {old.languageHelp}
          </Words>
        </Part>
      </View>
    </Panel>
  );
}

/** One of them: the fields it fills, who added it, and replacing or removing it. */
function TemplatePanel({ template, onClose }: { template: ReportTemplate; onClose: () => void }) {
  const { locale, m, c } = useLook();
  const [removing, setRemoving] = useState(false);
  const { reports: w } = organisationPageWords(locale);
  const old = m.reportDelivery.organisation.templates;
  const client = useTRPCClient();
  const say = useSaid();
  const refresh = useRefreshDelivery();
  const { busy: going, error, save } = useSaving();
  const { busy, refused, upload } = useUpload('templates', TEMPLATE_FILE_TYPES);
  const { id, name, version, type, language, fields, uploadedBy, uploadedOn } = template;
  const replace = () =>
    void upload({ language: language === 'both' ? locale : language, replaces: id }, async () => {
      say.success(interpolate(old.replaced, { name }));
      onClose();
      await refresh();
    });
  const remove = () =>
    save(async () => {
      await client.organisation.removeTemplate.mutate({ id, version });
      say.success(interpolate(old.removed, { name }));
      onClose();
      await refresh();
    });
  if (removing)
    return (
      <Panel
        open
        step="remove"
        onClose={onClose}
        back={{ words: name, onPress: () => setRemoving(false) }}
        title={interpolate(old.removeTitle, { name })}
        foot={
          <>
            {error ? <NotSaved error={error} /> : null}
            <Go wide waiting={going} onPress={remove}>
              {w.removeIt}
            </Go>
          </>
        }
      >
        <Words>{old.removeBody}</Words>
      </Panel>
    );
  return (
    <Panel
      open
      step="see"
      onClose={onClose}
      title={name}
      named
      sub={<Facts of={[old.kind[type], old.languages[language]]} />}
      foot={
        <Second wide waiting={busy} onPress={replace}>
          {w.replace}
        </Second>
      }
    >
      <View style={{ gap: 24 }}>
        {refused ? <RefusedFile {...refused} /> : null}
        <Part name={old.fields}>
          <View role="list" aria-label={old.fields} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, alignSelf: 'stretch' }}>
            {fields.map((field) => (
              <View key={field} role="listitem" style={{ borderBottomWidth: 1, borderColor: c.hair, paddingBottom: 2 }}>
                <Words as="note">{isolate(`{{${field}}}`)}</Words>
              </View>
            ))}
          </View>
        </Part>
        <Words as="note" tone="mute">
          {interpolate(old.uploadedBy, { name: personName(locale, uploadedBy), date: formatDate(locale, uploadedOn, 'long') })}
        </Words>
        <Acts>
          <Act onPress={() => setRemoving(true)}>{w.remove}</Act>
        </Acts>
      </View>
    </Panel>
  );
}

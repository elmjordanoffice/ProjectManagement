import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { approachName, organisationPageWords, pluralise } from '@almodeer/i18n';
import { Facts, Filter, Go, Nothing, Row, Rows, useLook } from '../kit';
import { useTRPC } from '../lib/trpc';
import { Section, Sections } from '../settings/Section';
import { useShut } from '../state/goOn';
import { Area, Read } from './Area';
import { ReportTemplates } from './ReportTemplates';
import { holdsLine, type Template } from './holds';
import { NoTemplates } from './NoTemplates';
import { TemplatePanel } from './TemplatePanel';

const VIEWS = ['projects', 'reports'] as const;

/** Organisation, Templates: what a new project can start from, and the Word and PowerPoint files that reports are written into. */
export function Templates() {
  const { locale } = useLook();
  const router = useRouter();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [adding, setAdding] = useState(false);
  const { templates: w, reports } = organisationPageWords(locale);
  const shown = view === 'reports' ? 'reports' : 'projects';
  return (
    <Area
      page="templates"
      views={<Filter label={w.which} kinds={VIEWS.map((id) => ({ id, words: w[id] }))} chosen={shown} onChoose={(id) => router.setParams({ view: id === 'reports' ? id : undefined })} />}
      end={shown === 'reports' ? <Go onPress={() => setAdding(true)}>{reports.upload}</Go> : undefined}
    >
      {shown === 'reports' ? <ReportTemplates adding={adding} onAdding={setAdding} /> : <ProjectTemplates />}
    </Area>
  );
}

function ProjectTemplates() {
  const { locale } = useLook();
  const { templates: w } = organisationPageWords(locale);
  const read = useQuery(useTRPC().organisation.projectTemplates.queryOptions());
  const [open, setOpen] = useState<string | null>(null);
  const shut = useShut(open, setOpen);
  return (
    <Read of={read}>
      {({ templates }) => {
        const [offered, retired] = [templates.filter((one) => one.active), templates.filter((one) => !one.active)];
        const chosen = templates.find(({ id }) => id === open);
        if (!templates.length) return <NoTemplates />;
        return (
          <>
            <Sections>
              <Section list={offered.length > 0} name={w.offered} note={offered.length ? w.offeredNote : undefined}>
                {offered.length ? <List label={w.offered} of={offered} onOpen={setOpen} /> : <Nothing words={w.noneOffered} />}
              </Section>
              {retired.length ? (
                <Section list name={w.retired} note={w.retiredNote}>
                  <List label={w.retired} of={retired} onOpen={setOpen} />
                </Section>
              ) : null}
            </Sections>
            {chosen ? <TemplatePanel key={chosen.id} template={chosen} onClose={shut} /> : null}
          </>
        );
      }}
    </Read>
  );
}

function List({ label, of, onOpen }: { label: string; of: readonly Template[]; onOpen: (id: string) => void }) {
  const { locale } = useLook();
  const { milestones } = organisationPageWords(locale).templates;
  return (
    <Rows label={label}>
      {of.map(({ id, name, approach, holds }) => (
        <Row key={id} name={name} note={<Facts of={[approachName(locale, approach), holdsLine(locale, holds), holds.milestones ? pluralise(locale, milestones, holds.milestones) : '']} />} open={{ onPress: () => onOpen(id) }} caret />
      ))}
    </Rows>
  );
}

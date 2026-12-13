/**
 * Organisation → Templates «القوالب» (docs/delivery-and-agile.md sections 4.3 and 4.7), for owners and
 * admins, in two views: Projects, the organisation's project templates, each a frozen copy of a
 * project's outline, durations and links and how its work runs, saved from a project and retired when
 * no longer wanted; and Reports, the report templates step 3c built. Step 3c's sheet address opens
 * the Reports view.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { approachName, formatDate, interpolate, pluralise } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { errorCode, useTRPC, useTRPCClient } from '../lib/trpc';
import { ReportTemplates, useOrganisationFiles } from '../settings/OrganisationSettings';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, EmptyState, ErrorState, MoreActions, PageSkeleton, RadioGroup, Segmented, Sheet, Skeleton, Tag, Text, TextField, useToast } from '../ui';
import { FloppyDiskIcon, NotepadIcon, TrashIcon } from '../ui/icons';
import { FootAction } from '../shell/FootAction';
import { OrganisationPage } from './OrganisationArea';
import { ORG_PAGE_HREF } from './pages';
import { templatesSentence } from './words';

type Templates = AppRouterOutputs['organisation']['projectTemplates'];
type Template = Templates['templates'][number];
type TemplateView = 'projects' | 'reports';

function useRefreshTemplates() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries(trpc.organisation.pathFilter()), qc.invalidateQueries(trpc.newProject.pathFilter())]);
}

/** Saves a project's structure as a template: which project, a name and a line on when to use it. */
function SaveSheet({ projects, onClose }: { projects: Templates['projects']; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.projects.organisation.templateList;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshTemplates();
  const [projectId, setProjectId] = useState<string | null>(projects[0]?.id ?? null);
  const [name, setName] = useState('');
  const [line, setLine] = useState('');
  const phone = t.layout === 'phone';
  const save = useMutation({
    mutationFn: () => client.organisation.saveTemplate.mutate({ projectId: projectId!, name: name.trim(), line: line.trim() || null }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.saved, { name: name.trim() }));
      onClose();
    },
    onError: (e) => toast.error(errorCode(e) === 'notAllowed' ? t.m.projects.organisation.adminsOnly : t.m.common.errorBody),
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={w.saveTitle}
      description={w.saveBody}
      width={560}
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.save} variant="primary" disabled={!projectId || !name.trim()} loading={save.isPending} block={phone} onPress={() => save.mutate()} />
        </>
      }
    >
      <View style={{ gap: space[4] }}>
        <RadioGroup<string> label={w.project} value={projectId} onChange={setProjectId} options={projects.map((p) => ({ value: p.id, label: p.name, hint: p.code }))} />
        <TextField label={w.name} value={name} onChangeText={setName} maxLength={80} />
        <TextField label={w.line} value={line} onChangeText={setLine} maxLength={300} multiline />
      </View>
    </Sheet>
  );
}

function TemplateCard({ template }: { template: Template }) {
  const t = useTheme();
  const w = t.m.projects.organisation.templateList;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshTemplates();
  const [retiring, setRetiring] = useState(false);
  const retire = useMutation({
    mutationFn: () => client.organisation.retireTemplate.mutate({ id: template.id }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.retired, { name: template.name }));
    },
    onError: () => toast.error(t.m.common.errorBody),
  });
  const date = formatDate(t.locale, template.madeOn, 'long');
  const made = template.madeFrom ? interpolate(w.madeFrom, { project: template.madeFrom, name: template.madeBy, date }) : interpolate(w.madeBy, { name: template.madeBy, date });
  return (
    <Card padding={t.layout === 'phone' ? space[4] : space[5]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space[3] }}>
        <View style={{ flex: 1, minWidth: 0, gap: space[1] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space[2] }}>
            <Text variant="headline" level={3} autoDirection>
              {template.name}
            </Text>
            <Tag label={approachName(t.locale, template.approach)} outline />
            {template.active ? null : <Tag label={w.retiredTag} />}
          </View>
          {template.line ? (
            <Text variant="body" autoDirection>
              {template.line}
            </Text>
          ) : null}
          <Text variant="footnote" tone="muted" autoDirection>
            {`${pluralise(t.locale, w.rows, template.rows)} · ${made}`}
          </Text>
        </View>
        {template.active ? (
          <MoreActions
            label={interpolate(t.m.projects.organisation.memberList.more, { name: template.name })}
            actions={[{ key: 'retire', label: interpolate(w.retireLabel, { name: template.name }), icon: TrashIcon, destructive: true, onPress: () => setRetiring(true) }]}
          />
        ) : null}
      </View>
      <ConfirmDialog
        open={retiring}
        title={interpolate(w.retireTitle, { name: template.name })}
        body={w.retireBody}
        confirmLabel={w.retire}
        destructive
        busy={retire.isPending}
        onConfirm={() => retire.mutate(undefined, { onSettled: () => setRetiring(false) })}
        onCancel={() => setRetiring(false)}
      />
    </Card>
  );
}

export function TemplatesPage() {
  const t = useTheme();
  const trpc = useTRPC();
  const router = useRouter();
  const w = t.m.projects.organisation;
  const params = useLocalSearchParams<{ view?: string }>();
  const view: TemplateView = params.view === 'reports' ? 'reports' : 'projects';
  const templates = useQuery(trpc.organisation.projectTemplates.queryOptions());
  const files = useOrganisationFiles();
  const [saving, setSaving] = useState(false);
  const data = templates.data;
  const sentence = data && files.data ? templatesSentence(t.locale, t.m, data.templates.filter((x) => x.active).length, files.data.templates.length) : null;
  // Saving a project as a template is the view's main action: in the header on a wider screen, a labelled button at the
  // foot of a phone's screen, and the empty state's own button while there is no template yet.
  const save = view === 'projects' && data && data.projects.length > 0 ? { label: w.templateList.save, icon: FloppyDiskIcon, onPress: () => setSaving(true) } : null;
  const empty = !!data && data.templates.length === 0;
  return (
    <OrganisationPage page="templates" sentence={sentence} main={save && !empty && t.layout !== 'phone' ? save : undefined}>
      <Segmented<TemplateView>
        label={w.pages.templates}
        value={view}
        onChange={(v) => router.replace(v === 'reports' ? `${ORG_PAGE_HREF.templates}?view=reports` : ORG_PAGE_HREF.templates)}
        segments={[
          { value: 'projects', label: w.templateList.views.projects },
          { value: 'reports', label: w.templateList.views.reports },
        ]}
      />
      {view === 'reports' ? (
        files.isPending ? (
          <Skeleton height={120} />
        ) : files.data ? (
          <ReportTemplates templates={files.data.templates} />
        ) : (
          <ErrorState onRetry={() => void files.refetch()} />
        )
      ) : templates.isPending ? (
        <PageSkeleton rows={2} />
      ) : !data ? (
        <ErrorState onRetry={() => void templates.refetch()} />
      ) : data.templates.length === 0 ? (
        <EmptyState icon={NotepadIcon} title={w.templateList.noneTitle} body={w.templateList.none} action={save ?? undefined} />
      ) : (
        <View role="list" aria-label={w.templateList.views.projects} style={{ gap: space[3] }}>
          {data.templates.map((tpl) => (
            <View key={tpl.id} role="listitem">
              <TemplateCard template={tpl} />
            </View>
          ))}
        </View>
      )}
      {view === 'projects' && !empty ? <FootAction main={save} /> : null}
      {saving && data ? <SaveSheet projects={data.projects} onClose={() => setSaving(false)} /> : null}
    </OrganisationPage>
  );
}

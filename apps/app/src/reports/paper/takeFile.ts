/** Takes an approved report as a file, in the layout that it was prepared with where that fits. */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ReportFormat, ReportLanguage } from '@almodeer/domain';
import type { Locale } from '@almodeer/i18n';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { templatesFor } from '../delivery/words';

export function useTakeFile(id: string, onTaken: () => void) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const cache = useQueryClient();
  const go = useMutation({
    meta: asksForFile,
    mutationFn: async ({ format, language }: { format: ReportFormat; language: ReportLanguage }) => {
      // Asked for with the press, so that a press as soon as the page stands takes the file, and in its own layout.
      const { preparedWith, templates } = await cache.fetchQuery(trpc.reportDelivery.exportOptions.queryOptions({ id }));
      const template = preparedWith && templatesFor(templates, { format, language }, preparedWith).some((t) => t.id === preparedWith) ? preparedWith : null;
      await openFileLink((await client.reportDelivery.exportLink.mutate({ id, format, language, template })).url);
    },
    onSuccess: onTaken,
  });
  return {
    waiting: go.isPending ? go.variables.format : null,
    error: go.error,
    take: (format: ReportFormat, language: ReportLanguage) => go.mutate({ format, language }),
  };
}

/** Takes a report that was given to the reader, as the PDF that they would have from its link. */
export function useTakeGiven(projectId: string, id: string) {
  const client = useTRPCClient();
  return useMutation({
    meta: asksForFile,
    mutationFn: async (language: Locale) => openFileLink((await client.reportDelivery.givenLink.mutate({ projectId, id, language })).url),
  });
}

/** Takes an approved report as a file, in the layout that it was prepared with where that fits. */
import { useMutation, useQuery } from '@tanstack/react-query';
import type { ReportFormat, ReportLanguage } from '@almodeer/domain';
import { openFileLink } from '../../lib/files';
import { asksForFile } from '../../lib/query';
import { useTRPC, useTRPCClient } from '../../lib/trpc';
import { templatesFor } from '../delivery/words';

export function useTakeFile(id: string, onTaken: () => void) {
  const trpc = useTRPC();
  const client = useTRPCClient();
  const { data } = useQuery(trpc.reportDelivery.exportOptions.queryOptions({ id }));
  const go = useMutation({
    meta: asksForFile,
    mutationFn: async ({ format, language }: { format: ReportFormat; language: ReportLanguage }) => {
      const template = data?.preparedWith && templatesFor(data.templates, { format, language }, data.preparedWith).some((t) => t.id === data.preparedWith) ? data.preparedWith : null;
      await openFileLink((await client.reportDelivery.exportLink.mutate({ id, format, language, template })).url);
    },
    onSuccess: onTaken,
  });
  return {
    /** The languages that its files can be in; none until that is known. */
    languages: data?.languages ?? [],
    waiting: go.isPending ? go.variables.format : null,
    error: go.error,
    take: (format: ReportFormat, language: ReportLanguage) => go.mutate({ format, language }),
  };
}

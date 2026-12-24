import { useState } from 'react';
import NotFoundRoute from '../../../app/app/(app)/+not-found';
import { kept, keptKey } from '@/lib/kept';
import { served, type Answers } from '../served';
import type { Stories } from '../story';
import recorded from '../answers/p5-new-project.json';

/** An address that is no page, as a project manager meets it: after three pages, and as the first thing they open. */
const { layla } = recorded as unknown as { layla: Answers };
type Account = { user: { id: string } };
const project = (layla['projects.list'] as { id: string }[])[0]!.id;

const page = (last: string) =>
  served({ at: '/plan/shedule', answers: layla }, function Page() {
    useState(() => kept.set(keptKey((layla['me.get'] as Account).user.id, project, 'pages.last'), last || null));
    return <NotFoundRoute />;
  });

const stories: Stories = { after: page('today risks schedule budget'), first: page('') };

export default stories;

import { FilePage } from '@/documents/file/FilePage';
import { files, project, type File } from '../answers/files';
import { as } from '../answers/reports';
import { Refused, served, type Answers } from '../served';

const answers = (over: Answers) => served({ at: '/plan/documents/f1', params: { documentId: 'f1' }, answers: { ...project, ...over } }, () => <FilePage id="f1" name="Acceptance certificate" />);
const page = (file: File | Refused, who: Answers = {}) => answers({ ...who, 'archive.file': file });
const { scan, photo, guide, signed, sponsor } = files;
const word = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const [pack] = scan.packs;
const draft = [{ ...pack!, state: 'draft' as const, sentOn: null, answeredOn: null }];
const versions: File['versions'] = [
  { id: 'v1', number: 1, lifecycle: 'replaced', addedOn: '2026-09-02' },
  { id: guide.id, number: 2, lifecycle: 'approved', addedOn: '2026-09-14' },
];
const none = { download: scan.links!.download, view: null, pages: [] };
const minutes: File = {
  ...guide,
  kind: 'correspondence',
  title: 'Minutes of the closing meeting',
  lifecycle: 'draft',
  contentType: word,
  fileName: 'Minutes of the closing meeting.docx',
  size: 18_440,
  description: 'What was agreed when the project closed.',
  links: none,
  packs: [],
  passages: [
    { id: 'p1', clauseRef: null, heading: 'Present', text: 'Hana Aziz and Yousef Karim for Sarab Systems. Salma Rahman for Qamar Health Cluster.' },
    { id: 'p2', clauseRef: '1', heading: 'What was agreed', text: 'The hosting account moves to the cluster’s name on 1 April 2027. Sarab hands over the keys the same day.' },
    { id: 'p3', clauseRef: '2', heading: 'What was agreed', text: 'The support line stays open on working days until 28 October 2027.' },
  ],
};

/** Who may see it is changed by a colleague while the panel is open here: what is sent over the older one is refused. */
const readersMeanwhile = (): Answers => {
  const first: File = { ...guide, packs: [], sharing: { roles: ['team', 'sponsor'], parties: guide.sharing!.parties } };
  let now = first;
  const share = ({ version, roles, parties }: { version: number; roles: string[]; parties: string[] }) => {
    if (now === first) now = { ...first, version: first.version + 1, sharing: { roles: ['team'], parties: [] } };
    if (version !== now.version) return new Refused('changedElsewhere', 409);
    now = { ...now, version: version + 1, sharing: { roles, parties } };
    return { version: now.version };
  };
  return { 'archive.file': () => now, 'archive.setSharing': share as (input: unknown) => unknown };
};

export default {
  /** A scan, in a pack that nobody has sent yet. */
  scan: page({ ...scan, packs: draft }),
  handed: page(scan),
  photo: page(photo),
  guide: page(guide),
  signed: page({ ...signed, tags: ['Approvals', 'موافقات العميل'], description: 'طلب التغيير الأول موقَّعًا من الطرفين.' }),
  words: page(minutes),
  noPreview: page({ ...guide, title: 'Traceability of the requirements', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', links: none, size: 2_411_724, packs: [] }),
  drawing: page({ ...guide, status: 'uploaded', links: none, packs: [] }),
  /** Another version took its place. */
  older: page({ ...guide, id: 'v1', lifecycle: 'replaced', lifecycleOn: '2026-09-14', addedOn: '2026-09-02', packs: [], versions }),
  newer: page({ ...guide, versions, pageCount: 31, description: 'How a clinic signs in, finds a patient and shares a result.', tags: ['Training', 'Go-live'] }),
  /** Kept from a task, and for the managers alone. */
  task: page({ ...photo, fromTask: { id: 't1', name: 'Take a picture of the go-live day at every clinic of the cluster' }, sharing: { roles: [], parties: [] }, packs: [], description: null, textState: 'text' }),
  readersMeanwhile: answers(readersMeanwhile()),
  sponsor: page(sponsor, as({ myRole: 'sponsor' })),
  archived: page({ ...scan, archived: true }),
  /** Its name is all this person may know. */
  named: page({ ...sponsor, access: 'metadata', links: null }, as({ myRole: 'team' })),
  notShared: page(new Refused('notFound', 404)),
  failed: page(new Refused('INTERNAL_SERVER_ERROR')),
  loading: answers({}),
};

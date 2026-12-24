import type { AppRouterOutputs } from '@almodeer/server/router';
import HomeRoute from '../../../app/app/(app)/organisation/index';
import MembersRoute from '../../../app/app/(app)/organisation/members';
import SettingsRoute from '../../../app/app/(app)/organisation/settings';
import TemplatesRoute from '../../../app/app/(app)/organisation/templates';
import recorded from '../answers/p5-organisation.json';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';

/** The organisation's own pages, as the demo organisation's owner and its administrator read them, and in the states they can be in. */

type Members = AppRouterOutputs['organisation']['members'];
type Files = AppRouterOutputs['organisation']['settings'];
type Projects = AppRouterOutputs['organisation']['projectTemplates'];

const { faris, maha, noura, layla, listed } = recorded as unknown as Record<'faris' | 'maha' | 'noura' | 'layla', Answers> & { listed: Members };
const all = faris['organisation.members'] as Members;
const files = faris['organisation.settings'] as Files;
const { templates } = faris['organisation.projectTemplates'] as Projects;

const members = (answer: unknown, who: Answers = faris) => served({ at: '/organisation/members', answers: { ...who, 'organisation.members': answer } }, MembersRoute);
const templatesPage = (answers: Answers, view?: string) => served({ at: '/organisation/templates', params: view ? { view } : {}, answers: { ...faris, ...answers } }, TemplatesRoute);
const settings = (answers: Answers = {}) => served({ at: '/organisation/settings', answers: { ...faris, ...answers } }, SettingsRoute);

const NAMES = ['Abeer Mansour', 'Badr Al-Otaibi', 'Dana Khoury', 'Eman Saleh', 'Fahad Al-Qahtani', 'Ghada Nasser', 'هند المطيري', 'Ibrahim Sultan', 'Jana Haddad', 'Khalid Ansari', 'Lama Farouk', 'Mohammed Abdulrahman Al-Dossary'];
const crowd: Members = {
  ...listed,
  members: [...listed.members, ...NAMES.map((name, i) => ({ ...listed.members.at(-1)!, userId: `m${i}`, name, email: `person${i}@sarab.example`, me: false, projects: i % 3 ? listed.members[3]!.projects.slice(0, i % 3) : [] }))],
};
const field = (name: string) => [`${name}.name`, `${name}.date`, `${name}.owner`];
const uploaded: Files['templates'] = [
  { id: 'w', name: 'Weekly status, ministry layout', type: 'docx', language: 'both', fields: ['project.name', 'report.period', 'status.reasons', ...field('milestone'), ...field('decision')], uploadedBy: 'Maha Qasim', uploadedOn: '2027-02-18', version: 2 },
  { id: 'p', name: 'عرض اللجنة التوجيهية', type: 'pptx', language: 'ar', fields: ['project.name', 'report.date'], uploadedBy: 'Faris Nasser', uploadedOn: '2027-03-01', version: 1 },
] as Files['templates'];
const LOGO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="120"><rect width="120" height="120" rx="28" fill="#205c50"/><rect x="150" y="40" width="300" height="40" rx="8" fill="#1d1d1f"/></svg>')}`;

const stories: Stories = {
  home: served({ at: '/organisation', answers: faris }, HomeRoute),
  lead: served({ at: '/organisation', answers: noura }, HomeRoute),
  members: members(all),
  listed: members(listed, maha),
  many: members(crowd, maha),
  loading: members(undefined),
  failed: members(new Refused('INTERNAL_SERVER_ERROR')),
  refused: served({ at: '/organisation/members', answers: layla }, MembersRoute),
  templates: templatesPage({}),
  retired: templatesPage({ 'organisation.projectTemplates': { templates: [templates[0]!, { ...templates[1]!, active: false, madeFrom: null }] } }),
  'templates-none': templatesPage({ 'organisation.projectTemplates': { templates: [] } }),
  reports: templatesPage({ 'organisation.settings': { ...files, templates: uploaded } }, 'reports'),
  'reports-none': templatesPage({}, 'reports'),
  settings: settings(),
  'settings-logo': settings({ 'organisation.settings': { ...files, logo: { url: LOGO, width: 480, height: 120 } }, 'retention.settings': { years: 5, canSet: true }, 'organisation.general': { name: 'Sarab Systems', projectCreation: 'listed', version: 3 } }),
};
export default stories;

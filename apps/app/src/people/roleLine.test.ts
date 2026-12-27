import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { rolesOf } from './roleLine';

describe('what is said of a person’s part under their name (UX-71)', () => {
  it('leaves out the part when the job title already says it, in either language', () => {
    expect(rolesOf(en, { roleTitle: 'Project manager', projectRole: 'manager' })).toEqual(['Project manager']);
    expect(rolesOf(ar, { roleTitle: 'Project manager', projectRole: 'manager' })).toEqual(['Project manager']);
    expect(rolesOf(en, { roleTitle: 'مدير المشروع', projectRole: 'manager' })).toEqual(['مدير المشروع']);
    expect(rolesOf(ar, { roleTitle: 'مديرة المشروع', projectRole: 'manager' })).toEqual(['مديرة المشروع']);
    expect(rolesOf(ar, { roleTitle: null, projectRole: 'co_manager' })).toEqual(['إدارة مشاركة']);
  });

  it('names the part of whoever runs the project, pays for it or only reads it, before their title', () => {
    expect(rolesOf(en, { roleTitle: 'PMO analyst', projectRole: 'co_manager' })).toEqual(['Co-manager', 'PMO analyst']);
    expect(rolesOf(en, { roleTitle: 'Delivery director', projectRole: 'sponsor' })).toEqual(['Sponsor', 'Delivery director']);
    expect(rolesOf(en, { roleTitle: 'Auditor', projectRole: 'observer' })).toEqual(['Observer', 'Auditor']);
  });

  it('lets a title stand alone for everyone else, and copes with either missing', () => {
    expect(rolesOf(en, { roleTitle: 'Technical lead', projectRole: 'team' })).toEqual(['Technical lead']);
    expect(rolesOf(en, { roleTitle: 'Head of IT', projectRole: null })).toEqual(['Head of IT']);
    expect(rolesOf(en, { roleTitle: null, projectRole: 'client_rep' })).toEqual(['Client representative']);
    expect(rolesOf(en, { roleTitle: null, projectRole: null })).toEqual([]);
  });
});

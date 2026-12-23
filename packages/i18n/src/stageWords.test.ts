import { describe, expect, it } from 'vitest';
import { managementStage } from './stageWords';

describe('the stage a manager set (E167)', () => {
  it('is said as the management stage, never as where the project is', () => {
    expect(managementStage('en', 'initiating')).toBe('Management stage: Starting up');
    expect(managementStage('ar', 'initiating')).toBe('مرحلة الإدارة: الانطلاق');
  });

  it('says how much of its readiness is ready, for those who see it, and nothing of a stage with no items', () => {
    expect(managementStage('en', 'planning', { ready: 3, total: 9 })).toBe('Management stage: Planning. 3 of 9 readiness items are ready.');
    expect(managementStage('ar', 'planning', { ready: 3, total: 9 })).toBe('مرحلة الإدارة: التخطيط. بنود الجاهزية المكتملة 3 من أصل 9.');
    expect(managementStage('en', 'closing', { ready: 0, total: 0 })).toBe('Management stage: Closing');
  });
});

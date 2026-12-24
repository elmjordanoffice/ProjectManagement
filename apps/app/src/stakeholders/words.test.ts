import { ar, en } from '@almodeer/i18n';
import { describe, expect, it } from 'vitest';
import { oftenOf } from './words';

describe('how often a message goes out', () => {
  it('stands as it was written, where the reader reads that language', () => {
    expect(oftenOf('en', en, 'Every two weeks')).toBe('Every two weeks');
    expect(oftenOf('en', en, 'monthly, before the committee')).toBe('Monthly, before the committee');
    expect(oftenOf('ar', ar, 'كل يوم أحد')).toBe('كل يوم أحد');
  });

  it('is said in the reader’s language where code can read it', () => {
    expect(oftenOf('ar', ar, 'Every two weeks')).toBe('كل أسبوعين');
    expect(oftenOf('en', en, 'شهريًا')).toBe('Every month');
  });

  it('keeps words that code can’t read whole beside the reader’s own', () => {
    expect(oftenOf('ar', ar, 'Within 24 hours of becoming aware of it')).toBe('\u2068Within 24 hours of becoming aware of it\u2069');
  });

  it('is nothing where nobody wrote it', () => {
    expect(oftenOf('en', en, ' ')).toBeNull();
    expect(oftenOf('en', en, null)).toBeNull();
  });
});

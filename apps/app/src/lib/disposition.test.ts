import { describe, expect, it } from 'vitest';
import { fileNameFrom } from './disposition';

describe('the name a download is saved under', () => {
  it('takes the UTF-8 name, so an Arabic name survives', () => {
    const name = 'QPP ميثاق المشروع v1.pdf';
    expect(fileNameFrom(`attachment; filename="QPP-charter-v1.pdf"; filename*=UTF-8''${encodeURIComponent(name)}`)).toBe(name);
  });

  it('falls back to the plain name, and to none', () => {
    expect(fileNameFrom('attachment; filename="QPP-charter-v1.docx"')).toBe('QPP-charter-v1.docx');
    expect(fileNameFrom("attachment; filename=\"QPP-charter-v1.docx\"; filename*=UTF-8''%E0%A4")).toBe('QPP-charter-v1.docx');
    expect(fileNameFrom('attachment')).toBeNull();
    expect(fileNameFrom(null)).toBeNull();
  });
});

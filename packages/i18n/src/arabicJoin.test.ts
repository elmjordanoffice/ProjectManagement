import { describe, expect, it } from 'vitest';
import { detachWaw, quoteMarksInside, wholeName } from './arabicJoin';
import { FSI, PDI } from './format';

describe('«و» before Latin letters and digits', () => {
  it('stands apart before a digit or a Latin word, and joins an Arabic word or a quoted name', () => {
    expect(detachWaw('في اليوم نفسه؛ و24 التزامًا تقع بعد مواعيد استحقاقها.')).toBe('في اليوم نفسه؛ و 24 التزامًا تقع بعد مواعيد استحقاقها.');
    expect(detachWaw(`البند 4.3 و${FSI}Annex B${PDI}`)).toBe(`البند 4.3 و ${FSI}Annex B${PDI}`);
    expect(detachWaw('بالوتيرة حتى الآن؛ ولا التزام')).toBe('بالوتيرة حتى الآن؛ ولا التزام');
    expect(detachWaw(`«${FSI}A${PDI}» و«${FSI}B${PDI}»`)).toBe(`«${FSI}A${PDI}» و«${FSI}B${PDI}»`);
  });

  it('leaves a word that ends in «و» and text set apart as written', () => {
    expect(detachWaw('نحو 5 أيام')).toBe('نحو 5 أيام');
    expect(detachWaw(`«${FSI}و5${PDI}»`)).toBe(`«${FSI}و5${PDI}»`);
  });
});

describe('a short name kept whole on its line', () => {
  it('never breaks at its hyphen or its spaces', () => {
    expect(wholeName('Go-live')).toBe('Go-\u2060live');
    expect(wholeName('Build appointment booking')).toBe('Build\u00a0appointment\u00a0booking');
  });

  it('leaves a name too long for a phone’s line to wrap', () => {
    expect(wholeName('Start the build while the design is reviewed')).toBe('Start the build while the design is reviewed');
  });
});

describe('a long name quoted in an Arabic sentence', () => {
  it('keeps «…» at its own ends when it wraps, and leaves a short name as it is', () => {
    const long = 'Start the build while the design is reviewed';
    expect(quoteMarksInside(`الأسرع هو «${FSI}${long}${PDI}» في 31 أغسطس`)).toBe(`الأسرع هو ${FSI}«${long}»${PDI} في 31 أغسطس`);
    expect(quoteMarksInside(`«${FSI}Go-live${PDI}» في 31 أغسطس`)).toBe(`«${FSI}Go-live${PDI}» في 31 أغسطس`);
  });
});

import { expect, it } from 'vitest';
import { mailTo } from './mailTo';

it('writes to one address, whatever signs stand in it', () => {
  expect(mailTo('layla+projects@sarab.example')).toBe('mailto:layla+projects@sarab.example');
  const odd = mailTo('a@b.example?cc=c@d.example&body=x,e@f.example');
  expect(new URL(odd).search).toBe('');
  expect(odd).not.toMatch(/[?&,]/);
  const full = new URL(mailTo('a?b@c.example', { subject: 'Q&A', body: 'one\r\ntwo' }));
  expect([full.pathname, full.searchParams.get('subject'), full.searchParams.get('body')]).toEqual(['a%3Fb@c.example', 'Q&A', 'one\r\ntwo']);
});

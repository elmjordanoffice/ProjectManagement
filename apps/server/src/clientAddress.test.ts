import { describe, expect, it } from 'vitest';
import { clientAddress, proxiesFrom } from './clientAddress';

const from = (connection: string | undefined, forwarded: string | null, proxies: string) => clientAddress(connection, forwarded, proxiesFrom(proxies)!);

describe('the address a request comes from', () => {
  it('is the connection’s own when no proxy is named, whatever the request says', () => {
    expect(from('203.0.113.5', '192.0.2.1', '')).toBe('203.0.113.5');
    expect(from('::ffff:203.0.113.5', null, '')).toBe('203.0.113.5');
    expect(from('203.0.113.5', '192.0.2.1', '10.0.0.0/8')).toBe('203.0.113.5');
    expect(from(undefined, '192.0.2.1', 'private')).toBeNull();
  });

  it('is what the named proxy wrote last, past the other named ones', () => {
    expect(from('10.0.0.1', '192.0.2.1', '10.0.0.1')).toBe('192.0.2.1');
    expect(from('::ffff:10.0.0.1', 'forged, 192.0.2.1, 172.20.0.3', 'private')).toBe('192.0.2.1');
    expect(from('10.0.0.1', '192.0.2.1, 172.20.0.3', '10.0.0.0/8')).toBe('172.20.0.3');
    expect(from('fd00::2', '2001:db8::7', 'private')).toBe('2001:db8::7');
  });

  it('reads an address with its port, and stops at what is no address', () => {
    expect(from('10.0.0.1', '192.0.2.1:51234', 'private')).toBe('192.0.2.1');
    expect(from('10.0.0.1', '[2001:db8::7]:443', 'private')).toBe('2001:db8::7');
    expect(from('10.0.0.1', '192.0.2.1, unknown', 'private')).toBe('10.0.0.1');
    expect(from('10.0.0.1', '10.0.0.9, 10.0.0.8', 'private')).toBe('10.0.0.9');
  });

  it('refuses a list with something else in it', () => {
    for (const list of ['proxy.example.com', '10.0.0.0/33', '10.0.0.0/', '10.0.0.0/x', '*', 'true']) expect(proxiesFrom(list), list).toBeNull();
  });
});

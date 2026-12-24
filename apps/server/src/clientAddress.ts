/**
 * The address a request comes from. The sign-in limit counts by it, and a session keeps it. Behind a proxy
 * or a load balancer the connection is the proxy's, and the person's own address is in X-Forwarded-For. That
 * header is only what somebody wrote there, so it is believed only when the connection itself comes from a
 * proxy the settings name (TRUSTED_PROXIES), and read from its end, where the nearest proxy wrote.
 */
import { BlockList, isIP } from 'node:net';
import { log } from './logger';

/** The header the server passes the address to the sign-in library in. One that comes from outside is dropped. */
export const CLIENT_ADDRESS = 'x-almodeer-client-address';

/** `private`: the address ranges a proxy on the same machine or in the same private network has. */
const PRIVATE = ['127.0.0.0/8', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '100.64.0.0/10', '169.254.0.0/16', '::1/128', 'fc00::/7', 'fe80::/10'];

const family = (address: string) => (isIP(address) === 6 ? 'ipv6' : 'ipv4');

/** An address as it is compared and counted: without a port, brackets or zone, and an IPv4 address written as IPv6 in its own form. Null when it is no address. */
function plain(text: string | undefined): string | null {
  let address = (text ?? '').trim();
  const bracketed = /^\[([^\]]+)\](?::\d+)?$/.exec(address);
  if (bracketed) address = bracketed[1]!;
  else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(address)) address = address.slice(0, address.lastIndexOf(':'));
  address = address.replace(/%.*$/, '').replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');
  return isIP(address) ? address : null;
}

/** The proxies a list names: addresses, ranges such as 10.0.0.0/16, and the word `private`. Null when one of them is none of these. */
export function proxiesFrom(list: string): BlockList | null {
  const proxies = new BlockList();
  for (const entry of list.split(/[\s,]+/).filter(Boolean).flatMap((e) => (e.toLowerCase() === 'private' ? PRIVATE : [e]))) {
    const [address = '', bits] = entry.split('/');
    const kind = isIP(address);
    if (!kind) return null;
    const most = kind === 6 ? 128 : 32;
    const length = bits === undefined ? most : Number(bits);
    if (!Number.isInteger(length) || length < 0 || length > most || bits === '') return null;
    proxies.addSubnet(address, length, family(address));
  }
  return proxies;
}

let told = false;

/** Who is asking: the connection's own address, unless it is a named proxy's; then the last address in the chain that is not. */
export function clientAddress(connection: string | undefined, forwarded: string | null, proxies: BlockList): string | null {
  let address = plain(connection);
  if (!address) return null;
  if (!forwarded) return address;
  if (!proxies.check(address, family(address))) {
    if (!told) log('warn', 'proxy.not_trusted', { from: address });
    told = true;
    return address;
  }
  for (const entry of forwarded.split(',').reverse()) {
    const next = plain(entry);
    if (!next) break;
    address = next;
    if (!proxies.check(address, family(address))) break;
  }
  return address;
}

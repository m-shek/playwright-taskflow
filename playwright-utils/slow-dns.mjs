// Preloaded into a private server (NODE_OPTIONS=--import) by the avatar DNS tests.
// Host names ending in .slow.test resolve after SLOW_DNS_MS and then fail, like a name server
// that answers late; every other name goes to the real resolver.
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';

const delay = Number(process.env.SLOW_DNS_MS ?? 1000);
const realLookup = dns.promises.lookup;
dns.promises.lookup = (host, ...rest) => {
  if (!String(host).endsWith('.slow.test')) return realLookup(host, ...rest);
  return new Promise((_, reject) =>
    setTimeout(() => reject(Object.assign(new Error(`getaddrinfo ENOTFOUND ${host}`), { code: 'ENOTFOUND' })), delay),
  );
};
// The app imports { lookup } from 'node:dns/promises'; make that named export see the change.
syncBuiltinESMExports();

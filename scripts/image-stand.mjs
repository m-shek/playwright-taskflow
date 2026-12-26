// Local stand for avatar tests (FR-13.3). Stands in for "some image host on the internet",
// so tests never contact external services. Listens on 127.0.0.1 only.
//   STAND_PORT=3200 node scripts/image-stand.mjs

import { createServer } from 'node:http';

const PORT = Number(process.env.STAND_PORT ?? 3200);

// A 1×1 PNG and the start of a JPEG: the app checks the signature bytes.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 0x20), Buffer.from([0xff, 0xd9])]);

// A real 32×16 JPEG (red left half, blue right half), as a phone camera stores it: the pixels
// are landscape and an EXIF Orientation tag 6 says "rotate 90° clockwise to view" (FN-15).
const LANDSCAPE_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAQACADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFgEBAQEAAAAAAAAAAAAAAAAABwYI/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AnAE8YUqA0EDn/9k=',
  'base64',
);
// APP1 "Exif": big-endian TIFF header, one IFD entry 0x0112 Orientation = 6.
const EXIF_ROTATE_90 = Buffer.from([
  0xff, 0xe1, 0x00, 0x22, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
  0x4d, 0x4d, 0x00, 0x2a, 0x00, 0x00, 0x00, 0x08,
  0x00, 0x01, 0x01, 0x12, 0x00, 0x03, 0x00, 0x00, 0x00, 0x01, 0x00, 0x06, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00,
]);
const PHONE_JPEG = Buffer.concat([LANDSCAPE_JPEG.subarray(0, 2), EXIF_ROTATE_90, LANDSCAPE_JPEG.subarray(2)]);

/** Probe id → number of requests: tells a test whether the app made a server-side request. */
const probes = new Map();
/** Held id → sends the delayed answer of /held/<id>.png. */
const waiting = new Map();

const routes = {
  '/avatar.png': (res) => image(res, 'image/png', PNG),
  '/avatar.jpg': (res) => image(res, 'image/jpeg', JPEG),
  // A phone photo: 32×16 pixels with EXIF Orientation 6, viewed as 16×32 (FN-15).
  '/phone-photo.jpg': (res) => image(res, 'image/jpeg', PHONE_JPEG),
  // A real PNG with a wrong header: the type must come from the bytes.
  '/png-as-text': (res) => image(res, 'text/plain', PNG),
  // HTML that claims to be an image (SEC-07b).
  '/fake.png': (res) => image(res, 'image/png', Buffer.from('<!doctype html><script>alert(1)</script>')),
  // Exactly one byte over the 1 MB limit, with a PNG signature.
  '/big.png': (res) => image(res, 'image/png', Buffer.concat([PNG, Buffer.alloc(1_000_001 - PNG.length)])),
  // Promises 1000 bytes, sends the PNG signature and drops the connection.
  '/truncated.png': (res) => {
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': 1000 });
    res.write(PNG, () => res.socket?.destroy());
  },
  // Starts a PNG, then sends one byte per second: never idle long enough for an idle timeout.
  '/drip.png': (res) => {
    res.writeHead(200, { 'Content-Type': 'image/png' });
    res.write(PNG);
    const timer = setInterval(() => res.write(' '), 1000);
    res.on('close', () => clearInterval(timer));
  },
  '/missing.png': (res) => {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('not found');
  },
};

function image(res, type, data) {
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
  res.end(data);
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://stand');
  if (url.pathname === '/health') return image(res, 'text/plain', Buffer.from('ok'));
  // /redirect?to=<url>: the app must not follow it.
  if (url.pathname === '/redirect') {
    res.writeHead(302, { Location: url.searchParams.get('to') ?? '/avatar.png' });
    return res.end();
  }
  // /probe/<id>.png serves a valid PNG and counts the request; /probes/<id> reports the count.
  const probe = url.pathname.match(/^\/probe\/([\w-]+)\.png$/);
  if (probe) {
    probes.set(probe[1], (probes.get(probe[1]) ?? 0) + 1);
    return image(res, 'image/png', PNG);
  }
  // /held/<id>.png counts the request like a probe but answers only after /release/<id>:
  // a test can act while the app is still downloading.
  const held = url.pathname.match(/^\/held\/([\w-]+)\.png$/);
  if (held) {
    probes.set(held[1], (probes.get(held[1]) ?? 0) + 1);
    waiting.set(held[1], () => image(res, 'image/png', PNG));
    return;
  }
  const release = url.pathname.match(/^\/release\/([\w-]+)$/);
  if (release) {
    waiting.get(release[1])?.();
    waiting.delete(release[1]);
    return image(res, 'text/plain', Buffer.from('released'));
  }
  // /endless-redirect/<id>: a 302 whose body never ends. When the app hangs up, the probe
  // "<id>-closed" is counted, so a test can tell a closed connection from one being drained.
  const endless = url.pathname.match(/^\/endless-redirect\/([\w-]+)$/);
  if (endless) {
    res.writeHead(302, { Location: '/avatar.png', 'Content-Type': 'text/plain' });
    const timer = setInterval(() => res.write('x'.repeat(1024)), 50);
    res.on('close', () => {
      clearInterval(timer);
      probes.set(`${endless[1]}-closed`, (probes.get(`${endless[1]}-closed`) ?? 0) + 1);
    });
    return;
  }
  const count = url.pathname.match(/^\/probes\/([\w-]+)$/);
  if (count) return image(res, 'application/json', Buffer.from(JSON.stringify({ hits: probes.get(count[1]) ?? 0 })));
  const route = routes[url.pathname];
  if (route) return route(res);
  res.writeHead(404);
  res.end();
}).listen(PORT, '127.0.0.1', () => console.log(`Image stand at http://127.0.0.1:${PORT}`));

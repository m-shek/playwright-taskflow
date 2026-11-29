import { parseBugs } from '../app/bugs.js';

// Ports of the test stand, shared by playwright.config.ts and the tests.
// Bug-hunt mode (BUGS=...) uses its own ports so it never meets a secure server.
export const HUNT_MODE = parseBugs(process.env.BUGS ?? '').size > 0;
export const APP_PORT = Number(process.env.PORT ?? (HUNT_MODE ? 3100 : 3000));
export const STAND_PORT = Number(process.env.STAND_PORT ?? (HUNT_MODE ? 3300 : 3200));
/** The local image host for avatar tests (scripts/image-stand.mjs). */
export const STAND_ORIGIN = `http://127.0.0.1:${STAND_PORT}`;

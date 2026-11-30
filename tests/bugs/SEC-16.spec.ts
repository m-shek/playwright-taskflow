import { test, expect } from '../../playwright-utils/fixtures';
import { STAND_ORIGIN } from '../../playwright-utils/stand';

// The image stand runs on another port, so for the browser it is another site.
test('[SEC-16 · A02:2025 · API8:2023 · CWE-942, CWE-1021] another site can neither read the API nor frame the app', async ({
  detects,
  page,
  baseURL,
}) => {
  detects('SEC-16');
  await page.goto(`${STAND_ORIGIN}/health`);

  // CORS: the other site's script must not get the response.
  const read = await page.evaluate(async (app) => {
    try {
      const response = await fetch(`${app}/api/health`, { credentials: 'include' });
      return `read with status ${response.status}`;
    } catch {
      return 'blocked';
    }
  }, baseURL!);
  expect(read, 'FR-22.4: CORS is allowed only for the app itself').toBe('blocked');

  // Clickjacking: the app must refuse to be shown inside the other site's frame.
  await page.evaluate(
    (app) =>
      new Promise((resolve) => {
        const frame = document.createElement('iframe');
        frame.src = `${app}/index.html`;
        frame.onload = resolve;
        document.body.append(frame);
      }),
    baseURL!,
  );
  const framed = page.frames().find((frame) => frame !== page.mainFrame())!;
  await expect(framed.getByRole('heading', { name: 'Log in' }), 'FR-22.4: X-Frame-Options DENY').toHaveCount(0);
});

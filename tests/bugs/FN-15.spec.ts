import { test, expect } from '../../playwright-utils/fixtures';
import { STAND_ORIGIN } from '../../playwright-utils/stand';

// Real case: WordPress plugin Advanced User Avatar (2025) — phone photos were shown on their side
// until EXIF orientation support was added in v1.1.2.

test('[FN-15 · image metadata] a phone photo avatar is shown upright', async ({ detects, freshUser: { api }, page }) => {
  detects('FN-15');
  // 32×16 pixels with EXIF Orientation 6: the camera says "rotate 90° to view", so the photo is 16×32.
  expect((await api.setAvatar(`${STAND_ORIGIN}/phone-photo.jpg`)).status()).toBe(200);
  const response = await api.avatar(await api.myId());
  expect(response.status()).toBe(200);
  const stored = `data:${response.headers()['content-type']};base64,${(await response.body()).toString('base64')}`;

  // The avatar needs the Authorization header, so the browser decodes the downloaded bytes.
  const shown = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight };
  }, stored);

  expect(shown, 'FR-13.4: the browser applies the EXIF orientation').toEqual({ width: 16, height: 32 });
});

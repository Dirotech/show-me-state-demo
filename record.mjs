// Record just the two offline checkout runs. Jira and MCP must be filmed live.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as pause } from 'node:timers/promises';
import { chromium } from 'playwright';

const browser = await chromium.launch({ channel: 'chrome' });
const fps = 12;
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, offline: true,
  });
  page.setDefaultTimeout(5000);
  await page.goto(new URL('./index.html#before', import.meta.url).href);
  await page.locator('#before[aria-pressed=true]').waitFor();
  const encoder = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
    '-vcodec', 'mjpeg', '-i', '-', '-an', '-c:v', 'libx264', '-crf', '15',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', 'checkout.mp4',
  ], { stdio: ['pipe', 'ignore', 'inherit'] });
  await once(encoder, 'spawn');
  const encoded = once(encoder, 'close');
  let stopped = false;
  const start = performance.now();
  const record = (async () => {
    let n = 0;
    while (!stopped) {
      const image = await page.screenshot({type: 'jpeg', quality: 98, caret: 'initial'});
      do {
        if (!encoder.stdin.write(image)) await once(encoder.stdin, 'drain');
        n++;
      } while (1000 * n / fps < performance.now() - start);
      await pause(Math.max(0, start + 1000 * n / fps - performance.now()));
    }
  })();

  try {
    for (const version of ['before', 'after']) {
      if (version === 'after') {
        await page.locator('#after').click();
        await page.locator('#after[aria-pressed=true]').waitFor();
      }
      console.log(version, ((performance.now() - start) / 1000).toFixed(1), 's');
      await pause(700);
      await page.getByLabel('Street address').selectText();
      await page.keyboard.type('84 Lake Road, Apt 2', { delay: 78 });
      for (let i = 0; i < 3; i++) {
        await page.keyboard.press('Tab');
        await pause(260);
      }
      await page.keyboard.press('Enter');
      await page.locator('#error').waitFor();
      assert.equal(await page.locator('#street').inputValue(), version === 'before' ? '' : '84 Lake Road, Apt 2');
      assert.ok(await page.evaluate(() => document.querySelector('#place').getBoundingClientRect().bottom <= innerHeight));
      await pause(2400);
    }
    await page.keyboard.press('Tab');
    await pause(450);
    await page.keyboard.press('Enter');
    await page.locator('#success').waitFor();
    await pause(2200);
  } finally {
    stopped = true;
    await record;
    encoder.stdin.end();
    const [code] = await encoded;
    assert.equal(code, 0);
  }
} finally {
  await browser.close();
}

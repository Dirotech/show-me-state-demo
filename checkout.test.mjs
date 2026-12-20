import assert from 'node:assert/strict';
import { access, mkdir } from 'node:fs/promises';
import { test, before, after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

// This fixture has no connection to Jira. Browser assertions check actual
// interactions. Screenshots are optional artifacts for a person to review.
const capture = process.argv.includes('--capture');
const output = new URL('./evidence/', import.meta.url);
const url = new URL('./index.html', import.meta.url);
const sample = ['Jo Silva', 'jo@example.com', '84 Lake Road, Apt 2', 'Oakwood', '10005'];
const viewport = { width: 1440, height: 900 };
let browser;

before(async () => {
  if (capture) await mkdir(output, { recursive: true });
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); });

async function open(t, version, size = viewport) {
  const page = await browser.newPage({ viewport: size, offline: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(5000);
  await page.goto(url.href + '#' + version);
  await page.waitForSelector('#' + version + '[aria-pressed=true]');
  assert.ok(await page.locator('img').evaluate(img => img.naturalWidth > 0));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  return page;
}

async function fill(page) {
  const inputs = page.locator('input');
  for (const [i, value] of sample.entries()) await inputs.nth(i).fill(value);
}

async function shot(page, name) {
  if (!capture) return;
  await page.screenshot({ path: fileURLToPath(new URL(name + '.png', output)), fullPage: true });
}

// Same assertion on both versions. With npm run check:before the lost
// values must fail this test. npm test includes it as a negative control.
async function retryFlow(t, version, expectLoss) {
  const page = await open(t, version);
  await fill(page);
  const place = page.getByRole('button', { name: 'Place order' });
  await place.click();
  const busy = page.getByRole('button', { name: 'Placing order…' });
  assert.ok(await busy.isDisabled());
  assert.ok(await page.getByText('Please wait', { exact: false }).isVisible());
  if (version === 'after') await shot(page, 'in-progress');
  await page.locator('#error').waitFor();
  assert.match(await page.locator('#error').innerText(), /timed out/);
  const values = await page.locator('input').evaluateAll(inputs => inputs.map(input => input.value));
  if (expectLoss) {
    assert.deepEqual(values, sample.map(() => ''));
    await shot(page, 'before-lost-fields');
    return;
  }
  assert.deepEqual(values, sample, 'All five edited fields should survive a failed order');
  if (version === 'after') await shot(page, 'action-failed');
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByRole('heading', { name: 'Order confirmed' }).waitFor();
  assert.ok(await page.locator('form').isHidden());
  assert.ok(await page.locator('#error').isHidden());
  if (version === 'after') await shot(page, 'success');
  await page.getByRole('button', { name: 'Start over' }).click();
  assert.ok(await place.isEnabled());
}

const check = process.argv.find(arg => arg.startsWith('--check='));
if (check) {
  const version = check.split('=')[1];
  assert.ok(['before', 'after'].includes(version));
  test('Keep delivery details through the timeout and retry', t => retryFlow(t, version, false));
} else {
  test('Before fix reproduces the loss of all five edited fields', t => retryFlow(t, 'before', true));
  test('After fix preserves all five edits and only submits once during retry', t => retryFlow(t, 'after', false));

  test('Explain disabled submission, reject a malformed address and restore focus', async t => {
    const page = await open(t, 'after');
    const email = page.getByLabel('Email address');
    await email.fill('');
    assert.ok(await page.locator('#place').isDisabled());
    assert.match(await page.locator('#hint').innerText(), /Complete all five fields/);
    await shot(page, 'disabled');
    await email.fill('alex.example.com');
    await page.locator('#place').click();
    assert.ok(await page.locator('#email-error').isVisible());
    assert.ok(await page.locator('#email:focus').count());
    await shot(page, 'validation-error');
    await email.fill('alex@example.com');
    assert.ok(await page.locator('#email-error').isHidden());
    await page.getByLabel('ZIP code').fill('101');
    await page.locator('#place').click();
    assert.ok(await page.locator('#zip-error').isVisible());
  });

  test('Keyboard reaches each field and the order button with a visible outline', async t => {
    const page = await open(t, 'after');
    await page.locator('#reset').focus();
    for (const id of ['customer', 'email', 'street', 'city', 'zip', 'place']) {
      await page.keyboard.press('Tab');
      const focused = page.locator('#' + id + ':focus-visible');
      assert.ok(await focused.count(), id);
      assert.ok(await focused.evaluate(el => parseFloat(getComputedStyle(el).outlineWidth) >= 2));
      if (id === 'street') await shot(page, 'focus-visible');
    }
  });

  test('Switching versions cancels pending work and fits narrow screens', async t => {
    const page = await open(t, 'before', {width: 320, height: 740});
    await page.locator('#place').click();
    await page.locator('#after').click();
    await page.waitForSelector('#after[aria-pressed=true]');
    // Let the previous timer expire before checking that there was no stale error.
    await new Promise(resolve => setTimeout(resolve, 1600));
    assert.ok(await page.locator('#error').isHidden());
    assert.ok(await page.locator('#place').isEnabled());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });

  test('The judge guide fits phone and desktop widths and all bundled links resolve', async t => {
    const page = await browser.newPage({ viewport, offline: true });
    t.after(() => page.close());
    await page.goto(new URL('./START-HERE.html', import.meta.url).href);
    assert.ok(await page.locator('img').evaluate(img => img.naturalWidth > 0));
    const links = await page.locator('a').evaluateAll(nodes => nodes.map(node => node.href));
    for (const link of links.filter(href => href.startsWith('file:'))) await access(new URL(link));
    for (const width of [1440, 600, 320]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
    }
  });
}

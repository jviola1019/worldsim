/**
 * One way through the New World screen for every tool, benchmark and browser test, so a change of that screen is one
 * change here. Expects the title screen; ends when the world is on screen.
 *   start 'God mode' | 'Realistic' | 'Observer'; era 1 to 10; size and land by their labels; more = extra clicks.
 */
export async function chooseWorld(page, { start = 'God mode', era = 1, seed, size, land, name } = {}) {
  await page.getByRole('button', { name: 'New world' }).click();
  await page.getByTestId('starts').getByRole('button', { name: start }).click();
  if (era > 1) await page.locator('#wera').fill(String(era));
  if (seed || size || land || name) {
    await page.getByText('More options').click();
    if (size) await page.getByRole('group', { name: 'Size' }).getByRole('button', { name: size, exact: true }).click();
    if (land) await page.locator('#wland').selectOption(land);
    if (name) await page.locator('#wname').fill(name);
    if (seed) await page.locator('#wseed').fill(seed);
  }
}

export async function makeWorld(page, o = {}) {
  await chooseWorld(page, o);
  await page.getByRole('button', { name: 'Create world' }).click();
  if ((o.era ?? 1) > 1) await page.getByRole('dialog', { name: /^Start in the/ }).getByRole('button', { name: /^Start in / }).click();
  await page.waitForSelector('canvas.canvas:not(.gl)', { timeout: 60000 });
}

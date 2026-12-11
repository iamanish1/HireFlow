import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const widths = [1440, 1280, 1024, 768, 390];
const jobId = '00000000000000000000000a';
const candidateId = '000000000000000000000064';
const routes = [
  ['/dashboard', 'Recruitment overview'], ['/jobs', 'Jobs'], ['/jobs/' + jobId, 'AI Engineer'],
  ['/candidates', 'Candidates'], ['/candidates/' + candidateId, 'Mira Vale'], ['/pipeline', 'Hiring pipeline'],
  ['/documents', 'Knowledge base'], ['/assistant', 'AI assistant'], ['/audit-logs', 'Audit logs'],
];
const snapshots = process.env.HIREFLOW_SCREENSHOTS;
async function capture(page, name, width) {
  if (!snapshots || ![390, 1440].includes(width)) return;
  await mkdir(snapshots, { recursive: true });
  await page.screenshot({ path: join(snapshots, name + '-' + width + '.png'), animations: 'disabled' });
}
async function signIn(page, role = 'Recruiter') {
  await page.goto('/login');
  await page.getByRole('button', { name: role, exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Recruitment overview' })).toBeVisible();
}

for (const width of widths) {
  test('renders all ten primary screens at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: width <= 390 ? 844 : 1000 });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to HireFlow' })).toBeVisible();
    await capture(page, 'login', width);
    await page.getByRole('button', { name: 'Recruiter', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Recruitment overview' })).toBeVisible();
    for (const [path, title] of routes) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
      await expect(page.getByRole('status', { name: 'Loading data' })).toHaveCount(0);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await capture(page, path.replaceAll('/', '-').slice(1), width);
    }
    expect(errors).toEqual([]);
  });
}

test('protects routes, restores auth, and supports the mobile navigation drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/jobs');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: 'Viewer', exact: true }).click();
  await expect(page).toHaveURL(/\/jobs$/);
  await expect(page.getByRole('button', { name: 'Create job' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Jobs' })).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav.getByRole('link', { name: 'Audit logs' })).toHaveCount(0);
  await nav.getByRole('link', { name: 'Knowledge base' }).click();
  await expect(page.getByRole('heading', { name: 'Knowledge base' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Upload document' })).toHaveCount(0);
  await page.goto('/audit-logs');
  await expect(page).toHaveURL(/\/403$/);
  await page.getByRole('banner').getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('creates and edits a job, imports CSV, and previews uploaded text', async ({ page }) => {
  await signIn(page);
  await page.getByRole('button', { name: 'Create job' }).click();
  const form = page.getByRole('dialog');
  await form.getByRole('button', { name: 'Create job' }).click();
  await expect(form.getByText('Enter a job title')).toBeVisible();
  await form.getByLabel('Job title').fill('Verification Engineer');
  await form.getByLabel('Department').fill('Quality');
  await form.getByRole('button', { name: 'Create job' }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole('link', { name: 'Jobs', exact: true }).click();
  await page.getByRole('link', { name: 'Verification Engineer' }).click();
  await page.getByRole('button', { name: 'Edit job' }).click();
  await form.getByLabel('Status', { exact: true }).selectOption('open');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole('link', { name: 'Candidates', exact: true }).click();
  await page.getByRole('button', { name: 'Import CSV' }).click();
  await form.getByLabel('Associated job').selectOption({ label: 'Verification Engineer' });
  await form.locator('input[type=file]').setInputFiles({ name: 'sample.csv', mimeType: 'text/csv',
    buffer: Buffer.from('name,email,notice period\nTesting Person, TESTING@EXAMPLE.COM ,Immediate\nDuplicate,testing@example.com,15 days\nBad,invalid,0') });
  await form.getByRole('button', { name: 'Review' }).click();
  await expect(form.getByRole('heading', { name: 'Review import' })).toBeVisible();
  await form.getByRole('button', { name: 'Import CSV' }).click();
  await expect(form.getByRole('heading', { name: 'Import results' })).toBeVisible();
  await expect(form.getByText('Duplicate application')).toBeVisible();
  await expect(form.getByText('Invalid email address')).toBeVisible();
  await form.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('link', { name: 'Testing Person' })).toBeVisible();
  await page.getByRole('link', { name: 'Knowledge base' }).click();
  await page.getByRole('button', { name: 'Upload document' }).click();
  await form.locator('input[type=file]').setInputFiles({ name: 'Screening notes.txt', mimeType: 'text/plain',
    buffer: Buffer.from('Screening includes reviewing the agreed role criteria.') });
  await form.getByRole('button', { name: 'Upload document' }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole('button', { name: 'Screening notes.txt', exact: true }).click();
  await expect(form.getByText('Screening includes reviewing the agreed role criteria.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(form).toHaveCount(0);
});

test('opens sources and executes a stage change only through the approval button', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'AI assistant' }).click();
  await page.getByRole('button', { name: 'What does our recruitment policy say about notice periods?' }).click();
  await page.getByRole('button', { name: /Open citation 1/ }).click();
  await expect(page.getByRole('dialog')).toContainText('Joining and availability');
  await page.keyboard.press('Escape');
  const composer = page.getByRole('textbox', { name: 'Ask the assistant' });
  await composer.fill('Move Mira Vale to offer');
  await composer.press('Enter');
  const proposal = page.getByRole('region', { name: 'Proposed stage change' });
  await expect(proposal.getByRole('heading', { name: 'Review proposed change' })).toBeVisible();
  await composer.fill('approve');
  await composer.press('Enter');
  await expect(page.getByText('Use the approval buttons on the proposed change to confirm or reject it.')).toBeVisible();
  await expect(proposal.getByRole('heading', { name: 'Review proposed change' })).toBeVisible();
  await proposal.getByRole('button', { name: 'Approve change' }).click();
  await expect(proposal.getByRole('heading', { name: 'Change approved' })).toBeVisible();
  await page.getByRole('link', { name: 'Audit logs' }).click();
  await expect(page.getByRole('row', { name: /Mira Vale Stage updated Interview Offer AI-assisted/ })).toBeVisible();
  await page.goto('/candidates/' + candidateId);
  await expect(page.getByText('Offer', { exact: true }).first()).toBeVisible();
});

test('moves a candidate on the pipeline by dragging and through the keyboard stage dialog', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await signIn(page);
  await page.getByRole('link', { name: 'Hiring pipeline' }).click();
  const screening = page.getByRole('region', { name: 'Screening stage' });
  const interview = page.getByRole('region', { name: 'Interview stage' });
  const handle = interview.getByRole('button', { name: 'Drag Mira Vale to another stage' });
  await expect(handle).toBeVisible();
  const from = await handle.boundingBox();
  const to = await screening.boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + 100, { steps: 15 });
  await page.mouse.up();
  await expect(screening.getByRole('link', { name: 'Mira Vale', exact: true })).toBeVisible();
  const menu = screening.getByRole('button', { name: 'Actions for Mira Vale' });
  await menu.focus();
  await menu.press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: 'Change hiring stage' })).toBeVisible();
  await dialog.getByLabel('Hiring stage').selectOption('interview');
  await dialog.getByRole('button', { name: 'Update stage' }).click();
  await expect(interview.getByRole('link', { name: 'Mira Vale', exact: true })).toBeVisible();
});

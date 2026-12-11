import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import jwt from '../../server/node_modules/jsonwebtoken/index.js';
import { samplePdf } from '../../server/test/fixtures/policyPdf.js';

const api = 'http://127.0.0.1:5190/api';
const recruiter = { email: 'recruiter@hireflow.test', password: 'browser-test-recruiter' };
const viewer = { email: 'viewer@hireflow.test', password: 'browser-test-viewer' };

test('sets up a personal Recruiter account and signs in with its own credentials', async ({ page }) => {
  const credentials = { email: 'personal-recruiter@example.test', password: 'Personal recruiter test password' };
  await page.goto('/login');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Full name').fill('Personal Recruiter');
  await page.getByLabel('Email address').fill(credentials.email);
  await page.locator('input[autocomplete=new-password]').fill(credentials.password);
  await page.getByLabel('Workspace setup code').fill('isolated-browser-recruiter-setup-code');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Create job' })).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, credentials);
  await expect(page.getByRole('button', { name: 'Create job' })).toBeVisible();
});

test('sets up a personal Viewer account and signs back in with the chosen password', async ({ page, request }) => {
  const credentials = { email: 'personal-account@example.test', password: 'Personal test account password' };
  await page.goto('/login');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Full name').fill('Personal Account');
  await page.getByLabel('Email address').fill(credentials.email);
  await page.locator('input[autocomplete=new-password]').fill(credentials.password);
  await page.getByLabel('Workspace setup code').fill('invalid');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid workspace setup code');
  await page.getByLabel('Workspace setup code').fill('isolated-browser-account-setup-code');
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Recruitment overview' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create job' })).toHaveCount(0);
  await page.getByRole('banner').getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await signIn(page, credentials);
  const denied = await request.post(api + '/auth/register', {
    data: { ...credentials, name: 'Personal Account', setupCode: 'isolated-browser-account-setup-code', role: 'recruiter' },
  });
  expect(denied.status()).toBe(400);
});
const fixture = fileURLToPath(new URL('../../sample-data/messy-candidates.csv', import.meta.url));

async function signIn(page, account = recruiter, landing = 'Recruitment overview') {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(account.email);
  await page.getByLabel('Password', { exact: false }).first().fill(account.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: landing, exact: true })).toBeVisible();
}
const bearer = (token) => ({ Authorization: 'Bearer ' + token });
const sessionToken = (page) => page.evaluate(() => JSON.parse(sessionStorage.getItem('hireflow.api.session.v1')).token);
const link = (page, title) => page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: title, exact: true });

test('authenticates real seeded users, restores sessions, and enforces viewer permissions', async ({ page, request }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const health = await request.get(api + '/health', { headers: { Origin: 'http://127.0.0.1:5191' } });
  expect(await health.json()).toEqual({ status: 'ok' });
  expect(health.headers()['access-control-allow-origin']).toBe('http://127.0.0.1:5191');
  expect((await request.get(api + '/jobs')).status()).toBe(401);
  await page.goto('/jobs');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Demo access')).toHaveCount(0);
  await page.getByLabel('Email address').fill(recruiter.email);
  await page.getByLabel('Password', { exact: false }).first().fill('invalid-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Invalid email or password');
  await signIn(page, recruiter, 'Jobs');
  await link(page, 'Dashboard').click();
  const restore = page.waitForResponse((response) => response.url() === api + '/auth/me' && response.ok());
  await page.reload();
  await restore;
  await expect(page.getByRole('heading', { name: 'Recruitment overview' })).toBeVisible();
  await page.getByRole('banner').getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, viewer);
  await expect(link(page, 'Audit logs')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Create job' })).toHaveCount(0);
  await link(page, 'Hiring pipeline').click();
  await expect(page.getByRole('region', { name: 'Applied stage' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Drag / })).toHaveCount(0);
  const headers = bearer(await sessionToken(page));
  expect((await request.post(api + '/jobs', { headers, data: { title: 'Denied' } })).status()).toBe(403);
  expect((await request.post(api + '/actions/' + 'f'.repeat(24) + '/approve', { headers })).status()).toBe(403);
  await page.goto('/audit-logs');
  await expect(page).toHaveURL(/\/403$/);
  const expired = jwt.sign({}, 'isolated browser integration JWT secret only', {
    subject: 'a'.repeat(24), expiresIn: -1, issuer: 'hireflow-api', audience: 'hireflow-client',
  });
  await page.evaluate((token) => sessionStorage.setItem('hireflow.api.session.v1', JSON.stringify({ token })), expired);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login$/);
  expect(await sessionToken(page).catch(() => null)).toBeNull();
  expect(errors).toEqual([]);
});

test('persists job and candidate CRUD, filters, pipeline moves, dashboard counts, and audit history', async ({ page, request }) => {
  await signIn(page);
  const headers = bearer(await sessionToken(page));
  const before = (await (await request.get(api + '/dashboard', { headers })).json()).data;
  await page.getByRole('button', { name: 'Create job' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Job title').fill('Integration Test Engineer');
  await dialog.getByLabel('Status', { exact: true }).selectOption('open');
  await dialog.getByRole('button', { name: 'Create job' }).click();
  await expect(dialog).toHaveCount(0);
  await link(page, 'Jobs').click();
  await page.getByRole('searchbox').fill('Integration Test');
  await page.getByRole('link', { name: 'Integration Test Engineer' }).click();
  const jobPath = new URL(page.url()).pathname;
  const jobId = jobPath.split('/').at(-1);
  await page.getByRole('button', { name: 'Edit job' }).click();
  await dialog.getByLabel('Department').fill('Quality Engineering');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Quality Engineering').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Candidates' }).click();
  await page.getByRole('button', { name: 'Add candidate' }).click();
  await expect(dialog.getByLabel('Associated job')).toHaveValue(jobId);
  await dialog.getByLabel('Full name').fill('Casey Integration');
  await dialog.getByLabel('Email', { exact: false }).fill('casey.integration@example.test');
  await dialog.getByLabel('Experience in years').fill('0');
  await dialog.getByRole('button', { name: 'Add candidate' }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole('link', { name: 'Casey Integration' }).click();
  const candidatePath = new URL(page.url()).pathname;
  const candidateId = candidatePath.split('/').at(-1);
  await expect(page.getByText('Unknown', { exact: true })).toBeVisible();
  await expect(page.getByText('Fresher', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Edit candidate' }).click();
  await dialog.getByLabel('Notice period in days').fill('0');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Immediate', { exact: true })).toBeVisible();
  expect((await request.post(api + '/candidates', { headers, data: { name: 'Duplicate', email: 'CASEY.INTEGRATION@example.test', jobId } })).status()).toBe(409);
  expect((await request.delete(api + '/jobs/' + jobId, { headers })).status()).toBe(409);
  await link(page, 'Hiring pipeline').click();
  await page.getByLabel('Filter pipeline by job').selectOption(jobId);
  const applied = page.getByRole('region', { name: 'Applied stage' });
  await applied.getByRole('button', { name: 'Actions for Casey Integration' }).click();
  await page.getByRole('button', { name: 'Change stage' }).click();
  await dialog.getByLabel('Hiring stage').selectOption('screening');
  await dialog.getByRole('button', { name: 'Update stage' }).click();
  await expect(page.getByRole('region', { name: 'Screening stage' }).getByRole('link', { name: 'Casey Integration' })).toBeVisible();
  const after = (await (await request.get(api + '/dashboard', { headers })).json()).data;
  expect(after.totalJobs).toBe(before.totalJobs + 1);
  expect(after.totalCandidates).toBe(before.totalCandidates + 1);
  expect(after.stageCounts.screening).toBe(before.stageCounts.screening + 1);
  await page.goto(candidatePath);
  await expect(page.getByRole('heading', { name: 'Stage history' })).toBeVisible();
  await expect(page.getByText(/Applied to Screening/)).toBeVisible();
  await page.getByRole('button', { name: 'Candidate options' }).click();
  await page.getByRole('button', { name: 'Delete candidate' }).click();
  await dialog.getByRole('button', { name: 'Delete candidate' }).click();
  await expect(page).toHaveURL(/\/candidates$/);
  expect((await request.get(api + '/candidates/' + candidateId, { headers })).status()).toBe(404);
  await link(page, 'Jobs').click();
  await page.getByRole('searchbox').fill('Integration Test');
  await page.getByRole('button', { name: 'Actions for Integration Test Engineer' }).click();
  await page.getByRole('button', { name: 'Delete job' }).click();
  await dialog.getByRole('button', { name: 'Delete job' }).click();
  await expect(dialog).toHaveCount(0);
  expect((await request.get(api + '/jobs/' + jobId, { headers })).status()).toBe(404);
  await page.goto('/jobs/invalid-id');
  await expect(page.getByText('Record not found', { exact: true })).toBeVisible();
});

test('imports the sample CSV and extracts real TXT and PDF previews', async ({ page, request }) => {
  await signIn(page);
  const headers = bearer(await sessionToken(page));
  const before = (await (await request.get(api + '/dashboard', { headers })).json()).data.totalCandidates;
  await page.getByRole('button', { name: 'Import CSV' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Associated job').selectOption({ label: 'Backend Developer' });
  await dialog.locator('input[type=file]').setInputFiles(fixture);
  await dialog.getByRole('button', { name: 'Review' }).click();
  const upload = page.waitForResponse((response) => response.url() === api + '/candidates/import' && response.ok());
  await dialog.getByRole('button', { name: 'Import CSV' }).click();
  const report = (await (await upload).json()).data;
  expect(report).toMatchObject({ totalRows: 10, imported: 5, duplicates: 1, invalid: 4 });
  expect(report.normalizedRows).toBeGreaterThan(0);
  await expect(dialog.getByText('Duplicate application')).toBeVisible();
  await expect(dialog.getByText('Invalid email address')).toBeVisible();
  await dialog.getByRole('button', { name: 'Done' }).click();
  const after = (await (await request.get(api + '/dashboard', { headers })).json()).data;
  expect(after.totalCandidates).toBe(before + report.imported);
  const filtered = await request.get(api + '/candidates', { headers, params: { search: 'zoya.ash@example.test', maxNoticePeriodDays: 14 } });
  expect((await filtered.json()).data[0]).toMatchObject({ noticePeriodDays: 14, email: 'zoya.ash@example.test', stage: 'offer' });
  const unknown = await request.get(api + '/candidates', { headers, params: { search: 'leo.frost@example.test', maxNoticePeriodDays: 30 } });
  expect((await unknown.json()).data).toHaveLength(0);

  await link(page, 'Knowledge base').click();
  for (const file of [
    { name: 'Browser policy.txt', mimeType: 'text/plain', buffer: Buffer.from('Structured interview feedback is due in two working days.') },
    { name: 'Browser policy.pdf', mimeType: 'application/pdf', buffer: samplePdf() },
  ]) {
    await page.getByRole('button', { name: 'Upload document' }).click();
    await dialog.locator('input[type=file]').setInputFiles(file);
    await dialog.getByRole('button', { name: 'Upload document' }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button', { name: file.name, exact: true }).click();
    await expect(dialog.getByText('Extracted text')).toBeVisible();
    if (file.name.endsWith('.pdf')) {
      await expect(dialog.getByText('chunk-1 · Page 1')).toBeVisible();
      await expect(dialog.getByText('Joining within thirty days.')).toBeVisible();
    } else {
      await expect(dialog.getByText('Structured interview feedback is due in two working days.')).toBeVisible();
    }
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Upload document' }).click();
  await dialog.locator('input[type=file]').setInputFiles({
    name: 'fake.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a PDF'),
  });
  await dialog.getByRole('button', { name: 'Upload document' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Upload a PDF or UTF-8 TXT document');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Actions for Browser policy.pdf' }).click();
  await page.getByRole('button', { name: 'Delete document' }).click();
  await dialog.getByRole('button', { name: 'Delete document' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Browser policy.pdf', exact: true })).toHaveCount(0);
});

test('uses real tools, displays citations, recovers proposals and commits explicit decisions', async ({ page, request }) => {
  await signIn(page);
  const headers = bearer(await sessionToken(page));
  await link(page, 'AI assistant').click();
  await expect(page.getByText('Demo mode', { exact: true })).toHaveCount(0);
  const composer = page.getByRole('textbox', { name: 'Ask the assistant' });
  async function ask(prompt) {
    await composer.fill(prompt);
    const result = page.waitForResponse((response) => response.url() === api + '/chat');
    await composer.press('Enter');
    return result;
  }
  const availabilityResponse = await ask('Which candidates can join within 30 days?');
  const availabilitySources = (await availabilityResponse.json()).data.sources;
  expect(availabilitySources.length).toBeGreaterThan(0);
  for (const source of availabilitySources) {
    const { data } = await (await request.get(api + '/candidates/' + source.recordId, { headers })).json();
    expect(data.noticePeriodDays).not.toBeNull();
    expect(data.noticePeriodDays).toBeLessThanOrEqual(30);
  }
  await ask('What does our recruitment policy say about joining requirements?');
  await page.getByRole('button', { name: /Open citation 1: recruitment-policy.txt/ }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Extracted text' })).toBeVisible();
  await page.keyboard.press('Escape');
  const combined = await ask("Which candidates satisfy our recruitment policy's joining requirements?");
  const sources = (await combined.json()).data.sources;
  expect(sources.map(({ type }) => type)).toEqual(expect.arrayContaining(['document', 'candidate']));
  await ask('What is our approach to hiring on Mars?');
  await expect(page.getByText("I don't know based on the available information.")).toBeVisible();
  const response = await ask('Move Mira Vale to interview');
  const proposal = (await response.json()).data.pendingAction;
  const before = (await (await request.get(api + '/candidates/' + proposal.candidateId, { headers })).json()).data.stage;
  expect(before).toBe(proposal.currentStage);
  await expect(page.getByRole('region', { name: 'Proposed stage change' })).toContainText(proposal.id);
  await ask('approve');
  const unchanged = (await (await request.get(api + '/candidates/' + proposal.candidateId, { headers })).json()).data.stage;
  expect(unchanged).toBe(before);
  await page.reload();
  const restored = page.getByRole('region', { name: 'Outstanding proposals' });
  await expect(restored).toContainText(proposal.id);
  const approve = page.waitForResponse((result) => result.url().endsWith('/actions/' + proposal.id + '/approve'));
  await restored.getByRole('button', { name: 'Approve change' }).click();
  expect((await approve).status()).toBe(200);
  await expect(restored.getByRole('heading', { name: 'Change approved' })).toBeVisible();
  const audit = (await (await request.get(api + '/audit-logs', { headers, params: { candidateId: proposal.candidateId, source: 'ai' } })).json()).data;
  expect(audit.filter(({ actionId }) => actionId === proposal.id)).toHaveLength(1);
  expect((await request.post(api + '/actions/' + proposal.id + '/approve', { headers })).status()).toBe(409);
  const second = (await (await ask('Move Mira Vale to offer')).json()).data.pendingAction;
  const secondCard = page.getByRole('region', { name: 'Proposed stage change' }).filter({ hasText: second.id });
  await secondCard.getByRole('button', { name: 'Reject', exact: true }).click();
  await expect(secondCard.getByRole('heading', { name: 'Change rejected' })).toBeVisible();
  const candidate = (await (await request.get(api + '/candidates/' + proposal.candidateId, { headers })).json()).data;
  expect(candidate.stage).toBe('interview');
  expect((await ask('Simulate provider outage')).status()).toBe(503);
  await expect(page.getByRole('alert')).toContainText('AI assistant is temporarily unavailable');
  await page.route(api + '/jobs?**', (route) => route.abort());
  await link(page, 'Jobs').click();
  await expect(page.getByText(/Could not reach the HireFlow API/)).toBeVisible();
});

test('renders live data on mobile without page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  for (const [path, heading] of [
    ['/dashboard', 'Recruitment overview'], ['/jobs', 'Jobs'], ['/candidates', 'Candidates'],
    ['/pipeline', 'Hiring pipeline'], ['/documents', 'Knowledge base'], ['/assistant', 'AI assistant'],
    ['/audit-logs', 'Audit logs'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Loading data' })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
});

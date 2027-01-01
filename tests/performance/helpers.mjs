import { gzipSync } from 'node:zlib';
import { hash } from '@node-rs/argon2';
import postgres from 'postgres';
import { uniqueEmail } from '../e2e/helpers.mjs';

const ACCOUNT_ROLE = 1;
const LEADER_ROLE = 4;
const PASSWORD = 'original-password-123';

/**
 * Writes a Leader and their team straight to the test schema, because Mailpit, which signup
 * needs, is rejected in production.
 * @returns {Promise<{ email: string, password: string }>}
 */
export async function createLeader() {
  const email = uniqueEmail();
  const passwordHash = await hash(PASSWORD);
  const sql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
  try {
    await sql.begin(async (tx) => {
      const [person] = await tx`
        INSERT INTO tb_people (email, password_hash) VALUES (${email}, ${passwordHash}) RETURNING id`;
      const [account] = await tx`
        INSERT INTO tb_people_roles (people_id, roles_id) VALUES (${person.id}, ${ACCOUNT_ROLE}) RETURNING id`;
      await tx`INSERT INTO tb_people_roles (people_id, roles_id) VALUES (${person.id}, ${LEADER_ROLE})`;
      const [team] = await tx`INSERT INTO teams (name) VALUES ('Performance') RETURNING id`;
      await tx`INSERT INTO team_members (team_id, people_roles_id) VALUES (${team.id}, ${account.id})`;
    });
  } finally {
    await sql.end();
  }
  return { email, password: PASSWORD };
}

/**
 * Gzipped kB (1,024 bytes) of every script and stylesheet the page downloads.
 * @param {import('@playwright/test').Page} page
 * @param {string} path
 * @returns {Promise<{ script: number, stylesheet: number }>}
 */
export async function downloadSizes(page, path) {
  const responses = [];
  page.on('response', (response) => {
    if (['script', 'stylesheet'].includes(response.request().resourceType())) responses.push(response);
  });
  await page.goto(path, { waitUntil: 'networkidle' });
  const files = await Promise.all(responses.map(async (response) => ({
    type: response.request().resourceType(),
    size: gzipSync(await response.body()).length / 1024
  })));
  const total = (type) =>
    files.filter((file) => file.type === type).reduce((sum, { size }) => sum + size, 0);
  return { script: total('script'), stylesheet: total('stylesheet') };
}

/**
 * Records load timings under a fixed CPU and network, starting with the next navigation.
 * @param {import('@playwright/test').Page} page
 */
export async function recordVitals(page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await session.send('Network.enable');
  // Lighthouse's "slow 4G" preset.
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8
  });
  await page.addInitScript(() => {
    const vitals = { LCP: 0, FCP: 0, CLS: 0, TBT: 0, INP: 0, shifts: [] };
    window.vitals = vitals;
    const observe = (type, onEntry, options) =>
      new PerformanceObserver((list) => list.getEntries().forEach(onEntry))
        .observe({ type, buffered: true, ...options });
    observe('largest-contentful-paint', ({ startTime }) => { vitals.LCP = startTime; });
    observe('paint', ({ name, startTime }) => {
      if (name === 'first-contentful-paint') vitals.FCP = startTime;
    });
    // The sum of all shifts, which is never below the official windowed score.
    observe('layout-shift', ({ hadRecentInput, value, sources }) => {
      if (hadRecentInput) return;
      vitals.CLS += value;
      vitals.shifts.push(`${value.toFixed(4)} ${sources.map(({ node }) => node?.outerHTML?.slice(0, 120)).join(' | ')}`);
    });
    observe('longtask', ({ duration }) => { vitals.TBT += duration - 50; });
    // The slowest interaction in this run.
    observe('event', ({ interactionId, duration }) => {
      if (interactionId) vitals.INP = Math.max(vitals.INP, duration);
    }, { durationThreshold: 16 });
  });
}

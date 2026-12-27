import { expect, test } from '@playwright/test';
import postgres from 'postgres';
import { completeSignupFromEmail, english, password, signout, signup, submitAuth, uniqueEmail } from './helpers.mjs';

test.beforeEach(async ({ context, baseURL }) => english(context, baseURL));

test('updates the password and signs in with the new password', async ({ page }) => {
  const email = await signup(page);
  await page.goto('/dashboard/security');
  await page.getByLabel('Current Password').fill(password);
  const meter = page.getByRole('meter', { name: 'Password strength' });
  await expect(meter).toHaveAttribute('aria-valuetext', 'Not rated');
  await page.getByLabel('New Password', { exact: true }).fill('password');
  await expect(meter).toHaveAttribute('aria-valuetext', 'Very weak');
  await page.getByLabel('New Password', { exact: true }).fill('correct horse battery staple');
  await expect(meter).toHaveAttribute('aria-valuetext', 'Very strong');
  await page.getByLabel('New Password', { exact: true }).fill('changed-password-123');
  await page.getByLabel('Confirm New Password', { exact: true }).fill('changed-password-123');
  const newPassword = page.getByLabel('New Password', { exact: true });
  const confirmation = page.getByLabel('Confirm New Password', { exact: true });
  await expect(newPassword).toHaveAttribute('type', 'password');
  await expect(confirmation).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show New Password', exact: true }).click();
  await expect(newPassword).toHaveAttribute('type', 'text');
  await expect(confirmation).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Show Confirm New Password', exact: true }).click();
  await expect(confirmation).toHaveAttribute('type', 'text');
  await expect(confirmation).toHaveValue('changed-password-123');
  await page.getByRole('button', { name: 'Hide New Password', exact: true }).click();
  await expect(newPassword).toHaveAttribute('type', 'password');
  await expect(confirmation).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide Confirm New Password', exact: true }).click();
  await expect(confirmation).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Update Password' }).click();
  await expect(page.getByText('Password updated successfully.')).toBeVisible();
  await signout(page);
  await page.goto('/sign-in');
  await submitAuth(page, email, password, 'signin');
  await expect(page.getByText('Invalid email or password. Please try again.')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill('changed-password-123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});

test('a password change signs out every other browser', async ({ page, browser, baseURL }) => {
  const email = await signup(page);
  const context = await browser.newContext({ baseURL });
  try {
    await english(context, baseURL);
    const other = await context.newPage();
    await other.goto('/sign-in');
    await submitAuth(other, email, password, 'signin');
    await expect(other).toHaveURL(/\/dashboard$/);

    await page.goto('/dashboard/security');
    await page.getByLabel('Current Password').fill(password);
    await page.getByLabel('New Password', { exact: true }).fill('changed-password-123');
    await page.getByLabel('Confirm New Password', { exact: true }).fill('changed-password-123');
    await page.getByRole('button', { name: 'Update Password' }).click();
    await expect(page.getByText('Password updated successfully.')).toBeVisible();

    await other.goto('/dashboard/general');
    await expect(other).toHaveURL(/\/sign-in$/);
    await submitAuth(other, email, 'changed-password-123', 'signin');
    await expect(other).toHaveURL(/\/dashboard$/);
    await page.goto('/dashboard/general');
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  } finally {
    await context.close();
  }
});

test('invites a member and accepts the invitation through sign up', async ({ page, browser, baseURL }) => {
  await signup(page);
  await page.goto('/dashboard/team');
  const email = uniqueEmail();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Invite Member' }).click();
  await expect(page.getByText('Invitation sent successfully.')).toBeVisible();

  const sql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
  let invitation;
  try {
    [invitation] = await sql`SELECT id FROM invitations WHERE email = ${email} AND status = 'pending'`;
  } finally {
    await sql.end();
  }
  expect(invitation).toBeDefined();
  const context = await browser.newContext();
  try {
    await english(context, baseURL);
    const invitee = await context.newPage();
    await invitee.goto(`${baseURL}/sign-up?inviteId=${invitation.id}`);
    await invitee.getByLabel('Email', { exact: true }).fill(email);
    await invitee.getByRole('button', { name: 'Sign up', exact: true }).click();
    await expect(invitee.getByRole('status')).toContainText('verification link');
    const pendingSql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
    try {
      const [pending] = await pendingSql`SELECT status FROM invitations WHERE id = ${invitation.id}`;
      const [account] = await pendingSql`SELECT count(*)::int AS count FROM tb_people WHERE email = ${email}`;
      expect(pending.status).toBe('pending');
      expect(account.count).toBe(0);
    } finally {
      await pendingSql.end();
    }
    await completeSignupFromEmail(invitee, email, password);
    await expect(invitee).toHaveURL(/\/dashboard$/);
    await invitee.goto(`${baseURL}/dashboard/team`);
    await expect(invitee.getByText(email, { exact: true })).toBeVisible();
    await expect(invitee.getByText('You must be a team leader to invite new members.')).toBeVisible();
    const verify = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
    try {
      const [membership] = await verify`
        SELECT i.status, i.team_id AS invited_team, m.team_id AS joined_team,
               pr.roles_id
        FROM invitations i
        JOIN tb_people p ON p.email = i.email
        JOIN tb_people_roles pr ON pr.people_id = p.id AND pr.roles_id = 1
        JOIN team_members m ON m.people_roles_id = pr.id
        WHERE i.id = ${invitation.id}
      `;
      expect(membership).toMatchObject({
        status: 'accepted', joined_team: membership.invited_team,
        roles_id: 1
      });
    } finally {
      await verify.end();
    }
  } finally {
    await context.close();
  }
});

test('the invitation controls are disabled for a member', async ({ page }) => {
  const email = await signup(page);
  await page.goto('/dashboard/team');
  const manageSubscription = page.getByRole('button', { name: 'Manage Subscription' });
  await expect(manageSubscription).toBeVisible();
  const sql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
  try {
    await sql`
      UPDATE tb_people_roles SET deleted_at = now()
      WHERE roles_id = 4 AND people_id = (SELECT id FROM tb_people WHERE email = ${email})
    `;
  } finally {
    await sql.end();
  }
  await page.reload();
  await expect(page.getByText('You must be a team leader to invite new members.')).toBeVisible();
  await expect(manageSubscription).toHaveCount(0);
  await expect(page.getByLabel('Email', { exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Invite Member' })).toBeDisabled();
});

test('removes a team member and updates the member list', async ({ page }) => {
  const ownerEmail = await signup(page);
  await page.goto('/dashboard/team');
  const firstEmail = uniqueEmail();
  const secondEmail = uniqueEmail();
  const sql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
  try {
    const [team] = await sql`
      SELECT m.team_id FROM team_members m
      JOIN tb_people_roles pr ON pr.id = m.people_roles_id
      JOIN tb_people p ON p.id = pr.people_id
      WHERE p.email = ${ownerEmail}
    `;
    for (const email of [firstEmail, secondEmail]) {
      const [person] = await sql`
        INSERT INTO tb_people (email, password_hash)
        VALUES (${email}, 'unused') RETURNING id
      `;
      const [role] = await sql`
        INSERT INTO tb_people_roles (people_id, roles_id)
        VALUES (${person.id}, 1) RETURNING id
      `;
      await sql`
        INSERT INTO team_members (people_roles_id, team_id)
        VALUES (${role.id}, ${team.team_id})
      `;
    }
    await page.reload();
    await expect(page.locator('li').filter({ hasText: firstEmail })
      .getByRole('button', { name: 'Remove' })).toBeVisible();
    const memberRow = page.locator('li').filter({ hasText: secondEmail });
    await expect(memberRow.getByRole('button', { name: 'Remove' })).toBeVisible();
    await memberRow.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByText('Team member removed successfully.')).toBeVisible();
    await expect(page.getByText(secondEmail, { exact: true })).toHaveCount(0);
    await expect(page.getByText(firstEmail, { exact: true })).toBeVisible();
    const [membership] = await sql`
      SELECT count(*)::int AS count FROM team_members m
      JOIN tb_people_roles pr ON pr.id = m.people_roles_id
      JOIN tb_people p ON p.id = pr.people_id
      WHERE p.email = ${secondEmail} AND m.team_id = ${team.team_id}
    `;
    expect(membership.count).toBe(0);
  } finally {
    await sql.end();
  }
});

test('a member cannot bypass disabled invitation controls', async ({ page }) => {
  const memberEmail = await signup(page);
  await page.goto('/dashboard/team');
  const inviteEmail = uniqueEmail();
  const sql = postgres(process.env.E2E_DATABASE_URL, { max: 1 });
  try {
    await sql`
      UPDATE tb_people_roles SET deleted_at = now()
      WHERE roles_id = 4 AND people_id = (SELECT id FROM tb_people WHERE email = ${memberEmail})
    `;
    await page.reload();
    await expect(page.getByText('You must be a team leader to invite new members.')).toBeVisible();
    const form = page.locator('form').filter({ has: page.getByLabel('Email', { exact: true }) });
    await form.evaluate((element) => {
      element.querySelectorAll('[disabled]').forEach((control) => control.removeAttribute('disabled'));
    });
    await page.getByLabel('Email', { exact: true }).fill(inviteEmail);
    await Promise.all([
      page.waitForResponse((response) =>
        response.request().method() === 'POST' && response.url().includes('/dashboard')
      ),
      form.evaluate((element) => element.requestSubmit())
    ]);
    await expect(page.getByText('Only team leaders can invite members.')).toBeVisible();
    const rows = await sql`SELECT id FROM invitations WHERE email = ${inviteEmail}`;
    expect(rows).toHaveLength(0);
  } finally {
    await sql.end();
  }
});

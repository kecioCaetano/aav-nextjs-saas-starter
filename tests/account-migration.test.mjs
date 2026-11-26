import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import postgres from 'postgres';
import { migrateSchema } from './migrate-schema.mjs';

const databaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!databaseUrl)('account identity migration', () => {
  let admin;
  let client;
  let schema;
  let created;

  beforeEach(async () => {
    schema = `migration_${randomUUID().replaceAll('-', '')}`;
    admin = postgres(databaseUrl, { max: 1 });
    await admin`CREATE SCHEMA ${admin(schema)}`;
    created = true;
    client = postgres(databaseUrl, { max: 1, connection: { search_path: schema } });
    await migrateSchema(client, schema, '0066_drop_company_tables');
  });

  afterEach(async () => {
    if (client) await client.end();
    if (admin) {
      try {
        if (created) await admin`DROP SCHEMA ${admin(schema)} CASCADE`;
      } finally {
        await admin.end();
      }
    }
    client = undefined;
    admin = undefined;
    created = false;
  });

  async function applyMigration(filename) {
    const sql = await readFile(new URL(`../lib/db/migrations/${filename}`, import.meta.url), 'utf8');
    await client.begin(async (tx) => {
      for (const statement of sql.split('--> statement-breakpoint')) {
        if (statement.trim()) await tx.unsafe(statement.replaceAll('"public".', `"${schema}".`));
      }
    });
  }

  const migrateAccounts = () => applyMigration('0067_account_people_roles.sql');

  it('refuses legacy accounts without changing the existing schema', async () => {
    await client`INSERT INTO users (email, password_hash) VALUES ('legacy@example.test', 'hash')`;
    await expect(migrateAccounts()).rejects.toThrow('legacy account data exists');
    const [result] = await client`SELECT count(*)::int AS count FROM users`;
    expect(result.count).toBe(1);
    const [column] = await client`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = ${schema} AND table_name = 'team_members' AND column_name = 'user_id'
    `;
    expect(column).toBeDefined();
  });

  it('rejects a conflicting account role instead of reusing it', async () => {
    await client`INSERT INTO tb_systems (id, name) VALUES (1, 'Proller')`;
    await client`INSERT INTO tb_roles (id, systems_id, name) VALUES (1, 1, 'Other')`;
    await expect(migrateAccounts()).rejects.toThrow('Role 1 is not the active Proller User account role');
    const [result] = await client`SELECT to_regclass('users') IS NOT NULL AS exists`;
    expect(result.exists).toBe(true);
  });

  it('bootstraps the account role and changes all three foreign keys', async () => {
    await migrateAccounts();
    const [result] = await client`
      SELECT to_regclass('users') IS NULL AS users_dropped,
        (SELECT count(*)::int FROM tb_roles WHERE id = 1 AND systems_id = 1 AND name = 'User') AS account_roles,
        (SELECT count(*)::int FROM pg_constraint
          WHERE conrelid IN ('team_members'::regclass, 'activity_logs'::regclass, 'invitations'::regclass)
            AND confrelid = 'tb_people_roles'::regclass) AS foreign_keys
    `;
    expect(result).toMatchObject({ users_dropped: true, account_roles: 1, foreign_keys: 3 });
    const [system] = await client`INSERT INTO tb_systems (name) VALUES ('Next') RETURNING id`;
    const [role] = await client`INSERT INTO tb_roles (systems_id, name) VALUES (${system.id}, 'Next') RETURNING id`;
    expect(system.id).toBeGreaterThan(1);
    expect(role.id).toBeGreaterThan(1);
  });

  it('renames legacy people identifiers without changing data or views', async () => {
    await migrateAccounts();
    const [person] = await client`INSERT INTO tb_people (email) VALUES ('rename@example.test') RETURNING id`;
    const views = await client`
      SELECT viewname, definition FROM pg_views
      WHERE schemaname = ${schema} AND viewname LIKE 'vw_tb_people%' ORDER BY viewname
    `;
    await applyMigration('0068_rename_people_identifiers.sql');
    const [state] = await client`
      SELECT to_regtype(${`${schema}.people_type`}) IS NOT NULL AS renamed_type,
        to_regtype(${`${schema}.pessoa_type`}) IS NULL AS old_type_removed,
        to_regclass(${`${schema}.tb_people_id_seq`}) IS NOT NULL AS renamed_sequence,
        to_regclass(${`${schema}.tb_people_pkey`}) IS NOT NULL AS renamed_primary_key,
        to_regclass(${`${schema}.tb_people_email_idx`}) IS NOT NULL AS renamed_index,
        (SELECT count(*)::int FROM tb_people WHERE id = ${person.id}) AS people_count
    `;
    expect(state).toMatchObject({
      renamed_type: true, old_type_removed: true, renamed_sequence: true,
      renamed_primary_key: true, renamed_index: true, people_count: 1
    });
    expect(await client`
      SELECT viewname, definition FROM pg_views
      WHERE schemaname = ${schema} AND viewname LIKE 'vw_tb_people%' ORDER BY viewname
    `).toEqual(views);
    const [next] = await client`INSERT INTO tb_people (email) VALUES ('next@example.test') RETURNING id`;
    expect(next.id).toBeGreaterThan(person.id);
  });

  it('migrates owners to Leader once, keeps members unchanged, and drops the team role', async () => {
    await migrateAccounts();
    await applyMigration('0068_rename_people_identifiers.sql');
    const [owner] = await client`INSERT INTO tb_people (email) VALUES ('owner@example.test') RETURNING id`;
    const [member] = await client`INSERT INTO tb_people (email) VALUES ('member@example.test') RETURNING id`;
    const [ownerRole] = await client`INSERT INTO tb_people_roles (people_id, roles_id) VALUES (${owner.id}, 1) RETURNING id`;
    const [memberRole] = await client`INSERT INTO tb_people_roles (people_id, roles_id) VALUES (${member.id}, 1) RETURNING id`;
    const [team] = await client`INSERT INTO teams (name) VALUES ('Team') RETURNING id`;
    await client`INSERT INTO team_members (people_roles_id, team_id, role) VALUES (${ownerRole.id}, ${team.id}, 'owner'), (${memberRole.id}, ${team.id}, 'member')`;
    await applyMigration('0069_team_leader_roles.sql');
    const leaders = await client`SELECT people_id FROM tb_people_roles WHERE roles_id=4 AND deleted_at IS NULL`;
    expect(leaders).toEqual([expect.objectContaining({ people_id: owner.id })]);
    const columns = await client`SELECT column_name FROM information_schema.columns WHERE table_schema=${schema} AND table_name='team_members' AND column_name='role'`;
    expect(columns).toHaveLength(0);
    const [next] = await client`INSERT INTO tb_roles (systems_id, name) VALUES (1, 'Next') RETURNING id`;
    expect(next.id).toBeGreaterThan(4);
  });

  it('rejects a conflicting Leader role before changing team memberships', async () => {
    await migrateAccounts();
    await applyMigration('0068_rename_people_identifiers.sql');
    await client`INSERT INTO tb_roles (id, systems_id, name) VALUES (4, 1, 'Other')`;
    await expect(applyMigration('0069_team_leader_roles.sql')).rejects.toThrow('Role 4 is not the active Proller Leader role');
    const columns = await client`SELECT column_name FROM information_schema.columns WHERE table_schema=${schema} AND table_name='team_members' AND column_name='role'`;
    expect(columns).toHaveLength(1);
  });

  it('removes invitation roles while preserving pending invitations', async () => {
    await migrateAccounts();
    await applyMigration('0068_rename_people_identifiers.sql');
    await applyMigration('0069_team_leader_roles.sql');
    const [person] = await client`INSERT INTO tb_people (email) VALUES ('inviter@example.test') RETURNING id`;
    const [role] = await client`INSERT INTO tb_people_roles (people_id, roles_id) VALUES (${person.id}, 1) RETURNING id`;
    const [team] = await client`INSERT INTO teams (name) VALUES ('Team') RETURNING id`;
    const [invitation] = await client`
      INSERT INTO invitations (team_id, email, role, invited_by)
      VALUES (${team.id}, 'invitee@example.test', 'owner', ${role.id}) RETURNING id
    `;
    await applyMigration('0070_silly_kang.sql');
    const [stored] = await client`SELECT * FROM invitations WHERE id=${invitation.id}`;
    expect(stored).toMatchObject({
      team_id: team.id, email: 'invitee@example.test', invited_by: role.id, status: 'pending'
    });
    expect(stored).not.toHaveProperty('role');
  });
});

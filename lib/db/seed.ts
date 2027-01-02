import Stripe from 'stripe';
import { client, db } from './drizzle';
import { assertLocalDatabase } from './local-database';
import { people, peopleRoles, teams, teamMembers } from './schema';
import { hashPassword } from '@/lib/auth/password';
import { ACCOUNT_ROLE_ID, LEADER_ROLE_ID } from '@/lib/auth/constants';
import { requireEnv } from '@/lib/env';
import { logError } from '@/lib/log';
import { TRIAL_DAYS } from '@/lib/payments/trial';

// Outside seed(), whose failures are logged without their message.
assertLocalDatabase(client.options.host);

// lib/payments/stripe is server-only, which throws outside Next.
const stripe = new Stripe(requireEnv('STRIPE_SECRET_KEY'), {
  apiVersion: '2025-04-30.basil'
});

async function createStripeProducts() {
  console.log('Creating Stripe products and prices...');

  const baseProduct = await stripe.products.create({
    name: 'Base',
    description: 'Base subscription plan',
  });

  await stripe.prices.create({
    product: baseProduct.id,
    unit_amount: 800, // $8 in cents
    currency: 'usd',
    recurring: {
      interval: 'month',
      trial_period_days: TRIAL_DAYS,
    },
  });

  const plusProduct = await stripe.products.create({
    name: 'Plus',
    description: 'Plus subscription plan',
  });

  await stripe.prices.create({
    product: plusProduct.id,
    unit_amount: 1200, // $12 in cents
    currency: 'usd',
    recurring: {
      interval: 'month',
      trial_period_days: TRIAL_DAYS,
    },
  });

  console.log('Stripe products and prices created successfully.');
}

async function seed() {
  const email = 'test@test.com';
  const password = 'admin123';
  const passwordHash = await hashPassword(password);

  const [person] = await db
    .insert(people)
    .values([
      {
        email: email,
        passwordHash: passwordHash,
      },
    ])
    .returning();

  const [user] = await db.insert(peopleRoles).values({
    peopleId: person.id,
    rolesId: ACCOUNT_ROLE_ID,
  }).returning();

  await db.insert(peopleRoles).values({
    peopleId: person.id,
    rolesId: LEADER_ROLE_ID,
  });

  console.log('Initial user created.');

  const [team] = await db
    .insert(teams)
    .values({
      name: 'Test Team',
    })
    .returning();

  await db.insert(teamMembers).values({
    teamId: team.id,
    peopleRolesId: user.id,
  });

  await createStripeProducts();
}

seed()
  .catch((error: unknown) => {
    logError('Seed process failed.', error);
    process.exit(1);
  })
  .finally(() => {
    console.log('Seed process finished. Exiting...');
    process.exit(0);
  });

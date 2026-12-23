#!/usr/bin/env node

/**
 * Smoke test: boots the real server against a throwaway database and checks
 * that every major dependency still works together. Used by CI to gate
 * automated dependency updates. Needs a MongoDB; no real credentials required.
 *
 * Run with: SMOKE_MONGO_HOST=localhost:27017 npm run test:smoke
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import Keygrip from 'keygrip';
import mongoose from 'mongoose';
import { Asteroid } from '../src/models/Asteroid.js';
import { User } from '../src/models/User.js';
import { mutationResolvers } from '../src/graphql/resolvers/mutation.js';
import { addToCart, checkoutCart } from '../src/services/userService.js';

const port = process.env.SMOKE_PORT || '3901';
const base = `http://localhost:${port}`;
const mongoUri = `mongodb://${process.env.SMOKE_MONGO_HOST || 'localhost:27017'}/galaxy-shop-smoke-${process.pid}`;

const { privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

async function check(name, fn) {
  await fn();
  console.log(`✅ ${name}`);
}

async function graphql(query, variables) {
  const res = await fetch(`${base}/graphql`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      origin: 'http://localhost:3000',
    },
    body: JSON.stringify({ query, variables }),
  });
  return { headers: res.headers, ...(await res.json()) };
}

async function waitForServer(server) {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error('Server exited on startup');
    const up = await fetch(base).then(
      res => res.ok,
      () => false
    );
    if (up) return;
    await sleep(200);
  }
  throw new Error('Server did not become ready');
}

let server;
let serverLog = '';
try {
  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  const range = { estimated_diameter_min: 1, estimated_diameter_max: 2 };
  await Asteroid.create({
    id: 'smoke-1',
    neo_reference_id: 'smoke-1',
    name: 'Smoke',
    absolute_magnitude_h: 20,
    estimated_diameter: {
      kilometers: range,
      meters: range,
      miles: range,
      feet: range,
    },
    is_potentially_hazardous_asteroid: false,
    price: 10,
    size: 1.5,
  });
  await User.create({ uid: 'smoke-user', name: 'Before', coins: 1e9 });

  // Vercel's runtime cannot require() ES modules, unlike plain Node
  const nodeArgs = ['--no-experimental-require-module', 'src/index.js'];
  server = spawn(process.execPath, nodeArgs, {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      PORT: port,
      NODE_ENV: 'test',
      MONGO_URI: mongoUri,
      FRONTEND_URL: 'http://localhost:3000',
      SESSION_SECRET: 'smoke-test',
      CRON_SECRET: 'smoke-test-cron-secret',
      FIREBASE_PROJECT_ID: 'smoke-test',
      FIREBASE_PRIVATE_KEY_ID: 'smoke-test',
      FIREBASE_PRIVATE_KEY: privateKey,
      FIREBASE_CLIENT_EMAIL: 'smoke@smoke-test.iam.gserviceaccount.com',
      FIREBASE_CLIENT_ID: '0',
    },
  });
  for (const stream of [server.stdout, server.stderr]) {
    stream.on('data', chunk => (serverLog += chunk));
  }
  await waitForServer(server);

  await check('GraphQL query and CORS', async () => {
    const res = await graphql('{ hello }');
    assert.equal(res.data.hello, 'Hello, world!');
    assert.equal(
      res.headers.get('access-control-allow-origin'),
      'http://localhost:3000'
    );
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
  });

  await check('Asteroid listing with filters', async () => {
    const res = await graphql(
      `
        query ($filters: AsteroidFilters) {
          asteroids(page: 1, pageSize: 5, filters: $filters) {
            totalCount
            asteroids {
              id
              price
            }
          }
        }
      `,
      { filters: { hazardous: 'non-hazardous', sortBy: 'size-asc' } }
    );
    assert.equal(res.errors, undefined);
    assert.equal(res.data.asteroids.totalCount, 1);
    assert.equal(res.data.asteroids.asteroids[0].id, 'smoke-1');
  });

  await check('Protected data requires a session', async () => {
    const res = await graphql('{ protectedData }');
    assert.match(res.errors[0].message, /Authentication required/);
  });

  await check('Users cannot rename others', async () => {
    const res = await graphql(
      'mutation { updateUserName(uid: "smoke-user", name: "Hacked") { name } }'
    );
    assert.match(res.errors[0].message, /Authentication required/);
    await assert.rejects(
      mutationResolvers.Mutation.updateUserName(
        null,
        { uid: 'smoke-user', name: 'Hacked' },
        { user: { uid: 'someone-else' } }
      ),
      /another user/
    );
    const user = await User.findOne({ uid: 'smoke-user' });
    assert.equal(user.name, 'Before');
  });

  await check(
    'Signed session cookie works, a forged one does not',
    async () => {
      const name = 'galaxy.shop.sid';
      const value = Buffer.from(
        JSON.stringify({ user: { uid: 'smoke-user', email: 'a@b.c' } })
      ).toString('base64');
      const greet = async sig => {
        const res = await fetch(`${base}/graphql`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: `${name}=${value}; ${name}.sig=${sig}`,
          },
          body: JSON.stringify({ query: '{ protectedData }' }),
        });
        return (await res.json()).data?.protectedData;
      };
      const sig = new Keygrip(['smoke-test']).sign(`${name}=${value}`);
      assert.match(await greet(sig), /Hello a@b\.c/);
      assert.equal(await greet('forged'), undefined);
    }
  );

  await check('Asteroid refresh requires the cron secret', async () => {
    for (const authorization of ['', 'Bearer wrong']) {
      const res = await fetch(`${base}/cron/refresh-asteroids`, {
        headers: { authorization },
      });
      assert.equal(res.status, 401);
    }
  });

  await check('Login rejects missing and invalid tokens', async () => {
    for (const headers of [{}, { authorization: 'Bearer not-a-token' }]) {
      const res = await fetch(`${base}/auth/login`, {
        method: 'POST',
        headers,
      });
      assert.equal(res.status, 401);
    }
  });

  await check('Logout', async () => {
    const res = await fetch(`${base}/auth/logout`, { method: 'POST' });
    assert.equal((await res.json()).success, true);
  });

  await check('Rename, add to cart and checkout', async () => {
    const renamed = await mutationResolvers.Mutation.updateUserName(
      null,
      { uid: 'smoke-user', name: 'After' },
      { user: { uid: 'smoke-user' } }
    );
    assert.equal(renamed.name, 'After');
    await addToCart('smoke-user', 'smoke-1');
    await checkoutCart('smoke-user');
    const user = await User.findOne({ uid: 'smoke-user' });
    assert.deepEqual([...user.owned_asteroid_ids], ['smoke-1']);
    assert.equal(user.cart_asteroid_ids.length, 0);
    assert.ok(user.coins < 1e9);
  });

  console.log('\n🎉 Smoke test passed');
} catch (error) {
  console.error('\n❌ Smoke test failed:', error);
  if (serverLog) console.error('\n--- server log ---\n' + serverLog);
  process.exitCode = 1;
} finally {
  server?.kill();
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
}

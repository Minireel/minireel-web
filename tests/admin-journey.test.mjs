// Build first to include the production-entry journey in "pnpm test".
// All accounts, addresses, progress events and invitation exchanges are local fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { startQa } from '../scripts/qa.mjs';

test('production /admin: new device → dashboard → block and delete → invite a friend', {
  timeout: 30_000,
  skip: !existsSync(new URL('../dist/index.html', import.meta.url)) && 'Run pnpm build before the production journey',
}, async t => {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));
  const origin = 'http://127.0.0.1:' + port;
  const app = await startQa({ port, origin, trustedLoopbackProxy: true, simulateClock: true });
  t.after(app.close);

  // Each device has a distinct cookie jar. These TEST-NET addresses never leave loopback.
  function device(ip) {
    let cookie = '';
    return async (path, { body, method = body ? 'POST' : 'GET', status = 200, from = ip } = {}) => {
      const headers = { origin, 'x-forwarded-for': from };
      if (cookie) headers.cookie = cookie;
      if (body) headers['content-type'] = 'application/json';
      const response = await fetch(origin + path, { method, headers, body: JSON.stringify(body) });
      assert.equal(response.status, status, method + ' ' + path + ' from ' + from);
      assert.match(response.headers.get('cache-control'), /no-store/);
      const result = await response.json();
      assert.equal(result.ok, status === 200);
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      return result;
    };
  }

  const login = { account: app.account, password: app.password };
  async function invite(owner, prefix) {
    await owner('/api/admin/action', { body: { action: 'generateInviteCodes', count: 1, prefix } });
    const { inviteCodes } = await owner('/api/admin');
    const unused = inviteCodes.filter(x => x.status === 'unused');
    assert.equal(unused.length, 1);
    assert.ok(unused[0].code.startsWith(prefix + '-'));
    return unused[0];
  }

  // Seed through the real HTTP routes, not by patching database contents or metrics.
  const setup = device('192.0.2.1');
  await setup('/api/auth/login', { body: login });
  const seed = await invite(setup, 'SEED');
  await setup('/api/auth/logout', { body: {} });
  const suspectIP = '192.0.2.20';
  const suspect = device(suspectIP);
  const account = 'qa-anomaly', password = randomBytes(16).toString('hex');
  const { user } = await suspect('/api/auth/register', {
    body: { username: account, nickname: '异常测试账号', password, inviteCode: seed.code },
  });
  const dramaId = app.cards[0].id;
  for (const [episode, progress] of [[1, 0.25], [1, 0.75], [2, 0.1]]) {
    await suspect('/api/cinema/progress', { method: 'PUT', body: { dramaId, episode, progress } });
  }

  const admin = device('192.0.2.10');
  const page = await fetch(origin + '/admin');
  assert.equal(page.status, 200);
  assert.doesNotMatch(await page.text(), /qa-anomaly|qa-admin/);
  assert.equal((await admin('/api/platform')).currentUser, null);
  await admin('/api/admin', { status: 401 });
  const signedIn = await admin('/api/auth/login', { body: login });
  assert.equal(signedIn.user.role, 'admin');
  const dashboard = await admin('/api/admin');
  assert.equal(dashboard.visitorIp, '192.0.2.10');
  assert.equal(dashboard.metrics.registeredUsers, 2);
  assert.equal(dashboard.metrics.activeViewers, 1);
  assert.equal(dashboard.metrics.playsToday, 2);
  assert.deepEqual(dashboard.metrics.topShows, [{ dramaId, plays: 2 }]);
  assert.equal(dashboard.metrics.watchTrend['24'].reduce((sum, x) => sum + x.plays, 0), 2);
  const target = dashboard.users.find(x => x.id === user.id);
  assert.equal(target.ip, suspectIP);
  assert.equal(target.watchedEpisodes, 2);

  await admin('/api/admin/action', { body: { action: 'addIpRule', ip: target.ip, mode: 'block' } });
  await suspect('/api/cinema', { status: 403 });
  await admin('/api/admin/action', { body: { action: 'deleteUser', userId: target.id } });
  assert.equal((await device(suspectIP)('/api/platform')).isCurrentIpBlocked, true);
  await device(suspectIP)('/api/catalog', { status: 403 });
  // The old cookie and credentials must fail even from a non-blocked address.
  const from = '192.0.2.21';
  await suspect('/api/cinema', { from, status: 401 });
  await suspect('/api/auth/login', { from, body: { account, password }, status: 401 });
  const afterDelete = await admin('/api/admin');
  assert.ok(!afterDelete.users.some(x => x.id === target.id));
  assert.equal(afterDelete.metrics.registeredUsers, 1);
  assert.ok(afterDelete.metrics.blockedRequests >= 1);
  assert.ok(afterDelete.ipRules.some(x => x.ip === suspectIP && x.active && x.mode === 'block' && x.hits >= 1));

  const code = await invite(admin, 'FRIEND');
  const friendIP = '192.0.2.30';
  const friend = device(friendIP);
  const registration = { username: 'qa-friend', nickname: '测试朋友', inviteCode: code.code, password: randomBytes(16).toString('hex') };
  const member = (await friend('/api/auth/register', { body: registration })).user;
  assert.equal((await friend('/api/cinema')).ok, true);
  await friend('/api/admin', { status: 403 });
  const updated = await admin('/api/admin');
  const row = updated.users.find(x => x.id === member.id);
  assert.equal(row.username, registration.username);
  assert.equal(row.nickname, registration.nickname);
  assert.equal(row.ip, friendIP);
  assert.equal(row.inviteCodeUsed, code.id);
  assert.equal(updated.metrics.registeredUsers, 2);
  const consumed = updated.inviteCodes.find(x => x.id === code.id);
  assert.equal(consumed.status, 'used');
  assert.equal(consumed.usedBy, member.username);
  await device('192.0.2.31')('/api/auth/register', {
    body: { ...registration, username: 'qa-duplicate' }, status: 403,
  });
});

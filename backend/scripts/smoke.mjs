import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config({ path: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.env') });
const { MONGODB_URI } = process.env;
if (!MONGODB_URI) throw new Error('Set MONGODB_URI in backend/.env before running this smoke check.');
const base = 'http://127.0.0.1:4000/api';
const suffix = randomBytes(5).toString('hex');
const password = `Smoke-${randomBytes(18).toString('base64url')}!`;
const accounts = [
  { username: `smoke_${suffix}_owner`, email: `smoke_${suffix}_owner@example.invalid` },
  { username: `smoke_${suffix}_member`, email: `smoke_${suffix}_member@example.invalid` },
];
const userIds = [];
let checks = 0;

async function call(route, { method = 'GET', body, cookie, headers = {} } = {}) {
  const response = await fetch(`${base}${route}`, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  const setCookie = response.headers.get('set-cookie')?.split(';')[0];
  return { response, data, cookie: setCookie };
}

function expectStatus(result, status, label) {
  assert.equal(result.response.status, status, `${label}: expected ${status}, got ${result.response.status}: ${JSON.stringify(result.data)}`);
  checks += 1;
}

async function register(account) {
  const result = await call('/auth/register', { method: 'POST', body: { ...account, password } });
  expectStatus(result, 201, `register ${account.username}`);
  userIds.push(result.data.user.id);
}

async function login(account, expected = 200) {
  const result = await call('/auth/login', { method: 'POST', body: { identifier: account.username, password }, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0' } });
  expectStatus(result, expected, `login ${account.username}`);
  return result;
}

await mongoose.connect(MONGODB_URI);
const User = (await import('../src/models/User.js')).default;
const DeviceSession = (await import('../src/models/DeviceSession.js')).default;
const TodoGroup = (await import('../src/models/TodoGroup.js')).default;
const GroupShare = (await import('../src/models/GroupShare.js')).default;
const ActivityHistory = (await import('../src/models/ActivityHistory.js')).default;

try {
  for (const account of accounts) await register(account);

  const first = await login(accounts[0]);
  const profilePicture = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZQmcAAAAASUVORK5CYII=';
  const profile = await call('/auth/profile', { method: 'PATCH', cookie: first.cookie, body: { displayName: 'Smoke Profile', phone: '+15550000000', about: 'Temporary profile check', profilePicture } });
  expectStatus(profile, 200, 'update personal profile and photo');
  assert.equal(profile.data.user.displayName, 'Smoke Profile');
  assert.equal(profile.data.user.profilePicture, profilePicture);
  checks += 2;
  const currentUser = await call('/auth/me', { cookie: first.cookie });
  expectStatus(currentUser, 200, 'read profile');
  assert.equal(currentUser.data.user.phone, '+15550000000');
  checks += 1;
  await login(accounts[0]);
  await login(accounts[0]);
  await login(accounts[0], 429);
  const sessions = await call('/auth/sessions', { cookie: first.cookie });
  expectStatus(sessions, 200, 'list active sessions');
  assert.equal(sessions.data.sessions.length, 3, 'account should have exactly three active sessions');
  assert.equal(sessions.response.headers.get('cache-control'), 'private, no-store', 'active device data must not be cached');
  assert.equal(sessions.data.sessions[0].device, 'Windows NT 10.0; Win64; x64', 'device label should show the operating system platform');
  assert.deepEqual(Object.keys(sessions.data.sessions[0]).sort(), ['current', 'device', 'expiresAt', 'id'], 'session response should only include the requested device fields');
  checks += 4;
  const other = sessions.data.sessions.find((session) => !session.current);
  assert.ok(other, 'expected a non-current session to revoke');
  expectStatus(await call(`/auth/sessions/${other.id}`, { method: 'DELETE', cookie: first.cookie }), 200, 'revoke a device session');
  const fourth = await login(accounts[0]);
  expectStatus(await call('/auth/logout', { method: 'POST', cookie: first.cookie }), 200, 'log out current device');
  const afterRelogin = await login(accounts[0]);
  const refreshedSessions = await call('/auth/sessions', { cookie: afterRelogin.cookie });
  expectStatus(refreshedSessions, 200, 'refresh device list after logging in again');
  assert.equal(refreshedSessions.data.sessions.length, 3, 'logout then login should leave only three currently active sessions');
  assert.ok(refreshedSessions.data.sessions.some((session) => session.current), 'relogged device should be marked THIS DEVICE');
  checks += 2;
  const ownerCookie = afterRelogin.cookie;

  const created = await call('/groups', { method: 'POST', cookie: ownerCookie, body: { title: 'Smoke group', description: 'Temporary integration check' } });
  expectStatus(created, 201, 'create group');
  const sourceGroup = created.data.group;
  const taskResult = await call(`/groups/${sourceGroup._id}/tasks`, { method: 'POST', cookie: ownerCookie, body: { title: 'Smoke task', description: 'Temporary task description' } });
  expectStatus(taskResult, 201, 'create task');
  const sourceTask = taskResult.data.task;
  expectStatus(await call(`/groups/${sourceGroup._id}/tasks/${sourceTask._id}`, { method: 'PATCH', cookie: ownerCookie, body: { completed: true } }), 200, 'complete task');
  const history = await call('/groups/history', { cookie: ownerCookie });
  expectStatus(history, 200, 'read activity history');
  assert.ok(history.data.history.some((entry) => entry.action === 'task_completed'), 'completion should create a history entry');
  checks += 1;

  const member = await login(accounts[1]);
  const invitation = await call(`/shares/groups/${sourceGroup._id}/users`, { method: 'POST', cookie: ownerCookie, body: { identifier: accounts[1].username } });
  expectStatus(invitation, 201, 'share with registered user');
  const incoming = await call('/shares/incoming', { cookie: member.cookie });
  expectStatus(incoming, 200, 'list incoming shares');
  const imported = await call(`/shares/import/${invitation.data.share.id}`, { method: 'POST', cookie: member.cookie });
  expectStatus(imported, 201, 'import member share');
  const memberCopy = imported.data.group;
  assert.notEqual(String(memberCopy._id), String(sourceGroup._id), 'imported group must have a new id');
  assert.notEqual(String(memberCopy.tasks[0]._id), String(sourceTask._id), 'imported task must have a new id');
  checks += 2;
  expectStatus(await call(`/groups/${memberCopy._id}/tasks/${memberCopy.tasks[0]._id}`, { method: 'PATCH', cookie: member.cookie, body: { title: 'Edited private copy' } }), 200, 'edit member copy');
  const originalAfterMemberEdit = await call(`/groups/${sourceGroup._id}`, { cookie: ownerCookie });
  expectStatus(originalAfterMemberEdit, 200, 'read original after copy edit');
  assert.equal(originalAfterMemberEdit.data.group.tasks[0].title, 'Smoke task', 'editing a copy must not change the original');
  checks += 1;

  const link = await call(`/shares/groups/${sourceGroup._id}/links`, { method: 'POST', cookie: ownerCookie, body: {} });
  expectStatus(link, 201, 'create share link');
  const linkCopy = await call('/shares/import-link', { method: 'POST', cookie: member.cookie, body: { token: link.data.share.token } });
  expectStatus(linkCopy, 201, 'import share link');
  assert.notEqual(String(linkCopy.data.group._id), String(sourceGroup._id), 'link import must be an independent group');
  checks += 1;
  expectStatus(await call(`/shares/groups/${sourceGroup._id}/${link.data.share.id}`, { method: 'DELETE', cookie: ownerCookie }), 200, 'revoke share link');
  expectStatus(await call('/shares/import-link', { method: 'POST', cookie: member.cookie, body: { token: link.data.share.token } }), 404, 'reject a revoked link');

  console.log(`Smoke check passed: ${checks} assertions covering registration, profile/photo edits, the three-session limit, logout/relogin refresh, device labels, groups, task history, independent imports, and link revocation.`);
} finally {
  const ids = userIds.map((id) => new mongoose.Types.ObjectId(id));
  const owned = ids.length ? await TodoGroup.find({ owner: { $in: ids } }).select('_id').lean() : [];
  const groupIds = owned.map((group) => group._id);
  if (groupIds.length || ids.length) await GroupShare.deleteMany({ $or: [{ group: { $in: groupIds } }, { owner: { $in: ids } }, { recipient: { $in: ids } }] });
  if (ids.length) {
    await ActivityHistory.deleteMany({ owner: { $in: ids } });
    await TodoGroup.deleteMany({ owner: { $in: ids } });
    await DeviceSession.deleteMany({ user: { $in: ids } });
    await User.deleteMany({ _id: { $in: ids } });
  }
  await mongoose.disconnect();
}

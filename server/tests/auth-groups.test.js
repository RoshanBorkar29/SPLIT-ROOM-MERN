const os = require('node:os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const Expense = require('../src/models/Expense');
const Group = require('../src/models/Group');
const Settlement = require('../src/models/Settlement');
const User = require('../src/models/User');

jest.setTimeout(30000);

let mongoServer;

beforeAll(async () => {
  process.env.JWT_SECRET = 'test-secret-for-jest';
  const cachedBinary = require('path').resolve(
    __dirname,
    '../node_modules/.cache/mongodb-memory-server/mongod-x64-win32-8.3.16.exe',
  );
  mongoServer = await MongoMemoryServer.create({
    binary: { systemBinary: cachedBinary },
    instance: { launchTimeout: 20000 },
  });
  await mongoose.connect(mongoServer.getUri(), {
    runtimeAdapters: { os },
    serverSelectionTimeoutMS: 5000,
  });
}, 30000);

afterEach(async () => {
  if (mongoose.connection.readyState !== 1) {
    return;
  }

  await Promise.all([
    User.deleteMany({}),
    Group.deleteMany({}),
    Expense.deleteMany({}),
    Settlement.deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
  }
}, 30000);

async function register(name, email) {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password: 'strong-password-123' });

  expect(response.status).toBe(201);
  return response.body;
}

describe('auth and groups API', () => {
  test('registers, logs in, restores the user, and rejects invalid credentials', async () => {
    const registration = await register('Taylor Reed', 'TAYLOR@example.com');
    expect(registration.user).toMatchObject({
      name: 'Taylor Reed',
      email: 'taylor@example.com',
    });
    expect(registration.token).toEqual(expect.any(String));

    const duplicate = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Another Taylor',
        email: 'taylor@example.com',
        password: 'strong-password-123',
      });
    expect(duplicate.status).toBe(409);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'taylor@example.com', password: 'strong-password-123' });
    expect(login.status).toBe(200);
    expect(login.body.user.email).toBe('taylor@example.com');

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.id).toBe(registration.user.id);

    const invalidLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'taylor@example.com', password: 'wrong-password' });
    expect(invalidLogin.status).toBe(401);
  });

  test('requires a JWT for group APIs', async () => {
    const response = await request(app).get('/api/groups');
    expect(response.status).toBe(401);
  });

  test('creates and lists groups, adds a member, and limits details to members', async () => {
    const owner = await register('Morgan Owner', 'owner@example.com');
    const member = await register('Riley Member', 'member@example.com');
    const ownerHeaders = { Authorization: `Bearer ${owner.token}` };

    const created = await request(app)
      .post('/api/groups')
      .set(ownerHeaders)
      .send({ name: 'Shared flat', category: 'Home' });
    expect(created.status).toBe(201);
    expect(created.body.group.name).toBe('Shared flat');
    expect(created.body.group.category).toBe('Home');
    expect(created.body.group.members).toHaveLength(1);
    expect(created.body.group.inviteCode).toMatch(/^[A-F0-9]{10}$/);

    const groupId = created.body.group._id;
    const added = await request(app)
      .post(`/api/groups/${groupId}/members`)
      .set(ownerHeaders)
      .send({ email: 'member@example.com' });
    expect(added.status).toBe(201);
    expect(added.body.group.members).toHaveLength(2);

    const memberHeaders = { Authorization: `Bearer ${member.token}` };
    const listed = await request(app).get('/api/groups').set(memberHeaders);
    expect(listed.body.groups.map((group) => group._id)).toContain(groupId);

    const outsider = await register('Casey Outsider', 'outsider@example.com');
    const forbiddenDetails = await request(app)
      .get(`/api/groups/${groupId}`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(forbiddenDetails.status).toBe(404);

    const duplicateMember = await request(app)
      .post(`/api/groups/${groupId}/members`)
      .set(ownerHeaders)
      .send({ email: 'member@example.com' });
    expect(duplicateMember.status).toBe(409);

    const joiner = await register('Jordan Joiner', 'joiner@example.com');
    const joined = await request(app)
      .post('/api/groups/join')
      .set({ Authorization: `Bearer ${joiner.token}` })
      .send({ inviteCode: created.body.group.inviteCode.toLowerCase() });
    expect(joined.status).toBe(200);
    expect(joined.body.group.members).toHaveLength(3);

    const duplicateJoin = await request(app)
      .post('/api/groups/join')
      .set({ Authorization: `Bearer ${joiner.token}` })
      .send({ inviteCode: created.body.group.inviteCode });
    expect(duplicateJoin.status).toBe(409);

    const dinnerGroup = await request(app)
      .post('/api/groups')
      .set(ownerHeaders)
      .send({ name: 'Dinner club', category: 'Dinner' });
    expect(dinnerGroup.status).toBe(201);
    expect(dinnerGroup.body.group.category).toBe('Dinner');
  });

  test('rejects invalid group identifiers', async () => {
    const owner = await register('Morgan Owner', 'owner@example.com');
    const response = await request(app)
      .get('/api/groups/not-an-id')
      .set('Authorization', `Bearer ${owner.token}`);
    expect(response.status).toBe(400);
  });
});

describe('expense API', () => {
  test('creates equal splits, validates exact splits, edits, lists, and deletes expenses', async () => {
    const owner = await register('Avery Owner', 'avery@example.com');
    const member = await register('Blake Member', 'blake@example.com');
    const headers = { Authorization: `Bearer ${owner.token}` };
    const groupResponse = await request(app)
      .post('/api/groups')
      .set(headers)
      .send({ name: 'Shared dinner' });
    const groupId = groupResponse.body.group._id;

    await request(app)
      .post(`/api/groups/${groupId}/members`)
      .set(headers)
      .send({ email: 'blake@example.com' })
      .expect(201);

    const created = await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .set(headers)
      .send({
        description: 'Groceries',
        amountPaise: 10001,
        paidBy: owner.user.id,
        splitType: 'equal',
      })
      .expect(201);
    expect(created.body.expense.splits.map((split) => split.amountPaise)).toEqual([
      5001,
      5000,
    ]);

    await request(app)
      .patch(`/api/groups/${groupId}/expenses/${created.body.expense._id}`)
      .set(headers)
      .send({
        description: 'Updated groceries',
        amountPaise: 10000,
        paidBy: owner.user.id,
        splitType: 'exact',
        splits: [
          { memberId: owner.user.id, amountPaise: 5000 },
          { memberId: member.user.id, amountPaise: 4999 },
        ],
      })
      .expect(400);

    const updated = await request(app)
      .patch(`/api/groups/${groupId}/expenses/${created.body.expense._id}`)
      .set(headers)
      .send({
        description: 'Updated groceries',
        amountPaise: 10000,
        paidBy: owner.user.id,
        splitType: 'exact',
        splits: [
          { memberId: owner.user.id, amountPaise: 6000 },
          { memberId: member.user.id, amountPaise: 4000 },
        ],
      })
      .expect(200);
    expect(updated.body.expense.splits.map((split) => split.amountPaise)).toEqual([
      6000,
      4000,
    ]);

    const listed = await request(app)
      .get(`/api/groups/${groupId}/expenses`)
      .set(headers)
      .expect(200);
    expect(listed.body.expenses).toHaveLength(1);

    await request(app)
      .delete(`/api/groups/${groupId}/expenses/${created.body.expense._id}`)
      .set(headers)
      .expect(200);
    const afterDelete = await request(app)
      .get(`/api/groups/${groupId}/expenses`)
      .set(headers)
      .expect(200);
    expect(afterDelete.body.expenses).toHaveLength(0);
  });
});

describe('settlement API', () => {
  test('records only valid payments against the current debt and lists history', async () => {
    const creditor = await register('Chris Creditor', 'chris@example.com');
    const debtor = await register('Dana Debtor', 'dana@example.com');
    const creditorHeaders = { Authorization: `Bearer ${creditor.token}` };
    const groupResponse = await request(app)
      .post('/api/groups')
      .set(creditorHeaders)
      .send({ name: 'Weekend trip' });
    const groupId = groupResponse.body.group._id;

    await request(app)
      .post(`/api/groups/${groupId}/members`)
      .set(creditorHeaders)
      .send({ email: 'dana@example.com' })
      .expect(201);
    await request(app)
      .post(`/api/groups/${groupId}/expenses`)
      .set(creditorHeaders)
      .send({
        description: 'Train tickets',
        amountPaise: 10000,
        paidBy: creditor.user.id,
        splitType: 'equal',
      })
      .expect(201);

    const payment = {
      fromMemberId: debtor.user.id,
      toMemberId: creditor.user.id,
      amountPaise: 5001,
    };
    await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .set(creditorHeaders)
      .send(payment)
      .expect(403);
    await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .set({ Authorization: `Bearer ${debtor.token}` })
      .send(payment)
      .expect(400);

    const recorded = await request(app)
      .post(`/api/groups/${groupId}/settlements`)
      .set({ Authorization: `Bearer ${debtor.token}` })
      .send({ ...payment, amountPaise: 2500 })
      .expect(201);
    expect(recorded.body.settlement.amountPaise).toBe(2500);

    const history = await request(app)
      .get(`/api/groups/${groupId}/settlements`)
      .set(creditorHeaders)
      .expect(200);
    expect(history.body.settlements).toHaveLength(1);

    const balances = await request(app)
      .get(`/api/groups/${groupId}/balances`)
      .set(creditorHeaders)
      .expect(200);
    expect(balances.body.transfers).toEqual([
      expect.objectContaining({
        fromMemberId: debtor.user.id,
        toMemberId: creditor.user.id,
        amountPaise: 2500,
      }),
    ]);
  });
});

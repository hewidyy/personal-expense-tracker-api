const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const bcrypt = require('bcryptjs');

process.env.JWT_SECRET = 'test-secret-not-for-production';
const app = require('../src/app');
const User = require('../src/models/user');
const Expense = require('../src/models/expense');

let db;
before(async () => {
    db = await MongoMemoryServer.create({ instance: { args: ['--nounixsocket', '--setParameter', 'diagnosticDataCollectionEnabled=false'] } });
    await mongoose.connect(db.getUri());
    await User.init();
});
after(async () => {
    await mongoose.disconnect();
    if (db) await db.stop();
});

const api = request(app);
const bearer = token => ({ Authorization: 'Bearer ' + token });
const password = 'StrongPass1!';
const account = (name, email) => ({ username: name, email, password });
const signUp = async (name, email) => (await api.post('/users').send(account(name, email)).expect(201)).body;
const login = async (email, password) => (await api.post('/login').send({ email, password }).expect(200)).body;
const safe = user => {
    assert.equal(Object.hasOwn(user, 'password'), false);
    assert.equal(Object.hasOwn(user, 'tokens'), false);
};

test('complete assignment checklist: signup, CRUD, ownership, password update and session revocation', async () => {
    const a = await signUp('User A', 'a@example.com');
    const b = await signUp('User B', 'b@example.com');
    safe(a.user);
    safe(b.user);
    const stored = await User.findById(a.user._id);
    assert.notEqual(stored.password, password);
    assert.ok(await bcrypt.compare(password, stored.password));
    const aLogin = await login('a@example.com', password);
    safe(aLogin.user);
    assert.notEqual(a.token, aLogin.token);
    const token = bearer(aLogin.token);
    const other = bearer(b.token);
    await api.get('/profile').expect(401);
    safe((await api.get('/profile').set(token).expect(200)).body);
    const first = (await api.post('/expenses').set(token).send({ title: 'Lunch', amount: 80, category: ' FOOD ', owner: b.user._id }).expect(201)).body;
    const second = (await api.post('/expenses').set(token).send({ title: 'Bus ticket', amount: 20, category: 'transport' }).expect(201)).body;
    assert.equal(first.owner, a.user._id);
    assert.equal(first.category, 'food');
    assert.equal(first.isPaid, true);
    assert.equal(first.notes, '');
    const ownList = (await api.get('/expenses').set(token).expect(200)).body;
    assert.equal(ownList.length, 2);
    assert.deepEqual((await api.get('/expenses').set(other).expect(200)).body, []);
    await api.get('/expenses/' + first._id).set(other).expect(404);
    await api.patch('/expenses/' + first._id).set(other).send({ amount: 1 }).expect(404);
    await api.delete('/expenses/' + first._id).set(other).expect(404);
    await api.get('/expenses/' + first._id).set(token).expect(200);
    await api.patch('/expenses/' + first._id).set(token).send({ owner: b.user._id }).expect(400);
    await api.patch('/expenses/' + first._id).set(token).send({ amount: -1 }).expect(400);
    const updated = (await api.patch('/expenses/' + first._id).set(token).send({ amount: 95, isPaid: false }).expect(200)).body;
    assert.equal(updated.amount, 95);
    assert.equal(updated.isPaid, false);
    await api.delete('/expenses/' + second._id).set(token).expect(200);
    await api.get('/expenses/' + second._id).set(token).expect(404);
    await api.patch('/profile').set(token).send({ email: 'other@example.com' }).expect(400);
    const profile = (await api.patch('/profile').set(token).send({ password: 'NewPass123!', age: 20, monthlyBudget: 500 }).expect(200)).body;
    safe(profile);
    assert.equal(profile.monthlyBudget, 500);
    await api.post('/login').send({ email: 'a@example.com', password }).expect(401);
    const fresh = await login('a@example.com', 'NewPass123!');
    assert.ok(await bcrypt.compare('NewPass123!', (await User.findById(a.user._id)).password));
    await api.delete('/logout').set(token).expect(200);
    await api.get('/profile').set(token).expect(401);
    await api.get('/profile').set(bearer(fresh.token)).expect(200);
    await api.get('/profile').set(bearer(a.token)).expect(200);
    await api.delete('/logoutAll').set(bearer(fresh.token)).expect(200);
    await api.get('/profile').set(bearer(fresh.token)).expect(401);
    await api.get('/profile').set(bearer(a.token)).expect(401);
    await api.get('/profile').set(other).expect(200);
    const last = await login('a@example.com', 'NewPass123!');
    safe((await api.delete('/profile').set(bearer(last.token)).expect(200)).body);
    await api.get('/profile').set(bearer(last.token)).expect(401);
    assert.equal(await Expense.countDocuments({ owner: a.user._id }), 0);
});

test('invalid input, duplicate emails and missing authentication', async () => {
    await api.post('/users').send({ ...account('Invalid', 'not-an-email') }).expect(400);
    await api.post('/users').send({ ...account('Invalid', 'invalid@example.com'), password: 'weakpassword' }).expect(400);
    await api.post('/users').send({ ...account('Invalid', 'invalid@example.com'), age: 0 }).expect(400);
    await api.post('/users').send({ ...account('Invalid', 'invalid@example.com'), monthlyBudget: -1 }).expect(400);
    const user = await signUp('Validation', 'validation@example.com');
    await api.post('/users').send(account('Duplicate', 'VALIDATION@example.com')).expect(400);
    const token = bearer(user.token);
    for (const payload of [
        { title: 'ab', amount: 10, category: 'food' },
        { title: 'Food', amount: 0, category: 'food' },
        { title: 'Food', amount: 10 }
    ]) {
        await api.post('/expenses').set(token).send(payload).expect(400);
    }
    await api.get('/expenses/invalid-id').set(token).expect(404);
    await api.get('/expenses').set(bearer('invalid-jwt')).expect(401);
    await api.post('/expenses').send({ title: 'Food', amount: 10, category: 'food' }).expect(401);
});

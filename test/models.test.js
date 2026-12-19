const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const User = require('../src/models/user');
const Expense = require('../src/models/expense');

test('user model validates and sanitizes documents', async () => {
    const user = new User({ username: ' User ', email: ' TEST@EXAMPLE.COM ', password: 'Strong123!', tokens: ['example'] });
    await user.validate();
    assert.equal(user.username, 'User');
    assert.equal(user.email, 'test@example.com');
    assert.equal(user.age, 18);
    assert.equal(user.monthlyBudget, 0);
    assert.equal('password' in user.toJSON(), false);
    assert.equal('tokens' in user.toJSON(), false);
    user.password = 'weakpassword';
    user.age = 0;
    user.monthlyBudget = -1;
    user.email = 'invalid';
    await assert.rejects(user.validate(), err => ['password', 'age', 'monthlyBudget', 'email'].every(field => field in err.errors));
});

test('expense model enforces validation and defaults', async () => {
    const expense = new Expense({ title: ' Lunch ', amount: 25, category: ' FOOD ', owner: new mongoose.Types.ObjectId() });
    await expense.validate();
    assert.equal(expense.title, 'Lunch');
    assert.equal(expense.category, 'food');
    assert.equal(expense.isPaid, true);
    assert.equal(expense.notes, '');
    expense.title = 'ab';
    expense.amount = 0;
    await assert.rejects(expense.validate(), err => 'title' in err.errors && 'amount' in err.errors);
});

test('password save hook hashes only modified passwords', async () => {
    const bcrypt = require('bcryptjs');
    const user = new User({ username: 'Hash', email: 'hash@example.com', password: 'Strong123!' });
    // Execute the registered save hooks without requiring a database connection.
    await new Promise((resolve, reject) => User.schema.s.hooks.execPre('save', user, [], err => err ? reject(err) : resolve()));
    const hash = user.password;
    assert.ok(await bcrypt.compare('Strong123!', hash));
    user.$__reset();
    user.username = 'Changed';
    await new Promise((resolve, reject) => User.schema.s.hooks.execPre('save', user, [], err => err ? reject(err) : resolve()));
    assert.equal(user.password, hash);
});

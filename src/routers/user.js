const express = require('express');
const User = require('../models/user');
const Expense = require('../models/expense');
const auth = require('../middleware/auth');

const router = express.Router();

router.post('/users', async (req, res) => {
    const { username, email, password, age, monthlyBudget } = req.body || {};
    const user = new User({ username, email, password, age, monthlyBudget });
    await user.save();
    const token = await user.generateToken();
    res.status(201).send({ user, token });
});

router.post('/login', async (req, res) => {
    const { email, password } = req.body || {};
    let user;
    try {
        user = await User.findByCredentials(email, password);
    } catch (error) {
        if (error.message === 'Unable to login') return res.status(401).send({ error: error.message });
        throw error;
    }
    const token = await user.generateToken();
    res.send({ user, token });
});

router.get('/profile', auth, (req, res) => {
    res.send(req.user);
});

router.patch('/profile', auth, async (req, res) => {
    const updates = Object.keys(req.body || {});
    const allowed = ['username', 'age', 'monthlyBudget', 'password'];
    if (!updates.length || !updates.every(field => allowed.includes(field))) {
        return res.status(400).send({ error: 'Invalid updates' });
    }
    updates.forEach(field => { req.user[field] = req.body[field]; });
    await req.user.save();
    res.send(req.user);
});

router.delete('/profile', auth, async (req, res) => {
    await Expense.deleteMany({ owner: req.user._id });
    await req.user.deleteOne();
    res.send(req.user);
});

router.delete('/logout', auth, async (req, res) => {
    req.user.tokens = req.user.tokens.filter(token => token !== req.token);
    await req.user.save();
    res.send({ message: 'Logged out' });
});

router.delete('/logoutAll', auth, async (req, res) => {
    req.user.tokens = [];
    await req.user.save();
    res.send({ message: 'Logged out of all sessions' });
});

module.exports = router;

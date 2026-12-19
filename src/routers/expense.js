const express = require('express');
const mongoose = require('mongoose');
const Expense = require('../models/expense');
const auth = require('../middleware/auth');

const router = express.Router();
const allowed = ['title', 'amount', 'category', 'notes', 'isPaid'];

router.use('/expenses', auth);
router.param('id', (req, res, next, id) => {
    if (!mongoose.isObjectIdOrHexString(id)) return res.status(404).send({ error: 'Expense not found' });
    next();
});

router.post('/expenses', async (req, res) => {
    const { title, amount, category, notes, isPaid } = req.body || {};
    const expense = new Expense({ title, amount, category, notes, isPaid, owner: req.user._id });
    await expense.save();
    res.status(201).send(expense);
});

router.get('/expenses', async (req, res) => {
    res.send(await Expense.find({ owner: req.user._id }));
});

router.get('/expenses/:id', async (req, res) => {
    const expense = await Expense.findOne({ _id: req.params.id, owner: req.user._id });
    if (!expense) return res.status(404).send({ error: 'Expense not found' });
    res.send(expense);
});

router.patch('/expenses/:id', async (req, res) => {
    const filter = { _id: req.params.id, owner: req.user._id };
    const updates = Object.keys(req.body || {});
    // Check ownership first, so foreign IDs always return 404.
    if (!(await Expense.exists(filter))) return res.status(404).send({ error: 'Expense not found' });
    if (!updates.length || !updates.every(field => allowed.includes(field))) {
        return res.status(400).send({ error: 'Invalid updates' });
    }
    const expense = await Expense.findOneAndUpdate(filter, { $set: req.body }, { new: true, runValidators: true });
    if (!expense) return res.status(404).send({ error: 'Expense not found' });
    res.send(expense);
});

router.delete('/expenses/:id', async (req, res) => {
    const expense = await Expense.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
    if (!expense) return res.status(404).send({ error: 'Expense not found' });
    res.send(expense);
});

module.exports = router;

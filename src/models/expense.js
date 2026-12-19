const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true, minlength: 3 },
    amount: {
        type: Number, required: true,
        validate: { validator: value => Number.isFinite(value) && value > 0, message: 'Amount must be greater than zero' }
    },
    category: { type: String, required: true, trim: true, lowercase: true },
    notes: { type: String, trim: true, default: '' },
    isPaid: { type: Boolean, default: true },
    owner: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User', index: true }
});

module.exports = mongoose.model('Expense', expenseSchema);

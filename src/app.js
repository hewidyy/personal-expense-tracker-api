require('dotenv').config();
const express = require('express');
const connectDB = require('./db/mongoose');
const userRouter = require('./routers/user');
const expenseRouter = require('./routers/expense');

const app = express();
app.use(express.json());
app.use(userRouter);
app.use(expenseRouter);
app.use((req, res) => res.status(404).send({ error: 'Route not found' }));

app.use((error, req, res, next) => {
    if (error.code === 11000) return res.status(400).send({ error: 'Email already exists' });
    if (error.name === 'ValidationError' || error.name === 'CastError') {
        // Do not return raw Mongoose errors: they may contain submitted passwords.
        return res.status(400).send({ error: 'Invalid input', fields: Object.keys(error.errors || {}) });
    }
    if (error.status === 400) return res.status(400).send({ error: 'Invalid JSON' });
    res.status(500).send({ error: 'Internal server error' });
});

if (require.main === module) {
    if (!process.env.JWT_SECRET) {
        console.error('Set JWT_SECRET in your .env file');
        process.exit(1);
    }
    connectDB().then(() => {
        app.listen(process.env.PORT || 3000, () => console.log('Expense Tracker API is running'));
    }).catch(error => {
        console.error('Database connection failed:', error.message);
        process.exit(1);
    });
}

module.exports = app;

const mongoose = require('mongoose');
const validator = require('validator');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');

const userSchema = new mongoose.Schema({
    username: { type: String, required: true, trim: true },
    email: {
        type: String, required: true, trim: true, lowercase: true, unique: true,
        validate: { validator: validator.isEmail, message: 'Invalid email address' }
    },
    password: {
        type: String, required: true, trim: true, minlength: 8,
        validate: {
            validator: value => Buffer.byteLength(value, "utf8") <= 72 && /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*]).+$/.test(value),
            message: 'Password must contain uppercase, lowercase, number and special character (maximum 72 bytes)'
        }
    },
    age: {
        type: Number, default: 18,
        validate: { validator: value => Number.isFinite(value) && value > 0, message: 'Age must be greater than zero' }
    },
    monthlyBudget: {
        type: Number, default: 0,
        validate: { validator: value => Number.isFinite(value) && value >= 0, message: 'Budget cannot be negative' }
    },
    tokens: [{ type: String, required: true }]
});

userSchema.pre('save', async function () {
    if (this.isModified('password')) {
        this.password = await bcrypt.hash(this.password, 12);
    }
});

userSchema.statics.findByCredentials = async function (email, password) {
    if (typeof email !== 'string' || typeof password !== 'string') {
        throw new Error('Unable to login');
    }
    const user = await this.findOne({ email: email.trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password.trim(), user.password))) {
        throw new Error('Unable to login');
    }
    return user;
};

userSchema.methods.generateToken = async function () {
    // A unique JWT ID makes separate logins distinct even within the same second.
    const token = jwt.sign({ _id: this._id.toString() }, process.env.JWT_SECRET, { jwtid: randomUUID(), algorithm: 'HS256' });
    this.tokens.push(token);
    await this.save();
    return token;
};

userSchema.methods.toJSON = function () {
    const user = this.toObject();
    delete user.password;
    delete user.tokens;
    return user;
};

module.exports = mongoose.model('User', userSchema);

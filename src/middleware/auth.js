const jwt = require('jsonwebtoken');
const User = require('../models/user');

async function auth(req, res, next) {
    try {
        const header = req.header('Authorization');
        if (!header || !header.startsWith('Bearer ')) throw new Error();
        const token = header.slice(7);
        const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
        const user = await User.findOne({ _id: decoded._id, tokens: token });
        if (!user) throw new Error();
        req.user = user;
        req.token = token;
        next();
    } catch {
        res.status(401).send({ error: 'Please authenticate' });
    }
}

module.exports = auth;

# Personal Expense Tracker API

A REST API built for the Lecture 16 back-end practical assignment using Node.js, Express, MongoDB, Mongoose, bcryptjs, validator and JWT.

## Setup

1. Install Node.js 20+ and start a local MongoDB server (or use an Atlas connection string).
2. Install dependencies: `npm ci`.
3. Copy `.env.example` to `.env`. On Windows: `copy .env.example .env`. On macOS/Linux: `cp .env.example .env`.
4. Set `JWT_SECRET` to a long random value, for example generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Never commit your .env file.
5. Run `npm start`. The default URL is `http://localhost:3000`.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | /users | No | Register and return user + JWT |
| POST | /login | No | Log in and create a new session |
| GET | /profile | Yes | View your profile |
| PATCH | /profile | Yes | Update username, age, monthlyBudget or password |
| DELETE | /profile | Yes | Delete your profile and expenses |
| DELETE | /logout | Yes | Revoke the current token |
| DELETE | /logoutAll | Yes | Revoke all your tokens |
| POST | /expenses | Yes | Create an expense |
| GET | /expenses | Yes | List your expenses |
| GET | /expenses/:id | Yes | View an owned expense |
| PATCH | /expenses/:id | Yes | Update an owned expense |
| DELETE | /expenses/:id | Yes | Delete an owned expense |

Set `Authorization: Bearer <token>` on private requests and `Content-Type: application/json` on JSON requests.

### Example registration
```json
{
  "username": "User A",
  "email": "a@example.com",
  "password": "StrongPass1!",
  "age": 20,
  "monthlyBudget": 2500
}
```

### Example expense
```json
{
  "title": "Lunch",
  "amount": 80,
  "category": "food",
  "notes": "University cafeteria",
  "isPaid": true
}
```

The server sets the owner to the authenticated user's ID. Ownership and fields such as tokens cannot be changed through client requests. Passwords are hashed before save and password/token arrays are removed from serialized users. Login and signup intentionally return the session JWT separately.

### Status codes

- 200: success; 201: created
- 400: invalid input / forbidden fields / duplicate email
- 401: missing, invalid or revoked authentication
- 404: expense not found or belongs to another user
- 500: unexpected server error

## Testing

Import `ExpenseTracker.postman_collection.json` into Postman. Start the API, then run the collection in order on a fresh database; signup automatically saves tokens and the expense creation request saves its ID.

Alternatively run `npm test` for integration tests using a temporary MongoDB instance (downloads a MongoDB binary on first run). Tests use isolated data and do not touch the local expense tracker database. For model-only tests, run `node --test test/models.test.js`.

The checklist exercises independent accounts, password hiding and hashing, ownership restrictions, input validation, CRUD, password updates and one-session versus all-session logout.

## Structure

- `src/app.js` — Express initialization and error handling
- `src/db/mongoose.js` — MongoDB connection
- `src/models/user.js` — schema validation, password hashing, credentials, tokens
- `src/models/expense.js` — expense validation and ownership field
- `src/middleware/auth.js` — JWT authentication and active token check
- `src/routers/user.js` — account and session routes
- `src/routers/expense.js` — owner-scoped expense CRUD
- `test/` — automated tests

This is a classroom API, not a production deployment. Deploying publicly would additionally require HTTPS, rate limiting, a token expiration policy and operational monitoring.

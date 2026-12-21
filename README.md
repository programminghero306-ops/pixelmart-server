# PixelMart Server

Backend API for **PixelMart**, a digital product marketplace where sellers publish website
templates, UI kits, source code, graphics, e-books, and presentation templates, and buyers
discover, purchase, review, and download them.

**Live URL (placeholder):** `https://api.pixelmart.example.com/api/v1`

## Key features

- **Catalog** — categories, public product search, filters, sorting, and pagination.
- **Moderation** — seller products start `pending`; admins approve, reject, or archive them.
- **Reviews** — only verified buyers can review, with automatic rating recalculation.
- **Payments** — Stripe Checkout with server-side verification, idempotent order updates, and
  secure download links.
- **Dashboards** — admin, seller, and buyer stats computed with MongoDB aggregation pipelines.
- **AI recommendations** — Gemini-powered suggestions with a best-selling fallback.
- **Auth** — reads Better Auth JWTs; no local sessions or password storage.

## Packages used

| Package | Purpose |
| --- | --- |
| `express` | HTTP server and routing |
| `cors` | Allows the configured `CLIENT_URL` with credentials |
| `dotenv` | Loads `.env` configuration |
| `mongoose` | MongoDB models, validation, and aggregation pipelines |
| `jose` | Verifies Better Auth JWTs against the client's JWKS |
| `stripe` | Creates and verifies Checkout Sessions |
| `express-rate-limit` | Rate limits the public AI endpoint |

Development tooling: `typescript`, `tsx`, `@types/express`, `@types/cors`, `@types/node`.

## Setup

```bash
npm install
cp .env.example .env   # Windows: Copy-Item .env.example .env
npm run seed           # optional: 6 categories + 18 approved demo products
```

### Environment variables

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | Port the API listens on (default `5000`) |
| `DATABASE_URL` | MongoDB connection string |
| `CLIENT_URL` | Origin of the PixelMart client, used for CORS and JWT verification |
| `STRIPE_SECRET_KEY` | Stripe secret key in test mode (`sk_test_...`) for Checkout Sessions |
| `GEMINI_API_KEY` | Google Gemini API key for AI recommendations (server-side only; never sent to clients) |
| `GEMINI_MODEL` | Gemini model id (default `gemini-3.5-flash-lite`) |
| `GEMINI_API_BASE_URL` | Optional Gemini endpoint override for testing (defaults to Google generativelanguage v1beta) |

### Run

```bash
npm run dev     # tsx watch, for development
npm run build   # compile TypeScript to dist/
npm start       # run the compiled server (NODE_ENV=production recommended)
```

The server always listens on `process.env.PORT` (`5000` if unset) and works in production with
`npm run build && npm start`. `DATABASE_URL` is read at startup; if MongoDB is unreachable, the
server still starts so health checks work, but database-backed routes will fail until it connects.

### Seed data

`npm run seed` is idempotent: it upserts these six categories by slug — Website Templates, UI Kits,
Source Code, Graphics, E-books, Presentation Templates — 18 approved products with realistic
prices, discounts, tags, ratings, and sales, and five demo users (one admin, three sellers, one
buyer). Products belong to three demo seller ids:

- `demo-seller-northstar`
- `demo-seller-pixellabs`
- `demo-seller-craftworks`

Images use seeded `https://picsum.photos/seed/<slug>/<width>/<height>` placeholder URLs. Re-running
the script adds nothing if the data is already present.

## Health check

```
GET /
```

Response:

```json
{ "success": true, "message": "PixelMart server is running" }
```

## Authentication (Better Auth JWT)

The client authenticates users with [Better Auth](https://www.better-auth.com/) and its JWT
plugin. This Express backend does **not** create sessions and does **not** sign tokens. It only
verifies them.

### Verification flow

1. The client sends the JWT on every protected request:

   ```http
   Authorization: Bearer <token>
   ```

2. The backend builds the JWKS URL as:

   ```text
   {CLIENT_URL}/api/auth/jwks
   ```

   For example, if `CLIENT_URL=http://localhost:3000`, the JWKS endpoint is
   `http://localhost:3000/api/auth/jwks`.

3. `src/middlewares/auth.middleware.ts` uses `jose`:

   ```ts
   const jwks = createRemoteJWKSet(new URL('/api/auth/jwks', env.clientUrl));
   const { payload } = await jwtVerify(token, jwks);
   ```

   `createRemoteJWKSet` fetches and caches the public keys published by Better Auth. `jwtVerify`
   validates the signature, algorithm, and expiration against those keys. No shared secret is
   stored in this backend.

4. The verified payload must contain:

   | Claim | Used as |
   | --- | --- |
   | `sub` | `req.user.id` |
   | `email` | `req.user.email` |
   | `role` | `req.user.role` (`admin`, `seller`, or `buyer`) |
   | `status` | `req.user.status` (`active` or `blocked`) |

5. On success the middleware attaches:

   ```ts
   req.user = { id, email, role, status };
   ```

   Missing or malformed headers, expired tokens, invalid signatures, and missing claims all return
   `401`. A `blocked` status returns `403`.

### Role middlewares

| Middleware | Behavior |
| --- | --- |
| `verifyToken` | Requires a valid JWT; rejects blocked users |
| `verifyAdmin` | Requires `role === 'admin'` |
| `verifySeller` | Requires `role === 'seller'` |
| `verifyBuyer` | Requires `role === 'buyer'` |

All role middlewares first require `verifyToken` to have populated `req.user`. Role mismatches
return `403`.

### Security rule

User identity and role are taken **only** from the verified JWT. Never read `id`, `userId`,
`role`, or `status` from the request body or query string to authorize an action. For example, a
seller creating a product should use `req.user.id` as `sellerId`, not an ID supplied by the client.

### Test route

```
GET /api/v1/auth/me
Authorization: Bearer <token>
```

Returns the authenticated user derived from the token:

```json
{
  "success": true,
  "user": {
    "id": "...",
    "email": "user@example.com",
    "role": "buyer",
    "status": "active"
  }
}
```

## Payments (Stripe test mode)

`POST /api/v1/orders/checkout` loads approved products from MongoDB, computes `subtotal`,
`discount`, and `totalAmount` on the server, creates an order with `paymentStatus: pending` and a
unique transaction id, then creates a Stripe Checkout Session. The session id becomes the order's
`transactionId`; the API returns the hosted `url`. Redirect URLs are built from `CLIENT_URL`:

```
{CLIENT_URL}/payment-success?transactionId=...
{CLIENT_URL}/payment-cancelled?transactionId=...
```

`GET /api/v1/orders/verify/:transactionId` retrieves the Stripe Checkout Session, requires
`payment_status === "paid"`, atomically marks the order `paid`/`completed`, upserts a Payment
record with `validatedAt`, and increments each product's `totalSales`. Re-verifying the same
transaction is idempotent and never double-counts sales.

## AI recommendations

```
POST /api/v1/ai/recommend
Content-Type: application/json

{ "query": "I need a dark portfolio template for a photographer" }
```

Public but rate limited (10 requests per minute per IP). The server loads up to 30 approved
products with only public fields (`name`, `category`, `shortDescription`, `tags`, `price`,
`averageRating`) and asks Gemini for JSON with at most 6 `{ productId, reason }` picks plus a
short `message`. Returned ids are validated against the loaded products, and the response
attaches full public product card data. `fileKey` is never included, and the API key stays on the
server.

If the key is missing, Gemini fails, or the result is empty, the endpoint gracefully falls back
to the best-selling approved products with a message that AI is unavailable. Responses include
`source: "ai" | "fallback"` so clients can tell which path was used.

## Modules

Model files live in `src/modules/<module>/<module>.model.ts`:

- `category`
- `product`
- `order`
- `payment`
- `review`
- `user`

Better Auth manages authentication on the client; this API keeps a minimal `user` collection for
admin user management and dashboard aggregation. Identity and role are still taken only from the
verified JWT.

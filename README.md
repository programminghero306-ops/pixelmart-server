# PixelMart Server

Express.js + TypeScript API for the PixelMart digital product marketplace.

## Setup

```bash
npm install
cp .env.example .env   # Windows: Copy-Item .env.example .env
```

Fill in `.env`:

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development` or `production` |
| `PORT` | Port the API listens on (default `5000`) |
| `DATABASE_URL` | MongoDB connection string |
| `CLIENT_URL` | Origin of the PixelMart client, used for CORS and JWT verification |
| `STRIPE_SECRET_KEY` | Stripe secret key in test mode (`sk_test_...`) for Checkout Sessions |

Run:

```bash
npm run dev     # tsx watch
npm run build
npm start
```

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
   validates the signature and expiration against those keys. No shared secret is stored in this
   backend.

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

   If the header is missing or malformed, the response is `401`. If the token is expired,
   invalid, has an unverifiable signature, or lacks required claims, the response is also `401`.
   If `status` is `blocked`, the response is `403`.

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

## Modules

Model files currently live in `src/modules/<module>/<module>.model.ts`:

- `category`
- `product`
- `order`
- `payment`
- `review`

There is no `users` collection in this API; Better Auth manages users on the client side.

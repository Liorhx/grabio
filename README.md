# GRABIO — Guest-First E-Commerce Storefront & Admin Operations Console

GRABIO is a production-ready Next.js App Router e-commerce application built with TypeScript, Tailwind CSS, MongoDB Atlas + Mongoose, Zod server validation, HttpOnly cryptographic guest sessions, Cash on Delivery (COD) checkout, OTP-verified order recovery, and a separate protected Admin Dashboard.

---

## Key Features

- **Zero-Login Guest Shopping**:
  - Automatic 90-day `HttpOnly`, `SameSite=Lax`, `Secure` (production) guest session cookie containing an opaque CSPRNG token.
  - Only HMAC-SHA256 hashed tokens are stored in MongoDB (`GuestSession` with TTL index).
  - Guest IDs supplied by the browser are never trusted; sessions are refreshed on eligible visits and rotated safely upon expiry.
  - `localStorage` is strictly limited to non-sensitive UI preferences, recently viewed previews, lightweight cart badge cache, and recent order number hints.
- **Storefront & Catalog**:
  - Server-rendered homepage with Featured Products, Best Sellers, Category filters, Search, Sorting, In-Stock filter, and Pagination.
  - Product Details Page with multi-image gallery, discount calculation, SKU, live stock count, Quantity Selector, Add to Cart, and Buy Now.
- **Server-Validated Cart & COD Checkout**:
  - Server-side price & stock verification on every cart mutation and checkout.
  - Concurrency-safe atomic stock decrement with automatic rollback on failure.
  - Idempotency key prevents duplicate orders on double-clicks or retries.
  - Indian mobile number (`^[6-9]\d{9}$`) and 6-digit PIN code validation.
  - Cart is cleared only after successful Order creation.
- **Order Tracking & Lost-Session Recovery**:
  - `My Orders` (`/orders`) displays all orders tied to the current verified guest session.
  - `Track Order` (`/track-order`) provides a two-step phone ownership verification challenge (Order Number + Mobile Number -> 6-digit OTP) so order numbers alone never leak personal addresses or phone numbers.
  - Supports customer cancellation requests for pre-dispatch orders.
- **Protected Admin Dashboard (`/admin`)**:
  - Independent HMAC-signed `HttpOnly` admin authentication (`ADMIN_EMAIL` + `ADMIN_PASSWORD_HASH` or MongoDB `Admin` accounts).
  - Dashboard KPIs (Total Orders, Today's Orders, Revenue, Pending, Delivered, Cancelled, Recent Orders).
  - Full Product & Category management with magic-byte-validated multi-image uploads (`/api/admin/upload` stored in MongoDB `Media` or HTTPS URLs).
  - Full Order management across all 11 statuses with immutable `statusHistory`, courier & tracking numbers, cancellation request approval/rejection (with automatic stock restoration), refund tracking, and internal staff notes.
  - Customer directory & `AdminActivity` audit log.

---

## Project Structure

```text
src/
├── app/
│   ├── api/                  # Route Handlers (session, cart, checkout, orders, admin, media)
│   ├── admin/                # Protected Admin Console & login
│   ├── cart/                 # Shopping Cart page
│   ├── checkout/             # Guest COD Checkout page
│   ├── order-confirmation/   # Verified Order Confirmation page
│   ├── orders/               # My Orders page
│   ├── products/[slug]/      # Product Details page
│   ├── track-order/          # Lost-session OTP Order Recovery page
│   └── page.tsx              # Storefront Homepage
├── components/               # Reusable storefront & admin UI components
├── lib/
│   ├── auth/                 # Guest session & Admin auth utilities
│   ├── db/                   # Pooled MongoDB connection helper
│   ├── security/             # Crypto, CSRF, rate-limit, sanitization, magic-byte upload checks
│   ├── services/             # Catalog, Cart, Checkout, Orders, Admin business logic
│   ├── utils/                # INR formatting, shipping & order number helpers
│   └── validation/           # Zod schemas
├── models/                   # Indexed Mongoose models
└── types/                    # Shared TypeScript interfaces & status enums
scripts/
├── hash-password.mjs         # Generate bcrypt hash for ADMIN_PASSWORD_HASH
└── seed.ts                   # Seed sample categories & products into MongoDB
tests/
└── grabio.integration.test.ts
```

---

## 1. MongoDB Atlas Setup

1. Create a free-tier cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Under **Database Access**, create a database user with `readWrite` privileges on your database.
3. Under **Network Access**, allow your development IP (or `0.0.0.0/0` if deploying on Vercel serverless functions).
4. Copy the connection string (`mongodb+srv://...`) and include the database name (e.g., `/grabio`).

---

## 2. Environment Configuration

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Generate a strong `SESSION_SECRET` (minimum 32 characters):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Generate `ADMIN_PASSWORD_HASH`:

```bash
node scripts/hash-password.mjs "YourStrongAdminPassword"
```

Fill in `.env.local`:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/grabio?retryWrites=true&w=majority
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD_HASH=$2b$12$...
SESSION_SECRET=<64-char-hex-secret>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
ALLOW_DEMO_OTP=true
```

> **Note on Order Recovery OTP**: In local development (`NODE_ENV !== "production"`) or when `ALLOW_DEMO_OTP=true`, the recovery endpoint returns the 6-digit OTP in the response/server logs so you can test recovery without an SMS provider. For production, configure `RECOVERY_OTP_WEBHOOK_URL` and omit `ALLOW_DEMO_OTP`.

---

## 3. Local Development & Seeding

Install dependencies:

```bash
npm install
```

Seed categories, 8 sample products, and the initial admin account:

```bash
npm run seed
```

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the storefront and [http://localhost:3000/admin](http://localhost:3000/admin) for the Admin Dashboard.

---

## 4. Running Automated Tests & Checks

Run the end-to-end integration suite (uses `mongodb-memory-server` against real Mongoose models):

```bash
npm test
```

Run TypeScript typechecking, ESLint, and production build verification:

```bash
npm run typecheck
npm run lint
npm run build
```

---

## 5. Vercel Deployment Instructions

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project in [Vercel](https://vercel.com).
3. Add the following Environment Variables in **Project Settings -> Environment Variables**:
   - `MONGODB_URI`
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD_HASH`
   - `SESSION_SECRET`
   - `NEXT_PUBLIC_SITE_URL` (e.g., `https://grabio.vercel.app`)
   - Optional: `RECOVERY_OTP_WEBHOOK_URL` & `RECOVERY_OTP_WEBHOOK_TOKEN`
4. Deploy! Uploaded admin images are stored in MongoDB (`Media` collection) and served via `/api/media/[id]`, so image uploads work out of the box on Vercel's read-only serverless filesystem with zero paid object storage required.
5. Run `MONGODB_URI="..." npm run seed` once from your machine to populate initial categories and products in your Atlas cluster.

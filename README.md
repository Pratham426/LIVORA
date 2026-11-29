# LIVORA

**Find Your People. Find Your Place.**

LIVORA is a roommate matching and flat discovery platform built for real users. It supports three user journeys: listing a room, finding a room, and finding a compatible flatmate.

---

## Tech Stack

- **Frontend:** Next.js 16 (App Router), TypeScript, Tailwind CSS
- **Backend / Database:** Supabase (PostgreSQL, Auth, Storage, Realtime)
- **Deployment:** Vercel
- **UI Components:** Radix UI primitives + custom design system

---

## Getting Started

### Prerequisites

- Node.js 18+
- A [Supabase](https://supabase.com) project
- A [Vercel](https://vercel.com) account (for deployment)

### 1. Clone & Install

```bash
git clone <your-repo-url>
cd livora
npm install
```

### 2. Set Up Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in your Supabase credentials:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 3. Set Up the Database

1. Open your Supabase project → **SQL Editor**
2. Run the full migration file: `supabase/migrations/001_initial_schema.sql`
3. Create storage buckets in **Storage**:
   - `avatars` (public, max 2MB, images only)
   - `listing-photos` (public, max 5MB, images only)
4. Add storage RLS policies:
   - Users can upload to their own folder: `auth.uid()::text = (storage.foldername(name))[1]`

### 4. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## Deployment (Vercel)

1. Push to GitHub
2. Import the repo in [Vercel](https://vercel.com/new)
3. Set root directory to `livora`
4. Add environment variables from `.env.example`
5. Deploy

---

## Project Structure

```
livora/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── auth/               # Login, signup, password reset
│   │   ├── dashboard/          # User dashboard
│   │   ├── discover/           # Roommate discovery
│   │   ├── listings/           # Browse & create listings
│   │   ├── matches/            # Mutual matches
│   │   ├── messages/           # Chat
│   │   ├── onboarding/         # First-time user setup
│   │   └── profile/            # Profile management
│   ├── components/
│   │   ├── layout/             # Navbar, Footer
│   │   ├── listings/           # Listing cards, filters, grid
│   │   └── ui/                 # Design system components
│   ├── lib/
│   │   ├── supabase/           # Client and server Supabase instances
│   │   ├── matching.ts         # Compatibility scoring algorithm
│   │   ├── types.ts            # TypeScript interfaces
│   │   └── utils.ts            # Utilities
│   └── middleware.ts           # Auth route protection
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql
├── .env.example
└── next.config.ts
```

---

## Features

| Feature | Status |
|---|---|
| Landing page | ✅ |
| Authentication (signup, login, password reset) | ✅ |
| User onboarding (4-step wizard) | ✅ |
| Roommate compatibility scoring | ✅ |
| Profile discovery (like/pass) | ✅ |
| Mutual matching | ✅ |
| Property listings (create, browse, filter) | ✅ |
| Photo uploads | ✅ |
| Real-time messaging | ✅ |
| Row Level Security | ✅ |
| Block / Report users | ✅ (schema + UI pending) |
| Admin panel | 🔜 Phase 6 |
| Profile editing | 🔜 Phase 2 completion |

---

## Security

- All routes enforce Supabase RLS
- Sensitive credentials stored in environment variables only
- Conversation access verified at both API and database level
- Exact addresses never publicly exposed
- Mutual consent required before messaging is enabled

---

## Google Cloud Project

Project ID: `livora-finder-2026`

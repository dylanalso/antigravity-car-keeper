# CarKeeper

Full-stack vehicle maintenance tracker and automotive enthusiast web application built with **Next.js**, **React**, and **TypeScript**.

- **Live Frontend Preview:** [https://carkeeper.org/](https://carkeeper.org/)
- **Status:** Frontend UI is live and viewable at `carkeeper.org`. Backend storage/database functionality is currently paused while migrating from Firebase to **Cloudflare R2**.

## Key Features
- Vehicle garage and maintenance history tracking (service intervals, modifications, and repairs)
- Community feed, explore view, vehicle profiles, and maintenance analytics
- Modular Next.js App Router architecture with TypeScript and responsive CSS

## Tech Stack
- **Frontend:** Next.js, React, TypeScript, CSS Modules, Recharts
- **Backend / Storage:** Firebase (migrating storage to Cloudflare R2)

## Local Development
1. Configure Firebase environment variables in `.env.local` (`NEXT_PUBLIC_FIREBASE_*`).
2. Install dependencies and start the dev server:
   ```bash
   npm install
   npm run dev
   ```

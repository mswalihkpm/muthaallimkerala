# MUTHA'ALLIM KERALA — Student ID Verification

A standalone, lightweight, mobile-first student ID QR verification web application built with **Next.js (App Router)**, **TypeScript**, and **Tailwind CSS**.

This portal is read-only and connects to no database directly. All verification data is fetched live from the configured external public verification API.

## Environment Variable

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SPR_API_BASE_URL` | Optional in dev, recommended in production | `https://msoerate.vercel.app` | Base URL of the external read-only verification API (no trailing slash). |

Copy `.env.example` to `.env.local` for local overrides:

```bash
cp .env.example .env.local
```

## API Contract

```
GET ${NEXT_PUBLIC_SPR_API_BASE_URL}/api/public/qr/${encodeURIComponent(token)}
```

- Supports both legacy QR payloads (`SPR:ID:<token>`) and URL payloads (`https://<domain>/qr/<token>`).
- Validates tokens match `/^[a-zA-Z0-9_-]{12,128}$/` before navigating or requesting the API.
- Handles `200`, `400`, `403`, `404`, `410`, `429`, and `5xx` responses gracefully with live refresh (`cache: "no-store"`).

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Note that camera QR scanning requires HTTPS in production (`localhost` is treated as a secure context by browsers).

## Verification Checks

```bash
npm run typecheck
npm run build
```

## Deploy to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket (or run `vercel` from the project root).
2. Import the project in **Vercel** (Framework Preset: **Next.js**).
3. In **Project Settings → Environment Variables**, add:
   - **Name:** `NEXT_PUBLIC_SPR_API_BASE_URL`
   - **Value:** your verification API origin (e.g., `https://msoerate.vercel.app`, no trailing slash)
4. Deploy. No database, authentication, or secret keys are required.
5. Configure your QR card URL format to point to `https://<your-vercel-domain>/qr/<token>`.

## Privacy & Indexing

- Pages emit `<meta name="robots" content="noindex, nofollow" />`, `X-Robots-Tag: noindex, nofollow, noarchive`, and `robots.txt` disallowing crawling.
- No manual student search, directory, or login is included.

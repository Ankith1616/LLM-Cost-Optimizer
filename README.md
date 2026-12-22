# TokenCut by Meterline

**TokenCut** is a free, no-login LLM API cost auditor built for engineering leads and founders at teams spending \$1,000–\$40,000+/month on model APIs. Visitors describe their workloads in plain English (or enter them manually), review inferred fields, and get a deterministic breakdown of savings across model downgrades, prompt caching, 24h batch pricing, confidence routing, and Meterline's 20% committed-capacity discount—complete with a PII-stripped public share URL and dynamic Open Graph card.

**Live URL:** https://llm-cost-optimizer-beige.vercel.app  
**Demo Video:** https://drive.google.com/file/d/1Ws9_Pw2Jt_98WOd6mgmAJHryx7fA9t2p/view?usp=sharing

## Screenshots

### 1. Landing & Plain-English AI Intake
![Landing and Plain-English Intake](docs/screenshots/01-intake.png)

### 2. Review & Tune Workload Lines (with Inferred Badges)
![Review and Tune Workload Lines](docs/screenshots/02-review.png)

### 3. Deterministic Cost Audit & Optimization Lever Chart
![Results Breakdown and Lever Chart](docs/screenshots/03-results.png)

### 4. PII-Stripped Public Shareable Report (`/r/[id]`)
![Public Shareable Report](docs/screenshots/04-public-report.png)

---

## Quick Start

### 1. Prerequisites
- Node.js `>= 20.9` (developed on Node `22.19`)
- A Google Gemini API key (`GEMINI_API_KEY`) for optional Plain-English intake
- Optional for persistence & transactional email: Neon Postgres (`DATABASE_URL`) and Resend (`RESEND_API_KEY`)

### 2. Install & Run Locally
```bash
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY (and optionally DATABASE_URL, RESEND_API_KEY) to .env.local
npm run dev
```
Open `http://localhost:3000`. Even with `GEMINI_API_KEY` omitted or `AI_INTAKE_ENABLED=false`, the manual multi-line workload form and deterministic cost engine work end-to-end.

### 3. Verify Locally
```bash
npx next typegen
npm run lint
npx tsc --noEmit
npm test
npm run build
```

### 4. Deploy to Vercel
1. Import this repository into Vercel (`Next.js` framework preset).
2. Add the environment variables below in Vercel Project Settings.
3. Deploy `main` and set `NEXT_PUBLIC_APP_URL` to your `https://<app>.vercel.app` domain so email links and Open Graph tags resolve to your live host.

### Environment Variables
| Variable | Required | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional (for AI intake) | Gemini Developer API key used by `POST /api/intake`. Falls back to manual form if missing. |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash`. |
| `DATABASE_URL` | Recommended | Neon Postgres connection string (`postgresql://...`) for reports, leads, rate limits, and daily spend tracking. |
| `RESEND_API_KEY` | Optional | Resend API key for sending transactional report links on `POST /api/leads`. |
| `RESEND_FROM_EMAIL` | Optional | Sender address for Resend (defaults to `onboarding@resend.dev`). |
| `NEXT_PUBLIC_APP_URL` | Recommended | Canonical production base URL used in emails and share links. |
| `DAILY_LLM_BUDGET_USD` | Optional | Daily spend cap in USD (clamped strictly `<= 5.00`, defaults to `4.50`). |

---

## Decisions (5 Key Trade-Offs)

1. **Deterministic Cost Engine, AI Strictly for Plain-English Intake (`src/lib/cost-engine.ts` vs `src/app/api/intake/route.ts`)**  
   Engineers distrust black-box LLM math when auditing real cloud bills. Restricting Gemini strictly to structured field extraction—and forcing a human Review & Edit gate with `"Inferred"` badges before running deterministic TypeScript math—keeps every dollar traceable to `PRICING_SOURCES.md` and prevents hallucinated savings.

2. **Strict Sequential Lever Ordering to Eliminate Double-Counting**  
   Applying prompt caching and batch discounts to a flagship model you just recommended replacing inflates projected savings. TokenCut applies levers sequentially (**Downgrade -> Prompt Caching -> Batch Pricing -> Confidence Routing -> Meterline +20%**) and validates the conservation invariant (`current - sum(levers) === optimised`) in automated tests.

3. **Zero-Dependency Runtime Validation, Neon HTTP SQL, and System Fonts**  
   Instead of bundling Zod, heavy charting libraries, or Google Fonts network calls, we wrote a lightweight strict validator (`src/lib/validation.ts`), inline SVG/CSS progress charts (`src/components/LeverChart.tsx`), and direct `fetch()` calls to Neon's `/sql` HTTPS proxy (`src/lib/neon-sql.ts`). This minimizes cold-start latency, passes offline builds, and protects mobile Lighthouse performance.

4. **Conservative Pricing Assumptions for DeepSeek V4 & Together AI**  
   DeepSeek consolidated its V4 API to two endpoints (`deepseek-v4-pro` and `deepseek-flash`) with a 50% off-peak UTC discount, while Together AI offers best-effort serverless prefix caching without an SLA and forbids stacking batch + caching. Rather than inventing fake third tiers or unguaranteed cache hits, we modeled DeepSeek's off-peak tier explicitly and excluded Together AI caching.

5. **PII Stripping at the Storage Boundary (`PublicReport` vs `StoredLeadRecord`)**  
   Public share links (`/r/[id]`) and dynamic Open Graph PNG cards (`/api/og/[id]`) read from `tokencut_reports`, which never stores `email`, `companyName`, `role`, or `spendBand`. Even if a user shares their link on Hacker News or X, zero personal or company identifiers can leak.

# Unit Economics (`UNIT_ECONOMICS.md`)

## Value of a Converted Customer to Meterline
TokenCut specifically qualifies **high-savings teams** (`>=$1,000/month` in identified waste). Assume the average converted Meterline customer currently spends **$8,000/month ($96,000/year)** across LLM APIs before optimization.

- **Customer Savings & Spend:** After applying workload optimizations (~35% reduction to $5,200/month) and Meterline's flat **20% committed-capacity discount** on list rates, the customer commits **$4,160/month ($49,920/year)** through Meterline.
- **Meterline Margin Assumptions:** Meterline procures bulk committed-use capacity at a ~32% wholesale discount and runs its routing gateway on thin compute overhead (~2% of volume), capturing a **10% net gross margin** on routed customer spend.
- **Annual Gross Profit per Customer:** `$49,920 * 10% = $4,992/year` (~$416/month gross profit).
- **Customer Lifetime Value (LTV):** Assuming a conservative **24-month average retention** (4.2% monthly logo churn as AI workloads grow alongside expansion):
  `LTV = $4,992 * 2 = $9,984` (~$10,000 gross profit per customer).

## Customer Acquisition Cost (CAC) by GTM Channel
TokenCut's variable compute/email cost per audit is negligible:
- Gemini 2.5 Flash intake (`~2,000` tokens): **~$0.002/audit** (hard-capped at `<=$5/day`)
- Resend transactional email + Neon storage: **<$0.001/report**

Fully loading founder/sales engineering time ($80/hr blended) across channels:
1. **Organic `Show HN` / Developer Newsletters:** 8 hours prep ($640) -> 180 reports -> 4 customers -> **~$160 CAC**.
2. **Personalized Founder Outbound Teardowns:** 15 minutes per tailored `/r/[id]` audit ($20/prospect) across 50 prospects -> 4 customers -> **~$250 CAC**.
3. **Viral `/r/[id]` OG Shares (Slack/X):** Zero marginal labor -> **~$15 CAC** (mostly variable API/hosting overhead).
4. **Meterline Live Telemetry Benchmark:** 6 hours/month data curation ($480) -> 3 customers/month -> **~$160 CAC**.

Blended CAC including ~30 min sales engineering call time per booked call (~$40/call): **~$350–$450 per closed customer**, yielding an **LTV:CAC ratio > 22:1** and payback in **< 1.5 months**.

## Required Funnel Conversion Rates
Starting from **1,000 completed cost reports** per cohort:
- **Report -> Saved Email Lead:** **18%** (`180` leads)
- **Saved Lead -> Qualified High-Savings (`>=$1k/mo`):** **25%** (`45` qualified leads)
- **Qualified Lead -> Meterline Call Booked:** **25%** (`11.25` calls)
- **Call Booked -> Paying Customer:** **30%** (`~3.4` customers; **0.34% end-to-end report-to-customer rate**)

At `$4,992` Year-1 gross profit per customer, `3.4` customers generate **$16,973 Year-1 gross profit** (~$33,945 LTV) against ~$1,500 total blended acquisition + sales-call cost—profitable even if end-to-end conversion drops by **10x** (to `0.035%`).

## Path to $1M ARR in 18 Months
Assuming Meterline counts **net platform revenue** (`$4,992/customer/yr` at `$4,160/mo` spend) toward ARR, **$1M ARR requires ~200 active customers** by Month 18 (or **~67 customers** if average customer spend is `$12,500/mo` post-discount).

For TokenCut alone to drive **200 customers in 18 months** (~11.1 customers/month average, ramping from 3/month in Q1 to 18/month by Month 18):
1. **Top-of-Funnel Scale:** At `0.34%` report-to-customer conversion, TokenCut needs **~3,260 completed reports/month** (~108/day) on average—achievable via developer-tool SEO, newsletter sponsorships once CAC is proven, and an embeddable pricing widget / GitHub Action scanner.
2. **Up-Market ACV Mix:** Capturing just **25 mid-market accounts** (`$15k/mo` routed spend = `$18k/yr` Meterline net revenue each = `$450k` ARR) cuts the required self-serve customer count nearly in half.
3. **Zero Churn Surprise:** Net dollar retention stays `>= 110%` as customers add new AI workflows after onboarding onto Meterline's gateway.

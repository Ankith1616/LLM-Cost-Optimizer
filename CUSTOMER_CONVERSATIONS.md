# Customer Conversations (`CUSTOMER_CONVERSATIONS.md`)

Notes from three conversations conducted within our personal network to understand current AI tool usage, how people monitor consumption, and which parts of TokenCut are most useful.

---

## 1. Mohanmmad Ibrahim
- **Name:** Mohanmmad Ibrahim
- **Role:** Software Engineer
- **Company / Context:** Personal network (family friend; individual user)
- **Approximate Monthly LLM Spend:** Personal Claude AI subscription (direct pay-per-token API spend not collected; does not track usage outside Claude's built-in limits)

**Direct Quotes:**
1. *"I mainly use Claude AI for my regular AI-related tasks."*
2. *"I generally check the usage limits and consumption directly within Claude. I don't use any separate website to track it."*
3. *"Model comparison sounds useful because different AI models have different capabilities, and it would be helpful to understand the alternatives before choosing one."*
4. *"The model comparison and savings report features seem useful because they provide a clearer picture of available alternatives and potential savings."*

**Most Surprising Finding:** Even as a practicing software engineer, he relies solely on his primary tool's built-in usage-limit indicator and had never used an external tool to monitor consumption or compare model alternatives side by side.

**What It Reinforced / Changed in TokenCut:** Highlighted the importance of keeping the **Top 3 Model Options** table (`src/components/ResultsView.tsx`) prominent right alongside each recommended switch, showing quality tiers and trade-offs rather than only listing prices.

---

## 2. Nandan Kishore
- **Name:** Nandan Kishore
- **Role:** AI Researcher
- **Company / Context:** Personal network (family friend; individual user)
- **Approximate Monthly LLM Spend:** Personal Claude AI subscription (direct API spend not collected; monitors consumption inside Claude only)

**Direct Quotes:**
1. *"I currently use Claude AI for my personal AI requirements."*
2. *"I check the available usage limits within Claude itself. I haven't used a separate platform for monitoring consumption."*
3. *"Yes, it would be interesting to compare different models because people use different AI tools depending on their needs."*
4. *"I found the model comparison and savings report interesting, especially the idea of seeing different options in one place."*

**Most Surprising Finding:** Despite working in AI research, he had not adopted any separate tracking platform and specifically valued seeing multiple providers and options consolidated in a single interface rather than checking vendor pages individually.

**What It Reinforced / Changed in TokenCut:** Reinforced surfacing all six providers (`OpenAI`, `Anthropic`, `Google`, `Mistral`, `DeepSeek`, and `Together AI`) together in Step 1 (`src/components/TokenCutApp.tsx`) and presenting a single centralized breakdown across workloads (`src/components/LeverChart.tsx`).

---

## 3. Remya Krishna
- **Name:** Remya Krishna
- **Role:** Faculty (College Professor)
- **Company / Context:** Academic faculty (individual user)
- **Approximate Monthly LLM Spend:** Personal ChatGPT Plus subscription (direct API spend not collected; monitors limits inside ChatGPT)

**Direct Quotes:**
1. *"I mainly use ChatGPT Plus for everyday tasks and other personal requirements."*
2. *"I generally check the available usage limits directly within ChatGPT rather than using an external tracking website."*
3. *"It would be useful to understand how different AI models compare, especially when there are multiple options available."*
4. *"The savings report and model comparison features are interesting because they make it easier to understand the available choices."*

**Most Surprising Finding:** All three interviewees exhibited the exact same monitoring habit—checking built-in plan limits inside ChatGPT or Claude—meaning any standalone tool must earn attention through clear, immediately understandable comparisons and savings reports.

**What It Reinforced / Changed in TokenCut:** Reinforced prioritizing clear visual hierarchy and plain-English entry (`01 Describe Workload` -> `02 Review & Tune` -> `03 Savings Audit`) plus easy-to-share structured report pages (`/r/[id]`) that remain understandable without deep billing expertise.

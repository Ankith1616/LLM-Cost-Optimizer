# Pricing Sources

All prices below are in USD per 1 million tokens and reflect standard list rates verified on **2026-12-17**. Batch pricing discounts and prompt caching rules reflect each provider's published documentation.

## OpenAI
- GPT-6.3 Astra (Flagship): input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- GPT-6.2 Sol (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- GPT-6 Luna (Smallest): input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-17
- Prompt caching (GPT-6.3 Astra): write (30m) $10.00 / read $0.40 per 1M tokens (min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-17
- Prompt caching (GPT-6.2 Sol): write (30m) $2.50 / read $0.10 per 1M tokens (min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-17
- Prompt caching (GPT-6 Luna): write (30m) $0.125 / read $0.01 per 1M tokens (min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-17
- Batch API: 50% off standard input and output rates (24h window) — https://openai.com/api/pricing/ — checked 2026-12-17

## Anthropic
- Claude Opus 5.5 (Flagship): input $4.00 / output $20.00 per 1M tokens — https://docs.claude.com/en/docs/about-claude/pricing — checked 2026-12-17
- Claude Sonnet 5.5 (Mid-tier): input $2.00 / output $10.00 per 1M tokens — https://docs.claude.com/en/docs/about-claude/pricing — checked 2026-12-17
- Claude Haiku 5.5 (Smallest, <=100K context): input $0.10 / output $0.50 per 1M tokens — https://docs.claude.com/en/docs/about-claude/pricing — checked 2026-12-17
- Prompt caching (Claude Opus 5.5): write (5m, 1.25x) $5.00 / read (0.05x) $0.20 per 1M tokens — https://docs.claude.com/en/docs/about-claude/pricing — checked 2026-12-17
- Prompt caching (Claude Sonnet 5.5): write (5m, 1.25x) $2.50 / read (0.05x) $0.10 per 1M tokens — https://docs.claude.com/en/docs/about-claude/pricing — checked 2026-12-17
- Prompt caching (Claude Haiku 5.5): write (5m, 1.25x) $0.125 / read (0.10x) $0.01 per 1M tokens — https://docs.claude.com/en/docs/about-claude/pricing — checked 2026-12-17
- Batch API: 50% off standard input, output, and cache rates (stacks with prompt caching) — https://docs.claude.com/en/docs/about-claude/pricing — checked 2026-12-17

## Google (Gemini)
- Gemini 4 Carbon (Flagship): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/pricing — checked 2026-12-17
- Gemini 4 Hydrogen (Mid-tier): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/pricing — checked 2026-12-17
- Gemini 2.5 Flash-Lite (Smallest): input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/pricing — checked 2026-12-17
- Prompt caching (Gemini 4 Carbon, implicit): write $0.00 / read $0.20 per 1M tokens (95% discount, min 4,096 tokens) — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-17
- Prompt caching (Gemini 4 Hydrogen, implicit): write $0.00 / read $0.075 per 1M tokens (95% discount, min 4,096 tokens) — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-17
- Prompt caching (Gemini 2.5 Flash-Lite, implicit): write $0.00 / read $0.01 per 1M tokens (90% discount, min 2,048 tokens) — https://ai.google.dev/gemini-api/docs/caching — checked 2026-12-17
- Batch API: 50% off standard input and output rates (24h window) — https://ai.google.dev/pricing — checked 2026-12-17

## Mistral AI
- Mistral Large 4 (Flagship): input $1.36 / output $4.18 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- Mistral Large 3 (Mid-tier): input $0.50 / output $1.50 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- Ministral 3 3B (Smallest): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-17
- Prompt caching (Mistral Large 4): write $0.00 / read $0.14 per 1M tokens (90% discount, 64-token blocks) — https://docs.mistral.ai/ — checked 2026-12-17
- Prompt caching (Mistral Large 3): write $0.00 / read $0.05 per 1M tokens (90% discount, 64-token blocks) — https://docs.mistral.ai/ — checked 2026-12-17
- Prompt caching (Ministral 3 3B): write $0.00 / read $0.01 per 1M tokens (90% discount, 64-token blocks) — https://docs.mistral.ai/ — checked 2026-12-17
- Batch API: 50% off standard input and output rates (24h window) — https://mistral.ai/pricing — checked 2026-12-17

## DeepSeek
- DeepSeek V4 Pro (`deepseek-v4-pro`, Flagship Peak): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- DeepSeek V4 Pro Off-Peak (`deepseek-v4-pro`, Off-Peak 50% tier): input $0.66 / output $1.98 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- DeepSeek V4.1 Flash (`deepseek-flash`, Smallest Peak): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Prompt caching (DeepSeek V4 Pro): write $0.00 (automatic disk cache) / read $0.044 Peak ($0.022 Off-Peak) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Prompt caching (DeepSeek V4.1 Flash): write $0.00 (automatic disk cache) / read $0.006 Peak ($0.003 Off-Peak) per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Async / Off-Peak discount: 50% off peak rates during off-peak UTC hours and weekends (16:00–01:00 UTC + weekends), modeled as DeepSeek's 24h deferrable batch equivalent — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17

## Together AI (Hosted Open-Weight Llama)
- Llama 3.1 405B Instruct Turbo (Flagship): input $3.50 / output $3.50 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-17
- Llama 4 Maverick (Mid-tier): input $0.27 / output $0.85 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-17
- Llama 3.2 3B Instruct (Smallest): input $0.06 / output $0.06 per 1M tokens — https://www.together.ai/pricing — checked 2026-12-17
- Prompt caching: best-effort automatic prefix caching on select serverless endpoints without guaranteed SLA; modeled conservatively as unsupported (`null`) for deterministic savings estimates — https://docs.together.ai/docs/prompt-caching — checked 2026-12-17
- Batch API: 50% off serverless token rates on eligible models (24h window); does not stack with prompt caching — https://www.together.ai/pricing — checked 2026-12-17

## Meterline Committed Capacity (Assignment Assumption)
- Flat 20% discount on published list prices after workload optimization levers, as specified in the Meterline assignment brief.

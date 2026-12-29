# @ufriends/sdk — Official Node.js & TypeScript SDK

[![Docs](https://img.shields.io/badge/docs-ufriends.com.ng-004687)](https://www.ufriends.com.ng/docs)
[![OpenAPI 3.1](https://img.shields.io/badge/OpenAPI-3.1.0-1E90FF)](https://www.ufriends.com.ng/openapi.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](./LICENSE)

Official, zero-dependency TypeScript & Node.js SDK covering **all 33 endpoints** of the [Ufriends Developer API v1](https://www.ufriends.com.ng/docs): cheap MTN/Airtel/Glo/9mobile data, airtime, electricity, cable TV, WAEC/NECO/JAMB PINs, official NIN & BVN verification/slips, manual identity modifications, bulk VTU jobs, virtual accounts, and HMAC-SHA256 webhooks.

## Features

- **Zero runtime dependencies** (uses Node 18+ native `fetch`, `FormData`, and `crypto`).
- **100% 33-endpoint parity** including PDF slip downloads (`Uint8Array`), multipart ID uploads, and bulk CSV jobs.
- **Auto-idempotency**: automatically attaches a UUID v4 `idempotencyKey` on every purchase/write call.
- **Smart retries**: exponential backoff on `429` / `502` / `503` / `504`.
- **Scoped & spend-capped key errors**: typed `UfriendsApiError` with `.isScopeError` (`4034`) and `.isSpendLimitError` (`4035`).
- **AI Agent Tooling (`@ufriends/sdk/ai-tools`)**: drop-in tool schemas + sandbox-safe executors for Vercel AI SDK, OpenAI, and Gemini agents.

## Installation

```bash
npm install @ufriends/sdk
```

## Quick Start (Sandbox-First)

```ts
import { UfriendsClient } from '@ufriends/sdk';

const ufriends = new UfriendsClient(process.env.UFRIENDS_API_KEY!); // sk_test_... or sk_live_sc_...

// 1. Fetch wholesale data plans
const { services } = await ufriends.services.list('data');

// 2. Purchase data (UUID idempotencyKey added automatically)
const order = await ufriends.services.purchase({
  serviceId: services[0].id,
  recipient: '08031234567',
  amount: services[0].price,
});

console.log(order.reference, order.status);
```

## Webhook Verification (Constant-Time HMAC-SHA256)

```ts
import { verifyAndParseWebhook } from '@ufriends/sdk';

const event = verifyAndParseWebhook(
  rawBodyString,
  req.headers['x-ufriends-signature'] as string,
  process.env.UFRIENDS_WEBHOOK_SECRET!
);
```

## AI Agent Tools (`@ufriends/sdk/ai-tools`)

```ts
import { UfriendsClient } from '@ufriends/sdk';
import { createUfriendsAiTools, toOpenAiToolSchemas } from '@ufriends/sdk/ai-tools';

const client = new UfriendsClient(process.env.UFRIENDS_API_KEY!);
const tools = createUfriendsAiTools(client); // refuses sk_live_ writes unless allowLiveWrites: true
const openAiTools = toOpenAiToolSchemas(tools);
```

## Documentation & MCP Server

- Docs: https://www.ufriends.com.ng/docs
- AI & Coding Agents Guide: https://www.ufriends.com.ng/docs/ai-integration
- Official MCP Server: `npx -y @ufriends/mcp` or `https://www.ufriends.com.ng/mcp`

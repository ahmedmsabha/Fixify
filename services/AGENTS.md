# AGENTS.md — FIXIFY Node.js Services

This file is the working contract for the TypeScript service in `services/`. Follow it for every change.

## Purpose

FIXIFY is a Gulf residential-compound maintenance platform. This Node.js 20 process is **developer 2** (microservices layer). It owns:

1. WhatsApp bot (open ticket + status inquiry)
2. Ticket photo uploads (`before_image` / `after_image`)
3. FCM push via Firebase Admin SDK

Laravel 11 is the core API and the **only** writer to MySQL.

## Hard rules

- **Never connect to MySQL.** No Prisma, Knex, raw SQL, or shared `.env` DB credentials in this service.
- **Never duplicate business rules.** Duplicate-ticket prevention, ticket numbers (`FIX-2026-0001`), technician cap (max 3 active), and RBAC live in Laravel.
- **Sanctum tokens are opaque.** They are not JWTs. Forward `Authorization: Bearer` to Laravel and trust its answer.
- **Do not invent ticket statuses or roles.** Use the canonical enums below.
- **Adapters stay swappable.** Storage, WhatsApp, and FCM go through interfaces. Default local/mock adapters for development.
- TypeScript, ESLint, Prettier. No `any` unless a vendor type forces it.
- Keep modules independent: a notification change must not require WhatsApp or upload changes.

## Architecture

```
Flutter  --tickets/auth-->  Laravel 11  --> MySQL
Flutter  --photos-------->  Uploads module --> Laravel PATCH image URLs
Laravel  --notify-------->  FCM module --> Firebase
WhatsApp --webhook------->  Bot module --> Laravel internal ticket APIs
```

One Fastify process, three modules under `src/modules/`. Split into separate deployables later if needed.

## Canonical domain

Roles: `admin` | `technician` | `resident`

Ticket status: `pending` | `assigned` | `in_progress` | `completed` | `cancelled`

Arabic labels for the bot:

- `pending` = جديد
- `assigned` = تم التعيين
- `in_progress` = قيد التنفيذ
- `completed` = منجز
- `cancelled` = ملغي

`created_via`: `app` | `whatsapp`

MVP assignment usually jumps `pending` → `in_progress`. The bot must still handle `assigned`.

## Laravel contracts

Base URL: `LARAVEL_BASE_URL`. Service header: `X-Service-Key: SERVICE_KEY`.

### Bot / lookups (service key)

- `GET /api/internal/residents/by-phone?phone=` → `{ id, user_id, name, unit }` or `404`
- `GET /api/internal/fault-types` → active categories `{ id, name, description, is_active }[]`
- `POST /api/internal/tickets` body `{ resident_id, fault_type_id, description, created_via: "whatsapp" }` → `{ id, ticket_number, status }`
  - Duplicate active ticket: `409` with `{ code: "duplicate_ticket", message }`
- `GET /api/internal/tickets/:ticketNumber?resident_id=` → `{ id, ticket_number, status, fault_type_name }`

### Uploads

- `GET /api/internal/tickets/:id/can-upload` with the **user's** Sanctum Bearer (and service key) → `{ allowed, kind: "before"|"after"|"resident_optional" }`
- `PATCH /api/internal/tickets/:id/images` → `{ before_image?, after_image? }` public URLs

### FCM (Laravel calls this service)

`POST /internal/notify` with `X-Service-Key`:

```json
{
  "event": "ticket.created | ticket.assigned | ticket.completed",
  "tokens": ["fcm-token"],
  "title": "...",
  "body": "...",
  "data": { "ticket_number": "FIX-2026-0001", "status": "in_progress" }
}
```

Ask the Laravel developer to store FCM tokens (`device_tokens` or `users.fcm_token`) and to keep `users.phone` unique and E.164 (`+966...`).

## This service's HTTP API

- `GET /health`
- `POST /uploads/tickets/:ticketId/before|after` — multipart field `file`; Sanctum Bearer; jpeg/png/webp; max 5MB
- `GET /files/:ticketId/:filename`
- `POST /internal/notify` — service key
- `GET /webhooks/whatsapp` — Meta `hub.verify_token` / `hub.challenge`
- `POST /webhooks/whatsapp` — HMAC-SHA256 `X-Hub-Signature-256` when `WHATSAPP_PROVIDER=meta`

## WhatsApp bot

Triggers (Arabic + English):

- `عطل` / `Fault` → list fault types from Laravel → description (or `تخطي` / `skip`) → create ticket → reply with `ticket_number`
- `حالة <number>` / `Status <number>` → current Arabic status
- Unregistered phone → rejection, never create a ticket
- Duplicate active fault → Laravel `409` mapped to the Arabic duplicate message
- `الغاء` / `cancel` resets the in-memory session

Conversation state is an in-memory FSM with TTL (`SESSION_TTL_MS`). Redis can replace `MemorySessionStore` later without changing the bot.

Webhook signature verification is **required** in `meta` mode.

## Notifications

This module sends exactly what Laravel asks. Do not look up users or compose business copy here unless Laravel omitted title/body (it should not). Delivery target: under 10 seconds.

## Layout

```
src/app.ts                 Fastify factory (use this in tests)
src/config/env.ts          Zod-validated environment
src/clients/laravel.ts     Typed Laravel HTTP client
src/modules/uploads/       Photos
src/modules/notifications/ FCM
src/modules/whatsapp/      Webhook + FSM + bot
src/adapters/              storage / whatsapp / fcm (real + mock)
```

## Environment

See `.env.example`. Important switches:

- `WHATSAPP_PROVIDER=mock|meta`
- `FCM_PROVIDER=mock|firebase`
- `SERVICE_KEY` shared with Laravel (min 16 chars)

## Commands

```bash
npm run dev
npm test
npm run lint
npm run build
```

## What belongs to Laravel (do not build here)

Migrations, Sanctum login, admin dashboard, Excel export, assignment rules, Flutter UI, payments, ratings.

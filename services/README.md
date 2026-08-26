# FIXIFY Node.js Services

TypeScript service for FIXIFY: WhatsApp bot, `before_image` / `after_image` uploads, and FCM push.

Laravel 11 owns users, tickets, RBAC, and MySQL. This process **never writes to the database**.

## Setup

```bash
cd services
cp .env.example .env
npm install
npm run dev
```

Health check: `GET http://localhost:3001/health`

Default providers are mocks (`WHATSAPP_PROVIDER=mock`, `FCM_PROVIDER=mock`) so you can demo without Meta or Firebase accounts.

## Scripts

- `npm run dev` — watch mode
- `npm test` — Vitest
- `npm run lint` — ESLint
- `npm run build` — compile to `dist/`

## Endpoints

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| GET | `/health` | none | Liveness |
| POST | `/uploads/tickets/:ticketId/before` | Sanctum Bearer | Resident/technician before photo |
| POST | `/uploads/tickets/:ticketId/after` | Sanctum Bearer | Technician after photo |
| GET | `/files/*` | none | Serve stored images |
| POST | `/internal/notify` | `X-Service-Key` | Laravel → FCM |
| GET | `/webhooks/whatsapp` | verify token | Meta webhook verification |
| POST | `/webhooks/whatsapp` | Meta signature in `meta` mode | Incoming WhatsApp |

See [AGENTS.md](./AGENTS.md) for architecture, Laravel contracts, bot commands, and coding rules.

# QA local · Tarjetas regalo / Lector QR (backoffice)

## Arranque
1. Backend (8080) contra la BD local de `backend/.env`:
   `cd backend && set -a && . ./.env && set +a && PORT=8080 SKIP_MIGRATIONS=1 go run ./cmd/server`
   - `SKIP_MIGRATIONS=1`: la BD local no aplica la migración 065 (FK de pos_visits); las tablas de tarjetas ya existen.
   - Seed demo: `backend/scripts/gift_cards_demo_seed.sql` (restaurant_id=1).
2. Backoffice: `cd backoffice && PORT=3002 bun --env-file .env.local server/index.ts` → https://localhost:3002
   (3001 si está libre; el certificado de `.tls/` es autofirmado: aceptar el aviso).

## Usuario QA (bo_session)
- `bash backoffice/scripts/qa-gift-cards-session.sh` crea `qa-giftcards@local.test` / `QaGift2026!` (admin de restaurant 1) e imprime un token.
- El login por formulario falla en la BD local («Error leyendo version de app»: esquema antiguo). Usar la cookie:
  abrir https://localhost:3002/login y en la consola: `document.cookie = "bo_session=<token>; path=/; secure; samesite=lax"`, luego ir a /app/tarjetas-regalo.
- Si la sesión da «Error validating session»: falta `bo_user_restaurants.app_version` (migración 111):
  `ALTER TABLE bo_user_restaurants ADD COLUMN IF NOT EXISTS app_version VARCHAR(8) NOT NULL DEFAULT '0.1' AFTER role;`

## Datos demo
- QR disponible: /app/lector-qr/01936f00-0000-7000-8000-000000000004 (VC-DEMO-0004)
- Usado: …0001 · Caducado: …0003 · Compra: #TR-000001
- Tras probar un canje, restaurar desde la ficha (/app/tarjetas-regalo/tarjeta/VC-DEMO-0004 → «Revertir canje (admin)»).

## Notas
- `/api/admin/stripe/connect/status` falla en local (sin tabla restaurant_stripe_connect / vault): el módulo no se bloquea y se oculta el banner de Stripe; el gating real lo aplica el backend.

#!/usr/bin/env bash
# QA local Tarjetas Regalo: crea (o reutiliza) el admin QA y emite un bo_session válido 30 días.
# Uso: bash backoffice/scripts/qa-gift-cards-session.sh   → imprime el token de la cookie bo_session.
# Requiere backend/.env (DB_HOST/DB_USER/DB_PASSWORD/DB_NAME) y el cliente mysql/mariadb.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
set -a; . "$ROOT/backend/.env"; set +a
EMAIL="qa-giftcards@local.test"
PASS="${QA_PASSWORD:-QaGift2026!}"
HASH=$(python3 -c "import bcrypt,sys;print(bcrypt.hashpw(sys.argv[1].encode(),bcrypt.gensalt(10)).decode())" "$PASS")
TOKEN="qa-giftcards-$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
SHA=$(printf %s "$TOKEN" | sha256sum | cut -d' ' -f1)
mysql -h"$DB_HOST" -u"$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" 2>/dev/null <<SQL
INSERT INTO bo_users (email, username, name, password_hash) VALUES ('$EMAIL', 'qa-giftcards', 'QA Tarjetas', '$HASH')
  ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash);
INSERT IGNORE INTO bo_user_restaurants (user_id, restaurant_id, role) SELECT id, 1, 'admin' FROM bo_users WHERE email = '$EMAIL';
INSERT INTO bo_sessions (token_sha256, user_id, active_restaurant_id, expires_at)
  SELECT '$SHA', id, 1, NOW() + INTERVAL 30 DAY FROM bo_users WHERE email = '$EMAIL';
SQL
echo "$TOKEN"

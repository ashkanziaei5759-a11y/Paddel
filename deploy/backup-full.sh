#!/usr/bin/env bash
# ==============================================================================
# Persian Padel - Full System Backup (اپشن خودکار: بک‌آپ هفتگی از کل سیستم)
# پشتیبان‌گیری کامل از پایگاه‌داده، تنظیمات، رسانه‌ها و اطلاعات کلاب
# ==============================================================================
set -euo pipefail

INSTALL_DIR="${INSTALL_DIR:-/var/www/persianpadel}"
BACKUP_DIR="${INSTALL_DIR}/backups"
KEEP_COUNT="${KEEP_COUNT:-8}" # نگهداری ۸ نسخه هفتگی اخیر (۲ ماه)
DATE_STAMP="$(date +%Y-%m-%d_%H%M%S)"
ARCHIVE_NAME="persianpadel_backup_FULL_${DATE_STAMP}.tar.gz"

mkdir -p "$BACKUP_DIR"
TMP_DIR="$(mktemp -d -t padel-backup-XXXXXX)"

cleanup() {
    rm -rf "$TMP_DIR"
}
trap cleanup EXIT

echo "[INFO] [$(date '+%Y-%m-%d %H:%M:%S')] Starting full backup: $ARCHIVE_NAME"

# ۱. استخراج اطلاعات اتصال به پایگاه داده از .env
ENV_FILE="${INSTALL_DIR}/.env"
if [ ! -f "$ENV_FILE" ]; then
    echo "[ERROR] .env file not found at $ENV_FILE"
    exit 1
fi

DATABASE_URL=$(grep -E '^DATABASE_URL=' "$ENV_FILE" | sed -E 's/^DATABASE_URL=["'\'']?([^"'\'']+)["'\'']?/\1/' || true)
if [ -z "$DATABASE_URL" ]; then
    echo "[ERROR] DATABASE_URL not found in .env"
    exit 1
fi

# ۲. استخراج کاربر، پسورد، هاست، پورت و نام دیتابیس
PROTO="$(echo "$DATABASE_URL" | sed -e's,^\(.*://\).*,\1,g')"
URL_NO_PROTO="${DATABASE_URL#$PROTO}"
USER_PASS="$(echo "$URL_NO_PROTO" | grep @ | cut -d@ -f1 || true)"
DB_USER="$(echo "$USER_PASS" | cut -d: -f1)"
DB_PASS="$(echo "$USER_PASS" | cut -d: -f2)"
HOST_PORT_DB="$(echo "$URL_NO_PROTO" | sed -e 's/.*@//')"
DB_HOST="$(echo "$HOST_PORT_DB" | cut -d/ -f1 | cut -d: -f1)"
DB_PORT="$(echo "$HOST_PORT_DB" | cut -d/ -f1 | sed -e 's/.*://')"
if [ "$DB_PORT" = "$DB_HOST" ]; then DB_PORT="5432"; fi
DB_NAME="$(echo "$HOST_PORT_DB" | cut -d/ -f2 | cut -d? -f1)"

DB_DUMP_FILE="${TMP_DIR}/database_custom.dump"
DB_SQL_FILE="${TMP_DIR}/database_plain.sql"

export PGPASSWORD="$DB_PASS"

echo "[INFO] Dumping PostgreSQL database '$DB_NAME' from $DB_HOST:$DB_PORT..."
# دیتابیس شامل تمام جداول، کاربران، کیف‌پول‌ها، رزروها، تورنومنت‌ها و دیتای باینری تصاویر است
pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -Fc -f "$DB_DUMP_FILE"
pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" --clean --if-exists -f "$DB_SQL_FILE" || true

unset PGPASSWORD

# ۳. کپی فایل‌های پیکربندی و رسانه‌های عمومی
cp "$ENV_FILE" "${TMP_DIR}/.env.backup"

if [ -d "${INSTALL_DIR}/public/brand" ]; then
    mkdir -p "${TMP_DIR}/public"
    cp -r "${INSTALL_DIR}/public/brand" "${TMP_DIR}/public/"
fi

if [ -d "${INSTALL_DIR}/public/images" ]; then
    mkdir -p "${TMP_DIR}/public"
    cp -r "${INSTALL_DIR}/public/images" "${TMP_DIR}/public/"
fi

# ۴. متادیتای سیستم
cat <<EOF > "${TMP_DIR}/backup_manifest.json"
{
  "system": "Persian Padel Management System",
  "backupType": "FULL",
  "createdAt": "$(date -u +"%Y-%m-%dT%H:%M:%SZ")",
  "archiveName": "$ARCHIVE_NAME",
  "database": "$DB_NAME",
  "host": "$DB_HOST"
}
EOF

# ۵. فشرده‌سازی نهایی
ARCHIVE_PATH="${BACKUP_DIR}/${ARCHIVE_NAME}"
tar -czf "$ARCHIVE_PATH" -C "$TMP_DIR" .

BACKUP_SIZE=$(stat -c%s "$ARCHIVE_PATH" 2>/dev/null || stat -f%z "$ARCHIVE_PATH")
echo "[OK] [$(date '+%Y-%m-%d %H:%M:%S')] Backup created: $ARCHIVE_NAME ($BACKUP_SIZE bytes)"

# ۶. پاکسازی خودکار نسخه‌های قدیمی‌تر از KEEP_COUNT
cd "$BACKUP_DIR"
ls -1t persianpadel_backup_FULL_*.tar.gz 2>/dev/null | tail -n +"$((KEEP_COUNT + 1))" | xargs -r rm -f

# ۷. به‌روزرسانی وضعیت در پایگاه‌داده (اگر اسکریپت ریکورد موجود باشد)
RECORD_SCRIPT="${INSTALL_DIR}/deploy/record-backup.js"
if [ -f "$RECORD_SCRIPT" ]; then
    node "$RECORD_SCRIPT" "$ARCHIVE_NAME" "$BACKUP_SIZE" "SUCCESS" || true
fi

echo "[INFO] Full system backup completed successfully."

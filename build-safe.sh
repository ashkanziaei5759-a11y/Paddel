#!/bin/bash
set -e
cd /var/www/persianpadel

echo "1. Archiving current static assets..."
mkdir -p /var/www/persianpadel/.next_static_archive
if [ -d ".next/static" ]; then
    cp -rn .next/static/* /var/www/persianpadel/.next_static_archive/ 2>/dev/null || true
fi

echo "2. Generating Prisma client..."
npx prisma generate

echo "3. Building Next.js..."
npm run build

echo "4. Restoring static assets archive (keeping previous CSS and chunk hashes alive)..."
if [ -d "/var/www/persianpadel/.next_static_archive" ]; then
    cp -rn /var/www/persianpadel/.next_static_archive/* .next/static/ 2>/dev/null || true
fi

echo "5. Reloading PM2..."
pm2 reload persianpadel

echo "6. Testing Nginx..."
nginx -t && systemctl reload nginx

echo "Safe Build and Deployment successfully completed!"

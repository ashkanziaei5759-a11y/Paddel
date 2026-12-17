BEGIN;

ALTER TABLE "wallets"
  ALTER COLUMN "maxNegativeBalance" SET DEFAULT 0;

UPDATE "wallets" AS wallet
SET "maxNegativeBalance" = 0, "updatedAt" = CURRENT_TIMESTAMP
WHERE wallet."maxNegativeBalance" = 100000000
  AND NOT EXISTS (
    SELECT 1
    FROM "audit_logs" AS audit
    WHERE audit."entityType" = 'User'
      AND audit."entityId" = wallet."userId"
      AND audit.action = 'ADMIN_UPDATE_USER'
      AND audit."after" ? 'maxNegativeBalanceRial'
  );

COMMIT;

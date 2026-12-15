#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

echo "== V10 browser-native narration preview contracts =="
node qa/v10/narration-preview-contract.js

echo "== Canonical preview distribution parity =="
ASSEMBLED="$(mktemp)"
python3 tools/assemble-v6-s1.py --output "$ASSEMBLED"
cmp "$ASSEMBLED" dist/index.html
rm -f "$ASSEMBLED"

php -r '
if (PHP_VERSION_ID < 80100) {
    fwrite(STDERR, "PHP 8.1+ required.\n");
    exit(1);
}
if (!in_array("sqlite", PDO::getAvailableDrivers(), true)) {
    fwrite(STDERR, "pdo_sqlite required for isolated local QA.\n");
    exit(1);
}
'

PHP_FILES=(
  api/v9/index.php
  api/v9/persistence.php
  server/v9/AuthMembership.php
  server/v9/Database.php
  server/v9/persistence/PersistenceStore.php
  backend/v9/QuotaPolicy.php
  backend/v9/QuotaService.php
  qa/v9/auth-membership.test.php
  qa/v9/persistence/persistence-store.test.php
  qa/v9/persistence/persistence-auth-quota.integration.test.php
  qa/v9/persistence/mysql-integration.test.php
  qa/v9/persistence/http-integration.test.php
)
for file in "${PHP_FILES[@]}"; do
  php -l "$file"
done

echo "== V9 auth/session contracts =="
php qa/v9/server-config.test.php
php qa/v9/database-config.test.php
php qa/v9/database-disabled.test.php
php qa/v9/auth-membership.test.php

echo "== V9 persistence and character quota contracts =="
php qa/v9/persistence/persistence-store.test.php
php qa/v9/persistence/persistence-auth-quota.integration.test.php

echo "== V9 quota policy contracts (character/style policy only) =="
php backend/v9/tests/quota_policy_test.php

echo "== Verify production feature gates remain OFF =="
php -r '
define("FRAMECRAFT_V9_SERVER_BOOTSTRAP", true);
require "server/v9/provider-config.php";
if (
    FRAMECRAFT_V9_BACKEND_ENABLED !== false ||
    FRAMECRAFT_V9_PAID_API_ENABLED !== false ||
    FRAMECRAFT_V9_PROVIDER_ENABLED !== false ||
    framecraftV9ProviderApiKey() !== null
) {
    fwrite(STDERR, "A V9 production feature gate is not OFF.\n");
    exit(1);
}
echo "backend=OFF paid_api=OFF provider=OFF\n";
'

if [[ "${FC_TEST_DB_DISPOSABLE:-0}" == "1" ]]; then
  echo "== Disposable loopback MySQL integration =="
  php -r '
  $drivers = PDO::getAvailableDrivers();
  if (
      !in_array("mysql", $drivers, true) ||
      !function_exists("pcntl_fork") ||
      !function_exists("pcntl_waitpid")
  ) {
      fwrite(STDERR, "pdo_mysql and pcntl are required for disposable MySQL integration.\n");
      exit(1);
  }
  '
  php qa/v9/persistence/mysql-integration.test.php
  php qa/v9/persistence/http-integration.test.php
else
  echo "SKIP: MySQL/HTTP integration requires FC_TEST_DB_DISPOSABLE=1 and the exact disposable 127.0.0.1:3306/framecraft_test target."
fi

echo "V10 release smoke contracts completed. This is isolated QA evidence, not hosting or release certification."

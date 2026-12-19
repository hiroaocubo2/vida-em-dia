#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
PHP_BIN="${PHP_BIN:-php}"
mkdir -p storage
chmod 700 storage
"$PHP_BIN" bin/migrate.php
"$PHP_BIN" bin/seed.php
exec "$PHP_BIN" -S 127.0.0.1:8787 -t public

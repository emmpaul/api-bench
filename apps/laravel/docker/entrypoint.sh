#!/bin/sh
set -eu

recovery_connections=0
if [ "$CHECKOUT_MODE" = hold ]; then
    recovery_connections=1
fi
export FPM_WORKERS="${FPM_WORKERS:-$((CORE_DB_POOL - recovery_connections))}"

rm -f /tmp/php-fpm.sock
echo "listen $PORT;" > /tmp/nginx-listen.conf
php artisan config:cache --quiet

exec supervisord -c /etc/supervisor/supervisord.conf

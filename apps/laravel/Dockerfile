FROM php:8.5-fpm-trixie AS base

RUN curl -fsSLo /tmp/microsoft.deb https://packages.microsoft.com/config/debian/13/packages-microsoft-prod.deb \
    && dpkg -i /tmp/microsoft.deb \
    && rm /tmp/microsoft.deb \
    && apt-get update \
    && ACCEPT_EULA=Y apt-get install -y --no-install-recommends msodbcsql18 nginx supervisor unixodbc-dev \
    && pecl install apcu-5.1.28 pdo_sqlsrv-5.13.3 \
    && docker-php-ext-enable apcu pdo_sqlsrv \
    && docker-php-ext-install bcmath pcntl \
    && rm -rf /var/lib/apt/lists/* /tmp/pear

FROM base AS vendor

RUN apt-get update && apt-get install -y --no-install-recommends unzip
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --no-interaction
COPY . .
RUN composer dump-autoload --no-dev --classmap-authoritative

FROM base

RUN printf '[ODBC]\nPooling=Yes\n' >> /etc/odbcinst.ini \
    && sed -i '/^\[ODBC Driver 18 for SQL Server\]/a CPTimeout=3600' /etc/odbcinst.ini \
    && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && rm /usr/local/etc/php-fpm.d/*
COPY docker/php.ini $PHP_INI_DIR/conf.d/zz-app.ini
COPY docker/php-fpm.conf /usr/local/etc/php-fpm.conf
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY docker/supervisord.conf /etc/supervisor/supervisord.conf
COPY docker/entrypoint.sh /usr/local/bin/app-entrypoint

WORKDIR /app
COPY --from=vendor --chown=www-data:www-data /app ./
USER www-data
RUN php artisan route:cache && php artisan event:cache

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    LOG_LEVEL=warning
EXPOSE 5007
STOPSIGNAL SIGTERM
ENTRYPOINT ["app-entrypoint"]

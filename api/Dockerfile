# syntax=docker/dockerfile:1
# Laravel on FrankenPHP (Caddy + PHP in one binary). One image, three roles:
# web server (default), queue worker and scheduler (see deploy/compose.yml).
FROM dunglas/frankenphp:1-php8.4-bookworm

RUN install-php-extensions pdo_mysql gd intl zip bcmath opcache pcntl
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    COMPOSER_ALLOW_SUPERUSER=1

WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-scripts --no-autoloader --prefer-dist --no-interaction --no-progress

COPY . .
RUN composer dump-autoload --optimize --no-dev \
    && php artisan package:discover --ansi \
    && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && printf "upload_max_filesize=4M\npost_max_size=8M\nexpose_php=Off\nopcache.validate_timestamps=0\nmemory_limit=256M\n" > "$PHP_INI_DIR/conf.d/app.ini"

# Run as an unprivileged user (port 8850 needs no capability).
RUN useradd --uid 10001 --create-home app \
    && setcap -r /usr/local/bin/frankenphp \
    && mkdir -p storage/app/private storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && mkdir -p /data/caddy /config/caddy \
    && chown -R app:app storage bootstrap/cache /data/caddy /config/caddy
USER app

EXPOSE 8850
ENTRYPOINT ["/app/docker/entrypoint.sh"]
CMD ["frankenphp", "run", "--config", "/app/docker/Caddyfile"]

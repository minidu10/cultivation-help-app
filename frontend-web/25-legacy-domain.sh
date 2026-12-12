#!/bin/sh
# Run by the nginx image's entrypoint after it renders the templates.
# Enables the old-domain server block (legacy-domain.conf.in) only when
# LEGACY_DOMAIN is set and its certificate is present; otherwise nginx starts
# without it rather than failing on a missing certificate.
set -eu

conf=/etc/nginx/conf.d/legacy-domain.conf
rm -f "$conf"

[ -n "${LEGACY_DOMAIN:-}" ] || exit 0

if [ ! -f "/etc/letsencrypt/live/${LEGACY_DOMAIN}/fullchain.pem" ]; then
    echo "$0: no certificate for ${LEGACY_DOMAIN}, not serving it" >&2
    exit 0
fi

sed -e "s/__LEGACY_DOMAIN__/${LEGACY_DOMAIN}/g" -e "s/__DOMAIN__/${DOMAIN}/g" \
    /etc/nginx/legacy-domain.conf.in > "$conf"
echo "$0: also serving ${LEGACY_DOMAIN} (API only, rest redirects to ${DOMAIN})"

#!/bin/sh
# Make the secrets that this machine makes for itself, and empty places for those that others give.
# What is already there is never touched.
set -eu
cd "$(dirname "$0")"
umask 077
mkdir -p secrets copies
if [ ! -s secrets/database_password ]; then
  head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' > secrets/database_password
  printf 'postgres://sutna:%s@db:5432/sutna' "$(cat secrets/database_password)" > secrets/database_url
fi
for given in entra_secret push_private; do
  [ -e "secrets/$given" ] || : > "secrets/$given"
done
# The server reads them as the user it runs as, who is not the one who made them.
chmod 0444 secrets/*
chmod 0711 secrets
[ -e .env ] || cp .env.example .env
echo "Now fill in deploy/.env, put what Microsoft gave in deploy/secrets/entra_secret, and:"
echo "  docker compose -f deploy/compose.yaml up -d --build"

#!/bin/sh
# Every night at a quarter to three: the database in one file, and the pictures that are new.
# To put one back, read "When something is lost" in deploy/README.md.
set -eu
export PGPASSWORD
PGPASSWORD="$(cat /run/secrets/database_password)"

copy() {
  day="$(date +%F)"
  pg_dump -h db -U sutna -d sutna --format=custom --file="/copies/.$day.new"
  # A copy that cannot be read is not a copy.
  pg_restore --list "/copies/.$day.new" > /dev/null
  mv "/copies/.$day.new" "/copies/sutna-$day.dump"
  mkdir -p /copies/pictures
  cp -Ru /pictures/. /copies/pictures/
  # The oldest go. What is left out of the count is never the newest.
  ls -1 /copies/sutna-*.dump | sort -r | tail -n "+$((KEEP + 1))" | xargs -r rm --
  echo "copied $day: $(du -h "/copies/sutna-$day.dump" | cut -f1)"
}

if [ "${1:-}" = now ]; then
  copy
  exit
fi
while :; do
  now="$(date +%s)"
  then="$(date -d "$(date +%F) 02:45:00" +%s)"
  [ "$then" -le "$now" ] && then=$((then + 86400))
  sleep $((then - now))
  copy || echo "the copy failed" >&2
done

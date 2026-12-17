#!/usr/bin/env bash
# Release steps 2-8, as root, inside ONE with-deploy-lock process:
#   with-deploy-lock bash /home/sawyer/web-work/apologetics.page-COMMIT/src/deploy/deploy.sh COMMIT
# Fix forward only: a failure before "switch" leaves the previous release serving; a
# failure in "switch" or "verify" means the new release is live and unhealthy. Never
# point current at an older release; read the journal, fix it in a new commit, deploy that.
set -Eeuo pipefail
# shellcheck source=deploy/lib.sh
source "$(dirname "$0")/lib.sh"
require_lock
cd /
commit=${1:-}
[[ $commit =~ ^[0-9a-f]{40}$ ]] || die 'usage: deploy.sh COMMIT (the full 40-character SHA)'
built=$work_root/$site-$commit/release
release=$base/releases/$commit
candidate=/run/systemd/system/$unit-candidate.service
installed_fragment=/etc/caddy/sites/$fragment.caddy
step=start
trap 'echo "deploy: failed in step \"$step\"" >&2' ERR
stop_candidate() {
    systemctl stop "$unit-candidate.service" 2>/dev/null || true
    if [[ -e $candidate ]]; then rm -f "$candidate"; systemctl daemon-reload; fi
}
trap stop_candidate EXIT
# smoke BASE [PUBLIC]: tests/http.ts from the release, as sawyer, against BASE.
smoke() {
    (cd "$release" && runuser -u sawyer -- env TEST_BASE_URL="$1" TEST_REVISION="$commit" TEST_PUBLIC="${2:-0}" "$node" build/cli/tests/http.js)
}
[[ -f $built/REVISION && $(cat "$built/REVISION") == "$commit" ]] || die "no build for $commit; run deploy/build.sh first"
id "$service_user" >/dev/null
[[ -f $config/web.env && -f $config/migration.env ]] || die "$config is not provisioned (README, \"First release on a host\")"

step=stage
if [[ -e $release ]]; then
    diff -r --no-dereference "$built" "$release" >/dev/null || die "$release exists and differs from the build"
else
    rm -rf "$release.staging"
    cp -a "$built" "$release.staging"
    chown -R root:root "$release.staging"
    chmod -R u=rwX,go=rX "$release.staging"
    mv -T "$release.staging" "$release"
fi
echo "Staged $release"

step=migrate
install -d -m 0700 "$dumps"
# Dump under a temporary name and rename on success, so an interrupted dump never
# sits under the name of a good one.
dump="$dumps/pre-migrate-$commit.dump"
rm -f "$dump.tmp"
(umask 077; runuser -u postgres -- pg_dump --format=custom "$database" > "$dump.tmp")
mv -f "$dump.tmp" "$dump"
echo "Pre-migration dump $dump ($(stat -c %s "$dump") bytes)"
# The schema, then this release's edition of the library, both as the owner
# through the migration role and nothing else.
for program in migrate publish; do
    systemd-run --wait --collect --pipe --quiet --unit="$unit-$program" \
        -p User="$service_user" -p Group="$service_user" \
        -p EnvironmentFile="$config/migration.env" \
        -p WorkingDirectory="$release" -p NoNewPrivileges=true -p ProtectSystem=strict \
        -p ProtectHome=true -p PrivateTmp=true \
        "$node" "$release/build/cli/bin/$program.js"
done
applied=$(runuser -u postgres -- psql -d "$database" -XAtc 'SELECT count(*) FROM drizzle.__drizzle_migrations')
expected=$("$node" -e 'console.log(JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).entries.length)' "$release/drizzle/meta/_journal.json")
[[ $applied == "$expected" ]] || die "migration journal has $applied rows; the release has $expected migrations"
editions=$(runuser -u postgres -- psql -d "$database" -XAtc "SELECT count(*) FROM app.editions WHERE revision = '$commit'")
[[ $editions == 1 ]] || die "no edition is published for $commit"

step=candidate
candidate_port=
for p in {4400..4499}; do
    if [[ -z $(ss -Htln "sport = :$p") ]]; then candidate_port=$p; break; fi
done
[[ -n $candidate_port ]] || die 'no free candidate port in 4400-4499'
sed -e "s|$base/current|$release|g" -e "s|PORT=$port\\b|PORT=$candidate_port|" "$release/deploy/$unit.service" > "$candidate"
grep -q "PORT=$candidate_port" "$candidate" || die 'candidate unit has no candidate port'
systemctl daemon-reload
systemctl start "$unit-candidate.service"
if ! wait_health "http://127.0.0.1:$candidate_port" "$commit"; then
    journalctl -u "$unit-candidate.service" -n 30 --no-pager >&2
    die "candidate on port $candidate_port did not report $commit with its edition"
fi
smoke "http://127.0.0.1:$candidate_port"
stop_candidate

step=switch
# The site moved from static files to Node in this release's line. While the
# installed fragment still serves files from current/, Caddy must stop doing so
# before current moves, or it would serve the new release's server build as
# files. Readers get the fragment's "restarting" 503 for the seconds until the
# service answers.
if [[ ! -f $installed_fragment ]] || ! grep -q "reverse_proxy 127.0.0.1:$port\$" "$installed_fragment"; then
    caddy-apply "$fragment" "$release/deploy/$fragment.caddy"
fi
if ! cmp -s "$release/deploy/$unit.service" "/etc/systemd/system/$unit.service"; then
    install -m 0644 "$release/deploy/$unit.service" "/etc/systemd/system/$unit.service"
    systemd-analyze verify "/etc/systemd/system/$unit.service"
fi
limits=/etc/systemd/system/$unit.service.d/50-resource-boundaries.conf
if ! cmp -s "$release/deploy/50-resource-boundaries.conf" "$limits"; then
    install -D -m 0644 "$release/deploy/50-resource-boundaries.conf" "$limits"
fi
systemctl daemon-reload
systemctl enable --quiet "$unit.service"
ln -sfn "$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
systemctl restart "$unit.service"

step=verify
wait_health "http://127.0.0.1:$port" "$commit" || die "$unit.service does not report $commit with its edition"
smoke "http://127.0.0.1:$port"
live=$(bash /home/sawyer/github/ubuntu-vm-backup/bin/web-live "$unit.service")
[[ $live == "$unit.service"$'\t'"$node_dir/bin/node"$'\t'"$release"$'\t'"$commit"$'\t'current ]] || die "web-live reports: $live"
echo "Live: $live"

step=caddy
if ! cmp -s "$release/deploy/$fragment.caddy" "$installed_fragment"; then
    caddy-apply "$fragment" "$release/deploy/$fragment.caddy"
fi

step=record
logger -t web-deploy "$site $commit live"
smoke "https://$site" 1
[[ $(curl -sSI 'https://www.apologetics.page/path/?query=1' | tr -d '\r' | awk 'tolower($1)=="location:"{print $2}') == 'https://apologetics.page/path/?query=1' ]] ||
    die 'www redirect does not preserve path and query'
printf 'Deployed %s\n' "$commit"

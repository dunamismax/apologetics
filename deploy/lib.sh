#!/usr/bin/env bash
# Names and helpers shared by deploy/build.sh and deploy/deploy.sh. The flow is the
# host contract's (ubuntu-vm-backup/docs/web-platform.md, section 8): fix forward,
# and every release is checked as a candidate before it takes traffic.
set -Eeuo pipefail
# shellcheck disable=SC2034  # used by the scripts that source this file
{
    site=apologetics.page
    unit=apologetics
    service_user=apologetics-web
    database=apologetics
    config=/etc/web-apps/apologetics
    port=4332
    fragment=apologetics.page
    base=/srv/www/$site
    node=/opt/node-26/bin/node
    node_version=$(tr -d '[:space:]' < "$(dirname "${BASH_SOURCE[0]}")/../.node-version")
    node_dir=/opt/node-v$node_version-linux-x64
    work_root=/home/sawyer/web-work
    dumps=/var/backups/$site
}
die() { printf '%s: %s\n' "${0##*/}" "$*" >&2; exit 1; }
require_lock() {
    [[ $EUID == 0 ]] || die 'root required'
    [[ -e /proc/$$/fd/9 && $(readlink /proc/$$/fd/9) == /run/web-deploy/lock ]] || die 'run the whole deploy inside one with-deploy-lock process'
    flock -n 9 || exit 75
}
# wait_health URL COMMIT: /healthz must report this release with its edition in PostgreSQL.
wait_health() {
    local expected="{\"status\":\"ok\",\"revision\":\"$2\",\"database\":\"ok\"}"
    for _ in {1..120}; do
        [[ $(curl -fsS --max-time 3 "$1/healthz" 2>/dev/null) == "$expected" ]] && return 0
        sleep 0.25
    done
    return 1
}

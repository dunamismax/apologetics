#!/usr/bin/env bash
# Release step 1, outside the lock, as sawyer. Builds and checks COMMIT (default
# origin/main) from `git archive` and assembles the release payload:
#   bash deploy/build.sh [COMMIT]
# Nothing on the host changes here; any failure stops the release.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
# shellcheck source=deploy/lib.sh
source deploy/lib.sh
[[ $(id -un) == sawyer ]] || die 'run as sawyer'
git fetch --quiet origin main
main=$(git rev-parse origin/main)
commit=$(git rev-parse --verify "${1:-$main}^{commit}")
[[ $commit == "$main" ]] || die "$commit is not origin/main ($main)"
work=$work_root/$site-$commit
[[ ! -e $work ]] || die "$work already exists; inspect or remove it rather than reuse it"
mkdir -p "$work/src"
git archive "$commit" | tar -x -C "$work/src"
cd "$work/src"
node-26 pnpm install --frozen-lockfile
# Type checks, schema drift, the build, unit tests, then scripts/verify.ts: a
# disposable PostgreSQL 18 cluster with the host's roles, the crawl of the
# production, preview and review servers, and an outage and recovery.
node-26 pnpm test | tee "$work/test.log"
for file in deploy/*.sh; do bash -n "$file"; done
shellcheck -x deploy/*.sh
# The release holds only what runs: no source, no content/, no build toolchain,
# no credentials. Production dependencies are installed fresh, because
# `install --prod` over the build tree leaves the dev packages in pnpm's store.
release=$work/release
mkdir "$release"
cp -a .node-version package.json pnpm-lock.yaml pnpm-workspace.yaml "$release/"
(cd "$release" && node-26 pnpm install --frozen-lockfile --prod --ignore-scripts)
rm "$release/pnpm-lock.yaml" "$release/pnpm-workspace.yaml"
cp -a build deploy drizzle "$release/"
printf '%s\n' "$commit" > "$release/REVISION"
printf 'Built %s\nDeploy: sudo with-deploy-lock bash %s/deploy/deploy.sh %s\n' "$commit" "$work/src" "$commit"

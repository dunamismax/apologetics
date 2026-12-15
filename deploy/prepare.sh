#!/usr/bin/env bash
# Run as the checkout owner on Ubuntu, outside the shared deploy lock.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
[[ $EUID != 0 && -z $(git status --porcelain) ]]
revision=$(git rev-parse HEAD)
[[ $revision == "$(git rev-parse origin/main)" ]]
candidate=$(mktemp -d "$HOME/web-work/apologetics.page.XXXXXXXX")
echo "Working directory: $candidate"
mkdir "$candidate/src"
git archive "$revision" | tar -x -C "$candidate/src"
cd "$candidate/src"
unset LOCAL_REVIEW
node-26 pnpm install --frozen-lockfile
node-26 pnpm test
mkdir -p ../release/deploy
cp -R dist ../release/build
cp deploy/* ../release/deploy/
cd ../release
printf '%s\n' "$revision" | tee REVISION > build/version.txt
[[ -z $(find . ! -type d ! -type f -print -quit) ]]
find . -type f -print0 | sort -z | xargs -0 sha256sum > ../SHA256SUMS
echo "Candidate ready: $candidate ($revision)"

#!/usr/bin/env bash
# Run this copy inside the prepared candidate, as root under with-deploy-lock.
set -Eeuo pipefail
[[ $EUID == 0 && $(readlink /proc/$$/fd/9) == /run/web-deploy/lock ]]
cd "$(dirname "$0")/.."
revision=${1:?Pass the approved full commit hash}
[[ $revision =~ ^[a-f0-9]{40}$ && $(cat REVISION) == "$revision" ]]
base=/srv/www/apologetics.page
release=$base/releases/$revision
manifest=$(realpath ../SHA256SUMS)
install -d -m 0755 "$base" "$base/releases"
if [[ ! -d $release ]]; then
  stage=$(mktemp -d "$base/releases/.stage.XXXXXXXX")
  cp -R ./. "$stage/"
  [[ -z $(find "$stage" ! -type d ! -type f -print -quit) ]]
  chown -R root:root "$stage"
  chmod -R u=rwX,go=rX "$stage"
  (cd "$stage" && sha256sum --strict --quiet -c "$manifest")
  mv -T "$stage" "$release"
fi
cd "$release"
sha256sum --strict --quiet -c "$manifest"
[[ $(find . -type f | wc -l) == "$(wc -l < "$manifest")" ]]
[[ $(cat build/version.txt) == "$revision" && $(cat REVISION) == "$revision" ]]
[[ -z $(find . \( ! -user root -o -perm /022 -o -type l \) -print -quit) ]]
for page in index.html answers/index.html trinity/index.html about/index.html; do
  runuser -u caddy -- test -s "$release/build/$page"
done
fragment=$release/deploy/apologetics.page.caddy
apply=/usr/local/sbin/caddy-apply
"$apply" --check apologetics.page "$fragment"
ln -s "$release" "$base/current.next.$$"
mv -Tf "$base/current.next.$$" "$base/current"
if ! cmp -s "$fragment" /etc/caddy/sites/apologetics.page.caddy; then
  "$apply" apologetics.page "$fragment"
fi
for name in apologetics.page www.apologetics.page; do
  curl --silent --show-error --fail --max-time 8 --retry 30 --retry-delay 3 --retry-all-errors \
    --resolve "$name:443:127.0.0.1" "https://$name/" -o /dev/null
done
for path in version.txt index.html answers/index.html trinity/index.html about/index.html; do
  curl -fsS --resolve apologetics.page:443:127.0.0.1 "https://apologetics.page/${path%index.html}" | cmp - "build/$path"
done
logger -t web-deploy "apologetics.page $revision live"
echo "Live: $revision"

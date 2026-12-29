#!/usr/bin/env bash
# Packs dist/ as the file a course pins: study.tar.gz, and its checksum. Build and check first.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
version=$(node dist/study.mjs version)
[[ -z ${1:-} || $1 == "v$version" ]] || { echo "the tag is $1, and package.json says $version" >&2; exit 1; }
mkdir -p dist-release
# Same files, same checksum: no names, no times, and one order. The tar of macOS is another program: it
# makes the same files, but not the same bytes. Courses pin the file that the release workflow made.
if [[ $(tar --version) == *bsdtar* ]]; then
  work=$(mktemp -d)
  trap 'rm -rf "$work"' EXIT
  cp -R dist "$work/study"
  chmod -R u=rwX,go=rX "$work/study"
  find "$work/study" -exec env TZ=UTC touch -t 197001010000 {} +
  (cd "$work" && find study | LC_ALL=C sort | COPYFILE_DISABLE=1 tar --format ustar --no-xattrs --uid 0 --gid 0 --uname '' --gname '' --no-recursion -cf - -T -) | gzip -9n >dist-release/study.tar.gz
else
  tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner --mode='u=rwX,go=rX' --transform='s,^dist,study,' -cf - dist | gzip -9n >dist-release/study.tar.gz
fi
(cd dist-release && sha256sum study.tar.gz | tee study.tar.gz.sha256)

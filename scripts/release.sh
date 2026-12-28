#!/usr/bin/env bash
# Packs dist/ as the file a course pins: study.tar.gz, and its checksum. Build and check first.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
version=$(node dist/study.mjs version)
[[ -z ${1:-} || $1 == "v$version" ]] || { echo "the tag is $1, and package.json says $version" >&2; exit 1; }
mkdir -p dist-release
# Same files, same checksum: no names, no times, and one order.
tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner --mode='u=rwX,go=rX' --transform='s,^dist,study,' -cf - dist | gzip -9n >dist-release/study.tar.gz
(cd dist-release && sha256sum study.tar.gz | tee study.tar.gz.sha256)

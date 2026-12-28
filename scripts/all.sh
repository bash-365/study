#!/usr/bin/env bash
# Everything a change has to pass: types, lint and unit tests at once, then the build and the browser.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
npx tsc --noEmit & types=$!
npx eslint . & lint=$!
npx vitest run --reporter=dot & unit=$!
wait "$types"; wait "$lint"; wait "$unit"
npm run --silent build
npm run --silent example
scripts/release.sh
npx playwright test "$@"

#!/usr/bin/env bash
# Retry npm ci. pngquant-bin downloads a linux binary from GitHub raw during
# install; that request 503s when many CI jobs hit Fastly at once. After three
# failures, stop. Do not ignore install scripts, and do not vendor a binary.
#
# Same pattern as the Playwright browser install in e2e-shards.yml: three tries,
# then fail. Jitter keeps parallel e2e shards from retrying in lockstep.
#
# Compressed Size cannot call this file. That action resets to develop and runs
# install-script again, and develop does not have this script.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

for attempt in 1 2 3; do
	if npm ci --legacy-peer-deps; then
		exit 0
	fi
	echo "npm ci failed on attempt ${attempt}" >&2
	if [ "${attempt}" -lt 3 ]; then
		sleep $((attempt * 30 + RANDOM % 20))
	fi
done

exit 1

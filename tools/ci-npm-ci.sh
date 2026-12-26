#!/usr/bin/env bash
# CI npm install. Skip package postinstall scripts so pngquant-bin does not
# download its binary from GitHub raw (that request 503s when many jobs hit
# Fastly at once). Then copy the same linux x64 binary into place, and rebuild
# the native addon Playground needs.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

npm ci --legacy-peer-deps --ignore-scripts
npm rebuild fs-ext-extra-prebuilt --legacy-peer-deps
node tools/ensure-pngquant-bin.js

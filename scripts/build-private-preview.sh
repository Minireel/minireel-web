#!/usr/bin/env bash
set -euo pipefail
VITE_MINIREEL_DEMO=1 pnpm build
mkdir -p dist/admin
cp dist/index.html dist/admin/index.html
bash scripts/make-motion-demo.sh dist/minireel-motion-demo.mp4

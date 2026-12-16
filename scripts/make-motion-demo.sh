#!/usr/bin/env bash
# Original procedural imagery, no third-party assets. Requires ffmpeg/libx264.
set -euo pipefail
destination="${1:?pass a path in the private preview build, e.g. dist/minireel-motion-demo.mp4}"
ffmpeg -hide_banner -loglevel error -y -f lavfi \
  -i 'gradients=s=360x640:r=24:d=20:t=radial:n=5:x0=178:y0=195:x1=365:y1=195:c0=0xE3C788:c1=0x72566A:c2=0x342441:c3=0x16141E:c4=0x100E15:speed=0.012:seed=42' \
  -vf 'format=yuv420p,fade=t=in:d=0.7,fade=t=out:st=19.2:d=0.8' \
  -an -c:v libx264 -preset fast -crf 25 -movflags +faststart "$destination"

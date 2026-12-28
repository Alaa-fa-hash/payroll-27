#!/usr/bin/env bash
# The hermes-compiler npm package only ships x86_64 binaries for Linux.
# On aarch64 Linux hosts (CI runners, ARM servers) run the statically linked
# x86_64 hermesc through qemu user emulation. Regular x64 machines do not need this.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
HERMESC="$ROOT/node_modules/hermes-compiler/hermesc/linux64-bin/hermesc"
QEMU="$(command -v qemu-x86_64-static || command -v qemu-x86_64 || true)"
if [ -z "$QEMU" ] || [ ! -x "$HERMESC" ]; then
  echo "hermesc-wrapper: qemu-x86_64 or hermesc not found" >&2
  exit 1
fi
exec "$QEMU" "$HERMESC" "$@"

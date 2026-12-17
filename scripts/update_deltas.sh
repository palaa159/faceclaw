#!/usr/bin/env bash
#
# Build and verify the sibling g2flash custom firmware, then update Faceclaw's
# embedded copy of its byte-patch set.
#
# Usage:
#   scripts/update_deltas.sh               # Faceclaw lite + Thai 16/20/24 px (default)
#   scripts/update_deltas.sh --full-thai   # Faceclaw + all eight Thai sizes
#   scripts/update_deltas.sh --without-thai # Faceclaw only
#
# The default embeds g2flash's lite combined build (build_cfw.sh
# --with-thai-lite): the even-g2-thai font build at three sizes with the CFW
# layered on top, so the G2's stock screens keep Thai while Faceclaw runs. It
# leaves out mic control, the Bluetooth keyboard, the R1 ring, iPhone
# notifications, the ambient light sensor and the compass
# (app/g2/firmware-features.ts), because the full combined image is larger
# than the temples accept over Case USB. Faceclaw's own text is drawn on the
# phone either way.
#
# Set G2FLASH_DIR to use a g2flash checkout somewhere other than ../g2flash.

set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
FACECLAW_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"
G2FLASH_DIR="${G2FLASH_DIR:-"$FACECLAW_DIR/../g2flash"}"
PATCH_NAME="cfw_thai_lite_patches.json"
BUILD_FLAGS=(--with-thai-lite)
for arg in "$@"; do
  case "$arg" in
    --full-thai) PATCH_NAME="cfw_thai_patches.json"; BUILD_FLAGS=(--with-thai) ;;
    --without-thai) PATCH_NAME="cfw_patches.json"; BUILD_FLAGS=() ;;
    *) echo "error: unknown option: $arg" >&2; exit 2 ;;
  esac
done
PATCH_JSON="$G2FLASH_DIR/patches/$PATCH_NAME"
OUTPUT_TS="$FACECLAW_DIR/app/g2/firmware/cfw-patches.ts"

if [ ! -x "$G2FLASH_DIR/build_cfw.sh" ]; then
  echo "error: g2flash build script not found or not executable: $G2FLASH_DIR/build_cfw.sh" >&2
  exit 1
fi
if [ ! -f "$PATCH_JSON" ]; then
  echo "error: g2flash patch set not found: $PATCH_JSON" >&2
  exit 1
fi
if ! command -v python3 >/dev/null 2>&1; then
  echo "error: python3 is required" >&2
  exit 1
fi

echo "Building and verifying custom firmware in $G2FLASH_DIR..."
(
  cd "$G2FLASH_DIR"
  ./build_cfw.sh --skip-venv ${BUILD_FLAGS[@]+"${BUILD_FLAGS[@]}"}
)

python3 - "$PATCH_JSON" "$OUTPUT_TS" "$PATCH_NAME" <<'PY'
import json
import os
from pathlib import Path
import sys
import tempfile

source_path = Path(sys.argv[1])
output_path = Path(sys.argv[2])

try:
    source = json.loads(source_path.read_text(encoding="utf-8"))
    patch_set = {
        "base": source["base"],
        "baseSha256": source["base_sha256"],
        "outputSha256": source["output_sha256"],
        "patches": source["patches"],
    }
except (OSError, json.JSONDecodeError, KeyError) as error:
    raise SystemExit(f"error: cannot read g2flash patch set: {error}")

if not isinstance(patch_set["base"], str) or not isinstance(patch_set["patches"], list):
    raise SystemExit("error: g2flash patch set has invalid base or patches fields")

base_name = patch_set["base"]
version = base_name.removeprefix("g2_").removesuffix(".bin")
serialized = json.dumps(patch_set, indent=2, ensure_ascii=False)
generated = f"""// AUTO-GENERATED from g2flash/patches/{sys.argv[3]} — do not edit by hand.
// Regenerate with scripts/update_deltas.sh.
// Turns the stock G2 {version} image into the Faceclaw custom firmware.

export type FirmwarePatchOp = {{
  offset: number;
  old: string;
  new: string;
  desc?: string;
}};

export type FirmwarePatchSet = {{
  base: string;
  baseSha256: string;
  outputSha256: string;
  patches: FirmwarePatchOp[];
}};

export const CFW_PATCH_SET: FirmwarePatchSet = {serialized};
"""

try:
    current = output_path.read_text(encoding="utf-8")
except FileNotFoundError:
    current = None

if current == generated:
    print(f"Embedded patch set is already current ({len(patch_set['patches'])} patches).")
    raise SystemExit

output_path.parent.mkdir(parents=True, exist_ok=True)
mode = output_path.stat().st_mode & 0o777 if output_path.exists() else 0o644
temporary_name = None
try:
    with tempfile.NamedTemporaryFile(
        mode="w",
        encoding="utf-8",
        dir=output_path.parent,
        prefix=f".{output_path.name}.",
        delete=False,
    ) as temporary:
        temporary.write(generated)
        temporary_name = temporary.name
    os.chmod(temporary_name, mode)
    os.replace(temporary_name, output_path)
except OSError as error:
    if temporary_name is not None:
        try:
            os.unlink(temporary_name)
        except FileNotFoundError:
            pass
    raise SystemExit(f"error: cannot update embedded patch set: {error}")

print(f"Updated {output_path} from {source_path} ({len(patch_set['patches'])} patches).")
PY

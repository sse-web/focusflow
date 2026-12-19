"""
Reader for the standard BSDIFF40 patch format (what the `bsdiff` command writes).

This is the same algorithm as the Kotlin code in modules/focus-guard/.../Updater.kt, written a second time in Python.
The release workflow uses it to rebuild every new APK from every patch before the patch is published, so a patch that would
not rebuild the exact APK on a phone never reaches users.

Format: "BSDIFF40", then three 8-byte numbers (length of the control block, length of the diff block, size of the new file),
then three bzip2 blocks: control triples, diff bytes, extra bytes.
"""
import bz2
import hashlib

import numpy as np


class PatchError(Exception):
    pass


def offtin(b: bytes) -> int:
    y = b[7] & 0x7F
    for i in range(6, -1, -1):
        y = y * 256 + b[i]
    return -y if b[7] & 0x80 else y


def offtout(x: int) -> bytes:
    y = -x if x < 0 else x
    out = bytearray(y.to_bytes(8, "little"))
    if x < 0:
        out[7] |= 0x80
    return bytes(out)


def apply(old: bytes, patch: bytes, expected_size: int | None = None) -> bytes:
    if len(patch) < 32 or patch[:8] != b"BSDIFF40":
        raise PatchError("not a BSDIFF40 patch")
    ctrl_len, diff_len, new_size = offtin(patch[8:16]), offtin(patch[16:24]), offtin(patch[24:32])
    if ctrl_len < 0 or diff_len < 0 or new_size < 0 or 32 + ctrl_len + diff_len > len(patch):
        raise PatchError("damaged header")
    if expected_size is not None and new_size != expected_size:
        raise PatchError("patch makes a file of the wrong size")
    try:
        ctrl = bz2.decompress(patch[32:32 + ctrl_len])
        diff = bz2.decompress(patch[32 + ctrl_len:32 + ctrl_len + diff_len])
        extra = bz2.decompress(patch[32 + ctrl_len + diff_len:])
    except (OSError, ValueError) as e:
        raise PatchError(f"damaged block: {e}")

    old_arr = np.frombuffer(old, dtype=np.uint8)
    out = bytearray()
    old_pos = new_pos = 0
    ci = di = ei = 0
    while new_pos < new_size:
        if ci + 24 > len(ctrl):
            raise PatchError("control block ended early")
        x, y, z = offtin(ctrl[ci:ci + 8]), offtin(ctrl[ci + 8:ci + 16]), offtin(ctrl[ci + 16:ci + 24])
        ci += 24
        if x < 0 or y < 0 or new_pos + x + y > new_size:
            raise PatchError("damaged control entry")
        if di + x > len(diff) or ei + y > len(extra):
            raise PatchError("data block ended early")
        # old bytes plus correction; bytes outside the old file count as zero
        chunk = np.frombuffer(diff, dtype=np.uint8, count=x, offset=di).copy()
        lo, hi = max(old_pos, 0), min(old_pos + x, len(old_arr))
        if lo < hi:
            chunk[lo - old_pos:hi - old_pos] += old_arr[lo:hi]  # uint8 arithmetic wraps, as it should
        out += chunk.tobytes()
        di += x
        out += extra[ei:ei + y]
        ei += y
        new_pos += x + y
        old_pos += x + z
    return bytes(out)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()

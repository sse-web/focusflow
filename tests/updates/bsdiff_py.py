#!/usr/bin/env python3
"""
TEST ONLY. A bsdiff in Python (Colin Percival's algorithm, vectorised with numpy) so the tests can make real BSDIFF40 patches on a
machine without the `bsdiff` command. The release workflow uses the real `bsdiff`. Usage: bsdiff_py.py old new patch
"""
import bz2
import os
import sys

import numpy as np  # test helper only

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "scripts"))
from bsdiff40 import offtout  # noqa: E402

CMP = 2048  # compare at most this many bytes while binary searching; the exact match length is measured afterwards


def suffix_array(data: bytes):
    n = len(data)
    rank = np.frombuffer(data, dtype=np.uint8).astype(np.int64)
    k = 1
    while True:
        second = np.full(n, -1, dtype=np.int64)
        if k < n:
            second[: n - k] = rank[k:]
        key = rank * (n + 2) + (second + 1)
        sa = np.argsort(key, kind="stable")
        sk = key[sa]
        newrank = np.empty(n, dtype=np.int64)
        newrank[sa] = np.concatenate(([0], np.cumsum(sk[1:] != sk[:-1])))
        rank = newrank
        if rank.max() == n - 1 or k >= n:
            return sa
        k *= 2


def matchlen(a: np.ndarray, ai: int, b: np.ndarray, bi: int) -> int:
    n = min(len(a) - ai, len(b) - bi)
    done = 0
    step = 64
    while done < n:
        m = min(step, n - done)
        eq = a[ai + done:ai + done + m] == b[bi + done:bi + done + m]
        if not eq.all():
            return done + int(np.argmin(eq))
        done += m
        step *= 2
    return n


def bsdiff(old: bytes, new: bytes) -> bytes:
    osz, nsz = len(old), len(new)
    oa, na = np.frombuffer(old, np.uint8), np.frombuffer(new, np.uint8)
    sa = suffix_array(old)

    def search(npos):
        st, en = 0, osz - 1
        want = new[npos:npos + CMP]
        while en - st >= 2:
            x = (st + en) // 2
            s = int(sa[x])
            if old[s:s + len(want)] < want:
                st = x
            else:
                en = x
        sx, sy = int(sa[st]), int(sa[en])
        x = matchlen(oa, sx, na, npos)
        y = matchlen(oa, sy, na, npos)
        return (x, sx) if x > y else (y, sy)

    def count_equal(oi, ni, length):  # matches between old[oi:oi+length] and new[ni:ni+length], ignoring parts outside old
        lo = max(0, -oi)
        hi = min(length, osz - oi)
        if hi <= lo:
            return 0
        return int(np.count_nonzero(oa[oi + lo:oi + hi] == na[ni + lo:ni + hi]))

    ctrl, diff, extra = bytearray(), bytearray(), bytearray()
    scan = ln = lastscan = lastpos = lastoffset = pos = 0
    while scan < nsz:
        oldscore = 0
        scan += ln
        scsc = scan
        while scan < nsz:
            ln, pos = search(scan)
            if scsc < scan + ln:
                oldscore += count_equal(scsc + lastoffset, scsc, scan + ln - scsc)
                scsc = scan + ln
            if (ln == oldscore and ln != 0) or ln > oldscore + 8:
                break
            o = scan + lastoffset
            if 0 <= o < osz and old[o] == new[scan]:
                oldscore -= 1
            scan += 1
        if ln != oldscore or scan == nsz:
            # forward extension from the previous match
            L = min(scan - lastscan, osz - lastpos)
            lenf = 0
            if L > 0:
                m = (oa[lastpos:lastpos + L] == na[lastscan:lastscan + L]).astype(np.int64)
                score = 2 * np.cumsum(m) - np.arange(1, L + 1)
                best = int(np.argmax(score))
                lenf = best + 1 if score[best] > 0 else 0
            # backward extension from this match
            lenb = 0
            if scan < nsz:
                L = min(scan - lastscan, pos)
                if L > 0:
                    m = (oa[pos - L:pos][::-1] == na[scan - L:scan][::-1]).astype(np.int64)
                    score = 2 * np.cumsum(m) - np.arange(1, L + 1)
                    best = int(np.argmax(score))
                    lenb = best + 1 if score[best] > 0 else 0
            if lastscan + lenf > scan - lenb:
                overlap = (lastscan + lenf) - (scan - lenb)
                s = ss = lens = 0
                for i in range(overlap):
                    if new[lastscan + lenf - overlap + i] == old[lastpos + lenf - overlap + i]:
                        s += 1
                    if new[scan - lenb + i] == old[pos - lenb + i]:
                        s -= 1
                    if s > ss:
                        ss, lens = s, i + 1
                lenf += lens - overlap
                lenb -= lens
            if lenf > 0:
                diff += ((na[lastscan:lastscan + lenf].astype(np.int16) - oa[lastpos:lastpos + lenf]) & 0xFF).astype(np.uint8).tobytes()
            extra += new[lastscan + lenf:scan - lenb]
            ctrl += offtout(lenf) + offtout((scan - lenb) - (lastscan + lenf)) + offtout((pos - lenb) - (lastpos + lenf))
            lastscan, lastpos, lastoffset = scan - lenb, pos - lenb, pos - scan
    bc, bd, be = bz2.compress(bytes(ctrl)), bz2.compress(bytes(diff)), bz2.compress(bytes(extra))
    return b"BSDIFF40" + offtout(len(bc)) + offtout(len(bd)) + offtout(nsz) + bc + bd + be


if __name__ == "__main__":
    old_p, new_p, out_p = sys.argv[1:4]
    open(out_p, "wb").write(bsdiff(open(old_p, "rb").read(), open(new_p, "rb").read()))

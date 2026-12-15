"""Generate site/m/doctor.txt with a seated MakeHuman doctor reading an ECG.

Run python3 design/tools/ecg_hands.py MAKEHUMAN_DIR site/m/doctor.txt
with the same CC0 inputs as posehuman.py and its default seated pose.
"""
import base64
import os
from pathlib import Path
import runpy
import struct
import sys
import tempfile

import numpy as np


def unit(a):
    return a / np.linalg.norm(a)


def basis(x, z):
    z = unit(z)
    y = unit(np.cross(z, x))
    return np.column_stack([np.cross(y, z), y, z])


def smooth(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q*q*(3 - 2*q)


def place_hands(rig):
    raw = bytearray(rig["buf"])
    n, nf, *bounds = struct.unpack_from("<II6f", raw)
    coords = np.frombuffer(raw, "<u2", n*3, 32).reshape(-1, 3)
    v = coords * bounds[3:] / 65535 + bounds[:3]
    doc = v.copy()
    used, remap = rig["used"], rig["remap"]
    quads = np.array([[remap[i] for i in f] for f in rig["body"]], np.int64)
    rotation, shift = rig["GR"], rig["GT"]
    points = rig["P"] * .1  # decimetres to metres
    nails = []
    forearm = (v[:, 2] > .41) & (v[:, 1] > .285) & (v[:, 1] < .446)
    blend = smooth(.41, .545, v[:, 2])[:, None]

    def joint(bone):
        return rig["wpos"](rotation, shift, bone) * .1

    # The left hand holds the paper. The right index follows the trace.
    for side in ("L", "R"):
        resting = side == "L"
        h = 1 if resting else -1
        wrist = joint("wrist." + side)
        digits = {}
        for f in range(1, 6):
            names = [f"finger{f}-{k}.{side}" for k in (1, 2, 3)]
            end = names[-1]
            tip = (rotation[end] @ rig["TL"][end] + shift[end]) * .1
            digits[f] = np.array([joint(k) for k in names] + [tip])
        plane = basis(h*(digits[5][0] - digits[2][0]), digits[3][0] - wrist)
        theta = .534 if resting else .451
        anchor = np.array([.154, .326, .513] if resting else [-.143, .326, .525])
        forward = [-h*np.sin(theta), -.015 if resting else .139, np.cos(theta)]
        palm = basis([1, -.068*h, 0], np.array(forward)) @ plane.T
        posed = anchor + (points[used] - wrist) @ palm.T
        offsets = np.zeros_like(posed)
        pitch = [0, -.019, -.041, -.095, -.13] if resting else [0, -.116, .036, .013, -.024]
        spread = [0, .063, .008, -.041, -.106] if resting else [0, .31, .045, -.032, -.116]
        thumb = [.79, .58, .35] if resting else [.852, .699, .379]

        # Rotate each segment about its proximal joint, preserving its length.
        for f, joints in digits.items():
            pos = anchor + (joints[0] - wrist) @ palm.T
            for k, segment in enumerate(np.diff(joints, axis=0)):
                length = np.linalg.norm(segment)
                angle = theta + (thumb[k] if f == 1 else spread[f-1])
                if f == 1:
                    drop = [.321, .317, .311][k] - pos[1]
                elif k == 0:
                    drop = pitch[f-1] * length
                elif k == 1:
                    drop = (.310 - pos[1]) * (.55 if resting or f == 2 else .50)
                else:
                    drop = (.310 if f != 5 else .309) - pos[1]
                drop = np.clip(drop, -.81*length, .81*length)
                reach = np.sqrt(length**2 - drop**2)
                direction = np.array([-h*np.sin(angle)*reach, drop, np.cos(angle)*reach])
                turn = rig["rot_to"](palm @ segment, direction) @ palm
                for index, weight in rig["W"][f"finger{f}-{k+1}.{side}"]:
                    if index in remap:
                        i = remap[index]
                        offsets[i] += weight * (pos + turn @ (points[index] - joints[k]) - posed[i])
                pos += direction
            if f != 1:
                nails.append((f, pos, direction))

        hand = rig["catmull_clark"](posed + offsets, np.zeros_like(posed), quads)[0]
        sleeve = v + smooth(.41, .46, v[:, 2])[:, None] * [.003*h, -.013, -.002]
        mask = forearm & (h*v[:, 0] > 0)
        doc[mask] = (hand*blend + sleeve*(1 - blend))[mask]

    # Soft contact with the sheet at y = 0.759 m, relative to the seat.
    contact = forearm & (v[:, 2] > .46)
    depth = doc[contact, 1] - .303
    doc[contact, 1] = .303 + .5*(depth + np.hypot(depth, .002))
    quantised = np.rint((doc[forearm] - bounds[:3]) / bounds[3:] * 65535)
    if not ((quantised >= 0) & (quantised <= 65535)).all():
        raise ValueError("Hand outside source mesh bounds")
    coords[forearm] = quantised
    color_start = ((32 + 6*n + 3) & ~3) + nf*12
    rgb = np.frombuffer(raw, "u1", 3*n, color_start).reshape(-1, 3)
    ids = np.flatnonzero(forearm)
    for f, tip, direction in nails:
        z = unit(direction)
        x = unit(np.cross([0, 1, 0], z))
        delta = doc[ids] - tip
        dist = ((delta @ z + .007)/.006)**2 + ((delta @ x)/(.0038 if f == 5 else .0047))**2
        rgb[ids[(dist < 1) & (delta @ np.cross(z, x) > .002)]] = [249, 179, 161]

    # Update the animated wrist pivot in the SKN1 skeleton.
    wrist_id = rig["GROUPS"].index("hand")
    struct.pack_into("<3f", raw, color_start + 3*n + 5 + wrist_id*29 + 1, *anchor)
    return base64.b64encode(raw).decode() + "\n"


if __name__ == "__main__":
    if len(sys.argv) != 3 or any(os.getenv(k) for k in ("POSE", "MORPH", "ROLL", "ROLLR", "FLATCHEST")):
        sys.exit(__doc__)
    target = Path(sys.argv[2])
    with tempfile.TemporaryDirectory() as work:
        sys.argv[2] = str(Path(work) / "seated.txt")
        rig = runpy.run_path(str(Path(__file__).with_name("posehuman.py")))
        target.write_text(place_hands(rig))

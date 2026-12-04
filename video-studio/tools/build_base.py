"""Build a black 1080x1920 base track with video clips placed at given times/rects.
usage: python3 build_base.py slots.json out.mp4 duration
slot: {src, ss (seconds in source), speed, dur, t0, x, y, w, h, vf (optional extra filter), crop (optional ffmpeg crop before scaling)}
"""
import json, subprocess, sys

slots = json.load(open(sys.argv[1]))
out, dur = sys.argv[2], float(sys.argv[3])
GRADE = "eq=saturation=0.95:contrast=1.04"
args = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=c=black:s=1080x1920:r=30:d={dur}"]
fc = []
prev = "0:v"
for i, s in enumerate(slots, 1):
    raw_len = s["dur"] * s.get("speed", 1) + 0.5
    args += ["-ss", str(s["ss"]), "-t", f"{raw_len:.3f}", "-i", s["src"]]
    chain = []
    if s.get("crop"):
        chain.append(f"crop={s['crop']}")
    chain.append(f"setpts=(PTS-STARTPTS)/{s.get('speed', 1)}")
    chain.append(f"scale={s['w']}:{s['h']}:force_original_aspect_ratio=increase,crop={s['w']}:{s['h']}")
    chain.append(GRADE)
    if s.get("vf"):
        chain.append(s["vf"])
    chain.append("fps=30")
    chain.append(f"trim=duration={s['dur']},setpts=PTS-STARTPTS+{s['t0']}/TB")
    fc.append(f"[{i}:v]{','.join(chain)}[c{i}]")
    t1 = s["t0"] + s["dur"]
    fc.append(f"[{prev}][c{i}]overlay={s['x']}:{s['y']}:eof_action=pass:enable='between(t,{s['t0']},{t1 - 0.001})'[o{i}]")
    prev = f"o{i}"
args += ["-filter_complex", ";".join(fc), "-map", f"[{prev}]", "-t", str(dur),
         "-r", "30", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", out]
subprocess.run(args, check=True)

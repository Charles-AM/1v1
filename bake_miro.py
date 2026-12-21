"""Run in Blender background mode. Read animation-only FBXs and Miro's VRM rest pose."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from mixamo_bake import bake, bones, source, output

idle, _ = bake('Fighting Idle.fbx')
jab, impact = bake('Boxing.fbx')
assert 5 < impact < len(jab) - 8 and len(idle) > 24
print('Miro frames, idle / jab / impact:', len(idle), len(jab), impact)
data = dict(bones=bones, idle=idle, jab=jab, impact=impact)
# Trim off the incoming jab, theatrical follow-through and long idle tails.
# Source indices are zero-based after sampling at 60 Hz on Mixamo X Bot.
for key, filename, first, contact, last in [
    ('cross', 'Jab Cross.fbx', 24, 39, 66),
    ('uppercut', 'Uppercut.fbx', 17, 29, 34),
    ('roundhouse', 'Kicking.fbx', 8, 40, 79),
]:
    if (source / filename).exists():
        frames, _ = bake(filename)
        assert len(frames) > last, filename + ' needs a full length 60 fps export'
        data[key] = dict(frames=frames[first:last+1], impact=contact-first)
        print(key, 'contact', contact-first)
output.write_text(json.dumps(data, separators=(',', ':')))

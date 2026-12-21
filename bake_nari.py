"""Retarget one-handed sword attacks from X Bot to Nari's private VRM."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from mixamo_bake import bake, bones, source, output

# Keep the sword arm and torso. The game supplies the empty hand, footwork,
# head tracking and the distance-dependent angle of the jian.
joints = [i for i, name in enumerate(bones) if name.endswith(
    ('_Hips', '_Spine', '_Chest', '_UpperChest', '_R_Shoulder',
     '_R_UpperArm', '_R_LowerArm', '_R_Hand'))]
data = dict(bones=[bones[i] for i in joints], cuts={})
for key, name in [('down','Downward Slash'), ('cross','Cross Slash'), ('power','Power Slash')]:
    filename = name + '.fbx'
    if not (source / filename).is_file():
        continue
    frames, contact = bake(filename, 'RightHand')
    # Default to maximum forward reach. An optional frame range selects a
    # particular swing when a clip contains more than one action.
    trim = source / (name + '.json')
    if trim.is_file():
        first, contact, last = json.loads(trim.read_text())
    else:
        first, last = max(0, contact - 22), min(len(frames)-1, contact + 28)
    if not 0 <= first < contact < last < len(frames):
        raise ValueError(f'Check the trim for {filename} ({len(frames)} frames)')
    values = [[v for i in joints for v in frame[4*i:4*i+4]]
              for frame in frames[first:last+1]]
    data['cuts'][key] = dict(frames=values, impact=contact-first)
    print(name, len(frames), 'frames; start, impact, end:', first, contact, last)
if not data['cuts']:
    raise FileNotFoundError('Expected Downward Slash.fbx, Cross Slash.fbx or Power Slash.fbx')
output.write_text(json.dumps(data, separators=(',', ':')))

"""Run in Blender background mode. Read animation-only FBXs and Miro's VRM rest pose."""
import bpy
import json
import struct
import sys
from pathlib import Path
from mathutils import Quaternion

target, source, output = (Path(p).resolve() for p in sys.argv[sys.argv.index('--') + 1:])
mapping = dict(Hips='C_Hips', Spine='C_Spine', Spine1='C_Chest', Spine2='C_UpperChest',
               Neck='C_Neck', Head='C_Head')
for side in ('Left', 'Right'):
    for src, dst in [('Shoulder','Shoulder'), ('Arm','UpperArm'), ('ForeArm','LowerArm'),
                     ('Hand','Hand'), ('UpLeg','UpperLeg'), ('Leg','LowerLeg'), ('Foot','Foot')]:
        mapping[side + src] = side[0] + '_' + dst

with target.open('rb') as f:
    f.seek(12)
    size, kind = struct.unpack('<I4s', f.read(8))
    assert kind == b'JSON'
    nodes = json.loads(f.read(size))['nodes']
parents = {child: i for i, node in enumerate(nodes) for child in node.get('children', [])}
indices = {n['name']: i for i, n in enumerate(nodes) if 'name' in n}
bones = ['J_Bip_' + name for name in mapping.values()]
ids = [indices[name] for name in bones]
def bind(i):
    if i is None:
        return Quaternion()
    x, y, z, w = nodes[i].get('rotation', [0, 0, 0, 1])
    return bind(parents.get(i)) @ Quaternion((w, x, y, z)).normalized()
rest = {i: bind(i) for i in ids}
assert all(parents[i] in rest for i in ids[1:])

def bake(filename):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 60
    bpy.ops.import_scene.fbx(filepath=str(source / filename))
    arm, = [obj for obj in scene.objects if obj.type == 'ARMATURE']
    names = {b.name.split(':')[-1]: b for b in arm.pose.bones}
    pose = [names[name] for name in mapping]
    start, end = map(round, arm.animation_data.action.frame_range)
    origin = [p.bone.matrix_local.to_quaternion().inverted() for p in pose]
    frames, extension = [], []
    for frame in range(start, end+1):
        scene.frame_set(frame)
        # Mixamo's armature space uses the same Y-up, +Z-forward axes as this VRM.
        # Apply each bone's global rotation change to Miro, then return to local space.
        absolute = {i: p.matrix.to_quaternion() @ inv @ rest[i]
                    for i, p, inv in zip(ids, pose, origin)}
        absolute[parents[ids[0]]] = bind(parents[ids[0]])
        values = []
        for i in ids:
            q = (absolute[parents[i]].inverted() @ absolute[i]).normalized()
            values.extend(round(v, 6) for v in (q.x, q.y, q.z, q.w))
        frames.append(values)
        extension.append((names['LeftHand'].head - names['Hips'].head).z)
    return frames, extension.index(max(extension))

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

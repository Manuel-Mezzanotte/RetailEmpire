"""Mette insieme people.glb: scheletro, pezzi vicino e lontano, movimenti."""
import json
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

from kit import ROOT
from people import clips
from people.body import body
from people.piece import ZONES, bake
from people.skeleton import BONES, NAMES, Pose, palm
from people.wardrobe import PIECES
from style import people as S

FPS = 30


def motions():
    with open(os.path.join(ROOT, 'src/shared/motions.json'), encoding='utf-8') as f:
        return json.load(f)


def open_pose():
    """La posa in cui si cuociono le ombre: braccia un po' staccate, gambe un po' aperte."""
    p = Pose().trunk()
    clips.stand(p, spread=0.05)
    for s in 'lr':
        p.hang(s, forward=8, bend=22, out=30)
    return p


def skeleton():
    arm = bpy.data.armatures.new('people')
    rig = bpy.data.objects.new('people', arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (parent, head, tail) in BONES.items():
        b = arm.edit_bones.new(name)
        b.head, b.tail, b.roll = head, tail, 0
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def to_blender(piece, rig, name):
    me = bpy.data.meshes.new(name)
    me.from_pydata(piece.v, [], piece.faces)
    me.polygons.foreach_set('use_smooth', [True] * len(piece.faces))
    me.normals_split_custom_set_from_vertices([Vector(n) for n in piece.n])
    rows = [[z, 0, round(s, 4), q] for z, s, q in zip(piece.zone, piece.shade, piece.spare)]
    me.attributes.new('_DATA', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.array(rows, 'f').ravel())
    me.attributes.new('_STOUT', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', np.array(piece.stout, 'f').ravel())
    layer, at = me.uv_layers.new(name='UVMap'), np.empty(len(me.loops), 'i')
    me.loops.foreach_get('vertex_index', at)
    layer.data.foreach_set('uv', np.array(piece.uv, 'f')[at].ravel())
    me.materials.append(bpy.data.materials.get('opaque') or bpy.data.materials.new('opaque'))
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = rig
    for b in NAMES:
        ob.vertex_groups.new(name=b)
    for i, w in enumerate(piece.weights):
        for b, x in w.items():
            ob.vertex_groups[b].add([i], x, 'REPLACE')
    ob.modifiers.new('people', 'ARMATURE').object = rig


def record(rig, name, seconds, pose_at):
    """Scrive un movimento: una posa ogni trentesimo di secondo."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    bones, n = rig.data.bones, round(seconds * FPS)
    for f in range(n + 1):
        pose = pose_at(f / n)
        for b in NAMES:
            rest, parent, pb = bones[b].matrix_local, BONES[b][0], rig.pose.bones[b]
            if parent:
                basis = bones[b].convert_local_to_pose(pose[b] @ rest, rest, parent_matrix=pose[parent] @ bones[parent].matrix_local,
                                                       parent_matrix_local=bones[parent].matrix_local, invert=True)
            else:
                basis = bones[b].convert_local_to_pose(pose[b] @ rest, rest, invert=True)
            loc, rot, _ = basis.decompose()
            pb.rotation_mode = 'QUATERNION'
            if f and rot.dot(pb.rotation_quaternion) < 0:
                rot.negate()
            pb.location, pb.rotation_quaternion = loc, rot
            pb.keyframe_insert('rotation_quaternion', frame=f, group=b)
            if b in ('hips', 'prop'):
                pb.keyframe_insert('location', frame=f, group=b)


def people(phase):
    bpy.context.scene.render.fps = FPS
    rig, sums, pose = skeleton(), [0, 0], open_pose()
    points = []
    for lod, tag in enumerate(('near', 'far')):
        made = [make(lod) for make in (body, *PIECES)]
        for piece in made:
            bake(piece, [q for q in made if q is not piece], pose)
            to_blender(piece, rig, f'{piece.name}_{tag}')
            points.append(f'{piece.name}_{tag}')
            sums[lod] += piece.triangles()
            print(f'·   {piece.name}_{tag}: {piece.triangles()} triangoli')
    rig.animation_data_create()
    for name, info in motions().items():
        if info['phase'] <= phase and name in clips.CLIPS:
            record(rig, name, info['seconds'], clips.CLIPS[name])
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.location, pb.rotation_quaternion = (0, 0, 0), (1, 0, 0, 0)
    rig['zones'] = ZONES
    # il centro del palmo, da muovere con l'osso della mano: già negli assi del gioco
    rig['palms'] = [round(v, 4) for x in (1, -1) for v in (lambda q: (q.x, q.z, -q.y))(palm(x))]
    entry = {'triangles': sums, 'zones': [z['name'] for z in ZONES], 'points': points}
    return entry, {'export_animations': True, 'export_animation_mode': 'ACTIONS', 'export_force_sampling': True, 'export_frame_step': 1,
                   'export_optimize_animation_size': False, 'export_skins': True, 'export_rest_position_armature': True,
                   'export_anim_single_armature': True, 'export_texcoords': True}

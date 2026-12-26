# -*- coding: utf-8 -*-
"""KRATEUS FIT — Arm Circles (Círculos com os braços) em 3D no Blender.

Correção do teste 2D: usa o modelo anatômico 3D com esqueleto (human-muscle-rig,
CC BY 4.0 — ver sources/received-v19-animacoes/anatomy-real/package/ATTRIBUTION.md),
já com skinning/weight painting por vértices. Não há recortes rígidos: os braços
são parte da mesma malha e giram em torno das articulações reais dos ombros
(heads dos bones upper_arm_l/r), com os bones auxiliares de ease (pesos 0.5/0.75)
acompanhando o movimento para suavizar a deformação dos ombros/deltoides.

Movimento: braços estendidos lateralmente (cotovelos estendidos) descrevem
pequenos círculos contínuos em profundidade (rotação em Z + rotação em Y em
quadratura). Tronco, cabeça e pernas ficam imóveis. Câmera ortográfica frontal
fixa. 1024x1024, 30 FPS, 60 quadros = 2 s/ciclo; quadro 61 == quadro 1.

Executar pelo Blender MCP:
    exec(compile(open(r'.../blender/krateus_arm_circles_3d.py', encoding='utf-8').read(),
                 'krateus_arm_circles_3d.py', 'exec'))
Render:
    render_preview()      # 12 quadros distribuídos no ciclo (reports/arm-circles-3d/preview-rgba)
    render_all_frames()   # 60 quadros RGBA (assets/generated/arm-circles-3d/frames-rgba)
"""
import bpy
import math
import os
import json
import time

import numpy as np
from mathutils import Vector, Quaternion

ROOT = 'C:/Users/User/Documents/Projetos/Crateús Academia'
GLB = ROOT + '/sources/received-v19-animacoes/anatomy-real/male.glb'
OUT_DIR = ROOT + '/assets/generated/arm-circles-3d'
FRAMES_RGBA = OUT_DIR + '/frames-rgba'
PREVIEW_RGBA = ROOT + '/reports/arm-circles-3d/preview-rgba'
BLEND = ROOT + '/blender/krateus-arm-circles-3d.blend'

RES = 1024
FPS = 30
N_FRAMES = 60
BASE_ELEV_DEG = 81.0
CIRCLE_AMP_DEG = 7.5
CAM_ORTHO = 2.05
CAM_Z = 0.83
PREVIEW_FRAMES = [1, 6, 11, 16, 21, 26, 31, 36, 41, 46, 51, 56]
ACTION_NAME = 'Arm_Circles_KRATEUS'

# Células da paleta (UV.x * 512) dos deltoides (anterior/lateral/posterior) e do
# trapézio (superior/médio/inferior), incluindo os patches que os cobrem.
RED_CELLS = {
    150, 151, 152, 153, 178, 179, 180, 181, 182, 183, 184, 185,
    356, 357, 360, 361, 362, 363, 370, 371, 374, 375, 376, 377,
    380, 381, 382, 383,
}
EASE_BONES = [('upper_arm_ease1', 0.5), ('upper_arm_ease2', 0.75)]


def _scene():
    return bpy.context.scene


def _clean_previous():
    sc = _scene()
    for ob in list(sc.objects):
        if ob.name.startswith(('KRATEUS_', 'human-muscle-rig', 'Armature', 'Cam_KRATEUS', 'Luz_KRATEUS')):
            bpy.data.objects.remove(ob, do_unlink=True)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)


def _import_rig():
    _clean_previous()
    t0 = time.time()
    bpy.ops.import_scene.gltf(filepath=GLB)
    print('GLB_IMPORT_S', round(time.time() - t0, 2))
    sc = _scene()
    arm = next(o for o in sc.objects if o.type == 'ARMATURE')
    mesh = next(o for o in sc.objects if o.type == 'MESH' and o.name.startswith('human-muscle-rig'))
    # O GLB traz clipes de outros exercícios; descartamos para sobrar só o nosso.
    for o in (arm, mesh):
        if o.animation_data:
            o.animation_data_clear()
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    arm.name = 'KRATEUS_Rig'
    mesh.name = 'KRATEUS_Corpo'
    for o in sc.objects:
        if o.name.startswith('Icosphere'):
            o.hide_render = True
            o.hide_viewport = True
    for pb in arm.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()
    return arm, mesh


def _copy_tinted_material(src, name, kind, tint=None):
    old = bpy.data.materials.get(name)
    if old:
        bpy.data.materials.remove(old)
    mat = src.copy()
    mat.name = name
    nt = mat.node_tree
    tex = next(n for n in nt.nodes if n.type == 'TEX_IMAGE')
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    for l in list(bsdf.inputs['Base Color'].links):
        nt.links.remove(l)
    if kind == 'multiply':
        mix = nt.nodes.new('ShaderNodeMixRGB')
        mix.name = 'KRATEUS_Tinta'
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1.0
        mix.inputs[2].default_value = (*tint, 1.0)
        nt.links.new(tex.outputs['Color'], mix.inputs[1])
        nt.links.new(mix.outputs['Color'], bsdf.inputs['Base Color'])
    elif kind == 'redramp':
        # Converte o gradiente cinza da paleta num gradiente vermelho saturado,
        # preservando o sombreado anatômico original (8 tons por músculo).
        bw = nt.nodes.new('ShaderNodeRGBToBW')
        nt.links.new(tex.outputs['Color'], bw.inputs['Color'])
        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.name = 'KRATEUS_RampaVermelha'
        cr = ramp.color_ramp
        cr.interpolation = 'LINEAR'
        cr.elements[0].position = 0.16
        cr.elements[0].color = (0.24, 0.009, 0.006, 1.0)
        cr.elements[1].position = 0.72
        cr.elements[1].color = (1.0, 0.105, 0.075, 1.0)
        mid = cr.elements.new(0.46)
        mid.color = (0.72, 0.042, 0.028, 1.0)
        nt.links.new(bw.outputs['Val'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    return mat


def _setup_materials(mesh):
    """Mantém a estética anatômica em cinza; pinta de vermelho só deltoides/trapézios.
    A paleta original (UV.x = célula do músculo, UV.y = tom) é preservada via
    multiplicação/rampa, então o sombreamento anatômico continua visível."""
    me = mesh.data
    src = me.materials[0]  # 'muscles' original (paleta cinza)
    gray = _copy_tinted_material(src, 'KRATEUS_MusculosCinza', 'multiply', (0.70, 0.74, 0.81))
    red = _copy_tinted_material(src, 'KRATEUS_MusculosVermelho', 'redramp')
    me.materials[0] = gray
    me.materials.append(red)  # índice 4

    nl = len(me.loops)
    uv = np.zeros(nl * 2, dtype=np.float32)
    me.uv_layers.active.data.foreach_get('uv', uv)
    u = uv.reshape(-1, 2)[:, 0]
    ls = np.zeros(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get('loop_start', ls)
    mi = np.zeros(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get('material_index', mi)
    cells = np.floor(u[ls] * 512.0).astype(np.int32)
    red_arr = np.array(sorted(RED_CELLS), dtype=np.int32)
    red_mask = (mi == 0) & np.isin(cells, red_arr)
    out = mi.copy()
    out[red_mask] = 4
    me.polygons.foreach_set('material_index', out)
    me.update()
    print('RED_FACES', int(red_mask.sum()), 'of', int((mi == 0).sum()), 'muscle faces')
    return int(red_mask.sum())


def _setup_world_camera_lights():
    sc = _scene()
    world = bpy.data.worlds.get('KRATEUS_World') or bpy.data.worlds.new('KRATEUS_World')
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)
    bg.inputs['Strength'].default_value = 0.16

    camd = bpy.data.cameras.get('Cam_KRATEUS') or bpy.data.cameras.new('Cam_KRATEUS')
    camd.type = 'ORTHO'
    camd.ortho_scale = CAM_ORTHO
    cam = bpy.data.objects.get('Cam_KRATEUS')
    if not cam:
        cam = bpy.data.objects.new('Cam_KRATEUS', camd)
        sc.collection.objects.link(cam)
    cam.location = (0.0, -6.0, CAM_Z)
    cam.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    sc.camera = cam

    def area(name, loc, target, energy, size):
        ld = bpy.data.lights.get(name) or bpy.data.lights.new(name, 'AREA')
        ld.energy = energy
        ld.size = size
        ld.shape = 'DISK'
        lo = bpy.data.objects.get(name)
        if not lo:
            lo = bpy.data.objects.new(name, ld)
            sc.collection.objects.link(lo)
        lo.location = loc
        direction = Vector(target) - Vector(loc)
        lo.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return lo

    area('Luz_KRATEUS_Key', (-2.2, -3.6, 3.0), (0.0, -0.1, 1.1), 300.0, 2.5)
    area('Luz_KRATEUS_Fill', (2.6, -2.8, 1.6), (0.0, -0.1, 1.0), 55.0, 3.0)
    area('Luz_KRATEUS_Rim', (0.5, 2.5, 3.2), (0.0, 0.0, 1.2), 110.0, 2.0)


def _setup_render():
    sc = _scene()
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = RES
    sc.render.resolution_y = RES
    sc.render.resolution_percentage = 100
    sc.render.fps = FPS
    sc.render.fps_base = 1.0
    sc.frame_start = 1
    sc.frame_end = N_FRAMES
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 30
    sc.render.use_file_extension = True
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.display_settings.display_device = 'sRGB'


def _arm_bases(arm):
    """Rotação (mundo) que leva cada braço da posição anatômica (caído) à posição
    lateral estendida, com pivô no ombro (head do upper_arm)."""
    bases = {}
    e = math.radians(BASE_ELEV_DEG)
    for side, sgn in (('l', 1.0), ('r', -1.0)):
        sh = arm.data.bones['upper_arm_' + side].head_local
        el = arm.data.bones['forearm_' + side].head_local
        rest_dir = (el - sh).normalized()
        target = Vector((sgn * math.sin(e), 0.0, -math.cos(e)))
        bases[side] = (sgn, rest_dir.rotation_difference(target))
    return bases


def _scale_quat(q, factor):
    if abs(factor - 1.0) < 1e-9:
        return q.copy()
    axis, angle = q.to_axis_angle()
    if angle < 1e-9:
        return Quaternion((1.0, 0.0, 0.0, 0.0))
    return Quaternion(axis, angle * factor)


def _frame_quats(arm, bases, frame):
    """Círculos em profundidade: alpha (yaw, Z) e beta (elevação, Y) em quadratura.
    O sinal é espelhado por lado para os dois braços subirem/avançarem juntos."""
    theta = 2.0 * math.pi * ((frame - 1) % N_FRAMES) / N_FRAMES
    amp = math.radians(CIRCLE_AMP_DEG)
    alpha = amp * math.cos(theta)
    beta = amp * math.sin(theta)
    out = {}
    for side, (sgn, q_base) in bases.items():
        q_world = (Quaternion((0.0, 0.0, 1.0), -sgn * alpha)
                   @ Quaternion((0.0, 1.0, 0.0), -sgn * beta)
                   @ q_base)
        for bone, factor in [('upper_arm_' + side, 1.0)] + [(n + '_' + side, f) for n, f in EASE_BONES]:
            r0 = arm.data.bones[bone].matrix_local.to_quaternion()
            out[bone] = r0.inverted() @ _scale_quat(q_world, factor) @ r0
    return out


def _animate(arm):
    bases = _arm_bases(arm)
    arm.animation_data_create()
    last = {}
    for f in range(1, N_FRAMES + 1):
        quats = _frame_quats(arm, bases, f)
        for bone, q in quats.items():
            pb = arm.pose.bones[bone]
            if bone in last and q.dot(last[bone]) < 0.0:
                q = -q
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = q
            pb.keyframe_insert(data_path='rotation_quaternion', frame=f)
            last[bone] = q
    action = arm.animation_data.action
    if action:
        action.name = ACTION_NAME
        try:
            for fc in action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
        except Exception:
            try:
                for layer in action.layers:
                    for strip in layer.strips:
                        for bag in strip.channelbags:
                            for fc in bag.fcurves:
                                for kp in fc.keyframe_points:
                                    kp.interpolation = 'LINEAR'
            except Exception as exc:
                print('INTERP_WARN', repr(exc))
    _scene().frame_set(1)
    bpy.context.view_layer.update()


def build():
    arm, mesh = _import_rig()
    red_faces = _setup_materials(mesh)
    _setup_world_camera_lights()
    _setup_render()
    _animate(arm)
    sc = _scene()
    sc.frame_set(1)
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(PREVIEW_RGBA, exist_ok=True)
    os.makedirs(os.path.dirname(BLEND), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND)
    meta = {
        'exercise': 'Arm_Circles', 'name': 'Círculos com os braços',
        'source': 'sources/received-v19-animacoes/anatomy-real/male.glb',
        'attribution': 'human-muscle-rig © 2026 Robin Neubauer (CC BY 4.0); BodyParts3D © DBCLS (CC BY 4.0)',
        'resolution': RES, 'fps': FPS, 'frames': N_FRAMES, 'durationSeconds': N_FRAMES / FPS,
        'baseElevationDeg': BASE_ELEV_DEG, 'circleAmplitudeDeg': CIRCLE_AMP_DEG,
        'camera': {'type': 'ORTHO', 'orthoScale': CAM_ORTHO, 'location': [0, -6, CAM_Z]},
        'redFaces': red_faces,
        'redCells': sorted(RED_CELLS),
        'note': 'Prévia local para aprovação. Não integrado ao HTML nem ao CSV oficial. Revisão profissional pendente.',
    }
    os.makedirs(os.path.dirname(PREVIEW_RGBA), exist_ok=True)
    with open(os.path.dirname(PREVIEW_RGBA) + '/build.json', 'w', encoding='utf-8') as fh:
        json.dump(meta, fh, ensure_ascii=False, indent=2)
    print('BUILD_OK', json.dumps({'redFaces': red_faces, 'frames': N_FRAMES, 'fps': FPS, 'res': RES}))
    return arm, mesh


def _render_to(path):
    sc = _scene()
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def render_frame(frame, path):
    sc = _scene()
    sc.frame_set(frame)
    bpy.context.view_layer.update()
    _render_to(path)


def render_preview():
    os.makedirs(PREVIEW_RGBA, exist_ok=True)
    t0 = time.time()
    for f in PREVIEW_FRAMES:
        render_frame(f, PREVIEW_RGBA + '/frame-%03d.png' % f)
        print('PREVIEW_FRAME', f, 't', round(time.time() - t0, 1))
    print('PREVIEW_OK', len(PREVIEW_FRAMES), 'frames in %.1fs' % (time.time() - t0))


def render_all_frames():
    os.makedirs(FRAMES_RGBA, exist_ok=True)
    t0 = time.time()
    for f in range(1, N_FRAMES + 1):
        render_frame(f, FRAMES_RGBA + '/frame-%03d.png' % f)
        if f % 10 == 0:
            print('RENDER_FRAME', f, 't', round(time.time() - t0, 1))
    print('RENDER_ALL_OK', N_FRAMES, 'frames in %.1fs' % (time.time() - t0))


# Execução direta via MCP: reconstrói o que faltar (FORCE_REBUILD=1 recria do zero).
if globals().get('FORCE_REBUILD', False) or not (
        bpy.data.objects.get('KRATEUS_Rig') and bpy.data.objects.get('KRATEUS_Corpo')):
    build()

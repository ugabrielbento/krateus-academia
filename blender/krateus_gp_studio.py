# KRATEUS FIT — estúdio de amostras 2D em Grease Pencil v3 (Blender 5.3.1 via MCP).
# Gera, por exercício, 16 quadros 352x352, fundo branco, corpo cinza, músculos trabalhados em vermelho,
# equipamento padronizado e movimento contínuo. As amostras ficam FORA do app até revisão/aprovação.
# Execução via MCP: define KRATEUS_SAMPLE (Arm_Circles | Bodyweight_Squat | Chin-Up) e executa este arquivo.
import bpy
import math
import os

ROOT = 'C:/Users/User/Documents/Projetos/Crateús Academia'
SAMPLE = os.environ.get('KRATEUS_SAMPLE', 'Arm_Circles')
FRAME_COUNT = 16
FPS = 12
ORTHO_SCALE = 4.3
RES = 352
FLOOR_Z = -1.55
OUT = ROOT + '/blender/gp-samples/' + SAMPLE
FRAMES = OUT + '/frames'
os.makedirs(FRAMES, exist_ok=True)

scene = bpy.context.scene
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)

# ---------------- Paleta (scene-linear) ----------------
def lin(hex_color):
    h = hex_color.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)

COL = {
    'body': lin('#aeb6c0'), 'body_light': lin('#c8cfd7'), 'body_dark': lin('#7f8a97'),
    'ink': lin('#1f2933'), 'red': lin('#df262b'), 'red_dark': lin('#a4141a'),
    'floor': lin('#e8ebef'), 'equip': lin('#56616e'), 'equip_light': lin('#8d99a6'),
    'white': (1.0, 1.0, 1.0, 1.0),
}

# ---------------- Objeto Grease Pencil, materiais e primitivas ----------------
gp = bpy.data.grease_pencils.new('KRATEUS_GP_' + SAMPLE)
ob = bpy.data.objects.new('KRATEUS_GP_' + SAMPLE, gp)
scene.collection.objects.link(ob)

def make_gp_material(key, stroke=None, fill=None):
    m = bpy.data.materials.get('GP21_' + SAMPLE + '_' + key) or bpy.data.materials.new('GP21_' + SAMPLE + '_' + key)
    if not m.is_grease_pencil:
        bpy.data.materials.create_gpencil_data(m)
    g = m.grease_pencil
    g.stroke_style = 'SOLID'
    g.fill_style = 'SOLID'
    g.show_stroke = stroke is not None
    g.show_fill = fill is not None
    if stroke is not None:
        g.color = stroke
        m.diffuse_color = stroke
    if fill is not None:
        g.fill_color = fill
    return m

def add_mat(key, stroke=None, fill=None):
    gp.materials.append(make_gp_material(key, stroke, fill))
    return len(gp.materials) - 1

MAT = {
    'fill_body': add_mat('fill_body', fill=COL['body']),
    'fill_light': add_mat('fill_light', fill=COL['body_light']),
    'fill_floor': add_mat('fill_floor', fill=COL['floor']),
    'fill_red': add_mat('fill_red', fill=COL['red']),
    'fill_ink': add_mat('fill_ink', fill=COL['ink']),
    'fill_equip': add_mat('fill_equip', fill=COL['equip']),
    'fill_equip_light': add_mat('fill_equip_light', fill=COL['equip_light']),
    'stroke_ink': add_mat('stroke_ink', stroke=COL['ink']),
    'stroke_body': add_mat('stroke_body', stroke=COL['body']),
    'stroke_body_light': add_mat('stroke_body_light', stroke=COL['body_light']),
    'stroke_equip': add_mat('stroke_equip', stroke=COL['equip']),
    'stroke_equip_light': add_mat('stroke_equip_light', stroke=COL['equip_light']),
    'stroke_red': add_mat('stroke_red', stroke=COL['red']),
    'stroke_red_dark': add_mat('stroke_red_dark', stroke=COL['red_dark']),
}

_fill_seq = [0]
def next_fill_id():
    _fill_seq[0] += 1
    return _fill_seq[0]

def chaikin(points, iterations=2, closed=True):
    pts = list(points)
    for _ in range(iterations):
        nxt = []
        n = len(pts)
        limit = n if closed else n - 1
        for i in range(limit):
            p0 = pts[i]
            p1 = pts[(i + 1) % n]
            nxt.append((0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]))
            nxt.append((0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]))
        if not closed:
            nxt.append(pts[-1])
        pts = nxt
    return pts

def ellipse(cx, cz, rx, rz, n=36, rot=0.0):
    pts = []
    cr, sr = math.cos(rot), math.sin(rot)
    for i in range(n):
        a = 2 * math.pi * i / n
        x, z = rx * math.cos(a), rz * math.sin(a)
        pts.append((cx + x * cr - z * sr, cz + x * sr + z * cr))
    return pts

def arc_points(p0, p1, p2, n=9):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
        z = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
        pts.append((x, z))
    return pts

def translate(pts, dx, dz):
    return [(x + dx, z + dz) for x, z in pts]

def lerp(p, q, t):
    return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)

def add_fill(drawing, pts, mat):
    d = drawing
    d.add_strokes([len(pts)])
    s = d.strokes[-1]
    s.material_index = mat
    s.fill_id = next_fill_id()
    s.hide_stroke = True
    s.cyclic = True
    for p, (x, z) in zip(s.points, pts):
        p.position = (x, 0.0, z)
        p.opacity = 1.0
    d.tag_positions_changed()
    return s

def add_stroke(drawing, pts, mat, radius, cyclic=False, opacity=1.0):
    d = drawing
    d.add_strokes([len(pts)])
    s = d.strokes[-1]
    s.material_index = mat
    s.cyclic = cyclic
    s.fill_id = 0
    radii = [radius] * len(pts) if isinstance(radius, (int, float)) else list(radius)
    for p, (x, z), r in zip(s.points, pts, radii):
        p.position = (x, 0.0, z)
        p.radius = r
        p.opacity = opacity
    d.tag_positions_changed()
    return s

# ---------------- Anatomia estilizada reutilizável (vista frontal, plano XZ) ----------------
# Tronco local: origem no centro do quadril; topo do tronco ~1.335, ombros ~1.215.
TORSO_CTRL = [
    (0.00, 1.335), (0.22, 1.315), (0.39, 1.270), (0.462, 1.190), (0.447, 1.040),
    (0.390, 0.790), (0.335, 0.550), (0.305, 0.360), (0.322, 0.180), (0.286, 0.000),
    (0.145, -0.065), (-0.145, -0.065), (-0.286, 0.000), (-0.322, 0.180), (-0.305, 0.360),
    (-0.335, 0.550), (-0.390, 0.790), (-0.447, 1.040), (-0.462, 1.190), (-0.390, 1.270), (-0.22, 1.315),
]
TORSO_LOCAL = chaikin(TORSO_CTRL, 2)
HEAD_LOCAL_Z = 1.64

def draw_floor_shadow(drawing):
    add_fill(drawing, ellipse(0.0, FLOOR_Z, 0.66, 0.050, 40), MAT['fill_floor'])

def draw_neck(drawing, base_z, dx=0.0):
    d = drawing
    p0, p1 = (dx, base_z + 1.24), (dx, base_z + 1.56)
    add_stroke(d, [p0, p1], MAT['stroke_ink'], 0.078)
    add_stroke(d, [p0, p1], MAT['stroke_body'], 0.065)

def draw_torso_head(drawing, dx, dz):
    d = drawing
    draw_neck(d, dz, dx)  # pescoço na mesma camada, atrás do tronco e da cabeça
    torso = translate(TORSO_LOCAL, dx, dz)
    add_fill(d, torso, MAT['fill_body'])
    # luz suave e discreta nas laterais do tronco
    add_fill(d, translate(ellipse(-0.10, 0.78, 0.070, 0.27, 28, rot=0.10), dx, dz), MAT['fill_light'])
    add_stroke(d, torso, MAT['stroke_ink'], 0.0115, cyclic=True)
    # referências anatômicas discretas: peitoral, linha média e abdômen
    add_stroke(d, translate(arc_points((-0.235, 1.115), (0.0, 1.055), (0.235, 1.115), 11), dx, dz), MAT['stroke_ink'], 0.0065, opacity=0.55)
    add_stroke(d, translate([(0.0, 1.055), (0.0, 0.555)], dx, dz), MAT['stroke_ink'], 0.0060, opacity=0.35)
    for zz in (0.93, 0.80, 0.67):
        add_stroke(d, translate([(-0.085, zz), (0.085, zz)], dx, dz), MAT['stroke_ink'], 0.0050, opacity=0.28)
    # orelhas e cabeça sem traços faciais
    head_c = (dx, dz + HEAD_LOCAL_Z)
    for side in (-1, 1):
        add_fill(d, ellipse(head_c[0] + side * 0.212, head_c[1] - 0.010, 0.036, 0.060, 20), MAT['fill_light'])
    add_fill(d, ellipse(head_c[0], head_c[1], 0.212, 0.262, 40), MAT['fill_body'])
    add_stroke(d, ellipse(head_c[0], head_c[1], 0.212, 0.262, 40), MAT['stroke_ink'], 0.0115, cyclic=True)

def draw_leg_standing(drawing, hip_z, side):
    d = drawing
    hip = (side * 0.175, hip_z)
    knee = (side * 0.205, hip_z - 0.585)
    ankle = (side * 0.235, hip_z - 1.165)
    toe = (side * 0.335, hip_z - 1.225)
    add_stroke(d, [hip, knee, ankle], MAT['stroke_ink'], [0.104, 0.092, 0.077])
    add_stroke(d, [ankle, toe], MAT['stroke_ink'], 0.072)
    add_stroke(d, [hip, knee, ankle], MAT['stroke_body'], [0.092, 0.080, 0.065])
    add_stroke(d, [ankle, toe], MAT['stroke_body'], 0.059)
    add_fill(d, ellipse(knee[0], knee[1], 0.050, 0.050, 24), MAT['fill_light'])

def draw_arm(drawing, shoulder, elbow, hand, r_sh=0.066, r_el=0.055, r_hand=0.047, hand_rx=0.058, hand_rz=0.073):
    d = drawing
    radii = [r_sh, r_el, r_hand]
    add_stroke(d, [shoulder, elbow, hand], MAT['stroke_ink'], [r + 0.009 for r in radii])
    add_stroke(d, [shoulder, elbow, hand], MAT['stroke_body'], radii)
    add_fill(d, ellipse(hand[0], hand[1], hand_rx + 0.009, hand_rz + 0.009, 24), MAT['fill_ink'])
    add_fill(d, ellipse(hand[0], hand[1], hand_rx, hand_rz, 24), MAT['fill_body'])

def draw_red_ellipse(drawing, cx, cz, rx, rz, rot=0.0):
    add_fill(drawing, ellipse(cx, cz, rx, rz, 32, rot), MAT['fill_red'])
    add_stroke(drawing, ellipse(cx, cz, rx, rz, 32, rot), MAT['stroke_red_dark'], 0.0065, cyclic=True)

def solve_two_bone(p0, p2, l1, l2, side):
    dx, dz = p2[0] - p0[0], p2[1] - p0[1]
    dist = max(0.001, math.hypot(dx, dz))
    dist = min(dist, l1 + l2 - 0.001)
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(0.0, l1 * l1 - a * a))
    ux, uz = dx / math.hypot(dx, dz), dz / math.hypot(dx, dz)
    px, pz = p0[0] + ux * a, p0[1] + uz * a
    nx, nz = -uz, ux
    c1 = (px + nx * h, pz + nz * h)
    c2 = (px - nx * h, pz - nz * h)
    if side == 0:
        return c1 if c1[1] < c2[1] else c2
    return c1 if side * c1[0] > side * c2[0] else c2

# ---------------- Camadas do estúdio ----------------
L_EQUIP = gp.layers.new('01_Equipamento_Fundo')
L_LIMBS = gp.layers.new('02_Membros')
L_TORSO = gp.layers.new('03_Tronco_Cabeca')
L_MUSCLES = gp.layers.new('04_Musculos_Trabalhados')
L_FRONT = gp.layers.new('05_Frente')
for layer in gp.layers:
    layer.use_lights = False
    layer.opacity = 1.0

def new_drawing(layer, frame):
    return layer.frames.new(frame).drawing

# ---------------- Amostra 1: Círculos com os braços (Ombros + Trapézio) ----------------
def build_arm_circles():
    d_eq = new_drawing(L_EQUIP, 1)
    draw_floor_shadow(d_eq)
    hip_z = -0.25
    for f in range(1, FRAME_COUNT + 1):
        phase = 2 * math.pi * (f - 1) / FRAME_COUNT
        d_limbs = new_drawing(L_LIMBS, f)
        for side in (-1, 1):
            draw_leg_standing(d_limbs, hip_z, side)
        should_z = hip_z + 1.215
        for side in (-1, 1):
            sx, sz = side * 0.50, should_z
            reach = 0.82 * (1.0 + 0.09 * math.cos(phase))
            dz = 0.185 * math.sin(phase)
            hand = (sx + side * reach, sz + dz)
            elbow = (sx + side * reach * 0.52, sz + dz * 0.55)
            draw_arm(d_limbs, (sx, sz), elbow, hand, r_sh=0.066, r_el=0.055, r_hand=0.047)
        d_torso = new_drawing(L_TORSO, f)
        draw_torso_head(d_torso, 0.0, hip_z)
        d_mus = new_drawing(L_MUSCLES, f)
        for side in (-1, 1):
            traps = arc_points((side * 0.085, hip_z + 1.355), (side * 0.250, hip_z + 1.335), (side * 0.405, hip_z + 1.270), 9)
            add_stroke(d_mus, traps, MAT['stroke_ink'], 0.055)
            add_stroke(d_mus, traps, MAT['stroke_red'], 0.043)
        for side in (-1, 1):
            draw_red_ellipse(d_mus, side * 0.478, should_z, 0.136, 0.156, side * 0.12)

# ---------------- Amostra 2: Agachamento livre (Quadríceps + Glúteos/Posteriores) ----------------
def build_squat():
    d_eq = new_drawing(L_EQUIP, 1)
    draw_floor_shadow(d_eq)
    hip_base = -0.25
    ank = {s: (s * 0.245, -1.415) for s in (-1, 1)}
    toe = {s: (s * 0.345, -1.475) for s in (-1, 1)}
    for f in range(1, FRAME_COUNT + 1):
        t = (f - 1) / FRAME_COUNT
        s = (1.0 - math.cos(2 * math.pi * t)) / 2.0
        hip_z = hip_base - 0.52 * s
        d_limbs = new_drawing(L_LIMBS, f)
        knees = {}
        for side in (-1, 1):
            hip = (side * 0.175, hip_z)
            knee = solve_two_bone(hip, ank[side], 0.584, 0.584, side)
            knees[side] = knee
            add_stroke(d_limbs, [ank[side], toe[side]], MAT['stroke_ink'], 0.072)
            add_stroke(d_limbs, [hip, knee, ank[side]], MAT['stroke_ink'], [0.104, 0.092, 0.077])
            add_stroke(d_limbs, [ank[side], toe[side]], MAT['stroke_body'], 0.059)
            add_stroke(d_limbs, [hip, knee, ank[side]], MAT['stroke_body'], [0.092, 0.080, 0.065])
            add_fill(d_limbs, ellipse(knee[0], knee[1], 0.050, 0.050, 24), MAT['fill_light'])
        d_torso = new_drawing(L_TORSO, f)
        draw_torso_head(d_torso, 0.0, hip_z)
        # braços à frente do tronco (camada de frente), acompanhando o quadril
        d_front = new_drawing(L_FRONT, f)
        for side in (-1, 1):
            sh = (side * 0.50, hip_z + 1.215)
            el = (side * 0.405, hip_z + 0.930)
            hand = (side * 0.120, hip_z + 0.760)
            draw_arm(d_front, sh, el, hand, r_sh=0.066, r_el=0.055, r_hand=0.047, hand_rx=0.054, hand_rz=0.066)
        d_mus = new_drawing(L_MUSCLES, f)
        for side in (-1, 1):
            hip = (side * 0.175, hip_z)
            knee = knees[side]
            # quadríceps (principal) ao longo da coxa, acompanhando o joelho
            quad_pts = [lerp(hip, knee, 0.17), lerp(hip, knee, 0.52), lerp(hip, knee, 0.89)]
            quad_radii = [0.046, 0.060, 0.050]
            add_stroke(d_mus, quad_pts, MAT['stroke_red_dark'], [r + 0.008 for r in quad_radii])
            add_stroke(d_mus, quad_pts, MAT['stroke_red'], quad_radii)
            # glúteos (secundário), visíveis nas laterais do quadril
            draw_red_ellipse(d_mus, side * 0.255, hip_z + 0.035, 0.105, 0.150, side * 0.16)
            # posteriores da coxa: faixa lateral visível na vista frontal
            h_pts = [lerp(hip, knee, 0.46), lerp(hip, knee, 0.78)]
            add_stroke(d_mus, [(p[0] + side * 0.070, p[1]) for p in h_pts], MAT['stroke_red'], [0.026, 0.030])

# ---------------- Amostra 3: Barra fixa supinada (Dorsais + Bíceps/Antebraços/Meio das costas) ----------------
def build_chin_up():
    bar_z = 1.58
    hand_x = 0.34
    # estrutura padronizada: postes + barra + bases, em cinza/contorno, atrás do corpo
    d_eq = new_drawing(L_EQUIP, 1)
    for side in (-1, 1):
        post_x = side * 0.99
        for mat, r in ((MAT['stroke_ink'], 0.056), (MAT['stroke_equip'], 0.042)):
            add_stroke(d_eq, [(post_x, -1.90), (post_x, 1.62)], mat, r)
        for mat, r in ((MAT['stroke_ink'], 0.042), (MAT['stroke_equip'], 0.031)):
            add_stroke(d_eq, [(side * 0.62, -1.90), (side * 1.36, -1.90)], mat, r)
        add_fill(d_eq, ellipse(post_x, 1.62, 0.050, 0.050, 24), MAT['fill_equip'])
    for mat, r in ((MAT['stroke_ink'], 0.046), (MAT['stroke_equip'], 0.033)):
        add_stroke(d_eq, [(-1.05, bar_z), (1.05, bar_z)], mat, r)
    add_stroke(d_eq, [(-0.86, bar_z + 0.036), (0.86, bar_z + 0.036)], MAT['stroke_equip_light'], 0.008, opacity=0.75)
    for side in (-1, 1):
        add_fill(d_eq, ellipse(side * hand_x, bar_z, 0.060, 0.040, 24), MAT['fill_equip_light'])
        add_fill(d_eq, ellipse(side * 0.995, bar_z, 0.048, 0.048, 24), MAT['fill_equip'])
    for f in range(1, FRAME_COUNT + 1):
        t = (f - 1) / FRAME_COUNT
        s = (1.0 - math.cos(2 * math.pi * t)) / 2.0  # 0 = pendurado, 1 = queixo próximo da barra
        shoulder_z = 0.411 + 0.420 * s
        hip_z = shoulder_z - 1.215
        d_limbs = new_drawing(L_LIMBS, f)
        for side in (-1, 1):
            hip = (side * 0.175, hip_z)
            knee = (side * 0.185, hip_z - 0.560)
            ankle = (side * 0.225, hip_z - 1.105)
            toe = (side * 0.255, hip_z - 1.195)
            add_stroke(d_limbs, [hip, knee, ankle], MAT['stroke_ink'], [0.104, 0.092, 0.077])
            add_stroke(d_limbs, [ankle, toe], MAT['stroke_ink'], 0.072)
            add_stroke(d_limbs, [hip, knee, ankle], MAT['stroke_body'], [0.092, 0.080, 0.065])
            add_stroke(d_limbs, [ankle, toe], MAT['stroke_body'], 0.059)
            add_fill(d_limbs, ellipse(knee[0], knee[1], 0.050, 0.050, 24), MAT['fill_light'])
        arm_geo = {}
        for side in (-1, 1):
            sh = (side * 0.50, shoulder_z)
            hand = (side * hand_x, bar_z)
            elbow = solve_two_bone(sh, hand, 0.62, 0.56, side)
            arm_geo[side] = (sh, elbow, hand)
            draw_arm(d_limbs, sh, elbow, hand, r_sh=0.068, r_el=0.058, r_hand=0.046, hand_rx=0.050, hand_rz=0.040)
            # reforço da pegada sobre a barra
            add_fill(d_limbs, ellipse(hand[0], hand[1] + 0.004, 0.044, 0.034, 20), MAT['fill_light'])
        d_torso = new_drawing(L_TORSO, f)
        draw_torso_head(d_torso, 0.0, hip_z)
        d_mus = new_drawing(L_MUSCLES, f)
        # dorsais (principal) e meio das costas: faixas vermelhas nas laterais do tronco
        for side in (-1, 1):
            lat_c = (side * 0.330, shoulder_z - 0.470)
            draw_red_ellipse(d_mus, lat_c[0], lat_c[1], 0.105, 0.335, side * 0.18)
            add_stroke(d_mus, arc_points((side * 0.105, shoulder_z - 0.760), (side * 0.190, shoulder_z - 0.540), (side * 0.260, shoulder_z - 0.290), 8), MAT['stroke_red'], 0.032)
        # bíceps e antebraços (secundários) ao longo dos braços em movimento
        for side, (sh, el, hand) in arm_geo.items():
            bi_pts = [lerp(sh, el, 0.22), lerp(sh, el, 0.50), lerp(sh, el, 0.80)]
            add_stroke(d_mus, bi_pts, MAT['stroke_red_dark'], [0.047, 0.054, 0.045])
            add_stroke(d_mus, bi_pts, MAT['stroke_red'], [0.038, 0.045, 0.037])
            fa_pts = [lerp(el, hand, 0.18), lerp(el, hand, 0.52), lerp(el, hand, 0.84)]
            add_stroke(d_mus, fa_pts, MAT['stroke_red_dark'], [0.041, 0.036, 0.031])
            add_stroke(d_mus, fa_pts, MAT['stroke_red'], [0.032, 0.028, 0.023])

BUILDERS = {'Arm_Circles': build_arm_circles, 'Bodyweight_Squat': build_squat, 'Chin-Up': build_chin_up}
if SAMPLE not in BUILDERS:
    raise ValueError('Amostra desconhecida: ' + SAMPLE)
BUILDERS[SAMPLE]()

# ---------------- Câmera, mundo branco e render ----------------
cam_data = bpy.data.cameras.new('GP21_Ortho_Camera')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = ORTHO_SCALE
cam = bpy.data.objects.new('GP21_Ortho_Camera', cam_data)
scene.collection.objects.link(cam)
cam.location = (0, -10.0, 0)
cam.rotation_euler = (math.radians(90), 0, 0)
scene.camera = cam

world = scene.world or bpy.data.worlds.new('World')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
if bg:
    bg.inputs['Color'].default_value = COL['white']
    bg.inputs['Strength'].default_value = 1.0
world.color = (1.0, 1.0, 1.0)

scene.render.engine = 'BLENDER_EEVEE'
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.render.resolution_x = RES
scene.render.resolution_y = RES
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
scene.render.fps = FPS
scene.render.fps_base = 1.0
scene.frame_start = 1
scene.frame_end = FRAME_COUNT
scene.grease_pencil_settings.aa_samples = 16

bpy.context.view_layer.objects.active = ob
for o in list(bpy.context.selected_objects):
    o.select_set(False)
ob.select_set(True)
gp.layers.active = L_LIMBS
scene.frame_set(1)
blend_path = OUT + '/' + SAMPLE + '.blend'
bpy.ops.wm.save_as_mainfile(filepath=blend_path)
for frame in range(1, FRAME_COUNT + 1):
    scene.frame_set(frame)
    bpy.context.evaluated_depsgraph_get().update()
    scene.render.filepath = FRAMES + '/frame_%04d.png' % frame
    bpy.ops.render.render(write_still=True)
print('GP_SAMPLE_OK sample=%s frames=%d res=%dx%d ortho=%.2f blend=%s' % (SAMPLE, FRAME_COUNT, RES, RES, ORTHO_SCALE, blend_path))

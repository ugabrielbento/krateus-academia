# Rascunho 2D quadro a quadro de "Círculos com os braços" usando Grease Pencil v3.
# Executado no Blender 5.3.1 via MCP for Blender (execute_blender_code).
# Não é mídia aprovada: fica como rascunho para revisão visual/profissional.
import bpy
import math
import os

ROOT = 'C:/Users/User/Documents/Projetos/Krateus Academia'
OUT = ROOT + '/blender/arm-circles-draft'
FRAMES = OUT + '/frames'
os.makedirs(FRAMES, exist_ok=True)

scene = bpy.context.scene
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)

# ---------- paleta (scene-linear) ----------
def lin(hex_color):
    h = hex_color.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)

COL = {
    'gray': lin('#98a4b4'),
    'gray_light': lin('#b7c2d0'),
    'ink': lin('#344050'),
    'red': lin('#e53935'),
    'orange': lin('#f28c28'),
    'bg': lin('#f2f5f9'),
    'floor': lin('#e3e8ef'),
}

# ---------- objeto Grease Pencil e materiais ----------
gp = bpy.data.grease_pencils.new('Arm_Circles_GP')
ob = bpy.data.objects.new('Arm_Circles_Draft', gp)
scene.collection.objects.link(ob)
ob.location = (0, 0, 0)

def make_gp_material(name, stroke=None, fill=None):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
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

def add_mat(*args, **kwargs):
    m = make_gp_material(*args, **kwargs)
    gp.materials.append(m)
    return len(gp.materials) - 1

# Mesmos nomes de material nao devem colidir com sobras de sondas: usa prefixo GP_.
M_FILL_GRAY = add_mat('GP_FillGray', fill=COL['gray'])
M_FILL_GRAY_LIGHT = add_mat('GP_FillGrayLight', fill=COL['gray_light'])
M_FILL_INK = add_mat('GP_FillInk', fill=COL['ink'])
M_FILL_RED = add_mat('GP_FillRed', fill=COL['red'])
M_STROKE_INK = add_mat('GP_StrokeInk', stroke=COL['ink'])
M_STROKE_GRAY = add_mat('GP_StrokeGray', stroke=COL['gray'])
M_STROKE_ORANGE = add_mat('GP_StrokeOrange', stroke=COL['orange'])

# ---------- geometria auxiliar (XZ, eixo Y = profundidade) ----------
def chaikin(points, iterations=2):
    pts = list(points)
    for _ in range(iterations):
        nxt = []
        n = len(pts)
        for i in range(n):
            x0, z0 = pts[i]
            x1, z1 = pts[(i + 1) % n]
            nxt.append((0.75 * x0 + 0.25 * x1, 0.75 * z0 + 0.25 * z1))
            nxt.append((0.25 * x0 + 0.75 * x1, 0.25 * z0 + 0.75 * z1))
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

_fill_seq = [1]

def next_fill_id():
    _fill_seq[0] += 1
    return _fill_seq[0]

def add_fill(drawing, pts, mat_index):
    d = drawing
    d.add_strokes([len(pts)])
    s = d.strokes[-1]
    s.material_index = mat_index
    s.fill_id = next_fill_id()
    s.hide_stroke = True
    s.cyclic = True
    for p, (x, z) in zip(s.points, pts):
        p.position = (x, 0.0, z)
        p.opacity = 1.0
    d.tag_positions_changed()
    return s

def add_stroke(drawing, pts, mat_index, radius, cyclic=False, opacity=1.0):
    d = drawing
    d.add_strokes([len(pts)])
    s = d.strokes[-1]
    s.material_index = mat_index
    s.cyclic = cyclic
    s.fill_id = 0
    for p, (x, z) in zip(s.points, pts):
        p.position = (x, 0.0, z)
        p.radius = radius
        p.opacity = opacity
    d.tag_positions_changed()
    return s

# ---------- camadas (de baixo para cima) ----------
L_ARMS = gp.layers.new('Arms_Animation')
L_LEGS = gp.layers.new('Legs_Neck')
L_BODY = gp.layers.new('Body_Fills')
L_MUSCLES = gp.layers.new('Muscles')
L_LINES = gp.layers.new('Outlines')
for layer in gp.layers:
    layer.use_lights = False
    layer.opacity = 1.0

FRAME_COUNT = 12
FPS = 12
SHOULDER_X, SHOULDER_Z = 0.50, 0.965

def arm_geometry(side, frame):
    phase = 2 * math.pi * (frame - 1) / FRAME_COUNT
    sx, sz = side * SHOULDER_X, SHOULDER_Z
    reach = 0.82 * (1.0 + 0.10 * math.cos(phase))
    dz = 0.20 * math.sin(phase)
    hand = (sx + side * reach, sz + dz)
    elbow = (sx + side * reach * 0.52, sz + dz * 0.55)
    shoulder = (sx, sz)
    return shoulder, elbow, hand

def draw_arm_frame(drawing, frame):
    for side in (-1, 1):
        shoulder, elbow, hand = arm_geometry(side, frame)
        # contorno escuro primeiro, cinza por cima: lê como ilustração chapada
        add_stroke(drawing, [shoulder, elbow], M_STROKE_INK, 0.077)
        add_stroke(drawing, [elbow, hand], M_STROKE_INK, 0.064)
        add_stroke(drawing, [shoulder, elbow], M_STROKE_GRAY, 0.067)
        add_stroke(drawing, [elbow, hand], M_STROKE_GRAY, 0.054)
        # mão estilizada, sem detalhes
        cx, cz = hand
        add_fill(drawing, ellipse(cx, cz, 0.070, 0.084), M_FILL_INK)
        add_fill(drawing, ellipse(cx, cz, 0.060, 0.074), M_FILL_GRAY)

# ---------- quadro a quadro: braços ----------
for frame in range(1, FRAME_COUNT + 1):
    d = L_ARMS.frames.new(frame).drawing
    draw_arm_frame(d, frame)

# ---------- pernas, pés e pescoço (estático) ----------
d = L_LEGS.frames.new(1).drawing
for side in (-1, 1):
    hip = (side * 0.175, -0.265)
    knee = (side * 0.205, -0.835)
    ankle = (side * 0.235, -1.415)
    toe = (side * 0.335, -1.475)
    add_stroke(d, [hip, knee], M_STROKE_INK, 0.105)
    add_stroke(d, [knee, ankle], M_STROKE_INK, 0.083)
    add_stroke(d, [ankle, toe], M_STROKE_INK, 0.072)
    add_stroke(d, [hip, knee], M_STROKE_GRAY, 0.093)
    add_stroke(d, [knee, ankle], M_STROKE_GRAY, 0.071)
    add_stroke(d, [ankle, toe], M_STROKE_GRAY, 0.060)
    # joelho: pequena marca anatômica discreta
    add_fill(d, ellipse(knee[0], knee[1], 0.058, 0.058), M_FILL_GRAY_LIGHT)
# pescoço
add_stroke(d, [(0.0, 1.02), (0.0, 1.25)], M_STROKE_INK, 0.076)
add_stroke(d, [(0.0, 1.02), (0.0, 1.25)], M_STROKE_GRAY, 0.064)

# ---------- tronco, cabeça e ombros (estático) ----------
d = L_BODY.frames.new(1).drawing
torso_ctrl = [
    (0.00, 1.085), (0.22, 1.065), (0.39, 1.020), (0.462, 0.940),
    (0.447, 0.790), (0.390, 0.540), (0.335, 0.300), (0.305, 0.110),
    (0.322, -0.070), (0.286, -0.250), (0.145, -0.315), (-0.145, -0.315),
    (-0.286, -0.250), (-0.322, -0.070), (-0.305, 0.110), (-0.335, 0.300),
    (-0.390, 0.540), (-0.447, 0.790), (-0.462, 0.940), (-0.390, 1.020),
    (-0.22, 1.065),
]
torso = chaikin(torso_ctrl, 2)
add_fill(d, torso, M_FILL_GRAY)
add_fill(d, ellipse(0.0, 1.390, 0.212, 0.262, 40), M_FILL_GRAY)
# luz lateral suave no tronco (faixa interna mais clara, propositalmente discreta)
add_fill(d, ellipse(-0.115, 0.50, 0.070, 0.30, 28, rot=0.10), M_FILL_GRAY_LIGHT)
add_fill(d, ellipse(0.0, 0.18, 0.075, 0.11, 28), M_FILL_GRAY_LIGHT)

# ---------- músculos: trapézio (secundário, laranja) e ombros (principais, vermelho) ----------
d = L_MUSCLES.frames.new(1).drawing
for side in (-1, 1):
    traps = arc_points((side * 0.085, 1.105), (side * 0.250, 1.085), (side * 0.405, 1.020), 9)
    add_stroke(d, traps, M_STROKE_ORANGE, 0.047)
for side in (-1, 1):
    add_fill(d, ellipse(side * 0.478, SHOULDER_Z, 0.138, 0.158, 32, rot=side * 0.12), M_FILL_RED)

# ---------- contornos e detalhes (topo) ----------
d = L_LINES.frames.new(1).drawing
add_stroke(d, torso, M_STROKE_INK, 0.012, cyclic=True)
add_stroke(d, ellipse(0.0, 1.390, 0.212, 0.262, 40), M_STROKE_INK, 0.012, cyclic=True)
# linha sutil do esterno/peitoral e da linha média (sem detalhes íntimos)
add_stroke(d, arc_points((-0.245, 0.86), (0.0, 0.80), (0.245, 0.86), 11), M_STROKE_INK, 0.007, opacity=0.55)
add_stroke(d, [(0.0, 0.79), (0.0, 0.36)], M_STROKE_INK, 0.006, opacity=0.35)
# orelhas discretas e sem traços faciais
for side in (-1, 1):
    add_fill(d, ellipse(side * 0.215, 1.385, 0.035, 0.060, 20), M_FILL_GRAY)
# piso claro
add_fill(d, ellipse(0.0, -1.545, 0.62, 0.052, 40), M_FILL_GRAY_LIGHT)

# ---------- câmera ortográfica e render ----------
cam_data = bpy.data.cameras.new('GP_Ortho_Camera')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 4.0
cam = bpy.data.objects.new('GP_Ortho_Camera', cam_data)
scene.collection.objects.link(cam)
cam.location = (0, -10.0, 0)
cam.rotation_euler = (math.radians(90), 0, 0)
scene.camera = cam

world = scene.world or bpy.data.worlds.new('World')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
if bg:
    bg.inputs['Color'].default_value = COL['bg']
    bg.inputs['Strength'].default_value = 1.0
world.color = COL['bg'][:3]

scene.render.engine = 'BLENDER_EEVEE'
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.render.resolution_x = 352
scene.render.resolution_y = 352
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
scene.render.fps = FPS
scene.render.fps_base = 1.0
scene.frame_start = 1
scene.frame_end = FRAME_COUNT
scene.frame_set(1)
scene.grease_pencil_settings.aa_samples = 16

bpy.context.view_layer.objects.active = ob
for o in bpy.context.selected_objects:
    o.select_set(False)
ob.select_set(True)
gp.layers.active = L_ARMS
scene.frame_set(1)

blend_path = OUT + '/arm-circles-draft.blend'
bpy.ops.wm.save_as_mainfile(filepath=blend_path)

# limpa órfãos de sondas antigas, se houver, apenas ao salvar uma cópia final
for frame in range(1, FRAME_COUNT + 1):
    scene.frame_set(frame)
    # força atualização do cache de Grease Pencil antes do render
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    scene.render.filepath = FRAMES + '/frame_%04d.png' % frame
    bpy.ops.render.render(write_still=True)

print('ARM_CIRCLES_DRAFT_OK frames=%d blend=%s' % (FRAME_COUNT, blend_path))

# -*- coding: utf-8 -*-
# KRATEUS FIT — animação-teste 2D (Círculos com os braços / Arm Circles)
# Executar no Blender 5.3 via MCP: exec(open(r'.../blender/krateus_gp_arm_circles_test.py', encoding='utf-8').read())
# Camadas: ilustração anatômica detalhada (gerada pelo ChatGPT) recortada em tronco + 2 braços com
# emenda circular nos ombros; pivôs são as articulações. Grease Pencil v3 com preenchimento de textura
# (câmera ortográfica fixa 4.3, fundo branco puro, 352x352). Saída: quadros PNG para montagem do GIF.
import bpy, math, os, time, json

ROOT = 'C:/Users/User/Documents/Projetos/Krateus Academia'
CUT = ROOT + '/assets/generated/gp-test/cutout/'
FRAMES_DIR = ROOT + '/assets/generated/gp-test/frames/'
PREVIEW_DIR = ROOT + '/reports/gp-test/'
META = json.load(open(CUT + 'metadata.json', encoding='utf-8'))
FRAME_WORLD = META['frameWorld']
HALF = FRAME_WORLD / 2.0
FPS = 12
N_FRAMES = 24
AMPLITUDE = math.radians(20.0)
RENDER_ANIM = globals().get('RENDER_ANIM', os.environ.get('KRATEUS_RENDER_ANIM') == '1')  # primeiro renderiza só prévias

os.makedirs(FRAMES_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

# Limpa apenas objetos da cena (mantém datablocks já em uso para não travar o Blender)
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
scene = bpy.context.scene

def make_texture_gp(name, png_path, corners_world, origin_world, y_offset):
    """Cria objeto Grease Pencil com um único preenchimento retangular texturizado.
    corners_world: 4 cantos (x,z) em ordem TL, TR, BR, BL (ordem exigida pelo mapeamento da textura).
    origin_world: (x,z) do pivô do objeto; os pontos ficam em coordenadas locais relativas a ele."""
    gp = bpy.data.grease_pencils.new(name)
    ob = bpy.data.objects.new(name, gp)
    scene.collection.objects.link(ob)
    mat = bpy.data.materials.new(name + '_Mat')
    bpy.data.materials.create_gpencil_data(mat)
    g = mat.grease_pencil
    g.show_fill = True
    g.show_stroke = False
    g.fill_style = 'TEXTURE'
    g.fill_image = bpy.data.images.load(png_path)
    g.texture_scale = (FRAME_WORLD, FRAME_WORLD)
    g.texture_offset = (0.0, 0.0)
    g.texture_angle = 0.0
    g.mix_factor = 0.0
    g.fill_color = (1.0, 1.0, 1.0, 1.0)
    gp.materials.append(mat)
    layer = gp.layers.new('Arte')
    layer.use_lights = False
    drawing = layer.frames.new(1).drawing
    drawing.add_strokes([4])
    stroke = drawing.strokes[-1]
    stroke.cyclic = True
    stroke.fill_id = 1
    stroke.hide_stroke = True
    stroke.material_index = 0
    ox, oz = origin_world
    for pt, (cx, cz) in zip(stroke.points, corners_world):
        pt.position = (cx - ox, 0.0, cz - oz)
    drawing.tag_positions_changed()
    ob.location = (ox, y_offset, oz)
    ob.rotation_mode = 'XYZ'
    return ob

corners = [(-HALF, HALF), (HALF, HALF), (HALF, -HALF), (-HALF, -HALF)]
torso = make_texture_gp('GP_Test_Torso', CUT + 'torso-gp.png', corners, (0.0, 0.0), 0.0)
armL_origin = tuple(META['pivotLeftWorld'])
armR_origin = tuple(META['pivotRightWorld'])
armL = make_texture_gp('GP_Test_BracoEsq', CUT + 'braco-esquerdo-gp.png', corners, armL_origin, -0.02)
armR = make_texture_gp('GP_Test_BracoDir', CUT + 'braco-direito-gp.png', corners, armR_origin, -0.02)
# Braço esquerdo do observador (x<0) e direito (x>0): cada objeto usa o recorte do mesmo lado.

# Câmera ortográfica fixa
cam_data = bpy.data.cameras.new('CamGP')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = FRAME_WORLD
cam = bpy.data.objects.new('CamGP', cam_data)
scene.collection.objects.link(cam)
cam.location = (0.0, -10.0, 0.0)
cam.rotation_euler = (math.radians(90.0), 0.0, 0.0)
scene.camera = cam

# Mundo branco puro
world = scene.world or bpy.data.worlds.new('WorldGP')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = (1.0, 1.0, 1.0, 1.0)
bg.inputs['Strength'].default_value = 1.0

# Render
scene.render.engine = 'BLENDER_EEVEE'
scene.view_settings.view_transform = 'Standard'
scene.view_settings.look = 'None'
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0
scene.render.dither_intensity = 0.0
scene.render.resolution_x = 352
scene.render.resolution_y = 352
scene.render.resolution_percentage = 100
scene.render.film_transparent = False
scene.render.fps = FPS
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.color_depth = '8'
scene.frame_start = 1
scene.frame_end = N_FRAMES
scene.frame_set(1)

def set_pose(left_deg, right_deg):
    # rotação em torno do eixo Y (plano da tela XZ): sinal positivo levanta o braço esquerdo (x<0)
    armL.rotation_euler[1] = math.radians(left_deg)
    armR.rotation_euler[1] = math.radians(-right_deg)

def render_to(path):
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)

# Prévia estática (T-pose) e prévia com braços erguidos, para conferir mapeamento/emenda
set_pose(0, 0)
render_to(PREVIEW_DIR + 'gp-preview-static.png')
set_pose(20, 20)
render_to(PREVIEW_DIR + 'gp-preview-up.png')
set_pose(-20, -20)
render_to(PREVIEW_DIR + 'gp-preview-down.png')
set_pose(0, 0)

# Animação: ciclo suave senoidal (loop perfeito em N_FRAMES), ambos os braços juntos
def angle_deg(frame):
    t = 2.0 * math.pi * (frame - 1) / N_FRAMES
    return math.degrees(AMPLITUDE) * math.sin(t)
# Exposição: começa e termina em T-pose. O quadro 1 e o 25 seriam iguais; renderizamos 1..24.
scene.render.filepath = FRAMES_DIR
scene.frame_start = 1
scene.frame_end = N_FRAMES
for f in range(1, N_FRAMES + 1):
    a = angle_deg(f)
    set_pose(a, a)
    armL.keyframe_insert(data_path='rotation_euler', index=1, frame=f)
    armR.keyframe_insert(data_path='rotation_euler', index=1, frame=f)
# deixa a animação explícita nas curvas (chaves a cada quadro, interpolação linear)
for ob in (armL, armR):
    ad = ob.animation_data
    if ad and ad.action:
        try:
            for fc in ad.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = 'LINEAR'
        except Exception:
            pass
# Salva cena .blend (fora do Git)
try:
    bpy.ops.wm.save_as_mainfile(filepath=ROOT + '/blender/krateus-gp-arm-circles-test.blend')
except Exception as e:
    print('SAVE_BLEND_WARN', repr(e))

if RENDER_ANIM:
    t0 = time.time()
    for f in range(1, N_FRAMES + 1):
        a = angle_deg(f)
        set_pose(a, a)
        scene.frame_set(f)
        render_to(FRAMES_DIR + 'arm-circles-%03d.png' % f)
    print('RENDER_ANIM_OK', N_FRAMES, 'frames in %.1fs' % (time.time() - t0))
else:
    print('PREVIEWS_OK')

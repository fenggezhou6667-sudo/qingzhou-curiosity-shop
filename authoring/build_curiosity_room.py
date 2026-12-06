"""Build the Moving Brass-Compass Curiosity Shop Gallery (v4.0 Phase 2).
Howl's-Moving-Castle inspired transforming timber atelier housing 4 realms:
  I.   study       - Split walnut wings closed as ONE sweeping desk (Mini_PhotoBox, Mini_MoyanDesk, Mini_LabBench)
  II.  atlas       - Walnut wings slide apart on brass rails; Compass_Elevator_Plinth rises out of circular floor well
  III. singularity - Plinth lowers flush; Skylight shutters retract; Armillary_Assembly descends from ceiling
  IV.  river       - Back carved lattice Window_Left_Casement & Window_Right_Casement swing outward onto real canal

Also bakes two real Cycles irradiance lightmaps (1024x1024 WebP) on LightmapUV (TEXCOORD_1)
for the static architectural shell:
  - assets/room-lightmap-warm.webp (warm candle/lamp nocturnal study)
  - assets/room-lightmap-observatory.webp (dimmed study + cool indigo skylight starlight glow)

Run with: blender --background --factory-startup --python authoring/build_curiosity_room.py
Exports: authoring/curiosity-room.blend, assets/curiosity-room.glb, assets/room-lightmap-*.webp (+ dist/ copies)
"""
from pathlib import Path
from math import sin, cos, pi, sqrt
from random import Random
from shutil import copyfile
from tempfile import TemporaryDirectory
import os
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
TAU = 2 * pi
rng = Random(719)

if not bpy.app.background:
    raise RuntimeError("Run build_curiosity_room.py in background Blender")
bpy.ops.wm.read_factory_settings(use_empty=True)

COMPASS_Z = 0.35
WELL_RADIUS = 1.66
SKYLIGHT_Y = 6.28
STATIC_SHELL_NAMES = {"Room_Timber_Arch", "Room_Deep_Walls", "Room_Books_Curios"}


def w(tx, ty, tz):
    """Three.js Y-up (tx, ty, tz) -> Blender Z-up (tx, -tz, ty)."""
    return Vector((tx, -tz, ty))


def linear(hexcolor, shade=1.0):
    def ch(i):
        s = int(hexcolor[i:i + 2], 16) / 255.0
        v = ((s + 0.055) / 1.055) ** 2.4 if s > 0.04045 else s / 12.92
        return min(1.0, max(0.0, v * shade))
    return (ch(0), ch(2), ch(4), 1.0)


def make_pigment_mat(name, metallic=0.0, roughness=0.72, glow_color=None, glow=0.0, opacity=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    vc = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Pigment"
    mat.node_tree.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if glow > 0 and glow_color:
        bsdf.inputs["Emission Color"].default_value = (*glow_color, 1.0)
        bsdf.inputs["Emission Strength"].default_value = glow
    if opacity < 1.0:
        bsdf.inputs["Alpha"].default_value = opacity
        mat.surface_render_method = "BLENDED"
    return mat


def make_named_mat(name, hexcolor, metallic=0.0, roughness=0.6, glow_hex=None, glow=0.0, opacity=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = linear(hexcolor)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if glow > 0 and glow_hex:
        bsdf.inputs["Emission Color"].default_value = linear(glow_hex)
        bsdf.inputs["Emission Strength"].default_value = glow
    if opacity < 1.0:
        bsdf.inputs["Alpha"].default_value = opacity
        mat.surface_render_method = "BLENDED"
    return mat


# Materials (preserving all unified.js dynamic material hook names)
mat_wood = make_pigment_mat("RoomTimberPigment", metallic=0.04, roughness=0.52)
mat_clay = make_pigment_mat("RoomCraftPigment", metallic=0.0, roughness=0.76)
mat_seal_stone = make_pigment_mat("ShoushanSealStone", metallic=0.04, roughness=0.38)
mat_plaster = make_pigment_mat("RoomPlasterPigment", metallic=0.0, roughness=0.88)
mat_brass = make_pigment_mat("WarmBrass", metallic=0.84, roughness=0.34)
mat_lamp_glow = make_pigment_mat("RoomLampGlow", metallic=0.0, roughness=0.22, glow_color=(1.0, 0.72, 0.34), glow=2.4)
mat_jade_glow = make_pigment_mat("RoomJadeGlow", metallic=0.0, roughness=0.30, glow_color=(0.38, 0.92, 0.78), glow=1.35)
mat_lightbox = make_pigment_mat("PhotoLightboxGlow", metallic=0.0, roughness=0.28, glow_color=(1.0, 0.80, 0.50), glow=0.45)

mat_desk_top = make_named_mat("DeskTopWood", "583824", metallic=0.02, roughness=0.46)
mat_book_spread = make_named_mat("BookSpreadMat", "e8dcc6", metallic=0.0, roughness=0.94)
mat_ink_pool = make_named_mat("InkPoolGloss", "0e1218", metallic=0.14, roughness=0.16)
mat_ink_stone = make_named_mat("InkStone", "252c35", metallic=0.08, roughness=0.40)
mat_celadon = make_named_mat("CeladonCup", "96bbb0", metallic=0.05, roughness=0.16)
mat_tea = make_named_mat("TeaLiquid", "80622d", metallic=0.02, roughness=0.12)
mat_emerald = make_named_mat("EmeraldShade", "2c9274", metallic=0.12, roughness=0.22, glow_hex="40b892", glow=0.58)
mat_glass = make_named_mat("GlassCase", "cff6ef", metallic=0.04, roughness=0.07, opacity=0.16)
mat_bp = [make_named_mat(f"LabBlueprintMat_{i}", "203a48", roughness=0.62) for i in range(3)]
mat_slide = [make_named_mat(f"HerbariumSlideMat_{i}", "1d3430", roughness=0.62) for i in range(4)]
mat_photo_thumb = [make_named_mat(f"PhotoThumbMat_{i}", "d8c09a", roughness=0.35, glow_hex="f5d6a4", glow=0.34) for i in range(3)]

parts = []


class Part:
    def __init__(self, name, parent=None, mat=mat_clay, origin=(0, 0, 0), custom_props=None):
        self.name = name
        self.parent = parent
        self.mat = mat
        self.origin = Vector(origin)
        self.custom_props = custom_props or {}
        self.verts = []
        self.faces = []
        self.pigment = []
        self.uvs = []
        self.has_uv = False
        self.smooth_ranges = []
        parts.append(self)

    def _loc(self, pt):
        return Vector(pt) - self.origin

    def mesh(self, points, faces, color="ffffff", jitter=0.025, face_uvs=None, smooth=False):
        start = len(self.verts)
        self.verts.extend(self._loc(p) for p in points)
        f0 = len(self.faces)
        for idx, f in enumerate(faces):
            self.faces.append(tuple(start + i for i in f))
            self.pigment.append(linear(color, 1.0 + rng.uniform(-jitter, jitter)))
            if face_uvs is not None:
                self.has_uv = True
                self.uvs.append(face_uvs[idx])
            else:
                self.uvs.append([(0.0, 0.0)] * len(f))
        if smooth:
            self.smooth_ranges.append(range(f0, len(self.faces)))

    def box_t(self, tc, half_t, color="ffffff", jitter=0.025, uv_top=False, yaw=0.0, uv_repeat=(1.0, 1.0)):
        cx, cy, cz = tc
        hx, hy, hz = half_t
        ca, sa = cos(yaw), sin(yaw)

        def rot(dx, dy, dz):
            return w(cx + dx * ca - dz * sa, cy + dy, cz + dx * sa + dz * ca)

        pts = [
            rot(-hx, -hy, +hz), rot(+hx, -hy, +hz), rot(+hx, -hy, -hz), rot(-hx, -hy, -hz),
            rot(-hx, +hy, +hz), rot(+hx, +hy, +hz), rot(+hx, +hy, -hz), rot(-hx, +hy, -hz),
        ]
        faces = [
            (3, 2, 1, 0), (4, 5, 6, 7),
            (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
        ]
        if uv_top:
            rx, rz = uv_repeat
            top_uv = [(0.0, 0.0), (rx, 0.0), (rx, rz), (0.0, rz)]
            side_uv = [(0.0, 0.0), (0.25 * rx, 0.0), (0.25 * rx, 0.15), (0.0, 0.15)]
            fuvs = [side_uv, top_uv, side_uv, side_uv, side_uv, side_uv]
        else:
            fuvs = None
        self.mesh(pts, faces, color, jitter, face_uvs=fuvs)

    def quad_top_t(self, tc, hw, hd, color="ffffff", yaw=0.0):
        cx, cy, cz = tc
        ca, sa = cos(yaw), sin(yaw)

        def rot(dx, dz):
            return w(cx + dx * ca - dz * sa, cy, cz + dx * sa + dz * ca)

        pts = [rot(-hw, +hd), rot(+hw, +hd), rot(+hw, -hd), rot(-hw, -hd)]
        fuvs = [[(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]]
        self.mesh(pts, [(0, 1, 2, 3)], color, 0.0, face_uvs=fuvs)

    def lathe_t(self, tc, profile, sides=20, color="ffffff", jitter=0.02, smooth=True):
        cx, cy, cz = tc
        pts = []
        for dy, r in profile:
            for i in range(sides):
                a = TAU * i / sides
                pts.append(w(cx + r * cos(a), cy + dy, cz + r * sin(a)))
        faces = [tuple(reversed(range(sides)))]
        for j in range(len(profile) - 1):
            lo = j * sides
            for i in range(sides):
                k = (i + 1) % sides
                faces.append((lo + i, lo + k, lo + k + sides, lo + i + sides))
        top_lo = (len(profile) - 1) * sides
        faces.append(tuple(range(top_lo, top_lo + sides)))
        self.mesh(pts, faces, color, jitter, smooth=smooth)

    def torus_t(self, tc, major_r, minor_r, major_segs=56, minor_segs=10, color="c89c58", tilt_x=0.0, tilt_y=0.0, tilt_z=0.0):
        """Generate a clean closed brass torus centered at Three.js coordinate tc."""
        cx, cy, cz = tc
        cx_x, sx_x = cos(tilt_x), sin(tilt_x)
        cy_y, sy_y = cos(tilt_y), sin(tilt_y)
        cz_z, sz_z = cos(tilt_z), sin(tilt_z)
        pts = []
        for i in range(major_segs):
            u = TAU * i / major_segs
            cu, su = cos(u), sin(u)
            for j in range(minor_segs):
                v = TAU * j / minor_segs
                cv, sv = cos(v), sin(v)
                lx = (major_r + minor_r * cv) * cu
                ly = minor_r * sv
                lz = (major_r + minor_r * cv) * su
                # Apply X -> Y -> Z Euler tilt in Three.js space
                y1 = ly * cx_x - lz * sx_x
                z1 = ly * sx_x + lz * cx_x
                x2 = lx * cy_y + z1 * sy_y
                z2 = -lx * sy_y + z1 * cy_y
                x3 = x2 * cz_z - y1 * sz_z
                y3 = x2 * sz_z + y1 * cz_z
                pts.append(w(cx + x3, cy + y3, cz + z2))
        faces = []
        for i in range(major_segs):
            ni = (i + 1) % major_segs
            for j in range(minor_segs):
                nj = (j + 1) % minor_segs
                a = i * minor_segs + j
                b = ni * minor_segs + j
                c = ni * minor_segs + nj
                d = i * minor_segs + nj
                faces.append((a, b, c, d))
        self.mesh(pts, faces, color, 0.015, smooth=True)

    def rod_t(self, p1_t, p2_t, r1, r2, color="ffffff", sides=8, smooth=True):
        p = w(*p1_t)
        q = w(*p2_t)
        axis = q - p
        if axis.length < 1e-6:
            return
        d = axis.normalized()
        u = d.orthogonal().normalized()
        v = d.cross(u)
        pts = []
        for frac, rad in ((0.0, r1), (1.0, r2)):
            c = p + axis * frac
            for i in range(sides):
                a = TAU * i / sides
                pts.append(c + (u * cos(a) + v * sin(a)) * rad)
        faces = [tuple(reversed(range(sides)))]
        for i in range(sides):
            k = (i + 1) % sides
            faces.append((i, k, k + sides, i + sides))
        faces.append(tuple(range(sides, 2 * sides)))
        self.mesh(pts, faces, color, 0.02, smooth=smooth)

    def ring_well_slab_t(self, cx, cz, inner_r, half_ext, y_top, y_bot, color="281911", segs=48):
        """Square floor slab spanning [cx-half_ext, cx+half_ext] x [cz-half_ext, cz+half_ext]
        with an exact circular cutout of radius inner_r around (cx, cz).
        """
        pts_top_in, pts_top_out, pts_bot_in, pts_bot_out = [], [], [], []
        for i in range(segs):
            ang = TAU * i / segs
            ca, sa = cos(ang), sin(ang)
            ix = cx + ca * inner_r
            iz = cz + sa * inner_r
            denom = max(abs(ca), abs(sa), 1e-6)
            ox = cx + (ca / denom) * half_ext
            oz = cz + (sa / denom) * half_ext
            pts_top_in.append(w(ix, y_top, iz))
            pts_top_out.append(w(ox, y_top, oz))
            pts_bot_in.append(w(ix, y_bot, iz))
            pts_bot_out.append(w(ox, y_bot, oz))
        pts = pts_top_in + pts_top_out + pts_bot_in + pts_bot_out
        faces = []
        for i in range(segs):
            k = (i + 1) % segs
            ti0, ti1 = i, k
            to0, to1 = segs + i, segs + k
            bi0, bi1 = 2 * segs + i, 2 * segs + k
            bo0, bo1 = 3 * segs + i, 3 * segs + k
            # Top face (normal +Y), Inner shaft wall, Bottom face, Outer border
            faces.append((ti0, to0, to1, ti1))
            faces.append((ti0, ti1, bi1, bi0))
            faces.append((bi0, bi1, bo1, bo0))
            faces.append((to0, bo0, bo1, to1))
        self.mesh(pts, faces, color, 0.025, smooth=False)

    def finish(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.materials.append(self.mat)
        pigment = mesh.color_attributes.new(name="Pigment", type="BYTE_COLOR", domain="CORNER")
        for poly, rgba in zip(mesh.polygons, self.pigment):
            for li in poly.loop_indices:
                pigment.data[li].color = rgba
        if self.has_uv or self.name in STATIC_SHELL_NAMES:
            uv_layer = mesh.uv_layers.new(name="UVMap")
            for poly, fuv in zip(mesh.polygons, self.uvs):
                for li, uv in zip(poly.loop_indices, fuv):
                    uv_layer.data[li].uv = uv
        for r in self.smooth_ranges:
            for idx in r:
                mesh.polygons[idx].use_smooth = True
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        obj.location = self.origin
        for k, v in self.custom_props.items():
            obj[k] = v
        bpy.context.collection.objects.link(obj)
        finish_part_parent(obj, self.origin, self.parent)
        return obj


world_locs = {}


def finish_part_parent(obj, origin, parent):
    world_locs[obj] = origin
    if parent:
        obj.parent = parent
        obj.location = origin - world_locs.get(parent, parent.location)
    else:
        obj.location = origin


def make_empty(name, tc, parent=None, props=None):
    obj = bpy.data.objects.new(name, None)
    loc = w(*tc)
    bpy.context.collection.objects.link(obj)
    finish_part_parent(obj, loc, parent)
    for k, v in (props or {}).items():
        obj[k] = v
    return obj


# =============================================================================
# 1. COZY NOCTURNAL COMPASS ATELIER SHELL (Floor Well, Rails & Skylight Opening)
# =============================================================================
def build_room_shell():
    root = make_empty("Curiosity_Room_Shell", (0, 0, 0))
    wood = Part("Room_Timber_Arch", root, mat_wood)
    wall = Part("Room_Deep_Walls", root, mat_plaster)
    decor = Part("Room_Books_Curios", root, mat_clay)
    brass = Part("Room_Hardware_Brass", root, mat_brass)
    glow = Part("Room_Warm_Sconces", root, mat_lamp_glow)

    # 1A. Walnut Plank Floor with Clean Circular Well Cutout at (0.0, COMPASS_Z)
    well_half = 1.92  # square collar [x in -1.92..1.92, z in 0.35-1.92..0.35+1.92 = -1.57..2.27]
    wood.ring_well_slab_t(0.0, COMPASS_Z, WELL_RADIUS, well_half, 0.0, -0.10, "261810", segs=48)

    # Outer floor planks surrounding the center square without overlap
    # Back planks (z from -5.60 to -1.57) & Front planks (z from 2.27 to 8.60)
    z_cursor = -5.60
    while z_cursor < 8.45:
        zc = z_cursor + 0.275
        col = rng.choice(["251710", "2c1c14", "20140e"])
        if -1.57 < zc < 2.27:
            # Split into left & right planks beside well_half
            side_hw = (7.9 - well_half) * 0.5
            side_cx = well_half + side_hw
            wood.box_t((-side_cx, -0.05, zc), (side_hw, 0.05, 0.27), col, 0.04)
            wood.box_t((side_cx, -0.05, zc), (side_hw, 0.05, 0.27), col, 0.04)
        else:
            wood.box_t((0.0, -0.05, zc), (7.9, 0.05, 0.27), col, 0.04)
        z_cursor += 0.55

    # Circular Well Shaft Cylinder (extends down to y = -1.42) & Dark Base Disk + Flush Brass Ring
    well_base = Part("Compass_Well_Base", root, mat_wood)
    well_ring = Part("Compass_Well_Ring", root, mat_brass)
    well_base.lathe_t((0.0, -1.42, COMPASS_Z), [(0.0, 1.72), (0.08, 1.72)], 48, "120b08", 0.01, smooth=True)
    # Hollow shaft wall ring around r = 1.66..1.72
    shaft_pts = []
    segs = 48
    for cy_s in (-1.42, 0.0):
        for r_s in (WELL_RADIUS, WELL_RADIUS + 0.06):
            for i in range(segs):
                a = TAU * i / segs
                shaft_pts.append(w(r_s * cos(a), cy_s, COMPASS_Z + r_s * sin(a)))
    shaft_faces = []
    for i in range(segs):
        k = (i + 1) % segs
        bi0, bi1 = i, k
        bo0, bo1 = segs + i, segs + k
        ti0, ti1 = 2 * segs + i, 2 * segs + k
        to0, to1 = 3 * segs + i, 3 * segs + k
        shaft_faces.append((bi0, ti0, ti1, bi1))
        shaft_faces.append((to0, bo0, bo1, to1))
    well_base.mesh(shaft_pts, shaft_faces, "1c110c", 0.02, smooth=True)

    # Flush Inlaid Brass Floor Compass Bezel & 24 Degree Ticks around the Well Opening
    well_ring.torus_t((0.0, 0.008, COMPASS_Z), WELL_RADIUS + 0.05, 0.045, 56, 8, "cfa15c")
    for tick in range(24):
        ang = TAU * tick / 24
        tx = (WELL_RADIUS + 0.16) * cos(ang)
        tz = COMPASS_Z + (WELL_RADIUS + 0.16) * sin(ang)
        len_t = 0.09 if tick % 6 == 0 else 0.05
        well_ring.box_t((tx, 0.007, tz), (len_t, 0.006, 0.014), "d4a762", 0.01, yaw=-ang)

    # Recessed Inlaid Floor Brass Sliding Rails for the Split Desk Wings!
    for rail_z in (-0.88, 1.18):
        well_ring.box_t((0.0, 0.009, rail_z), (6.40, 0.008, 0.036), "b88c4e", 0.015)

    # Woven Carpet Framing Front & Back Sides of Brass Compass Ring
    decor.box_t((0.0, 0.010, -2.55), (2.75, 0.010, 0.72), "341b22", 0.03)
    decor.box_t((0.0, 0.010, 3.15), (2.95, 0.010, 0.85), "341b22", 0.03)
    decor.box_t((0.0, 0.014, 3.15), (2.72, 0.008, 0.66), "232d3a", 0.02)

    # 1B. Charcoal-Umber Walls recessed back slightly (z = -5.72) to form a pocket channel behind pilasters for sliding casements
    wall.box_t((-5.38, 3.4, -5.72), (2.83, 3.4, 0.16), "2a221d", 0.02)
    wall.box_t((5.38, 3.4, -5.72), (2.83, 3.4, 0.16), "2a221d", 0.02)
    wall.box_t((0.0, 0.72, -5.72), (2.56, 0.72, 0.16), "2a221d", 0.02)
    wall.box_t((0.0, 5.86, -5.72), (2.56, 0.96, 0.16), "2a221d", 0.02)
    wall.box_t((-8.25, 3.4, 1.5), (0.16, 3.4, 7.3), "261f1a", 0.02)
    wall.box_t((8.25, 3.4, 1.5), (0.16, 3.4, 7.3), "261f1a", 0.02)

    # 1C. Ceiling Deck with Rectangular Observatory Skylight Aperture (x in [-2.25, 2.25], z in [-1.35, 2.05])
    wall.box_t((-5.25, 6.45, 1.5), (3.0, 0.14, 7.3), "1e1612", 0.02)
    wall.box_t((5.25, 6.45, 1.5), (3.0, 0.14, 7.3), "1e1612", 0.02)
    wall.box_t((0.0, 6.45, -3.55), (2.25, 0.14, 2.20), "1e1612", 0.02)
    wall.box_t((0.0, 6.45, 5.42), (2.25, 0.14, 3.38), "1e1612", 0.02)
    # Coamed cedar skylight frame
    wood.box_t((0.0, 6.28, -1.42), (2.35, 0.14, 0.08), "332016", 0.02)
    wood.box_t((0.0, 6.28, 2.12), (2.35, 0.14, 0.08), "332016", 0.02)
    wood.box_t((-2.32, 6.28, COMPASS_Z), (0.08, 0.14, 1.82), "332016", 0.02)
    wood.box_t((+2.32, 6.28, COMPASS_Z), (0.08, 0.14, 1.82), "332016", 0.02)

    # Wainscoting & Timber Columns / Rafters (excluding skylight opening!)
    wood.box_t((-5.4, 0.68, -5.45), (2.75, 0.68, 0.06), "332016", 0.03)
    wood.box_t((5.4, 0.68, -5.45), (2.75, 0.68, 0.06), "332016", 0.03)
    wood.box_t((0.0, 0.68, -5.45), (2.65, 0.68, 0.06), "332016", 0.03)
    wood.box_t((-8.04, 0.68, 1.5), (0.06, 0.68, 7.2), "2e1d14", 0.03)
    wood.box_t((8.04, 0.68, 1.5), (0.06, 0.68, 7.2), "2e1d14", 0.03)

    for px in (-8.0, -5.2, -2.68, 2.68, 5.2, 8.0):
        wood.box_t((px, 3.4, -5.38), (0.14, 3.4, 0.18), "2c1b12", 0.03)
    for pz in (-5.2, -1.6, 2.25, 5.6):
        wood.box_t((-7.98, 3.4, pz), (0.16, 3.4, 0.16), "2b1a12", 0.03)
        wood.box_t((7.98, 3.4, pz), (0.16, 3.4, 0.16), "2b1a12", 0.03)
        wood.box_t((0.0, 6.25, pz), (8.1, 0.16, 0.16), "24160f", 0.03)

    # Carved Cedar Balcony Window Sill & Outer Framing (NO fixed bars across the center!)
    wood.box_t((0.0, 1.38, -5.42), (2.78, 0.08, 0.28), "3f271a", 0.02)
    wood.box_t((0.0, 4.94, -5.42), (2.78, 0.10, 0.24), "372116", 0.02)
    brass.box_t((0.0, 1.47, -5.22), (2.56, 0.015, 0.025), "c89c58", 0.01)

    # Built-in Curiosity Bookshelves on back-left & back-right walls
    book_cols = ["274056", "344d5c", "6e382e", "866844", "344f46", "483850", "997a4b", "2a3542"]
    curio_idx = 0
    for side in (-1, 1):
        bx = side * 5.45
        bz = -5.15
        for sx in (-2.1, -0.7, 0.7, 2.1):
            wood.box_t((bx + sx, 3.1, bz), (0.055, 1.75, 0.26), "3d261a", 0.03)
        for sy in (1.42, 2.25, 3.08, 3.92, 4.78):
            wood.box_t((bx, sy, bz), (2.16, 0.05, 0.28), "492f20", 0.03)
        for sy in (1.47, 2.30, 3.13, 3.97):
            for bay in (-1.4, 0.0, 1.4):
                mode_roll = rng.random()
                if mode_roll < 0.56:
                    cursor_x = bx + bay - 0.54
                    while cursor_x < bx + bay + 0.44:
                        bw = rng.uniform(0.028, 0.068)
                        bh = rng.uniform(0.30, 0.58)
                        bd = rng.uniform(0.13, 0.19)
                        if cursor_x + bw * 2 > bx + bay + 0.56:
                            break
                        cx_b = cursor_x + bw
                        bcol = rng.choice(book_cols)
                        byaw = rng.uniform(-0.08, 0.08)
                        decor.box_t((cx_b, sy + bh * 0.5, bz + 0.02), (bw * 0.92, bh * 0.5, bd), bcol, 0.06, yaw=byaw)
                        if rng.random() < 0.45:
                            brass.box_t((cx_b, sy + bh * 0.74, bz + 0.02 + bd), (bw * 0.88, 0.012, 0.006), "c29652", 0.02, yaw=byaw)
                        cursor_x += bw * 2.0 + rng.uniform(0.004, 0.018)
                elif mode_roll < 0.72:
                    stack_y = sy
                    for _ in range(rng.randint(3, 5)):
                        sh = rng.uniform(0.045, 0.068)
                        sw = rng.uniform(0.24, 0.34)
                        sd = rng.uniform(0.16, 0.20)
                        syaw = rng.uniform(-0.10, 0.10)
                        decor.box_t((bx + bay + rng.uniform(-0.04, 0.04), stack_y + sh * 0.5, bz + 0.02),
                                    (sw, sh * 0.5, sd), rng.choice(["273b54", "344d46", "5c342b", "463a4f"]), 0.04, yaw=syaw)
                        decor.box_t((bx + bay, stack_y + sh * 0.5, bz + 0.02 + sd + 0.003),
                                    (0.07, sh * 0.32, 0.004), "dfd2b8", 0.02, yaw=syaw)
                        stack_y += sh
                else:
                    kind = curio_idx % 4
                    curio_idx += 1
                    cx_c = bx + bay + rng.uniform(-0.08, 0.08)
                    if kind == 0:
                        decor.lathe_t((cx_c, sy, bz + 0.02), [
                            (0.0, 0.085), (0.04, 0.095), (0.18, 0.125), (0.34, 0.175),
                            (0.43, 0.155), (0.48, 0.062), (0.53, 0.072), (0.55, 0.056)
                        ], 20, "7ba69a", smooth=True)
                    elif kind == 1:
                        decor.lathe_t((cx_c, sy, bz + 0.02), [
                            (0.0, 0.092), (0.04, 0.082), (0.15, 0.168), (0.26, 0.142),
                            (0.36, 0.068), (0.46, 0.058), (0.54, 0.096), (0.56, 0.084)
                        ], 20, rng.choice(["48687e", "9a7d52"]), smooth=True)
                    elif kind == 2:
                        wood.lathe_t((cx_c, sy, bz + 0.02), [(0.0, 0.12), (0.04, 0.11), (0.07, 0.05)], 18, "362016", smooth=True)
                        brass.rod_t((cx_c, sy + 0.06, bz + 0.02), (cx_c, sy + 0.28, bz + 0.02), 0.015, 0.012, "c49652", 8)
                        brass.torus_t((cx_c, sy + 0.30, bz + 0.02), 0.16, 0.008, 28, 6, "cfa25f")
                    else:
                        wood.lathe_t((cx_c, sy, bz + 0.02), [(0.0, 0.125), (0.04, 0.132), (0.32, 0.128), (0.34, 0.115)], 20, "42281b", smooth=True)
                        decor.rod_t((cx_c - 0.03, sy + 0.12, bz + 0.01), (cx_c - 0.09, sy + 0.54, bz + 0.04), 0.032, 0.030, "dfd2b8", 10)
                        decor.rod_t((cx_c + 0.04, sy + 0.14, bz + 0.03), (cx_c + 0.10, sy + 0.48, bz + 0.01), 0.028, 0.026, "345058", 10)
                        brass.rod_t((cx_c - 0.09, sy + 0.54, bz + 0.04), (cx_c - 0.095, sy + 0.56, bz + 0.042), 0.016, 0.016, "cfa25f", 8)

    # 4 Warm Pendant Chandeliers positioned cleanly outside the Skylight opening
    pendant_spots = [(-3.8, 4.55, -2.0), (3.8, 4.55, -2.0), (-3.8, 4.55, 2.55), (3.8, 4.55, 2.55)]
    for px, py, pz in pendant_spots:
        brass.rod_t((px, 6.25, pz), (px, py + 0.22, pz), 0.015, 0.015, "b3884e", 6)
        brass.lathe_t((px, py + 0.12, pz), [(0, 0.24), (0.12, 0.14), (0.20, 0.06)], 16, "c99c58")
        glow.lathe_t((px, py - 0.05, pz), [(0, 0.05), (0.08, 0.10), (0.17, 0.07)], 12, "ffd994")

    # Warm Wall Sconces flanking the back window
    for sx in (-3.05, 3.05):
        brass.rod_t((sx, 3.35, -5.48), (sx, 3.35, -5.18), 0.025, 0.02, "c49658", 8)
        glow.lathe_t((sx, 3.12, -5.18), [(0, 0.06), (0.12, 0.11), (0.28, 0.09)], 12, "ffcf86")


# =============================================================================
# 2. SPLIT WALNUT COMPASS DESK (Left Wing + Right Wing Meeting at x = 0)
# =============================================================================
def build_split_compass_desk():
    left_wing = make_empty("Desk_Left_Wing", (0, 0, 0))
    right_wing = make_empty("Desk_Right_Wing", (0, 0, 0))

    # Left wing slab (x in [-4.50, 0.0], z in [-1.15, +1.35]) & Right wing slab (x in [0.0, +4.50])
    def add_half_brass_clasp(part_obj, side_sign):
        """Beveled semicircular brass inlay strictly in x*side_sign >= 0.006 (zero coplanar Z-fighting!)."""
        segs = 20
        ox = side_sign * 0.006
        y0, y1 = 1.0505, 1.0565
        r_bot, r_top = 0.168, 0.158
        pts = [w(ox, y0, COMPASS_Z), w(ox, y1, COMPASS_Z)]
        for i in range(segs + 1):
            a = -pi * 0.5 + pi * (i / segs) if side_sign > 0 else pi * 0.5 + pi * (i / segs)
            pts.append(w(ox + cos(a) * r_bot, y0, COMPASS_Z + sin(a) * r_bot))
            pts.append(w(ox + cos(a) * r_top, y1, COMPASS_Z + sin(a) * r_top))
        faces = []
        for i in range(segs):
            b0, t0 = 2 + i * 2, 3 + i * 2
            b1, t1 = 2 + (i + 1) * 2, 3 + (i + 1) * 2
            faces.append((1, t1, t0))      # top cap
            faces.append((b0, b1, t1, t0)) # beveled outer rim
            faces.append((0, b0, b1))      # bottom cap
        # Close flat inner seam along x = ox cleanly
        bf, tf = 2, 3
        bl, tl = 2 + segs * 2, 3 + segs * 2
        faces.append((0, tl, tf, 1))
        faces.append((0, bf, tf))
        faces.append((0, tl, bl))
        part_obj.mesh(pts, faces, "cfa25f", 0.0, smooth=False)

    l_top = Part("Desk_Left_Top", left_wing, mat_desk_top)
    l_frm = Part("Desk_Left_Frame", left_wing, mat_wood)
    l_brs = Part("Desk_Left_Brass", left_wing, mat_brass)
    l_top.box_t((-2.25, 1.005, 0.10), (2.25, 0.045, 1.25), "64422c", 0.01, uv_top=True, uv_repeat=(2.0, 1.1))
    l_frm.box_t((-2.28, 0.89, 0.10), (2.12, 0.08, 1.12), "3b2419", 0.02)
    add_half_brass_clasp(l_brs, -1.0)
    l_brs.box_t((-0.14, 0.90, 1.23), (0.08, 0.02, 0.015), "d4a762", 0.01)
    for lx in (-4.18, -1.96):
        for lz in (-0.88, 1.18):
            l_frm.box_t((lx, 0.46, lz), (0.075, 0.46, 0.075), "321e15", 0.02)
            l_brs.box_t((lx, 0.065, lz), (0.085, 0.065, 0.085), "b3884c", 0.02)

    r_top = Part("Desk_Right_Top", right_wing, mat_desk_top)
    r_frm = Part("Desk_Right_Frame", right_wing, mat_wood)
    r_brs = Part("Desk_Right_Brass", right_wing, mat_brass)
    r_top.box_t((+2.25, 1.005, 0.10), (2.25, 0.045, 1.25), "64422c", 0.01, uv_top=True, uv_repeat=(2.0, 1.1))
    r_frm.box_t((+2.28, 0.89, 0.10), (2.12, 0.08, 1.12), "3b2419", 0.02)
    add_half_brass_clasp(r_brs, +1.0)
    r_brs.box_t((+0.14, 0.90, 1.23), (0.08, 0.02, 0.015), "d4a762", 0.01)
    for lx in (1.96, 4.18):
        for lz in (-0.88, 1.18):
            r_frm.box_t((lx, 0.46, lz), (0.075, 0.46, 0.075), "321e15", 0.02)
            r_brs.box_t((lx, 0.065, lz), (0.085, 0.065, 0.085), "b3884c", 0.02)

    # -------------------------------------------------------------------------
    # EXHIBIT 1 (Left Wing): Sculpted Film Slide Lightbox + TLR Camera (VIS-12)
    # -------------------------------------------------------------------------
    px, py, pz = -3.30, 1.05, 0.28
    yaw = 0.20
    photo_root = make_empty("Mini_PhotoBox", (px, py, pz), left_wing)
    make_empty("Anchor_Mini_PhotoBox", (px, py + 0.90, pz), left_wing)

    cab = Part("Photo_Cabinet_Wood", photo_root, mat_wood, origin=w(px, py, pz))
    brass = Part("Photo_Lightbox_Brass", photo_root, mat_brass, origin=w(px, py, pz))
    glass = Part("Photo_Lightbox_Glass", photo_root, mat_lightbox, origin=w(px, py, pz))
    cam = Part("Photo_Retro_Camera", photo_root, mat_clay, origin=w(px, py, pz))

    ca, sa = cos(yaw), sin(yaw)

    def pt(dx, dy, dz):
        return (px + dx * ca - dz * sa, py + dy, pz + dx * sa + dz * ca)

    # Beveled plinth foot & sculpted walnut lightbox console (zero boxy slabs!)
    cab.box_t(pt(-0.14, 0.02, -0.02), (0.68, 0.02, 0.50), "362016", 0.02, yaw=yaw)
    cab.box_t(pt(-0.14, 0.13, -0.02), (0.64, 0.095, 0.46), "482d1e", 0.02, yaw=yaw)
    cab.box_t(pt(-0.14, 0.23, -0.02), (0.67, 0.02, 0.49), "583825", 0.02, yaw=yaw)
    brass.box_t(pt(-0.14, 0.255, -0.02), (0.68, 0.012, 0.50), "d4a762", 0.02, yaw=yaw)
    for cx_b in (-0.79, 0.51):
        for cz_b in (-0.49, 0.45):
            brass.box_t(pt(cx_b, 0.14, cz_b), (0.022, 0.125, 0.022), "c49654", 0.01, yaw=yaw)
    brass.box_t(pt(-0.14, 0.13, 0.46), (0.14, 0.018, 0.016), "d4a762", yaw=yaw)
    glass.quad_top_t(pt(-0.14, 0.270, -0.02), 0.58, 0.39, "ffe4b0", yaw=yaw)

    # Pull-out Slide Tray + 3 Framed 35mm Slides
    tray_root = make_empty("Photo_Slide_Tray", pt(-0.14, 0.275, -0.02), photo_root)
    tray_w = Part("Photo_Slide_Tray_Frame", tray_root, mat_wood, origin=w(*pt(-0.14, 0.275, -0.02)))
    tray_w.box_t(pt(-0.14, 0.285, -0.02), (0.56, 0.012, 0.35), "2d1c14", 0.02, yaw=yaw)
    for i in range(3):
        sx = -0.49 + i * 0.35
        tray_w.box_t(pt(sx, 0.298, -0.02), (0.155, 0.010, 0.22), "1d1512", 0.01, yaw=yaw)
        sl = Part(f"Photo_Slide_Card_{i}", tray_root, mat_photo_thumb[i], origin=w(*pt(-0.14, 0.275, -0.02)))
        sl.quad_top_t(pt(sx, 0.312, -0.02), 0.138, 0.202, "ffffff", yaw=yaw)

    # Sculpted Twin-Lens Reflex (TLR) Camera resting beside lightbox
    cx, cy, cz = pt(0.76, 0.16, 0.12)
    cam.box_t((cx, cy - 0.14, cz), (0.17, 0.02, 0.17), "2c1c13", 0.02, yaw=yaw - 0.26)
    cam.box_t((cx, cy, cz), (0.15, 0.16, 0.15), "1d222a", 0.02, yaw=yaw - 0.26)
    brass.box_t((cx, cy + 0.17, cz), (0.158, 0.024, 0.158), "cfa15e", 0.02, yaw=yaw - 0.26)
    brass.lathe_t((cx + 0.03, cy + 0.05, cz + 0.15), [(0, 0.068), (0.055, 0.068)], 18, "d6a964")
    brass.lathe_t((cx + 0.03, cy - 0.06, cz + 0.15), [(0, 0.068), (0.055, 0.068)], 18, "d6a964")

    # -------------------------------------------------------------------------
    # EXHIBIT 2 (Left-Center Wing): 《墨盐》Open Poem Spread, Inkstone & Seal
    # -------------------------------------------------------------------------
    dx, dy, dz = -1.35, 1.05, 0.08
    moyan_root = make_empty("Mini_MoyanDesk", (dx, dy, dz), left_wing)
    make_empty("Anchor_Mini_MoyanDesk", (dx, dy + 0.85, dz), left_wing)

    bx, by, bz = dx, dy + 0.005, dz + 0.04
    book_root = make_empty("Book_Moyan", (bx, by, bz), moyan_root)
    make_empty("Anchor_Book_Moyan", (bx, by + 0.42, bz), left_wing)
    cover = Part("Book_Moyan_Cover", book_root, mat_clay, origin=w(bx, by, bz))
    pages = Part("Book_Moyan_Spread", book_root, mat_book_spread, origin=w(bx, by, bz))

    cover.box_t((bx, by + 0.014, bz), (0.68, 0.014, 0.48), "273b54", 0.02)
    cover.box_t((bx, by + 0.032, bz), (0.65, 0.018, 0.45), "dfd2b8", 0.02)
    cover.box_t((bx + 0.02, by + 0.017, bz + 0.53), (0.020, 0.005, 0.10), "a83329", 0.02)

    bw, bd = 1.26, 0.88
    cols = 16
    pts = []
    for iz in (0, 1):
        tz = bz + (0.5 - iz) * bd
        for ix in range(cols + 1):
            u = ix / cols
            tx = bx + (u - 0.5) * bw
            half_u = (u * 2.0) if u <= 0.5 else ((u - 0.5) * 2.0)
            arch = 0.046 * sin(half_u * pi)
            dip = 0.016 * (1.0 - min(1.0, abs(u - 0.5) * 14.0))
            pts.append(w(tx, by + 0.054 + arch - dip, tz))
    faces, fuvs = [], []
    for ix in range(cols):
        u0, u1 = ix / cols, (ix + 1) / cols
        a, b, c, d = ix, ix + 1, (cols + 1) + ix + 1, (cols + 1) + ix
        faces.append((a, b, c, d))
        fuvs.append([(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)])
    pages.mesh(pts, faces, "ffffff", 0.0, face_uvs=fuvs, smooth=True)

    # Inkstone & Brush left of Book_Moyan
    ix, iz = dx - 0.88, dz - 0.08
    stone = Part("Study_Inkstone_Body", moyan_root, mat_ink_stone, origin=w(dx, dy, dz))
    pool = Part("Study_Inkstone_Pool", moyan_root, mat_ink_pool, origin=w(dx, dy, dz))
    brush = Part("Study_Brush_Set", moyan_root, mat_clay, origin=w(dx, dy, dz))
    stone.box_t((ix, dy + 0.028, iz), (0.20, 0.028, 0.16), "242b34", 0.02)
    pool.lathe_t((ix - 0.02, dy + 0.054, iz), [(0, 0.10), (0.007, 0.10)], 20, "0c1015")
    brush.box_t((dx - 0.82, dy + 0.020, dz + 0.24), (0.04, 0.020, 0.15), "523525", 0.02)
    brush.rod_t((dx - 1.14, dy + 0.064, dz + 0.24), (dx - 0.62, dy + 0.072, dz + 0.21), 0.014, 0.011, "c2a06c", 8)
    brush.rod_t((dx - 0.62, dy + 0.072, dz + 0.21), (dx - 0.50, dy + 0.075, dz + 0.20), 0.012, 0.003, "1a1a1e", 8)

    # Sculpted Shoushan Stone Seal (positioned closely at dx + 0.86 so always inside left-center focus view!)
    sx, sz = dx + 0.86, dz + 0.28
    seal_root = make_empty("ZhuSha_Seal_Block", (sx, dy, sz), moyan_root)
    make_empty("Anchor_ZhuSha_Seal_Block", (sx, dy + 0.36, sz), left_wing)
    seal = Part("Seal_Carved_Body", seal_root, mat_seal_stone, origin=w(sx, dy, sz))
    seal_b = Part("Seal_Brass_Collar", seal_root, mat_brass, origin=w(sx, dy, sz))

    def add_chamfered_pillar(part, cx, y0, y1, half_w, cham, col):
        ring_xy = [
            (-half_w + cham, +half_w), (+half_w - cham, +half_w),
            (+half_w, +half_w - cham), (+half_w, -half_w + cham),
            (+half_w - cham, -half_w), (-half_w + cham, -half_w),
            (-half_w, -half_w + cham), (-half_w, +half_w - cham),
        ]
        pts = [w(cx + rx, y0, sz + rz) for rx, rz in ring_xy] + [w(cx + rx, y1, sz + rz) for rx, rz in ring_xy]
        faces = [tuple(reversed(range(8))), tuple(range(8, 16))]
        for i in range(8):
            k = (i + 1) % 8
            faces.append((i, k, k + 8, i + 8))
        part.mesh(pts, faces, col, 0.04, smooth=False)

    add_chamfered_pillar(seal, sx, dy + 0.00, dy + 0.015, 0.070, 0.013, "681e17")
    add_chamfered_pillar(seal, sx, dy + 0.015, dy + 0.155, 0.066, 0.014, "842920")
    add_chamfered_pillar(seal, sx, dy + 0.155, dy + 0.172, 0.060, 0.013, "6e2119")
    add_chamfered_pillar(seal_b, sx, dy + 0.172, dy + 0.184, 0.068, 0.014, "c49854")
    add_chamfered_pillar(seal, sx, dy + 0.184, dy + 0.200, 0.062, 0.013, "8e3024")
    seal.rod_t((sx - 0.028, dy + 0.198, sz), (sx - 0.020, dy + 0.250, sz), 0.018, 0.014, "943326", 12, smooth=True)
    seal.rod_t((sx + 0.028, dy + 0.198, sz), (sx + 0.020, dy + 0.250, sz), 0.018, 0.014, "943326", 12, smooth=True)
    seal.rod_t((sx - 0.022, dy + 0.246, sz), (sx + 0.022, dy + 0.246, sz), 0.014, 0.014, "9c382a", 12, smooth=True)
    seal.lathe_t((sx, dy + 0.238, sz), [
        (0.0, 0.016), (0.015, 0.032), (0.032, 0.036), (0.044, 0.024), (0.052, 0.007)
    ], 20, "a03a2c", 0.03, smooth=True)

    # Companion Celadon Seal-Paste Box + Teacup
    cup = Part("Study_Celadon_Cup", moyan_root, mat_celadon, origin=w(dx, dy, dz))
    paste = Part("Study_Seal_Paste_Rim", moyan_root, mat_seal_stone, origin=w(dx, dy, dz))
    tea = Part("Study_Tea_Surface", moyan_root, mat_tea, origin=w(dx, dy, dz))
    px_box, pz_box = dx + 1.04, dz + 0.30
    cup.lathe_t((px_box, dy, pz_box), [
        (0.0, 0.068), (0.014, 0.088), (0.042, 0.095), (0.058, 0.086), (0.072, 0.060), (0.078, 0.016)
    ], 24, "94b8ac", 0.02, smooth=True)
    paste.lathe_t((px_box, dy + 0.036, pz_box), [(0.0, 0.096), (0.008, 0.096)], 24, "8f2920", 0.01, smooth=True)
    tx, tz = dx + 0.88, dz - 0.36
    cup.lathe_t((tx, dy, tz), [(0, 0.11), (0.02, 0.16), (0.034, 0.17)], 22, "90b5a8")
    cup.lathe_t((tx, dy + 0.022, tz), [(0, 0.075), (0.055, 0.115), (0.14, 0.155)], 22, "a4c6ba")
    tea.lathe_t((tx, dy + 0.125, tz), [(0, 0.128), (0.005, 0.128)], 18, "8f6c2e")

    # Warm Silk Scholar's Desk Lamp on back-left edge of Book_Moyan
    lx, lz = dx - 0.88, dz - 0.58
    l_br = Part("Moyan_Lamp_Brass", moyan_root, mat_brass, origin=w(dx, dy, dz))
    l_sh = Part("Moyan_Lamp_Shade", moyan_root, mat_lamp_glow, origin=w(dx, dy, dz))
    l_br.lathe_t((lx, dy, lz), [(0, 0.17), (0.028, 0.16), (0.07, 0.055), (0.60, 0.025)], 18, "c29654")
    l_sh.lathe_t((lx, dy + 0.54, lz), [(0, 0.24), (0.28, 0.16)], 18, "ffe2aa")

    # -------------------------------------------------------------------------
    # EXHIBIT 3 (Right Wing): Hinged Herbarium Vitrine, 3 Blueprints & Emerald Lamp
    # -------------------------------------------------------------------------
    rx, ry, rz = 1.95, 1.05, 0.08
    lab_root = make_empty("Mini_LabBench", (rx, ry, rz), right_wing)
    make_empty("Anchor_Mini_LabBench", (rx, ry + 0.90, rz), right_wing)

    hx, hy, hz = rx - 0.24, ry + 0.005, rz - 0.26
    herb_root = make_empty("Herbarium_Specimen_Box", (hx, hy, hz), lab_root)
    make_empty("Anchor_Herbarium_Specimen_Box", (hx, hy + 0.44, hz), right_wing)
    hbox = Part("Herbarium_Case_Base", herb_root, mat_wood, origin=w(hx, hy, hz))
    hbr = Part("Herbarium_Case_Brass", herb_root, mat_brass, origin=w(hx, hy, hz))

    hbox.box_t((hx, hy + 0.042, hz), (0.60, 0.042, 0.36), "4c3020", 0.02)
    hbox.box_t((hx, hy + 0.086, hz), (0.54, 0.010, 0.32), "172523", 0.02)
    hbr.box_t((hx, hy + 0.042, hz + 0.37), (0.09, 0.016, 0.015), "d6a964", 0.02)
    for sx_c in (-0.58, 0.58):
        for sz_c in (-0.34, 0.34):
            hbr.box_t((hx + sx_c, hy + 0.046, hz + sz_c), (0.036, 0.048, 0.036), "c89b59", 0.02)

    hinge_pos = (hx, hy + 0.088, hz - 0.33)
    lid_root = make_empty("Herbarium_Glass_Lid", hinge_pos, herb_root)
    lid_br = Part("Herbarium_Lid_Brass", lid_root, mat_brass, origin=w(*hinge_pos))
    lid_gl = Part("Herbarium_Lid_Glass", lid_root, mat_glass, origin=w(*hinge_pos))
    for sx_l in (-0.56, 0.56):
        lid_br.rod_t((hx + sx_l, hy + 0.088, hz - 0.33), (hx + sx_l, hy + 0.258, hz - 0.33), 0.011, 0.011, "d4a762", 6)
        lid_br.rod_t((hx + sx_l, hy + 0.088, hz + 0.33), (hx + sx_l, hy + 0.258, hz + 0.33), 0.011, 0.011, "d4a762", 6)
    lid_br.box_t((hx, hy + 0.258, hz + 0.33), (0.57, 0.011, 0.011), "d4a762", 0.02)
    lid_br.box_t((hx, hy + 0.258, hz - 0.33), (0.57, 0.011, 0.011), "d4a762", 0.02)
    lid_br.box_t((hx - 0.56, hy + 0.258, hz), (0.011, 0.011, 0.33), "d4a762", 0.02)
    lid_br.box_t((hx + 0.56, hy + 0.258, hz), (0.011, 0.011, 0.33), "d4a762", 0.02)
    lid_gl.box_t((hx, hy + 0.175, hz), (0.55, 0.082, 0.32), "cff6ef", 0.0)

    for i in range(4):
        sx_s = hx - 0.39 + i * 0.26
        sl = Part(f"Herbarium_Slide_{i}", herb_root, mat_slide[i], origin=w(sx_s, hy + 0.098, hz))
        sl.quad_top_t((sx_s, hy + 0.102, hz), 0.11, 0.25, "ffffff")

    # 3 Framed Cyanotype Blueprints neatly aligned inside left-center of Lab focus view
    plate_specs = [
        (0, rx - 1.02, rz + 0.42, "rongrong"),
        (1, rx - 0.24, rz + 0.44, "machine-herbarium"),
        (2, rx + 0.54, rz + 0.42, "memory-map"),
    ]
    for idx, px_p, pz_p, slug in plate_specs:
        pr = make_empty(f"Lab_Plate_{idx}", (px_p, ry + 0.005, pz_p), lab_root, props={"labProjectId": slug})
        pf = Part(f"Lab_Plate_Frame_{idx}", pr, mat_wood, origin=w(px_p, ry + 0.005, pz_p))
        pc = Part(f"Lab_Plate_Card_{idx}", pr, mat_bp[idx], origin=w(px_p, ry + 0.005, pz_p))
        pf.box_t((px_p, ry + 0.020, pz_p), (0.31, 0.020, 0.22), "4e3222", 0.02)
        pc.quad_top_t((px_p, ry + 0.042, pz_p), 0.275, 0.185, "ffffff")

    # Articulated Emerald Banker's Lamp + Glowing Vials + Brass Desk Compass on Far Right
    lx_l, lz_l = rx + 0.92, rz - 0.48
    lamp_root = make_empty("Lab_Desk_Lamp", (lx_l, ry, lz_l), lab_root)
    lb = Part("Lab_Lamp_Brass", lamp_root, mat_brass, origin=w(lx_l, ry, lz_l))
    lsh = Part("Lab_Lamp_EmeraldShade", lamp_root, mat_emerald, origin=w(lx_l, ry, lz_l))
    lbu = Part("Lab_Lamp_Bulb", lamp_root, mat_lamp_glow, origin=w(lx_l, ry, lz_l))
    lb.lathe_t((lx_l, ry, lz_l), [(0, 0.21), (0.028, 0.19), (0.075, 0.10), (0.13, 0.045)], 22, "c89c5c")
    lb.rod_t((lx_l, ry + 0.11, lz_l), (lx_l + 0.05, ry + 0.60, lz_l - 0.05), 0.025, 0.020, "cfa25f", 10)
    lb.rod_t((lx_l + 0.05, ry + 0.61, lz_l - 0.05), (lx_l - 0.11, ry + 0.88, lz_l + 0.07), 0.020, 0.016, "cfa25f", 10)
    sh_c = (lx_l - 0.14, ry + 0.75, lz_l + 0.11)
    lsh.lathe_t(sh_c, [(0.0, 0.33), (0.045, 0.31), (0.12, 0.24), (0.18, 0.11), (0.20, 0.036)], 26, "32a282")
    lbu.lathe_t((sh_c[0], sh_c[1] + 0.035, sh_c[2]), [(0, 0.05), (0.045, 0.068), (0.08, 0.036)], 12, "fff0c4")

    vials_g = Part("Lab_Vials_Glass", lab_root, mat_glass, origin=w(rx, ry, rz))
    vials_c = Part("Lab_Vials_Glow", lab_root, mat_jade_glow, origin=w(rx, ry, rz))
    for vx, vz, vh in ((rx + 1.18, rz + 0.02, 0.20), (rx + 1.32, rz + 0.12, 0.16), (rx + 1.22, rz + 0.24, 0.14)):
        vials_g.lathe_t((vx, ry, vz), [(0, 0.036), (vh, 0.036), (vh + 0.028, 0.024)], 14, "cff6ef", 0.0)
        vials_c.lathe_t((vx, ry + 0.012, vz), [(0, 0.028), (vh * 0.56, 0.028)], 12, "5ee8cb")

    comp_orn = Part("Lab_Brass_Compass", lab_root, mat_brass, origin=w(rx, ry, rz))
    comp_orn.lathe_t((rx + 1.48, ry, rz + 0.42), [(0.0, 0.14), (0.022, 0.145), (0.032, 0.12)], 24, "c99c58")
    comp_orn.rod_t((rx + 1.38, ry + 0.035, rz + 0.42), (rx + 1.58, ry + 0.035, rz + 0.42), 0.008, 0.003, "e6bf72", 6)


# =============================================================================
# 3. CENTRAL ATLAS ELEVATOR PLINTH (Rises Smoothly out of Floor Well)
# =============================================================================
def build_atlas_elevator_plinth():
    ax, ay, az = 0.0, 0.0, COMPASS_Z
    plinth = make_empty("Compass_Elevator_Plinth", (ax, ay, az))
    make_empty("Anchor_Mini_ChinaAtlas", (ax, 1.66, az), plinth)
    ped = Part("Atlas_Pedestal_Wood", plinth, mat_wood, origin=w(ax, ay, az))
    brass = Part("Atlas_Pedestal_Brass", plinth, mat_brass, origin=w(ax, ay, az))

    ped.lathe_t((ax, 0.0, az), [
        (0.0, 0.96), (0.02, 0.96), (0.06, 0.93), (0.11, 0.86), (0.17, 0.58),
        (0.24, 0.52), (0.58, 0.50), (0.68, 0.56), (0.76, 1.32), (0.81, 1.46),
        (0.85, 1.54), (0.89, 1.56), (0.915, 1.545), (0.925, 1.515),
    ], 64, "362016", 0.012, smooth=True)
    brass.lathe_t((ax, 0.865, az), [
        (0.0, 1.545), (0.012, 1.572), (0.036, 1.578), (0.052, 1.568), (0.062, 1.532), (0.056, 1.505)
    ], 64, "c29654", 0.012, smooth=True)
    brass.lathe_t((ax, 0.052, az), [
        (0.0, 0.945), (0.012, 0.962), (0.032, 0.962), (0.044, 0.942)
    ], 64, "ab8248", 0.012, smooth=True)


# =============================================================================
# 4. OBSERVATORY RETRACTABLE SKYLIGHT SHUTTERS & 3-TIER BRASS ARMILLARY
# =============================================================================
def build_observatory_assembly():
    # Retractable Cedar Skylight Shutters covering x in [-2.25, +2.25], z in [-1.35, +2.05]
    for side, name, sx in ((-1, "Skylight_Left_Shutter", -1.125), (1, "Skylight_Right_Shutter", +1.125)):
        sh_root = make_empty(name, (sx, SKYLIGHT_Y, COMPASS_Z))
        sh_w = Part(f"{name}_Wood", sh_root, mat_wood, origin=w(sx, SKYLIGHT_Y, COMPASS_Z))
        sh_b = Part(f"{name}_Brass", sh_root, mat_brass, origin=w(sx, SKYLIGHT_Y, COMPASS_Z))
        sh_w.box_t((sx, SKYLIGHT_Y, COMPASS_Z), (1.13, 0.075, 1.72), "2b1a12", 0.02)
        for rz in (-0.85, COMPASS_Z, 1.55):
            sh_b.box_t((sx, SKYLIGHT_Y - 0.085, rz), (1.06, 0.016, 0.024), "b88c4e", 0.01)
        sh_b.box_t((sx - side * 1.08, SKYLIGHT_Y - 0.085, COMPASS_Z), (0.028, 0.022, 1.66), "cfa25f", 0.01)

    # Deployable 2-Ring Sleek Wide Brass Armillary Assembly centered at (0.0, 2.18, COMPASS_Z)
    arm_y = 2.18
    arm_root = make_empty("Armillary_Assembly", (0.0, arm_y, COMPASS_Z))
    make_empty("Armillary_Mount_Socket", (0.0, arm_y, COMPASS_Z), arm_root)

    crown = Part("Armillary_Crown_Suspension", arm_root, mat_brass, origin=w(0.0, arm_y, COMPASS_Z))
    crown.rod_t((0.0, arm_y + 1.54, COMPASS_Z), (0.0, arm_y + 4.08, COMPASS_Z), 0.022, 0.030, "b88c4e", 10)
    crown.lathe_t((0.0, arm_y + 1.52, COMPASS_Z), [(0.0, 0.12), (0.06, 0.16), (0.14, 0.07), (0.20, 0.03)], 20, "d4a762")

    ring_o = Part("Armillary_Outer_Ring", arm_root, mat_brass, origin=w(0.0, arm_y, COMPASS_Z))
    ring_o.torus_t((0.0, arm_y, COMPASS_Z), 1.54, 0.017, 72, 10, "d6a964", tilt_x=0.14)

    ring_i = Part("Armillary_Inner_Ring", arm_root, mat_brass, origin=w(0.0, arm_y, COMPASS_Z))
    ring_i.torus_t((0.0, arm_y, COMPASS_Z), 1.38, 0.014, 64, 10, "e2b770", tilt_x=1.18, tilt_z=0.38)


# =============================================================================
# 5. SLIDING POCKET LATTICE WINDOW CASEMENTS (Slide Cleanly Without Canal Clip!)
# =============================================================================
def build_lattice_casements():
    # Origin at z = -5.52 in the wall reveal pocket behind wainscoting/sconces
    wy_mid = 3.17
    wz = -5.52
    make_empty("Anchor_Window_River", (0.0, 2.35, -5.45))

    for side, name, jamb_x in ((-1, "Window_Left_Casement", -2.55), (1, "Window_Right_Casement", +2.55)):
        cas_root = make_empty(name, (jamb_x, wy_mid, wz))
        cw = Part(f"{name}_Wood", cas_root, mat_wood, origin=w(jamb_x, wy_mid, wz))
        cb = Part(f"{name}_Brass", cas_root, mat_brass, origin=w(jamb_x, wy_mid, wz))

        mid_x = jamb_x - side * 1.275
        cw.box_t((jamb_x - side * 0.04, wy_mid, wz), (0.04, 1.71, 0.028), "442b1d", 0.02)
        cw.box_t((side * 0.035, wy_mid, wz), (0.035, 1.71, 0.028), "442b1d", 0.02)
        cw.box_t((mid_x, 1.50, wz), (1.275, 0.045, 0.028), "442b1d", 0.02)
        cw.box_t((mid_x, 4.84, wz), (1.275, 0.045, 0.028), "442b1d", 0.02)

        for kx in (0.33, 0.67):
            mx = jamb_x - side * (kx * 2.55)
            cw.box_t((mx, wy_mid, wz), (0.024, 1.66, 0.020), "4e3222", 0.02)
        for ry in (2.25, 3.15, 4.05):
            cw.box_t((mid_x, ry, wz), (1.24, 0.024, 0.020), "4e3222", 0.02)

        cb.box_t((side * 0.08, 2.85, wz + 0.032), (0.026, 0.085, 0.010), "d4a762", 0.01)
        cb.lathe_t((side * 0.08, 2.85, wz + 0.048), [(0.0, 0.024), (0.014, 0.024)], 12, "e0b56d")


# =============================================================================
# BUILD ALL GEOMETRY
# =============================================================================
build_room_shell()
build_split_compass_desk()
build_atlas_elevator_plinth()
build_observatory_assembly()
build_lattice_casements()

for p in parts:
    p.finish()


# =============================================================================
# 6. CYCLES DUAL IRRADIANCE LIGHTMAP BAKING (Warm Study + Observatory)
# =============================================================================
def setup_shared_lightmap_uv():
    shell_objs = [bpy.data.objects[name] for name in STATIC_SHELL_NAMES if name in bpy.data.objects]
    for obj in shell_objs:
        mesh = obj.data
        lm_uv = mesh.uv_layers.new(name="LightmapUV")
        mesh.uv_layers.active = lm_uv
        mesh.uv_layers.active_index = list(mesh.uv_layers).index(lm_uv)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in shell_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = shell_objs[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.015, area_weight=0.0, correct_aspect=True, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    return shell_objs


def add_cycles_light(name, ltype, tc, energy, color, size=1.0, target_tc=None):
    ldata = bpy.data.lights.new(name=name, type=ltype)
    ldata.energy = energy
    ldata.color = color
    if ltype == "POINT":
        ldata.shadow_soft_size = size
    elif ltype == "AREA":
        ldata.size = size
    lobj = bpy.data.objects.new(name=name, object_data=ldata)
    lobj.location = w(*tc)
    if target_tc is not None:
        direction = w(*target_tc) - lobj.location
        lobj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(lobj)
    return lobj


def bake_dual_lightmaps():
    shell_objs = setup_shared_lightmap_uv()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 1
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    scene.render.bake.margin = 4

    # Dim subtle indigo ambient world for Cycles indirect bounce
    world = bpy.data.worlds.new("BakeWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.045, 0.042, 0.075, 1.0)
    bg.inputs["Strength"].default_value = 0.55
    scene.world = world

    img_warm = bpy.data.images.new("LM_Warm", width=1024, height=1024, alpha=False, float_buffer=False)
    img_obs = bpy.data.images.new("LM_Obs", width=1024, height=1024, alpha=False, float_buffer=False)

    shell_mats = [mat_wood, mat_plaster, mat_clay]
    bake_nodes = []
    for mat in shell_mats:
        tex_node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        tex_node.name = "TMP_BAKE_TARGET"
        tex_node.image = img_warm
        mat.node_tree.nodes.active = tex_node
        bake_nodes.append((mat, tex_node))

    # --- Pass 1: Warm Nocturnal Study Lightmap ---
    warm_lights = [
        add_cycles_light("L_Pendant_BL", "POINT", (-3.8, 4.35, -2.0), 190.0, (1.0, 0.72, 0.36), size=0.35),
        add_cycles_light("L_Pendant_BR", "POINT", (3.8, 4.35, -2.0), 190.0, (1.0, 0.72, 0.36), size=0.35),
        add_cycles_light("L_Pendant_FL", "POINT", (-3.8, 4.35, 2.55), 165.0, (1.0, 0.72, 0.36), size=0.35),
        add_cycles_light("L_Pendant_FR", "POINT", (3.8, 4.35, 2.55), 165.0, (1.0, 0.72, 0.36), size=0.35),
        add_cycles_light("L_Desk_Warm", "POINT", (-1.85, 1.85, -0.35), 95.0, (1.0, 0.76, 0.42), size=0.25),
        add_cycles_light("L_Desk_Emerald", "POINT", (2.65, 1.95, -0.35), 85.0, (0.45, 0.94, 0.78), size=0.25),
        add_cycles_light("L_Window_Dusk", "AREA", (0.0, 3.25, -6.4), 240.0, (0.78, 0.56, 0.88), size=3.8, target_tc=(0.0, 2.4, 0.5)),
    ]

    bpy.ops.object.select_all(action="DESELECT")
    for obj in shell_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = shell_objs[0]
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)

    # --- Pass 2: Observatory Skylight + Dimmed Study Lightmap ---
    shutter_objs = [
        bpy.data.objects.get("Skylight_Left_Shutter_Wood"),
        bpy.data.objects.get("Skylight_Left_Shutter_Brass"),
        bpy.data.objects.get("Skylight_Right_Shutter_Wood"),
        bpy.data.objects.get("Skylight_Right_Shutter_Brass"),
    ]
    for s in shutter_objs:
        if s:
            s.hide_render = True
            s.hide_viewport = True

    for lobj in warm_lights:
        lobj.data.energy *= 0.14

    obs_lights = [
        add_cycles_light("L_Skylight_Celestial", "AREA", (0.0, 6.95, COMPASS_Z), 520.0, (0.34, 0.52, 0.96), size=3.4, target_tc=(0.0, 0.5, COMPASS_Z)),
        add_cycles_light("L_Singularity_GoldRim", "POINT", (0.0, 2.05, COMPASS_Z), 135.0, (1.0, 0.68, 0.30), size=0.35),
    ]
    for _, tex_node in bake_nodes:
        tex_node.image = img_obs

    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)

    # Save both WebPs into assets/ and dist/assets/ atomically
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 88
    scene.render.image_settings.color_mode = "RGB"
    with TemporaryDirectory(dir=ROOT) as tmp:
        for img, fname in ((img_warm, "room-lightmap-warm.webp"), (img_obs, "room-lightmap-observatory.webp")):
            tmp_out = Path(tmp) / fname
            img.save_render(filepath=str(tmp_out), scene=scene)
            if tmp_out.stat().st_size < 1000:
                raise RuntimeError(f"Baked lightmap {fname} is unexpectedly tiny/empty!")
            for folder in (REPO / "assets", REPO / "dist/assets"):
                pending = Path(tmp) / (folder.parent.name + "-" + fname)
                copyfile(tmp_out, pending)
                os.replace(pending, folder / fname)

    # Restore visibility & clean up temporary bake lights/nodes before GLB export
    for s in shutter_objs:
        if s:
            s.hide_render = False
            s.hide_viewport = False
    for lobj in warm_lights + obs_lights:
        ldata = lobj.data
        bpy.data.objects.remove(lobj, do_unlink=True)
        bpy.data.lights.remove(ldata, do_unlink=True)
    for mat, tex_node in bake_nodes:
        mat.node_tree.nodes.remove(tex_node)
    bpy.data.images.remove(img_warm)
    bpy.data.images.remove(img_obs)


bake_dual_lightmaps()

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "curiosity-room.blend"), compress=True)

with TemporaryDirectory(dir=ROOT) as tmp:
    out_glb = Path(tmp) / "curiosity-room.glb"
    res = bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        export_yup=True,
        export_extras=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    if res != {"FINISHED"} or out_glb.read_bytes()[:4] != b"glTF":
        raise RuntimeError("Failed to export curiosity-room.glb")
    for folder in (REPO / "assets", REPO / "dist/assets"):
        pending = Path(tmp) / (folder.parent.name + "-room.glb")
        copyfile(out_glb, pending)
        os.replace(pending, folder / "curiosity-room.glb")
print("EXPORTED v4.0 Phase 2 curiosity-room.glb + dual Cycles lightmaps OK")

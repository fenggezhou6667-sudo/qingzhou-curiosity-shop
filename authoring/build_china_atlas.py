"""Build the Song-Dynasty Mineral-Jade China Relief Atlas & Brass Armillary (v4.0 Phase 4).
Replaces synthetic mountain Gaussians with real AWS Mapzen Terrarium DEM topography
via authoring/fetch_china_dem.py, upscales relief grid to 200x156 smooth UVs, and bakes:
  - assets/china-atlas-albedo.webp (2048x1536 continuous Qiangli-Jiangshan mineral pigment map)
  - assets/china-atlas-normal.webp (2048x1536 central-difference DEM tangent normal map)

Run with: blender --background --factory-startup --python authoring/build_china_atlas.py
Exports: authoring/china-atlas.blend, assets/china-atlas.glb, assets/china-atlas-*.webp (+ dist/)
"""
from pathlib import Path
from math import sin, cos, pi, sqrt, exp
from random import Random
from shutil import copyfile
from tempfile import TemporaryDirectory
import os
import re
import sys
import bpy
import numpy as np
from mathutils import Vector, noise

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fetch_china_dem import fetch_or_load_china_dem, sample_dem_lonlat

TAU = 2 * pi
rng = Random(404)

if not bpy.app.background:
    raise RuntimeError("Run build_china_atlas.py in background Blender")
bpy.ops.wm.read_factory_settings(use_empty=True)

DEM_GRID = fetch_or_load_china_dem()


def smooth_dem_for_mesh(grid, passes=2):
    """2-pass separable [1, 4, 6, 4, 1]/16 binomial filter to remove Zoom-5 single-pixel spikes on 3D relief vertices."""
    g = np.array(grid, dtype=np.float32, copy=True)
    for _ in range(passes):
        p = np.pad(g, ((0, 0), (2, 2)), mode="edge")
        h = (p[:, :-4] + 4.0 * p[:, 1:-3] + 6.0 * p[:, 2:-2] + 4.0 * p[:, 3:-1] + p[:, 4:]) / 16.0
        p2 = np.pad(h, ((2, 2), (0, 0)), mode="edge")
        g = (p2[:-4, :] + 4.0 * p2[1:-3, :] + 6.0 * p2[2:-2, :] + 4.0 * p2[3:-1, :] + p2[4:, :]) / 16.0
    return g


DEM_MESH_GRID = smooth_dem_for_mesh(DEM_GRID, passes=2)


def linear(hexcolor, shade=1.0):
    def ch(i):
        s = int(hexcolor[i:i + 2], 16) / 255.0
        v = ((s + 0.055) / 1.055) ** 2.4 if s > 0.04045 else s / 12.92
        return min(1.0, max(0.0, v * shade))
    return (ch(0), ch(2), ch(4), 1.0)


def lerp_hex(h1, h2, t):
    t = max(0.0, min(1.0, t))
    c1 = [int(h1[i:i + 2], 16) for i in (0, 2, 4)]
    c2 = [int(h2[i:i + 2], 16) for i in (0, 2, 4)]
    out = [int(round(a + (b - a) * t)) for a, b in zip(c1, c2)]
    return f"{out[0]:02x}{out[1]:02x}{out[2]:02x}"


def make_pigment_mat(name, metallic=0.0, roughness=0.68, glow_color=None, glow=0.0, opacity=1.0):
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


def make_named_mat(name, hexcolor, metallic=0.0, roughness=0.4, glow_hex=None, glow=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = linear(hexcolor)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if glow > 0 and glow_hex:
        bsdf.inputs["Emission Color"].default_value = linear(glow_hex)
        bsdf.inputs["Emission Strength"].default_value = glow
    return mat


mat_mineral = make_pigment_mat("AtlasMineralJade", metallic=0.05, roughness=0.54)
mat_sea = make_pigment_mat("AtlasSeaBasin", metallic=0.14, roughness=0.38)
mat_southsea_lapis = make_pigment_mat("AtlasSouthSeaBasin", metallic=0.14, roughness=0.34)
mat_southsea_jade = make_pigment_mat("AtlasSouthSeaJade", metallic=0.08, roughness=0.42)
mat_vermilion_seal = make_named_mat("AtlasVermilionSeal", "b82b1e", roughness=0.36, glow_hex="d93c26", glow=0.25)
mat_brass = make_pigment_mat("ChinaGoldRim", metallic=0.86, roughness=0.28)
mat_bronze = make_pigment_mat("AtlasDarkBronze", metallic=0.62, roughness=0.46)
mat_river_main = make_named_mat("AtlasRiverFlowMat", "6cf2db", metallic=0.1, roughness=0.2, glow_hex="7ef7e4", glow=1.6)
mat_river_trib = make_named_mat("AtlasRiverTribMat", "48bfa8", metallic=0.1, roughness=0.25, glow_hex="5adbc2", glow=1.1)
mat_beacon_gold = make_pigment_mat("AtlasBeaconGoldGlow", metallic=0.22, roughness=0.24, glow_color=(1.0, 0.82, 0.44), glow=1.35)
mat_beacon_jade = make_pigment_mat("AtlasBeaconJadeGlow", metallic=0.18, roughness=0.26, glow_color=(0.48, 0.94, 0.84), glow=1.15)


def w(tx, ty, tz):
    """Three.js Y-up (tx, ty, tz) -> Blender Z-up (tx, -tz, ty)."""
    return Vector((tx, -tz, ty))


cmap_src = (REPO / "china-map.js").read_text(encoding="utf-8")


def extract_svg_path(const_name):
    m = re.search(rf'const\s+{const_name}\s*=\s*"([^"]+)"', cmap_src)
    if not m:
        raise RuntimeError(f"Could not find {const_name} in china-map.js")
    return m.group(1)


def sample_cubic_svg(d_str, steps_per_seg=4):
    tokens = re.findall(r"[MCZ]|-?\d+(?:\.\d+)?", d_str)
    pts = []
    i = 0
    cur = (0.0, 0.0)
    while i < len(tokens):
        tk = tokens[i]
        if tk == "M":
            cur = (float(tokens[i + 1]), float(tokens[i + 2]))
            pts.append(cur)
            i += 3
        elif tk == "C":
            p0 = cur
            p1 = (float(tokens[i + 1]), float(tokens[i + 2]))
            p2 = (float(tokens[i + 3]), float(tokens[i + 4]))
            p3 = (float(tokens[i + 5]), float(tokens[i + 6]))
            for s in range(1, steps_per_seg + 1):
                t = s / steps_per_seg
                u = 1.0 - t
                x = u**3 * p0[0] + 3 * u**2 * t * p1[0] + 3 * u * t**2 * p2[0] + t**3 * p3[0]
                y = u**3 * p0[1] + 3 * u**2 * t * p1[1] + 3 * u * t**2 * p2[1] + t**3 * p3[1]
                pts.append((x, y))
            cur = p3
            i += 7
        elif tk == "Z":
            i += 1
        else:
            i += 1
    if len(pts) > 2 and (pts[0][0] - pts[-1][0])**2 + (pts[0][1] - pts[-1][1])**2 < 1e-3:
        pts.pop()
    return pts


ATLAS_CY = 1.38
ATLAS_CZ = -41.5


def svg_to_xz(sx, sy):
    tx = (sx - 468.0) * 0.0302
    tz = ATLAS_CZ + (sy - 328.0) * 0.0318
    return (tx, tz)


def project_lonlat(lon, lat):
    sx = 32.0 + (lon - 73.2) * 14.0
    sy = 28.0 + (54.0 - lat) * 16.2
    return svg_to_xz(sx, sy)


def xz_to_lonlat(tx, tz):
    """Inverse projection from miniature relief (tx, tz) to real geographic (lon, lat)."""
    sx = tx / 0.0302 + 468.0
    sy = (tz - ATLAS_CZ) / 0.0318 + 328.0
    lon = 73.2 + (sx - 32.0) / 14.0
    lat = 54.0 - (sy - 28.0) / 16.2
    return lon, lat


OUTLINE_XZ = [svg_to_xz(x, y) for x, y in sample_cubic_svg(extract_svg_path("OUTLINE"), 5)]
HAINAN_XZ = [svg_to_xz(x, y) for x, y in sample_cubic_svg(extract_svg_path("HAINAN"), 3)]
TAIWAN_XZ = [svg_to_xz(x, y) for x, y in sample_cubic_svg(extract_svg_path("TAIWAN"), 3)]

ALL_RING_PTS = OUTLINE_XZ + HAINAN_XZ + TAIWAN_XZ
UV_XMIN = min(p[0] for p in ALL_RING_PTS) - 0.35
UV_XMAX = max(p[0] for p in ALL_RING_PTS) + 0.35
UV_ZMIN = min(p[1] for p in ALL_RING_PTS) - 0.35
UV_ZMAX = max(p[1] for p in ALL_RING_PTS) + 0.35
UV_W = max(1e-5, UV_XMAX - UV_XMIN)
UV_H = max(1e-5, UV_ZMAX - UV_ZMIN)


def xz_to_uv(tx, tz):
    """Shared planar UV where North (UV_ZMIN) sits at v=1 (top of WebP for Three flipY=true)."""
    u = max(0.0, min(1.0, (tx - UV_XMIN) / UV_W))
    v = max(0.0, min(1.0, 1.0 - (tz - UV_ZMIN) / UV_H))
    return (u, v)


PLACES = [
    ("玉林", 110.15, 22.63, True), ("北海", 109.12, 21.48, False), ("南宁", 108.32, 22.82, False),
    ("防城港", 108.35, 21.69, False), ("贵港", 109.60, 23.11, False),
    ("贵阳", 106.63, 26.65, False), ("昆明", 102.72, 25.04, False), ("丽江", 100.23, 26.87, False),
    ("大理", 100.27, 25.60, False),
    ("武汉", 114.30, 30.59, False), ("长沙", 112.94, 28.23, False), ("张家界", 110.48, 29.13, False),
    ("杭州", 120.15, 30.27, False), ("苏州", 120.60, 31.30, True), ("无锡", 120.31, 31.49, False),
    ("上海", 121.47, 31.23, True), ("济南", 116.99, 36.67, False),
    ("郑州", 113.62, 34.75, False), ("洛阳", 112.45, 34.62, False), ("华阴", 110.09, 34.57, True),
    ("西安", 108.94, 34.34, False), ("北京", 116.40, 39.90, False),
]

RIVERS = [
    ("River_Spline_Yangtze", True, [[91.8, 34.4], [95.8, 33.0], [98.8, 31.2], [99.8, 28.2], [100.2, 26.8], [101.9, 26.5], [103.2, 27.2], [104.6, 28.8], [106.6, 29.6], [108.4, 30.8], [111.3, 30.7], [113.1, 29.5], [114.3, 30.6], [116.0, 29.8], [117.8, 31.2], [118.8, 32.1], [120.3, 31.9], [121.6, 31.4]]),
    ("River_Spline_Yellow", True, [[96.0, 34.8], [99.2, 34.6], [101.2, 35.6], [103.8, 36.1], [105.8, 37.6], [106.8, 39.8], [108.6, 40.8], [111.2, 40.2], [110.4, 36.8], [110.3, 34.6], [112.4, 34.8], [113.6, 34.9], [115.4, 35.4], [117.0, 36.7], [118.8, 37.8]]),
    ("River_Spline_Xijiang", True, [[103.6, 25.4], [105.2, 24.4], [106.6, 23.8], [108.3, 22.8], [109.6, 23.1], [111.3, 23.5], [112.8, 23.1], [113.6, 22.5]]),
    ("River_Spline_3", False, [[104.8, 34.7], [107.2, 34.4], [108.9, 34.4], [110.3, 34.6]]),
    ("River_Spline_4", False, [[106.8, 33.2], [109.5, 32.7], [112.1, 32.0], [114.3, 30.6]]),
    ("River_Spline_5", False, [[110.8, 25.4], [112.6, 26.9], [112.9, 28.2], [113.1, 29.4]]),
    ("River_Spline_6", False, [[110.4, 22.9], [110.15, 22.63], [109.6, 22.0], [109.12, 21.55]]),
]

RIVERS_XZ = [(name, is_main, [project_lonlat(lon, lat) for lon, lat in pts]) for name, is_main, pts in RIVERS]


def dist_point_seg(px, pz, ax, az, bx, bz):
    vx, vz = bx - ax, bz - az
    wx, wz = px - ax, pz - az
    l2 = vx * vx + vz * vz
    if l2 < 1e-8:
        return sqrt(wx * wx + wz * wz)
    t = max(0.0, min(1.0, (wx * vx + wz * vz) / l2))
    dx, dz = px - (ax + t * vx), pz - (az + t * vz)
    return sqrt(dx * dx + dz * dz)


def dist_polyline(px, pz, poly):
    best = 1e9
    for i in range(len(poly) - 1):
        d = dist_point_seg(px, pz, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1])
        if d < best:
            best = d
    return best


def point_in_poly(x, z, poly):
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, zi = poly[i]
        xj, zj = poly[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def dist_to_border(x, z, poly):
    best = 1e9
    n = len(poly)
    for i in range(n):
        a = poly[i]
        b = poly[(i + 1) % n]
        d = dist_point_seg(x, z, a[0], a[1], b[0], b[1])
        if d < best:
            best = d
    return best


def dem_elevation_meters(tx, tz):
    lon, lat = xz_to_lonlat(tx, tz)
    return float(sample_dem_lonlat(DEM_MESH_GRID, lon, lat))


def relief_height_from_elev(elev_m, is_island=False, scale=2.38):
    e = np.maximum(0.0, elev_m)
    if is_island:
        return 0.10 + 0.42 * np.power(np.minimum(1.0, e / 2600.0), 0.78)
    # Three-tier China relief staircase curve: emphasizes eastern foothills + Tibetan ridges cleanly
    base = 0.08 + scale * np.power(np.minimum(1.25, e / 5800.0), 0.86)
    return base


def terrain_height(tx, tz, is_island=False):
    """Smoothed real AWS Terrarium DEM terrain height above ATLAS_CY."""
    elev_m = dem_elevation_meters(tx, tz)
    h = float(relief_height_from_elev(elev_m, is_island, scale=1.85))
    if not is_island:
        for _, is_main, rpoly in RIVERS_XZ:
            if not is_main:
                continue
            dr = dist_polyline(tx, tz, rpoly)
            if dr < 0.55:
                carve = exp(-(dr * dr) / 0.09)
                h *= (1.0 - 0.28 * carve)
    return max(0.06, h)


def bake_2k_china_textures():
    """Vectorized bake of 2048x1536 continuous Song-Dynasty albedo + tangent normal maps from real DEM."""
    W, H = 2048, 1536
    us = np.linspace(0.0, 1.0, W, dtype=np.float32)
    # Row 0 (bottom of Blender Image) -> v=0 (South), Row H-1 (top) -> v=1 (North)
    vs = np.linspace(0.0, 1.0, H, dtype=np.float32)
    ug, vg = np.meshgrid(us, vs)

    tx = UV_XMIN + ug * UV_W
    tz = UV_ZMIN + (1.0 - vg) * UV_H

    lon, lat = xz_to_lonlat(tx, tz)
    elev_m = sample_dem_lonlat(DEM_GRID, lon, lat)
    pos_m = np.maximum(0.0, elev_m)

    # Central-difference slope in relief height space
    h_map = relief_height_from_elev(pos_m, False)
    pixel_dx = UV_W / W
    pixel_dz = UV_H / H
    # Note: +col = +tx (+u), +row = +v = -tz (Northward)
    dh_du, dh_dv = np.gradient(h_map, pixel_dx, pixel_dz)  # axis 0 is v (row), axis 1 is u (col)
    # Wait: np.gradient returns [d/daxis0 (dv), d/daxis1 (du)]!
    dh_dv, dh_du = np.gradient(h_map, pixel_dz, pixel_dx)
    slope = np.sqrt(dh_du * dh_du + dh_dv * dh_dv)

    # Multi-frequency smooth mineral watercolor wash grain (deterministic harmonic wash)
    wash = (
        0.50
        + 0.25 * np.sin(tx * 1.45 + tz * 0.92) * np.cos(tx * 0.88 - tz * 1.65)
        + 0.15 * np.sin(tx * 3.80 - tz * 3.10)
        + 0.10 * np.cos(tx * 7.20 + tz * 6.40)
    )

    # Continuous Song-Dynasty 《千里江山图》 palette driven by real meters + slope
    # Bands: coastal celadon -> malachite green -> mineral ochre/blue -> Tibetan azurite -> Himalayan snow
    t_plain = np.clip(pos_m / 450.0, 0.0, 1.0)
    t_hill = np.clip((pos_m - 350.0) / 1350.0, 0.0, 1.0)
    t_mtn = np.clip((pos_m - 1500.0) / 2600.0, 0.0, 1.0)
    t_snow = np.clip((pos_m - 4250.0 - slope * 180.0) / 1450.0, 0.0, 1.0)

    def rgb(hex_s):
        return np.array([int(hex_s[0:2], 16) / 255.0, int(hex_s[2:4], 16) / 255.0, int(hex_s[4:6], 16) / 255.0], dtype=np.float32)

    c_coast = rgb("499684")
    c_plain = rgb("68b698")
    c_hill = rgb("2f7d76")
    c_ochre = rgb("b8914e")
    c_gilt = rgb("dab068")
    c_azurite = rgb("1e5070")
    c_indigo = rgb("17345a")
    c_frost = rgb("78a6b6")
    c_snow = rgb("f2f4ec")

    def mix_c(a, b, w_arr):
        w3 = w_arr[:, :, None]
        return a * (1.0 - w3) + b * w3

    col = mix_c(c_coast, c_plain, t_plain)
    col = mix_c(col, c_hill, t_hill)
    ochre_w = np.clip((wash - 0.44) * 1.75, 0.0, 1.0) * np.clip(1.0 - slope * 0.55, 0.25, 1.0) * (t_hill * (1.0 - t_mtn * 0.78))
    col = mix_c(col, c_ochre, ochre_w * 0.78)

    # Warm sunlit mineral-gold ridge kiss on southeastern/sunward mountain flanks
    sun_face = np.clip(-dh_du * 0.55 - dh_dv * 0.45, 0.0, 1.0)
    gilt_w = sun_face * np.clip(t_hill * 0.85, 0.0, 1.0) * (1.0 - t_snow * 0.85)
    col = mix_c(col, c_gilt, gilt_w * 0.28)

    ridge_az = np.clip(t_mtn * 0.78 + np.clip(slope * 0.55, 0.0, 0.45) * np.clip(pos_m / 1200.0, 0.0, 1.0), 0.0, 1.0)
    col = mix_c(col, c_azurite, ridge_az)
    col = mix_c(col, c_indigo, np.clip((t_mtn - 0.35) / 0.65, 0.0, 1.0) * 0.72)

    frost_w = np.clip((pos_m - 3700.0) / 1000.0, 0.0, 1.0)
    col = mix_c(col, c_frost, frost_w * 0.55)
    col = mix_c(col, c_snow, np.power(t_snow, 0.85))

    # Gentle valley ambient occlusion / slope crevice shading
    cavity = 1.0 - np.clip(slope * 0.22, 0.0, 0.26)
    col = np.clip(col * cavity[:, :, None], 0.0, 1.0)

    # Convert sRGB palette to linear so Three.js SRGBColorSpace decodes cleanly after WEBP encode
    albedo_rgba = np.ones((H, W, 4), dtype=np.float32)
    albedo_rgba[:, :, :3] = col

    # Tangent Normal Map (encoded directly as linear data values [0..1])
    norm_strength = 1.65
    nx = -dh_du * norm_strength
    ny = -dh_dv * norm_strength
    nz = np.ones_like(nx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    normal_rgba = np.ones((H, W, 4), dtype=np.float32)
    normal_rgba[:, :, 0] = np.clip((nx / nlen) * 0.5 + 0.5, 0.0, 1.0)
    normal_rgba[:, :, 1] = np.clip((ny / nlen) * 0.5 + 0.5, 0.0, 1.0)
    normal_rgba[:, :, 2] = np.clip((nz / nlen) * 0.5 + 0.5, 0.0, 1.0)

    scene = bpy.context.scene
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGB"

    with TemporaryDirectory(dir=ROOT) as tmp:
        for arr, fname, is_data, qual in (
            (albedo_rgba, "china-atlas-albedo.webp", False, 90),
            (normal_rgba, "china-atlas-normal.webp", True, 92),
        ):
            img = bpy.data.images.new(fname, width=W, height=H, alpha=False, float_buffer=False)
            if is_data:
                img.colorspace_settings.name = "Non-Color"
            img.pixels.foreach_set(arr.ravel())
            scene.render.image_settings.quality = qual
            tmp_out = Path(tmp) / fname
            img.save_render(filepath=str(tmp_out), scene=scene)
            for folder in (REPO / "assets", REPO / "dist/assets"):
                pending = Path(tmp) / (folder.parent.name + "-" + fname)
                copyfile(tmp_out, pending)
                os.replace(pending, folder / fname)
            bpy.data.images.remove(img)

    print(f"BAKED 2K DEM maps ({W}x{H}): elev max={pos_m.max():.1f}m, slope max={slope.max():.2f}")


parts = []


class Part:
    def __init__(self, name, parent=None, mat=mat_mineral, origin=(0, 0, 0)):
        self.name = name
        self.parent = parent
        self.mat = mat
        self.origin = Vector(origin)
        self.verts = []
        self.faces = []
        self.pigment = []
        self.uvs = []
        self.has_uv = False
        self.smooth_ranges = []
        parts.append(self)

    def _loc(self, pt):
        return Vector(pt) - self.origin

    def mesh(self, points, faces, colors, face_uvs=None, smooth=False):
        start = len(self.verts)
        self.verts.extend(self._loc(p) for p in points)
        f0 = len(self.faces)
        for idx, f in enumerate(faces):
            self.faces.append(tuple(start + i for i in f))
            col = colors[idx] if isinstance(colors, list) else colors
            self.pigment.append(linear(col, 1.0 + rng.uniform(-0.02, 0.02)))
            if face_uvs is not None:
                self.has_uv = True
                self.uvs.append(face_uvs[idx])
            else:
                self.uvs.append([(0.0, 0.0)] * len(f))
        if smooth:
            self.smooth_ranges.append(range(f0, len(self.faces)))

    def lathe_t(self, tc, profile, sides=24, color="cfa25f", smooth=True):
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
        self.mesh(pts, faces, color, smooth=smooth)

    def ring_t(self, tc, r_in, r_out, y_bot, y_top, sides=96, color="cfa25f", tilt_x=0.0, tilt_z=0.0):
        cx, cy, cz = tc
        pts = []
        for y in (y_bot, y_top):
            for r in (r_in, r_out):
                for i in range(sides):
                    a = TAU * i / sides
                    lx = r * cos(a)
                    lz = r * sin(a)
                    ly = y
                    if tilt_x:
                        ly2 = ly * cos(tilt_x) - lz * sin(tilt_x)
                        lz = ly * sin(tilt_x) + lz * cos(tilt_x)
                        ly = ly2
                    if tilt_z:
                        lx2 = lx * cos(tilt_z) - ly * sin(tilt_z)
                        ly = lx * sin(tilt_z) + ly * cos(tilt_z)
                        lx = lx2
                    pts.append(w(cx + lx, cy + ly, cz + lz))
        faces = []
        for i in range(sides):
            k = (i + 1) % sides
            bi0, bi1 = i, k
            bo0, bo1 = sides + i, sides + k
            ti0, ti1 = 2 * sides + i, 2 * sides + k
            to0, to1 = 3 * sides + i, 3 * sides + k
            faces.append((ti0, to0, to1, ti1))
            faces.append((bo0, bi0, bi1, bo1))
            faces.append((bo0, bo1, to1, to0))
            faces.append((bi1, bi0, ti0, ti1))
        self.mesh(pts, faces, color, smooth=False)

    def finish(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        mesh.materials.append(self.mat)
        pigment = mesh.color_attributes.new(name="Pigment", type="BYTE_COLOR", domain="CORNER")
        for poly, rgba in zip(mesh.polygons, self.pigment):
            for li in poly.loop_indices:
                pigment.data[li].color = rgba
        if self.has_uv:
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
        bpy.context.collection.objects.link(obj)
        if self.parent:
            obj.parent = self.parent
            obj.location = self.origin - self.parent.location
        return obj


def make_empty(name, tc, parent=None):
    obj = bpy.data.objects.new(name, None)
    loc = w(*tc)
    bpy.context.collection.objects.link(obj)
    if parent:
        obj.parent = parent
        obj.location = loc - parent.location
    else:
        obj.location = loc
    return obj


# =============================================================================
# 1. REAL DEM SMOOTH UV RELIEF LANDMASSES + GILDED COASTLINE RIM
# =============================================================================
def build_landmass(name, rim_name, poly_xz, grid_nx, grid_nz, is_island=False):
    relief = Part(name, None, mat_mineral)
    rim = Part(rim_name, None, mat_brass)

    xs = [p[0] for p in poly_xz]
    zs = [p[1] for p in poly_xz]
    xmin, xmax = min(xs), max(xs)
    zmin, zmax = min(zs), max(zs)
    dx = (xmax - xmin) / grid_nx
    dz = (zmax - zmin) / grid_nz

    grid_idx = {}
    pts = []
    pt_uvs = []
    for iz in range(grid_nz + 1):
        z = zmin + iz * dz
        for ix in range(grid_nx + 1):
            x = xmin + ix * dx
            if point_in_poly(x, z, poly_xz):
                db = dist_to_border(x, z, poly_xz)
                edge_taper = min(1.0, db / (0.42 if not is_island else 0.15))
                edge_s = edge_taper * edge_taper * (3.0 - 2.0 * edge_taper)
                h = 0.06 + (terrain_height(x, z, is_island) - 0.06) * (0.04 + 0.96 * edge_s)
                grid_idx[(ix, iz)] = len(pts)
                pts.append(w(x, ATLAS_CY + h, z))
                pt_uvs.append(xz_to_uv(x, z))

    faces = []
    fuvs = []
    cols = []
    for iz in range(grid_nz):
        for ix in range(grid_nx):
            k00 = grid_idx.get((ix, iz))
            k10 = grid_idx.get((ix + 1, iz))
            k11 = grid_idx.get((ix + 1, iz + 1))
            k01 = grid_idx.get((ix, iz + 1))
            present = [k for k in (k00, k10, k11, k01) if k is not None]
            if len(present) == 4:
                for tri in ((k00, k01, k11), (k00, k11, k10)):
                    faces.append(tri)
                    fuvs.append([pt_uvs[tri[0]], pt_uvs[tri[1]], pt_uvs[tri[2]]])
                    cols.append("ffffff")
            elif len(present) == 3:
                a, b, c = present
                pa, pb, pc = pts[a], pts[b], pts[c]
                cross_z = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x)
                tri = (a, b, c) if cross_z > 0 else (a, c, b)
                faces.append(tri)
                fuvs.append([pt_uvs[tri[0]], pt_uvs[tri[1]], pt_uvs[tri[2]]])
                cols.append("ffffff")

    relief.mesh(pts, faces, cols, face_uvs=fuvs, smooth=True)

    # Watertight vertical mineral cliff walls sealing every open boundary edge down into the base plinth!
    half_edges = set()
    for f in faces:
        nf = len(f)
        for k in range(nf):
            half_edges.add((f[k], f[(k + 1) % nf]))
    cliff_pts = []
    cliff_faces = []
    cliff_fuvs = []
    cliff_cols = []
    cliff_bot_z = ATLAS_CY + 0.01
    for a, b in half_edges:
        if (b, a) not in half_edges:
            pa, pb = pts[a], pts[b]
            ua, ub = pt_uvs[a], pt_uvs[b]
            idx0 = len(cliff_pts)
            cliff_pts.extend([
                Vector((pa.x, pa.y, pa.z)),
                Vector((pb.x, pb.y, pb.z)),
                Vector((pb.x, pb.y, cliff_bot_z)),
                Vector((pa.x, pa.y, cliff_bot_z)),
            ])
            cliff_faces.append((idx0, idx0 + 1, idx0 + 2, idx0 + 3))
            cliff_fuvs.append([ua, ub, ub, ua])
            cliff_cols.append("ffffff")
    if cliff_faces:
        relief.mesh(cliff_pts, cliff_faces, cliff_cols, face_uvs=cliff_fuvs, smooth=False)

    # Solid 2-tier sculpted jade cliff skirt + flat solid base cap with shared coastal UVs
    n = len(poly_xz)
    area2 = 0.0
    for i in range(n):
        x0, z0 = poly_xz[i]
        x1, z1 = poly_xz[(i + 1) % n]
        area2 += x0 * (-z1) - x1 * (-z0)
    ring_xz = list(poly_xz) if area2 > 0 else list(reversed(poly_xz))

    base_top_y = ATLAS_CY + 0.06
    base_mid_y = ATLAS_CY - 0.28
    base_bot_y = ATLAS_CY - 0.62

    skirt_pts = []
    skirt_uvs = []
    for y_lvl, scale_out in ((base_top_y, 0.0), (base_mid_y, 0.06), (base_bot_y, 0.14)):
        for i in range(n):
            px, pz = ring_xz[i]
            nx_p = ring_xz[(i + 1) % n]
            pr_p = ring_xz[(i - 1) % n]
            tx_v = nx_p[0] - pr_p[0]
            tz_v = nx_p[1] - pr_p[1]
            ln = sqrt(tx_v * tx_v + tz_v * tz_v) + 1e-8
            ox, oz = (-tz_v / ln) * scale_out, (tx_v / ln) * scale_out
            skirt_pts.append(w(px + ox, y_lvl, pz + oz))
            skirt_uvs.append(xz_to_uv(px, pz))
    skirt_faces = []
    skirt_fuvs = []
    skirt_cols = []
    for tier, col in ((0, "7ca49c"), (1, "587d7a")):
        lo = tier * n
        hi = (tier + 1) * n
        for i in range(n):
            k = (i + 1) % n
            f = (hi + i, hi + k, lo + k, lo + i)
            skirt_faces.append(f)
            skirt_fuvs.append([skirt_uvs[idx] for idx in f])
            skirt_cols.append(col)
    relief.mesh(skirt_pts, skirt_faces, skirt_cols, face_uvs=skirt_fuvs, smooth=False)

    curve_data = bpy.data.curves.new(f"{name}_cap_curve", type="CURVE")
    curve_data.dimensions = "2D"
    curve_data.fill_mode = "BOTH"
    sp = curve_data.splines.new("POLY")
    sp.points.add(n - 1)
    for i, (px, pz) in enumerate(ring_xz):
        sp.points[i].co = (px, -pz, 0.0, 1.0)
    sp.use_cyclic_u = True
    c_obj = bpy.data.objects.new(f"{name}_cap_tmp", curve_data)
    bpy.context.collection.objects.link(c_obj)
    deps = bpy.context.evaluated_depsgraph_get()
    eval_mesh = c_obj.evaluated_get(deps).to_mesh()
    cap_pts = [Vector((v.co.x, v.co.y, base_top_y)) for v in eval_mesh.vertices]
    cap_uvs = [xz_to_uv(v.co.x, -v.co.y) for v in eval_mesh.vertices]
    cap_faces = [tuple(p.vertices) for p in eval_mesh.polygons]
    cap_fuvs = [[cap_uvs[idx] for idx in f] for f in cap_faces]
    cap_cols = ["c8dcd6" for _ in cap_faces]
    relief.mesh(cap_pts, cap_faces, cap_cols, face_uvs=cap_fuvs, smooth=False)
    c_obj.evaluated_get(deps).to_mesh_clear()
    bpy.data.objects.remove(c_obj, do_unlink=True)
    bpy.data.curves.remove(curve_data)

    # Raised beveled brushed-gold coastline rim
    rw = 0.065 if not is_island else 0.045
    rh = 0.085
    rim_pts = []
    for i in range(n):
        px, pz = ring_xz[i]
        nx_p = ring_xz[(i + 1) % n]
        pr_p = ring_xz[(i - 1) % n]
        tx_v = nx_p[0] - pr_p[0]
        tz_v = nx_p[1] - pr_p[1]
        ln = sqrt(tx_v * tx_v + tz_v * tz_v) + 1e-8
        ox, oz = (-tz_v / ln) * rw, (tx_v / ln) * rw
        rim_pts.extend([
            w(px - ox * 0.4, base_top_y, pz - oz * 0.4),
            w(px + ox, base_top_y - 0.02, pz + oz),
            w(px + ox * 0.8, base_top_y + rh, pz + oz * 0.8),
            w(px - ox * 0.3, base_top_y + rh, pz - oz * 0.3),
        ])
    rim_faces = []
    for i in range(n):
        k = (i + 1) % n
        a, b = i * 4, k * 4
        rim_faces.append((a + 1, b + 1, b + 2, a + 2))
        rim_faces.append((a + 2, b + 2, b + 3, a + 3))
        rim_faces.append((a + 3, b + 3, b + 0, a + 0))
    rim.mesh(rim_pts, rim_faces, "dfba72", smooth=False)


# =============================================================================
# 2. NOCTURNAL SEA BASIN & BRASS ARMILLARY MERIDIAN RINGS
# =============================================================================
def build_plinth_and_armillary():
    root = make_empty("China_Plinth_Frame", (0.0, 0.0, ATLAS_CZ))
    sea = Part("Atlas_Sea_Basin", root, mat_sea, origin=w(0.0, 0.0, ATLAS_CZ))
    bronze = Part("Atlas_Pedestal_Bronze", root, mat_bronze, origin=w(0.0, 0.0, ATLAS_CZ))
    brass = Part("Atlas_Compass_Brass", root, mat_brass, origin=w(0.0, 0.0, ATLAS_CZ))

    y_sea = ATLAS_CY - 0.52
    rings, segs = 12, 72
    pts = [w(0.0, y_sea, ATLAS_CZ)]
    uv_list = [(0.5, 0.5)]
    for j in range(1, rings + 1):
        r = 16.0 * (j / rings)
        for i in range(segs):
            a = TAU * i / segs
            rx, rz = r * cos(a), r * sin(a)
            pts.append(w(rx, y_sea, ATLAS_CZ + rz))
            uv_list.append((0.5 + rx / 32.0, 0.5 + rz / 32.0))
    faces, cols, face_uvs = [], [], []
    for i in range(segs):
        k = (i + 1) % segs
        faces.append((0, 1 + k, 1 + i))
        cols.append("122c38")
        face_uvs.append([uv_list[0], uv_list[1 + k], uv_list[1 + i]])
    for j in range(1, rings):
        lo = 1 + (j - 1) * segs
        hi = 1 + j * segs
        frac = j / rings
        col = lerp_hex("153240", "081520", frac)
        for i in range(segs):
            k = (i + 1) % segs
            faces.append((lo + i, lo + k, hi + k, hi + i))
            cols.append(col)
            face_uvs.append([uv_list[lo + i], uv_list[lo + k], uv_list[hi + k], uv_list[hi + i]])
    sea.mesh(pts, faces, cols, face_uvs=face_uvs, smooth=False)

    bronze.ring_t((0.0, y_sea, ATLAS_CZ), 15.85, 16.95, -0.95, 0.28, 72, "1d2b34")
    bronze.ring_t((0.0, y_sea, ATLAS_CZ), 14.50, 16.20, -1.65, -0.92, 32, "142028")
    brass.ring_t((0.0, y_sea, ATLAS_CZ), 15.92, 16.22, 0.24, 0.36, 96, "d6ad66")
    brass.ring_t((0.0, y_sea, ATLAS_CZ), 16.65, 16.90, 0.22, 0.34, 96, "c0944f")
    for i in range(72):
        a = TAU * i / 72
        is_card = (i % 18 == 0)
        is_term = (i % 3 == 0)
        r0 = 16.22
        r1 = 16.65 if is_card else (16.56 if is_term else 16.42)
        tw = 0.085 if is_card else (0.045 if is_term else 0.022)
        rm = 0.5 * (r0 + r1)
        rl = 0.5 * (r1 - r0)
        ca, sa = cos(a), sin(a)
        cx, cz = rm * ca, ATLAS_CZ + rm * sa
        p_pts = [
            w(cx - ca * rl - sa * tw, y_sea + 0.34, cz - sa * rl + ca * tw),
            w(cx + ca * rl - sa * tw, y_sea + 0.34, cz + sa * rl + ca * tw),
            w(cx + ca * rl + sa * tw, y_sea + 0.34, cz + sa * rl - ca * tw),
            w(cx - ca * rl + sa * tw, y_sea + 0.34, cz - sa * rl - ca * tw),
        ]
        brass.mesh(p_pts, [(0, 1, 2, 3)], "ecc87e" if is_card else "c89c56")
        if is_card:
            brass.lathe_t((16.80 * ca, y_sea + 0.32, ATLAS_CZ + 16.80 * sa),
                          [(0, 0.22), (0.14, 0.26), (0.34, 0.14), (0.52, 0.04)], 12, "e6be72")

    orb = Part("Atlas_Orbital_Ring", None, mat_brass, origin=w(0.0, y_sea + 0.35, ATLAS_CZ))
    orb.ring_t((0.0, y_sea + 0.35, ATLAS_CZ), 17.65, 17.92, -0.07, 0.07, 96, "d9b26a", tilt_x=0.14, tilt_z=-0.06)
    for i in range(12):
        a = TAU * i / 12
        rx, rz = 17.78 * cos(a), 17.78 * sin(a)
        ry = -rz * sin(0.14)
        rz_t = rz * cos(0.14)
        orb.lathe_t((rx, y_sea + 0.35 + ry, ATLAS_CZ + rz_t), [(0, 0.14), (0.12, 0.14)], 10, "f2d28a")


# =============================================================================
# 3. LUMINOUS FLOWING RIVER RIBBONS & 22 CITY BEACONS (Seated on Real DEM!)
# =============================================================================
def build_rivers():
    for rname, is_main, pts_xz in RIVERS_XZ:
        dense = []
        n = len(pts_xz)
        for i in range(n - 1):
            p0 = pts_xz[max(0, i - 1)]
            p1 = pts_xz[i]
            p2 = pts_xz[i + 1]
            p3 = pts_xz[min(n - 1, i + 2)]
            for s in range(6):
                t = s / 6.0
                t2, t3 = t * t, t * t * t
                x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
                z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
                dense.append((x, z))
        dense.append(pts_xz[-1])

        river = Part(rname, None, mat_river_main if is_main else mat_river_trib)
        r_pts = []
        m = len(dense)
        for i, (px, pz) in enumerate(dense):
            u = i / max(1, m - 1)
            prev = dense[max(0, i - 1)]
            nxt = dense[min(m - 1, i + 1)]
            tx_v, tz_v = nxt[0] - prev[0], nxt[1] - prev[1]
            ln = sqrt(tx_v * tx_v + tz_v * tz_v) + 1e-8
            nx, nz = -tz_v / ln, tx_v / ln
            hw = (0.095 + 0.085 * u) if is_main else (0.048 + 0.032 * u)
            h_val = terrain_height(px, pz, False)
            y_r = ATLAS_CY + h_val + 0.065
            r_pts.append(w(px - nx * hw, y_r, pz - nz * hw))
            r_pts.append(w(px + nx * hw, y_r, pz + nz * hw))
        r_faces, r_uvs = [], []
        for i in range(m - 1):
            u0 = i / max(1, m - 1)
            u1 = (i + 1) / max(1, m - 1)
            a, b = i * 2, (i + 1) * 2
            r_faces.append((a, b, b + 1, a + 1))
            r_uvs.append([(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)])
        river.mesh(r_pts, r_faces, "7cf5e2" if is_main else "56cbb8", face_uvs=r_uvs, smooth=True)


def build_city_beacons():
    for idx, (cname, lon, lat, is_major) in enumerate(PLACES):
        tx, tz = project_lonlat(lon, lat)
        h_val = terrain_height(tx, tz, False)
        by = ATLAS_CY + h_val + 0.02
        root = make_empty(f"City_Beacon_{idx}", (tx, by, tz))
        make_empty(f"Anchor_City_Beacon_{idx}", (tx, by + 0.78, tz))

        base = Part(f"City_Beacon_Base_{idx}", root, mat_brass, origin=w(tx, by, tz))
        glow = Part(f"City_Beacon_Core_{idx}", root, mat_beacon_gold if is_major else mat_beacon_jade, origin=w(tx, by, tz))

        h_stem = 0.28 if is_major else 0.22
        r_base = 0.16 if is_major else 0.13
        base.lathe_t((tx, by, tz), [(0, r_base), (0.045, r_base * 0.85), (0.10, 0.08), (h_stem, 0.052)], 12, "dfb569" if is_major else "c8a160", smooth=True)
        glow.lathe_t((tx, by + h_stem, tz), [(0, 0.052), (0.11, 0.105 if is_major else 0.088), (0.28, 0.018)], 8, "ffd68a" if is_major else "8ae8d2", smooth=False)


def build_south_china_sea_inset_and_seal():
    """Add canonical Southeast South China Sea gilt-gold inset frame (with 10-dash boundary & 4 island groups), Diaoyu Islands, and a warm vermilion lacquer chop seal."""
    y_sea = ATLAS_CY - 0.52

    def add_box(part, cx, cy, cz, hx, hy, hz, col):
        pts = [
            w(cx - hx, cy - hy, cz + hz), w(cx + hx, cy - hy, cz + hz),
            w(cx + hx, cy - hy, cz - hz), w(cx - hx, cy - hy, cz - hz),
            w(cx - hx, cy + hy, cz + hz), w(cx + hx, cy + hy, cz + hz),
            w(cx + hx, cy + hy, cz - hz), w(cx - hx, cy + hy, cz - hz),
        ]
        faces = [
            (3, 2, 1, 0), (4, 5, 6, 7),
            (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
        ]
        part.mesh(pts, faces, col, smooth=False)

    def add_seg_bar(part, ax, az, bx, bz, y_bot, y_top, hw, col):
        dx, dz = bx - ax, bz - az
        ln = sqrt(dx * dx + dz * dz) + 1e-8
        nx, nz = (-dz / ln) * hw, (dx / ln) * hw
        pts = [
            w(ax - nx, y_bot, az - nz), w(ax + nx, y_bot, az + nz),
            w(bx + nx, y_bot, bz + nz), w(bx - nx, y_bot, bz - nz),
            w(ax - nx, y_top, az - nz), w(ax + nx, y_top, az + nz),
            w(bx + nx, y_top, bz + nz), w(bx - nx, y_top, bz - nz),
        ]
        faces = [
            (3, 2, 1, 0), (4, 5, 6, 7),
            (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
        ]
        part.mesh(pts, faces, col, smooth=False)

    # 1. Southeastern Gilt-Gold South China Sea Inset Frame (well inside r=15.6 sea basin, east of Taiwan/Hainan)
    icx, icz = 10.35, ATLAS_CZ + 5.95
    hw, hd = 1.78, 2.48
    root = make_empty("Atlas_SouthSea_Inset", (icx, y_sea + 0.04, icz))
    frame = Part("Atlas_SouthSea_Frame", root, mat_brass, origin=w(icx, y_sea + 0.04, icz))
    basin = Part("Atlas_SouthSea_Basin", root, mat_southsea_lapis, origin=w(icx, y_sea + 0.04, icz))
    isles = Part("Atlas_SouthSea_Islands", root, mat_southsea_jade, origin=w(icx, y_sea + 0.04, icz))
    dashes = Part("Atlas_SouthSea_DashLine", root, mat_brass, origin=w(icx, y_sea + 0.04, icz))

    # Deeper lapis sea plate + outer double gilt-gold bevel border
    add_box(basin, icx, y_sea + 0.06, icz, hw, 0.035, hd, "0e283b")
    bar_t = 0.085
    bar_h = 0.065
    add_box(frame, icx, y_sea + 0.085, icz - hd - bar_t * 0.5, hw + bar_t, bar_h, bar_t, "e2bb70")
    add_box(frame, icx, y_sea + 0.085, icz + hd + bar_t * 0.5, hw + bar_t, bar_h, bar_t, "e2bb70")
    add_box(frame, icx - hw - bar_t * 0.5, y_sea + 0.085, icz, bar_t, bar_h, hd + bar_t, "d4a762")
    add_box(frame, icx + hw + bar_t * 0.5, y_sea + 0.085, icz, bar_t, bar_h, hd + bar_t, "d4a762")

    # Project Inset Geographic Lon [105.0..122.5], Lat [2.5..25.8] onto (x, z)
    def inset_xz(lon, lat):
        u = (lon - 105.0) / 17.5
        v = (25.8 - lat) / 23.3
        return icx - hw + 0.14 + u * (2.0 * hw - 0.28), icz - hd + 0.16 + v * (2.0 * hd - 0.32)

    # Top framing corner land anchors (miniature Hainan & Taiwan silhouettes in northwest/northeast corners)
    h_cx, h_cz = inset_xz(109.7, 19.2)
    isles.lathe_t((h_cx, y_sea + 0.095, h_cz), [(0, 0.22), (0.04, 0.18), (0.065, 0.05)], 10, "4d9886", smooth=True)
    t_cx, t_cz = inset_xz(121.0, 23.8)
    isles.lathe_t((t_cx, y_sea + 0.095, t_cz), [(0, 0.15), (0.04, 0.12), (0.065, 0.04)], 8, "4d9886", smooth=True)

    # Dongsha, Xisha, Zhongsha (incl. Huangyan Dao), Nansha archipelagos + Zengmu Ansha
    island_clusters = [
        (116.7, 20.7, 0.075, 0.055, "6ac6ad"),  # Dongsha
        (111.8, 16.5, 0.065, 0.055, "6ac6ad"),  # Xisha Yongle
        (112.4, 16.9, 0.070, 0.060, "74d2b8"),  # Xisha Yongxing
        (114.5, 15.8, 0.065, 0.050, "68c4aa"),  # Zhongsha
        (117.8, 15.1, 0.062, 0.055, "74d2b8"),  # Huangyan Dao
        (114.3, 10.6, 0.068, 0.062, "7cd8be"),  # Nansha North
        (112.8, 8.9,  0.072, 0.064, "74d2b8"),  # Nansha Mid
        (115.4, 8.2,  0.065, 0.058, "6ac6ad"),  # Nansha East
        (111.9, 6.4,  0.060, 0.052, "68c4aa"),  # Nansha South
        (112.3, 4.0,  0.058, 0.048, "d9b672"),  # Zengmu Ansha gold marker
    ]
    for ilon, ilat, rad, h_i, icol in island_clusters:
        ix, iz = inset_xz(ilon, ilat)
        isles.lathe_t((ix, y_sea + 0.095, iz), [(0, rad), (h_i * 0.65, rad * 0.72), (h_i, rad * 0.18)], 8, icol, smooth=True)

    # Canonical 10-dash gilt-gold maritime boundary segments around South China Sea
    dash_segments = [
        ((122.0, 22.8), (121.6, 20.8)),
        ((121.1, 19.3), (120.0, 17.5)),
        ((119.5, 15.8), (118.9, 13.7)),
        ((118.3, 12.1), (117.6, 9.8)),
        ((116.5, 8.2),  (115.2, 6.2)),
        ((113.8, 4.6),  (111.7, 3.6)),
        ((110.2, 4.4),  (109.2, 6.5)),
        ((109.0, 8.7),  (109.6, 11.1)),
        ((109.9, 13.3), (109.3, 15.6)),
        ((108.6, 17.3), (108.4, 19.3)),
    ]
    for p0, p1 in dash_segments:
        ax, az = inset_xz(*p0)
        bx, bz = inset_xz(*p1)
        add_seg_bar(dashes, ax, az, bx, bz, y_sea + 0.092, y_sea + 0.132, 0.042, "f2cc7e")

    # 2. Diaoyu Islands northeast of Taiwan (123.47 E, 25.74 N)
    dx_p, dz_p = project_lonlat(123.47, 25.74)
    dy_isles = Part("China_Diaoyu_Relief", None, mat_mineral)
    dy_isles.lathe_t((dx_p, ATLAS_CY + 0.05, dz_p), [(0, 0.22), (0.06, 0.16), (0.12, 0.04)], 10, "58ab96", smooth=True)
    dy_isles.lathe_t((dx_p + 0.28, ATLAS_CY + 0.05, dz_p - 0.08), [(0, 0.14), (0.08, 0.03)], 8, "64b8a2", smooth=True)

    # 3. Warm Vermilion Lacquer Square Chop Seal (朱砂印章) in Southwest Sea Basin
    sx, sz = -8.65, ATLAS_CZ + 8.65
    seal_root = make_empty("Atlas_Vermilion_Seal", (sx, y_sea + 0.04, sz))
    seal_rim = Part("Atlas_Seal_GoldRim", seal_root, mat_brass, origin=w(sx, y_sea + 0.04, sz))
    seal_body = Part("Atlas_Seal_Vermilion", seal_root, mat_vermilion_seal, origin=w(sx, y_sea + 0.04, sz))
    add_box(seal_rim, sx, y_sea + 0.06, sz, 0.72, 0.04, 0.72, "d9b26a")
    add_box(seal_body, sx, y_sea + 0.11, sz, 0.62, 0.035, 0.62, "b82b1e")
    seal_body.lathe_t((sx, y_sea + 0.145, sz), [(0, 0.24), (0.09, 0.22), (0.16, 0.12), (0.20, 0.04)], 12, "c83424")


bake_2k_china_textures()
build_landmass("China_Mainland_Relief_0", "China_Mainland_Relief_0_Rim", OUTLINE_XZ, 210, 160, is_island=False)
build_landmass("China_Hainan_Relief_0", "China_Hainan_Relief_0_Rim", HAINAN_XZ, 36, 28, is_island=True)
build_landmass("China_Taiwan_Relief_0", "China_Taiwan_Relief_0_Rim", TAIWAN_XZ, 40, 52, is_island=True)
build_plinth_and_armillary()
build_south_china_sea_inset_and_seal()
build_rivers()
build_city_beacons()

for p in parts:
    p.finish()

bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "china-atlas.blend"), compress=True)

with TemporaryDirectory(dir=ROOT) as tmp:
    out_glb = Path(tmp) / "china-atlas.glb"
    res = bpy.ops.export_scene.gltf(
        filepath=str(out_glb),
        export_format="GLB",
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    if res != {"FINISHED"} or out_glb.read_bytes()[:4] != b"glTF":
        raise RuntimeError("Failed to export china-atlas.glb")
    for folder in (REPO / "assets", REPO / "dist/assets"):
        pending = Path(tmp) / (folder.parent.name + "-atlas.glb")
        copyfile(out_glb, pending)
        os.replace(pending, folder / "china-atlas.glb")
print("EXPORTED v4.0 Phase 4 real-DEM china-atlas.glb + 2K mineral maps OK")

"""Fetch and decode AWS Mapzen Terrarium elevation tiles for China (Zoom 5).
Coverage: lon in [72E, 136E], lat in [17N, 55N] -> z=5 tiles x in 22..28, y in 9..14.
Caches tiles under authoring/cache/terrarium_z5/ and assembled DEM under authoring/cache/china_dem_z5.npz.

Run standalone:
  python authoring/fetch_china_dem.py
Or via Blender's Python:
  blender/4.2/python/bin/python.exe authoring/fetch_china_dem.py
"""
from math import asinh, pi, tan, radians, floor
from pathlib import Path
import struct
import urllib.request
import zlib
import numpy as np

ROOT = Path(__file__).resolve().parent
CACHE_DIR = ROOT / "cache" / "terrarium_z5"
NPZ_PATH = ROOT / "cache" / "china_dem_z5.npz"

Z = 5
X_MIN, X_MAX = 22, 28
Y_MIN, Y_MAX = 9, 14
TILE_SIZE = 256
URL_TMPL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def _paeth(a, b, c):
    p = a + b - c
    pa = abs(p - a)
    pb = abs(p - b)
    pc = abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    return b if pb <= pc else c


def decode_png_rgb(raw_bytes):
    """Pure-Python + numpy PNG decoder supporting 8-bit RGB/RGBA scanlines."""
    if raw_bytes[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("Invalid PNG header")
    pos = 8
    width = height = color_type = bit_depth = 0
    idat_chunks = []
    while pos < len(raw_bytes):
        length = struct.unpack(">I", raw_bytes[pos:pos + 4])[0]
        ctype = raw_bytes[pos + 4:pos + 8]
        cdata = raw_bytes[pos + 8:pos + 8 + length]
        pos += 12 + length
        if ctype == b"IHDR":
            width, height, bit_depth, color_type, _, _, interlace = struct.unpack(">IIBBBBB", cdata)
            if bit_depth != 8 or interlace != 0:
                raise ValueError(f"Unsupported PNG format bit={bit_depth}, interlace={interlace}")
        elif ctype == b"IDAT":
            idat_chunks.append(cdata)
        elif ctype == b"IEND":
            break

    bpp = 3 if color_type == 2 else (4 if color_type == 6 else 0)
    if bpp == 0:
        raise ValueError(f"Unsupported PNG color_type={color_type}")

    decompressed = zlib.decompress(b"".join(idat_chunks))
    stride = width * bpp
    out = np.zeros((height, width, bpp), dtype=np.uint8)
    prev = bytearray(stride)
    idx = 0
    for y in range(height):
        flt = decompressed[idx]
        idx += 1
        row = bytearray(decompressed[idx:idx + stride])
        idx += stride
        if flt == 1:
            for i in range(bpp, stride):
                row[i] = (row[i] + row[i - bpp]) & 0xFF
        elif flt == 2:
            for i in range(stride):
                row[i] = (row[i] + prev[i]) & 0xFF
        elif flt == 3:
            for i in range(stride):
                left = row[i - bpp] if i >= bpp else 0
                row[i] = (row[i] + ((left + prev[i]) >> 1)) & 0xFF
        elif flt == 4:
            for i in range(stride):
                left = row[i - bpp] if i >= bpp else 0
                up = prev[i]
                up_left = prev[i - bpp] if i >= bpp else 0
                row[i] = (row[i] + _paeth(left, up, up_left)) & 0xFF
        out[y] = np.frombuffer(row, dtype=np.uint8).reshape((width, bpp))
        prev = row
    return out[:, :, :3].astype(np.float32)


def fetch_or_load_china_dem(force_rebuild=False):
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    if NPZ_PATH.exists() and not force_rebuild:
        data = np.load(NPZ_PATH)
        return data["elev"].astype(np.float32)

    cols = X_MAX - X_MIN + 1
    rows = Y_MAX - Y_MIN + 1
    elev = np.zeros((rows * TILE_SIZE, cols * TILE_SIZE), dtype=np.float32)

    for ty in range(Y_MIN, Y_MAX + 1):
        for tx in range(X_MIN, X_MAX + 1):
            tile_file = CACHE_DIR / f"{Z}_{tx}_{ty}.png"
            if not tile_file.exists():
                url = URL_TMPL.format(z=Z, x=tx, y=ty)
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=20) as resp:
                    tile_bytes = resp.read()
                tile_file.write_bytes(tile_bytes)
            else:
                tile_bytes = tile_file.read_bytes()

            rgb = decode_png_rgb(tile_bytes)
            tile_m = (rgb[:, :, 0] * 256.0 + rgb[:, :, 1] + rgb[:, :, 2] / 256.0) - 32768.0
            rx = tx - X_MIN
            ry = ty - Y_MIN
            elev[ry * TILE_SIZE:(ry + 1) * TILE_SIZE, rx * TILE_SIZE:(rx + 1) * TILE_SIZE] = tile_m

    np.savez_compressed(NPZ_PATH, elev=elev)
    return elev


def lonlat_to_pixel(lon, lat):
    """Vectorized Web Mercator pixel coordinate inside the cached z=5 China mosaic."""
    n = float(1 << Z)
    lat_c = np.clip(lat, -85.0, 85.0)
    tile_x = (lon + 180.0) / 360.0 * n
    tile_y = (1.0 - np.arcsinh(np.tan(np.radians(lat_c))) / pi) * 0.5 * n
    px = (tile_x - X_MIN) * TILE_SIZE - 0.5
    py = (tile_y - Y_MIN) * TILE_SIZE - 0.5
    return px, py


def sample_dem_lonlat(elev, lon, lat):
    """Bilinear sample (supports scalars or numpy arrays) in meters."""
    px, py = lonlat_to_pixel(lon, lat)
    h, w = elev.shape
    px = np.clip(px, 0.0, w - 1.0001)
    py = np.clip(py, 0.0, h - 1.0001)
    x0 = np.floor(px).astype(np.int32)
    y0 = np.floor(py).astype(np.int32)
    x1 = np.minimum(x0 + 1, w - 1)
    y1 = np.minimum(y0 + 1, h - 1)
    fx = px - x0
    fy = py - y0
    v00 = elev[y0, x0]
    v10 = elev[y0, x1]
    v01 = elev[y1, x0]
    v11 = elev[y1, x1]
    return (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy


if __name__ == "__main__":
    dem = fetch_or_load_china_dem()
    checkpoints = [
        ("Mount Everest Region", 86.92, 27.99),
        ("Kunlun Ridge", 84.00, 36.20),
        ("Hengduan Range", 99.40, 28.60),
        ("Turpan Basin", 89.20, 42.80),
        ("Sichuan Basin (Chengdu)", 104.07, 30.67),
        ("Qinling Range", 108.50, 33.90),
        ("Taiwan Yushan", 120.96, 23.47),
        ("Shanghai Coast", 121.47, 31.23),
    ]
    print(f"China Terrarium z=5 mosaic shape: {dem.shape}, global min={dem.min():.1f}m, max={dem.max():.1f}m")
    for label, lo, la in checkpoints:
        print(f"  {label:24s} ({lo:6.2f}E, {la:5.2f}N) => {float(sample_dem_lonlat(dem, lo, la)):7.1f} m")

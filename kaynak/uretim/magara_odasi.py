# Spotify yeşili mağara odası — gerçek ölçülü (m), glTF Y-yukarı, oda -Z yönünde
# Kapı eşiği ortası = (0,0,0); iç hacim x[-2.1,2.1], y[0,2.8], z[-3.6,0]; ön duvar dış yüzü z=+0.15
import numpy as np, trimesh, json, struct, math

rng = np.random.default_rng(42)
W, D, H, T = 4.2, 3.6, 2.8, 0.15
DW, DH = 0.90, 2.10

# ---------------------------------------------------------------- gürültü
_perm = rng.permutation(256); _perm = np.concatenate([_perm, _perm])
_grad = rng.normal(size=(256, 3)); _grad /= np.linalg.norm(_grad, axis=1, keepdims=True)
def _fade(t): return t * t * t * (t * (t * 6 - 15) + 10)
def perlin(p):
    p = np.asarray(p, float); i = np.floor(p).astype(int); f = p - i; u = _fade(f)
    out = 0
    res = np.zeros(len(p))
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                h = _perm[_perm[_perm[(i[:, 0] + dx) & 255] + ((i[:, 1] + dy) & 255)] + ((i[:, 2] + dz) & 255)]
                g = _grad[h]; d = f - np.array([dx, dy, dz])
                w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
                res += w * np.einsum('ij,ij->i', g, d)
    return res
def fbm(p, oct=4, s=1.0):
    p = np.asarray(p, float) * s; a, tot = 1.0, 0
    for _ in range(oct): tot = tot + a * perlin(p); p = p * 2.03 + 17.1; a *= 0.5
    return tot

# ---------------------------------------------------------------- renkler (Spotify yeşili tonları)
def hx(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
KOYU, ORTA, ACIK, PARLAK = hx('#06170D'), hx('#0E5A2C'), hx('#1DB954'), hx('#1ED760')
def renk(t, n):  # t: 0 koyu → 1 parlak; n: gürültü
    t = np.clip(t + 0.12 * n, 0, 1)[:, None]
    c = np.where(t < 0.5, KOYU + (ORTA - KOYU) * (t / 0.5), ORTA + (ACIK - ORTA) * ((t - 0.5) / 0.5))
    return np.clip(c, 0, 1)

parcalar = []  # (isim, trimesh)
def ekle(isim, v, f, col, ters=False):
    f = np.asarray(f)
    if ters: f = f[:, ::-1]
    col = np.clip(col, 0, 1); col = np.where(col <= 0.04045, col / 12.92, ((col + 0.055) / 1.055) ** 2.4)  # glTF renkleri doğrusal
    m = trimesh.Trimesh(vertices=v, faces=f, vertex_colors=np.c_[(col * 255).astype(np.uint8), np.full(len(v), 255, np.uint8)], process=False)
    parcalar.append((isim, m)); return m

# ---------------------------------------------------------------- kabuk: kayalık iç yüzeyler (içe bakan)
def yuzey(isim, u0, u1, v0, v1, nu, nv, nokta, normal, genlik, delik=None):
    us = np.linspace(u0, u1, nu); vs = np.linspace(v0, v1, nv)
    U, V = np.meshgrid(us, vs, indexing='ij')
    P = nokta(U.ravel(), V.ravel())
    n = fbm(P * 1.0, 4, 1.6)
    amp = genlik(P)
    P = P + normal[None, :] * (np.maximum(n, -0.2) + 0.25)[:, None] * amp[:, None]
    f = []
    for i in range(nu - 1):
        for j in range(nv - 1):
            a, b, c, d = i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1
            if delik is not None:
                cu, cv = (us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2
                if delik(cu, cv): continue
            f += [[a, b, c], [a, c, d]]
    t = 0.05 + 0.35 * (n - n.min()) / (np.ptp(n) + 1e-9)
    return ekle(isim, P, f, renk(t, n))

kenar = lambda P: np.ones(len(P))
# zemin: ortası yürünebilir düz, duvarlara doğru dalgalı
def zemin_g(P):
    dx = np.minimum(W / 2 - np.abs(P[:, 0]), np.minimum(-P[:, 2], D + P[:, 2]))
    return 0.03 + 0.22 * np.clip(1 - dx / 0.7, 0, 1)
yuzey('Zemin_Kaya', -W / 2, W / 2, -D, 0, 64, 56, lambda u, v: np.c_[u, np.zeros_like(u), v], np.array([0, 1, 0]), zemin_g)
yuzey('Tavan_Kaya', -W / 2, W / 2, -D, 0, 64, 56, lambda u, v: np.c_[u, np.full_like(u, H), v], np.array([0, -1, 0]), lambda P: np.full(len(P), 0.35))
yuzey('Duvar_Arka_Kaya', -W / 2, W / 2, 0, H, 64, 44, lambda u, v: np.c_[u, v, np.full_like(u, -D)], np.array([0, 0, 1]), lambda P: np.full(len(P), 0.32))
yuzey('Duvar_Sol_Kaya', -D, 0, 0, H, 56, 44, lambda u, v: np.c_[np.full_like(u, -W / 2), v, u], np.array([1, 0, 0]), lambda P: 0.32 * np.clip(-P[:, 2] / 0.5, 0.15, 1))
yuzey('Duvar_Sag_Kaya', -D, 0, 0, H, 56, 44, lambda u, v: np.c_[np.full_like(u, W / 2), v, u], np.array([-1, 0, 0]), lambda P: 0.32 * np.clip(-P[:, 2] / 0.5, 0.15, 1))
# ön duvar (iç yüz): kapı boşluğu açık, kapı çevresinde düz
def on_g(P):
    d = np.maximum(np.abs(P[:, 0]) - DW / 2, np.maximum(P[:, 1] - DH, 0))
    return 0.28 * np.clip(d / 0.6, 0, 1)
yuzey('Duvar_On_Kaya', -W / 2, W / 2, 0, H, 64, 44, lambda u, v: np.c_[u, v, np.zeros_like(u)], np.array([0, 0, -1]), on_g,
      delik=lambda u, v: abs(u) < DW / 2 and v < DH)

# ön duvar dış yüzü (düz, kapı boşluklu) + kapı söveleri: portal maskesi bu yüzeye oturuyor
def kutu(isim, mn, mx, col):
    b = trimesh.creation.box(bounds=[mn, mx]); v = b.vertices
    ekle(isim, v, b.faces, np.tile(col, (len(v), 1)))
side = (W + 2 * T - DW) / 2
kutu('Duvar_On_Dis_Sol', [-W / 2 - T, 0, 0], [-DW / 2, H, T], KOYU * 1.2)
kutu('Duvar_On_Dis_Sag', [DW / 2, 0, 0], [W / 2 + T, H, T], KOYU * 1.2)
kutu('Duvar_On_Dis_Ust', [-DW / 2, DH, 0], [DW / 2, H, T], KOYU * 1.2)

# ---------------------------------------------------------------- sarkıt / dikit
def koni(isim, taban, yon, boy, r0, seg=14, halka=16, egri=None, parlak_uc=True):
    # yon: -1 aşağı sarkan (sarkıt), +1 yukarı (dikit)
    v, f, tt = [], [], []
    ofs = rng.uniform(0, 100, 3)
    eg = egri if egri is not None else rng.normal(0, 0.06, 2)
    for k in range(halka + 1):
        t = k / halka
        r = r0 * (1 - t) ** 1.35 + 0.004
        y = taban[1] + yon * boy * t
        cx = taban[0] + eg[0] * t * t * boy; cz = taban[2] + eg[1] * t * t * boy
        for s in range(seg):
            a = 2 * math.pi * s / seg
            p = np.array([math.cos(a), 0.0, math.sin(a)])
            w = 1 + 0.28 * perlin((p * 1.3 + np.array([0, t * 3, 0]) + ofs)[None])[0]
            v.append([cx + p[0] * r * w, y, cz + p[2] * r * w]); tt.append(t)
    v.append([taban[0] + eg[0] * boy, taban[1] + yon * boy * 1.02, taban[2] + eg[1] * boy]); tt.append(1.0)
    for k in range(halka):
        for s in range(seg):
            a = k * seg + s; b = k * seg + (s + 1) % seg; c = (k + 1) * seg + (s + 1) % seg; d = (k + 1) * seg + s
            f += [[a, b, c], [a, c, d]] if yon < 0 else [[a, c, b], [a, d, c]]
    tip = len(v) - 1
    for s in range(seg):
        a = halka * seg + s; b = halka * seg + (s + 1) % seg
        f.append([a, b, tip] if yon < 0 else [a, tip, b])
    v = np.array(v); tt = np.array(tt)
    n = perlin(v * 3.0 + ofs)
    col = renk(0.12 + 0.78 * tt ** 1.3, n)
    ekle(isim, v, f, col)
    uc = v[-1]
    return uc

uclar = []
def kisit_sarkit(x, z):
    """bu noktadaki en uzun sarkıt boyu: ekranların görüş alanı ve yürüme yolu açık kalsın"""
    m = 1.05
    for sx in (-1, 1):  # ekranlar (±1.0, 1.5, -2.25) çevresi
        if abs(x - sx * 1.0) < 0.85 and -3.0 < z < -1.3: m = min(m, 0.55)
    if abs(x) < 0.9 and z > -3.2: m = min(m, 0.7)  # orta yol: uç ≥ 2.1 m
    if z > -0.6: m = min(m, 0.45)  # kapı önü
    return m
# sarkıtlar: tavanda, gürültülü dağılım
noktalar = []
deneme = 0
while len(noktalar) < 95 and deneme < 6000:
    deneme += 1
    x, z = rng.uniform(-W / 2 + 0.12, W / 2 - 0.12), rng.uniform(-D + 0.12, -0.1)
    if any((x - a) ** 2 + (z - b) ** 2 < 0.26 ** 2 for a, b in noktalar): continue
    noktalar.append((x, z))
for i, (x, z) in enumerate(noktalar):
    mx = kisit_sarkit(x, z)
    kenara = min(W / 2 - abs(x), D + z, -z)
    boy = min(mx, rng.uniform(0.25, 0.65) + (0.45 if kenara < 0.6 else 0))
    r0 = boy * rng.uniform(0.13, 0.2) + 0.03
    uclar.append(koni(f'Sarkit_{i:02d}', (x, H + 0.15, z), -1, boy + 0.15, r0))

# dikitler: duvar diplerinde ve köşelerde; kapıdan ekranlara giden yol ve ekranların altı açık
def dikit_uygun(x, z):
    if abs(x) < 0.95 and z > -3.0: return None
    for sx in (-1, 1):
        if abs(x - sx * 1.0) < 0.75 and -2.9 < z < -1.6: return 0.55
    return 1.2
dk = []
deneme = 0
while len(dk) < 40 and deneme < 8000:
    deneme += 1
    x, z = rng.uniform(-W / 2 + 0.12, W / 2 - 0.12), rng.uniform(-D + 0.12, -0.25)
    kenara = min(W / 2 - abs(x), D + z)
    if kenara > 0.85: continue
    lim = dikit_uygun(x, z)
    if lim is None: continue
    if any((x - a) ** 2 + (z - b) ** 2 < 0.3 ** 2 for a, b in dk): continue
    dk.append((x, z))
    boy = min(lim, rng.uniform(0.3, 0.9) + (0.4 if kenara < 0.35 else 0))
    koni(f'Dikit_{len(dk):02d}', (x, -0.05, z), +1, boy + 0.05, boy * rng.uniform(0.18, 0.26) + 0.05, egri=(0, 0))

# köşelerde birleşmiş sütunlar (sarkıt+dikit)
for i, (x, z) in enumerate([(-1.75, -3.25), (1.75, -3.25), (-1.8, -0.45)]):
    koni(f'Sutun_Ust_{i}', (x, H + 0.15, z), -1, 1.65, 0.42, egri=(0, 0))
    koni(f'Sutun_Alt_{i}', (x, -0.05, z), +1, 1.45, 0.48, egri=(0, 0))

# ---------------------------------------------------------------- parlayan uçlar (emisyon)
isik = []
for u in uclar:
    s = trimesh.creation.icosphere(subdivisions=1, radius=rng.uniform(0.012, 0.022)); s.apply_translation(u)
    isik.append(s)
isik_m = trimesh.util.concatenate(isik)

# ---------------------------------------------------------------- birleştir ve dışa aktar
kaya = trimesh.util.concatenate([m for _, m in parcalar])
print('kaya üçgen:', len(kaya.faces), ' ışık üçgen:', len(isik_m.faces))
sahne = trimesh.Scene()
sahne.add_geometry(kaya, node_name='Magara_Kaya', geom_name='Magara_Kaya')
isik_m.visual = trimesh.visual.ColorVisuals(isik_m, vertex_colors=np.tile([30, 215, 96, 255], (len(isik_m.vertices), 1)))
sahne.add_geometry(isik_m, node_name='Sarkit_Isiklari', geom_name='Sarkit_Isiklari')
out = 'muzik_odasi_magara.glb'
open(out, 'wb').write(trimesh.exchange.gltf.export_glb(sahne, include_normals=True))

# malzemeleri düzenle: kaya mat, ışıklar parlayan
b = open(out, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
for mesh in j['meshes']:
    nm = mesh.get('name', '')
    for p in mesh['primitives']:
        mi = p.get('material')
        if mi is None:
            j.setdefault('materials', []).append({}); mi = len(j['materials']) - 1; p['material'] = mi
        if 'Isik' in nm:
            j['materials'][mi] = {'name': 'M_Sarkit_Isik', 'pbrMetallicRoughness': {'baseColorFactor': [0.012, 0.68, 0.12, 1], 'metallicFactor': 0, 'roughnessFactor': 0.4},
                                  'emissiveFactor': [0.012, 0.68, 0.12], 'extensions': {'KHR_materials_emissive_strength': {'emissiveStrength': 4}}}
            j.setdefault('extensionsUsed', []).append('KHR_materials_emissive_strength')
        else:
            j['materials'][mi] = {'name': 'M_Magara_Kaya', 'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 0.55}}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
o = b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<I', len(js)) + b'JSON' + js + rest
open(out, 'wb').write(o)
import os; print(out, os.path.getsize(out) // 1024, 'KB')

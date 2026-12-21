# Telifsiz, bu proje için sıfırdan üretilmiş 3 kısa enstrümantal parça (numpy sentezi)
import numpy as np, subprocess, sys
from scipy.signal import fftconvolve, butter, sosfilt

SR = 44100
rng = np.random.default_rng(7)
def midi(n): return 440.0 * 2 ** ((n - 69) / 12)

def zarf(n, a, d, s, r, uzun):
    t = np.arange(n) / SR; e = np.ones(n) * s
    ai = int(a * SR); di = int(d * SR); ri = int(r * SR); su = max(0, int(uzun * SR) - ai - di)
    e[:ai] = np.linspace(0, 1, ai, endpoint=False) if ai else e[:0]
    e[ai:ai + di] = np.linspace(1, s, di, endpoint=False)[:max(0, min(di, n - ai))]
    rs = ai + di + su
    if rs < n: e[rs:] = s * np.exp(-(np.arange(n - rs) / SR) / max(r, 1e-3) * 3)
    return e

def ses(tur, f, sure, hiz=1.0):
    kuyruk = {'piyano': 1.6, 'pad': 1.2, 'bas': 0.25, 'pluck': 0.6, 'can': 2.0, 'synth': 0.3}[tur]
    n = int((sure + kuyruk) * SR); t = np.arange(n) / SR
    if tur == 'piyano':
        w = sum(np.sin(2 * np.pi * f * k * t) * (0.6 / k ** 1.4) * np.exp(-t * (1.2 + 0.9 * k)) for k in range(1, 7))
        w *= zarf(n, 0.004, 0.1, 0.7, 0.5, sure)
    elif tur == 'pad':
        w = sum(np.sin(2 * np.pi * f * (1 + dt) * t + rng.uniform(0, 6)) for dt in (-0.004, 0, 0.005)) / 3
        w += 0.3 * np.sin(2 * np.pi * f * 2 * t) ; w *= zarf(n, 0.6, 0.4, 0.8, 1.0, sure) * 0.5
    elif tur == 'bas':
        w = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * f * 2 * t); w *= zarf(n, 0.005, 0.15, 0.7, 0.08, sure)
    elif tur == 'pluck':
        w = sum(np.sin(2 * np.pi * f * k * t) / k ** 1.8 for k in range(1, 6)) * np.exp(-t * 7); w *= zarf(n, 0.002, 0.05, 1, 0.2, sure)
    elif tur == 'can':
        w = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 3) + 0.2 * np.sin(2 * np.pi * f * 5.4 * t) * np.exp(-t * 6)) * np.exp(-t * 1.6)
        w *= zarf(n, 0.002, 0.05, 1, 1.5, sure)
    else:  # synth: hafif testere, filtrelenmiş
        ph = (f * t) % 1.0; saw = 2 * ph - 1
        sq = np.sign(np.sin(2 * np.pi * f * 1.003 * t))
        w = 0.6 * saw + 0.3 * sq; w *= zarf(n, 0.01, 0.2, 0.5, 0.15, sure)
        sos = butter(2, min(0.45, 2400 / (SR / 2)), output='sos'); w = sosfilt(sos, w)
    return w.astype(np.float32)

def davul(tur):
    n = int(0.5 * SR); t = np.arange(n) / SR
    if tur == 'kick':
        f = 50 + 90 * np.exp(-t * 30); w = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
    elif tur == 'clap':
        w = rng.normal(size=n) * np.exp(-t * 22); sos = butter(2, [900 / (SR / 2), 4000 / (SR / 2)], btype='band', output='sos'); w = sosfilt(sos, w) * 2.2
    else:  # hat
        n = int(0.08 * SR); t = np.arange(n) / SR; w = rng.normal(size=n) * np.exp(-t * 60)
        sos = butter(2, 7000 / (SR / 2), btype='high', output='sos'); w = sosfilt(sos, w) * 0.5
    return w.astype(np.float32)

def yankı(x, sure=2.2, oran=0.28):
    n = int(sure * SR); t = np.arange(n) / SR
    ir = rng.normal(size=n) * np.exp(-t * 3.2 / sure * 2); ir[0] = 0
    sos = butter(1, 5000 / (SR / 2), output='sos'); ir = sosfilt(sos, ir); ir /= np.sqrt(np.sum(ir ** 2))
    out = np.stack([fftconvolve(x[:, c], ir * (1 if c == 0 else -1) if False else ir)[:len(x)] for c in range(2)], axis=1)
    return x * (1 - oran) + out * oran

def koy(buf, w, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR); j = min(len(buf), i + len(w))
    if i >= len(buf): return
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:j, 0] += w[:j - i] * gain * l; buf[i:j, 1] += w[:j - i] * gain * r

def parca(ad, bpm, akorlar, tonik, olcu_sayisi, stil, tohum):
    global rng; rng = np.random.default_rng(tohum)
    vur = 60 / bpm; olcu = 4 * vur; T = olcu * olcu_sayisi
    buf = np.zeros((int((T + 3) * SR), 2), np.float32)
    melodi_motif = rng.choice([0, 2, 4, 7, 9, 7, 4, 2], size=8)
    for m in range(olcu_sayisi):
        t0 = m * olcu; ak = akorlar[m % len(akorlar)]
        notalar = [tonik + x for x in ak]
        bolum = m / olcu_sayisi
        giris, cikis = m < 2, m >= olcu_sayisi - 2
        # pad
        for k, nn in enumerate(notalar): koy(buf, ses('pad', midi(nn), olcu * 0.98), t0, 0.10, pan=(k - 1) * 0.4)
        # bas
        if not giris:
            for b in range(4 if stil != 'balad' else 2):
                koy(buf, ses('bas', midi(notalar[0] - 24), vur * (0.9 if stil != 'balad' else 1.8)), t0 + b * vur * (1 if stil != 'balad' else 2), 0.35)
        # akor enstrümanı
        if stil == 'balad':
            for b in range(4):
                for k, nn in enumerate(notalar): koy(buf, ses('piyano', midi(nn + 12), vur * 0.9), t0 + b * vur + k * 0.012, 0.09)
        elif stil == 'pop':
            for b in range(8):
                if b in (0, 3, 6) or (b == 7 and m % 2):
                    for nn in notalar: koy(buf, ses('synth', midi(nn + 12), vur * 0.45), t0 + b * vur / 2, 0.06)
        else:  # rüya: arpej çan
            for b in range(8):
                nn = notalar[[0, 1, 2, 1, 0, 2, 1, 2][b]] + 24
                koy(buf, ses('can', midi(nn), vur * 0.4), t0 + b * vur / 2, 0.07, pan=0.5 * np.sin(b))
        # melodi (ortada, girişte ve çıkışta yok)
        if not giris and not cikis and 0.2 < bolum < 0.9:
            ritim = [0, 1, 1.5, 2, 3] if stil != 'pop' else [0, 0.5, 1, 2, 2.5, 3, 3.5]
            for i, rb in enumerate(ritim):
                aralik = melodi_motif[(i + m) % 8]
                nn = tonik + 12 + aralik
                # akora yakın tut
                if all((nn - x) % 12 not in (0, 3, 4, 7) for x in notalar) and rng.random() < 0.6: nn += 1 if rng.random() < .5 else -1
                tur = 'piyano' if stil == 'balad' else 'pluck' if stil == 'pop' else 'can'
                koy(buf, ses(tur, midi(nn + 12), vur * 0.7), t0 + rb * vur, 0.16 if tur != 'can' else 0.11, pan=0.15)
        # davul
        if stil != 'balad' or bolum > 0.35:
            if not giris and not cikis:
                for b in range(4):
                    if stil == 'pop' or b in (0, 2): koy(buf, davul('kick'), t0 + b * vur, 0.55 if stil == 'pop' else 0.4)
                    if b in (1, 3): koy(buf, davul('clap'), t0 + b * vur, 0.18 if stil == 'pop' else 0.12)
                    for h in range(2): koy(buf, davul('hat'), t0 + b * vur + h * vur / 2 + (0.01 if h else 0), 0.10, pan=0.3)
    buf = yankı(buf, 2.4 if stil != 'pop' else 1.4, 0.32 if stil != 'pop' else 0.2)
    # sona doğru kıs
    n = int(T * SR); fade = int(3 * SR); buf = buf[:n + int(2.5 * SR)]
    buf[-fade:] *= np.linspace(1, 0, fade)[:, None]
    buf /= np.max(np.abs(buf)) + 1e-9; buf *= 0.89
    wav = f'./{ad}.wav'
    import wave
    with wave.open(wav, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf * 32767).astype(np.int16).tobytes())
    mp3 = f'./{ad}.mp3'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-codec:a', 'libmp3lame', '-b:a', '128k', mp3], check=True)
    print(ad, round(len(buf) / SR, 1), 's')

# The Scientist kartı → sakin balad; This Is Coldplay → hareketli pop; A Sky Full of Stars → rüya gibi arpej
parca('the_scientist', 74, [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], 60, 22, 'balad', 1)
parca('this_is_coldplay', 118, [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]], 57, 36, 'pop', 2)
parca('a_sky_full_of_stars', 96, [[0, 4, 7], [-3, 0, 4], [-5, -1, 2], [-3, 0, 5]], 62, 30, 'ruya', 3)

# Música chiptune (120 BPM) + efectos de la prueba 3. Todo sintetizado aquí, sin muestras externas.
import numpy as np, wave
SR = 44100; DUR = 24.0; N = int(SR * DUR); R = np.random.default_rng(5); BEAT = .5

def tt(d): return np.arange(int(d * SR)) / SR
def midi(n): return 440 * 2 ** ((n - 69) / 12)
def mix(buf, sig, t0, g=1.0):
    i = int(t0 * SR); j = min(N, i + len(sig))
    if 0 <= i < N: buf[i:j] += sig[:j - i] * g
def env(t, a=.004, d=.12, s=.0, dur=None):
    e = np.minimum(1, t / a) * (s + (1 - s) * np.exp(-t / d))
    if dur: e *= np.clip((dur - t) / .02, 0, 1)
    return e
def sq(f, d, duty=.5, dec=.12, sus=.0, vib=0):
    t = tt(d); ph = np.cumsum(f * (1 + vib * np.sin(2 * np.pi * 6 * t)) / SR) % 1
    return np.where(ph < duty, 1., -1.) * env(t, d=dec, s=sus, dur=d)
def tri(f, d, dec=.3, sus=.6):
    t = tt(d); ph = (f * t) % 1
    return (4 * np.abs(ph - .5) - 1) * env(t, d=dec, s=sus, dur=d)
def noise8(d, rate=8000):  # ruido "de consola": muestreo y retención
    n = R.uniform(-1, 1, int(d * rate) + 2); return np.repeat(n, int(SR / rate) + 1)[:int(d * SR)]
def kick(t0, g=1.):
    t = tt(.22); f = 50 + 140 * np.exp(-t * 35); mix(M, np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14), t0, .9 * g)
def snare(t0, g=1.):
    t = tt(.18); mix(M, noise8(.18, 9000) * np.exp(-t * 22) * .6 + sq(190, .18, .5, .04) * .25, t0, .55 * g)
def hat(t0, g=1.):
    t = tt(.05); n = noise8(.05, 22000); mix(M, n * np.exp(-t * 90), t0, .16 * g)
def crash(t0, g=1.):
    t = tt(1.6); mix(F, noise8(1.6, 16000) * np.exp(-t * 2.6), t0, .28 * g)

M = np.zeros(N); F = np.zeros(N)
Am, Fm, C, Gm = [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]
D, Aa, Gg = [50, 54, 57], [57, 61, 64], [55, 59, 62]
BARS = [Am, Fm, C, Gm, Am, Fm, Gm]            # 0–14 s
CTA = [D, Aa, Gg]                             # 18–24 s (tono arriba: se siente "nivel 2")

def groove(t0, ch, full=True):
    root = ch[0] - 12
    for k in range(8):                        # bajo triangular en corcheas, octavando
        mix(M, tri(midi(root + (12 if k % 2 else 0)), .24, .12, .5), t0 + k * .25, .55)
    for k in range(16):                       # arpegio en semicorcheas
        mix(M, sq(midi(ch[k % 3] + 12 + (12 if k % 8 >= 6 else 0)), .11, .25, .05), t0 + k * .125, .09 if full else .06)
    for b in range(4):
        kick(t0 + b * BEAT)
        if full and b % 2: snare(t0 + b * BEAT)
        hat(t0 + b * BEAT + .25)
        if full: hat(t0 + b * BEAT, .6)

for i, ch in enumerate(BARS): groove(i * 2, ch, full=i >= 2)
for k in range(8): snare(3.0 + k * .125, .35 + k * .09)          # redoble antes de "¡YA!"

# --- notas del juego: el "golpe" de cada nota es la melodía (carril = altura) ---
NOTES = [(4,0),(4.5,2),(5,1,1),(5.5,2),(6,2),(6.5,1),(6.75,0),(7,1),(7.5,2),(8,1,1),(8.5,0),(9,2),(9.5,1),(9.75,0),
         (10,0),(10.25,1),(10.5,2),(11,1,1),(11.5,2),(11.75,1),(12,0),(12.25,1),(12.5,2),(12.75,1),(13,0),(13.25,1),(13.5,2),(13.75,2)]
for n in NOTES:
    t0, l = n[0], n[1]; ch = BARS[int(t0 // 2)]
    f = midi(sorted(ch)[l] + 24)
    mix(F, sq(f, .2, .25, .09, vib=.004), t0, .28)
    mix(F, sq(f * 2, .06, .5, .02), t0, .08)                         # chasquido de acierto
    if len(n) > 2:                                                    # power-up: arpegio que sube
        for j, st in enumerate([0, 4, 7, 12, 16, 19, 24]): mix(F, sq(f * 2 ** (st / 12), .07, .5, .03), t0 + .03 + j * .035, .16)

# --- gancho ---
for t0, g in [(0, 1), (.5, .8), (1.0, 1.3)]:
    t = tt(.3); mix(F, np.sin(2 * np.pi * np.cumsum(90 + 200 * np.exp(-t * 40)) / SR) * np.exp(-t * 12), t0, .9 * g)
    mix(F, noise8(.08, 6000) * np.exp(-tt(.08) * 40), t0, .25 * g)
for k in range(5): mix(F, sq(midi(84 + (k % 2) * 7), .04, .5, .02), 1.0 + k * .05, .12)   # glitch de "CHEQUEO?"
mix(F, sq(midi(81), .08, .5, .04), 1.5, .2); mix(F, sq(midi(88), .12, .5, .06), 1.58, .2)  # START
def sweep(t0, d=.3, up=True, g=.3):
    t = tt(d); f = (300 + 2500 * (t / d if up else 1 - t / d)); mix(F, np.where((np.cumsum(f) / SR) % 1 < .5, 1, -1) * np.exp(-t * 3) * .5 + noise8(d, 12000) * .3, t0, g)
sweep(1.75); sweep(17.75)
for i, t0 in enumerate([2.0, 2.5, 3.0]): mix(F, sq(midi(72), .14, .5, .08), t0, .3)
mix(F, sq(midi(84), .4, .5, .25), 3.5, .32); crash(4.0, .7)
for j, st in enumerate([0, 4, 7, 12, 7, 12, 16, 19]): mix(F, sq(midi(76 + st), .09, .25, .05), 13.0 + j * .06, .2)  # ¡EN RACHA!

# --- el fallo (14 s): todo se corta, power-down, latido ---
M[int(14.0 * SR):] = 0
t = tt(.9); f = 900 * np.exp(-t * 3.2); mix(F, np.where((np.cumsum(f) / SR) % 1 < .5, 1, -1) * np.exp(-t * 1.5), 14.0, .3)
mix(F, sq(55, .45, .5, .3, .8), 14.0, .35); mix(F, noise8(.4, 3000) * np.exp(-tt(.4) * 8), 14.0, .4)
for k in range(3): mix(F, sq(midi(52 - k * 3), .12, .5, .08), 14.0 + k * .15, .2)   # corazones que se pierden
mix(M, tri(midi(33), 4.0, 2.0, .7) * np.minimum(1, tt(4.0) / .3), 14.1, .35)         # dron grave
def beat_heart(t0, g=1.):
    kick(t0, .9 * g); kick(t0 + .16, .6 * g)
for t0 in [14.5, 15.5]: beat_heart(t0)
for t0 in [16.0, 16.5, 17.0]:
    beat_heart(t0, 1.1); mix(F, sq(midi(81), .16, .5, .1), t0, .3)             # cuenta regresiva
mix(F, sq(midi(83), .07, .5, .05), 17.35, .3); mix(F, sq(midi(88), .45, .5, .25), 17.42, .3)  # ¡SÍ!

# --- nivel 2: llamada a la acción (18–24 s) ---
for i, ch in enumerate(CTA): groove(18 + i * 2, ch)
crash(18.0)
MEL = [(18.0,74,.25),(18.25,78,.25),(18.5,81,.5),(19.0,78,.25),(19.25,81,.25),(19.5,86,.75),
       (20.0,81,.25),(20.25,85,.25),(20.5,88,.5),(21.0,85,.25),(21.25,81,.25),(21.5,76,.5),
       (22.0,79,.25),(22.25,83,.25),(22.5,86,.5),(23.0,90,.9)]
for t0, n, d in MEL: mix(M, sq(midi(n), d, .5, .3, .5, vib=.006), t0, .13)
M[int(23.0 * SR):] = 0                                                       # golpe final
for n in [50, 54, 57, 62, 66]: mix(M, sq(midi(n), 1.0, .25, .4, .2), 23.0, .08)
kick(23.0, 1.2); crash(23.0, .8)
mix(F, sq(midi(88), .08, .5, .04), 18.5, .2); mix(F, sq(midi(93), .3, .5, .15), 18.58, .2)   # moneda: tarjeta
mix(F, sq(midi(79), .1, .5, .06), 19.5, .2); mix(F, sq(midi(86), .1, .5, .06), 20.5, .18)
sweep(20.95, .25, False, .22)

fade = np.clip((DUR - np.arange(N) / SR) / .35, 0, 1)
def save(x, name, peak):
    x = x * fade; x = x / np.max(np.abs(x)) * peak
    w = wave.open(name, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes()); w.close()
save(M, 'music.wav', .8); save(F, 'sfx.wav', .9)

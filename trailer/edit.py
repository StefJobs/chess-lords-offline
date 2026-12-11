"""Montage du trailer : images des plans (720 × 1280) → 1080 × 1920, textes, assombrissement, image finale.

Grille musicale (THEME_TRAILER.mp3, 37,227 s) : montée 106,7 BPM (mesures à 0,368 / 2,617 / 4,866 / 7,115),
drop à 9,364 puis mesures de 2,184 s (109,9 BPM) ; pont à 29,02 ; anacrouse 34,94 ; frappe finale 35,485.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

FPS = 30
DUR = 37.2275
NF = int(round(DUR * FPS))  # 1117
LANG = os.environ.get('TRAILER_LANG', 'en')   # en | fr
OUT = '/home/claude/trailer/out' + ('' if LANG == 'en' else '_' + LANG)
CL = '/home/claude/trailer/clips'
FONT = '/home/claude/chess-lords-offline/fonts/IMFellEnglishSC.woff'
BAR = 2.184
D = 9.364

def f(t):
    return int(round(t * FPS))

# (début dans le trailer en s, plan, image de départ du plan) — chaque plan court jusqu'au suivant
B = BAR / 4   # un temps (0,546 s)
def _frames(a, b, step=1):
    return list(range(a, b + 1, step))


# Intro : tout le coup de la Dame d'Onishima tient dans les 146 images avant la carte (4,866 s).
# Plateau normal un court instant (8→15), zoom, puis les passages lents en accéléré ×2 :
# face-à-face (31→78), rayon (79→114), éventail (126→177), Dame blanche à terre (186→195).
INTRO_MAP = (_frames(8, 30) + _frames(31, 78, 2) + _frames(79, 114, 2) + _frames(115, 125)
             + _frames(126, 177, 2) + _frames(178, 185) + _frames(186, 195, 2) + _frames(196, 226))


GENIE_MAP = _frames(39, 78) + _frames(79, 131, 2)


SEGMENTS = [
    (0.000, 'intro', INTRO_MAP),       # plateau normal (0,27 s), zoom, face-à-face, rayon et éventail en accéléré ×2, éclair (img 178 à 3,40), Dame blanche renversée, retour au plateau, Dame rouge posée en d4 (img 226)
    (4.866, 'map', 22),                # carte du monde : glissement du Clan Onishima vers Esperia
    (6.553, 'esperia', 2),             # Esperia, salle du trône : Eustach
    (D + 0 * B, 'swap', 34),           # DROP : Permutation d'élite (Haschachin, en bas)
    (D + 4 * B, 'pact', 40),           # Pacte sanglant (Sombrelames, en bas)
    (D + 7 * B, 'divine', 41),         # Intervention divine (Faucon, en bas)
    (D + 10 * B, 'a01', 36),           # L'épreuve des Gnomes (A01) : 6 temps, jusqu'à la Reine des Fées dissoute (img 126) et le retour au plateau
    (D + 16 * B, 'genie', GENIE_MAP),  # le Génie (Dame Haschachin, colonne c) prend un pion : éclair, MAIN GÉANTE, puis il se pose en c7 (envol en accéléré ×2)
    (D + 20 * B, 'online', 42),        # multijoueur en ligne : Fb4+ échec
    (D + 23 * B, 'ignir', 84),         # Ignir : cases visées, il se cabre, souffle ; 1re explosion (img 117) sur un temps (23,01)
    (D + 27 * B, 'lich', 34),          # Ézéchiel, le Roi-Liche : invocation (img 50) sur la mesure 24,65
    (26.836, 'baph', 1),               # début des cloches : poussière, apparition de Baphomet (vraie animation APPEAR), puis assombrissement
    (33.388, 'final', 0),              # illustration finale sur la mesure 33,39 ; PRIVATE BETA sur la frappe finale 35,485
]

# textes : (texte, début, fin, centre y en px finaux)
TEXTS = [
    ('DARK FANTASY\nCHESS RPG', 0.45, 4.70, 320),
    ('STORY MODE', 5.00, 9.25, 300),
    ('MAGICAL POWERS', 9.50, 14.70, 300),
    ('6 UNIQUE FACTIONS', 14.95, 20.15, 300),
    ('ONLINE MULTIPLAYER', 20.40, 21.85, 300),
    ('EPIC BOSS BATTLES', 22.05, 26.75, 1455),
]
# version française : mêmes temps, mêmes places
TEXTS_FR = {
    'DARK FANTASY\nCHESS RPG': "RPG D'ÉCHECS\nDARK FANTASY",
    'STORY MODE': 'MODE HISTOIRE',
    'MAGICAL POWERS': 'POUVOIRS MAGIQUES',
    '6 UNIQUE FACTIONS': '6 FACTIONS UNIQUES',
    'ONLINE MULTIPLAYER': 'MULTIJOUEUR\nEN LIGNE',
    'EPIC BOSS BATTLES': 'COMBATS DE BOSS\nÉPIQUES',
}
BETA_TEXT = {'en': 'PRIVATE BETA', 'fr': 'BÊTA PRIVÉE'}[LANG]
if LANG == 'fr':
    TEXTS = [(TEXTS_FR[t], a, b, y) for (t, a, b, y) in TEXTS]

DARK_FROM, DARK_TO = 32.30, 33.388  # Baphomet entièrement déployé → bref passage au noir
BETA_AT = 33.388                    # PRIVATE BETA apparaît avec l'illustration

GOLD = (236, 198, 112)
INK = (20, 10, 4)


def frames_of(clip):
    return len([n for n in os.listdir(f'{CL}/{clip}') if n.endswith('.png')])


def upscale(im):
    # pixel art : agrandissement ×3 au plus proche puis réduction ÷2 par moyenne (net, sans bavure)
    return im.resize((2160, 3840), Image.NEAREST).resize((1080, 1920), Image.BOX)


_text_cache = {}
_GL = json.load(open('/home/claude/trailer/chroniques.json'))
TONE = {'light': (0xff, 0xf4, 0xd2), 'mid': (0xf5, 0xdf, 0xac), 'dark': (0xcf, 0xa7, 0x66), 'shadow': (0x12, 0x0c, 0x08)}


def text_layer(s, size=6, maxw=1000):
    if '\n' in s:
        parts = [text_layer(x, size, maxw) for x in s.split('\n')]
        W = max(p.width for p in parts); gap = -size * 3
        H = sum(p.height for p in parts) + gap * (len(parts) - 1)
        out = Image.new('RGBA', (W, H), (0, 0, 0, 0)); y = 0
        for p in parts:
            out.alpha_composite(p, ((W - p.width) // 2, y)); y += p.height + gap
        return out
    return _line(s, size, maxw)


def _line(s, size, maxw):
    """Texte dans la police de titre du jeu (Chroniques royales, ton « or ») : pixels nets à l'échelle
    entière, dégradé ivoire doré, contour et ombre sombres comme les titres du jeu."""
    key = (s, size, maxw)
    if key in _text_cache:
        return _text_cache[key]
    acc, cap = _GL['ACC'], _GL['CAP']
    rows = [_GL['glyphs'][c] for c in s]
    wpx = sum(len(r[0]) + 2 for r in rows)
    hpx = len(rows[0])
    P = size or max(3, min(8, maxw // (wpx + 2)))
    W, H = (wpx + 4) * P, (hpx + 4) * P
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    px = lay.load()
    def block(x, y, col):
        for dy in range(P):
            for dx in range(P):
                px[x * P + dx, y * P + dy] = col
    ink = []
    x0 = 2
    for r in rows:
        for y, line in enumerate(r):
            for x, c in enumerate(line):
                if c == '#':
                    ink.append((x0 + x, 2 + y))
        x0 += len(r[0]) + 2
    sh = TONE['shadow'] + (255,)
    for (x, y) in ink:   # contour sombre d'un pixel + ombre portée
        for dy in (-1, 0, 1, 2):
            for dx in (-1, 0, 1, 2):
                block(x + dx, y + dy, sh)
    for (x, y) in ink:
        rel = ((y - 2) - acc) / (cap - 1)
        col = TONE['light'] if rel < 0.25 else TONE['dark'] if rel > 0.72 else TONE['mid']
        block(x, y, col + (255,))
    _text_cache[key] = lay
    return lay


_band_cache = {}


def band_layer(h, al=1.0):
    """Bandeau sombre derrière un texte : pleine largeur, bords haut et bas fondus, liseré doré discret,
    pour que le titre se détache des images du jeu."""
    key = (h, round(al, 3))
    if key in _band_cache:
        return _band_cache[key]
    pad, feather, core = 34, 46, 0.72
    H = h + 2 * (pad + feather)
    col = np.zeros((H,), np.float32)
    for yy in range(H):
        d = min(yy, H - 1 - yy)
        col[yy] = core if d >= feather else core * (d / feather) ** 1.5
    a = (col * 255 * al).astype(np.uint8)
    arr = np.zeros((H, 1080, 4), np.uint8)
    arr[:, :, 0:3] = (8, 5, 12)
    arr[:, :, 3] = a[:, None]
    for yy in (feather + 6, H - feather - 7):   # liserés dorés, effacés vers les bords de l'écran
        xs = np.arange(1080)
        fade = np.clip(1 - np.abs(xs - 540) / 470, 0, 1) ** 1.2
        arr[yy:yy + 3, :, 0:3] = (201, 160, 72)
        arr[yy:yy + 3, :, 3] = (fade * 150 * al).astype(np.uint8)[None, :]
    out = Image.fromarray(arr, 'RGBA')
    _band_cache[key] = out
    return out


def final_frame(beta=True):
    bg = Image.new('RGB', (1080, 1920), (0, 0, 0))
    art = Image.open('/mnt/user-data/uploads/cf8416f4-image.png').convert('RGB').resize((1080, 1080), Image.LANCZOS)
    y0 = 360
    bg.paste(art, (0, y0))
    bg_rgba = bg.convert('RGBA')
    if not beta:
        return bg_rgba.convert('RGB')
    t = text_layer(BETA_TEXT, 7)
    bg_rgba.alpha_composite(t, (540 - t.width // 2, y0 + 1080 + 70 - t.height // 2))
    return bg_rgba.convert('RGB')


def main():
    os.makedirs(OUT, exist_ok=True)
    segs = SEGMENTS + [(DUR, None, 0)]
    plan = []
    for i in range(len(SEGMENTS)):
        t0, clip, s0 = segs[i]
        t1 = segs[i + 1][0]
        a, b = f(t0), f(t1)
        plan.append((a, b, clip, s0))
    fin = final_frame()
    art = final_frame(False)
    edl = []
    for k in range(NF):
        seg = next(p for p in plan if p[0] <= k < p[1])
        a, b, clip, s0 = seg
        if clip == 'final':
            n = k - a
            nb = k - f(BETA_AT)
            if nb < 0:
                im = art.copy()
            elif nb < 4:
                im = Image.blend(art, fin, (nb + 1) / 5)   # PRIVATE BETA sur la frappe
            else:
                im = fin.copy()
            if n < 10:   # l'illustration sort du noir en 1/3 s
                im = Image.blend(Image.new('RGB', im.size), im, (n + 1) / 11)
            edl.append((k, 'final', n))
        else:
            src = s0[min(k - a, len(s0) - 1)] if isinstance(s0, list) else min(s0 + (k - a), frames_of(clip) - 1)
            im = upscale(Image.open(f'{CL}/{clip}/{src:05d}.png').convert('RGB'))
            edl.append((k, clip, src))
        t = k / FPS
        if DARK_FROM <= t < SEGMENTS[-1][0]:
            g = min(1.0, (t - DARK_FROM) / (DARK_TO - DARK_FROM))
            g = g * g * (3 - 2 * g)  # progression douce
            im = Image.eval(im, lambda v, g=g: int(v * (1 - g)))
        for s, ta, tb, y in TEXTS:
            if ta <= t < tb:
                fade = 7
                al = min(1.0, (t - ta) * FPS / fade, (tb - t) * FPS / fade)
                lay = text_layer(s)
                if al < 1:
                    lay = lay.copy()
                    lay.putalpha(lay.getchannel('A').point(lambda v, al=al: int(v * al)))
                rgba = im.convert('RGBA')
                rgba.alpha_composite(band_layer(lay.height, al), (0, y - band_layer(lay.height, 1).height // 2))
                rgba.alpha_composite(lay, (540 - lay.width // 2, y - lay.height // 2))
                im = rgba.convert('RGB')
        im.save(f'{OUT}/{k:05d}.png', compress_level=1)
    if LANG == 'en':
        json.dump({'plan': plan, 'edl': edl}, open('/home/claude/trailer/edl.json', 'w'))
    print('images', NF)


if __name__ == '__main__':
    main()

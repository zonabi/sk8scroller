# The logo at "regular resolution" (his ask, 2026-12-18: the pixel logo "looks too pixelated, can we make a regular resolution
# version and try that"): the same lockup as final.py's — his SK8 drawing, the RETRO banner behind it, the die-cut paper edge
# and drop shadow — drawn smooth from his source drawing, not on the pixel grid. Geometry is the 96 logo's, in its pixels.
# Usage: python3 smooth.py <bungee font file> <out dir> [menu screenshots...]   (needs Pillow, OpenCV, numpy)
import sys, math, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
HERE = __file__.rsplit('/', 2)[0]
FONT, OUT, SHOTS = sys.argv[1], sys.argv[2], sys.argv[3:]
S = 10                      # output px per logo px
W, H = 104, 117             # the 96 logo's own size
INK, WHITE, PAPER, SHADOW = (0x1a, 0x10, 0x26), (0xf5, 0xf5, 0xf5), (0xf2, 0xea, 0xd8), (0x0a, 0x06, 0x14)
VIOLET, MID, PINK, GLINT, DEEP = (0x7a, 0x3c, 0xf0), (0xa8, 0x3a, 0xdf), (0xff, 0x3d, 0x6e), (0xb5, 0x93, 0xf6), (0x4a, 0x1f, 0xa8)

def build(S=S):
    w, h = W * S, H * S
    f32 = lambda m: m.astype(np.float32) / 255
    # his drawing: where there is anything, and how light it is
    src = Image.open(f'{HERE}/source-SK8-02c.png').convert('RGBA')
    a = np.array(src); ys, xs = np.nonzero(a[..., 3] > 40); src = src.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    mw = round(95.6 * S); mh = round(src.height * mw / src.width); src = src.resize((mw, mh), Image.LANCZOS)
    mark = np.zeros((h, w, 4), np.float32); mx, my = round(3.2 * S), round(111.8 * S) - mh
    mark[my:my + mh, mx:mx + mw] = np.array(src).astype(np.float32) / 255
    m_a = mark[..., 3]; lum = mark[..., :3].mean(-1)
    # the banner: slanted top, behind the mark
    ban = np.zeros((h, w), np.uint8)
    top = [(4.2, 9.6), (97.6, 5.2)]
    cv2.fillPoly(ban, [np.array([(top[0][0] * S, top[0][1] * S), (top[1][0] * S, top[1][1] * S), (97.6 * S, 56 * S), (4.2 * S, 52 * S)], np.int32)], 255, cv2.LINE_AA)
    ban = f32(ban)
    k = lambda r: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * round(r * S) + 1, 2 * round(r * S) + 1))
    edge = cv2.dilate(ban, k(1.0))                                   # the banner's ink line
    sil = np.maximum(edge, (m_a > 0.5).astype(np.float32))
    paper = cv2.GaussianBlur(cv2.dilate(sil, k(2.3)), (0, 0), S * 0.18)
    paper = np.clip((paper - 0.5) * 6 + 0.5, 0, 1)
    sh = np.roll(np.roll(paper, round(2 * S), 0), round(2 * S), 1)
    out = np.zeros((h + 3 * S, w + 3 * S, 4), np.float32)
    def over(col, alpha):
        hh, ww = alpha.shape
        for i in range(3): out[:hh, :ww, i] = out[:hh, :ww, i] * (1 - alpha) + col[i] / 255 * alpha
        out[:hh, :ww, 3] = out[:hh, :ww, 3] + alpha * (1 - out[:hh, :ww, 3])
    big = lambda m: np.pad(m, ((0, 3 * S), (0, 3 * S)))
    over(SHADOW, np.roll(np.roll(big(paper), round(2 * S), 0), round(2 * S), 1)); del sh
    over(PAPER, big(paper)); over(INK, big(edge))
    # the fade: violet at the top to pink at the foot, smooth
    yy = np.arange(h, dtype=np.float32)[:, None] / S; t = np.clip((yy - 14) / (50 - 14), 0, 1); t = t * t * (3 - 2 * t)
    grad = np.zeros((h, w, 3), np.float32)
    for i in range(3):
        c = np.where(t < 0.5, VIOLET[i] + (MID[i] - VIOLET[i]) * (t / 0.5), MID[i] + (PINK[i] - MID[i]) * ((t - 0.5) / 0.5))
        grad[..., i] = np.broadcast_to(c, (h, w))
    for i in range(3): out[:h, :w, i] = out[:h, :w, i] * (1 - ban) + grad[..., i] / 255 * ban
    # a glint under the top line
    gl = np.zeros((h, w), np.uint8); cv2.line(gl, (round((top[0][0] + 1.2) * S), round((top[0][1] + 1.3) * S)), (round((top[1][0] - 1.2) * S), round((top[1][1] + 1.3) * S)), 255, max(1, round(0.9 * S)), cv2.LINE_AA)
    over(GLINT, big(f32(gl) * ban * 0.9))
    # RETRO: capitals 15 logo px tall, climbing with the banner's top
    font = ImageFont.truetype(FONT, 100); bb = font.getbbox('E'); font = ImageFont.truetype(FONT, round(100 * 15.2 * S / (bb[3] - bb[1])))
    tw = font.getlength('RETRO'); bb = font.getbbox('RETRO'); L = Image.new('L', (w, h), 0)
    ImageDraw.Draw(L).text((51.2 * S - tw / 2, 17.6 * S - (bb[1] + bb[3]) / 2), 'RETRO', 255, font=font)
    L = L.rotate(math.degrees(math.atan2(4.4, 93.4)), resample=Image.BICUBIC, center=(51.2 * S, 17.6 * S)); T = f32(np.array(L))
    over(DEEP, big(np.roll(np.roll(T, round(1.3 * S), 0), round(1.0 * S), 1) * ban))
    over(INK, big(cv2.dilate(T, k(0.55)) * 0.0))
    over(WHITE, big(T))
    # his mark in front: its black is the game's ink, its white the game's white
    for i in range(3): out[:h, :w, i] = out[:h, :w, i] * (1 - m_a) + (INK[i] + (WHITE[i] - INK[i]) * lum) / 255 * m_a
    out[:h, :w, 3] = np.maximum(out[:h, :w, 3], m_a)
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8))

logo = build()
logo.save(f'{OUT}/retro-sk8-logo-smooth.png')
pix = Image.open(f'{HERE}/logo-96.png').convert('RGBA')
# side by side at the sizes the game shows it: the pixel logo by whole multiples (nearest), the smooth one resampled
BG = (38, 19, 76, 255)
def at(n): return logo.resize((round(logo.width * n / (logo.width / (W + 3))) // 1, round(logo.height * n / (logo.width / (W + 3)))), Image.LANCZOS)
rows = [(1, 'x1'), (2, 'x2'), (3, 'x3'), (4, 'x4')]
sheet = Image.new('RGBA', (2 * sum((W + 3) * n + 30 for n, _ in rows) + 60, (H + 3) * 4 + 60), BG); x = 20
for n, _ in rows:
    p = pix.resize((pix.width * n, pix.height * n), Image.NEAREST); sheet.alpha_composite(p, (x, 30)); x += p.width + 30
x += 40
for n, _ in rows:
    s = logo.resize(((W + 3) * n, (H + 3) * n), Image.LANCZOS); sheet.alpha_composite(s, (x, 30)); x += s.width + 30
sheet.convert('RGB').save(f'{OUT}/pixel-vs-smooth.png')
# in the game: the menu's screenshots with the pixel logo covered by the smooth one, where it is found (its paper edge, top left)
for path in SHOTS:
    im = Image.open(path).convert('RGBA'); a = np.array(im); hh, ww = a.shape[:2]
    reg = a[: int(hh * 0.3), : int(ww * 0.45)]
    is_logo = ((reg[..., 0] == 242) & (reg[..., 1] == 234) & (reg[..., 2] == 216)) | ((reg[..., 0] == 122) & (reg[..., 1] == 60) & (reg[..., 2] == 240))
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(is_logo.astype(np.uint8), np.ones((9, 9), np.uint8)))
    if n < 2: print('no logo found in', path); continue
    i = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); x0, y0, bw, bh = st[i, 0] + 4, st[i, 1] + 4, st[i, 2] - 8, st[i, 3] - 8
    s = logo.resize((bw, round(bw * logo.height / logo.width)), Image.LANCZOS)
    both = Image.new('RGBA', (ww * 2 + 20, hh), (16, 10, 24, 255)); both.alpha_composite(im, (0, 0)); after = im.copy()
    # the pixel logo's own stair edge would show round the smooth one: paint the screen's own colours over it first
    patch = after.crop((x0 - 6, y0 + bh + 8, x0 + bw + 6, y0 + bh + 9)).resize((bw + 12, bh + 14)); after.paste(patch, (x0 - 6, y0 - 6))
    after.alpha_composite(s, (x0, y0)); both.alpha_composite(after, (ww + 20, 0))
    name = path.rsplit('/', 1)[1].replace('.png', '')
    both.convert('RGB').save(f'{OUT}/in-game-{name}.png'); print(name, (x0, y0, bw, bh))
print(logo.size)

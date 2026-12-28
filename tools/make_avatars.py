"""Builds the ASCII avatars. Each one is a bold, flat silhouette (black shape, white cut-outs for eyes and details,
one grey for a second plane), so it reads at 26x13 characters and as a 16x8 chip. Then it is converted with the
same density ramp as the logo ape.  usage: python tools/make_avatars.py  ->  src/js/avatar-data.js
Rules that keep them readable: one iconic outline per avatar, details at least ~20 px wide on the 240 px canvas
(two characters), no soft gradients except where depth matters (spider tank, dead cow, the ape)."""
import json, math, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAMP = " .·:-=+*#%@"
S = 240                     # drawing canvas
COLS, ROWS = 26, 13         # characters are ~2:1, so this covers a square picture
random.seed(7)

K, W, G, L = 0, 255, 150, 205   # black shape, white cut-out, grey plane, light grey


def canvas():
    im = Image.new("L", (S, S), 255)
    return im, ImageDraw.Draw(im)


def radial(d, cx, cy, r, inner, outer, steps=24, sy=1.0):
    """Filled ellipse with a radial gradient from `inner` (centre) to `outer` (edge) darkness (0=white, 255=black)."""
    for i in range(steps, 0, -1):
        k = i / steps
        v = int(inner + (outer - inner) * k)
        rr = r * k
        d.ellipse((cx - rr, cy - rr * sy, cx + rr, cy + rr * sy), fill=255 - v)


def ink(v):
    return 255 - v


def to_ascii(im, blur=1.0, gamma=0.9, cols=COLS, rows=ROWS, ramp=RAMP):
    im = im.filter(ImageFilter.GaussianBlur(blur))
    small = im.resize((cols, rows), Image.BOX).load()
    out = []
    for y in range(rows):
        line = ""
        for x in range(cols):
            dark = 1 - small[x, y] / 255
            dark = max(0.0, (dark - 0.05) / 0.95) ** gamma
            line += ramp[min(len(ramp) - 1, int(dark * len(ramp)))]
        out.append(line)
    return out


A = {}


def avatar(fn):
    A[fn.__name__] = fn
    return fn


# ---------- DedSec-inspired: a hooded hacker with an LED mask (original drawing) ----------
@avatar
def dedsec():
    im, d = canvas()
    d.polygon([(10, 240), (30, 170), (60, 150), (180, 150), (210, 170), (230, 240)], fill=K)       # shoulders
    d.pieslice((40, 10, 200, 190), 180, 360, fill=K); d.rectangle((40, 100, 200, 175), fill=K)   # hood
    d.rounded_rectangle((70, 70, 170, 160), radius=26, fill=W)                                     # face opening
    d.rounded_rectangle((80, 82, 160, 150), radius=18, fill=K)                                     # the mask
    d.polygon([(90, 110), (104, 96), (118, 110)], fill=W); d.polygon([(122, 110), (136, 96), (150, 110)], fill=W)   # ^ ^ LED eyes
    d.rectangle((98, 128, 142, 136), fill=W)                                                       # LED mouth
    d.polygon([(105, 175), (120, 205), (135, 175)], fill=W)                                        # hoodie strings gap
    return im


@avatar
def ghost():
    im, d = canvas()
    d.pieslice((40, 15, 200, 175), 180, 360, fill=K)
    d.rectangle((40, 94, 200, 205), fill=K)
    for k in range(4):                                                                            # wavy hem
        x = 40 + k * 40
        d.pieslice((x, 185, x + 40, 225), 0, 180, fill=K)
    d.ellipse((72, 70, 108, 130), fill=W); d.ellipse((132, 70, 168, 130), fill=W)                  # big eyes
    d.ellipse((84, 92, 102, 124), fill=K); d.ellipse((144, 92, 162, 124), fill=K)                  # pupils
    d.ellipse((104, 145, 136, 180), fill=W)                                                        # "oo"
    return im


@avatar
def mask():
    im, d = canvas()
    d.ellipse((45, 10, 195, 235), fill=K)
    d.polygon([(70, 95), (105, 82), (108, 96), (75, 104)], fill=W); d.polygon([(170, 95), (135, 82), (132, 96), (165, 104)], fill=W)   # eyes
    d.line((120, 105, 120, 145), fill=W, width=8)                                                  # nose
    d.chord((70, 140, 170, 200), 200, 340, fill=W)                                                 # mustache
    d.chord((84, 152, 156, 196), 200, 340, fill=K)
    d.pieslice((50, 135, 90, 175), 270, 360, fill=W); d.pieslice((150, 135, 190, 175), 180, 270, fill=W)
    d.polygon([(112, 200), (128, 200), (120, 228)], fill=W)                                       # goatee
    return im


@avatar
def rabbit():
    im, d = canvas()
    d.ellipse((70, 5, 105, 120), fill=K); d.ellipse((135, 5, 170, 120), fill=K)                   # ears
    d.ellipse((80, 25, 95, 100), fill=W); d.ellipse((145, 25, 160, 100), fill=W)
    d.ellipse((60, 90, 180, 200), fill=K)                                                          # head
    d.ellipse((85, 120, 105, 145), fill=W); d.ellipse((135, 120, 155, 145), fill=W)               # eyes
    d.polygon([(110, 160), (130, 160), (120, 172)], fill=W)
    d.ellipse((40, 180, 200, 260), fill=K)                                                         # body
    return im


@avatar
def pills():
    im, d = canvas()
    def capsule(x0, y0, x1, y1, solid):
        r = 30
        d.line((x0, y0, x1, y1), fill=K, width=2 * r); d.ellipse((x0 - r, y0 - r, x0 + r, y0 + r), fill=K); d.ellipse((x1 - r, y1 - r, x1 + r, y1 + r), fill=K)
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        if not solid:   # the light pill: hollow half
            d.line((x0, y0, mx, my), fill=W, width=2 * r - 18); d.ellipse((x0 - r + 9, y0 - r + 9, x0 + r - 9, y0 + r - 9), fill=W)
        d.line((mx - 22, my + 22, mx + 22, my - 22), fill=W, width=7)
    capsule(40, 120, 130, 30, True)
    capsule(110, 210, 200, 120, False)
    return im


@avatar
def agent():
    im, d = canvas()
    d.polygon([(5, 240), (25, 175), (80, 155), (160, 155), (215, 175), (235, 240)], fill=K)          # suit
    d.polygon([(95, 158), (145, 158), (120, 215)], fill=W); d.polygon([(113, 170), (127, 170), (124, 215), (116, 215)], fill=K)   # shirt + tie
    d.rounded_rectangle((78, 20, 162, 150), radius=40, fill=K)                                     # head
    d.rectangle((70, 70, 170, 98), fill=W)                                                         # glasses band
    d.rounded_rectangle((78, 72, 116, 100), radius=10, fill=K); d.rounded_rectangle((124, 72, 162, 100), radius=10, fill=K)
    d.line((116, 80, 124, 80), fill=K, width=5)
    return im


@avatar
def skull():
    im, d = canvas()
    for a, b in (((30, 175), (210, 235)), ((30, 235), (210, 175))):                                # crossbones
        d.line(a + b, fill=K, width=18)
        for p in (a, b): d.ellipse((p[0] - 14, p[1] - 14, p[0] + 14, p[1] + 14), fill=K)
    d.ellipse((50, 10, 190, 150), fill=K); d.rounded_rectangle((80, 120, 160, 185), radius=14, fill=K)
    d.ellipse((72, 65, 112, 108), fill=W); d.ellipse((128, 65, 168, 108), fill=W)                  # eye sockets
    d.polygon([(120, 112), (108, 135), (132, 135)], fill=W)                                       # nose
    for x in (98, 120, 142):
        d.rectangle((x - 5, 152, x + 5, 182), fill=W)                                              # teeth gaps
    return im


@avatar
def robot():
    im, d = canvas()
    d.line((120, 10, 120, 50), fill=K, width=10); d.ellipse((104, 2, 136, 30), fill=K)             # antenna
    d.rounded_rectangle((40, 48, 200, 190), radius=24, fill=K)
    d.rectangle((22, 95, 40, 145), fill=K); d.rectangle((200, 95, 218, 145), fill=K)               # ears
    d.ellipse((65, 78, 112, 125), fill=W); d.ellipse((128, 78, 175, 125), fill=W)                  # eyes
    d.ellipse((80, 92, 98, 112), fill=K); d.ellipse((143, 92, 161, 112), fill=K)
    d.rectangle((70, 145, 170, 168), fill=W)                                                       # grille
    for x in range(90, 170, 20): d.rectangle((x, 145, x + 6, 168), fill=K)
    d.rectangle((95, 190, 145, 235), fill=K)                                                       # neck
    return im


@avatar
def floppy():
    im, d = canvas()
    d.polygon([(25, 20), (190, 20), (220, 50), (220, 225), (25, 225)], fill=K)
    d.rectangle((70, 20, 170, 90), fill=G); d.rectangle((135, 32, 158, 80), fill=K)                 # shutter
    d.rounded_rectangle((50, 125, 195, 225), radius=8, fill=W)                                     # label
    for y in (150, 175, 200): d.line((68, y, 178, y), fill=K, width=6)
    return im


@avatar
def terminal():
    im, d = canvas()
    d.rounded_rectangle((12, 20, 228, 180), radius=16, fill=K)                                     # monitor
    d.rectangle((30, 38, 210, 162), fill=W)
    d.polygon([(48, 70), (88, 100), (48, 130)], fill=K); d.polygon([(48, 88), (66, 100), (48, 112)], fill=W)   # >
    d.rectangle((100, 118, 150, 132), fill=K)                                                      # _
    d.polygon([(95, 180), (145, 180), (160, 212), (80, 212)], fill=K)
    d.rectangle((55, 212, 185, 228), fill=K)
    return im


@avatar
def cube():
    im, d = canvas()
    f = [(45, 90), (150, 90), (150, 205), (45, 205)]
    b = [(95, 35), (200, 35), (200, 150), (95, 150)]
    for poly in (f, b): d.line(poly + [poly[0]], fill=K, width=14)
    for p, q in zip(f, b): d.line(p + q, fill=K, width=14)
    for p in f + b: d.ellipse((p[0] - 9, p[1] - 9, p[0] + 9, p[1] + 9), fill=K)
    return im


@avatar
def tophat():
    im, d = canvas()
    d.ellipse((60, 85, 180, 225), fill=K)                                                          # head
    d.rectangle((70, 10, 170, 92), fill=K); d.rectangle((70, 66, 170, 80), fill=G)                 # hat + band
    d.rounded_rectangle((30, 86, 210, 106), radius=8, fill=K)                                      # brim
    d.ellipse((76, 135, 104, 158), fill=W)                                                         # eye
    d.ellipse((128, 124, 172, 168), fill=W); d.ellipse((138, 134, 162, 158), fill=K)               # monocle
    d.line((170, 160, 205, 235), fill=K, width=5)
    d.chord((85, 168, 155, 210), 0, 180, fill=W)                                                   # grin
    return im


@avatar
def redeye():
    im, d = canvas()
    d.rounded_rectangle((30, 20, 210, 220), radius=26, fill=K)
    d.ellipse((60, 60, 180, 180), fill=W)
    d.ellipse((78, 78, 162, 162), fill=K)
    d.ellipse((104, 104, 136, 136), fill=W)                                                        # the lit pupil
    d.ellipse((96, 86, 110, 100), fill=W)                                                          # glint
    return im


@avatar
def glider():
    im, d = canvas()
    for gx, gy in [(1, 0), (2, 1), (0, 2), (1, 2), (2, 2)]:
        d.rounded_rectangle((gx * 76 + 14, gy * 76 + 14, gx * 76 + 76, gy * 76 + 76), radius=8, fill=K)
    return im


@avatar
def satellite():
    im, d = canvas()
    for x0 in (5, 150):                                                                            # solar panels
        d.rectangle((x0, 95, x0 + 85, 160), fill=K)
        d.line((x0 + 42, 95, x0 + 42, 160), fill=W, width=5); d.line((x0, 127, x0 + 85, 127), fill=W, width=5)
    d.rectangle((90, 120, 150, 132), fill=K)                                                       # arms
    d.rounded_rectangle((95, 85, 145, 175), radius=8, fill=K)                                      # body
    d.chord((70, 20, 170, 90), 0, 180, fill=K)                                                     # dish
    d.line((120, 55, 120, 85), fill=K, width=8); d.line((120, 20, 120, 50), fill=K, width=5)
    d.line((120, 175, 120, 215), fill=K, width=6); d.ellipse((108, 205, 132, 229), fill=K)          # antenna
    return im


@avatar
def cyborg():
    im, d = canvas()
    d.polygon([(10, 240), (40, 190), (90, 175), (150, 175), (200, 190), (230, 240)], fill=K)
    d.ellipse((60, 15, 180, 195), fill=K)                                                          # head
    d.ellipse((76, 80, 108, 104), fill=W)                                                          # human eye
    d.ellipse((126, 66, 172, 112), fill=W); d.ellipse((138, 78, 160, 100), fill=K); d.ellipse((145, 85, 153, 93), fill=W)   # cyber eye
    d.line((120, 20, 120, 190), fill=G, width=6)                                                   # seam
    for y in (130, 150): d.line((126, 1 * y, 172, y), fill=G, width=6)                             # jaw plates
    d.rectangle((90, 150, 112, 158), fill=W)
    return im


@avatar
def cyberbrain():
    im, d = canvas()
    d.ellipse((25, 30, 130, 170), fill=K); d.ellipse((110, 30, 215, 170), fill=K)                  # two lobes
    d.line((120, 35, 120, 165), fill=W, width=8)
    for cx in (75, 165):
        for k, y in enumerate((70, 105, 140)):
            d.arc((cx - 35, y - 18, cx + 35, y + 18), 200 if k % 2 else 20, 340 if k % 2 else 160, fill=W, width=7)
    d.rectangle((108, 165, 132, 205), fill=K)                                                      # stem / cable
    d.line((120, 205, 120, 235), fill=K, width=8); d.line((90, 225, 150, 225), fill=K, width=8)
    return im


@avatar
def netrunner():
    im, d = canvas()
    d.polygon([(10, 240), (35, 180), (85, 165), (155, 165), (205, 180), (230, 240)], fill=K)
    d.ellipse((70, 20, 170, 170), fill=K)                                                          # head
    d.rounded_rectangle((55, 70, 185, 112), radius=14, fill=W)                                     # VR visor
    d.rounded_rectangle((65, 78, 175, 104), radius=10, fill=G)
    for x in range(78, 170, 18): d.rectangle((x, 84, x + 8, 98), fill=W)
    for x0 in (80, 160):                                                                           # neck cables
        d.line((x0, 150, x0 + (x0 - 120) // 2, 240), fill=W, width=7)
    return im


@avatar
def operator():
    im, d = canvas()
    d.polygon([(10, 240), (35, 185), (85, 168), (155, 168), (205, 185), (230, 240)], fill=K)
    d.ellipse((72, 35, 168, 175), fill=K)                                                          # head
    d.arc((52, 15, 188, 150), 180, 360, fill=K, width=14)                                          # headband
    d.rounded_rectangle((42, 80, 70, 132), radius=10, fill=K); d.rounded_rectangle((170, 80, 198, 132), radius=10, fill=K)   # ear cups
    d.line((60, 132, 60, 160), fill=K, width=8); d.line((60, 160, 100, 160), fill=K, width=8)       # mic boom
    d.ellipse((96, 150, 116, 170), fill=W)
    d.ellipse((92, 88, 110, 106), fill=W); d.ellipse((130, 88, 148, 106), fill=W)                  # eyes
    return im


@avatar
def rain():
    im, d = canvas()
    for x in range(6, S, 27):
        head = random.randint(70, S + 30)
        length = random.randint(110, 230)
        for y in range(head - length, head, 22):
            k = (y - (head - length)) / length
            if 0 <= y < S:
                d.rectangle((x, y, x + 15, y + 15), fill=ink(int(40 + 215 * k)))
    return im


@avatar
def padlock():
    im, d = canvas()
    d.arc((65, 15, 175, 135), 180, 360, fill=K, width=24); d.rectangle((65, 72, 89, 115), fill=K); d.rectangle((151, 72, 175, 115), fill=K)
    d.rounded_rectangle((40, 105, 200, 230), radius=18, fill=K)
    d.ellipse((104, 138, 136, 170), fill=W); d.polygon([(112, 160), (128, 160), (132, 200), (108, 200)], fill=W)   # keyhole
    return im


@avatar
def bug():
    im, d = canvas()
    for side in (-1, 1):                                                                           # legs
        for y in (110, 145, 180):
            d.line((120, y, 120 + side * 95, y + (y - 145) * 0.6 + 10), fill=K, width=9)
    d.line((105, 50, 75, 10), fill=K, width=8); d.line((135, 50, 165, 10), fill=K, width=8)        # antennae
    d.ellipse((92, 35, 148, 85), fill=K)                                                           # head
    d.ellipse((65, 75, 175, 225), fill=K)                                                          # body
    d.line((120, 85, 120, 222), fill=W, width=6)                                                   # wing split
    d.ellipse((85, 110, 108, 133), fill=W); d.ellipse((132, 150, 155, 173), fill=W)                # spots
    return im


# ---------- secret: the reward for 999+ notes ----------
@avatar
def datacenter():
    im, d = canvas()
    d.rounded_rectangle((45, 8, 195, 232), radius=10, fill=K)                                      # rack
    for k, y in enumerate(range(24, 210, 37)):                                                     # server units
        d.rectangle((60, y, 180, y + 26), fill=W)
        d.rectangle((68, y + 8, 120, y + 18), fill=K)                                              # drive bay
        d.ellipse((150, y + 7, 162, y + 19), fill=K if k % 2 else G)                               # status leds
        d.ellipse((166, y + 7, 178, y + 19), fill=G if k % 2 else K)
    return im


# ---------- secret: achievement rewards ----------
@avatar
def owl():
    im, d = canvas()
    d.polygon([(55, 20), (85, 60), (155, 60), (185, 20), (190, 120), (175, 200), (120, 232), (65, 200), (50, 120)], fill=K)   # body with ear tufts
    d.ellipse((62, 62, 120, 120), fill=W); d.ellipse((120, 62, 178, 120), fill=W)                                          # eye discs
    d.ellipse((80, 78, 104, 104), fill=K); d.ellipse((136, 78, 160, 104), fill=K)                                          # pupils
    d.polygon([(110, 118), (130, 118), (120, 140)], fill=W)                                                                 # beak
    for y in (160, 185):
        for x in range(85, 160, 26): d.arc((x, y, x + 22, y + 16), 200, 340, fill=W, width=5)                              # feathers
    return im


@avatar
def trojan():
    im, d = canvas()
    d.rectangle((40, 150, 200, 200), fill=K)                                                                                # cart
    for x in (60, 180): d.ellipse((x - 22, 185, x + 22, 229), fill=K); d.ellipse((x - 9, 198, x + 9, 216), fill=W)          # wheels
    d.polygon([(70, 150), (70, 95), (150, 95), (150, 150)], fill=K)                                                         # body
    d.polygon([(130, 100), (150, 30), (190, 20), (205, 50), (165, 70), (160, 110)], fill=K)                                 # neck + head
    d.polygon([(150, 30), (158, 8), (168, 28)], fill=K)                                                                     # ear
    d.ellipse((176, 32, 188, 44), fill=W)                                                                                   # eye
    d.rectangle((90, 112, 130, 140), fill=W); d.rectangle((96, 118, 124, 134), fill=K)                                      # hatch
    d.line((70, 100, 50, 140), fill=K, width=12)                                                                            # tail
    return im


@avatar
def rootcrown():
    im, d = canvas()
    d.polygon([(25, 190), (40, 60), (85, 120), (120, 40), (155, 120), (200, 60), (215, 190)], fill=K)                       # crown
    for x, y in ((40, 60), (120, 40), (200, 60)): d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=K)
    d.rectangle((25, 195, 215, 225), fill=K)                                                                                # band
    for x in (95, 135): d.rectangle((x - 5, 125, x + 5, 185), fill=W)                                                       # the # sign
    for y in (140, 168): d.rectangle((78, y - 5, 152, y + 5), fill=W)
    return im


# ---------- kept from the first set ----------
@avatar
def spidertank():
    im, d = canvas()
    for sx in (-1, 1):
        for k, (kx, ky) in enumerate([(70, 40), (95, 85)]):
            d.line((120 + sx * 40, 120, 120 + sx * (40 + kx), 120 - ky + k * 70), fill=ink(255), width=10)
            d.line((120 + sx * (40 + kx), 120 - ky + k * 70, 120 + sx * (55 + kx), 230), fill=ink(255), width=8)
    radial(d, 120, 110, 62, 70, 230, sy=0.85)                                             # pod
    radial(d, 120, 95, 14, 250, 120)                                                      # eye
    d.ellipse((115, 90, 125, 100), fill=255)
    d.line((65, 150, 175, 150), fill=ink(255), width=10)
    return im


@avatar
def deadcow():
    im, d = canvas()
    d.arc((5, 10, 115, 120), 120, 260, fill=ink(240), width=16)          # horns
    d.arc((125, 10, 235, 120), 280, 60, fill=ink(240), width=16)
    radial(d, 120, 95, 70, 40, 150, sy=0.75)                             # skull top
    d.polygon([(75, 100), (165, 100), (150, 215), (90, 215)], fill=ink(90))
    radial(d, 120, 200, 32, 60, 140, sy=0.7)                             # snout
    d.ellipse((78, 85, 108, 120), fill=ink(255)); d.ellipse((132, 85, 162, 120), fill=ink(255))
    d.ellipse((105, 192, 115, 210), fill=ink(255)); d.ellipse((125, 192, 135, 210), fill=ink(255))
    d.line((95, 135, 145, 135), fill=ink(170), width=3)
    return im


@avatar
def monkey():
    src = Image.open(os.path.join(ROOT, "assets", "logo-src.png")).convert("L")
    w, h = src.size
    head = src.crop((int(w * 0.18), int(h * 0.12), int(w * 0.86), int(h * 0.80))).resize((S, S))
    return ImageOps.autocontrast(head, cutoff=(1, 10))


SOFT = {"spidertank", "deadcow", "monkey", "rain"}   # these keep the soft shading of the first set


def main():
    pics = {k: fn() for k, fn in A.items()}
    out = {k: to_ascii(im, blur=1.7, gamma=0.72) if k in SOFT else to_ascii(im) for k, im in pics.items()}
    # small chip version: fewer, solid block cells, so it reads at a few pixels per character
    small = {k: to_ascii(im, blur=2.4 if k not in SOFT else 3.2, gamma=0.62, cols=16, rows=8, ramp=" ░▒▓█") for k, im in pics.items()}
    path = os.path.join(ROOT, "src", "js", "avatar-data.js")
    with open(path, "w", encoding="utf-8") as f:
        f.write("// generated by tools/make_avatars.py — ASCII avatars (same ramp as the logo)\nwindow.AVATAR_ART = " + json.dumps(out, ensure_ascii=False) + ";\nwindow.AVATAR_SMALL = " + json.dumps(small, ensure_ascii=False) + ";\n")
    # preview sheet for a quick look: big tile + small chip
    from PIL import ImageFont
    try:
        font = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 14)
        tiny = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 7)
    except OSError:
        font = tiny = ImageFont.load_default()
    cw, ch = 8, 15
    tile_w, tile_h = COLS * cw + 90, ROWS * ch + 34
    n = len(out); per = 5
    sheet = Image.new("RGB", (per * tile_w, math.ceil(n / per) * tile_h), (12, 12, 12))
    sd = ImageDraw.Draw(sheet)
    for i, (k, lines) in enumerate(out.items()):
        x0, y0 = (i % per) * tile_w + 10, (i // per) * tile_h + 8
        for r, line in enumerate(lines):
            sd.text((x0, y0 + r * ch), line, font=font, fill=(212, 255, 46))
        for r, line in enumerate(small[k]):
            sd.text((x0 + COLS * cw + 8, y0 + r * 8), line, font=tiny, fill=(212, 255, 46))
        sd.text((x0, y0 + ROWS * ch + 4), k, font=font, fill=(140, 140, 140))
    os.makedirs(os.path.join(ROOT, ".tools", "tmp"), exist_ok=True)
    sheet.save(os.path.join(ROOT, ".tools", "tmp", "avatars-preview.png"))
    print("avatars:", n)


if __name__ == "__main__":
    main()

import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

# 每座塔五種造型：1、2、3 級與 A、B 兩個分支。crew 空節點是毛孩站的位置，spin／float 會在遊戲裡轉動或漂浮
ACC = {"archer": ("green", "orange", "blue"), "mage": ("purple", "pink", "teal"), "mortar": ("red", "orange", "yellow"),
       "frost": ("blue", "white", "blue_d"), "thunder": ("yellow", "purple", "red"), "garden": ("green", "yellow", "red")}


def ring(n, R, z, f, off=0):
    return [f((math.cos(2 * pi * i / n + off) * R, math.sin(2 * pi * i / n + off) * R, z), 2 * pi * i / n + off) for i in range(n)]


def battlement(R, z, m, n=10, s=(.13, .2, .15)):
    return ring(n, R, z, lambda p, a: box(p, s, m, (0, 0, a), .12), pi / n)


def flag(x, y, z, h, m):
    return [rod((x, y, z), (x, y, z + h), .014, .01, "wood_d"), ball((x, y, z + h), .025, "gold", seg=8), box((x + .12, y, z + h - .1), (.22, .012, .14), m, b=.05)]


def banner(a, R, z, m, s=1):
    p = (math.cos(a) * R, math.sin(a) * R, z)
    return [box(p, (.02, .2 * s, .34 * s), m, (0, 0, a), .1), box((p[0], p[1], z + .18 * s), (.035, .25 * s, .035), "gold", (0, 0, a))]


def plinth(st, stone="stone", dark="stone_d"):
    o = [cyl((0, 0, .06), .68, .64, .12, dark, v=8, b=.2), cyl((0, 0, .16), .6, .56, .1, stone, v=8, b=.2)]
    if st >= 2:
        o += ring(4, .54, .2, lambda p, a: box(p, (.2, .2, .24), stone, (0, 0, a), .15), pi / 4)
    if st >= 3:
        o += ring(4, .56, .345, lambda p, a: ball(p, .055, "gold", seg=10), pi / 4)
    return o


def tower(name, st):
    """st: 1,2,3,4(A),5(B)。回傳 (主體零件, 額外節點 dict, crew 位置)"""
    ac = ACC[name][0 if st <= 3 else st - 3]
    L = min(st, 3)
    ext, H = {}, .55 + .17 * L
    if name == "archer":
        if st == 5:
            H += .4
        o = plinth(L)
        if L == 1:
            o += ring(4, .38, .52, lambda p, a: rod((p[0] * 1.15, p[1] * 1.15, .2), (p[0] * .95, p[1] * .95, H), .05, .045, "wood"), pi / 4)
            o += [rod((-.4, -.36, .28), (.34, -.34, .62), .028, .028, "wood_d"), rod((.4, .36, .28), (-.34, .34, .62), .028, .028, "wood_d")]
        else:
            o += [cyl((0, 0, .2 + (H - .2) / 2), .43, .36, H - .2, "stone_w" if L == 2 else "stone_w", v=12, b=.05), tor((0, 0, .32), .43, .03, "stone_d"),
                  box((0, -.4, .37), (.18, .06, .3), "wood_d"), box((0, -.385, H - .16), (.07, .05, .16), "black")]
            o += ring(6, .4, .5, lambda p, a: box(p, (.05, .12, .06), "stone", (0, 0, a)), .3)
        o += [cyl((0, 0, H), .46, .5, .09, "wood_l" if L < 3 else "wood", v=12), tor((0, 0, H + .02), .5, .03, "wood_d" if L < 3 else "gold", a=24)]
        o += battlement(.46, H + .1, "wood" if L == 1 else "stone_w", 10 if L > 1 else 8, (.07, .16, .15))
        o += flag(.0, .47, H, .75 if L < 3 else .95, ac)
        if L >= 2:
            o += banner(0, .41, H - .24, ac) + banner(pi, .41, H - .24, ac)
        if st == 4:
            t = []
            for s in (-1, 1):
                t += [box((s * .34, -.2, H + .22), (.09, .46, .08), "wood_d"), rod((s * .34 - .2, -.34, H + .24), (s * .34, -.44, H + .24), .022, .03, "gold"), rod((s * .34 + .2, -.34, H + .24), (s * .34, -.44, H + .24), .022, .03, "gold"),
                      cone((s * .34, -.5, H + .26), .035, .12, "silver", (pi / 2, 0, 0), 6)]
            ext["guns"] = (t, (0, 0, H))
        if st == 5:
            o += ring(4, .36, H - .5, lambda p, a: box(p, (.12, .12, .8), "blue_d", (0, 0, a), .12), pi / 4) + [tor((0, 0, H - .1), .45, .035, "gold")]
        return o, ext, (0, 0, H + .05)
    if name == "mage":
        o = plinth(L, "slate", "purple_d")
        o += [cyl((0, 0, .2 + (H - .2) / 2), .42, .29, H - .2, "stone_w" if L < 3 else "white", v=10, b=.05), tor((0, 0, .3), .42, .035, ac), cyl((0, 0, H), .36, .47, .12, ac, v=10), tor((0, 0, H + .05), .47, .028, "gold")]
        o += ring(3 if L < 3 else 5, .39, .52, lambda p, a: cyl(p, .06, .06, .04, "g_purple" if st < 5 else "g_green", (0, pi / 2, a), 12), -pi / 2)
        n = 2 + L
        for i in range(n):
            a = pi / 2 + (i - (n - 1) / 2) * (.75 if L < 3 else .62)
            x, y = math.cos(a), math.sin(a)
            o += [rod((x * .42, y * .42, H), (x * .56, y * .56, H + .34), .05, .035, "gold" if L >= 3 else ac), cone((x * .5, y * .5, H + .47), .036, .28, "gold" if L >= 3 else ac, (-y * .5 * -1, -x * .5, 0), 8)]
        fl = [gem((.44, .26, H + .75), .075 + .012 * L, .24 + .03 * L, "g_purple" if st < 5 else "g_green")]
        if L >= 2:
            fl.append(gem((-.44, .26, H + .75), .075, .24, "g_purple" if st < 5 else "g_green"))
        ext["float"] = (fl, (0, 0, H))
        if L >= 3:
            sp = [tor((0, 0, H + .22), .66, .018, "gold", a=40)] + ring(6 if st == 4 else 4, .66, H + .22, lambda p, a: gem(p, .05, .15, "g_purple" if st == 3 else "g_cyan" if st == 4 else "g_green"))
            ext["spin"] = (sp, (0, 0, H))
        return o, ext, (0, 0, H + .06)
    if name == "mortar":
        H = .3 + .08 * L
        m = "stone" if L < 3 else "iron"
        o = plinth(L, "stone_w" if L > 1 else "stone")
        o += [cyl((0, 0, .2 + (H - .2) / 2), .58, .54, H - .16, m, v=8, b=.12)] + ring(8, .55, H + .06, lambda p, a: box(p, (.13, .3, .16), "stone_w" if L < 3 else "iron_d", (0, 0, a), .16), pi / 8)
        o += [tor((0, 0, H - .08), .57, .03, ac if L < 3 else "gold", a=8)]
        R = .16 + .025 * L
        T = [box((0, .02, H + .14), (.44, .42, .12), "wood_d"), cyl((-.2, .02, H + .28), .1, .1, .07, "iron_d", (0, pi / 2, 0)), cyl((.2, .02, H + .28), .1, .1, .07, "iron_d", (0, pi / 2, 0))]
        if st == 5:
            B = [cyl((x, -.12 - .1, H + .46 + z), .085, .1, .5, "iron", (pi / 3.4, 0, 0)) for x, z in ((-.1, 0), (.1, 0), (-.1, .17), (.1, .17))] + [box((0, -.02, H + .42), (.44, .2, .4), "yellow", (pi / 3.4, 0, 0))]
        else:
            B = [cyl((0, -.1, H + .42), R, R * 1.15, .56, "iron_d" if L < 3 else "bot_dark", (pi / 3.4, 0, 0), 20), tor((0, -.33, H + .6), R * 1.15, .035, "gold" if L >= 2 else "iron", (pi / 3.4, 0, 0)),
                 ball((0, .12, H + .26), R * 1.02, "iron_d"), cyl((0, -.345, H + .612), R * .85, R * .85, .02, "black" if st != 4 else "g_lava", (pi / 3.4, 0, 0))]
            if L >= 2:
                B.append(tor((0, -.08, H + .4), R * 1.1, .03, ac, (pi / 3.4, 0, 0)))
        ext["barrel"] = (T + B, (0, 0, H + .1))
        o += [ball((.42, .3, H + .15), .085, "iron_d"), ball((.3, .42, H + .15), .085, "iron_d"), ball((.38, .38, H + .27), .085, "iron_d")] if L > 1 else [ball((.4, .32, H + .15), .085, "iron_d")]
        if L >= 3:
            o += ring(4, .58, H - .06, lambda p, a: bone(p, .3, "white", (0, 0, a + pi / 2)), 0) + flag(0, .6, H, .8, ac)
        return o, ext, (-.42, .16, H + .02)
    if name == "frost":
        o = plinth(L, "stone_w", "slate")
        w = "white" if L > 1 else "stone_w"
        o += [cyl((0, 0, .2 + (H - .2) / 2), .38, .32, H - .2, w, v=8, b=.06), cyl((0, 0, H), .35, .48, .1, "blue" if st != 4 else "ice_d", v=8), tor((0, 0, H + .045), .48, .028, "silver", a=8)]
        o += ring(4 + 2 * L, .47, .24, lambda p, a: gem((p[0], p[1], .28 + .05 * L), .07 + .01 * L, .34 + .07 * L, "ice" if L < 3 else "ice_d", (math.sin(a) * -.25, math.cos(a) * .25, 0)), .2)
        o += ring(8, .45, H - .1, lambda p, a: cone((p[0], p[1], H - .13 - .03 * math.sin(a * 3)), .028, .2, "ice", (pi, 0, 0), 6))
        if L >= 2:
            o += [gem((0, .42, H + .28), .1, .62, "ice_d"), gem((.2, .38, H + .2), .07, .42, "ice", (0, .3, 0)), gem((-.2, .38, H + .2), .07, .42, "ice", (0, -.3, 0))]
        if L >= 3:
            sp = ring(6, .68, H + .1, lambda p, a: gem(p, .045, .22, "g_cyan", (0, 0, a))) + ([tor((0, 0, H + .1), .68, .012, "g_cyan", a=40)] if st == 4 else [])
            ext["spin"] = (sp, (0, 0, H))
        if st == 5:
            ext["float"] = ([gem((0, .3, H + 1.05), .14, .75, "g_cyan"), tor((0, .3, H + 1.02), .2, .02, "silver")], (0, .3, H + 1))
        return o, ext, (0, -.02, H + .05)
    if name == "thunder":
        H = .34 + .1 * L
        o = plinth(L, "stone", "iron_d")
        o += [cyl((0, 0, .2 + (H - .2) / 2), .5, .46, H - .18, "wood" if L < 2 else "bot_dark", v=10, b=.1), tor((0, 0, H - .04), .48, .035, "copper"), box((0, -.46, H - .16), (.2, .06, .14), "iron_d"), ball((0, -.5, H - .15), .035, "g_amber")]
        o += [rod((s * .3, -.12, H), (s * .3, -.12, H + .42), .035, .03, "wood_d" if L < 3 else "gold") for s in (-1, 1)]
        W = [tor((s * .16, -.12, H + .42), .37, .025, "copper" if L < 3 else "gold", (0, pi / 2, 0), 28) for s in (-1, 1)]
        for i in range(14):
            a = 2 * pi * i / 14
            W.append(rod((-.17, -.12 + .37 * math.cos(a), H + .42 + .37 * math.sin(a)), (.17, -.12 + .37 * math.cos(a), H + .42 + .37 * math.sin(a)), .015, .015, "wood_l", 6))
        ext["wheel"] = (W, (0, -.12, H + .42))
        T = H + .62 + .14 * L
        n = 1 if L == 1 else 2 if st < 4 else 3
        for i in range(n):
            x = (i - (n - 1) / 2) * .42
            y, tt = .34, T + (.16 if n == 3 and i == 1 else 0)
            o += [cyl((x, y, (H + tt) / 2), .055, .045, tt - H, "iron", b=0)] + [tor((x, y, H + .12 + k * .085), .085, .022, "copper") for k in range(int((tt - H - .15) / .085))]
            o += [tor((x, y, tt), .11, .035, "gold" if L >= 3 else "iron"), ball((x, y, tt + .06), .085, "g_cyan" if st < 4 else "g_purple" if st == 4 else "g_red")]
        if st == 5:
            ext["guns"] = ([box((s * .4, -.28, H + .3), (.07, .75, .13), "bot_red") for s in (-1, 1)] + [box((s * .33, -.3, H + .3), (.03, .7, .05), "g_red") for s in (-1, 1)], (0, 0, H))
        if L >= 3:
            o += ring(4, .5, H - .04, lambda p, a: cyl(p, .07, .07, .05, "gold", (0, pi / 2, a), 12), pi / 4)
        return o, ext, (0, -.12, H + .1)
    H = .24 + .05 * L
    o = plinth(L, "wood_l", "wood_d")
    o += [cyl((0, 0, .24), .54, .54, .08, "wood_d", v=12), cyl((0, 0, .28), .49, .49, .05, "bark", v=12)]
    hut = "cream" if L < 3 else "white"
    o += [box((.0, .22, H + .24), (.5, .34, .42), hut), box((0, .045, H + .17), (.17, .03, .28), "wood_d"), ball((.05, .025, H + .17), .017, "gold", seg=8), box((-.19, .05, H + .27), (.12, .02, .12), "g_warm"), box((.19, .05, H + .27), (.12, .02, .12), "g_warm")]
    for s in (-1, 1):
        o.append(box((s * .15, .22, H + .53), (.42, .46, .06), ac if L > 1 else "red", (0, s * .72, 0), .2))
    for i in range(3 + L * 2):
        a = pi + .35 + (pi - .7) * i / (2 + L * 2)
        x, y = math.cos(a) * .42, math.sin(a) * .42
        o += [cone((x, y, .34), .05, .1, "carrot", (pi, 0, 0), 8), cone((x, y, .42), .05, .13, "leaf", v=6)]
    if L >= 2:
        o += [cyl((.42, .06, .42), .09, .08, .2, "wood"), ball((.42, .06, .52), (.085, .085, .05), "carrot")] + flag(-.33, .3, H + .4, .5, ac)
    if L >= 3:
        o += [box((-.4, .02, .42), (.2, .16, .14), "wood_d"), ball((-.4, .02, .5), (.085, .065, .04), "gold")]
    if st == 4:
        ext["float"] = ([cone((0, .22, H + 1.12), .13, .42, "gold", (pi, 0, 0)), cone((0, .22, H + 1.4), .1, .2, "leaf", v=7)], (0, .22, H + 1.1))
    if st == 5:
        o += [cyl((s * .43, -.12, .44), .14, .14, .2, "red", v=16) for s in (-1, 1)] + [cyl((s * .43, -.12, .55), .13, .13, .02, "cream") for s in (-1, 1)] + [tor((s * .43, -.12, .54), .14, .016, "gold") for s in (-1, 1)]
        o += [cone((0, .4, H + .95), .17, .4, "gold", (pi / 2 + .6, 0, 0), 18, .04)]
    return o, ext, (0, -.2, H + .03)


for name in sys.argv[sys.argv.index("--") + 1:]:
    reset()
    for st in range(1, 6):
        o, ext, crew = tower(name, st)
        root = part(f"L{st}", o)
        for k, (os_, pv) in ext.items():
            part(f"{k}_{st}", os_, pv, root)
        bpy.ops.object.empty_add(location=crew)
        e = bpy.context.object
        e.name = f"crew_{st}"
        e.parent = root
    export(f"t_{name}.glb")

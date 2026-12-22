import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *  # noqa: E402,F403

KINDS = {
    "shiba": ("e08a3c", "fff1dc"), "cat": ("f0a04b", "fff3e0"), "bulldog": ("c9a27c", "fff4e6"), "poodle": ("fdf6f0", "ffffff"),
    "hamster": ("e8b06a", "fff6e6"), "rabbit": ("f1e6e6", "ffffff"), "corgi": ("d9853f", "fffaf0"),
}


def critter(fn, kind, outfit):
    reset()
    main, pale = (lin(c) for c in KINDS[kind])
    pink = lin("f7a9a9")
    stripe = lin("c46f22")
    # 正面朝 -Y
    body = [((0, 0, .25), (.19, .165, .21), (0, 0, 0)), ((0, 0, .4), (.14, .125, .13), (0, 0, 0))]
    for s in (-1, 1):
        body.append(((s * .1, -.06, .06), (.085, .125, .065), (0, 0, 0)))
    root = part("body", [coat(body, lambda p: mix(main, pale, max(ell(p, (0, -.16, .27), (.13, .12, .19)), 1 - ss(.08, .13, p.z))))], (0, 0, 0))

    head = [((0, 0, .68), (.275, .245, .235), (0, 0, 0)), ((-.13, -.09, .61), (.14, .14, .12), (0, 0, 0)), ((.13, -.09, .61), (.14, .14, .12), (0, 0, 0))]
    mz = .1 if kind in ("bulldog", "shiba", "corgi", "poodle") else .06
    head.append(((0, -.2 - mz * .3, .6), (.105, .075 + mz * .35, .075), (0, 0, 0)))
    cones = []
    if kind in ("shiba", "cat", "corgi"):
        h, w = (.3, .12) if kind == "corgi" else (.24, .115)
        for s in (-1, 1):
            cones.append(((s * .165, .02, .9), w, .025, h, (.05, s * .3, 0)))
    if kind == "hamster":
        head += [((s * .2, .02, .88), (.085, .05, .085), (0, 0, 0)) for s in (-1, 1)] + [((s * .2, -.1, .58), (.13, .12, .12), (0, 0, 0)) for s in (-1, 1)]
    if kind == "rabbit":
        head += [((s * .1, .04, 1.08), (.065, .045, .23), (0, s * .16, 0)) for s in (-1, 1)]
    if kind == "bulldog":
        head += [((s * .21, .02, .86), (.09, .05, .06), (0, s * .7, 0)) for s in (-1, 1)] + [((s * .075, -.25, .57), (.075, .06, .07), (0, 0, 0)) for s in (-1, 1)]
    if kind == "poodle":
        head += [((0, .02, .95), (.17, .16, .13), (0, 0, 0)), ((.1, .04, .9), (.12, .12, .1), (0, 0, 0)), ((-.1, .04, .9), (.12, .12, .1), (0, 0, 0))]
        for s in (-1, 1):
            head += [((s * .29, .03, .72), (.09, .1, .1), (0, 0, 0)), ((s * .31, .03, .6), (.1, .11, .11), (0, 0, 0))]

    def hc(p):
        w = max(ell(p, (0, -.24, .57), (.16, .17, .12)), *[ell(p, (s * .15, -.17, .58), (.12, .14, .1)) for s in (-1, 1)])
        if kind in ("shiba", "corgi"):
            w = max(w, *[ell(p, (s * .1, -.2, .815), (.045, .09, .028)) for s in (-1, 1)])
        if kind == "corgi":
            w = max(w, ell(p, (0, -.2, .78), (.045, .14, .2)))
        c = mix(main, pale, w)
        if kind == "cat":
            k = max(ell(p, (x, -.1, .9), (.022, .16, .09)) for x in (-.075, 0, .075))
            k = max(k, *[ell(p, (s * .27, -.04, z), (.07, .1, .018)) for s in (-1, 1) for z in (.64, .7)])
            c = mix(c, stripe, k * .85)
        if kind == "bulldog":
            c = mix(c, lin("8a6242"), ell(p, (.13, -.18, .72), (.11, .12, .11)) * .8)
        if kind in ("shiba", "cat", "corgi"):
            c = mix(c, pink, max(ell(p, (s * .165, -.075, .9), (.05, .05, .08)) for s in (-1, 1)))
        if kind == "rabbit":
            c = mix(c, pink, max(ell(p, (s * .115, -.02, 1.1), (.032, .04, .16)) for s in (-1, 1)))
        return c
    hd = coat(head, hc, .021, 7, cones)
    f = [hd]
    inv = hd.matrix_world.inverted()

    def front(x, z):
        ok, l, n, _ = hd.ray_cast(inv @ Vector((x, -2, z)), Vector((0, 1, 0)))
        return l if ok else Vector((x, -.2, z))
    for s in (-1, 1):
        q = front(s * .112, .69)
        f += [ball((q.x, q.y + .012, q.z), (.043, .026, .054), "black"), ball((q.x - .012, q.y - .012, q.z + .02), (.015, .007, .018), "white", seg=8),
              ball((q.x + .013, q.y - .011, q.z - .018), (.007, .004, .008), "white", seg=8)]
        b = front(s * .19, .6)
        f.append(ball((b.x, b.y + .006, b.z), (.035, .012, .022), "blush", seg=10))
    q = front(0, .635)
    f.append(ball((0, q.y + .002, .635), (.032, .02, .022), "pink" if kind in ("cat", "rabbit", "hamster") else "black", seg=10))
    pts = [front(x, z) for x, z in ((-.045, .585), (-.022, .572), (0, .59), (.022, .572), (.045, .585))]
    f += [rod(tuple(a), tuple(b), .005, .005, "black", 6) for a, b in zip(pts, pts[1:])]
    if kind in ("rabbit", "hamster"):
        f.append(box((0, front(0, .56).y - .004, .562), (.035, .012, .03), "white"))

    b, ar, al = [], [], []
    ap = lambda p: mix(main, pale, 1 - ss(.2, .25, p.z))
    for s, lst in ((1, al), (-1, ar)):
        lst.append(coat([((s * .19, -.03, .34), (.055, .055, .1), (0, s * -.35, 0)), ((s * .23, -.08, .23), (.062, .062, .062), (0, 0, 0))], ap, .02, 4))
    tail = []
    if kind in ("shiba", "corgi", "cat"):
        n = 4 if kind == "corgi" else 9
        for i in range(n):
            t = i / 8
            a = t * (4.2 if kind == "shiba" else 2.2)
            R = .1 if kind == "shiba" else .17
            tail.append(((0, .17 + R * math.sin(a) * .8, .2 + R * (1 - math.cos(a)) + t * .06), (.05 if kind != "cat" else .036,) * 3, (0, 0, 0)))
    else:
        tail.append(((0, .19, .18), (.065, .065, .065), (0, 0, 0)))

    if outfit == "archer":
        b += [cyl((0, 0, .3), .215, .16, .22, "green"), cyl((0, 0, .215), .22, .22, .045, "wood_d"), box((0, -.215, .215), (.06, .03, .055), "gold")]
        b += [cyl((.08, .19, .42), .055, .055, .3, "wood", (.15, .5, 0), 10)] + [rod((.14 + i * .03, .2, .55), (.19 + i * .03, .21, .66), .008, .008, "red", 6) for i in range(3)]
        f += [cone((0, .04, .93), .22, .2, "green", (-.25, 0, 0)), tor((0, .02, .85), .215, .022, "green_d", (-.2, 0, 0)), rod((.13, .02, .92), (.24, .08, 1.08), .018, .004, "red", 6)]
        arc = [(.27, -.16 - .12 * math.cos(a), .27 + .27 * math.sin(a)) for a in [(-1.25 + 2.5 * i / 10) for i in range(11)]]
        al += [rod(p, q, .016, .016, "wood_d", 8) for p, q in zip(arc, arc[1:])] + [rod(arc[0], arc[-1], .004, .004, "white", 5)]
    if outfit in ("mage", "wizard"):
        c, d, g = ("purple", "purple_d", "g_purple") if outfit == "mage" else ("blue", "blue_d", "g_cyan")
        b += [cyl((0, 0, .24), .24, .15, .36, c), tor((0, 0, .08), .225, .022, "gold"), box((0, -.17, .4), (.09, .03, .06), "gold")]
        f += [cyl((0, .02, .865), .36, .34, .03, d, (-.12, 0, 0), 28), cone((0, .05, 1.06), .21, .38, d, (-.18, 0, 0), 24, .05), ball((0, .12, 1.26), (.06, .07, .08), d, (-.9, 0, 0)),
              tor((0, .03, .895), .2, .025, "gold", (-.12, 0, 0)), gem((0, -.19, .93), .035, .09, g)]
        ar += [rod((-.26, -.14, .0), (-.26, -.14, .66), .017, .02, "wood_d"), tor((-.26, -.14, .74), .07, .015, "gold", (pi / 2, 0, 0)), ball((-.26, -.14, .74), .045, g)]
    if outfit == "gunner":
        b += [cyl((0, 0, .27), .215, .17, .24, "red_d"), box((0, -.17, .29), (.05, .06, .28), "wood_d"), tor((0, 0, .19), .215, .025, "wood_d")]
        f += [ball((0, .03, .8), (.285, .255, .17), "iron"), tor((0, .02, .8), .275, .022, "iron_d", (-.1, 0, 0)), box((0, -.24, .845), (.3, .03, .05), "wood_d")]
        f += [cyl((s * .085, -.25, .86), .065, .065, .05, "gold", (pi / 2, 0, 0)) for s in (-1, 1)] + [cyl((s * .085, -.275, .86), .048, .048, .02, "g_cyan", (pi / 2, 0, 0)) for s in (-1, 1)]
    if outfit == "frost":
        b += [tor((0, 0, .44), .15, .055, "blue"), box((.1, -.17, .3), (.07, .035, .2), "blue", (0, .1, 0))]
        f += [tor((0, .01, .93), .19, .022, "silver")] + [gem((.19 * math.sin(a), .01 - .19 * math.cos(a), .97), .035, .15 if i else .22, "ice_d") for i, a in enumerate((0, .75, -.75, 1.5, -1.5))]
        ar += [rod((-.26, -.14, .08), (-.26, -.14, .56), .016, .016, "silver"), gem((-.26, -.14, .66), .06, .24, "g_cyan")]
    if outfit == "spark":
        b += [cyl((0, 0, .24), .205, .175, .2, "blue_d"), box((0, -.18, .29), (.16, .03, .12), "blue_d")]
        f += [tor((0, 0, .82), .255, .025, "wood_d", (-.25, 0, 0))] + [cyl((s * .085, -.24, .85), .07, .07, .05, "copper", (pi / 2 - .3, 0, 0)) for s in (-1, 1)] + [cyl((s * .085, -.265, .855), .05, .05, .02, "g_amber", (pi / 2 - .3, 0, 0)) for s in (-1, 1)]
    if outfit == "farmer":
        b += [cyl((0, 0, .24), .21, .165, .24, "green"), box((0, -.175, .27), (.17, .03, .2), "cream")]
        f += [cyl((0, .03, .89), .33, .33, .025, "yellow", v=28), cyl((0, .03, .95), .18, .15, .12, "yellow"), tor((0, .03, .915), .18, .022, "red")]
        ar += [cone((-.26, -.16, .28), .05, .2, "carrot", (pi, 0, 0)), cone((-.26, -.16, .43), .04, .12, "leaf")]
    if outfit in ("knight", "guard"):
        m = "silver" if outfit == "knight" else "iron"
        b += [cyl((0, 0, .3), .215, .18, .2, m), tor((0, 0, .2), .215, .025, "gold"), bone((0, -.205, .3), .15, "gold")]
        b += [ball((s * .19, -.01, .42), (.085, .09, .07), m) for s in (-1, 1)]
        cape = box((0, .2, .27), (.36, .025, .4), "red" if outfit == "knight" else "blue", (.18, 0, 0))
        b.append(cape)
        f += [tor((0, .01, .82), .262, .03, m, (-.12, 0, 0))]
        if outfit == "knight":
            f += [ball((0, .03, .84), (.265, .24, .13), m), box((0, .03, .97), (.04, .3, .09), "gold")] + [ball((0, .06 + i * .055, 1.06 - i * .035), (.04, .06, .085 - i * .005), "red") for i in range(5)]
        ar += [rod((-.25, -.16, .16), (-.25, -.16, .3), .02, .02, "wood_d"), box((-.25, -.16, .31), (.16, .04, .035), "gold"), box((-.25, -.16, .55), (.07, .022, .44), "silver"), cone((-.25, -.16, .81), .035, .1, "silver", v=4)]
        al += [cyl((.27, -.15, .29), .17, .17, .04, "red" if outfit == "knight" else "blue", (pi / 2, 0, .35), 20), tor((.27, -.155, .29), .17, .02, "gold", (pi / 2, 0, .35)), bone((.262, -.18, .29), .17, "gold", (0, 0, .35))]
    if b:
        part("suit", b, (0, 0, 0), root)
    h = part("head", f, (0, 0, .48), root)
    part("armL", al, (.15, 0, .42), root)
    part("armR", ar, (-.15, 0, .42), root)
    part("tail", [coat(tail, lambda p: mix(main, pale, .3 if kind != "poodle" else 1), .018, 3)], (0, .14, .2), root)
    export(fn)


for a in sys.argv[sys.argv.index("--") + 1:]:
    critter(f"c_{a.split(':')[1]}.glb", *a.split(":"))

# Régénère la carte Conteneur dans public/data/maps/conteneur_regen.json (la carte publiée, conteneur.json, est figée) : 100 x 100 m, conteneurs (fermés et ouverts), décor destructible,
# souterrain (couloir + salle) accessible par 2 escaliers et une trappe, points d'apparition et d'objets.
# Lancer : python tools/gen_map.py
import json, random, os

random.seed(7)
HALF = 50
CH, CW = 2.59, 2.44
occupied = []  # rectangles occupés en surface (x0, z0, x1, z1)

def free(x0, z0, x1, z1, margin=1.5):
    if x0 < -HALF + 2 or x1 > HALF - 2 or z0 < -HALF + 2 or z1 > HALF - 2: return False
    for a in occupied:
        if x0 - margin < a[2] and x1 + margin > a[0] and z0 - margin < a[3] and z1 + margin > a[1]: return False
    return True

def occupy(x0, z0, x1, z1): occupied.append((x0, z0, x1, z1))

boxes, decor = [], []
def box(x0, y0, z0, x1, y1, z1, look="concrete", mat="concrete", climbable=False, color=None):
    b = {"min": [round(x0, 3), round(y0, 3), round(z0, 3)], "max": [round(x1, 3), round(y1, 3), round(z1, 3)], "mat": mat, "look": look, "climbable": climbable}
    if color: b["color"] = color
    boxes.append(b)

# ---------------- Souterrain ----------------
FLOOR, CEIL_B = -4.0, -0.6
holes = [[-38, -2, -30, 2], [30, -2, 38, 2], [-1.2, -1.2, 1.2, 1.2]]
for h in holes: occupy(h[0] - 2, h[1] - 2, h[2] + 2, h[3] + 2)
occupy(-30, -3, 30, 3)  # éviter de poser des objets juste au-dessus des escaliers (lisibilité)
box(-38.3, -4.4, -6.3, 38.3, FLOOR, 6.3, look="tunnelFloor")                         # sol du souterrain
# plafond (dalle sous le sol) : couloirs + salle avec trappe au centre
for (x0, z0, x1, z1) in [(-30, -2, -6, 2), (6, -2, 30, 2), (-6, -6, 6, -1.2), (-6, 1.2, 6, 6), (-6, -1.2, -1.2, 1.2), (1.2, -1.2, 6, 1.2)]:
    box(x0, CEIL_B, z0, x1, -0.02, z1, look="tunnelCeil")
# murs des couloirs
for (x0, x1) in [(-30, -6), (6, 30)]:
    box(x0, FLOOR, 2, x1, -0.02, 2.3, look="tunnelWall"); box(x0, FLOOR, -2.3, x1, -0.02, -2, look="tunnelWall")
# murs de la salle (ouvertures vers les couloirs)
box(-6.3, FLOOR, 6, 6.3, -0.02, 6.3, look="tunnelWall"); box(-6.3, FLOOR, -6.3, 6.3, -0.02, -6)
for x0, x1 in [(-6.3, -6), (6, 6.3)]:
    box(x0, FLOOR, -6, x1, -0.02, -2, look="tunnelWall"); box(x0, FLOOR, 2, x1, -0.02, 6, look="tunnelWall")
# escaliers (marches de 0,31 m : le joueur monte et descend tout seul)
N = 13; step = 4.0 / N
for side in (-1, 1):
    top_x = 38 * side
    for i in range(N):
        a, b = top_x - side * i * (8 / N), top_x - side * (i + 1) * (8 / N)
        box(min(a, b), -4.4, -2, max(a, b), -step * (i + 1), 2, look="stairs")
    box(min(30 * side, 38 * side), FLOOR, 2, max(30 * side, 38 * side), 0, 2.3, look="tunnelWall")
    box(min(30 * side, 38 * side), FLOOR, -2.3, max(30 * side, 38 * side), 0, -2, look="tunnelWall")
    # garde-corps en surface le long de la trémie
    box(min(30 * side, 38 * side), 0, 2.05, max(30 * side, 38 * side), 1.0, 2.35, look="concrete", climbable=True)
    box(min(30 * side, 38 * side), 0, -2.35, max(30 * side, 38 * side), 1.0, -2.05, look="concrete", climbable=True)
# néons au plafond (décor, sans collision)
for x in range(-27, 28, 6):
    if abs(x) < 6: continue
    decor.append({"look": "light", "min": [x - 0.8, -0.68, -0.08], "max": [x + 0.8, -0.6, 0.08]})
for x, z in [(-3, -3), (3, -3), (-3, 3), (3, 3)]:
    decor.append({"look": "light", "min": [x - 0.6, -0.68, z - 0.08], "max": [x + 0.6, -0.6, z + 0.08]})

# ---------------- Conteneurs fermés ----------------
old = [[-8, -6, True, True, 0], [-8, -6, False, True, 1, "9c2f24"], [6, -12, True, False, 0], [12, 4, False, True, 0],
       [12, 4, False, True, 1], [-16, 10, True, False, 0], [-3, 14, False, False, 0], [2, 2, False, True, 0],
       [20, -18, True, True, 0], [20, -15.5, True, True, 0], [20, -16.75, True, True, 1, "2e6b45"], [-20, -20, False, False, 0],
       [-22, 22, True, True, 0], [22, 20, False, False, 0], [22, 20, False, False, 1], [22, 20, False, False, 2, "b5762a"],
       [-24, -4, False, False, 0], [8, 22, True, True, 0], [-12, 24, False, True, 0]]
containers = []
def rect_of(x, z, long, ax):
    l = 12.19 if long else 6.06; sx, sz = (l, CW) if ax else (CW, l)
    return (x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2)
placed_base = {}
for c in old:
    x, z = round(c[0] * 1.7, 2), round(c[1] * 1.7, 2)
    if c[4] > 0:
        # empilé sur le conteneur de base placé au même endroit d'origine
        key = (c[0], c[1])
        if key in placed_base: bx, bz = placed_base[key]; containers.append([bx, bz, c[2], c[3], c[4]] + c[5:]); continue
        continue
    r = rect_of(x, z, c[2], c[3])
    if not free(*r, margin=1.2):
        continue
    occupy(*r); placed_base[(c[0], c[1])] = (x, z); containers.append([x, z, c[2], c[3], 0] + c[5:])
# compléter avec d'autres conteneurs
tries = 0
while len([c for c in containers if c[4] == 0]) < 30 and tries < 2000:
    tries += 1
    long, ax = random.random() < 0.5, random.random() < 0.5
    x, z = round(random.uniform(-44, 44), 1), round(random.uniform(-44, 44), 1)
    r = rect_of(x, z, long, ax)
    if not free(*r, margin=2.5): continue
    occupy(*r); containers.append([x, z, long, ax, 0])
    if random.random() < 0.25: containers.append([x, z, long, ax, 1])

# ---------------- Conteneurs ouverts (on peut entrer) ----------------
open_containers = []
COL = ["2f5f8a", "9c2f24", "2e6b45", "b5762a", "6d6f73"]
tries = 0
while len(open_containers) < 7 and tries < 2000:
    tries += 1
    long, ax = random.random() < 0.6, random.random() < 0.5
    x, z = round(random.uniform(-42, 42), 1), round(random.uniform(-42, 42), 1)
    r = rect_of(x, z, long, ax)
    if not free(*r, margin=3): continue
    occupy(*r)
    door = random.choice([-1, 1]); col = random.choice(COL); t = 0.1
    x0, z0, x1, z1 = r
    box(x0, CH - t, z0, x1, CH, z1, look="containerRoof", mat="metal", climbable=True, color=col)              # toit
    if ax:
        box(x0, 0, z0, x1, CH - t, z0 + t, look="container", mat="metal", climbable=True, color=col)
        box(x0, 0, z1 - t, x1, CH - t, z1, look="container", mat="metal", climbable=True, color=col)
        bx = x0 if door > 0 else x1 - t                                                                    # fond fermé
        box(bx, 0, z0 + t, bx + t, CH - t, z1 - t, look="container", mat="metal", climbable=True, color=col)
    else:
        box(x0, 0, z0, x0 + t, CH - t, z1, look="container", mat="metal", climbable=True, color=col)
        box(x1 - t, 0, z0, x1, CH - t, z1, look="container", mat="metal", climbable=True, color=col)
        bz = z0 if door > 0 else z1 - t
        box(x0 + t, 0, bz, x1 - t, CH - t, bz + t, look="container", mat="metal", climbable=True, color=col)
    open_containers.append({"x": x, "z": z, "long": long, "alongX": ax, "door": door})

# ---------------- Décor destructible ----------------
def place(w, d, margin=1.5, tries=500):
    for _ in range(tries):
        x, z = round(random.uniform(-45, 45), 1), round(random.uniform(-45, 45), 1)
        r = (x - w / 2, z - d / 2, x + w / 2, z + d / 2)
        if free(*r, margin=margin): occupy(*r); return x, z
    return None
crates, n = [], 0
for i in range(14):
    p = place(2.4, 1.2)
    if not p: continue
    x, z = p; n += 1; crates.append({"id": f"c{n}", "x": x - 0.6, "z": z, "lvl": 0})
    if random.random() < 0.5: n += 1; crates.append({"id": f"c{n}", "x": x + 0.6, "z": z, "lvl": 0})
    if random.random() < 0.3: n += 1; crates.append({"id": f"c{n}", "x": x, "z": z, "lvl": 1})
barriers = []
for i in range(9):
    ax = random.random() < 0.5; p = place(3.6 if ax else 0.7, 0.7 if ax else 3.6)
    if p: barriers.append({"id": f"b{i + 1}", "x": p[0], "z": p[1], "alongX": ax})
barrels = []
for i in range(10):
    p = place(0.6, 0.6, margin=2)
    if p: barrels.append({"id": f"g{i + 1}", "x": p[0], "z": p[1]})

# ---------------- Points d'apparition et d'objets ----------------
spawns = []
for _ in range(40):
    p = place(1.5, 1.5, margin=2.5, tries=300)
    if p: spawns.append([p[0], 0, p[1]])
    if len(spawns) >= 24: break
spots = []
for _ in range(80):
    p = place(0.8, 0.8, margin=1.2, tries=200)
    if p: spots.append([p[0], 0, p[1]])
    if len(spots) >= 36: break
spots += [[-24, FLOOR, 0], [-14, FLOOR, 0], [14, FLOOR, 0], [24, FLOOR, 0], [-4, FLOOR, 4], [4, FLOOR, -4]]   # souterrain
for oc in open_containers:
    spots.append([oc["x"], 0, oc["z"]])                                                                         # dans les conteneurs ouverts

out = {"half": HALF, "wall": {"height": 3.6, "thick": 1}, "containers": containers, "openContainers": open_containers,
       "crates": crates, "barriers": barriers, "barrels": barrels, "boxes": boxes, "decor": decor, "holes": holes,
       "spawns": spawns, "spots": spots}
# la carte officielle "Conteneur" est figée : ce script ne l'écrase plus
path = os.path.join(os.path.dirname(__file__), "..", "public", "data", "maps", "conteneur_regen.json")
json.dump(out, open(path, "w"), separators=(",", ":"))
print(f"carte : {len(containers)} conteneurs, {len(open_containers)} ouverts, {len(crates)} caisses, {len(barriers)} barrières, "
      f"{len(barrels)} bidons, {len(boxes)} boîtes statiques, {len(spawns)} spawns, {len(spots)} emplacements d'objets")

# -*- coding: utf-8 -*-
"""Extract pads and outlines from the local KiCad footprint library for /packages/.

Usage, from the repository root:
    python scripts/packages-kicad.py static/packages/assets/data.js static/packages/assets/kicad.js
    python scripts/packages-kicad.py static/packages/assets/data.js static/packages/assets/kicad.js --report

It reads every pair of id and kicad fields found in data.js (written as
id: 'x', kicad: 'Library:Footprint'), opens the matching .kicad_mod file and
writes a compact JS table with, for each package: the pads, the F.Fab bounding box
and the courtyard bounding box. Run it again after adding a package to data.js.

--report also prints, for each package, the size of the F.Fab outline, the extent
of the pads and the bounding box of the 3D model, to check the dimensions typed
in data.js against KiCad.

The KiCad install is found through the KICAD_SHARE environment variable
(default: C:/Program Files/KiCad/10.0/share/kicad).
"""
import json
import os
import re
import sys

KICAD = os.environ.get('KICAD_SHARE', r'C:\Program Files\KiCad\10.0\share\kicad')


def tokenize(text):
    out = []
    i, n = 0, len(text)
    while i < n:
        c = text[i]
        if c in '()':
            out.append(c)
            i += 1
        elif c == '"':
            j = i + 1
            buf = []
            while text[j] != '"':
                if text[j] == '\\':
                    j += 1
                buf.append(text[j])
                j += 1
            out.append(('s', ''.join(buf)))
            i = j + 1
        elif c.isspace():
            i += 1
        else:
            j = i
            while j < n and not text[j].isspace() and text[j] not in '()':
                j += 1
            out.append(text[i:j])
            i = j
    return out


def parse(text):
    toks = tokenize(text)
    pos = 0

    def node():
        nonlocal pos
        assert toks[pos] == '('
        pos += 1
        items = []
        while toks[pos] != ')':
            if toks[pos] == '(':
                items.append(node())
            else:
                t = toks[pos]
                items.append(t[1] if isinstance(t, tuple) else t)
                pos += 1
        pos += 1
        return items

    return node()


def child(n, name):
    for c in n:
        if isinstance(c, list) and c and c[0] == name:
            return c
    return None


def children(n, name):
    return [c for c in n if isinstance(c, list) and c and c[0] == name]


def nums(n):
    return [float(x) for x in n[1:] if not isinstance(x, list) and re.match(r'^-?[\d.]+(e-?\d+)?$', x)]


def r3(v):
    return round(v + 0.0, 4)


def layer_of(n):
    l = child(n, 'layer')
    return l[1] if l else None


def footprint(lib, name):
    path = os.path.join(KICAD, 'footprints', lib + '.pretty', name + '.kicad_mod')
    with open(path, encoding='utf-8') as f:
        root = parse(f.read())
    pads = []
    for p in children(root, 'pad'):
        num, kind, shape = p[1], p[2], p[3]
        at = nums(child(p, 'at'))
        size = nums(child(p, 'size'))
        layers = child(p, 'layers')[1:]
        if kind == 'smd' and not any(l in ('F.Cu', '*.Cu') for l in layers):
            continue  # paste-only helper pads
        tcode = {'smd': 's', 'thru_hole': 't', 'np_thru_hole': 'n', 'connect': 's'}.get(kind, 's')
        scode = {'rect': 'r', 'roundrect': 'rr', 'oval': 'o', 'circle': 'c', 'custom': 'r', 'trapezoid': 'r'}.get(shape, 'r')
        w, h = size[0], size[1]
        rot = at[2] if len(at) > 2 else 0
        if rot % 180 == 90:
            w, h = h, w
        rr = child(p, 'roundrect_rratio')
        dr = child(p, 'drill')
        dn = nums(dr) if dr else []
        row = [num, tcode, scode, r3(at[0]), r3(at[1]), r3(w), r3(h), r3(float(rr[1])) if rr else 0, r3(dn[0]) if dn else 0]
        while row and row[-1] == 0 and len(row) > 7:
            row.pop()
        pads.append(row)
        prim = child(p, 'primitives')
        if prim:
            for gp in children(prim, 'gr_poly'):
                pts = [[r3(at[0] + float(xy[1])), r3(at[1] + float(xy[2]))] for xy in children(child(gp, 'pts'), 'xy')]
                pads.append([num, tcode, 'p', r3(at[0]), r3(at[1]), 0, 0, 0, 0, pts])

    def bbox(layer):
        xs, ys = [], []
        for kind in ('fp_line', 'fp_rect', 'fp_poly', 'fp_circle', 'fp_arc'):
            for g in children(root, kind):
                if layer_of(g) != layer:
                    continue
                if kind == 'fp_poly':
                    for xy in children(child(g, 'pts'), 'xy'):
                        xs.append(float(xy[1])); ys.append(float(xy[2]))
                elif kind == 'fp_circle':
                    c = nums(child(g, 'center')); e = nums(child(g, 'end'))
                    r = ((c[0] - e[0]) ** 2 + (c[1] - e[1]) ** 2) ** .5
                    xs += [c[0] - r, c[0] + r]; ys += [c[1] - r, c[1] + r]
                else:
                    for key in ('start', 'mid', 'end'):
                        k = child(g, key)
                        if k:
                            v = nums(k); xs.append(v[0]); ys.append(v[1])
        if not xs:
            return None
        return [r3(min(xs)), r3(min(ys)), r3(max(xs)), r3(max(ys))]

    model = None
    m = child(root, 'model')
    if m:
        model = m[1]
    descr = child(root, 'descr')
    return {'pads': pads, 'fab': bbox('F.Fab'), 'crt': bbox('F.CrtYd'), 'model': model,
            'descr': descr[1] if descr else ''}


PT = re.compile(r"CARTESIAN_POINT\s*\(\s*'[^']*'\s*,\s*\(\s*([-\d.eE+]+)\s*,\s*([-\d.eE+]+)\s*,\s*([-\d.eE+]+)\s*\)")


def model_bbox(model):
    if not model:
        return None
    p = model.replace('${KICAD10_3DMODEL_DIR}', os.path.join(KICAD, '3dmodels'))
    p = re.sub(r'\$\{KICAD\d*_3DMODEL_DIR\}', lambda _: os.path.join(KICAD, '3dmodels'), p)
    p = os.path.splitext(p)[0] + '.step'
    if not os.path.exists(p):
        return None
    with open(p, encoding='utf-8', errors='replace') as f:
        pts = [(float(a), float(b), float(c)) for a, b, c in PT.findall(f.read())]
    if not pts:
        return None
    lo = [min(q[i] for q in pts) for i in range(3)]
    hi = [max(q[i] for q in pts) for i in range(3)]
    return [r3(v) for v in lo + hi]


def main():
    src, out = sys.argv[1], sys.argv[2]
    report = '--report' in sys.argv
    text = open(src, encoding='utf-8').read()
    pairs = re.findall(r"id:\s*'([^']+)',\s*kicad:\s*'([^':]+):([^']+)'", text)
    table = {}
    for pid, lib, name in pairs:
        try:
            fp = footprint(lib, name)
        except FileNotFoundError:
            print('MISSING', pid, lib, name)
            continue
        mb = model_bbox(fp['model'])
        entry = {'pads': fp['pads'], 'fab': fp['fab'], 'crt': fp['crt']}
        table[pid] = entry
        if report:
            fab = fp['fab']
            fabs = '%.2f x %.2f' % (fab[2] - fab[0], fab[3] - fab[1]) if fab else '-'
            ext = '%.2f x %.2f' % (max(p[3] + p[5] / 2 for p in fp['pads']) - min(p[3] - p[5] / 2 for p in fp['pads']),
                                   max(p[4] + p[6] / 2 for p in fp['pads']) - min(p[4] - p[6] / 2 for p in fp['pads']))
            ms = ('model x %.2f..%.2f y %.2f..%.2f z %.2f..%.2f' % (mb[0], mb[3], mb[1], mb[4], mb[2], mb[5])) if mb else 'no model'
            print('%-12s fab %-14s pads %3d ext %-14s %s' % (pid, fabs, len(fp['pads']), ext, ms))
    js = json.dumps(table, separators=(',', ':'), ensure_ascii=False)
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Pads, contours et hauteurs extraits de la librairie de footprints KiCad (CC BY-SA 4.0).\n'
                '   Fichier genere par scripts/packages-kicad.py : ne pas modifier a la main. */\n')
        f.write('(function () {\n  \'use strict\';\n  var P = window.PKG = window.PKG || {};\n  P.kicad = ' + js + ';\n})();\n')
    print('ok', len(table), 'packages,', os.path.getsize(out), 'bytes')


if __name__ == '__main__':
    main()

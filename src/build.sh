#!/bin/bash
# Concatenates the source parts into the single-page site at ../public/index.html
set -e
cd "$(dirname "$0")"
OUT=../public/index.html
{
cat shell_top.html
echo '<script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>'
echo '<script>'
grep -v "module.exports" physics.js
echo '</script>'
echo '<script>'
echo '{'
echo "'use strict';"
cat p1_world.js p2_render.js p2b_detail.js p3a_core.js p3b_boats.js p3c_cat.js p3d_ac75.js p3e_surf.js p3_wake.js p7_myth.js p8_monsters.js p9_harbour.js p4_game.js p5b_look.js p5_ui.js p6_life.js
echo '}'
echo '</script>'
echo '</body></html>'
} > "$OUT"
wc -c "$OUT"

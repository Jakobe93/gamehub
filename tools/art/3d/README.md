# 3D model sources

Originals of the models in `assets/runner3d/` (Dash Run's 3D view), before they were shrunk with
`gltf-transform optimize --compress quantize --texture-compress webp --texture-size 1024`.

All are by [Quaternius](https://quaternius.com), CC0 1.0 (public domain), taken from the
`trebeljahr/quaternius-showcase` mirror on GitHub. The prefix names the pack: `mm` Ultimate Modular Men,
`mech` Animated Mech Pack, `na` Ultimate Nature Pack, `pf` Platformer Game Kit, `d1` Modular Dungeons Pack,
`dg` Modular Dungeon Pack, `sv` Survival Pack, `cy` Cyberpunk Game Kit, `st` Modular Streets Pack.

The runner has no animation clips; it is posed in code (`js/games/dashrun-rig.js`). The stone golem, trains,
barriers and attack effects are built in code (`js/games/dashrun3d.js`).

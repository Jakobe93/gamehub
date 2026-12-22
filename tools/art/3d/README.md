# 3D model sources

Originals of the models in `assets/runner3d/` (Dash Run's 3D view), before they were shrunk with
`gltf-transform optimize --compress quantize --texture-compress webp --texture-size 1024`.

All are by [Quaternius](https://quaternius.com), CC0 1.0 (public domain), taken from the
`trebeljahr/quaternius-showcase` mirror on GitHub. The prefix names the pack: `mm` Ultimate Modular Men,
`mech` Animated Mech Pack, `na` Ultimate Nature Pack, `pf` Platformer Game Kit, `d1` Modular Dungeons Pack,
`dg` Modular Dungeon Pack, `sv` Survival Pack, `cy` Cyberpunk Game Kit, `st` Modular Streets Pack.

The runner has no animation clips; it is posed in code (`js/games/dashrun-rig.js`). Trains,
barriers and attack effects are built in code (`js/games/dashrun3d.js`).

`golem.blend` is our own: the temple golem, modelled, rigged and animated in Blender 5.3 by scripts kept inside the
file (Text editor: `golem_lib`, `golem_build`, `golem_finish`, `golem_rig`, `golem_anim`). Clips: Walk, Land, Slam
(hits on frame 16), Throw (lets go on frame 13), Call, Fall. Export the rig and mesh as .glb with all actions and the
material's vertex colours, then `gltf-transform optimize --compress quantize --join false --flatten false`.

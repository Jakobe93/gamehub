// Code-made animation for a rigged character that has no clips (the runner): each joint turns about an axis of the
// character's own frame (x across, y up, z forward), applied on top of its rest pose. Works with the Quaternius
// humanoid bone names.
export function makeRig(THREE, root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), bones = {};
  root.traverse(o => {
    if (!o.isBone) return;
    const pw = new THREE.Quaternion();
    if (o.parent) { const m = new THREE.Matrix4().multiplyMatrices(inv, o.parent.matrixWorld); m.decompose(new THREE.Vector3(), pw, new THREE.Vector3()); }
    bones[o.name.replace(/\W/g, '')] = { o, rest: o.quaternion.clone(), pw, pwi: pw.clone().invert() };
  });
  const q = new THREE.Quaternion(), e = new THREE.Euler(), tmp = new THREE.Quaternion();
  // turn a bone by euler angles given in the character's frame
  const set = (name, x = 0, y = 0, z = 0) => {
    const b = bones[name.replace(/\W/g, '')]; if (!b) return;
    e.set(x, y, z, 'XYZ'); q.setFromEuler(e);
    tmp.copy(b.pwi).multiply(q).multiply(b.pw).multiply(b.rest); b.o.quaternion.copy(tmp);
  };
  return { bones, set };
}

// One pose of the runner. ph: run phase (radians), mode: 'run' | 'jump' | 'slide' | 'fall', k: 0..1 how far into it.
// In the runner's frame: thigh -x swings forward, knee +x bends, torso +x leans forward, upper arm +x swings back,
// forearm -y (left) / +y (right) bends forward. A: from the T-pose down to the sides. The slide also tilts the whole
// body back (the caller does that with tiltOf).
const A = 1.35;
export function poseRunner(rig, ph, mode, k = 1) {
  const s = Math.sin(ph), c = Math.cos(ph), S = rig.set;
  if (mode === 'jump') {
    S('Torso', 0.15); S('Chest'); S('Head', -0.1);
    S('UpperLeg.L', -1.35 * k); S('LowerLeg.L', 1.9 * k); S('UpperLeg.R', -0.7 * k); S('LowerLeg.R', 1.5 * k);
    S('UpperArm.L', -0.3, 0, -A + 2.3 * k); S('LowerArm.L', 0, -0.4); S('UpperArm.R', -0.3, 0, A - 2.3 * k); S('LowerArm.R', 0, 0.4);
    S('Foot.L', 0.5); S('Foot.R', 0.5);
  } else if (mode === 'slide') {
    S('Torso', 0.35); S('Chest'); S('Head', 0.4);
    S('UpperLeg.L', -0.75); S('LowerLeg.L', 0.15); S('UpperLeg.R', -0.4); S('LowerLeg.R', 1.0);
    S('UpperArm.L', -0.2, 0, -A + 0.75); S('LowerArm.L', 0, -0.3); S('UpperArm.R', -0.2, 0, A - 0.75); S('LowerArm.R', 0, 0.3);
    S('Foot.L', -0.3); S('Foot.R');
  } else if (mode === 'fall') {
    S('Torso', 0.55 * k); S('Chest'); S('Head', -0.3 * k);
    S('UpperLeg.L', 0.5 * k); S('LowerLeg.L', 1.0 * k); S('UpperLeg.R', -0.2 * k); S('LowerLeg.R', 0.4 * k);
    S('UpperArm.L', -1.3 * k, 0, -A + 0.4 * k); S('LowerArm.L'); S('UpperArm.R', -1.3 * k, 0, A - 0.4 * k); S('LowerArm.R');
    S('Foot.L'); S('Foot.R');
  } else {
    S('Torso', 0.28 + 0.05 * Math.abs(c)); S('Chest', 0, 0.15 * s); S('Head', -0.25, -0.12 * s);
    S('UpperLeg.L', -0.85 * s); S('LowerLeg.L', 0.3 + 1.5 * Math.max(0, c));
    S('UpperLeg.R', 0.85 * s); S('LowerLeg.R', 0.3 + 1.5 * Math.max(0, -c));
    S('UpperArm.L', 0.75 * s, 0, -A); S('LowerArm.L', 0, -1.4);
    S('UpperArm.R', -0.75 * s, 0, A); S('LowerArm.R', 0, 1.4);
    S('Foot.L', 0.3 * Math.max(0, -s)); S('Foot.R', 0.3 * Math.max(0, s));
  }
}
// how far the whole body tips back in a slide, and how high the hips bob in a run
export const tiltOf = mode => mode === 'slide' ? -1.05 : mode === 'fall' ? 0.35 : 0;
export const bobOf = ph => Math.abs(Math.cos(ph)) * 0.07;

import * as THREE from 'three';
import type { DeathPoseSample } from '../deathSequence';

export interface GuardianRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  jawPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  handGrabAnchor: THREE.Group;
  mouthAnchor: THREE.Group;
  contactShadow: THREE.Mesh;
  updatePose: (params: {
    time: number;
    distance: number;
    isTitle: boolean;
    isThreat: boolean;
    deathSample?: DeathPoseSample | null;
  }) => void;
}

export function createGuardianRig(contactShadowTex: THREE.CanvasTexture): GuardianRig {
  const root = new THREE.Group();
  root.scale.setScalar(0.86);

  // Calibrated PBR materials matching the icy-white fur, cyan frost, dark ape face, and glowing magenta veins
  const furWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff,
    roughness: 0.84,
    metalness: 0.04,
  });
  const furCyanMat = new THREE.MeshStandardMaterial({
    color: 0x93d5ff,
    emissive: 0x0284c7,
    emissiveIntensity: 0.22,
    roughness: 0.76,
    metalness: 0.06,
  });
  const skinDarkMat = new THREE.MeshStandardMaterial({
    color: 0x263142,
    roughness: 0.68,
    metalness: 0.08,
  });
  const magentaVeinMat = new THREE.MeshStandardMaterial({
    color: 0xf5d0fe,
    emissive: 0xe879f9,
    emissiveIntensity: 1.75,
    roughness: 0.22,
    metalness: 0.1,
  });
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xff70d9,
    emissive: 0xe11d48,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const clawMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.25,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.08,
  });
  const innerMawMat = new THREE.MeshStandardMaterial({
    color: 0x4c0519,
    emissive: 0x9d174d,
    emissiveIntensity: 0.65,
    roughness: 0.45,
  });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // --- Hunched Muscular Torso & Shoulders ---
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 14), furWhiteMat);
  chest.scale.set(1.18, 0.92, 1.05);
  chest.position.set(0, 1.08, 0.06);
  chest.castShadow = true;
  bodyGroup.add(chest);

  const lowerTorso = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), furCyanMat);
  lowerTorso.scale.set(0.96, 0.85, 0.98);
  lowerTorso.position.set(0, 0.78, 0.36);
  lowerTorso.castShadow = true;
  bodyGroup.add(lowerTorso);

  // Shaggy frost-fur mane & dorsal tufts
  const tuftGeo = new THREE.ConeGeometry(0.25, 0.66, 6);
  const tuftSpecs = [
    { pos: [0, 1.48, 0.28], rot: [0.65, 0, 0], mat: furWhiteMat, s: 1.18 },
    { pos: [-0.45, 1.38, 0.14], rot: [0.5, 0, 0.48], mat: furCyanMat, s: 1.05 },
    { pos: [0.45, 1.38, 0.14], rot: [0.5, 0, -0.48], mat: furCyanMat, s: 1.05 },
    { pos: [0, 1.24, 0.58], rot: [1.05, 0, 0], mat: furCyanMat, s: 1.0 },
    { pos: [-0.32, 1.05, 0.54], rot: [1.1, 0, 0.32], mat: furWhiteMat, s: 0.92 },
    { pos: [0.32, 1.05, 0.54], rot: [1.1, 0, -0.32], mat: furWhiteMat, s: 0.92 },
  ];
  for (const t of tuftSpecs) {
    const tuft = new THREE.Mesh(tuftGeo, t.mat);
    tuft.position.set(t.pos[0], t.pos[1], t.pos[2]);
    tuft.rotation.set(t.rot[0], t.rot[1], t.rot[2]);
    tuft.scale.setScalar(t.s);
    bodyGroup.add(tuft);
  }

  // Prominent bioluminescent magenta veins visible on shoulders, back, and spine
  const veinGeo = new THREE.BoxGeometry(0.11, 0.44, 0.11);
  for (const side of [-1, 1]) {
    const shoulderVein = new THREE.Mesh(veinGeo, magentaVeinMat);
    shoulderVein.position.set(side * 0.56, 1.3, 0.18);
    shoulderVein.rotation.set(0.45, 0, -side * 0.55);
    bodyGroup.add(shoulderVein);

    const backVein = new THREE.Mesh(veinGeo, magentaVeinMat);
    backVein.position.set(side * 0.28, 1.14, 0.64);
    backVein.rotation.set(0.85, 0, -side * 0.35);
    bodyGroup.add(backVein);

    const flankVein = new THREE.Mesh(veinGeo, magentaVeinMat);
    flankVein.position.set(side * 0.46, 0.88, 0.48);
    flankVein.rotation.set(0.75, 0, -side * 0.42);
    bodyGroup.add(flankVein);
  }

  // --- Ape/Yeti Head Group (facing -Z toward Sonic!) ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, -0.46);
  bodyGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), furWhiteMat);
  cranium.scale.set(1.02, 0.98, 1.06);
  cranium.castShadow = true;
  headGroup.add(cranium);

  for (const side of [-1, 1]) {
    const cheekFur = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 6), furCyanMat);
    cheekFur.position.set(side * 0.36, -0.1, -0.05);
    cheekFur.rotation.set(0.25, 0, -side * 2.5);
    headGroup.add(cheekFur);

    const cheekVein = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.05), magentaVeinMat);
    cheekVein.position.set(side * 0.27, 0.02, -0.26);
    cheekVein.rotation.z = side * 0.45;
    headGroup.add(cheekVein);
  }

  const crownTuft = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.48, 6), furCyanMat);
  crownTuft.position.set(0, 0.36, 0.14);
  crownTuft.rotation.x = 0.72;
  headGroup.add(crownTuft);

  // Dark weathered gorilla muzzle & brow
  const facePlate = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), skinDarkMat);
  facePlate.scale.set(1.0, 0.85, 0.7);
  facePlate.position.set(0, -0.02, -0.28);
  headGroup.add(facePlate);

  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.22), skinDarkMat);
  browRidge.position.set(0, 0.14, -0.34);
  headGroup.add(browRidge);

  const upperSnout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.22), skinDarkMat);
  upperSnout.position.set(0, -0.08, -0.38);
  headGroup.add(upperSnout);

  // Glowing inner mouth & upper fangs
  const innerMaw = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.18), innerMawMat);
  innerMaw.position.set(0, -0.17, -0.34);
  headGroup.add(innerMaw);

  const mouthAnchor = new THREE.Group();
  mouthAnchor.position.set(0, -0.18, -0.44);
  headGroup.add(mouthAnchor);

  const fangGeo = new THREE.ConeGeometry(0.042, 0.11, 5);
  for (const side of [-1, 1]) {
    const upperFang = new THREE.Mesh(fangGeo, fangMat);
    upperFang.position.set(side * 0.095, -0.15, -0.45);
    upperFang.rotation.x = Math.PI;
    headGroup.add(upperFang);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 10), eyeGlowMat);
    eye.position.set(side * 0.13, 0.05, -0.4);
    headGroup.add(eye);
  }

  // Articulated Lower Jaw + Beard + Lower Fangs (rotates open on +X to eat player!)
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.16, -0.24);
  headGroup.add(jawPivot);

  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.24), skinDarkMat);
  lowerJaw.position.set(0, -0.05, -0.14);
  jawPivot.add(lowerJaw);

  for (const side of [-1, 1]) {
    const lowerFang = new THREE.Mesh(fangGeo, fangMat);
    lowerFang.position.set(side * 0.085, 0.03, -0.22);
    jawPivot.add(lowerFang);
  }

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.42, 7), furWhiteMat);
  beard.position.set(0, -0.22, -0.08);
  beard.rotation.x = Math.PI - 0.15;
  jawPivot.add(beard);

  // --- Massive Knuckle-Walking / Grabbing Forearms ---
  function buildArm(side: -1 | 1): { pivot: THREE.Group; handAnchor: THREE.Group } {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.78, 1.18, -0.12);

    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.42, 6, 12), furWhiteMat);
    upperArm.position.set(side * 0.06, -0.28, 0);
    upperArm.rotation.z = side * 0.12;
    upperArm.castShadow = true;
    pivot.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.5, 6, 12), furCyanMat);
    forearm.position.set(side * 0.04, -0.74, -0.12);
    forearm.rotation.x = -0.32;
    forearm.castShadow = true;
    pivot.add(forearm);

    const armVein = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.07), magentaVeinMat);
    armVein.position.set(side * 0.22, -0.62, -0.18);
    armVein.rotation.x = -0.32;
    pivot.add(armVein);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinDarkMat);
    hand.scale.set(1.05, 0.75, 1.25);
    hand.position.set(side * 0.02, -1.04, -0.26);
    hand.castShadow = true;
    pivot.add(hand);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 5), clawMat);
      claw.position.set(side * 0.02 + c * 0.09, -1.08, -0.46);
      claw.rotation.x = -Math.PI / 2;
      pivot.add(claw);
    }

    const handAnchor = new THREE.Group();
    handAnchor.position.set(side * 0.02, -1.02, -0.34);
    pivot.add(handAnchor);

    return { pivot, handAnchor };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftArmPivot = leftArm.pivot;
  const rightArmPivot = rightArm.pivot;
  const handGrabAnchor = rightArm.handAnchor;
  bodyGroup.add(leftArmPivot);
  bodyGroup.add(rightArmPivot);

  // --- Sturdy Shaggy Legs ---
  function buildLeg(side: -1 | 1): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.38, 0.64, 0.34);

    const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.36, 6, 12), furWhiteMat);
    legMesh.position.set(0, -0.26, 0);
    legMesh.castShadow = true;
    pivot.add(legMesh);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), skinDarkMat);
    foot.scale.set(1.0, 0.68, 1.35);
    foot.position.set(0, -0.52, -0.08);
    pivot.add(foot);

    return pivot;
  }

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyGroup.add(leftLegPivot);
  bodyGroup.add(rightLegPivot);

  // --- Grounded Contact Shadow ---
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.35, 22),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0.1);
  root.add(contactShadow);

  const updatePose: GuardianRig['updatePose'] = ({
    time,
    distance,
    isTitle,
    isThreat,
    deathSample,
  }) => {
    if (deathSample) {
      // Dramatic upright stance picking player up with right hand and eating him
      bodyGroup.position.y = deathSample.phase === 'gulp' ? Math.abs(Math.sin(time * 14)) * 0.08 : 0.14;
      bodyGroup.rotation.set(deathSample.bodyPitch, 0, 0);
      leftArmPivot.rotation.set(-0.25, 0, -0.22);
      rightArmPivot.rotation.set(deathSample.armAngle, 0, deathSample.armOut);
      leftLegPivot.rotation.set(0.15, 0, 0);
      rightLegPivot.rotation.set(-0.15, 0, 0);
      headGroup.rotation.set(
        deathSample.phase === 'feed' || deathSample.phase === 'gulp' ? -0.18 : 0.08,
        0,
        0,
      );
      jawPivot.rotation.x = -deathSample.jawOpen;
      return;
    }

    jawPivot.rotation.x = 0;

    if (isTitle) {
      // Menacing breathing idle stance behind Sonic on the bridge
      bodyGroup.position.y = Math.sin(time * 2.2) * 0.04;
      bodyGroup.rotation.set(0.08, Math.sin(time * 0.8) * 0.06, 0);
      leftArmPivot.rotation.set(-0.18 + Math.sin(time * 2.2) * 0.06, 0, -0.1);
      rightArmPivot.rotation.set(-0.18 - Math.sin(time * 2.2) * 0.06, 0, 0.1);
      leftLegPivot.rotation.x = 0.08;
      rightLegPivot.rotation.x = -0.08;
      headGroup.rotation.y = Math.sin(time * 1.1) * 0.12;
      return;
    }

    // Heavy bounding knuckle-run stride synced to distance
    const stride = distance * 0.95;
    const bound = Math.abs(Math.sin(stride)) * (isThreat ? 0.2 : 0.14);
    bodyGroup.position.y = bound;
    bodyGroup.rotation.set(
      isThreat ? -0.18 : -0.1,
      Math.sin(stride * 0.5) * 0.06,
      Math.cos(stride) * 0.05,
    );

    leftArmPivot.rotation.x = -0.25 + Math.sin(stride) * 0.82;
    rightArmPivot.rotation.x = -0.25 - Math.sin(stride) * 0.82;
    leftLegPivot.rotation.x = -Math.sin(stride) * 0.78;
    rightLegPivot.rotation.x = Math.sin(stride) * 0.78;
    headGroup.rotation.set(0.14, Math.sin(stride * 0.5) * 0.08, 0);
  };

  return {
    root,
    bodyGroup,
    headGroup,
    jawPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    handGrabAnchor,
    mouthAnchor,
    contactShadow,
    updatePose,
  };
}

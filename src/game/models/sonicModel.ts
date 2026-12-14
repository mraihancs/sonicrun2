import * as THREE from 'three';

export interface SonicRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  spinBallGroup: THREE.Group;
  spinAura: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  contactShadow: THREE.Mesh;
  updatePose: (params: {
    time: number;
    distance: number;
    speed: number;
    playerX: number;
    playerY: number;
    bankAngle: number;
    isGrounded: boolean;
    isSliding: boolean;
    isBoosting: boolean;
    shieldActive: boolean;
    invulnTimer: number;
    isFalling: boolean;
    isTitle: boolean;
    isGrabbed?: boolean;
    grabScale?: number;
  }) => void;
}

export type RunnerVariant = 'sonic' | 'rival';

export function createSonicRig(
  contactShadowTex: THREE.CanvasTexture,
  variant: RunnerVariant = 'sonic',
): SonicRig {
  const root = new THREE.Group();
  const isRival = variant === 'rival';

  // Materials calibrated per PBR rules (varied roughness >= 0.25 across parts)
  const blueMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0x1e293b : 0x1557e8,
    roughness: 0.62,
    metalness: isRival ? 0.14 : 0.05,
  });
  const quillAccentMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xdc2626 : 0x1557e8,
    roughness: 0.56,
    metalness: 0.08,
  });
  const peachMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xf3d2b3 : 0xf2c18a,
    roughness: 0.72,
    metalness: 0.02,
  });
  const whiteGloveMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    metalness: 0.05,
  });
  const redShoeMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xf97316 : 0xd91d2b,
    roughness: 0.22,
    metalness: 0.15,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.8,
    metalness: 0.1,
  });
  const goldBuckleMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.25,
    metalness: 0.85,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.2,
    metalness: 0.0,
  });
  const greenIrisMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xf59e0b : 0x16a34a,
    roughness: 0.2,
    emissive: isRival ? 0x991b1b : 0x064e23,
    emissiveIntensity: 0.35,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f19,
    roughness: 0.18,
    metalness: 0.1,
  });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // --- Torso (bottom-center grounded around y=0.88) ---
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.26, 8, 16), blueMat);
  torso.position.set(0, 0.9, 0);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), peachMat);
  belly.scale.set(0.9, 1.15, 0.55);
  belly.position.set(0, 0.88, -0.14);
  bodyGroup.add(belly);

  // Dorsal back quills (facing +Z, since Sonic runs toward -Z!)
  const backQuillGeo = new THREE.ConeGeometry(0.12, 0.56, 10);
  const backQuill1 = new THREE.Mesh(backQuillGeo, blueMat);
  backQuill1.position.set(0, 1.02, 0.28);
  backQuill1.rotation.x = Math.PI * 0.36;
  backQuill1.castShadow = true;
  bodyGroup.add(backQuill1);

  const backQuill2 = new THREE.Mesh(backQuillGeo, blueMat);
  backQuill2.scale.set(0.85, 0.85, 0.85);
  backQuill2.position.set(0, 0.8, 0.26);
  backQuill2.rotation.x = Math.PI * 0.48;
  bodyGroup.add(backQuill2);

  // --- Head Group ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.42, -0.04);
  bodyGroup.add(headGroup);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), blueMat);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // 6 signature swept-back Sonic quills pointing toward +Z
  const quillGeo = new THREE.ConeGeometry(0.17, 0.82, 12);
  const quillSpecs = [
    { pos: [0, 0.2, 0.36], rot: [1.12, 0, 0], scale: 1.12 },
    { pos: [0, -0.02, 0.42], rot: [1.38, 0, 0], scale: 1.06 },
    { pos: [0, -0.22, 0.34], rot: [1.62, 0, 0], scale: 0.9 },
    { pos: [-0.21, 0.08, 0.3], rot: [1.24, 0, 0.32], scale: 0.94 },
    { pos: [0.21, 0.08, 0.3], rot: [1.24, 0, -0.32], scale: 0.94 },
    { pos: [0, 0.32, 0.2], rot: [0.9, 0, 0], scale: 0.92 },
  ];
  for (const qs of quillSpecs) {
    const q = new THREE.Mesh(quillGeo, quillAccentMat);
    q.position.set(qs.pos[0], qs.pos[1], qs.pos[2]);
    q.rotation.set(qs.rot[0], qs.rot[1], qs.rot[2]);
    q.scale.setScalar(qs.scale);
    q.castShadow = true;
    headGroup.add(q);
  }

  // Ears
  const earOuterGeo = new THREE.ConeGeometry(0.1, 0.24, 4);
  const earInnerGeo = new THREE.ConeGeometry(0.055, 0.16, 4);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earOuterGeo, blueMat);
    ear.position.set(side * 0.23, 0.32, 0.02);
    ear.rotation.z = -side * 0.35;
    ear.rotation.y = Math.PI * 0.25;
    headGroup.add(ear);

    const earIn = new THREE.Mesh(earInnerGeo, peachMat);
    earIn.position.set(side * 0.23, 0.31, -0.02);
    earIn.rotation.z = -side * 0.35;
    earIn.rotation.y = Math.PI * 0.25;
    headGroup.add(earIn);
  }

  // Front face (-Z direction): Eye sclera + green irises + muzzle + nose
  const eyePatch = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), eyeWhiteMat);
  eyePatch.scale.set(1.05, 0.72, 0.55);
  eyePatch.position.set(0, 0.03, -0.24);
  headGroup.add(eyePatch);

  for (const side of [-1, 1]) {
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 10), greenIrisMat);
    iris.scale.set(0.7, 1.2, 0.45);
    iris.position.set(side * 0.09, 0.04, -0.34);
    headGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), blackMat);
    pupil.scale.set(0.6, 1.1, 0.4);
    pupil.position.set(side * 0.09, 0.04, -0.365);
    headGroup.add(pupil);
  }

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), peachMat);
  muzzle.scale.set(1.18, 0.65, 0.72);
  muzzle.position.set(0, -0.14, -0.26);
  headGroup.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), blackMat);
  nose.scale.set(1.1, 0.85, 1.25);
  nose.position.set(0, -0.09, -0.42);
  headGroup.add(nose);

  // --- Arms ---
  function buildArm(side: -1 | 1): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.28, 1.05, 0);

    const armMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.38, 10), peachMat);
    armMesh.position.set(side * 0.06, -0.18, 0);
    armMesh.rotation.z = side * 0.2;
    armMesh.castShadow = true;
    pivot.add(armMesh);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.032, 8, 14), whiteGloveMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.1, -0.35, 0);
    pivot.add(cuff);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), whiteGloveMat);
    glove.scale.set(1.0, 1.1, 1.2);
    glove.position.set(side * 0.11, -0.44, -0.02);
    glove.castShadow = true;
    pivot.add(glove);

    return pivot;
  }

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);
  bodyGroup.add(leftArmPivot);
  bodyGroup.add(rightArmPivot);

  // --- Legs & Iconic Red Sneakers ---
  function buildLeg(side: -1 | 1): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.13, 0.66, 0);

    const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.42, 10), blueMat);
    legMesh.position.set(0, -0.22, 0);
    legMesh.castShadow = true;
    pivot.add(legMesh);

    const sockCuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 14), whiteGloveMat);
    sockCuff.rotation.x = Math.PI / 2;
    sockCuff.position.set(0, -0.42, 0);
    pivot.add(sockCuff);

    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.54, -0.06);
    pivot.add(shoeGroup);

    const shoeUpper = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), redShoeMat);
    shoeUpper.scale.set(0.88, 0.72, 1.55);
    shoeUpper.castShadow = true;
    shoeGroup.add(shoeUpper);

    const shoeSole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.42), soleMat);
    shoeSole.position.set(0, -0.085, 0);
    shoeGroup.add(shoeSole);

    const whiteStrap = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.055, 0.1), whiteGloveMat);
    whiteStrap.position.set(0, 0.01, -0.02);
    shoeGroup.add(whiteStrap);

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.065, 0.065), goldBuckleMat);
    buckle.position.set(side * 0.135, 0.01, -0.02);
    shoeGroup.add(buckle);

    return pivot;
  }

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);
  bodyGroup.add(leftLegPivot);
  bodyGroup.add(rightLegPivot);

  // --- Spinball Form (for Jumping & Super Boost) ---
  const spinBallGroup = new THREE.Group();
  spinBallGroup.position.set(0, 0.65, 0);
  spinBallGroup.visible = false;
  root.add(spinBallGroup);

  const spinCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.46, 18, 14),
    new THREE.MeshStandardMaterial({
      color: isRival ? 0x991b1b : 0x1d4ed8,
      emissive: isRival ? 0xf97316 : 0x0ea5e9,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
    }),
  );
  spinCore.castShadow = true;
  spinBallGroup.add(spinCore);

  // Fin blades around spinball so rotation is super readable
  const finGeo = new THREE.ConeGeometry(0.18, 0.36, 4);
  const finMat = new THREE.MeshStandardMaterial({
    color: isRival ? 0xfb923c : 0x38bdf8,
    emissive: isRival ? 0xea580c : 0x0284c7,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, finMat);
    fin.position.set(0, Math.sin(angle) * 0.42, Math.cos(angle) * 0.42);
    fin.rotation.x = angle + Math.PI / 2;
    spinBallGroup.add(fin);
  }

  const spinAura = new THREE.Mesh(
    new THREE.TorusGeometry(0.64, 0.05, 10, 28),
    new THREE.MeshBasicMaterial({
      color: isRival ? 0xfb923c : 0x38bdf8,
      transparent: true,
      opacity: 0.72,
    }),
  );
  spinAura.rotation.y = Math.PI / 2;
  spinBallGroup.add(spinAura);

  // --- Emerald Shield Bubble ---
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.98, 20, 16),
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.32,
      roughness: 0.1,
      depthWrite: false,
    }),
  );
  shieldMesh.position.set(0, 0.85, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  // --- Contact Shadow Disc ---
  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.7, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0);
  root.add(contactShadow);

  const updatePose: SonicRig['updatePose'] = ({
    time,
    distance,
    speed,
    playerX,
    playerY,
    bankAngle,
    isGrounded,
    isSliding,
    isBoosting,
    shieldActive,
    invulnTimer,
    isFalling,
    isTitle,
    isGrabbed = false,
    grabScale = 1,
  }) => {
    if (!isGrabbed) {
      root.position.set(playerX, 0, 0);
      root.scale.setScalar(1);
      root.rotation.set(0, 0, 0);
    } else {
      root.scale.setScalar(grabScale);
    }

    // Contact shadow stays on track floor (y=0.02) and shrinks gently with height
    contactShadow.position.y = 0.02;
    contactShadow.visible = !isFalling && !isGrabbed;
    const heightScale = Math.max(0.45, 1 - playerY * 0.18);
    contactShadow.scale.setScalar(heightScale);
    (contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.52 * heightScale;

    // Flash gently during post-hit invulnerability
    const blinkHide = !isGrabbed && invulnTimer > 0 && Math.floor(time * 22) % 2 === 0;
    const useSpinForm = !isGrabbed && (isBoosting || (!isGrounded && !isSliding && !isFalling));

    bodyGroup.visible = !blinkHide && !useSpinForm && grabScale > 0.02;
    spinBallGroup.visible = !blinkHide && useSpinForm;

    shieldMesh.visible = shieldActive && !isGrabbed;
    if (shieldActive && !isGrabbed) {
      shieldMesh.position.y = playerY + (isSliding ? 0.5 : 0.88);
      shieldMesh.rotation.y = time * 2.2;
      const pulse = 1 + Math.sin(time * 6) * 0.04;
      shieldMesh.scale.setScalar(pulse);
    }

    if (isGrabbed) {
      // Helpless dangling & flailing in the Yeti's hand
      bodyGroup.position.set(0, -0.75, 0);
      bodyGroup.scale.set(1, 1, 1);
      bodyGroup.rotation.set(0.25, Math.sin(time * 12) * 0.35, Math.cos(time * 10) * 0.18);
      leftLegPivot.rotation.x = Math.sin(time * 24) * 0.95;
      rightLegPivot.rotation.x = -Math.sin(time * 24) * 0.95;
      leftArmPivot.rotation.set(-2.4 + Math.cos(time * 20) * 0.45, 0, -0.45);
      rightArmPivot.rotation.set(-2.4 - Math.cos(time * 20) * 0.45, 0, 0.45);
      headGroup.rotation.set(-0.2, Math.sin(time * 16) * 0.25, 0);
      return;
    }

    if (useSpinForm) {
      spinBallGroup.position.y = playerY + 0.58;
      spinBallGroup.rotation.x -= speed * 0.045;
      spinBallGroup.rotation.z = bankAngle * 0.6;
      spinAura.material.color.setHex(isBoosting ? 0xfacc15 : isRival ? 0xfb923c : 0x38bdf8);
      spinAura.scale.setScalar(isBoosting ? 1.22 + Math.sin(time * 24) * 0.08 : 1.0);
      return;
    }

    bodyGroup.position.y = playerY;

    if (isTitle) {
      // Confident idle ready stance on title screen
      bodyGroup.rotation.set(0.08, Math.sin(time * 1.4) * 0.14, 0);
      bodyGroup.scale.set(1, 1 + Math.sin(time * 3) * 0.02, 1);
      leftLegPivot.rotation.x = 0.15;
      rightLegPivot.rotation.x = -0.2;
      leftArmPivot.rotation.set(0.3, 0, -0.2);
      rightArmPivot.rotation.set(-0.35, 0, 0.25);
      headGroup.rotation.y = Math.sin(time * 1.1) * 0.12;
      return;
    }

    if (isSliding) {
      // Low aerodynamic Sonic power-slide
      bodyGroup.scale.set(1.08, 0.62, 1.08);
      bodyGroup.rotation.set(0.85, 0, bankAngle * 0.7);
      bodyGroup.position.y = playerY + 0.15;
      leftLegPivot.rotation.x = -0.95;
      rightLegPivot.rotation.x = -0.55;
      leftArmPivot.rotation.set(0.8, 0, -0.45);
      rightArmPivot.rotation.set(0.8, 0, 0.45);
      headGroup.rotation.set(-0.45, 0, 0);
      return;
    }

    // Distance-synced high-speed Sonic run cycle (never skates!)
    const stride = distance * 1.45;
    const legAmp = 1.25;
    const bounce = Math.abs(Math.sin(stride)) * 0.08;

    bodyGroup.position.y = playerY + bounce;
    bodyGroup.scale.set(1, 1, 1);
    bodyGroup.rotation.set(-0.28, 0, bankAngle); // iconic forward sprint lean

    leftLegPivot.rotation.x = Math.sin(stride) * legAmp;
    rightLegPivot.rotation.x = -Math.sin(stride) * legAmp;

    // Iconic Sonic swept-back Naruto-style arms at high speed
    leftArmPivot.rotation.set(0.95 + Math.cos(stride) * 0.22, 0, -0.32);
    rightArmPivot.rotation.set(0.95 - Math.cos(stride) * 0.22, 0, 0.32);

    headGroup.rotation.set(0.18, Math.sin(stride * 0.5) * 0.06, -bankAngle * 0.35);
  };

  return {
    root,
    bodyGroup,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    spinBallGroup,
    spinAura,
    shieldMesh,
    contactShadow,
    updatePose,
  };
}

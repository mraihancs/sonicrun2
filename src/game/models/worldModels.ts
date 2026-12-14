import * as THREE from 'three';
import { LANE_CENTERS, SEGMENT_LENGTH } from '../engine';
import type { GameTextureSet } from '../textures';
import type { ObstacleKind, PowerupKind } from '../types';

export function createTrackSegment(textures: GameTextureSet): THREE.Group {
  const group = new THREE.Group();

  // Main 3-lane stone causeway surface
  const deckGeo = new THREE.BoxGeometry(8.2, 1.4, SEGMENT_LENGTH);
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.trackAlbedo,
    bumpMap: textures.trackBump,
    bumpScale: 0.04,
    roughness: 0.78,
    metalness: 0.06,
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, -0.7, 0);
  deck.receiveShadow = true;
  group.add(deck);

  // Raised stone temple curbs on left & right edges
  const curbGeo = new THREE.BoxGeometry(0.55, 0.42, SEGMENT_LENGTH);
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    roughness: 0.85,
    metalness: 0.05,
  });
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(side * 4.25, 0.14, 0);
    curb.receiveShadow = true;
    curb.castShadow = true;
    group.add(curb);
  }

  // Grand stone temple archway framing the track once per segment
  const archGroup = new THREE.Group();
  archGroup.position.set(0, 0, -SEGMENT_LENGTH * 0.25);
  group.add(archGroup);

  const pillarGeo = new THREE.BoxGeometry(0.9, 5.4, 1.1);
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, curbMat);
    pillar.position.set(side * 4.75, 2.7, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    archGroup.add(pillar);

    // Torch crystal sconce on each arch pillar
    const sconce = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );
    sconce.position.set(side * 4.15, 2.8, 0);
    archGroup.add(sconce);
  }

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.85, 1.3), curbMat);
  lintel.position.set(0, 5.6, 0);
  lintel.castShadow = true;
  archGroup.add(lintel);

  const goldCrest = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.32, 1.4),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.25,
      metalness: 0.82,
    }),
  );
  goldCrest.position.set(0, 5.65, 0);
  archGroup.add(goldCrest);

  // Palm trees & coastal rock outcrops outside the causeway
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x1f8a4c, roughness: 0.68 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x64625a, roughness: 0.92 });

  for (const side of [-1, 1]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
    rock.scale.set(1.2, 0.8, 1.4);
    rock.position.set(side * 9.5, -2.2, (side > 0 ? 1 : -1) * 7);
    group.add(rock);

    const palmGroup = new THREE.Group();
    palmGroup.position.set(side * 8.4, -1.8, (side > 0 ? -1 : 1) * 8);
    group.add(palmGroup);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 5.8, 7), trunkMat);
    trunk.position.y = 2.9;
    trunk.rotation.z = -side * 0.14;
    palmGroup.add(trunk);

    for (let f = 0; f < 5; f++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 4), frondMat);
      const ang = (f / 5) * Math.PI * 2;
      frond.scale.set(0.65, 1.0, 0.22);
      frond.position.set(Math.cos(ang) * 1.0 - side * 0.4, 5.5, Math.sin(ang) * 1.0);
      frond.rotation.z = Math.cos(ang) * 1.18;
      frond.rotation.x = Math.sin(ang) * 1.18;
      palmGroup.add(frond);
    }
  }

  return group;
}

export function createObstacleMesh(kind: ObstacleKind, textures: GameTextureSet): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    roughness: 0.82,
    metalness: 0.05,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.85,
  });
  const dangerMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0x991b1b,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  if (kind === 'low_barrier') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.9, 0.72), stoneMat);
    base.position.y = 0.45;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.78), goldMat);
    topTrim.position.y = 0.96;
    group.add(topTrim);

    for (const sx of [-0.6, 0, 0.6]) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), dangerMat);
      spike.position.set(sx, 1.18, 0);
      group.add(spike);
    }
  } else if (kind === 'overhead_arch') {
    // High lintel beam supported by two slender side columns: player slides underneath!
    const colGeo = new THREE.BoxGeometry(0.28, 2.75, 0.62);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, stoneMat);
      col.position.set(side * 0.96, 1.375, 0);
      col.castShadow = true;
      group.add(col);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.25, 0.74), stoneMat);
    beam.position.set(0, 2.12, 0);
    beam.castShadow = true;
    group.add(beam);

    const runeBar = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.14, 0.78),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.85,
        roughness: 0.2,
      }),
    );
    runeBar.position.set(0, 1.48, 0);
    group.add(runeBar);
  } else if (kind === 'tall_monolith') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.85, 1.15), stoneMat);
    body.position.y = 1.425;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.85, 4), goldMat);
    cap.position.y = 3.25;
    cap.rotation.y = Math.PI / 4;
    group.add(cap);

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), dangerMat);
    core.position.set(0, 1.8, 0.62);
    group.add(core);
  } else if (kind === 'curb_trip') {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.44, 0.56), stoneMat);
    ledge.position.y = 0.22;
    ledge.castShadow = true;
    group.add(ledge);

    const moss = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.14, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5, metalness: 0.3 }),
    );
    moss.position.y = 0.48;
    group.add(moss);
  } else if (kind === 'boulder') {
    const sphere = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), stoneMat);
    sphere.position.y = 0.95;
    sphere.castShadow = true;
    group.add(sphere);

    const band = new THREE.Mesh(new THREE.TorusGeometry(0.94, 0.09, 8, 20), dangerMat);
    band.position.y = 0.95;
    group.add(band);
  } else if (kind === 'gap') {
    // Visual chasm abyss slab masking the bridge gap
    const chasm = new THREE.Mesh(
      new THREE.BoxGeometry(8.5, 1.55, 3.85),
      new THREE.MeshStandardMaterial({ color: 0x071a2c, roughness: 0.95 }),
    );
    chasm.position.set(0, -0.74, 0);
    group.add(chasm);

    // Warning gold/red stone strips on both lip edges
    const lipMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x92400e,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    for (const ez of [-1.95, 1.95]) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.08, 0.25), lipMat);
      lip.position.set(0, 0.03, ez);
      group.add(lip);
    }
  }

  return group;
}

export function createCollectibleMesh(kind: 'ring' | PowerupKind): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'ring') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.105, 10, 24),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0x92400e,
        emissiveIntensity: 0.38,
        roughness: 0.16,
        metalness: 0.92,
      }),
    );
    ring.castShadow = true;
    group.add(ring);
    return group;
  }

  const colorMap: Record<PowerupKind, number> = {
    magnet: 0x38bdf8,
    shield: 0x10b981,
    multiplier: 0xf59e0b,
  };
  const col = colorMap[kind];

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.6,
      roughness: 0.18,
      metalness: 0.6,
    }),
  );
  group.add(orb);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.045, 8, 24),
    new THREE.MeshBasicMaterial({ color: col }),
  );
  halo.rotation.x = Math.PI / 2;
  group.add(halo);

  return group;
}

export function createGuardianModel(): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f2f,
    roughness: 0.6,
    metalness: 0.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.85,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xff2244,
    emissive: 0xff0022,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 0), bodyMat);
  core.position.y = 1.25;
  group.add(core);

  const crown = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 8, 16), goldMat);
  crown.rotation.x = Math.PI / 2;
  crown.position.y = 1.85;
  group.add(crown);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), eyeMat);
    eye.position.set(side * 0.3, 1.38, -0.72);
    group.add(eye);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.26, 0.55), goldMat);
    wing.position.set(side * 1.05, 1.45, 0.1);
    wing.rotation.z = side * 0.35;
    group.add(wing);
  }

  return group;
}

export function createDistantMonuments(): THREE.Group {
  const group = new THREE.Group();
  const monumentMat = new THREE.MeshStandardMaterial({
    color: 0x6f7268,
    roughness: 0.9,
    metalness: 0.05,
  });
  const crestMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.35,
    metalness: 0.75,
  });

  // Grand stepped temple pyramid on the horizon ahead (tall landmark in spawn vista)
  const tiers = [
    { w: 28, h: 6, y: 3 },
    { w: 20, h: 6, y: 9 },
    { w: 12, h: 6, y: 15 },
    { w: 6, h: 5, y: 20.5 },
  ];
  const pyramid = new THREE.Group();
  pyramid.position.set(22, -5.5, -135);
  for (const t of tiers) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), monumentMat);
    box.position.y = t.y;
    pyramid.add(box);
  }
  const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(2.4, 0), crestMat);
  beacon.position.y = 25.5;
  pyramid.add(beacon);
  group.add(pyramid);

  // Secondary coastal sea stack / ruin on left horizon
  const stack = new THREE.Mesh(new THREE.ConeGeometry(16, 32, 6), monumentMat);
  stack.position.set(-34, 8, -120);
  group.add(stack);

  // Lane markers reference export usage
  void LANE_CENTERS;

  return group;
}

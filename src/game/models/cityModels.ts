import * as THREE from 'three';
import type { PhoneSummonBlueprint } from '../freeRunCommands';
import type { CityBuilding } from '../freeRunEngine';
import type { GameTextureSet } from '../textures';
import { createGuardianRig } from './guardianModel';

const NAMED_COLORS: Record<string, number> = {
  red: 0xef4444,
  crimson: 0xdc2626,
  blue: 0x3b82f6,
  sky: 0x38bdf8,
  cyan: 0x06b6d4,
  gold: 0xfacc15,
  golden: 0xfacc15,
  yellow: 0xeab308,
  amber: 0xf59e0b,
  green: 0x22c55e,
  emerald: 0x10b981,
  purple: 0xa855f7,
  violet: 0x8b5cf6,
  magenta: 0xec4899,
  pink: 0xf472b6,
  orange: 0xf97316,
  white: 0xf8fafc,
  silver: 0xcbd5e1,
  gray: 0x64748b,
  grey: 0x64748b,
  black: 0x1e293b,
  dark: 0x0f172a,
};

function parseHexColor(hex: string, fallback: number): number {
  if (typeof hex !== 'string') return fallback;
  const trimmed = hex.trim().toLowerCase();
  if (NAMED_COLORS[trimmed] !== undefined) return NAMED_COLORS[trimmed];
  const cleaned = trimmed.replace('#', '');
  if (/^[0-9a-f]{6}$/.test(cleaned)) return Number.parseInt(cleaned, 16);
  if (/^[0-9a-f]{3}$/.test(cleaned)) {
    const expanded = cleaned.split('').map((c) => c + c).join('');
    return Number.parseInt(expanded, 16);
  }
  return fallback;
}

/**
 * Multi-part composite city skyscraper/block grounded at y = 0.
 */
export function createCityBuildingMesh(b: CityBuilding, textures: GameTextureSet): THREE.Group {
  const group = new THREE.Group();
  group.position.set(b.x, 0, b.z);

  const mainMat = new THREE.MeshStandardMaterial({
    color: b.colorHex,
    roughness: b.style === 'glass_tower' ? 0.25 : 0.72,
    metalness: b.style === 'glass_tower' ? 0.35 : 0.08,
    bumpMap: textures.stoneBump,
    bumpScale: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: b.accentHex,
    emissive: b.style === 'neon_arcade' ? b.accentHex : 0x000000,
    emissiveIntensity: b.style === 'neon_arcade' ? 0.65 : 0,
    roughness: 0.3,
    metalness: 0.4,
  });

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.1,
  });

  // Ground lobby plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.width, 2.2, b.depth), baseMat);
  plinth.position.y = 1.1;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // Main tower body
  const bodyH = Math.max(4, b.height - 2.2);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(b.width - 0.6, bodyH, b.depth - 0.6), mainMat);
  tower.position.y = 2.2 + bodyH * 0.5;
  tower.castShadow = true;
  tower.receiveShadow = true;
  group.add(tower);

  // Architectural horizontal window/accent bands
  const bandCount = Math.max(2, Math.floor(bodyH / 5.5));
  const bandGeo = new THREE.BoxGeometry(b.width - 0.2, 0.55, b.depth - 0.2);
  const windowMat = new THREE.MeshStandardMaterial({
    color: b.style === 'neon_arcade' ? b.accentHex : 0xe0f2fe,
    emissive: b.style === 'neon_arcade' ? b.accentHex : 0x38bdf8,
    emissiveIntensity: b.style === 'neon_arcade' ? 0.75 : 0.22,
    roughness: 0.2,
    metalness: 0.5,
  });
  for (let i = 1; i <= bandCount; i++) {
    const band = new THREE.Mesh(bandGeo, windowMat);
    band.position.y = 2.2 + (i / (bandCount + 1)) * bodyH;
    group.add(band);
  }

  // Rooftop crown parapet & spire
  const crown = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.72, 1.4, b.depth * 0.72), trimMat);
  crown.position.y = b.height + 0.7;
  crown.castShadow = true;
  group.add(crown);

  if (b.style === 'glass_tower' || b.style === 'temple_plaza') {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 4.2, 6), trimMat);
    spire.position.y = b.height + 3.4;
    group.add(spire);
  }

  return group;
}

/**
 * Iconic central plaza arch & fountain landmark visible immediately at spawn.
 */
export function createCityPlazaLandmark(): THREE.Group {
  const group = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.75,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.22,
    metalness: 0.85,
    emissive: 0xca8a04,
    emissiveIntensity: 0.2,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    roughness: 0.15,
    metalness: 0.2,
  });

  // Circular plaza fountain rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.45, 10, 28), stoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.4;
  rim.receiveShadow = true;
  group.add(rim);

  const pool = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 0.3, 24), waterMat);
  pool.position.y = 0.2;
  group.add(pool);

  // Monumental golden sonic-loop arch behind the fountain
  const loopArch = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.65, 12, 36), goldMat);
  loopArch.position.set(0, 6.2, 0);
  loopArch.castShadow = true;
  group.add(loopArch);

  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 3.6, 12), waterMat);
  jet.position.y = 1.9;
  group.add(jet);

  return group;
}

export function createCityPalmTree(): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x1f8a4c, roughness: 0.68 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 4.6, 8), trunkMat);
  trunk.position.y = 2.3;
  trunk.castShadow = true;
  group.add(trunk);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.5, 5), frondMat);
    frond.position.set(Math.cos(a) * 1.0, 4.4, Math.sin(a) * 1.0);
    frond.rotation.z = -Math.cos(a) * 1.15;
    frond.rotation.x = Math.sin(a) * 1.15;
    frond.castShadow = true;
    group.add(frond);
  }
  return group;
}

/**
 * Builds rich 4-10 part procedural 3D meshes for anything the player summons via their phone.
 */
export function createSummonMesh(bp: PhoneSummonBlueprint, contactShadowTex: THREE.CanvasTexture): THREE.Group {
  const root = new THREE.Group();
  const c1 = parseHexColor(bp.primaryColor, 0x38bdf8);
  const c2 = parseHexColor(bp.secondaryColor, 0x1e293b);
  const c3 = parseHexColor(bp.accentColor, 0xfacc15);

  const mat1 = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.32, metalness: 0.35 });
  const mat2 = new THREE.MeshStandardMaterial({ color: c2, roughness: 0.65, metalness: 0.2 });
  const matGlow = new THREE.MeshStandardMaterial({
    color: c3,
    emissive: c3,
    emissiveIntensity: 0.75,
    roughness: 0.2,
    metalness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.12,
    metalness: 0.65,
  });

  const body = new THREE.Group();
  root.add(body);

  switch (bp.shape) {
    case 'car': {
      // Glossy metallic automotive clearcoat paint & carbon-fiber trim
      const paintMat = new THREE.MeshPhysicalMaterial({
        color: c1,
        roughness: 0.16,
        metalness: 0.58,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      });
      const carbonMat = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.42,
        metalness: 0.45,
      });
      const darkGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1628,
        roughness: 0.05,
        metalness: 0.85,
        clearcoat: 1.0,
      });
      const alloyMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.22,
        metalness: 0.9,
      });
      const drlMat = new THREE.MeshStandardMaterial({
        color: 0xf0f9ff,
        emissive: 0xbae6fd,
        emissiveIntensity: 1.4,
        roughness: 0.15,
      });
      const tailLedMat = new THREE.MeshStandardMaterial({
        color: 0xff1e2d,
        emissive: 0xef4444,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      });
      const caliperMat = new THREE.MeshStandardMaterial({
        color: c3,
        roughness: 0.3,
        metalness: 0.4,
      });

      // Sculpted wedge supercar silhouette extruded across width (X) with beveled fenders
      const bodyProfile = new THREE.Shape();
      bodyProfile.moveTo(2.22, 0.24);   // front nose tip (-Z after rotateY)
      bodyProfile.lineTo(2.15, 0.48);   // front bumper lip
      bodyProfile.lineTo(1.42, 0.72);   // sloped front hood
      bodyProfile.lineTo(0.75, 0.84);   // base of windshield
      bodyProfile.lineTo(0.15, 1.06);   // aerodynamic roofline peak
      bodyProfile.lineTo(-0.75, 1.02);  // fastback engine cover
      bodyProfile.lineTo(-1.82, 0.84);  // rear decklid
      bodyProfile.lineTo(-2.12, 0.72);  // rear fascia top
      bodyProfile.lineTo(-2.08, 0.28);  // rear diffuser edge
      bodyProfile.closePath();

      const bodyGeo = new THREE.ExtrudeGeometry(bodyProfile, {
        depth: 1.72,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.08,
        bevelSegments: 3,
      });
      bodyGeo.rotateY(Math.PI / 2);
      bodyGeo.translate(-0.86, 0, 0);
      const sculptedBody = new THREE.Mesh(bodyGeo, paintMat);
      sculptedBody.castShadow = true;
      sculptedBody.receiveShadow = true;
      body.add(sculptedBody);

      // Carbon-fiber lower splitter, side skirts & rear diffuser
      const undertray = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.1, 4.46), carbonMat);
      undertray.position.set(0, 0.22, -0.02);
      undertray.castShadow = true;
      body.add(undertray);

      const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.07, 0.55), carbonMat);
      frontSplitter.position.set(0, 0.21, -2.08);
      body.add(frontSplitter);

      // Flared front & rear fenders + recessed side cooling intakes
      for (const sx of [-1, 1]) {
        const frontFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 1.25), paintMat);
        frontFender.position.set(sx * 0.9, 0.46, -1.28);
        frontFender.castShadow = true;
        body.add(frontFender);

        const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.44, 1.55), paintMat);
        rearFender.position.set(sx * 0.92, 0.58, 1.08);
        rearFender.castShadow = true;
        body.add(rearFender);

        const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.85), carbonMat);
        intakeScoop.position.set(sx * 0.9, 0.55, 0.32);
        body.add(intakeScoop);

        // Aero wing mirror on slim stalk
        const mirrorStalk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.05), carbonMat);
        mirrorStalk.position.set(sx * 0.95, 0.86, -0.52);
        body.add(mirrorStalk);

        const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.18), paintMat);
        mirrorCap.position.set(sx * 1.04, 0.89, -0.5);
        body.add(mirrorCap);
      }

      // Sleek wrap-around tinted cockpit canopy
      const canopyProfile = new THREE.Shape();
      canopyProfile.moveTo(0.88, 0.78);
      canopyProfile.lineTo(0.2, 1.09);
      canopyProfile.lineTo(-0.72, 1.04);
      canopyProfile.lineTo(-1.32, 0.84);
      canopyProfile.closePath();

      const canopyGeo = new THREE.ExtrudeGeometry(canopyProfile, {
        depth: 1.28,
        bevelEnabled: true,
        bevelThickness: 0.07,
        bevelSize: 0.05,
        bevelSegments: 2,
      });
      canopyGeo.rotateY(Math.PI / 2);
      canopyGeo.translate(-0.64, 0, 0);
      const canopy = new THREE.Mesh(canopyGeo, darkGlassMat);
      body.add(canopy);

      // Hood aero vent & engine bay glass louver slats
      const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 0.42), carbonMat);
      hoodVent.position.set(0, 0.74, -1.42);
      hoodVent.rotation.x = 0.25;
      body.add(hoodVent);

      for (let s = 0; s < 3; s++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.035, 0.14), carbonMat);
        louver.position.set(0, 0.92 - s * 0.05, 1.05 + s * 0.24);
        louver.rotation.x = -0.18;
        body.add(louver);
      }

      // Swan-neck Carbon GT Rear Wing + Twin Uprights
      const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.07, 0.36), carbonMat);
      wingBlade.position.set(0, 1.24, 1.98);
      wingBlade.rotation.x = 0.12;
      wingBlade.castShadow = true;
      body.add(wingBlade);

      for (const sx of [-0.46, 0.46]) {
        const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.44), paintMat);
        endplate.position.set(sx * 2.26, 1.22, 1.98);
        body.add(endplate);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.18), carbonMat);
        strut.position.set(sx, 1.0, 1.94);
        strut.rotation.x = -0.2;
        body.add(strut);
      }

      // Rear carbon-mesh fascia + diffuser fins + quad chrome exhausts + glowing LED taillights
      const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.28, 0.08), carbonMat);
      rearGrille.position.set(0, 0.56, 2.18);
      body.add(rearGrille);

      for (const fx of [-0.62, -0.22, 0.22, 0.62]) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.26), carbonMat);
        fin.position.set(fx, 0.24, 2.17);
        body.add(fin);
      }

      for (const ex of [-0.52, -0.36, 0.36, 0.52]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), alloyMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.31, 2.21);
        body.add(pipe);
      }

      const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.075, 0.08), tailLedMat);
      tailBar.position.set(0, 0.66, 2.21);
      body.add(tailBar);

      for (const sx of [-0.66, 0.66]) {
        const tailPod = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 0.09), tailLedMat);
        tailPod.position.set(sx, 0.61, 2.21);
        body.add(tailPod);

        const headlight = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.18), drlMat);
        headlight.position.set(sx, 0.50, -2.20);
        headlight.rotation.y = sx * -0.24;
        body.add(headlight);
      }

      // Staggered realistic wheels: tires, brake calipers & 5-spoke metallic rims
      const wheelSpecs: Array<{ x: number; z: number; r: number; w: number }> = [
        { x: -0.96, z: -1.32, r: 0.37, w: 0.28 },
        { x: 0.96, z: -1.32, r: 0.37, w: 0.28 },
        { x: -0.99, z: 1.28, r: 0.41, w: 0.34 },
        { x: 0.99, z: 1.28, r: 0.41, w: 0.34 },
      ];
      for (const ws of wheelSpecs) {
        const wheelGroup = new THREE.Group();
        wheelGroup.position.set(ws.x, ws.r, ws.z);
        body.add(wheelGroup);

        const tire = new THREE.Mesh(new THREE.CylinderGeometry(ws.r, ws.r, ws.w, 22), carbonMat);
        tire.rotation.z = Math.PI / 2;
        tire.castShadow = true;
        wheelGroup.add(tire);

        const disc = new THREE.Mesh(new THREE.CylinderGeometry(ws.r * 0.64, ws.r * 0.64, ws.w * 0.6, 16), alloyMat);
        disc.rotation.z = Math.PI / 2;
        wheelGroup.add(disc);

        const caliper = new THREE.Mesh(new THREE.BoxGeometry(ws.w * 0.72, ws.r * 0.46, ws.r * 0.42), caliperMat);
        caliper.position.set(ws.x > 0 ? 0.02 : -0.02, ws.r * 0.24, -ws.r * 0.32);
        wheelGroup.add(caliper);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, ws.w + 0.02, 10), carbonMat);
        hub.rotation.z = Math.PI / 2;
        wheelGroup.add(hub);

        const sideOffset = ws.x > 0 ? ws.w * 0.46 : -ws.w * 0.46;
        for (let sp = 0; sp < 5; sp++) {
          const ang = (sp / 5) * Math.PI * 2;
          const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, ws.r * 0.66, 0.055), alloyMat);
          spoke.position.set(sideOffset, Math.cos(ang) * ws.r * 0.34, Math.sin(ang) * ws.r * 0.34);
          spoke.rotation.x = ang;
          wheelGroup.add(spoke);
        }
      }
      break;
    }

    case 'rocket': {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 3.2, 14), mat1);
      hull.position.y = 1.9;
      hull.castShadow = true;
      body.add(hull);

      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.56, 1.25, 14), mat2);
      nose.position.y = 4.1;
      body.add(nose);

      const windowMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), glassMat);
      windowMesh.position.set(0, 2.5, -0.5);
      body.add(windowMesh);

      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.7), mat2);
        fin.position.set(Math.sin(a) * 0.72, 0.75, Math.cos(a) * 0.72);
        fin.rotation.y = a;
        body.add(fin);
      }

      const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 10), matGlow);
      thruster.rotation.x = Math.PI;
      thruster.position.y = -0.1;
      body.add(thruster);
      break;
    }

    case 'ufo': {
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.1, 0.45, 22), mat2);
      saucer.scale.set(1, 0.8, 1);
      saucer.position.y = 0.8;
      saucer.castShadow = true;
      body.add(saucer);

      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.16, 10, 24), mat1);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.75;
      body.add(rim);

      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
        glassMat,
      );
      dome.position.y = 0.95;
      body.add(dome);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), matGlow);
        orb.position.set(Math.cos(a) * 1.65, 0.65, Math.sin(a) * 1.65);
        body.add(orb);
      }
      break;
    }

    case 'dragon': {
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.9, 6, 12), mat1);
      torso.rotation.x = Math.PI / 2;
      torso.position.set(0, 1.35, 0);
      torso.castShadow = true;
      body.add(torso);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.15, 10), mat1);
      neck.position.set(0, 1.9, -1.25);
      neck.rotation.x = 0.5;
      body.add(neck);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.95), mat2);
      head.position.set(0, 2.35, -1.75);
      body.add(head);

      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), matGlow);
        eye.position.set(sx * 0.24, 2.45, -2.15);
        body.add(eye);

        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), matGlow);
        horn.position.set(sx * 0.22, 2.75, -1.5);
        horn.rotation.x = -0.5;
        body.add(horn);

        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 1.2), mat2);
        wing.position.set(sx * 1.45, 1.65, -0.1);
        wing.rotation.z = sx * 0.28;
        wing.castShadow = true;
        body.add(wing);
      }

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.1, 8), mat1);
      tail.rotation.x = Math.PI / 2;
      tail.position.set(0, 1.2, 2.0);
      body.add(tail);
      break;
    }

    case 'yeti': {
      const rig = createGuardianRig(contactShadowTex);
      rig.updatePose({ time: 0, distance: 0, isTitle: true, isThreat: false });
      rig.contactShadow.visible = false;
      body.add(rig.root);
      break;
    }

    case 'robot': {
      const chest = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.8), mat1);
      chest.position.y = 1.65;
      chest.castShadow = true;
      body.add(chest);

      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), matGlow);
      core.position.set(0, 1.65, -0.42);
      body.add(core);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.68), mat2);
      head.position.y = 2.6;
      body.add(head);

      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.1), matGlow);
      visor.position.set(0, 2.65, -0.35);
      body.add(visor);

      for (const sx of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 1.0, 10), mat2);
        arm.position.set(sx * 0.82, 1.55, 0);
        body.add(arm);

        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.0, 0.42), mat2);
        leg.position.set(sx * 0.34, 0.5, 0);
        body.add(leg);
      }
      break;
    }

    case 'pyramid': {
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(3.4, 5.2, 4), mat1);
      pyr.rotation.y = Math.PI / 4;
      pyr.position.y = 2.6;
      pyr.castShadow = true;
      pyr.receiveShadow = true;
      body.add(pyr);

      const apex = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.45, 4), matGlow);
      apex.rotation.y = Math.PI / 4;
      apex.position.y = 4.65;
      body.add(apex);

      const base = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.5, 5.8), mat2);
      base.position.y = 0.25;
      body.add(base);
      break;
    }

    case 'tower': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.2, 1.6, 8), mat2);
      base.position.y = 0.8;
      base.castShadow = true;
      body.add(base);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 8.5, 8), mat1);
      shaft.position.y = 5.6;
      shaft.castShadow = true;
      body.add(shaft);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.22, 8, 20), matGlow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 7.4;
      body.add(ring);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.2, 6), matGlow);
      spire.position.y = 11.4;
      body.add(spire);
      break;
    }

    case 'ramp': {
      const wedgeShape = new THREE.Shape();
      wedgeShape.moveTo(0, 0);
      wedgeShape.lineTo(4.6, 0);
      wedgeShape.lineTo(4.6, 1.85);
      wedgeShape.closePath();
      const geo = new THREE.ExtrudeGeometry(wedgeShape, { depth: 3.2, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      geo.translate(-1.6, 0, 2.3);
      const rampMesh = new THREE.Mesh(geo, mat2);
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      body.add(rampMesh);

      for (const sx of [-1.45, 1.45]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 4.9), matGlow);
        rail.position.set(sx, 1.05, 0);
        rail.rotation.x = -0.38;
        body.add(rail);
      }
      const chevron = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 1.4), mat1);
      chevron.position.set(0, 0.98, 0);
      chevron.rotation.x = -0.38;
      body.add(chevron);
      break;
    }

    case 'fountain': {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.9, 0.7, 18), mat1);
      basin.position.y = 0.35;
      basin.castShadow = true;
      body.add(basin);

      const water = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.74, 18), mat2);
      water.position.y = 0.36;
      body.add(water);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 2.2, 12), mat1);
      pillar.position.y = 1.4;
      body.add(pillar);

      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 1), matGlow);
      orb.position.y = 3.0;
      body.add(orb);
      break;
    }

    case 'portal': {
      const outer = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.28, 12, 28), mat2);
      outer.position.y = 2.35;
      outer.castShadow = true;
      body.add(outer);

      const inner = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.14, 10, 28), matGlow);
      inner.position.y = 2.35;
      body.add(inner);

      const coreMat = new THREE.MeshBasicMaterial({
        color: c1,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      });
      const core = new THREE.Mesh(new THREE.CircleGeometry(1.68, 24), coreMat);
      core.position.y = 2.35;
      body.add(core);
      break;
    }

    case 'tree': {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.6, 8), mat2);
      trunk.position.y = 1.8;
      trunk.castShadow = true;
      body.add(trunk);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 5), mat1);
        frond.position.set(Math.cos(a) * 0.9, 3.5, Math.sin(a) * 0.9);
        frond.rotation.z = -Math.cos(a) * 1.15;
        frond.rotation.x = Math.sin(a) * 1.15;
        frond.castShadow = true;
        body.add(frond);
      }
      break;
    }

    default: {
      // Expressive futuristic monument sculpture for any creative prompt
      const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.6, 12), mat2);
      pedestal.position.y = 0.3;
      pedestal.castShadow = true;
      body.add(pedestal);

      const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.85, 0.25, 48, 10), mat1);
      knot.position.y = 2.1;
      knot.castShadow = true;
      body.add(knot);

      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 28), matGlow);
      halo.rotation.x = Math.PI / 3;
      halo.position.y = 2.1;
      body.add(halo);
      break;
    }
  }

  // Ground contact shadow beneath every spawned creation
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.5, 18),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  root.scale.setScalar(bp.scale || 1);
  return root;
}

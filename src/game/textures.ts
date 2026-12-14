import * as THREE from 'three';

export interface GameTextureSet {
  trackAlbedo: THREE.CanvasTexture;
  trackBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  waterAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): GameTextureSet {
  // 1. 3-Lane Ancient Temple Causeway Texture (albedo + bump)
  const trackCanvas = document.createElement('canvas');
  trackCanvas.width = 512;
  trackCanvas.height = 512;
  const tCtx = trackCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base sandstone/basalt slate tone
  tCtx.fillStyle = '#5c554d';
  tCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Subtle stone grain speckles
  for (let i = 0; i < 3200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const v = 76 + ((i * 29) % 34);
    tCtx.fillStyle = `rgb(${v + 12}, ${v + 5}, ${v - 4})`;
    tCtx.fillRect(x, y, 3, 3);

    const bv = 110 + ((i * 17) % 40);
    bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
    bCtx.fillRect(x, y, 3, 3);
  }

  // Carved stone slabs (3 lanes across X, 4 rows along Y)
  const rows = 4;
  const rowH = 512 / rows;
  tCtx.strokeStyle = '#36312c';
  tCtx.lineWidth = 4;
  bCtx.strokeStyle = '#202020';
  bCtx.lineWidth = 5;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    tCtx.beginPath();
    tCtx.moveTo(0, y);
    tCtx.lineTo(512, y);
    tCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(512, y);
    bCtx.stroke();
  }

  // Gold-inlaid lane divider strips at 1/3 and 2/3 width
  const laneX1 = Math.round(512 * 0.345);
  const laneX2 = Math.round(512 * 0.655);
  for (const lx of [laneX1, laneX2]) {
    tCtx.fillStyle = '#c89b3c';
    tCtx.fillRect(lx - 4, 0, 8, 512);
    tCtx.fillStyle = '#3b352e';
    tCtx.fillRect(lx - 7, 0, 3, 512);
    tCtx.fillRect(lx + 4, 0, 3, 512);

    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(lx - 4, 0, 8, 512);
  }

  // Outer carved temple border strips
  tCtx.fillStyle = '#797165';
  tCtx.fillRect(0, 0, 26, 512);
  tCtx.fillRect(486, 0, 26, 512);
  tCtx.fillStyle = '#476b38'; // coastal moss accent along outer edges
  tCtx.fillRect(0, 0, 10, 512);
  tCtx.fillRect(502, 0, 10, 512);

  const trackAlbedo = new THREE.CanvasTexture(trackCanvas);
  trackAlbedo.colorSpace = THREE.SRGBColorSpace;
  trackAlbedo.wrapS = THREE.RepeatWrapping;
  trackAlbedo.wrapT = THREE.RepeatWrapping;
  trackAlbedo.repeat.set(1, 3);
  trackAlbedo.anisotropy = maxAnisotropy;

  const trackBump = new THREE.CanvasTexture(bumpCanvas);
  trackBump.wrapS = THREE.RepeatWrapping;
  trackBump.wrapT = THREE.RepeatWrapping;
  trackBump.repeat.set(1, 3);
  trackBump.anisotropy = maxAnisotropy;

  // 2. Temple Masonry Texture (for monoliths, arches, pillars)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 256;
  stoneCanvas.height = 256;
  const sCtx = stoneCanvas.getContext('2d')!;

  const sBumpCanvas = document.createElement('canvas');
  sBumpCanvas.width = 256;
  sBumpCanvas.height = 256;
  const sbCtx = sBumpCanvas.getContext('2d')!;

  sCtx.fillStyle = '#8b8172';
  sCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#888888';
  sbCtx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = row % 2 === 0 ? 0 : 64;
    sCtx.strokeStyle = '#524b41';
    sCtx.lineWidth = 4;
    sCtx.strokeRect(0, y, 256, 64);
    sbCtx.strokeStyle = '#303030';
    sbCtx.lineWidth = 5;
    sbCtx.strokeRect(0, y, 256, 64);

    for (let x = offset; x < 256; x += 128) {
      sCtx.beginPath();
      sCtx.moveTo(x, y);
      sCtx.lineTo(x, y + 64);
      sCtx.stroke();

      sbCtx.beginPath();
      sbCtx.moveTo(x, y);
      sbCtx.lineTo(x, y + 64);
      sbCtx.stroke();
    }
  }
  // Subtle carved emerald/gold temple runes
  sCtx.fillStyle = 'rgba(212, 168, 67, 0.32)';
  sCtx.fillRect(20, 24, 216, 12);
  sCtx.fillRect(20, 152, 216, 12);

  const stoneAlbedo = new THREE.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = THREE.SRGBColorSpace;
  stoneAlbedo.wrapS = THREE.RepeatWrapping;
  stoneAlbedo.wrapT = THREE.RepeatWrapping;
  stoneAlbedo.anisotropy = maxAnisotropy;

  const stoneBump = new THREE.CanvasTexture(sBumpCanvas);
  stoneBump.wrapS = THREE.RepeatWrapping;
  stoneBump.wrapT = THREE.RepeatWrapping;
  stoneBump.anisotropy = maxAnisotropy;

  // 3. Coastal Lagoon Water Texture
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const wCtx = waterCanvas.getContext('2d')!;
  wCtx.fillStyle = '#0e6d94';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const w = 18 + (i % 26);
    wCtx.fillStyle = i % 3 === 0 ? 'rgba(125, 224, 245, 0.24)' : 'rgba(12, 74, 110, 0.35)';
    wCtx.fillRect(x, y, w, 4);
  }
  const waterAlbedo = new THREE.CanvasTexture(waterCanvas);
  waterAlbedo.colorSpace = THREE.SRGBColorSpace;
  waterAlbedo.wrapS = THREE.RepeatWrapping;
  waterAlbedo.wrapT = THREE.RepeatWrapping;
  waterAlbedo.repeat.set(14, 18);

  // 4. Radial Contact Shadow Texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(6, 12, 24, 0.65)');
  grad.addColorStop(0.55, 'rgba(6, 12, 24, 0.28)');
  grad.addColorStop(1, 'rgba(6, 12, 24, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadowCanvas);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  return {
    trackAlbedo,
    trackBump,
    stoneAlbedo,
    stoneBump,
    waterAlbedo,
    contactShadow,
    dispose: () => {
      trackAlbedo.dispose();
      trackBump.dispose();
      stoneAlbedo.dispose();
      stoneBump.dispose();
      waterAlbedo.dispose();
      contactShadow.dispose();
    },
  };
}

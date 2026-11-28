import * as THREE from 'three';

export interface BackroomsTextureSet {
  wallpaper: THREE.CanvasTexture;
  wallpaperCorrupt: THREE.CanvasTexture;
  carpet: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  poolTiles: THREE.CanvasTexture;
  basementWall: THREE.CanvasTexture;
  prismStreak: THREE.CanvasTexture;
  inflatableYellow: THREE.CanvasTexture;
  inflatableStripes: THREE.CanvasTexture;
  inflatableSpotted: THREE.CanvasTexture;
  monochromeDamask: THREE.CanvasTexture;
  monochromeCarpet: THREE.CanvasTexture;
  floralCarpet: THREE.CanvasTexture;
  doodleWallpaper: THREE.CanvasTexture;
  earthBrownWall: THREE.CanvasTexture;
  stoneBricks: THREE.CanvasTexture;
  concentricRug: THREE.CanvasTexture;
  redPartyCarpet: THREE.CanvasTexture;
  partyMuralWall: THREE.CanvasTexture;
  grungeConcrete: THREE.CanvasTexture;
  smileDoorSign: THREE.CanvasTexture;
  errorGrid: THREE.CanvasTexture;
  crtStaticCanvas: HTMLCanvasElement;
  crtStaticCtx: CanvasRenderingContext2D;
  crtStaticTexture: THREE.CanvasTexture;
  referencePhoto: THREE.Texture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createBackroomsTextures(maxAnisotropy: number): BackroomsTextureSet {
  const anisotropy = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Classic Level 0 Mono-Yellow Arrow/Stripe Wallpaper
  const wpCanvas = document.createElement('canvas');
  wpCanvas.width = 512;
  wpCanvas.height = 512;
  const wpCtx = wpCanvas.getContext('2d')!;

  wpCtx.fillStyle = '#c5b358';
  wpCtx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 64) {
    wpCtx.fillStyle = 'rgba(148, 130, 48, 0.22)';
    wpCtx.fillRect(x, 0, 14, 512);

    wpCtx.strokeStyle = 'rgba(130, 114, 38, 0.34)';
    wpCtx.lineWidth = 3;
    for (let y = 16; y < 512; y += 48) {
      wpCtx.beginPath();
      wpCtx.moveTo(x + 32, y);
      wpCtx.lineTo(x + 44, y + 14);
      wpCtx.lineTo(x + 32, y + 28);
      wpCtx.lineTo(x + 20, y + 14);
      wpCtx.closePath();
      wpCtx.stroke();

      wpCtx.fillStyle = 'rgba(165, 148, 66, 0.32)';
      wpCtx.fillRect(x + 30, y + 32, 4, 10);
    }
  }

  const bottomGrad = wpCtx.createLinearGradient(0, 380, 0, 512);
  bottomGrad.addColorStop(0, 'rgba(72, 62, 22, 0)');
  bottomGrad.addColorStop(1, 'rgba(66, 56, 18, 0.35)');
  wpCtx.fillStyle = bottomGrad;
  wpCtx.fillRect(0, 380, 512, 132);

  const wallpaper = configureTexture(new THREE.CanvasTexture(wpCanvas), anisotropy, 1, 1);

  // 2. Corrupted UV-Glitched Wallpaper
  const wpCorruptCanvas = document.createElement('canvas');
  wpCorruptCanvas.width = 512;
  wpCorruptCanvas.height = 512;
  const wpcCtx = wpCorruptCanvas.getContext('2d')!;
  wpcCtx.drawImage(wpCanvas, 0, 0);
  for (let y = 0; y < 512; y += 16) {
    if (Math.random() > 0.55) {
      const sliceH = 6 + Math.random() * 16;
      const shift = (Math.random() - 0.5) * 80;
      wpcCtx.drawImage(wpCanvas, 0, y, 512, sliceH, shift, y, 512, sliceH);
    }
    if (Math.random() > 0.82) {
      wpcCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,0,255,0.28)' : 'rgba(10,10,10,0.45)';
      wpcCtx.fillRect(Math.random() * 256, y, 120 + Math.random() * 200, 6);
    }
  }
  const wallpaperCorrupt = configureTexture(
    new THREE.CanvasTexture(wpCorruptCanvas),
    anisotropy,
    1,
    1
  );

  // 3. Damp Mustard Loop-Pile Carpet
  const cpCanvas = document.createElement('canvas');
  cpCanvas.width = 512;
  cpCanvas.height = 512;
  const cpCtx = cpCanvas.getContext('2d')!;
  cpCtx.fillStyle = '#9e8d3e';
  cpCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const bright = Math.random() > 0.5;
    cpCtx.fillStyle = bright ? 'rgba(182, 166, 84, 0.28)' : 'rgba(84, 72, 26, 0.32)';
    cpCtx.fillRect(x, y, 3, 3);
  }
  const carpet = configureTexture(new THREE.CanvasTexture(cpCanvas), anisotropy, 12, 12);

  // 4. Drop-Ceiling Acoustic Tiles
  const ceCanvas = document.createElement('canvas');
  ceCanvas.width = 512;
  ceCanvas.height = 512;
  const ceCtx = ceCanvas.getContext('2d')!;
  ceCtx.fillStyle = '#8e8145';
  ceCtx.fillRect(0, 0, 512, 512);
  ceCtx.strokeStyle = '#5c5228';
  ceCtx.lineWidth = 6;
  for (let i = 0; i <= 512; i += 128) {
    ceCtx.beginPath();
    ceCtx.moveTo(i, 0);
    ceCtx.lineTo(i, 512);
    ceCtx.stroke();
    ceCtx.beginPath();
    ceCtx.moveTo(0, i);
    ceCtx.lineTo(512, i);
    ceCtx.stroke();
  }
  for (let i = 0; i < 2000; i++) {
    ceCtx.fillStyle = 'rgba(55, 48, 20, 0.32)';
    ceCtx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const ceiling = configureTexture(new THREE.CanvasTexture(ceCanvas), anisotropy, 8, 8);

  // 5. Poolrooms White Ceramic Grid Tiles
  const ptCanvas = document.createElement('canvas');
  ptCanvas.width = 512;
  ptCanvas.height = 512;
  const ptCtx = ptCanvas.getContext('2d')!;
  ptCtx.fillStyle = '#e7ece8';
  ptCtx.fillRect(0, 0, 512, 512);
  ptCtx.strokeStyle = '#405854';
  ptCtx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 32) {
    ptCtx.beginPath();
    ptCtx.moveTo(i, 0);
    ptCtx.lineTo(i, 512);
    ptCtx.stroke();
    ptCtx.beginPath();
    ptCtx.moveTo(0, i);
    ptCtx.lineTo(512, i);
    ptCtx.stroke();
  }
  const poolTiles = configureTexture(new THREE.CanvasTexture(ptCanvas), anisotropy, 2, 2);

  // 6. Basement Dim Plaster Wall + Prism Rainbow Light Beam
  const bwCanvas = document.createElement('canvas');
  bwCanvas.width = 512;
  bwCanvas.height = 512;
  const bwCtx = bwCanvas.getContext('2d')!;
  bwCtx.fillStyle = '#6e654a';
  bwCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1200; i++) {
    bwCtx.fillStyle = 'rgba(30, 26, 16, 0.08)';
    bwCtx.fillRect(Math.random() * 512, Math.random() * 512, 8, 8);
  }
  const basementWall = configureTexture(new THREE.CanvasTexture(bwCanvas), anisotropy, 1, 1);

  const prCanvas = document.createElement('canvas');
  prCanvas.width = 512;
  prCanvas.height = 256;
  const prCtx = prCanvas.getContext('2d')!;
  const prismGrad = prCtx.createLinearGradient(0, 0, 512, 256);
  prismGrad.addColorStop(0, 'rgba(255, 60, 60, 0)');
  prismGrad.addColorStop(0.2, 'rgba(255, 160, 40, 0.72)');
  prismGrad.addColorStop(0.42, 'rgba(255, 250, 180, 0.85)');
  prismGrad.addColorStop(0.65, 'rgba(60, 210, 255, 0.78)');
  prismGrad.addColorStop(0.85, 'rgba(130, 80, 255, 0.5)');
  prismGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  prCtx.fillStyle = prismGrad;
  prCtx.beginPath();
  prCtx.moveTo(20, 40);
  prCtx.lineTo(480, 165);
  prCtx.lineTo(465, 235);
  prCtx.lineTo(10, 85);
  prCtx.closePath();
  prCtx.fill();
  const prismStreak = configureTexture(new THREE.CanvasTexture(prCanvas), anisotropy, 1, 1);
  prismStreak.wrapS = THREE.ClampToEdgeWrapping;
  prismStreak.wrapT = THREE.ClampToEdgeWrapping;

  // 7. Inflatable Fun Room Textures (Yellow ribbed, B&W stripes, Purple spotted)
  const iyCanvas = document.createElement('canvas');
  iyCanvas.width = 512;
  iyCanvas.height = 512;
  const iyCtx = iyCanvas.getContext('2d')!;
  iyCtx.fillStyle = '#e6c81c';
  iyCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) {
    const g = iyCtx.createLinearGradient(x, 0, x + 64, 0);
    g.addColorStop(0, '#9c8309');
    g.addColorStop(0.25, '#f8e044');
    g.addColorStop(0.5, '#ffe959');
    g.addColorStop(0.75, '#f2d329');
    g.addColorStop(1, '#9c8309');
    iyCtx.fillStyle = g;
    iyCtx.fillRect(x, 0, 64, 512);
  }
  const inflatableYellow = configureTexture(new THREE.CanvasTexture(iyCanvas), anisotropy, 6, 6);

  const isCanvas = document.createElement('canvas');
  isCanvas.width = 512;
  isCanvas.height = 512;
  const isCtx = isCanvas.getContext('2d')!;
  for (let y = 0; y < 512; y += 64) {
    isCtx.fillStyle = (y / 64) % 2 === 0 ? '#111114' : '#f2eee2';
    isCtx.fillRect(0, y, 512, 64);
  }
  const inflatableStripes = configureTexture(new THREE.CanvasTexture(isCanvas), anisotropy, 1, 4);

  const spCanvas = document.createElement('canvas');
  spCanvas.width = 512;
  spCanvas.height = 512;
  const spCtx = spCanvas.getContext('2d')!;
  spCtx.fillStyle = '#d12c9b';
  spCtx.fillRect(0, 0, 512, 512);
  const dotColors = ['#f5d925', '#25c4f5', '#2fe060', '#f53838'];
  for (let i = 0; i < 42; i++) {
    spCtx.fillStyle = dotColors[i % dotColors.length];
    spCtx.beginPath();
    spCtx.arc(
      ((i * 97) % 460) + 26,
      ((i * 151) % 460) + 26,
      18 + (i % 3) * 6,
      0,
      Math.PI * 2
    );
    spCtx.fill();
  }
  const inflatableSpotted = configureTexture(new THREE.CanvasTexture(spCanvas), anisotropy, 1, 2);

  // 8. Monochrome Level -1 Hotel Damask Wallpaper & Carpet
  const mdCanvas = document.createElement('canvas');
  mdCanvas.width = 512;
  mdCanvas.height = 512;
  const mdCtx = mdCanvas.getContext('2d')!;
  mdCtx.fillStyle = '#9a9a9a';
  mdCtx.fillRect(0, 0, 512, 512);
  mdCtx.strokeStyle = '#737373';
  mdCtx.lineWidth = 3;
  for (let x = 32; x < 512; x += 64) {
    for (let y = 32; y < 512; y += 64) {
      mdCtx.beginPath();
      mdCtx.arc(x, y, 18, 0, Math.PI * 2);
      mdCtx.stroke();
      mdCtx.beginPath();
      mdCtx.moveTo(x, y - 24);
      mdCtx.lineTo(x, y + 24);
      mdCtx.stroke();
    }
  }
  // Wainscoting chair rail at bottom
  mdCtx.fillStyle = '#c8c8c8';
  mdCtx.fillRect(0, 355, 512, 16);
  mdCtx.fillStyle = '#7f7f7f';
  mdCtx.fillRect(0, 371, 512, 141);
  const monochromeDamask = configureTexture(new THREE.CanvasTexture(mdCanvas), anisotropy, 1, 1);

  const mcCanvas = document.createElement('canvas');
  mcCanvas.width = 512;
  mcCanvas.height = 512;
  const mcCtx = mcCanvas.getContext('2d')!;
  mcCtx.fillStyle = '#1f1f1f';
  mcCtx.fillRect(0, 0, 512, 512);
  mcCtx.strokeStyle = '#5c5c5c';
  mcCtx.lineWidth = 4;
  for (let x = 32; x < 512; x += 64) {
    for (let y = 32; y < 512; y += 64) {
      mcCtx.strokeRect(x - 16, y - 16, 32, 32);
    }
  }
  const monochromeCarpet = configureTexture(new THREE.CanvasTexture(mcCanvas), anisotropy, 8, 12);

  // 9. Floral Playplace Carpet (Teal & Crimson)
  const fcCanvas = document.createElement('canvas');
  fcCanvas.width = 512;
  fcCanvas.height = 512;
  const fcCtx = fcCanvas.getContext('2d')!;
  fcCtx.fillStyle = '#29494c';
  fcCtx.fillRect(0, 0, 512, 512);
  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 64) {
      // Crimson petals
      fcCtx.fillStyle = (x + y) % 128 === 0 ? '#9c3626' : '#ba5e33';
      for (let p = 0; p < 5; p++) {
        const ang = (p / 5) * Math.PI * 2;
        fcCtx.beginPath();
        fcCtx.arc(x + Math.cos(ang) * 14, y + Math.sin(ang) * 14, 9, 0, Math.PI * 2);
        fcCtx.fill();
      }
      fcCtx.fillStyle = '#e0b35a';
      fcCtx.beginPath();
      fcCtx.arc(x, y, 6, 0, Math.PI * 2);
      fcCtx.fill();
      // Leaves
      fcCtx.fillStyle = '#4e7346';
      fcCtx.fillRect(x + 20, y - 22, 12, 6);
    }
  }
  const floralCarpet = configureTexture(new THREE.CanvasTexture(fcCanvas), anisotropy, 7, 7);

  // 10. Doodle Mustard Wallpaper
  const dwCanvas = document.createElement('canvas');
  dwCanvas.width = 512;
  dwCanvas.height = 512;
  const dwCtx = dwCanvas.getContext('2d')!;
  dwCtx.fillStyle = '#b79737';
  dwCtx.fillRect(0, 0, 512, 512);
  dwCtx.strokeStyle = 'rgba(130, 56, 28, 0.45)';
  dwCtx.lineWidth = 2.5;
  for (let i = 0; i < 36; i++) {
    const cx = ((i * 113) % 440) + 36;
    const cy = ((i * 179) % 440) + 36;
    dwCtx.beginPath();
    dwCtx.arc(cx, cy, 14 + (i % 3) * 6, 0, Math.PI * 2);
    dwCtx.stroke();
    dwCtx.beginPath();
    dwCtx.moveTo(cx - 10, cy + 16);
    dwCtx.lineTo(cx + 12, cy - 12);
    dwCtx.stroke();
  }
  const doodleWallpaper = configureTexture(new THREE.CanvasTexture(dwCanvas), anisotropy, 1, 1);

  // 11. Earthy Brown Vault Wall & Catacomb Stone Bricks & Concentric Rug
  const ebCanvas = document.createElement('canvas');
  ebCanvas.width = 512;
  ebCanvas.height = 512;
  const ebCtx = ebCanvas.getContext('2d')!;
  ebCtx.fillStyle = '#3d2c1e';
  ebCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1800; i++) {
    ebCtx.fillStyle =
      i % 2 === 0 ? 'rgba(20, 14, 9, 0.25)' : 'rgba(92, 68, 46, 0.18)';
    ebCtx.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      6 + Math.random() * 14,
      6 + Math.random() * 14
    );
  }
  const earthBrownWall = configureTexture(new THREE.CanvasTexture(ebCanvas), anisotropy, 1, 1);

  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 512;
  sbCanvas.height = 512;
  const sbCtx = sbCanvas.getContext('2d')!;
  sbCtx.fillStyle = '#2b2722';
  sbCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    const offset = (row % 2) * 32;
    for (let col = -1; col < 9; col++) {
      const x = col * 64 + offset;
      const shade = 68 + ((row * 17 + col * 31) % 34);
      sbCtx.fillStyle = `rgb(${shade + 10}, ${shade + 4}, ${shade - 4})`;
      sbCtx.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  const stoneBricks = configureTexture(new THREE.CanvasTexture(sbCanvas), anisotropy, 2, 2);

  const crCanvas = document.createElement('canvas');
  crCanvas.width = 512;
  crCanvas.height = 512;
  const crCtx = crCanvas.getContext('2d')!;
  crCtx.clearRect(0, 0, 512, 512);
  const rings: Array<[number, string]> = [
    [248, '#2b2017'],
    [232, '#e2dac9'],
    [212, '#3d2d20'],
    [194, '#dcd2be'],
    [172, '#35261b'],
    [152, '#e5ddcc'],
    [126, '#3a2a1d'],
  ];
  for (const [r, col] of rings) {
    crCtx.fillStyle = col;
    crCtx.beginPath();
    crCtx.arc(256, 256, r, 0, Math.PI * 2);
    crCtx.fill();
  }
  const concentricRug = configureTexture(new THREE.CanvasTexture(crCanvas), anisotropy, 1, 1);
  concentricRug.wrapS = THREE.ClampToEdgeWrapping;
  concentricRug.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Red Party Room Carpet & Cartoon Mural Wall
  const rpCanvas = document.createElement('canvas');
  rpCanvas.width = 512;
  rpCanvas.height = 512;
  const rpCtx = rpCanvas.getContext('2d')!;
  rpCtx.fillStyle = '#a81c18';
  rpCtx.fillRect(0, 0, 512, 512);
  // Road tracks & arcade prints
  rpCtx.strokeStyle = 'rgba(245, 224, 175, 0.28)';
  rpCtx.lineWidth = 6;
  rpCtx.setLineDash([16, 14]);
  rpCtx.strokeRect(48, 48, 416, 416);
  rpCtx.setLineDash([]);
  const patchColors = ['#1f4b8f', '#f0b829', '#2b7a3d', '#1c1c20'];
  for (let i = 0; i < 28; i++) {
    rpCtx.fillStyle = patchColors[i % patchColors.length];
    rpCtx.fillRect((i * 89) % 460, (i * 137) % 460, 28, 16);
  }
  const redPartyCarpet = configureTexture(new THREE.CanvasTexture(rpCanvas), anisotropy, 6, 6);

  const pmCanvas = document.createElement('canvas');
  pmCanvas.width = 512;
  pmCanvas.height = 256;
  const pmCtx = pmCanvas.getContext('2d')!;
  pmCtx.fillStyle = '#cfc38f';
  pmCtx.fillRect(0, 0, 512, 256);
  // Cartoon yellow guy
  pmCtx.fillStyle = '#e3cc32';
  pmCtx.fillRect(62, 72, 34, 62);
  pmCtx.fillStyle = '#25398c';
  pmCtx.fillRect(62, 134, 34, 38);
  pmCtx.fillStyle = '#181818';
  pmCtx.fillRect(72, 84, 5, 5);
  pmCtx.fillRect(83, 84, 5, 5);
  // Smiling cheese wedge
  pmCtx.fillStyle = '#e08e24';
  pmCtx.beginPath();
  pmCtx.moveTo(165, 150);
  pmCtx.lineTo(192, 82);
  pmCtx.lineTo(212, 150);
  pmCtx.closePath();
  pmCtx.fill();
  // Blue elephant holding red balloon
  pmCtx.fillStyle = '#7bb9bd';
  pmCtx.beginPath();
  pmCtx.arc(325, 108, 34, 0, Math.PI * 2);
  pmCtx.fill();
  pmCtx.fillStyle = '#d92828';
  pmCtx.beginPath();
  pmCtx.arc(356, 52, 18, 0, Math.PI * 2);
  pmCtx.fill();
  // Green mouse
  pmCtx.fillStyle = '#538a40';
  pmCtx.fillRect(425, 84, 40, 86);
  const partyMuralWall = configureTexture(new THREE.CanvasTexture(pmCanvas), anisotropy, 1, 1);

  // 13. The Smile Room Grunge Concrete & Sign
  const gcCanvas = document.createElement('canvas');
  gcCanvas.width = 512;
  gcCanvas.height = 512;
  const gcCtx = gcCanvas.getContext('2d')!;
  gcCtx.fillStyle = '#2a2e25';
  gcCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    gcCtx.fillStyle =
      i % 3 === 0 ? 'rgba(10, 12, 9, 0.35)' : 'rgba(65, 72, 54, 0.2)';
    gcCtx.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      4 + Math.random() * 18,
      4 + Math.random() * 18
    );
  }
  // Grimy wainscoting line
  gcCtx.fillStyle = 'rgba(15, 17, 12, 0.55)';
  gcCtx.fillRect(0, 310, 512, 16);
  const grungeConcrete = configureTexture(new THREE.CanvasTexture(gcCanvas), anisotropy, 1, 1);

  const sdCanvas = document.createElement('canvas');
  sdCanvas.width = 512;
  sdCanvas.height = 192;
  const sdCtx = sdCanvas.getContext('2d')!;
  sdCtx.fillStyle = '#303429';
  sdCtx.fillRect(0, 0, 512, 192);
  sdCtx.fillStyle = 'rgba(155, 28, 28, 0.88)';
  sdCtx.font = 'bold 42px "Chakra Petch", sans-serif';
  sdCtx.textAlign = 'center';
  sdCtx.textBaseline = 'middle';
  sdCtx.fillText('THE', 256, 44);
  sdCtx.fillText('SMILE', 256, 98);
  sdCtx.fillText('ROOM', 256, 152);
  const smileDoorSign = configureTexture(new THREE.CanvasTexture(sdCanvas), anisotropy, 1, 1);
  smileDoorSign.wrapS = THREE.ClampToEdgeWrapping;
  smileDoorSign.wrapT = THREE.ClampToEdgeWrapping;

  // 14. Missing-Texture Error Checkerboard
  const erCanvas = document.createElement('canvas');
  erCanvas.width = 256;
  erCanvas.height = 256;
  const erCtx = erCanvas.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < 256; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      const even = ((x / sq) + (y / sq)) % 2 === 0;
      erCtx.fillStyle = even ? '#d900d9' : '#111014';
      erCtx.fillRect(x, y, sq, sq);
    }
  }
  const errorGrid = configureTexture(new THREE.CanvasTexture(erCanvas), anisotropy, 2, 2);

  // 15. Dynamic CRT Static Texture
  const crtStaticCanvas = document.createElement('canvas');
  crtStaticCanvas.width = 128;
  crtStaticCanvas.height = 96;
  const crtStaticCtx = crtStaticCanvas.getContext('2d')!;
  const crtStaticTexture = new THREE.CanvasTexture(crtStaticCanvas);
  crtStaticTexture.colorSpace = THREE.SRGBColorSpace;
  crtStaticTexture.magFilter = THREE.NearestFilter;

  // 16. User's uploaded Level 0 reference photo
  const texLoader = new THREE.TextureLoader();
  const referencePhoto = texLoader.load('/assets/aistudio/images__6__f3e29817.jfif');
  referencePhoto.colorSpace = THREE.SRGBColorSpace;
  referencePhoto.anisotropy = anisotropy;

  const allTextures = [
    wallpaper,
    wallpaperCorrupt,
    carpet,
    ceiling,
    poolTiles,
    basementWall,
    prismStreak,
    inflatableYellow,
    inflatableStripes,
    inflatableSpotted,
    monochromeDamask,
    monochromeCarpet,
    floralCarpet,
    doodleWallpaper,
    earthBrownWall,
    stoneBricks,
    concentricRug,
    redPartyCarpet,
    partyMuralWall,
    grungeConcrete,
    smileDoorSign,
    errorGrid,
    crtStaticTexture,
    referencePhoto,
  ];

  return {
    wallpaper,
    wallpaperCorrupt,
    carpet,
    ceiling,
    poolTiles,
    basementWall,
    prismStreak,
    inflatableYellow,
    inflatableStripes,
    inflatableSpotted,
    monochromeDamask,
    monochromeCarpet,
    floralCarpet,
    doodleWallpaper,
    earthBrownWall,
    stoneBricks,
    concentricRug,
    redPartyCarpet,
    partyMuralWall,
    grungeConcrete,
    smileDoorSign,
    errorGrid,
    crtStaticCanvas,
    crtStaticCtx,
    crtStaticTexture,
    referencePhoto,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}

export function createGraffitiTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 256);

  ctx.fillStyle = 'rgba(28, 22, 12, 0.84)';
  ctx.font = 'bold 38px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const lines = text.split('\n');
  lines.forEach((line, idx) => {
    const y = 128 + (idx - (lines.length - 1) / 2) * 52;
    ctx.save();
    ctx.translate(256, y);
    ctx.rotate((Math.random() - 0.5) * 0.06);
    ctx.fillText(line, 0, 0);
    ctx.fillStyle = 'rgba(130, 18, 18, 0.45)';
    ctx.fillText(line, 3, 2);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

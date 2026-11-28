import * as THREE from 'three';
import { createAnomaly } from './anomalies';
import { createEntityMonster, type MonsterInstance } from './monsters';
import { createGraffitiTexture, type BackroomsTextureSet } from './textures';
import type {
  AABB2D,
  AnomalyCategory,
  AnomalyInstance,
  MonsterArchetype,
  RoomMutation,
  RoomTheme,
} from './types';

export interface GeneratedRoom {
  roomNumber: number;
  roomLabel: string;
  theme: RoomTheme;
  themeLabel: string;
  mutation: RoomMutation;
  mutationLabel: string;
  group: THREE.Group;
  colliders: AABB2D[];
  anomalies: AnomalyInstance[];
  monster: MonsterInstance;
  spawnPosition: THREE.Vector3;
  loopTriggerBox: AABB2D;
  ceilingLights: Array<{
    panelMat: THREE.MeshStandardMaterial;
    light?: THREE.PointLight;
    flickerSpeed: number;
    flickerBias: number;
  }>;
  wallTimeUniform: { value: number };
  fogColorHex: number;
  fogDensity: number;
  dispose: () => void;
}

const THEME_ORDER: RoomTheme[] = [
  'nivel_0_amarela',
  'poolrooms',
  'piscina_bolinhas',
  'tuneis_floral',
  'porao_poltrona',
  'camara_tijolos',
  'festa_inflavel',
  'sala_festa_vermelha',
  'corredor_monocromo',
  'smile_room',
];

const THEME_LABELS: Record<RoomTheme, string> = {
  nivel_0_amarela: 'Nível 0 · Sala Amarela',
  poolrooms: 'Nível 37 · Poolrooms',
  piscina_bolinhas: 'Nível Play · Piscina de Bolinhas',
  tuneis_floral: 'Nível 283 · Túneis e Carpete Floral',
  porao_poltrona: 'Porão · Sala da Poltrona',
  camara_tijolos: 'Subsolo · Câmara dos Tijolos',
  festa_inflavel: 'Nível Fun · Sala Inflável',
  sala_festa_vermelha: 'Nível Fun · Salão Vermelho (=)',
  corredor_monocromo: 'Nível -1 · Corredor Cinza',
  smile_room: 'Entidade · The Smile Room',
};

const MUTATION_LABELS: Record<RoomMutation, string> = {
  normal_hum: 'Zumbido Fluorescente Estável',
  luz_piscando: 'Oscilação Elétrica Crítica',
  paredes_respirando: 'Distorção de Malha nas Paredes',
  gravidade_torta: 'Eixo Gravitacional Instável',
  luz_doentia: 'Espectro Anômalo',
  neblina_densa: 'Neblina Espessa de Saturação',
};

const ALL_ANOMALIES: AnomalyCategory[] = [
  'cadeira_bugada',
  'tv_glitch',
  'porta_falsa',
  'pilar_corrompido',
  'luz_bugada',
  'entidade_tpose',
  'escada_impossivel',
  'relogio_louco',
  'quadro_recursivo',
  'bloco_erro',
  'telefone_fantasma',
  'buraco_void',
  'gravidade_quebrada',
  'eco_geometrico',
  'balao_carnivoro',
  'poltrona_prisma',
  'mariposa_presa',
  'olhos_flutuantes',
  'tunel_brinquedo',
  'mesa_festa_vazia',
];

const THEME_MONSTERS: Record<RoomTheme, MonsterArchetype> = {
  nivel_0_amarela: 'bacteria',
  poolrooms: 'smiler',
  piscina_bolinhas: 'clump',
  tuneis_floral: 'hound',
  porao_poltrona: 'death_moth',
  camara_tijolos: 'red_kin',
  festa_inflavel: 'partygoer',
  sala_festa_vermelha: 'partygoer',
  corredor_monocromo: 'faceling',
  smile_room: 'smile_crawler',
};

const MONSTER_CYCLE: MonsterArchetype[] = [
  'bacteria',
  'smiler',
  'clump',
  'hound',
  'death_moth',
  'red_kin',
  'partygoer',
  'faceling',
  'smile_crawler',
];

const GRAFFITI_LINES = [
  'NÃO TEM SAÍDA',
  'VOCÊ JÁ ESTEVE AQUI',
  'SALA 0 // LOOP',
  'OLHE PARA TRÁS',
  'PAREDE SEM COLISÃO?',
  'CORRA QUANDO OUVIR PASSOS',
  'A LUZ NÃO DESLIGA',
];

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildRoom(
  roomNumber: number,
  textures: BackroomsTextureSet,
  isSoftwareGl: boolean
): GeneratedRoom {
  const rand = seededRandom(roomNumber * 7919 + 1337);
  const group = new THREE.Group();
  const colliders: AABB2D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const theme = THEME_ORDER[(roomNumber - 1) % THEME_ORDER.length];
  const themeLabel = THEME_LABELS[theme];

  const isMonochromeCorridor = theme === 'corredor_monocromo';
  const width = isMonochromeCorridor ? 10 : 22;
  const depth = isMonochromeCorridor ? 32 : 26;
  const halfW = width / 2;
  const halfD = depth / 2;
  const ceilingHeight =
    theme === 'festa_inflavel' || theme === 'piscina_bolinhas'
      ? 4.0
      : theme === 'porao_poltrona' || theme === 'camara_tijolos'
        ? 2.85
        : roomNumber % 4 === 0
          ? 2.75
          : 3.35;

  const mutations: RoomMutation[] = [
    'normal_hum',
    'luz_piscando',
    'paredes_respirando',
    'gravidade_torta',
    'luz_doentia',
    'neblina_densa',
  ];
  const mutation: RoomMutation =
    roomNumber === 1
      ? 'luz_piscando'
      : mutations[(roomNumber + Math.floor(rand() * 3)) % mutations.length];

  const wallTimeUniform = { value: 0 };

  // Theme-specific materials
  let wallMap: THREE.Texture = textures.wallpaper;
  let floorMap: THREE.Texture | null = textures.carpet;
  let floorSolidColor = 0xffffff;
  let ceilingColorHex = 0x8e8145;
  let trimColorHex = 0x4f4421;
  let fogColorHex = 0x7a6c30;
  let fogDensity = mutation === 'neblina_densa' ? 0.105 : 0.052;
  let lightTint = mutation === 'luz_doentia' ? 0xd9ff9a : 0xfffce0;

  if (theme === 'poolrooms') {
    wallMap = textures.poolTiles;
    floorMap = textures.poolTiles;
    ceilingColorHex = 0x9ac0b3;
    trimColorHex = 0x457d73;
    fogColorHex = 0x5c8c7e;
    fogDensity = 0.048;
    lightTint = 0xdffef4;
  } else if (theme === 'piscina_bolinhas') {
    wallMap = textures.basementWall;
    floorMap = null;
    floorSolidColor = 0x5f7d64;
    ceilingColorHex = 0x394d3c;
    trimColorHex = 0x475e4b;
    fogColorHex = 0x425946;
    fogDensity = 0.055;
    lightTint = 0xdff8e4;
  } else if (theme === 'tuneis_floral') {
    wallMap = textures.doodleWallpaper;
    floorMap = textures.floralCarpet;
    ceilingColorHex = 0x8c8456;
    trimColorHex = 0xdcd6c6;
    fogColorHex = 0x594d25;
    fogDensity = 0.058;
    lightTint = 0xffe8a6;
  } else if (theme === 'porao_poltrona') {
    wallMap = textures.basementWall;
    floorMap = textures.carpet;
    ceilingColorHex = 0x4a4536;
    trimColorHex = 0x2a2419;
    fogColorHex = 0x2c271a;
    fogDensity = 0.072;
    lightTint = 0xffe29c;
  } else if (theme === 'camara_tijolos') {
    wallMap = textures.earthBrownWall;
    floorMap = null;
    floorSolidColor = 0x4a3826;
    ceilingColorHex = 0x857f73;
    trimColorHex = 0x291e14;
    fogColorHex = 0x261c12;
    fogDensity = 0.062;
    lightTint = 0xffe0ad;
  } else if (theme === 'festa_inflavel') {
    wallMap = textures.inflatableSpotted;
    floorMap = textures.inflatableYellow;
    ceilingColorHex = 0x0b0a0e;
    trimColorHex = 0x191722;
    fogColorHex = 0x12101a;
    fogDensity = 0.052;
    lightTint = 0xfff0c4;
  } else if (theme === 'sala_festa_vermelha') {
    wallMap = textures.partyMuralWall;
    floorMap = textures.redPartyCarpet;
    ceilingColorHex = 0x999076;
    trimColorHex = 0x473f33;
    fogColorHex = 0x4c1714;
    fogDensity = 0.048;
    lightTint = 0xfff5d4;
  } else if (theme === 'corredor_monocromo') {
    wallMap = textures.monochromeDamask;
    floorMap = textures.monochromeCarpet;
    ceilingColorHex = 0x787878;
    trimColorHex = 0xd0d0d0;
    fogColorHex = 0x3b3b3b;
    fogDensity = 0.068;
    lightTint = 0xf5f5f5;
  } else if (theme === 'smile_room') {
    wallMap = textures.grungeConcrete;
    floorMap = textures.grungeConcrete;
    ceilingColorHex = 0x1e211a;
    trimColorHex = 0x151712;
    fogColorHex = 0x161913;
    fogDensity = 0.078;
    lightTint = 0xffd2cc;
  }

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap,
    color: theme === 'piscina_bolinhas' ? 0x6f9475 : 0xffffff,
    roughness: theme === 'festa_inflavel' ? 0.32 : theme === 'poolrooms' ? 0.25 : 0.85,
    metalness: theme === 'poolrooms' ? 0.08 : 0.02,
  });

  if (mutation === 'paredes_respirando') {
    wallMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = wallTimeUniform;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           float wave = sin(position.y * 2.5 + uTime * 2.2) * cos(position.x * 1.4 + uTime * 1.5);
           transformed.x += wave * 0.042;
           transformed.z += sin(position.y * 3.0 - uTime * 1.8) * 0.032;`
        );
    };
  }

  const trimMat = new THREE.MeshStandardMaterial({
    color: trimColorHex,
    roughness: 0.65,
    metalness: 0.08,
  });

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMap ?? undefined,
    color: floorSolidColor,
    roughness: theme === 'festa_inflavel' ? 0.28 : 0.92,
    metalness: 0.04,
  });

  const ceilingMat =
    theme === 'nivel_0_amarela' ||
    theme === 'porao_poltrona' ||
    theme === 'tuneis_floral'
      ? new THREE.MeshStandardMaterial({
          map: textures.ceiling,
          color: theme === 'porao_poltrona' ? 0x7a725a : 0xffffff,
          roughness: 0.88,
        })
      : new THREE.MeshStandardMaterial({
          color: ceilingColorHex,
          roughness: 0.85,
        });

  disposables.push(wallMat, trimMat, floorMat, ceilingMat);

  // Floor & Ceiling
  const floorGeo = new THREE.PlaneGeometry(width, depth);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Poolrooms translucent turquoise water plane
  if (theme === 'poolrooms') {
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0ec79c,
      transparent: true,
      opacity: 0.56,
      roughness: 0.08,
      metalness: 0.18,
    });
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = wallTimeUniform;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           transformed.z += sin(position.x * 2.4 + uTime * 2.4) * 0.018;`
        );
    };
    disposables.push(waterMat);
    const waterGeo = new THREE.PlaneGeometry(width, depth, 24, 24);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = 0.09;
    group.add(waterMesh);
  }

  const ceilingGeo = new THREE.PlaneGeometry(width, depth);
  ceilingGeo.rotateX(Math.PI / 2);
  const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
  ceilingMesh.position.y = ceilingHeight;
  group.add(ceilingMesh);

  // Wall / Pillar helper
  const addWallBlock = (
    x: number,
    z: number,
    w: number,
    d: number,
    h = ceilingHeight,
    customMat?: THREE.Material
  ) => {
    const wallGeo = new THREE.BoxGeometry(w, h, d);
    const uvAttr = wallGeo.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      uvAttr.setXY(i, u * Math.max(w, d) * 0.38, v * (h / 3.0));
    }
    const mesh = new THREE.Mesh(wallGeo, customMat ?? wallMat);
    mesh.position.set(x, h / 2, z);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = true;
    group.add(mesh);

    const trimGeo = new THREE.BoxGeometry(w + 0.04, 0.14, d + 0.04);
    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(x, 0.07, z);
    group.add(trim);

    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    });
  };

  // Outer perimeter walls
  const wallThick = 0.6;
  addWallBlock(0, halfD + wallThick / 2, width + wallThick * 2, wallThick);
  addWallBlock(0, -halfD - wallThick / 2, width + wallThick * 2, wallThick);
  addWallBlock(-halfW - wallThick / 2, 0, wallThick, depth);
  addWallBlock(halfW + wallThick / 2, 0, wallThick, depth);

  // Looping Corridor Alcove at North end
  const exitX = isMonochromeCorridor ? 0 : ((roomNumber % 3) - 1) * 3.8;
  addWallBlock(exitX - 2.3, -halfD + 2.6, 0.8, 4.6);
  addWallBlock(exitX + 2.3, -halfD + 2.6, 0.8, 4.6);

  // Biome-specific architecture!
  if (theme === 'poolrooms') {
    // Curved white-tiled cylindrical pool pillars
    const cylPositions: Array<[number, number, number]> = [
      [-5.2, 4.4, 1.05],
      [4.8, 4.0, 1.15],
      [-5.5, -2.6, 1.1],
      [5.0, -2.4, 1.1],
      [0.0, 0.2, 0.95],
      [-7.6, -6.5, 0.9],
      [7.6, -6.5, 0.9],
    ];
    for (const [cx, cz, rad] of cylPositions) {
      const cylGeo = new THREE.CylinderGeometry(rad, rad, ceilingHeight, 24);
      const cyl = new THREE.Mesh(cylGeo, wallMat);
      cyl.position.set(cx, ceilingHeight / 2, cz);
      cyl.receiveShadow = true;
      group.add(cyl);
      colliders.push({
        minX: cx - rad,
        maxX: cx + rad,
        minZ: cz - rad,
        maxZ: cz + rad,
      });
    }
  } else if (theme === 'porao_poltrona') {
    // Basement high green cellar windows + chromatic rainbow light streaks on wall & floor
    const winMat = new THREE.MeshBasicMaterial({ color: 0xb7f7d8 });
    const prismMat = new THREE.MeshBasicMaterial({
      map: textures.prismStreak,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(winMat, prismMat);

    for (let i = 0; i < 4; i++) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), winMat);
      pane.position.set(-halfW + 0.04, ceilingHeight - 0.52, -3 + i * 1.5);
      pane.rotation.y = Math.PI / 2;
      group.add(pane);
    }

    const wallPrism = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.5), prismMat);
    wallPrism.position.set(halfW - 0.04, 1.4, 2.2);
    wallPrism.rotation.y = -Math.PI / 2;
    group.add(wallPrism);

    const floorPrism = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.9), prismMat);
    floorPrism.rotation.x = -Math.PI / 2;
    floorPrism.position.set(4.5, 0.02, 2.2);
    group.add(floorPrism);

    // Sparse dim basement pillars
    addWallBlock(-4.8, 1.2, 1.4, 4.2);
    addWallBlock(5.2, -2.5, 1.4, 3.8);
  } else if (theme === 'festa_inflavel') {
    // Inflatable striped arches + purple spotted columns + green inflatable cactus
    const stripeMat = new THREE.MeshStandardMaterial({
      map: textures.inflatableStripes,
      roughness: 0.25,
    });
    const greenCactusMat = new THREE.MeshStandardMaterial({
      color: 0x1f8f3a,
      roughness: 0.28,
    });
    disposables.push(stripeMat, greenCactusMat);

    const pillarCoords: Array<[number, number]> = [
      [-4.6, 4.5],
      [4.6, 4.5],
      [-4.6, -2.2],
      [4.6, -2.2],
      [0, 1.0],
    ];
    for (const [px, pz] of pillarCoords) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.1, 16), wallMat);
      base.position.set(px, 0.55, pz);
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, ceilingHeight - 1.1, 16),
        px === 0 ? stripeMat : wallMat
      );
      col.position.set(px, 1.1 + (ceilingHeight - 1.1) / 2, pz);
      group.add(base, col);
      colliders.push({
        minX: px - 0.95,
        maxX: px + 0.95,
        minZ: pz - 0.95,
        maxZ: pz + 0.95,
      });
    }

    // Overhead black & white striped inflatable tubes
    for (const zPos of [4.5, -2.2]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 9.2, 16), stripeMat);
      beam.rotation.z = Math.PI / 2;
      beam.position.set(0, ceilingHeight - 0.65, zPos);
      group.add(beam);
    }

    // Decorative green inflatable cactus arms on center pillar
    const cArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.85, 6, 10), greenCactusMat);
    cArmL.position.set(-0.95, 1.45, 1.0);
    cArmL.rotation.z = 0.5;
    const cArmR = cArmL.clone();
    cArmR.position.set(0.95, 1.45, 1.0);
    cArmR.rotation.z = -0.5;
      group.add(cArmL, cArmR);
  } else if (theme === 'piscina_bolinhas') {
    // Sea of mint/sage plastic balls via InstancedMesh + curved slide tube + glowing neon arch
    const ballGeo = new THREE.SphereGeometry(0.18, 10, 10);
    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.04,
    });
    const ballCount = 460;
    const ballField = new THREE.InstancedMesh(ballGeo, ballMat, ballCount);
    const dummy = new THREE.Object3D();
    const ballColor = new THREE.Color();
    for (let i = 0; i < ballCount; i++) {
      const bx = (rand() - 0.5) * (width - 1.2);
      const bz = (rand() - 0.5) * (depth - 1.6);
      const by = 0.14 + rand() * 0.06;
      const sc = 0.85 + rand() * 0.3;
      dummy.position.set(bx, by, bz);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      ballField.setMatrixAt(i, dummy.matrix);
      ballColor.setHSL(0.36 + (rand() - 0.5) * 0.04, 0.22, 0.72 + (rand() - 0.5) * 0.12);
      ballField.setColorAt(i, ballColor);
    }
    ballField.instanceMatrix.needsUpdate = true;
    if (ballField.instanceColor) ballField.instanceColor.needsUpdate = true;
    ballField.computeBoundingSphere();
    group.add(ballField);

    // Curved sage slide tube descending on left
    const slideMat = new THREE.MeshStandardMaterial({
      color: 0x7c977e,
      roughness: 0.24,
      metalness: 0.12,
    });
    const whitePadMat = new THREE.MeshStandardMaterial({
      color: 0xe6ebe4,
      roughness: 0.78,
    });
    const archGlowMat = new THREE.MeshBasicMaterial({ color: 0xecfff2 });
    const ductMat = new THREE.MeshStandardMaterial({
      color: 0x4f6853,
      roughness: 0.55,
      metalness: 0.35,
    });
    disposables.push(ballMat, slideMat, whitePadMat, archGlowMat, ductMat);

    const slideCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-8.2, 3.3, -4.5),
      new THREE.Vector3(-6.2, 2.55, -2.5),
      new THREE.Vector3(-6.9, 1.45, 0.4),
      new THREE.Vector3(-5.8, 0.65, 2.6),
    ]);
    const slideTube = new THREE.Mesh(
      new THREE.TubeGeometry(slideCurve, 28, 0.65, 14, false),
      slideMat
    );
    group.add(slideTube);

    const supportPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.46, 2.5, 14),
      whitePadMat
    );
    supportPillar.position.set(-6.9, 1.25, 0.4);
    group.add(supportPillar);
    colliders.push({
      minX: -7.6,
      maxX: -6.0,
      minZ: -0.3,
      maxZ: 1.2,
    });

    // Glowing curved light arch on far right wall
    const archMesh = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.07, 8, 28, Math.PI),
      archGlowMat
    );
    archMesh.position.set(5.2, 0.2, -halfD + 0.12);
    group.add(archMesh);

    // Industrial ceiling air duct
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, width - 2, 12), ductMat);
    duct.rotation.z = Math.PI / 2;
    duct.position.set(0, ceilingHeight - 0.55, -5.5);
    group.add(duct);
  } else if (theme === 'tuneis_floral') {
    // Colorful giant plastic crawl tubes along the left wall + mustard pillar on right
    const tubeColors = [0xb85233, 0xd8b832, 0x627d42, 0xc77e28];
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe3cf64, roughness: 0.3 });
    const holeMat = new THREE.MeshBasicMaterial({ color: 0x0b0a08 });
    disposables.push(rimMat, holeMat);

    tubeColors.forEach((col, i) => {
      const tMat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.36,
        side: THREE.DoubleSide,
      });
      disposables.push(tMat);
      const tz = 6.2 - i * 4.1;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.86, 0.86, 3.2, 20, 1, true),
        tMat
      );
      tube.rotation.z = Math.PI / 2;
      tube.position.set(-halfW + 1.65, 0.9, tz);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.1, 10, 22), rimMat);
      rim.rotation.y = Math.PI / 2;
      rim.position.set(-halfW + 3.25, 0.9, tz);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(0.84, 18), holeMat);
      cap.rotation.y = Math.PI / 2;
      cap.position.set(-halfW + 0.15, 0.9, tz);
      group.add(tube, rim, cap);
      colliders.push({
        minX: -halfW,
        maxX: -halfW + 3.3,
        minZ: tz - 0.95,
        maxZ: tz + 0.95,
      });
    });

    addWallBlock(5.8, 1.5, 2.2, 2.4);
    addWallBlock(5.2, -5.5, 1.8, 2.2);
  } else if (theme === 'camara_tijolos') {
    // Concentric white & brown circular center rug + 3 recessed stone brick arch alcoves + sconces
    const rugMat = new THREE.MeshStandardMaterial({
      map: textures.concentricRug,
      transparent: true,
      roughness: 0.95,
    });
    const brickMat = new THREE.MeshStandardMaterial({
      map: textures.stoneBricks,
      roughness: 0.88,
    });
    const sconceMat = new THREE.MeshStandardMaterial({
      color: 0xffd28a,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 1.4,
      roughness: 0.3,
    });
    disposables.push(rugMat, brickMat, sconceMat);

    const rug = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.025, 0.5);
    group.add(rug);

    // Three stone-brick catacomb openings on the far wall (flanking or around center)
    const alcoveXs = [-6.4, 0.0, 6.4];
    for (const ax of alcoveXs) {
      if (Math.abs(ax - exitX) < 1.2) continue;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.35, 0.14), trimMat);
      frame.position.set(ax, 1.18, -halfD + 0.06);
      const brickBack = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 2.15), brickMat);
      brickBack.position.set(ax, 1.15, -halfD + 0.14);
      group.add(frame, brickBack);
    }

    // Wall sconces
    for (const sx of [-halfW + 0.18, halfW - 0.18]) {
      const sconce = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 8), sconceMat);
      sconce.rotation.x = Math.PI;
      sconce.position.set(sx, 1.85, 0);
      group.add(sconce);
    }

    addWallBlock(-5.5, 3.8, 1.4, 1.4);
    addWallBlock(5.5, 3.8, 1.4, 1.4);
  } else if (theme === 'sala_festa_vermelha') {
    // Crimson Level Fun party tables, speaker box, and colorful bunting flags
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xece8dc, roughness: 0.9 });
    const speakerMat = new THREE.MeshStandardMaterial({ color: 0x242428, roughness: 0.7 });
    const flagColors = [0xd92626, 0xe6c822, 0x2685d9, 0x2bb849];
    const flagMats = flagColors.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.6 })
    );
    disposables.push(clothMat, speakerMat, ...flagMats);

    const tableCoords: Array<[number, number]> = [
      [-6.8, 4.2],
      [-6.8, -2.5],
      [6.8, 3.5],
      [6.8, -3.5],
    ];
    for (const [tx, tz] of tableCoords) {
      const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 2.4), clothMat);
      tbl.position.set(tx, 0.36, tz);
      tbl.castShadow = true;
      group.add(tbl);
      colliders.push({
        minX: tx - 0.85,
        maxX: tx + 0.85,
        minZ: tz - 1.25,
        maxZ: tz + 1.25,
      });
    }

    // Speaker box near corridor entrance
    const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.8), speakerMat);
    speaker.position.set(exitX + 3.2, 0.525, -halfD + 1.4);
    group.add(speaker);
    colliders.push({
      minX: exitX + 2.7,
      maxX: exitX + 3.7,
      minZ: -halfD + 0.9,
      maxZ: -halfD + 1.9,
    });

    // Triangular party bunting flags across the corridor entrance
    for (let f = 0; f < 7; f++) {
      const fx = exitX - 1.5 + f * 0.5;
      const flag = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.32, 3), flagMats[f % flagMats.length]);
      flag.rotation.x = Math.PI;
      flag.position.set(fx, ceilingHeight - 0.95, -halfD + 4.7);
      group.add(flag);
    }
  } else if (theme === 'smile_room') {
    // Monumental "THE SMILE ROOM" doorway facade with giant teeth, red crooked arms & CRT TV
    const rustedDoorMat = new THREE.MeshStandardMaterial({
      color: 0x4b5748,
      roughness: 0.72,
      metalness: 0.35,
    });
    const signPanelMat = new THREE.MeshStandardMaterial({
      map: textures.smileDoorSign,
      roughness: 0.8,
    });
    const teethMat = new THREE.MeshStandardMaterial({
      color: 0xf0e8da,
      roughness: 0.25,
    });
    const redTentacleMat = new THREE.MeshStandardMaterial({
      color: 0xaa1f24,
      roughness: 0.5,
    });
    const voidBackMat = new THREE.MeshBasicMaterial({ color: 0x050406 });
    const tvStaticMat = new THREE.MeshStandardMaterial({
      map: textures.crtStaticTexture,
      emissiveMap: textures.crtStaticTexture,
      emissive: new THREE.Color(0xdbe8ff),
      emissiveIntensity: 1.1,
    });
    disposables.push(
      rustedDoorMat,
      signPanelMat,
      teethMat,
      redTentacleMat,
      voidBackMat,
      tvStaticMat
    );

    // Build an eerie monument shrine on the right-center side
    const shrineZ = -1.2;
    const shrineX = 4.6;
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.82), signPanelMat);
    signBoard.position.set(shrineX, 2.72, shrineZ + 0.25);
    const doorBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.36), voidBackMat);
    doorBox.position.set(shrineX, 1.15, shrineZ);
    const openDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.35, 2.3, 0.12), rustedDoorMat);
    openDoorLeaf.position.set(shrineX - 1.2, 1.15, shrineZ + 0.55);
    openDoorLeaf.rotation.y = 0.68;

    // Rows of giant white teeth lining the doorway slit
    for (let t = 0; t < 7; t++) {
      const ty = 0.25 + t * 0.3;
      const tL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), teethMat);
      tL.scale.set(1.3, 0.9, 0.8);
      tL.position.set(shrineX - 0.35, ty, shrineZ + 0.2);
      const tR = tL.clone();
      tR.position.x = shrineX + 0.35;
      group.add(tL, tR);
    }

    // Crooked red arm reaching from the doorway to a CRT TV on the floor
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(shrineX, 0.85, shrineZ + 0.15),
      new THREE.Vector3(shrineX - 0.4, 0.95, shrineZ + 1.1),
      new THREE.Vector3(shrineX - 1.4, 0.45, shrineZ + 1.4),
      new THREE.Vector3(shrineX - 1.85, 0.35, shrineZ + 2.0),
    ]);
    const redArm = new THREE.Mesh(
      new THREE.TubeGeometry(armCurve, 16, 0.08, 8, false),
      redTentacleMat
    );
    const floorTv = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.44), rustedDoorMat);
    floorTv.position.set(shrineX - 2.0, 0.24, shrineZ + 2.1);
    const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.34), tvStaticMat);
    tvScreen.position.set(shrineX - 2.0, 0.26, shrineZ + 2.33);

    group.add(signBoard, doorBox, openDoorLeaf, redArm, floorTv, tvScreen);
    colliders.push({
      minX: shrineX - 1.4,
      maxX: shrineX + 0.9,
      minZ: shrineZ - 0.4,
      maxZ: shrineZ + 0.8,
    });

    addWallBlock(-5.5, 2.5, 1.6, 2.6);
    addWallBlock(-5.0, -5.5, 1.8, 1.8);
  } else if (theme === 'corredor_monocromo') {
    // Narrow monochrome hallway lined with closed doors on both sides
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x383838,
      roughness: 0.75,
    });
    const knobMat = new THREE.MeshStandardMaterial({
      color: 0xd9d9d9,
      roughness: 0.25,
      metalness: 0.85,
    });
    disposables.push(doorMat, knobMat);

    addWallBlock(-3.5, 4.0, 2.8, 7.2);
    addWallBlock(3.5, 4.0, 2.8, 7.2);
    addWallBlock(-3.5, -6.5, 2.8, 7.2);
    addWallBlock(3.5, -6.5, 2.8, 7.2);

    for (let dz = -11; dz <= 11; dz += 4.4) {
      for (const side of [-1, 1]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.35, 1.05), doorMat);
        door.position.set(side * (halfW - 0.06), 1.18, dz);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), knobMat);
        knob.position.set(side * (halfW - 0.12), 1.05, dz + 0.36);
        group.add(door, knob);
      }
    }
  } else {
    // Classic Level 0 Yellow Room pillars
    const pillarPresets: Array<[number, number, number, number]> = [
      [-5.2, 4.5, 1.5, 1.5],
      [4.4, 3.8, 1.8, 1.8],
      [-4.8, -2.5, 4.2, 0.8],
      [4.8, -1.8, 1.6, 3.6],
      [0.0, 0.2, 1.4, 1.4],
      [-7.5, -6.5, 1.4, 1.4],
      [7.2, -6.2, 1.6, 1.6],
    ];
    pillarPresets.forEach(([px, pz, pw, pd], idx) => {
      if ((roomNumber + idx) % 6 === 0 && idx > 1) return;
      const jitterX = (rand() - 0.5) * 0.8;
      const jitterZ = (rand() - 0.5) * 0.8;
      addWallBlock(px + jitterX, pz + jitterZ, pw, pd);
    });
  }

  // Ceiling Lights per Biome
  const ceilingLights: GeneratedRoom['ceilingLights'] = [];
  let pointLightCount = 0;

  if (theme === 'corredor_monocromo') {
    for (let lz = -12; lz <= 12; lz += 6) {
      const panelMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0xfafafa),
        emissiveIntensity: 1.7,
        roughness: 0.2,
      });
      disposables.push(panelMat);
      const pendant = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 16), panelMat);
      pendant.position.set(0, ceilingHeight - 0.18, lz);
      group.add(pendant);

      let ptLight: THREE.PointLight | undefined;
      if (pointLightCount < 4) {
        ptLight = new THREE.PointLight(0xf5f5f5, 14, 14, 1.6);
        ptLight.position.set(0, ceilingHeight - 0.45, lz);
        group.add(ptLight);
        pointLightCount++;
      }
      ceilingLights.push({
        panelMat,
        light: ptLight,
        flickerSpeed: 15 + rand() * 20,
        flickerBias: rand(),
      });
    }
  } else {
    const stepX = theme === 'porao_poltrona' || theme === 'smile_room' ? 9 : 5;
    const stepZ = theme === 'porao_poltrona' || theme === 'smile_room' ? 9 : 4.75;
    const isRoundSpot =
      theme === 'piscina_bolinhas' ||
      theme === 'tuneis_floral' ||
      theme === 'sala_festa_vermelha';
    const isDimRoom = theme === 'porao_poltrona' || theme === 'smile_room';

    for (let lx = -7.5; lx <= 7.5; lx += stepX) {
      for (let lz = -9.5; lz <= 9.5; lz += stepZ) {
        const panelMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: new THREE.Color(lightTint),
          emissiveIntensity: isDimRoom ? 1.1 : 1.55,
          roughness: 0.2,
        });
        disposables.push(panelMat);

        if (theme !== 'poolrooms' && theme !== 'festa_inflavel') {
          const panel = isRoundSpot
            ? new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), panelMat)
            : new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 1.45), panelMat);
          panel.position.set(lx, ceilingHeight - 0.02, lz);
          group.add(panel);
        }

        let ptLight: THREE.PointLight | undefined;
        const isKeyCell =
          (Math.abs(lx) < 4 && Math.abs(lz - 5) < 4) ||
          (Math.abs(lx) < 4 && Math.abs(lz + 5) < 4) ||
          (lx < -3 && Math.abs(lz) < 4) ||
          (lx > 3 && Math.abs(lz) < 4);

        if (isKeyCell && pointLightCount < 4) {
          ptLight = new THREE.PointLight(
            lightTint,
            isDimRoom ? 11.5 : 17,
            17,
            1.6
          );
          ptLight.position.set(lx, ceilingHeight - 0.35, lz);
          if (!isSoftwareGl && pointLightCount === 0) {
            ptLight.castShadow = true;
            ptLight.shadow.mapSize.set(512, 512);
            ptLight.shadow.bias = -0.002;
          }
          group.add(ptLight);
          pointLightCount++;
        }

        ceilingLights.push({
          panelMat,
          light: ptLight,
          flickerSpeed: 12 + rand() * 32,
          flickerBias: rand(),
        });
      }
    }
  }

  // Loop doorway overhead sign
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 256;
  signCanvas.height = 64;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#1b1a14';
  sCtx.fillRect(0, 0, 256, 64);
  sCtx.strokeStyle = '#d6c35c';
  sCtx.lineWidth = 3;
  sCtx.strokeRect(3, 3, 250, 58);
  sCtx.fillStyle = '#f5e898';
  sCtx.font = 'bold 21px "Chakra Petch", monospace';
  sCtx.textAlign = 'center';
  sCtx.textBaseline = 'middle';
  sCtx.fillText(`CORREDOR -> SALA ${String(roomNumber + 1).padStart(2, '0')}`, 128, 32);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(signTex);

  const loopSignMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xfff0a0),
    emissiveIntensity: 0.9,
  });
  disposables.push(loopSignMat);

  const loopSign = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.08), loopSignMat);
  loopSign.position.set(exitX, ceilingHeight - 0.55, -halfD + 4.8);
  group.add(loopSign);

  // Wall Graffiti Decals
  const graffitiCount = 2 + (roomNumber % 2);
  const graffitiSpots: Array<{ x: number; y: number; z: number; ry: number }> = [
    { x: -halfW + 0.04, y: 1.55, z: 2.5, ry: Math.PI / 2 },
    { x: halfW - 0.04, y: 1.48, z: -3.5, ry: -Math.PI / 2 },
    { x: 0, y: 1.62, z: -halfD + 0.04, ry: 0 },
  ];

  for (let g = 0; g < graffitiCount; g++) {
    const spot = graffitiSpots[g % graffitiSpots.length];
    const line = GRAFFITI_LINES[(roomNumber * 3 + g) % GRAFFITI_LINES.length];
    const gTex = createGraffitiTexture(line);
    const gMat = new THREE.MeshBasicMaterial({
      map: gTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(gTex, gMat);
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), gMat);
    decal.position.set(spot.x, spot.y, spot.z);
    decal.rotation.y = spot.ry;
    group.add(decal);
  }

  // Spawn 3 to 5 glitched anomalies per room (including biome-signature ones!)
  const anomalyCount = Math.min(5, 3 + Math.floor((roomNumber - 1) / 2));
  const shuffled = [...ALL_ANOMALIES].sort(() => rand() - 0.5);
  const chosenCategories = shuffled.slice(0, anomalyCount);

  if (theme === 'porao_poltrona' && !chosenCategories.includes('poltrona_prisma')) {
    chosenCategories[0] = 'poltrona_prisma';
  }
  if (theme === 'festa_inflavel' && !chosenCategories.includes('balao_carnivoro')) {
    chosenCategories[0] = 'balao_carnivoro';
  }
  if (theme === 'smile_room' && !chosenCategories.includes('olhos_flutuantes')) {
    chosenCategories[0] = 'olhos_flutuantes';
  }
  if (theme === 'tuneis_floral' && !chosenCategories.includes('tunel_brinquedo')) {
    chosenCategories[0] = 'tunel_brinquedo';
  }
  if (theme === 'sala_festa_vermelha' && !chosenCategories.includes('mesa_festa_vazia')) {
    chosenCategories[0] = 'mesa_festa_vazia';
  }

  const floorSlots = (
    isMonochromeCorridor
      ? [
          [0, 6.2, 0.2],
          [0, 1.5, -0.3],
          [0, -3.5, 0.4],
          [-1.3, -8.5, 0.3],
          [1.3, 8.8, -0.3],
        ]
      : [
          [-2.4, 5.8, 0.4],
          [2.1, 6.2, -0.5],
          [-7.9, 1.5, 0.8],
          [7.8, 1.2, -0.7],
          [-1.8, -5.2, 0.2],
          [2.6, -5.6, -0.3],
          [0.0, 2.9, Math.PI],
          [-8.2, -9.4, 0.6],
          [8.2, -9.2, -0.6],
        ]
  ) as Array<[number, number, number]>;
  floorSlots.sort(() => rand() - 0.5);

  const wallSlots = (
    [
      [-halfW + 0.09, -1.2, Math.PI / 2],
      [halfW - 0.09, 4.2, -Math.PI / 2],
      [-halfW + 0.09, 7.2, Math.PI / 2],
      [halfW - 0.09, -7.8, -Math.PI / 2],
    ] as Array<[number, number, number]>
  ).sort(() => rand() - 0.5);

  const anomalies: AnomalyInstance[] = [];
  let fIdx = 0;
  let wIdx = 0;

  chosenCategories.forEach((cat, idx) => {
    const isWallProp =
      cat === 'porta_falsa' || cat === 'relogio_louco' || cat === 'quadro_recursivo';
    let pos: THREE.Vector3;
    let rotY: number;

    if (isWallProp && wIdx < wallSlots.length && !isMonochromeCorridor) {
      const [wx, wz, wry] = wallSlots[wIdx++];
      pos = new THREE.Vector3(wx, 0, wz);
      rotY = wry;
    } else {
      const [fx, fz, fry] = floorSlots[fIdx++ % floorSlots.length];
      pos = new THREE.Vector3(fx, 0, fz);
      rotY = fry;
    }

    const instance = createAnomaly(
      `room-${roomNumber}-anom-${idx}-${cat}`,
      cat,
      pos,
      rotY,
      ceilingHeight,
      textures
    );
    group.add(instance.group);
    anomalies.push(instance);
  });

  // Spawn 1 iconic Backrooms entity per room
  const monsterArchetype =
    roomNumber <= THEME_ORDER.length
      ? THEME_MONSTERS[theme]
      : MONSTER_CYCLE[(roomNumber - 1) % MONSTER_CYCLE.length];
  const monsterSpawnCandidates: Array<[number, number]> = isMonochromeCorridor
    ? [
        [0, -10.5],
        [-1.1, -9.2],
        [1.1, -9.2],
      ]
    : [
        [-8.4, -9.2],
        [8.4, -9.2],
        [0.0, -7.2],
        [-8.5, -1.5],
        [8.5, -1.5],
      ];
  const [mx, mz] =
    monsterSpawnCandidates[(roomNumber - 1) % monsterSpawnCandidates.length];
  const monster = createEntityMonster(
    monsterArchetype,
    roomNumber,
    new THREE.Vector3(mx, 0, mz)
  );
  group.add(monster.group);

  return {
    roomNumber,
    roomLabel: `Sala ${String(roomNumber).padStart(2, '0')}`,
    theme,
    themeLabel,
    mutation,
    mutationLabel: MUTATION_LABELS[mutation],
    group,
    colliders,
    anomalies,
    monster,
    spawnPosition: new THREE.Vector3(0, 1.65, halfD - 2.6),
    loopTriggerBox: {
      minX: exitX - 1.6,
      maxX: exitX + 1.6,
      minZ: -halfD + 0.4,
      maxZ: -halfD + 2.5,
    },
    ceilingLights,
    wallTimeUniform,
    fogColorHex,
    fogDensity,
    dispose: () => {
      anomalies.forEach((a) => a.dispose());
      monster.dispose();
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      disposables.forEach((d) => d.dispose());
    },
  };
}

import * as THREE from 'three';
import type { AABB2D, MonsterArchetype, MonsterMetadata } from './types';

export interface MonsterInstance {
  meta: MonsterMetadata;
  group: THREE.Group;
  faceHeight: number;
  spawnPosition: THREE.Vector3;
  update: (
    elapsed: number,
    delta: number,
    playerPos: THREE.Vector3,
    colliders: AABB2D[],
    isJumpscaring: boolean
  ) => number;
  resetPosition: () => void;
  dispose: () => void;
}

const _dir = new THREE.Vector3();
const _altDir = new THREE.Vector3();

function createMonsterShadow(radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 18);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x090805,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.016;
  return mesh;
}

function collidesWithBoxes(
  x: number,
  z: number,
  radius: number,
  colliders: AABB2D[]
): boolean {
  for (const box of colliders) {
    const cx = Math.max(box.minX, Math.min(x, box.maxX));
    const cz = Math.max(box.minZ, Math.min(z, box.maxZ));
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < radius * radius) {
      return true;
    }
  }
  return false;
}

function moveWithSteering(
  group: THREE.Group,
  targetPos: THREE.Vector3,
  speed: number,
  delta: number,
  radius: number,
  colliders: AABB2D[]
): number {
  _dir.set(targetPos.x - group.position.x, 0, targetPos.z - group.position.z);
  const dist = _dir.length();
  if (dist < 0.01) return dist;
  _dir.divideScalar(dist);

  const step = speed * delta;
  const candX = group.position.x + _dir.x * step;
  const candZ = group.position.z + _dir.z * step;

  if (!collidesWithBoxes(candX, candZ, radius, colliders)) {
    group.position.x = candX;
    group.position.z = candZ;
  } else {
    const tryX = !collidesWithBoxes(candX, group.position.z, radius, colliders);
    const tryZ = !collidesWithBoxes(group.position.x, candZ, radius, colliders);
    if (tryX) {
      group.position.x = candX;
    } else if (tryZ) {
      group.position.z = candZ;
    } else {
      _altDir.set(-_dir.z, 0, _dir.x);
      const p1x = group.position.x + _altDir.x * step;
      const p1z = group.position.z + _altDir.z * step;
      if (!collidesWithBoxes(p1x, p1z, radius, colliders)) {
        group.position.x = p1x;
        group.position.z = p1z;
      } else {
        const p2x = group.position.x - _altDir.x * step;
        const p2z = group.position.z - _altDir.z * step;
        if (!collidesWithBoxes(p2x, p2z, radius, colliders)) {
          group.position.x = p2x;
          group.position.z = p2z;
        }
      }
    }
  }

  group.rotation.y = Math.atan2(
    targetPos.x - group.position.x,
    targetPos.z - group.position.z
  );
  return dist;
}

export function createEntityMonster(
  archetype: MonsterArchetype,
  roomNumber: number,
  spawnPosition: THREE.Vector3
): MonsterInstance {
  const group = new THREE.Group();
  group.position.copy(spawnPosition);
  const disposables: Array<{ dispose: () => void }> = [];

  const speed = Math.min(3.1, 1.95 + (roomNumber - 1) * 0.13);
  const monsterRadius = 0.4;

  let meta: MonsterMetadata;
  let faceHeight = 1.65;
  let animUpdate: (elapsed: number, isJumpscaring: boolean) => void = () => {};

  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x0a0908,
    roughness: 0.92,
    metalness: 0.06,
  });
  const paleSkinMat = new THREE.MeshStandardMaterial({
    color: 0xd5cfbe,
    roughness: 0.68,
    metalness: 0.04,
  });
  const whiteGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const redGlowMat = new THREE.MeshBasicMaterial({ color: 0xe62222 });
  disposables.push(blackMat, paleSkinMat, whiteGlowMat, redGlowMat);

  switch (archetype) {
    case 'partygoer': {
      meta = {
        archetype,
        name: 'Partygoer (=)',
        subtitle: 'Entidade festiva amarela com sorriso vermelho e balão flutuante',
      };
      faceHeight = 1.68;

      const yellowMat = new THREE.MeshStandardMaterial({
        color: 0xd8b848,
        roughness: 0.72,
        metalness: 0.04,
      });
      const balloonMat = new THREE.MeshStandardMaterial({
        color: 0xd91c1c,
        roughness: 0.2,
        metalness: 0.1,
      });
      const bloodSmudgeMat = new THREE.MeshStandardMaterial({
        color: 0x7d1414,
        roughness: 0.55,
      });
      disposables.push(yellowMat, balloonMat, bloodSmudgeMat);

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.25, 0.34), yellowMat);
      torso.position.y = 1.15;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.36), yellowMat);
      head.position.y = 1.75;

      // Red smiley face (=)
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.03), redGlowMat);
      eyeL.position.set(-0.09, 1.81, 0.185);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.09;
      const smile = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.03), redGlowMat);
      smile.position.set(0, 1.67, 0.185);

      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.85, 8), yellowMat);
      armL.position.set(-0.36, 1.25, 0.12);
      armL.rotation.z = 0.25;
      const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.85, 8), bloodSmudgeMat);
      armR.position.set(0.36, 1.25, 0.12);
      armR.rotation.z = -0.25;

      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.58, 8), yellowMat);
      legL.position.set(-0.15, 0.29, 0);
      const legR = legL.clone();
      legR.position.x = 0.15;

      // Iconic Red Balloon floating above left hand
      const string = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.85, 6),
        whiteGlowMat
      );
      string.position.set(-0.46, 1.85, 0.25);
      const balloon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), balloonMat);
      balloon.scale.set(1, 1.18, 1);
      balloon.position.set(-0.46, 2.35, 0.25);

      const pLight = new THREE.PointLight(0xff4444, 1.2, 5.5, 2);
      pLight.position.set(0, 1.8, 0.35);

      group.add(
        torso,
        head,
        eyeL,
        eyeR,
        smile,
        armL,
        armR,
        legL,
        legR,
        string,
        balloon,
        pLight,
        createMonsterShadow(0.55)
      );

      animUpdate = (elapsed, isJumpscaring) => {
        const rate = isJumpscaring ? 28 : 8;
        legL.rotation.x = Math.sin(elapsed * rate) * 0.4;
        legR.rotation.x = -Math.sin(elapsed * rate) * 0.4;
        balloon.position.y = 2.35 + Math.sin(elapsed * 3.5) * 0.08;
        head.rotation.z = Math.sin(elapsed * 4) * 0.08;
      };
      break;
    }

    case 'smiler': {
      meta = {
        archetype,
        name: 'Smiler',
        subtitle: 'Sombra escura com olhos arregalados e sorriso cheio de dentes',
      };
      faceHeight = 1.65;

      const shroud = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.95, 12), blackMat);
      shroud.position.y = 0.98;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 16), blackMat);
      head.position.y = 1.66;

      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), whiteGlowMat);
      eyeL.position.set(-0.12, 1.75, 0.28);
      const pupilL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), blackMat);
      pupilL.position.set(-0.12, 1.75, 0.345);

      const eyeR = eyeL.clone();
      eyeR.position.x = 0.12;
      const pupilR = pupilL.clone();
      pupilR.position.x = 0.12;

      const grinGroup = new THREE.Group();
      grinGroup.position.set(0, 1.54, 0.29);
      for (let t = -4; t <= 4; t++) {
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), whiteGlowMat);
        tooth.rotation.x = Math.PI;
        tooth.position.set(t * 0.042, Math.abs(t) * 0.015, -Math.abs(t) * 0.012);
        grinGroup.add(tooth);
      }

      const smileLight = new THREE.PointLight(0xffffff, 1.8, 6.5, 2);
      smileLight.position.set(0, 1.65, 0.45);

      group.add(
        shroud,
        head,
        eyeL,
        pupilL,
        eyeR,
        pupilR,
        grinGroup,
        smileLight,
        createMonsterShadow(0.5)
      );

      animUpdate = (elapsed, isJumpscaring) => {
        const bob = Math.sin(elapsed * 4.5) * 0.12;
        head.position.y = 1.66 + bob;
        eyeL.position.y = 1.75 + bob;
        eyeR.position.y = 1.75 + bob;
        pupilL.position.y = 1.75 + bob;
        pupilR.position.y = 1.75 + bob;
        grinGroup.position.y = 1.54 + bob;
        grinGroup.scale.setScalar(isJumpscaring ? 1.38 : 1);
      };
      break;
    }

    case 'clump': {
      meta = {
        archetype,
        name: 'Clump',
        subtitle: 'Aglomerado vermelho com boca central e dezenas de braços',
      };
      faceHeight = 1.45;

      const fleshMat = new THREE.MeshStandardMaterial({
        color: 0xc22b1e,
        roughness: 0.55,
        metalness: 0.05,
      });
      const darkMouthMat = new THREE.MeshBasicMaterial({ color: 0x1a0303 });
      disposables.push(fleshMat, darkMouthMat);

      const core = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), fleshMat);
      core.position.y = 1.35;

      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.12), darkMouthMat);
      mouth.position.set(0, 1.35, 0.38);

      const teethBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.05), whiteGlowMat);
      teethBar.position.set(0, 1.41, 0.43);

      const arms: THREE.Mesh[] = [];
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const arm = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.035, 1.1, 8),
          fleshMat
        );
        arm.position.set(Math.cos(ang) * 0.48, 1.35 + Math.sin(ang) * 0.42, 0);
        arm.rotation.z = ang - Math.PI / 2;
        arms.push(arm);
        group.add(arm);
      }

      const cLight = new THREE.PointLight(0xff3311, 1.6, 5.5, 2);
      cLight.position.set(0, 1.4, 0.4);

      group.add(core, mouth, teethBar, cLight, createMonsterShadow(0.7));

      animUpdate = (elapsed, isJumpscaring) => {
        const rate = isJumpscaring ? 24 : 7;
        arms.forEach((a, idx) => {
          a.rotation.x = Math.sin(elapsed * rate + idx) * 0.45;
        });
        core.scale.setScalar(1 + Math.sin(elapsed * 8) * 0.05);
      };
      break;
    }

    case 'death_moth': {
      meta = {
        archetype,
        name: 'Death Moth',
        subtitle: 'Mariposa gigante hostil que paira em alta velocidade',
      };
      faceHeight = 1.72;

      const mothBodyMat = new THREE.MeshStandardMaterial({
        color: 0x8f2e1f,
        roughness: 0.78,
      });
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0xd8d2c2,
        roughness: 0.6,
        side: THREE.DoubleSide,
      });
      disposables.push(mothBodyMat, wingMat);

      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.65, 6, 12), mothBodyMat);
      body.position.y = 1.55;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), blackMat);
      head.position.set(0, 1.88, 0.08);
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), redGlowMat);
      eyeL.position.set(-0.08, 1.9, 0.21);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.08;

      const wingGeo = new THREE.PlaneGeometry(0.95, 0.78);
      wingGeo.translate(0.48, 0, 0);
      const wingR = new THREE.Mesh(wingGeo, wingMat);
      wingR.position.set(0.08, 1.68, -0.08);

      const wingGeoL = new THREE.PlaneGeometry(0.95, 0.78);
      wingGeoL.translate(-0.48, 0, 0);
      const wingL = new THREE.Mesh(wingGeoL, wingMat);
      wingL.position.set(-0.08, 1.68, -0.08);

      const mLight = new THREE.PointLight(0xff6633, 1.4, 5.5, 2);
      mLight.position.set(0, 1.8, 0.35);

      group.add(body, head, eyeL, eyeR, wingR, wingL, mLight, createMonsterShadow(0.6));

      animUpdate = (elapsed, isJumpscaring) => {
        const flap = Math.sin(elapsed * (isJumpscaring ? 36 : 18)) * 0.55;
        wingR.rotation.y = flap;
        wingL.rotation.y = -flap;
        group.position.y = Math.sin(elapsed * 5) * 0.14;
      };
      break;
    }

    case 'hound': {
      meta = {
        archetype,
        name: 'Hound',
        subtitle: 'Criatura pálida quadrúpede que corre agachada pelo chão',
      };
      faceHeight = 0.92;

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.85), paleSkinMat);
      torso.position.y = 0.68;

      const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), paleSkinMat);
      head.position.set(0, 0.88, 0.48);

      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), redGlowMat);
      eyeL.position.set(-0.08, 0.92, 0.66);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.08;

      const legs: THREE.Mesh[] = [];
      const offsets: Array<[number, number]> = [
        [-0.28, 0.3],
        [0.28, 0.3],
        [-0.28, -0.3],
        [0.28, -0.3],
      ];
      for (const [lx, lz] of offsets) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.7, 8), paleSkinMat);
        leg.position.set(lx, 0.35, lz);
        legs.push(leg);
        group.add(leg);
      }

      group.add(torso, head, eyeL, eyeR, createMonsterShadow(0.65));

      animUpdate = (elapsed, isJumpscaring) => {
        const rate = isJumpscaring ? 34 : 16;
        legs[0].rotation.x = Math.sin(elapsed * rate) * 0.65;
        legs[1].rotation.x = -Math.sin(elapsed * rate) * 0.65;
        legs[2].rotation.x = -Math.sin(elapsed * rate) * 0.65;
        legs[3].rotation.x = Math.sin(elapsed * rate) * 0.65;
      };
      break;
    }

    case 'faceling': {
      meta = {
        archetype,
        name: 'Faceling',
        subtitle: 'Humanoide silencioso completamente sem rosto',
      };
      faceHeight = 1.76;

      const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e1e22, roughness: 0.85 });
      const pantsMat = new THREE.MeshStandardMaterial({ color: 0x4b4733, roughness: 0.88 });
      disposables.push(shirtMat, pantsMat);

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.26), shirtMat);
      torso.position.y = 1.25;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 14), paleSkinMat);
      head.scale.set(0.92, 1.15, 0.95);
      head.position.y = 1.8;

      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.68, 0.14), shirtMat);
      armL.position.set(-0.33, 1.55, 0.15);
      armL.rotation.x = -1.2;
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.68, 0.14), shirtMat);
      armR.position.set(0.33, 1.2, 0);

      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.88, 0.19), pantsMat);
      legL.position.set(-0.13, 0.44, 0);
      const legR = legL.clone();
      legR.position.x = 0.13;

      group.add(torso, head, armL, armR, legL, legR, createMonsterShadow(0.48));

      animUpdate = (elapsed, isJumpscaring) => {
        const rate = isJumpscaring ? 28 : 8;
        legL.rotation.x = Math.sin(elapsed * rate) * 0.42;
        legR.rotation.x = -Math.sin(elapsed * rate) * 0.42;
        head.rotation.z = Math.sin(elapsed * 5) * 0.12;
      };
      break;
    }

    case 'red_kin': {
      meta = {
        archetype,
        name: 'Red Kin',
        subtitle: 'Entidade pálida coberta por dezenas de olhos que encaram você',
      };
      faceHeight = 1.72;

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.78, 0.26), paleSkinMat);
      torso.position.y = 1.25;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 14), paleSkinMat);
      head.position.y = 1.82;

      // Scatter multiple glowing red eyes across head and torso
      const eyePositions: Array<[number, number, number]> = [
        [-0.07, 1.85, 0.19],
        [0.08, 1.82, 0.19],
        [0.0, 1.75, 0.19],
        [-0.12, 1.4, 0.14],
        [0.11, 1.32, 0.14],
        [-0.04, 1.15, 0.14],
        [0.09, 1.05, 0.14],
      ];
      for (const [ex, ey, ez] of eyePositions) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), redGlowMat);
        e.position.set(ex, ey, ez);
        group.add(e);
      }

      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.88, 8), paleSkinMat);
      legL.position.set(-0.14, 0.44, 0);
      const legR = legL.clone();
      legR.position.x = 0.14;

      const rLight = new THREE.PointLight(0xff2222, 1.3, 5, 2);
      rLight.position.set(0, 1.6, 0.35);

      group.add(torso, head, legL, legR, rLight, createMonsterShadow(0.48));

      animUpdate = (elapsed, isJumpscaring) => {
        const rate = isJumpscaring ? 28 : 8.5;
        legL.rotation.x = Math.sin(elapsed * rate) * 0.4;
        legR.rotation.x = -Math.sin(elapsed * rate) * 0.4;
      };
      break;
    }

    case 'smile_crawler': {
      meta = {
        archetype,
        name: 'The Smile Room',
        subtitle: 'Fenda vertical cheia de dentes gigantes, olhos brilhantes e braços vermelhos',
      };
      faceHeight = 1.65;

      const redArmMat = new THREE.MeshStandardMaterial({
        color: 0xb82424,
        roughness: 0.48,
        metalness: 0.08,
      });
      const toothMat = new THREE.MeshStandardMaterial({
        color: 0xf4eee0,
        roughness: 0.22,
        metalness: 0.05,
      });
      const irisCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const clawMat = new THREE.MeshStandardMaterial({
        color: 0xe6d8d8,
        roughness: 0.35,
      });
      disposables.push(redArmMat, toothMat, irisCyanMat, clawMat);

      const coreVoid = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.1, 0.34), blackMat);
      coreVoid.position.y = 1.25;

      // Two vertical rows of large teeth framing the void mouth
      for (let t = 0; t < 7; t++) {
        const ty = 0.45 + t * 0.28;
        const toothL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), toothMat);
        toothL.scale.set(1.25, 0.92, 0.8);
        toothL.position.set(-0.22, ty, 0.16);
        const toothR = toothL.clone();
        toothR.position.x = 0.22;
        group.add(toothL, toothR);
      }

      // Peering eyes inside the vertical slit
      const eyeTop = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 12), whiteGlowMat);
      eyeTop.position.set(0, 1.72, 0.18);
      const irisTop = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), irisCyanMat);
      irisTop.position.set(0, 1.72, 0.24);

      const eyeBot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), whiteGlowMat);
      eyeBot.position.set(0, 1.15, 0.18);
      const irisBot = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), redGlowMat);
      irisBot.position.set(0, 1.15, 0.235);

      // Long crooked segmented red arms reaching forward
      const armsGroup = new THREE.Group();
      const armSegments: THREE.Group[] = [];
      for (const side of [-1, 1]) {
        const armPivot = new THREE.Group();
        armPivot.position.set(side * 0.36, 1.35, 0.1);

        const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.85, 8), redArmMat);
        seg1.rotation.z = side * -1.1;
        seg1.position.set(side * 0.38, 0.18, 0.12);

        const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.9, 8), redArmMat);
        seg2.rotation.x = 1.05;
        seg2.position.set(side * 0.72, 0.05, 0.52);

        const hand = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 5), clawMat);
        hand.rotation.x = Math.PI / 2;
        hand.position.set(side * 0.72, -0.1, 0.96);

        armPivot.add(seg1, seg2, hand);
        armSegments.push(armPivot);
        armsGroup.add(armPivot);
      }

      const sLight = new THREE.PointLight(0xff2a38, 1.9, 6.5, 2);
      sLight.position.set(0, 1.55, 0.45);

      group.add(
        coreVoid,
        eyeTop,
        irisTop,
        eyeBot,
        irisBot,
        armsGroup,
        sLight,
        createMonsterShadow(0.65)
      );

      animUpdate = (elapsed, isJumpscaring) => {
        const rate = isJumpscaring ? 26 : 6.5;
        armSegments[0].rotation.y = Math.sin(elapsed * rate) * 0.32;
        armSegments[1].rotation.y = -Math.sin(elapsed * rate) * 0.32;
        armSegments[0].rotation.x = Math.cos(elapsed * rate * 0.8) * 0.22;
        armSegments[1].rotation.x = -Math.cos(elapsed * rate * 0.8) * 0.22;
        eyeTop.position.x = Math.sin(elapsed * 3.1) * 0.04;
        irisTop.position.x = eyeTop.position.x;
      };
      break;
    }

    case 'bacteria':
    default: {
      meta = {
        archetype: 'bacteria',
        name: 'Howler / Bacteria',
        subtitle: 'Silhueta esquelética negra com braços longos e fios retorcidos',
      };
      faceHeight = 1.88;

      const ribMat = new THREE.MeshStandardMaterial({
        color: 0x262420,
        roughness: 0.42,
        metalness: 0.65,
      });
      disposables.push(ribMat);

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.96, 8), blackMat);
      torso.position.y = 1.35;
      const rib1 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 12), ribMat);
      rib1.rotation.x = Math.PI / 2;
      rib1.position.y = 1.52;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.24), blackMat);
      head.position.y = 1.96;

      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), whiteGlowMat);
      eyeL.position.set(-0.06, 1.98, 0.125);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.06;

      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.03, 1.0, 8), blackMat);
      legL.position.set(-0.14, 0.5, 0);
      const legR = legL.clone();
      legR.position.x = 0.14;

      const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 1.25, 8), blackMat);
      armL.position.set(-0.34, 1.25, 0.1);
      armL.rotation.z = 0.22;
      const armR = armL.clone();
      armR.position.x = 0.34;
      armR.rotation.z = -0.22;

      const auraLight = new THREE.PointLight(0xff2b2b, 1.4, 5, 2);
      auraLight.position.set(0, 1.8, 0.25);

      group.add(
        torso,
        rib1,
        head,
        eyeL,
        eyeR,
        legL,
        legR,
        armL,
        armR,
        auraLight,
        createMonsterShadow(0.55)
      );

      animUpdate = (elapsed, isJumpscaring) => {
        const rate = isJumpscaring ? 32 : 9;
        legL.rotation.x = Math.sin(elapsed * rate) * 0.45;
        legR.rotation.x = -Math.sin(elapsed * rate) * 0.45;
        armL.rotation.x = -0.4 + Math.cos(elapsed * rate) * 0.35;
        armR.rotation.x = -0.4 - Math.cos(elapsed * rate) * 0.35;
        head.rotation.z = Math.sin(elapsed * (isJumpscaring ? 48 : 13)) * 0.22;
      };
      break;
    }
  }

  return {
    meta,
    group,
    faceHeight,
    spawnPosition: spawnPosition.clone(),
    update: (elapsed, delta, playerPos, colliders, isJumpscaring) => {
      animUpdate(elapsed, isJumpscaring);
      if (isJumpscaring) return 0;
      return moveWithSteering(
        group,
        playerPos,
        speed,
        delta,
        monsterRadius,
        colliders
      );
    },
    resetPosition: () => {
      group.position.copy(spawnPosition);
    },
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      disposables.forEach((d) => d.dispose());
    },
  };
}

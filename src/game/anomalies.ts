import * as THREE from 'three';
import type { BackroomsTextureSet } from './textures';
import type { AnomalyCategory, AnomalyInstance, AnomalyMetadata } from './types';

const _tmpVec = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();

function createContactShadow(radius: number): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x161309,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.015;
  return mesh;
}

function createHitBox(
  w: number,
  h: number,
  d: number,
  centerY: number,
  anomalyId: string
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshBasicMaterial({ visible: false });
  const box = new THREE.Mesh(geo, mat);
  box.position.y = centerY;
  box.layers.set(1);
  box.userData.anomalyId = anomalyId;
  return box;
}

function makeExitSignTexture(text: string, glitch = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#181915';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = glitch ? '#ff3333' : '#3ee06e';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 88);

  ctx.fillStyle = glitch ? '#ff4444' : '#6bff96';
  ctx.font = 'bold 42px "Chakra Petch", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 48);

  if (glitch) {
    ctx.fillStyle = 'rgba(0, 255, 255, 0.35)';
    ctx.fillText(text, 133, 45);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAnomaly(
  id: string,
  category: AnomalyCategory,
  position: THREE.Vector3,
  rotationY: number,
  ceilingHeight: number,
  textures: BackroomsTextureSet
): AnomalyInstance {
  const group = new THREE.Group();
  group.position.copy(position);
  group.rotation.y = rotationY;

  const extraDisposables: Array<{ dispose: () => void }> = [];
  let inspectedBoost = 0;

  // Shared helpers for materials
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x4b3822,
    roughness: 0.78,
    metalness: 0.05,
  });
  const brushedMetalMat = new THREE.MeshStandardMaterial({
    color: 0x8e9296,
    roughness: 0.28,
    metalness: 0.85,
  });
  const plasticMat = new THREE.MeshStandardMaterial({
    color: 0xc2b99b,
    roughness: 0.42,
    metalness: 0.08,
  });
  const wireGhostMat = new THREE.MeshBasicMaterial({
    color: 0xff2266,
    wireframe: true,
    transparent: true,
    opacity: 0.55,
  });
  extraDisposables.push(darkWoodMat, brushedMetalMat, plasticMat, wireGhostMat);

  let meta: AnomalyMetadata;
  let hitBox: THREE.Mesh;
  let updateFn: AnomalyInstance['update'] = () => {};

  switch (category) {
    case 'cadeira_bugada': {
      meta = {
        id,
        type: category,
        title: 'Cadeira em Colisão Infinita',
        description: 'A física do objeto falhou; sua malha atravessa o carpete em 60 Hz.',
        severity: 1,
        discovered: false,
      };

      const chairAssembly = new THREE.Group();
      // Seat
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.54), darkWoodMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      chairAssembly.add(seat);

      // Backrest posts + panel
      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.48, 0.05), darkWoodMat);
      backPanel.position.set(0, 0.78, -0.24);
      backPanel.castShadow = true;
      chairAssembly.add(backPanel);

      const legOffsets: Array<[number, number]> = [
        [-0.22, -0.22],
        [0.22, -0.22],
        [-0.22, 0.22],
        [0.22, 0.22],
      ];
      for (const [lx, lz] of legOffsets) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.025, 0.02, 0.46, 8),
          brushedMetalMat
        );
        leg.position.set(lx, 0.23, lz);
        leg.castShadow = true;
        chairAssembly.add(leg);
      }

      // Wireframe echo clone
      const ghostClone = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.96, 0.56),
        wireGhostMat
      );
      ghostClone.position.y = 0.48;
      group.add(chairAssembly, ghostClone, createContactShadow(0.52));

      hitBox = createHitBox(0.85, 1.2, 0.85, 0.55, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        const jitterScale = 1 + inspectedBoost * 2.2;
        chairAssembly.position.x = (Math.sin(elapsed * 53) * 0.035) * jitterScale;
        chairAssembly.position.z = (Math.cos(elapsed * 61) * 0.035) * jitterScale;
        chairAssembly.position.y = -0.14 + Math.sin(elapsed * 42) * 0.09;
        chairAssembly.rotation.z = Math.sin(elapsed * 37) * 0.14;
        ghostClone.position.x = -chairAssembly.position.x * 1.4;
        ghostClone.rotation.y = elapsed * 2.4;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'tv_glitch': {
      meta = {
        id,
        type: category,
        title: 'Televisor CRT Vigilante',
        description: 'Transmite estática da própria sala e acompanha o ângulo da câmera.',
        severity: 2,
        discovered: false,
      };

      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.52), darkWoodMat);
      stand.position.y = 0.275;
      stand.castShadow = true;
      group.add(stand);

      const tvHead = new THREE.Group();
      tvHead.position.y = 0.55;

      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 0.46), plasticMat);
      shell.position.y = 0.27;
      shell.castShadow = true;
      tvHead.add(shell);

      const screenMat = new THREE.MeshStandardMaterial({
        map: textures.crtStaticTexture,
        emissiveMap: textures.crtStaticTexture,
        emissive: new THREE.Color(0xdbe8ff),
        emissiveIntensity: 1.15,
        roughness: 0.12,
        metalness: 0.2,
      });
      extraDisposables.push(screenMat);

      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.38), screenMat);
      screen.position.set(0, 0.28, 0.232);
      tvHead.add(screen);

      // Antennas
      const ant1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.45, 6), brushedMetalMat);
      ant1.position.set(-0.1, 0.7, -0.05);
      ant1.rotation.z = 0.45;
      const ant2 = ant1.clone();
      ant2.position.set(0.1, 0.7, -0.05);
      ant2.rotation.z = -0.45;
      tvHead.add(ant1, ant2);

      // Control dials
      for (let d = 0; d < 2; d++) {
        const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), brushedMetalMat);
        dial.rotation.x = Math.PI / 2;
        dial.position.set(0.28, 0.2 + d * 0.1, 0.23);
        tvHead.add(dial);
      }

      group.add(tvHead, createContactShadow(0.65));
      hitBox = createHitBox(0.95, 1.35, 0.85, 0.65, id);
      group.add(hitBox);

      updateFn = (elapsed, _delta, playerPos) => {
        // Turn CRT head eerily toward player
        _tmpVec.copy(playerPos).sub(group.position);
        const targetYaw = Math.atan2(_tmpVec.x, _tmpVec.z) - group.rotation.y;
        tvHead.rotation.y = THREE.MathUtils.lerp(tvHead.rotation.y, targetYaw, 0.035);
        tvHead.rotation.z = Math.sin(elapsed * 18) * 0.025 * (1 + inspectedBoost * 3);
        screenMat.emissiveIntensity = 0.9 + Math.sin(elapsed * 29) * 0.35;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'porta_falsa': {
      meta = {
        id,
        type: category,
        title: 'Porta de Saída Falsa',
        description: 'Placa luminosa aponta saída, mas atrás da moldura só existe parede amarela.',
        severity: 2,
        discovered: false,
      };

      const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.16), darkWoodMat);
      frameLeft.position.set(-0.56, 1.175, 0);
      const frameRight = frameLeft.clone();
      frameRight.position.x = 0.56;
      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.12, 0.16), darkWoodMat);
      frameTop.position.set(0, 2.35, 0);

      const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.24, 0.08), plasticMat);
      doorPanel.position.set(0, 1.12, -0.02);
      doorPanel.castShadow = true;

      // Brass handle
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), brushedMetalMat);
      handle.position.set(0.38, 1.02, 0.05);

      // Glitched EXIT sign
      const signTex = makeExitSignTexture('S̸A̷Í̵D̶A', true);
      extraDisposables.push(signTex);
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xff4444),
        emissiveIntensity: 1.2,
        roughness: 0.3,
      });
      extraDisposables.push(signMat);

      const signBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.2, 0.08), signMat);
      signBox.position.set(0, 2.55, 0.04);

      // Recursive tiny door inside the door
      const miniDoor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.72, 0.09), darkWoodMat);
      miniDoor.position.set(0, 0.36, 0.03);

      group.add(frameLeft, frameRight, frameTop, doorPanel, handle, signBox, miniDoor);
      hitBox = createHitBox(1.3, 2.7, 0.4, 1.35, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        signMat.emissiveIntensity = Math.random() > 0.12 ? 1.1 + Math.sin(elapsed * 21) * 0.3 : 0.1;
        doorPanel.rotation.y = Math.sin(elapsed * 2.5) * 0.04 * (1 + inspectedBoost * 5);
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'pilar_corrompido': {
      meta = {
        id,
        type: category,
        title: 'Pilar com UV Corrompido',
        description: 'A textura do papel de parede rasgou e expôs blocos sem shader.',
        severity: 2,
        discovered: false,
      };

      const corruptMat = new THREE.MeshStandardMaterial({
        map: textures.wallpaperCorrupt,
        roughness: 0.75,
        metalness: 0.05,
      });
      const errorMat = new THREE.MeshStandardMaterial({
        map: textures.errorGrid,
        emissive: new THREE.Color(0x3a003a),
        emissiveIntensity: 0.5,
        roughness: 0.3,
        metalness: 0.2,
      });
      extraDisposables.push(corruptMat, errorMat);

      const baseCol = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, ceilingHeight, 1.15),
        corruptMat
      );
      baseCol.position.y = ceilingHeight / 2;
      baseCol.castShadow = true;
      baseCol.receiveShadow = true;

      const glitchSlice = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.45, 1.26), errorMat);
      glitchSlice.position.y = 1.4;

      const ring = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.12, 1.42), wireGhostMat);
      ring.position.y = 1.4;

      group.add(baseCol, glitchSlice, ring);
      hitBox = createHitBox(1.5, ceilingHeight, 1.5, ceilingHeight / 2, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        glitchSlice.position.y = 1.25 + Math.sin(elapsed * 4.5) * 0.55;
        glitchSlice.rotation.y = elapsed * 0.9 * (1 + inspectedBoost * 3);
        ring.position.y = glitchSlice.position.y;
        ring.rotation.y = -elapsed * 1.4;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'luz_bugada': {
      meta = {
        id,
        type: category,
        title: 'Luminária Fluorescente Caída',
        description: 'Painel do teto desprendeu e flutua girando em estrobo ultravioleta.',
        severity: 2,
        discovered: false,
      };

      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.1), brushedMetalMat);
      const panelMat = new THREE.MeshStandardMaterial({
        color: 0xd9ffea,
        emissive: new THREE.Color(0x9affcf),
        emissiveIntensity: 2.0,
        roughness: 0.2,
      });
      extraDisposables.push(panelMat);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.09, 0.98), panelMat);

      const floater = new THREE.Group();
      floater.position.y = 1.55;
      floater.add(frame, panel);

      const wire1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, ceilingHeight - 1.55, 6),
        brushedMetalMat
      );
      wire1.position.set(0.4, 1.55 + (ceilingHeight - 1.55) / 2, 0.4);

      const localLight = new THREE.PointLight(0x88ffd0, 1.8, 7, 2);
      localLight.position.y = 1.45;

      group.add(floater, wire1, localLight, createContactShadow(0.75));
      hitBox = createHitBox(1.2, 1.8, 1.2, 1.45, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        floater.position.y = 1.45 + Math.sin(elapsed * 2.2) * 0.25;
        floater.rotation.x = 0.4 + Math.sin(elapsed * 1.7) * 0.35;
        floater.rotation.y = elapsed * (0.8 + inspectedBoost * 2.5);
        const strobe = Math.sin(elapsed * 34) > -0.35 ? 1.8 : 0.15;
        panelMat.emissiveIntensity = strobe;
        localLight.intensity = strobe * 1.1;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'entidade_tpose': {
      meta = {
        id,
        type: category,
        title: 'Silhueta em T-Pose',
        description: 'Modelo sem animação travado na pose padrão; move-se fora do campo de visão.',
        severity: 3,
        discovered: false,
      };

      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x16140e,
        roughness: 0.92,
        metalness: 0.05,
      });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff5b8 });
      extraDisposables.push(bodyMat, eyeMat);

      const rig = new THREE.Group();
      // Legs
      const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.92, 10), bodyMat);
      legL.position.set(-0.14, 0.46, 0);
      const legR = legL.clone();
      legR.position.x = 0.14;
      // Pelvis & Torso
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.24), bodyMat);
      torso.position.y = 1.25;
      // Arms (T-Pose!)
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.12), bodyMat);
      armL.position.set(-0.56, 1.5, 0);
      const armR = armL.clone();
      armR.position.x = 0.56;
      // Head + staring eyes
      const headGroup = new THREE.Group();
      headGroup.position.y = 1.78;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), bodyMat);
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eyeMat);
      eyeL.position.set(-0.06, 0.02, 0.155);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.06;
      headGroup.add(head, eyeL, eyeR);

      rig.add(legL, legR, torso, armL, armR, headGroup);
      rig.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = true;
      });

      group.add(rig, createContactShadow(0.55));
      hitBox = createHitBox(1.5, 2.0, 0.6, 1.0, id);
      group.add(hitBox);

      updateFn = (elapsed, delta, playerPos, playerForward) => {
        _tmpVec.copy(group.position).sub(playerPos);
        const dist = _tmpVec.length();
        _tmpDir.copy(_tmpVec).normalize();
        const lookingAt = playerForward.dot(_tmpDir);

        // Moves silently closer only when NOT looked at and within range
        if (lookingAt < 0.35 && dist > 2.6 && dist < 14) {
          group.position.addScaledVector(_tmpDir, -delta * 0.9);
          group.position.y = 0;
        }
        // Always snaps head toward player
        const yaw = Math.atan2(playerPos.x - group.position.x, playerPos.z - group.position.z);
        group.rotation.y = yaw;
        headGroup.rotation.z = Math.sin(elapsed * 22) * 0.08 * (1 + inspectedBoost * 3);
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'escada_impossivel': {
      meta = {
        id,
        type: category,
        title: 'Escada Para o Forro Selado',
        description: 'Degraus sobem diretamente contra uma placa fechada do teto.',
        severity: 1,
        discovered: false,
      };

      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.24), darkWoodMat);
        step.position.set(0, 0.2 + t * (ceilingHeight - 0.45), -0.7 + t * 1.4);
        step.castShadow = true;
        group.add(step);
      }
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 2.5), brushedMetalMat);
      railL.position.set(-0.38, ceilingHeight * 0.5, 0);
      railL.rotation.x = -0.82;
      const railR = railL.clone();
      railR.position.x = 0.38;

      const voidPatch = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.05, 0.95),
        new THREE.MeshBasicMaterial({ color: 0x050507 })
      );
      voidPatch.position.set(0, ceilingHeight - 0.02, 0.72);
      extraDisposables.push(voidPatch.material as THREE.Material);

      group.add(railL, railR, voidPatch, createContactShadow(0.95));
      hitBox = createHitBox(1.1, ceilingHeight, 1.8, ceilingHeight / 2, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        if (inspectedBoost > 0.05) {
          group.position.x = position.x + Math.sin(elapsed * 45) * 0.03 * inspectedBoost;
          inspectedBoost = Math.max(0, inspectedBoost - 0.015);
        }
      };
      break;
    }

    case 'relogio_louco': {
      meta = {
        id,
        type: category,
        title: 'Relógio Invertido',
        description: 'Os ponteiros giram no sentido anti-horário; os números estão embaralhados.',
        severity: 1,
        discovered: false,
      };

      const clockTex = createClockFaceTexture();
      extraDisposables.push(clockTex);

      const casing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.08, 24),
        brushedMetalMat
      );
      casing.rotation.x = Math.PI / 2;
      casing.position.y = 1.85;

      const faceMat = new THREE.MeshStandardMaterial({
        map: clockTex,
        roughness: 0.4,
      });
      extraDisposables.push(faceMat);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), faceMat);
      face.position.set(0, 1.85, 0.042);

      const handMin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.25, 0.015), darkWoodMat);
      handMin.geometry.translate(0, 0.11, 0);
      handMin.position.set(0, 1.85, 0.055);

      const handHour = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.16, 0.015), wireGhostMat);
      handHour.geometry.translate(0, 0.07, 0);
      handHour.position.set(0, 1.85, 0.06);

      group.add(casing, face, handMin, handHour);
      hitBox = createHitBox(0.9, 0.9, 0.35, 1.85, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        const mult = 1 + inspectedBoost * 6;
        handMin.rotation.z = elapsed * 5.2 * mult;
        handHour.rotation.z = -elapsed * 1.4 * mult;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'quadro_recursivo': {
      meta = {
        id,
        type: category,
        title: 'Fotografia da Própria Sala',
        description: 'Um registro antigo deste mesmo corredor vazando pixels na parede.',
        severity: 2,
        discovered: false,
      };

      const outerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.92, 0.07), darkWoodMat);
      outerFrame.position.y = 1.65;

      const photoMat = new THREE.MeshStandardMaterial({
        map: textures.referencePhoto,
        roughness: 0.45,
        metalness: 0.05,
      });
      extraDisposables.push(photoMat);

      const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 0.78), photoMat);
      photoPlane.position.set(0, 1.65, 0.038);

      group.add(outerFrame, photoPlane);
      hitBox = createHitBox(1.3, 1.0, 0.3, 1.65, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        outerFrame.rotation.z = Math.sin(elapsed * 1.5) * 0.08 * (1 + inspectedBoost * 4);
        photoPlane.rotation.z = outerFrame.rotation.z;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'bloco_erro': {
      meta = {
        id,
        type: category,
        title: 'Aglomerado Sem Textura',
        description: 'Geometria órfã com textura ausente (#FF00FF) flutuando sem gravidade.',
        severity: 3,
        discovered: false,
      };

      const errMat = new THREE.MeshStandardMaterial({
        map: textures.errorGrid,
        emissive: new THREE.Color(0x500050),
        emissiveIntensity: 0.6,
        roughness: 0.35,
      });
      extraDisposables.push(errMat);

      const cluster = new THREE.Group();
      cluster.position.y = 1.35;
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), errMat);
      const shard1 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), errMat);
      shard1.position.set(0.48, 0.35, 0.22);
      const shard2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), errMat);
      shard2.position.set(-0.44, -0.28, 0.3);
      const cage = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.08, 1.08), wireGhostMat);

      cluster.add(core, shard1, shard2, cage);
      group.add(cluster, createContactShadow(0.65));
      hitBox = createHitBox(1.2, 1.4, 1.2, 1.35, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        const s = 1 + inspectedBoost * 2.5;
        cluster.position.y = 1.3 + Math.sin(elapsed * 2.8) * 0.18;
        core.rotation.x = elapsed * 0.9 * s;
        core.rotation.y = elapsed * 1.3 * s;
        cage.rotation.y = -elapsed * 0.7 * s;
        shard1.rotation.z = elapsed * 2.1;
        shard2.rotation.x = -elapsed * 1.9;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'telefone_fantasma': {
      meta = {
        id,
        type: category,
        title: 'Telefone Tocando Sem Linha',
        description: 'Aparelho corporativo desconectado emitindo sinal de linha ocupada.',
        severity: 1,
        discovered: false,
      };

      const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.88, 0.42), darkWoodMat);
      pedestal.position.y = 0.44;
      pedestal.castShadow = true;

      const phoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.24), plasticMat);
      phoneBase.position.y = 0.93;

      const handset = new THREE.Group();
      handset.position.y = 1.02;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.06), plasticMat);
      const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), brushedMetalMat);
      earL.position.set(-0.11, -0.02, 0);
      const earR = earL.clone();
      earR.position.x = 0.11;
      handset.add(bar, earL, earR);

      group.add(pedestal, phoneBase, handset, createContactShadow(0.45));
      hitBox = createHitBox(0.6, 1.35, 0.6, 0.65, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        const ringPulse = Math.sin(elapsed * 4.2) > 0.2 ? 1 : 0;
        handset.position.y = 1.02 + inspectedBoost * 0.35 + ringPulse * Math.abs(Math.sin(elapsed * 48)) * 0.03;
        handset.rotation.z = ringPulse * Math.sin(elapsed * 55) * 0.08;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'buraco_void': {
      meta = {
        id,
        type: category,
        title: 'Rasgo no Polígono do Chão',
        description: 'O carpete se abriu revelando o wireframe vazio abaixo do nível.',
        severity: 3,
        discovered: false,
      };

      const rimMat = new THREE.MeshStandardMaterial({
        color: 0x3b3314,
        roughness: 0.9,
      });
      const abyssMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
      extraDisposables.push(rimMat, abyssMat);

      const rim = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 7), rimMat);
      rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.018;

      const abyss = new THREE.Mesh(new THREE.CircleGeometry(0.88, 7), abyssMat);
      abyss.rotation.x = -Math.PI / 2;
      abyss.position.y = 0.021;

      const gridRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.02, 6, 14), wireGhostMat);
      gridRing.rotation.x = Math.PI / 2;
      gridRing.position.y = 0.06;

      group.add(rim, abyss, gridRing);
      hitBox = createHitBox(2.0, 0.6, 2.0, 0.3, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        gridRing.rotation.z = elapsed * (0.9 + inspectedBoost * 3);
        gridRing.position.y = 0.05 + Math.sin(elapsed * 3) * 0.04;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'gravidade_quebrada': {
      meta = {
        id,
        type: category,
        title: 'Mobília Invertida no Teto',
        description: 'Mesa e cadeira coladas de ponta-cabeça nas placas acústicas do forro.',
        severity: 2,
        discovered: false,
      };

      const invertedGroup = new THREE.Group();
      invertedGroup.position.y = ceilingHeight - 0.02;
      invertedGroup.rotation.z = Math.PI;

      const top = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.7), darkWoodMat);
      top.position.y = 0.72;
      invertedGroup.add(top);

      const legCoords: Array<[number, number]> = [
        [-0.5, -0.28],
        [0.5, -0.28],
        [-0.5, 0.28],
        [0.5, 0.28],
      ];
      for (const [lx, lz] of legCoords) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.06), brushedMetalMat);
        leg.position.set(lx, 0.36, lz);
        invertedGroup.add(leg);
      }

      group.add(invertedGroup, createContactShadow(0.75));
      hitBox = createHitBox(1.3, 1.3, 1.0, ceilingHeight - 0.55, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        invertedGroup.rotation.y = elapsed * (0.35 + inspectedBoost * 2.2);
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'balao_carnivoro': {
      meta = {
        id,
        type: category,
        title: 'Balão Carnívoro',
        description: 'Balão flutuante com sorriso dentado e tentáculo pendurado no ar.',
        severity: 3,
        discovered: false,
      };

      const balloonMat = new THREE.MeshStandardMaterial({
        color: 0xd91c1c,
        roughness: 0.22,
        metalness: 0.12,
      });
      const toothMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      extraDisposables.push(balloonMat, toothMat);

      const balloonGroup = new THREE.Group();
      balloonGroup.position.y = 1.65;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), balloonMat);
      orb.scale.set(1, 1.18, 1);

      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.06), toothMat);
      mouth.position.set(0, -0.05, 0.29);

      const tail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.008, 1.15, 6),
        darkWoodMat
      );
      tail.position.y = -0.85;

      balloonGroup.add(orb, mouth, tail);
      group.add(balloonGroup, createContactShadow(0.45));
      hitBox = createHitBox(0.9, 1.9, 0.9, 1.45, id);
      group.add(hitBox);

      updateFn = (elapsed, _delta, playerPos) => {
        balloonGroup.position.y = 1.65 + Math.sin(elapsed * 2.5) * 0.14;
        const yaw = Math.atan2(playerPos.x - group.position.x, playerPos.z - group.position.z);
        balloonGroup.rotation.y = yaw - group.rotation.y;
        balloonGroup.rotation.z = Math.sin(elapsed * 6) * 0.08 * (1 + inspectedBoost * 3);
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'poltrona_prisma': {
      meta = {
        id,
        type: category,
        title: 'Poltrona do Porão Cromático',
        description: 'Velha poltrona estofada cercada por feixes prismáticos impossíveis.',
        severity: 2,
        discovered: false,
      };

      const fabricMat = new THREE.MeshStandardMaterial({
        color: 0x5c4f41,
        roughness: 0.95,
      });
      const prismMat = new THREE.MeshBasicMaterial({
        map: textures.prismStreak,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      extraDisposables.push(fabricMat, prismMat);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.9), fabricMat);
      base.position.y = 0.21;
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.28), fabricMat);
      back.position.set(0, 0.68, -0.32);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.85), fabricMat);
      armL.position.set(-0.42, 0.46, 0);
      const armR = armL.clone();
      armR.position.x = 0.42;

      const prismPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), prismMat);
      prismPlane.rotation.x = -Math.PI / 2;
      prismPlane.position.set(0.75, 0.024, 0.85);

      group.add(base, back, armL, armR, prismPlane, createContactShadow(0.85));
      hitBox = createHitBox(1.2, 1.3, 1.2, 0.65, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        if (inspectedBoost > 0.05) {
          back.rotation.x = Math.sin(elapsed * 28) * 0.1 * inspectedBoost;
          inspectedBoost = Math.max(0, inspectedBoost - 0.015);
        }
      };
      break;
    }

    case 'mariposa_presa': {
      meta = {
        id,
        type: category,
        title: 'Mariposa da Morte',
        description: 'Inseto gigante preso em loop batendo asas contra o ar vazio.',
        severity: 2,
        discovered: false,
      };

      const mothMat = new THREE.MeshStandardMaterial({ color: 0x7d291a, roughness: 0.8 });
      const wingMat = new THREE.MeshStandardMaterial({
        color: 0xe6e0cc,
        roughness: 0.6,
        side: THREE.DoubleSide,
      });
      extraDisposables.push(mothMat, wingMat);

      const moth = new THREE.Group();
      moth.position.y = 1.95;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.35, 4, 8), mothMat);
      const wGeoR = new THREE.PlaneGeometry(0.55, 0.45);
      wGeoR.translate(0.27, 0, 0);
      const wR = new THREE.Mesh(wGeoR, wingMat);
      const wGeoL = new THREE.PlaneGeometry(0.55, 0.45);
      wGeoL.translate(-0.27, 0, 0);
      const wL = new THREE.Mesh(wGeoL, wingMat);

      moth.add(body, wR, wL);
      group.add(moth, createContactShadow(0.45));
      hitBox = createHitBox(1.1, 1.2, 1.1, 1.95, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        const flap = Math.sin(elapsed * (22 + inspectedBoost * 20)) * 0.65;
        wR.rotation.y = flap;
        wL.rotation.y = -flap;
        moth.position.y = 1.95 + Math.sin(elapsed * 7) * 0.12;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'olhos_flutuantes': {
      meta = {
        id,
        type: category,
        title: 'Olhos Flutuantes do Sorriso',
        description: 'Globos oculares suspensos no ar acompanham cada movimento seu.',
        severity: 3,
        discovered: false,
      };

      const scleraMat = new THREE.MeshStandardMaterial({
        color: 0xf4eee6,
        roughness: 0.2,
      });
      const veinMat = new THREE.MeshStandardMaterial({
        color: 0xa62626,
        roughness: 0.5,
      });
      const irisColors = [0x22d3ee, 0x22c55e, 0xd946ef, 0x3b82f6];
      const irisMats = irisColors.map(
        (c) => new THREE.MeshBasicMaterial({ color: c })
      );
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
      extraDisposables.push(scleraMat, veinMat, pupilMat, ...irisMats);

      const eyes: THREE.Group[] = [];
      const eyeSpecs: Array<[number, number, number, number]> = [
        [0, 1.85, 0, 0.22],
        [-0.48, 1.45, 0.18, 0.16],
        [0.46, 1.62, -0.16, 0.15],
        [0.2, 2.25, 0.12, 0.13],
      ];

      eyeSpecs.forEach(([ex, ey, ez, rad], idx) => {
        const eyePivot = new THREE.Group();
        eyePivot.position.set(ex, ey, ez);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(rad, 16, 16), scleraMat);
        const iris = new THREE.Mesh(
          new THREE.CircleGeometry(rad * 0.48, 14),
          irisMats[idx % irisMats.length]
        );
        iris.position.z = rad * 0.96;
        const pupil = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.22, 12), pupilMat);
        pupil.position.z = rad * 0.98;
        const nerve = new THREE.Mesh(
          new THREE.CylinderGeometry(rad * 0.12, rad * 0.04, rad * 1.4, 6),
          veinMat
        );
        nerve.rotation.x = Math.PI / 2;
        nerve.position.z = -rad * 0.9;
        eyePivot.add(orb, iris, pupil, nerve);
        eyes.push(eyePivot);
        group.add(eyePivot);
      });

      const eyeLight = new THREE.PointLight(0xff4466, 1.1, 4.5, 2);
      eyeLight.position.set(0, 1.8, 0.3);
      group.add(eyeLight, createContactShadow(0.65));
      hitBox = createHitBox(1.3, 1.5, 1.1, 1.75, id);
      group.add(hitBox);

      updateFn = (elapsed, _delta, playerPos) => {
        eyes.forEach((eye, idx) => {
          eye.position.y =
            eyeSpecs[idx][1] + Math.sin(elapsed * 2.2 + idx * 1.3) * 0.12;
          eye.lookAt(playerPos.x, playerPos.y, playerPos.z);
        });
        if (inspectedBoost > 0) {
          eyeLight.intensity = 1.1 + inspectedBoost * 2.5;
          inspectedBoost = Math.max(0, inspectedBoost - 0.015);
        }
      };
      break;
    }

    case 'tunel_brinquedo': {
      meta = {
        id,
        type: category,
        title: 'Túnel Plástico Anômalo',
        description: 'Tubo colorido de playground termina em um vazio escuro sem continuação.',
        severity: 2,
        discovered: false,
      };

      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0xc95a36,
        roughness: 0.34,
        side: THREE.DoubleSide,
      });
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0xe6c837,
        roughness: 0.3,
      });
      const blackHoleMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
      extraDisposables.push(tubeMat, rimMat, blackHoleMat);

      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 1.7, 20, 1, true),
        tubeMat
      );
      cyl.rotation.x = Math.PI / 2;
      cyl.position.y = 0.72;

      const lipFront = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.08, 10, 22), rimMat);
      lipFront.position.set(0, 0.72, 0.85);

      const lipBack = lipFront.clone();
      lipBack.position.z = -0.85;

      const abyss = new THREE.Mesh(new THREE.CircleGeometry(0.66, 20), blackHoleMat);
      abyss.position.set(0, 0.72, -0.75);

      group.add(cyl, lipFront, lipBack, abyss, createContactShadow(1.0));
      hitBox = createHitBox(1.5, 1.5, 1.85, 0.75, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        const shake = inspectedBoost * 0.04;
        cyl.position.x = Math.sin(elapsed * 32) * shake;
        lipFront.rotation.z = Math.sin(elapsed * 1.4) * 0.04;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'mesa_festa_vazia': {
      meta = {
        id,
        type: category,
        title: 'Mesa do Nível Fun (=)',
        description: 'Toalha branca impecável para convidados que nunca existiram.',
        severity: 2,
        discovered: false,
      };

      const clothMat = new THREE.MeshStandardMaterial({
        color: 0xeae6dc,
        roughness: 0.88,
      });
      const cupMat = new THREE.MeshStandardMaterial({
        color: 0xd92626,
        roughness: 0.35,
      });
      extraDisposables.push(clothMat, cupMat);

      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.52, 0.82), clothMat);
      tableTop.position.y = 0.56;
      tableTop.castShadow = true;

      const legs = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 0.68), darkWoodMat);
      legs.position.y = 0.15;

      const cups: THREE.Mesh[] = [];
      for (let c = 0; c < 3; c++) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.14, 10), cupMat);
        cup.position.set(-0.38 + c * 0.38, 0.89, (c % 2 === 0 ? 1 : -1) * 0.14);
        cups.push(cup);
        group.add(cup);
      }

      group.add(tableTop, legs, createContactShadow(0.9));
      hitBox = createHitBox(1.55, 1.1, 0.95, 0.55, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        cups.forEach((cup, i) => {
          cup.position.y =
            0.89 + (inspectedBoost > 0.05 ? Math.abs(Math.sin(elapsed * 26 + i)) * 0.18 * inspectedBoost : 0);
        });
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }

    case 'eco_geometrico':
    default: {
      meta = {
        id,
        type: 'eco_geometrico',
        title: 'Eco de Geometria Fantasma',
        description: 'Duplicata semitransparente de uma pilastra vibrando fora de fase.',
        severity: 2,
        discovered: false,
      };

      const echoMat = new THREE.MeshBasicMaterial({
        color: 0xe6d86e,
        wireframe: true,
        transparent: true,
        opacity: 0.48,
      });
      extraDisposables.push(echoMat);

      const pillar1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, ceilingHeight, 0.95), echoMat);
      pillar1.position.y = ceilingHeight / 2;
      const pillar2 = new THREE.Mesh(
        new THREE.BoxGeometry(1.02, ceilingHeight, 1.02),
        wireGhostMat
      );
      pillar2.position.set(0.18, ceilingHeight / 2, -0.14);

      group.add(pillar1, pillar2);
      hitBox = createHitBox(1.3, ceilingHeight, 1.3, ceilingHeight / 2, id);
      group.add(hitBox);

      updateFn = (elapsed) => {
        pillar2.position.x = Math.sin(elapsed * 8) * 0.24 * (1 + inspectedBoost * 2);
        pillar2.position.z = Math.cos(elapsed * 7) * 0.24;
        pillar1.rotation.y = Math.sin(elapsed * 2) * 0.06;
        inspectedBoost = Math.max(0, inspectedBoost - 0.015);
      };
      break;
    }
  }

  return {
    meta,
    group,
    hitBox,
    basePosition: position.clone(),
    update: updateFn,
    onInspect: () => {
      meta.discovered = true;
      inspectedBoost = 1;
    },
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
      extraDisposables.forEach((d) => d.dispose());
    },
  };
}

export function createClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ece6cc';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#221f14';
  ctx.lineWidth = 6;
  ctx.stroke();

  const nums = ['0', '0', '11', '9', '?', '5', '6', '6', '8', '3', '10', '0'];
  ctx.fillStyle = '#1b180f';
  ctx.font = 'bold 22px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const nx = 128 + Math.cos(ang) * 94;
    const ny = 128 + Math.sin(ang) * 94;
    ctx.fillText(nums[i], nx, ny);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

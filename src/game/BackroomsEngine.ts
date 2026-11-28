import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { BackroomsAudio } from './audio';
import { buildRoom, type GeneratedRoom } from './rooms';
import { createBackroomsTextures, type BackroomsTextureSet } from './textures';
import type { AABB2D, JumpscareInfo, RoomHUDState } from './types';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _centerNdc = new THREE.Vector2(0, 0);
const _upAxis = new THREE.Vector3(0, 1, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface EngineCallbacks {
  onHudUpdate: (state: RoomHUDState) => void;
  onGlitchFlash: () => void;
  onPointerLockChange: (locked: boolean) => void;
  onFlashlightChange: (on: boolean) => void;
  onJumpscareChange: (info: JumpscareInfo) => void;
  onContextLost: (lost: boolean) => void;
}

export class BackroomsEngine {
  private container: HTMLElement;
  private audio: BackroomsAudio;
  private callbacks: EngineCallbacks;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private textures: BackroomsTextureSet;
  private flashlight: THREE.SpotLight;
  private flashlightOn = true;

  private currentRoom: GeneratedRoom | null = null;
  private roomNumber = 1;
  private totalDiscovered = 0;

  private yaw = 0;
  private pitch = 0;
  private targetRoll = 0;
  private currentRoll = 0;
  private bobTimer = 0;

  private keys: Record<string, boolean> = {};
  private mobileInput = { x: 0, y: 0 };
  private isDraggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private isLocked = false;
  private isPaused = true;

  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private lastCrtDraw = 0;
  private lastHudEmit = 0;
  private transitionCooldown = 0;
  private graceTimer = 1.8;
  private jumpscareTimer = 0;
  private isCaught = false;
  private monsterProximity = 0;
  private lastEventText: string | null = null;
  private lastEventDetail: string | null = null;
  private eventClearTimer = 0;

  private playerRadius = 0.42;

  constructor(
    container: HTMLElement,
    audio: BackroomsAudio,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.audio = audio;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x7a6c30);
    this.scene.fog = new THREE.FogExp2(0x7a6c30, 0.058);

    this.camera = new THREE.PerspectiveCamera(
      70,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      65
    );
    this.camera.rotation.order = 'YXZ';

    // Mandatory studio environment map via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Warm/cool ambient fill
    const hemi = new THREE.HemisphereLight(0xf6eeaa, 0x3b3314, 0.72);
    this.scene.add(hemi);

    // Camcorder headlamp / flashlight
    this.flashlight = new THREE.SpotLight(0xfff6cc, 14, 18, Math.PI / 4.2, 0.65, 1.5);
    this.flashlight.position.set(0, 0, 0);
    this.flashlight.target.position.set(0, 0, -1);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlight.target);
    this.scene.add(this.camera);

    // Layer 1 for fast anomaly hitbox raycasting
    _raycaster.layers.set(1);
    _raycaster.far = 6.5;

    this.textures = createBackroomsTextures(
      this.renderer.capabilities.getMaxAnisotropy()
    );

    this.loadRoom(1, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  public startGame(): void {
    this.isPaused = false;
    this.audio.start();
    this.requestPointerLock();
  }

  public requestPointerLock(): void {
    try {
      const canvas = this.renderer.domElement;
      if (document.pointerLockElement !== canvas && canvas.requestPointerLock) {
        const res = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            // Drag-to-look fallback remains active automatically
          });
        }
      }
    } catch {
      // Fallback drag-to-look works seamlessly
    }
  }

  public toggleFlashlight(): boolean {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.intensity = this.flashlightOn ? 14 : 0;
    this.callbacks.onFlashlightChange(this.flashlightOn);
    return this.flashlightOn;
  }

  public forceNextRoom(): void {
    if (this.transitionCooldown > 0) return;
    this.transitionToNextRoom();
  }

  public setMobileMove(x: number, y: number): void {
    this.mobileInput.x = x;
    this.mobileInput.y = y;
  }

  public triggerInspect(): void {
    if (!this.currentRoom || this.isPaused) return;
    _raycaster.setFromCamera(_centerNdc, this.camera);
    const hitBoxes = this.currentRoom.anomalies.map((a) => a.hitBox);
    const intersects = _raycaster.intersectObjects(hitBoxes, false);
    if (intersects.length === 0) return;

    const hitId = intersects[0].object.userData.anomalyId as string;
    const anomaly = this.currentRoom.anomalies.find((a) => a.meta.id === hitId);
    if (!anomaly) return;

    const wasNew = !anomaly.meta.discovered;
    anomaly.onInspect();
    if (wasNew) {
      this.totalDiscovered++;
    }
    this.audio.playInspectChime();
    this.audio.playGlitchBurst(0.65);
    this.callbacks.onGlitchFlash();

    this.lastEventText = anomaly.meta.title;
    this.lastEventDetail = anomaly.meta.description;
    this.eventClearTimer = 4.2;
    this.emitHudState(null);
  }

  public retryCurrentRoom(): void {
    if (!this.currentRoom) return;
    this.isCaught = false;
    this.jumpscareTimer = 0;
    this.isPaused = false;
    this.graceTimer = 2.0;
    this.monsterProximity = 0;
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.currentRoom.spawnPosition);
    this.yaw = 0;
    this.pitch = 0;
    this.currentRoom.monster.resetPosition();
    this.callbacks.onJumpscareChange({
      active: false,
      caughtScreen: false,
      monsterName: this.currentRoom.monster.meta.name,
      monsterSubtitle: this.currentRoom.monster.meta.subtitle,
      roomLabel: this.currentRoom.roomLabel,
      totalDiscovered: this.totalDiscovered,
    });
    this.requestPointerLock();
    this.emitHudState(null);
  }

  public restartFromRoomOne(): void {
    this.isCaught = false;
    this.jumpscareTimer = 0;
    this.isPaused = false;
    this.totalDiscovered = 0;
    this.camera.fov = 70;
    this.camera.updateProjectionMatrix();
    this.loadRoom(1, false);
    this.callbacks.onJumpscareChange({
      active: false,
      caughtScreen: false,
      monsterName: this.currentRoom?.monster.meta.name ?? '',
      monsterSubtitle: this.currentRoom?.monster.meta.subtitle ?? '',
      roomLabel: 'Sala 01',
      totalDiscovered: 0,
    });
    this.requestPointerLock();
  }

  private triggerJumpscare(): void {
    if (!this.currentRoom || this.jumpscareTimer > 0 || this.isCaught) return;
    this.jumpscareTimer = 1.05;
    this.isPaused = true;
    this.flashlight.intensity = 22;
    this.audio.playJumpscareScream();
    this.callbacks.onGlitchFlash();
    this.callbacks.onJumpscareChange({
      active: true,
      caughtScreen: false,
      monsterName: this.currentRoom.monster.meta.name,
      monsterSubtitle: this.currentRoom.monster.meta.subtitle,
      roomLabel: this.currentRoom.roomLabel,
      totalDiscovered: this.totalDiscovered,
    });
  }

  private loadRoom(num: number, withShiftEffects: boolean): void {
    if (this.currentRoom) {
      this.scene.remove(this.currentRoom.group);
      this.currentRoom.dispose();
      this.currentRoom = null;
    }

    this.roomNumber = num;
    const room = buildRoom(num, this.textures, this.isSoftwareGl);
    this.currentRoom = room;
    this.scene.add(room.group);

    this.scene.background = new THREE.Color(room.fogColorHex);
    this.scene.fog = new THREE.FogExp2(room.fogColorHex, room.fogDensity);

    this.camera.position.copy(room.spawnPosition);
    this.yaw = 0;
    this.pitch = 0;
    this.graceTimer = 1.8;
    this.monsterProximity = 0;
    this.targetRoll = room.mutation === 'gravidade_torta' ? 0.045 : 0;

    if (withShiftEffects) {
      this.audio.playRoomShift();
      this.callbacks.onGlitchFlash();
      this.lastEventText = `${room.roomLabel} · ${room.themeLabel}`;
      this.lastEventDetail = `${room.mutationLabel} · Ameaça: ${room.monster.meta.name}`;
      this.eventClearTimer = 3.8;
    }

    this.emitHudState(null);
  }

  private transitionToNextRoom(): void {
    this.transitionCooldown = 1.0;
    this.loadRoom(this.roomNumber + 1, true);
  }

  private resolveCollisions(nextX: number, nextZ: number, colliders: AABB2D[]): {
    x: number;
    z: number;
  } {
    let px = nextX;
    let pz = nextZ;
    const r = this.playerRadius;

    for (let iter = 0; iter < 2; iter++) {
      for (const box of colliders) {
        const closestX = Math.max(box.minX, Math.min(px, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(pz, box.maxZ));
        const dx = px - closestX;
        const dz = pz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < r * r) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = r - dist;
            px += (dx / dist) * overlap;
            pz += (dz / dist) * overlap;
          } else {
            // Center inside AABB fallback
            px += r;
          }
        }
      }
    }

    return { x: px, z: pz };
  }

  private updateCrtStatic(elapsed: number): void {
    if (elapsed - this.lastCrtDraw < 0.075) return;
    this.lastCrtDraw = elapsed;

    const { crtStaticCtx, crtStaticCanvas, crtStaticTexture } = this.textures;
    const w = crtStaticCanvas.width;
    const h = crtStaticCanvas.height;

    const img = crtStaticCtx.createImageData(w, h);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = Math.random() > 0.15 ? Math.floor(Math.random() * 220) : 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = Math.min(255, v + 12);
      data[i + 3] = 255;
    }
    crtStaticCtx.putImageData(img, 0, 0);

    // Draw creepy watching eye or red glitch bar occasionally
    if (Math.sin(elapsed * 2.1) > 0.25) {
      crtStaticCtx.fillStyle = '#09090b';
      crtStaticCtx.beginPath();
      crtStaticCtx.ellipse(w / 2, h / 2, 26, 13, 0, 0, Math.PI * 2);
      crtStaticCtx.fill();

      crtStaticCtx.fillStyle = '#e52222';
      crtStaticCtx.beginPath();
      crtStaticCtx.arc(w / 2 + Math.sin(elapsed * 3) * 4, h / 2, 6, 0, Math.PI * 2);
      crtStaticCtx.fill();
    }

    crtStaticTexture.needsUpdate = true;
  }

  private emitHudState(hoveredId: string | null): void {
    if (!this.currentRoom) return;
    const discoveredInRoom = this.currentRoom.anomalies.filter(
      (a) => a.meta.discovered
    ).length;
    const hoveredAnomaly = hoveredId
      ? this.currentRoom.anomalies.find((a) => a.meta.id === hoveredId)?.meta ?? null
      : null;

    const lb = this.currentRoom.loopTriggerBox;
    const px = this.camera.position.x;
    const pz = this.camera.position.z;
    const nearLoopExit =
      px > lb.minX - 1.2 &&
      px < lb.maxX + 1.2 &&
      pz > lb.minZ - 1.2 &&
      pz < lb.maxZ + 2.5;

    const corruptionLevel = Math.min(
      100,
      14 + (this.roomNumber - 1) * 12 + discoveredInRoom * 6
    );

    this.callbacks.onHudUpdate({
      roomNumber: this.roomNumber,
      roomLabel: this.currentRoom.roomLabel,
      themeLabel: this.currentRoom.themeLabel,
      mutationLabel: this.currentRoom.mutationLabel,
      monsterName: this.currentRoom.monster.meta.name,
      monsterProximity: this.monsterProximity,
      anomaliesInRoom: this.currentRoom.anomalies.length,
      discoveredInRoom,
      totalDiscovered: this.totalDiscovered,
      corruptionLevel,
      hoveredAnomaly: hoveredAnomaly ? { ...hoveredAnomaly } : null,
      nearLoopExit,
      lastEventText: this.lastEventText,
      lastEventDetail: this.lastEventDetail,
    });
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const delta = Math.min(0.08, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    if (this.transitionCooldown > 0) {
      this.transitionCooldown = Math.max(0, this.transitionCooldown - delta);
    }

    if (this.eventClearTimer > 0) {
      this.eventClearTimer -= delta;
      if (this.eventClearTimer <= 0) {
        this.lastEventText = null;
        this.lastEventDetail = null;
      }
    }

    this.updateCrtStatic(elapsed);

    if (this.currentRoom) {
      this.currentRoom.wallTimeUniform.value = elapsed;

      // Update ceiling lights & flickering
      const isFlickerRoom = this.currentRoom.mutation === 'luz_piscando';
      for (const cl of this.currentRoom.ceilingLights) {
        let level = 1.55;
        if (isFlickerRoom || cl.flickerBias > 0.72) {
          const wave = Math.sin(elapsed * cl.flickerSpeed + cl.flickerBias * 10);
          level = wave > -0.55 ? 1.55 : 0.22;
        }
        cl.panelMat.emissiveIntensity = level;
        if (cl.light) {
          cl.light.intensity = level * 10.5;
        }
      }

      // Player movement
      if (!this.isPaused) {
        const moveZ =
          (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
          (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) +
          this.mobileInput.y;
        const moveX =
          (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
          (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) +
          this.mobileInput.x;

        const sprinting = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
        const speed = sprinting ? 5.6 : 3.5;

        _forward.set(0, 0, -1).applyAxisAngle(_upAxis, this.yaw);
        _right.set(1, 0, 0).applyAxisAngle(_upAxis, this.yaw);

        _moveVec.set(0, 0, 0);
        _moveVec.addScaledVector(_forward, moveZ);
        _moveVec.addScaledVector(_right, moveX);

        if (_moveVec.lengthSq() > 0.001) {
          _moveVec.normalize().multiplyScalar(speed * delta);
          const resolved = this.resolveCollisions(
            this.camera.position.x + _moveVec.x,
            this.camera.position.z + _moveVec.z,
            this.currentRoom.colliders
          );
          this.camera.position.x = resolved.x;
          this.camera.position.z = resolved.z;

          this.bobTimer += delta * (sprinting ? 12 : 8.2);
          this.camera.position.y = 1.65 + Math.sin(this.bobTimer) * 0.042;
          this.audio.playFootstep(sprinting);
        } else {
          this.camera.position.y = THREE.MathUtils.damp(
            this.camera.position.y,
            1.65,
            8,
            delta
          );
        }
      }

      // Update grace & jumpscare timers
      if (!this.isPaused && this.graceTimer > 0) {
        this.graceTimer = Math.max(0, this.graceTimer - delta);
      }

      if (this.jumpscareTimer > 0) {
        this.jumpscareTimer -= delta;
        // Snap monster face directly in front of camera with violent shake
        _forward.set(0, 0, -1).applyAxisAngle(_upAxis, this.yaw);
        const m = this.currentRoom.monster;
        m.group.position.set(
          this.camera.position.x + _forward.x * 0.72,
          1.65 - m.faceHeight + (Math.random() - 0.5) * 0.08,
          this.camera.position.z + _forward.z * 0.72
        );
        m.group.rotation.y = this.yaw;
        m.update(elapsed, delta, this.camera.position, this.currentRoom.colliders, true);

        this.camera.fov = 84 + Math.sin(elapsed * 55) * 5;
        this.camera.updateProjectionMatrix();
        this.camera.rotation.set(
          (Math.random() - 0.5) * 0.14,
          this.yaw + (Math.random() - 0.5) * 0.16,
          (Math.random() - 0.5) * 0.22,
          'YXZ'
        );

        if (this.jumpscareTimer <= 0) {
          this.isCaught = true;
          this.flashlight.intensity = this.flashlightOn ? 14 : 0;
          this.camera.fov = 70;
          this.camera.updateProjectionMatrix();
          try {
            if (document.pointerLockElement) {
              document.exitPointerLock();
            }
          } catch {
            // ignore
          }
          this.callbacks.onJumpscareChange({
            active: false,
            caughtScreen: true,
            monsterName: m.meta.name,
            monsterSubtitle: m.meta.subtitle,
            roomLabel: this.currentRoom.roomLabel,
            totalDiscovered: this.totalDiscovered,
          });
        }
      } else {
        // Smooth camera orientation + mutation tilt
        this.currentRoll = THREE.MathUtils.damp(
          this.currentRoll,
          this.targetRoll,
          4,
          delta
        );
        this.camera.rotation.set(this.pitch, this.yaw, this.currentRoll, 'YXZ');

        // Update monster pursuit when active
        if (!this.isPaused && !this.isCaught) {
          const monsterDist = this.currentRoom.monster.update(
            elapsed,
            delta,
            this.camera.position,
            this.currentRoom.colliders,
            false
          );
          this.monsterProximity = Math.max(0, Math.min(1, 1 - monsterDist / 8.5));

          if (monsterDist <= 1.05 && this.graceTimer <= 0) {
            this.triggerJumpscare();
          }
        }
      }

      // Update anomalies & measure proximity
      this.camera.getWorldDirection(_forward);
      let closestDist = 999;
      for (const anom of this.currentRoom.anomalies) {
        anom.update(elapsed, delta, this.camera.position, _forward);
        const d = this.camera.position.distanceTo(anom.group.position);
        if (d < closestDist) closestDist = d;
      }

      const proximity = Math.max(0, 1 - closestDist / 5.5);
      const corruption = Math.min(100, 14 + (this.roomNumber - 1) * 12);
      this.audio.updateAmbience(corruption, proximity, this.monsterProximity);

      // Check loop exit corridor trigger
      if (this.transitionCooldown <= 0 && !this.isPaused && !this.isCaught) {
        const lb = this.currentRoom.loopTriggerBox;
        const px = this.camera.position.x;
        const pz = this.camera.position.z;
        if (px >= lb.minX && px <= lb.maxX && pz >= lb.minZ && pz <= lb.maxZ) {
          this.transitionToNextRoom();
        }
      }

      // Raycast center crosshair at ~15Hz for crisp prompt updates
      if (elapsed - this.lastHudEmit > 0.065) {
        this.lastHudEmit = elapsed;
        _raycaster.setFromCamera(_centerNdc, this.camera);
        const hitBoxes = this.currentRoom.anomalies.map((a) => a.hitBox);
        const intersects = _raycaster.intersectObjects(hitBoxes, false);
        const hoveredId =
          intersects.length > 0
            ? (intersects[0].object.userData.anomalyId as string)
            : null;
        this.emitHudState(hoveredId);
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (e.code === 'KeyE' && !e.repeat) {
      this.triggerInspect();
    } else if (e.code === 'KeyF' && !e.repeat) {
      this.toggleFlashlight();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.isPaused) return;
    if (this.isLocked) {
      this.yaw -= e.movementX * 0.0022;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - e.movementY * 0.0022,
        -Math.PI / 2.2,
        Math.PI / 2.2
      );
    } else if (this.isDraggingLook) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.yaw -= dx * 0.0038;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - dy * 0.0038,
        -Math.PI / 2.2,
        Math.PI / 2.2
      );
    }
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.isPaused) return;
    if (e.button === 0) {
      if (this.isLocked) {
        this.triggerInspect();
      } else {
        this.isDraggingLook = true;
        this.lastDragX = e.clientX;
        this.lastDragY = e.clientY;
        this.triggerInspect();
        this.requestPointerLock();
      }
    }
  };

  private onMouseUp = (): void => {
    this.isDraggingLook = false;
  };

  private onPointerLockChange = (): void => {
    this.isLocked = document.pointerLockElement === this.renderer.domElement;
    this.callbacks.onPointerLockChange(this.isLocked);
  };

  private onTouchStart = (e: TouchEvent): void => {
    if (this.isPaused || e.touches.length !== 1) return;
    this.isDraggingLook = true;
    this.lastDragX = e.touches[0].clientX;
    this.lastDragY = e.touches[0].clientY;
  };

  private onTouchMove = (e: TouchEvent): void => {
    if (this.isPaused || !this.isDraggingLook || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - this.lastDragX;
    const dy = e.touches[0].clientY - this.lastDragY;
    this.lastDragX = e.touches[0].clientX;
    this.lastDragY = e.touches[0].clientY;
    this.yaw -= dx * 0.0045;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch - dy * 0.0045,
      -Math.PI / 2.2,
      Math.PI / 2.2
    );
  };

  private onTouchEnd = (): void => {
    this.isDraggingLook = false;
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onWebGLContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost(true);
  };

  private onWebGLContextRestored = (): void => {
    this.callbacks.onContextLost(false);
  };

  private bindEvents(): void {
    const canvas = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('touchstart', this.onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.onTouchEnd);
    canvas.addEventListener('webglcontextlost', this.onWebGLContextLost);
    canvas.addEventListener('webglcontextrestored', this.onWebGLContextRestored);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const canvas = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('touchstart', this.onTouchStart);
    canvas.removeEventListener('touchmove', this.onTouchMove);
    canvas.removeEventListener('touchend', this.onTouchEnd);
    canvas.removeEventListener('webglcontextlost', this.onWebGLContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onWebGLContextRestored);

    this.currentRoom?.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}

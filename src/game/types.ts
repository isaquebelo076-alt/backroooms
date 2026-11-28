import type * as THREE from 'three';

export type RoomTheme =
  | 'nivel_0_amarela'
  | 'poolrooms'
  | 'piscina_bolinhas'
  | 'tuneis_floral'
  | 'porao_poltrona'
  | 'camara_tijolos'
  | 'festa_inflavel'
  | 'sala_festa_vermelha'
  | 'corredor_monocromo'
  | 'smile_room';

export type AnomalyCategory =
  | 'cadeira_bugada'
  | 'tv_glitch'
  | 'porta_falsa'
  | 'pilar_corrompido'
  | 'luz_bugada'
  | 'entidade_tpose'
  | 'escada_impossivel'
  | 'relogio_louco'
  | 'quadro_recursivo'
  | 'bloco_erro'
  | 'telefone_fantasma'
  | 'buraco_void'
  | 'gravidade_quebrada'
  | 'eco_geometrico'
  | 'balao_carnivoro'
  | 'poltrona_prisma'
  | 'mariposa_presa'
  | 'olhos_flutuantes'
  | 'tunel_brinquedo'
  | 'mesa_festa_vazia';

export type MonsterArchetype =
  | 'bacteria'
  | 'smiler'
  | 'partygoer'
  | 'hound'
  | 'clump'
  | 'death_moth'
  | 'faceling'
  | 'red_kin'
  | 'smile_crawler';

export type RoomMutation =
  | 'normal_hum'
  | 'luz_piscando'
  | 'paredes_respirando'
  | 'gravidade_torta'
  | 'luz_doentia'
  | 'neblina_densa';

export interface AnomalyMetadata {
  id: string;
  type: AnomalyCategory;
  title: string;
  description: string;
  severity: 1 | 2 | 3;
  discovered: boolean;
}

export interface MonsterMetadata {
  archetype: MonsterArchetype;
  name: string;
  subtitle: string;
}

export interface AnomalyInstance {
  meta: AnomalyMetadata;
  group: THREE.Group;
  hitBox: THREE.Mesh;
  basePosition: THREE.Vector3;
  update: (
    elapsed: number,
    delta: number,
    playerPos: THREE.Vector3,
    playerForward: THREE.Vector3
  ) => void;
  onInspect: () => void;
  dispose: () => void;
}

export interface AABB2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface JumpscareInfo {
  active: boolean;
  caughtScreen: boolean;
  monsterName: string;
  monsterSubtitle: string;
  roomLabel: string;
  totalDiscovered: number;
}

export interface RoomHUDState {
  roomNumber: number;
  roomLabel: string;
  themeLabel: string;
  mutationLabel: string;
  monsterName: string;
  monsterProximity: number; // 0 to 1
  anomaliesInRoom: number;
  discoveredInRoom: number;
  totalDiscovered: number;
  corruptionLevel: number; // 0 to 100
  hoveredAnomaly: AnomalyMetadata | null;
  nearLoopExit: boolean;
  lastEventText: string | null;
  lastEventDetail: string | null;
}

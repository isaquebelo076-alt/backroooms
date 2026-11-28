import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FastForward,
  Flashlight,
  HelpCircle,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { JumpscareInfo, RoomHUDState } from '../game/types';

interface GameHUDProps {
  hud: RoomHUDState;
  jumpscare: JumpscareInfo;
  glitching: boolean;
  muted: boolean;
  flashlightOn: boolean;
  pointerLocked: boolean;
  onToggleMute: () => void;
  onToggleFlashlight: () => void;
  onNextRoom: () => void;
  onInspect: () => void;
  onMobileMove: (x: number, y: number) => void;
  onRetryRoom: () => void;
  onRestartRun: () => void;
}

export function GameHUD({
  hud,
  jumpscare,
  glitching,
  muted,
  flashlightOn,
  pointerLocked,
  onToggleMute,
  onToggleFlashlight,
  onNextRoom,
  onInspect,
  onMobileMove,
  onRetryRoom,
  onRestartRun,
}: GameHUDProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !e.repeat) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const dangerOpacity =
    hud.monsterProximity > 0.35
      ? Math.min(0.62, (hud.monsterProximity - 0.35) * 0.95)
      : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Subtle VHS Scanlines & Vignette */}
      <div className="vhs-scanlines pointer-events-none fixed inset-0 opacity-35" />
      <div className="vhs-vignette pointer-events-none fixed inset-0" />

      {/* Monster Proximity Danger Vignette */}
      {dangerOpacity > 0 && !jumpscare.caughtScreen && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 transition-opacity duration-150"
          style={{
            opacity: dangerOpacity,
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0) 48%, rgba(160, 14, 14, 0.72) 100%)',
          }}
        />
      )}

      {/* Glitch Flash Layer */}
      {glitching && (
        <div
          aria-hidden="true"
          className="animate-glitch-flash pointer-events-none fixed inset-0 bg-[#d900d9]/18 mix-blend-screen"
        />
      )}

      {/* Active Jumpscare Strobe Flash (while 3D monster lunges into camera) */}
      {jumpscare.active && (
        <div
          aria-live="assertive"
          className="animate-jumpscare-strobe pointer-events-none fixed inset-0 z-40 flex items-end justify-center border-8 border-[#dc2626]/80 bg-[#7f1d1d]/30 pb-16"
        >
          <div className="rounded bg-[#0d0c08]/90 px-5 py-2 font-display text-xl font-bold tracking-wider text-[#ff4d4d] sm:text-2xl">
            {jumpscare.monsterName}
          </div>
        </div>
      )}

      {/* Caught / Retry Screen after Jumpscare */}
      {jumpscare.caughtScreen && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0d0c08]/92 p-6">
          <div className="w-full max-w-md rounded-md border border-[#dc2626]/45 bg-[#16120c] p-6 text-[#f3ebd3]">
            <div className="font-mono-tabular text-xs text-[#f87171]">
              {jumpscare.roomLabel} · Sinal da Câmera Interrompido
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-[#fff5f5]">
              Você Foi Pego
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#dfd5ba]">
              <strong className="font-semibold text-[#fca5a5]">
                {jumpscare.monsterName}
              </strong>{' '}
              alcançou você dentro da sala. ({jumpscare.monsterSubtitle})
            </p>
            <div className="mt-3 font-mono-tabular text-xs text-[#cfc6a6]">
              Total de anomalias registradas: {jumpscare.totalDiscovered}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRetryRoom}
                className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md bg-[#d9c45b] px-5 py-2.5 font-display text-sm font-semibold text-[#151309] transition-colors hover:bg-[#ebd76e] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Tentar Esta Sala</span>
              </button>

              <button
                type="button"
                onClick={onRestartRun}
                className="min-h-[44px] cursor-pointer rounded-md border border-[#f3ebd3]/25 bg-[#221e14] px-4 py-2.5 text-sm font-medium text-[#f3ebd3] transition-colors hover:bg-[#2f291c] whitespace-nowrap shrink-0"
              >
                Voltar à Sala 01
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top HUD Bar: Minimal Camcorder Readout */}
      {!jumpscare.active && !jumpscare.caughtScreen && (
        <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
          <div className="pointer-events-auto rounded-md border border-[#d6c35c]/25 bg-[#121009]/88 px-3.5 py-2.5 text-[#f3ebd3]">
            <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-xs sm:text-sm">
              <span className="font-display font-bold tracking-wide text-[#f2df74]">
                {hud.roomLabel}
              </span>
              <span aria-hidden="true" className="text-[#f3ebd3]/40">
                ·
              </span>
              <span>
                Anomalias: {hud.discoveredInRoom}/{hud.anomaliesInRoom}
              </span>
              <span aria-hidden="true" className="text-[#f3ebd3]/40">
                ·
              </span>
              <span>Total: {hud.totalDiscovered}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#c7be9e]">
              <span>{hud.themeLabel}</span>
              <span aria-hidden="true" className="text-[#f3ebd3]/35">
                ·
              </span>
              <span className="text-[#f09080]">Ameaça: {hud.monsterName}</span>
            </div>
          </div>

          {!pointerLocked && (
            <div className="hidden rounded-md border border-[#f3ebd3]/15 bg-[#121009]/88 px-3 py-2 text-xs text-[#cfc6a6] sm:block">
              Clique na tela para travar o mouse ou arraste para olhar
            </div>
          )}
        </div>
      )}

      {/* Discovery / Shift Event Toast */}
      {hud.lastEventText && !jumpscare.active && !jumpscare.caughtScreen && (
        <div className="pointer-events-none fixed top-20 left-1/2 z-20 w-[min(420px,90vw)] -translate-x-1/2 rounded-md border border-[#d6c35c]/35 bg-[#121009]/92 px-4 py-2.5 text-center">
          <div className="font-display text-sm font-semibold text-[#f5e482]">
            {hud.lastEventText}
          </div>
          {hud.lastEventDetail && (
            <div className="mt-0.5 text-xs text-[#ded5b6]">
              {hud.lastEventDetail}
            </div>
          )}
        </div>
      )}

      {/* Center Crosshair & Contextual Inspection Prompt */}
      {!jumpscare.active && !jumpscare.caughtScreen && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div className="relative flex flex-col items-center">
            {hud.hoveredAnomaly ? (
              <div className="flex h-6 w-6 items-center justify-center rounded-sm border border-[#f5e482]">
                <div className="h-1.5 w-1.5 rounded-full bg-[#f5e482]" />
              </div>
            ) : (
              <div className="h-1.5 w-1.5 rounded-full bg-[#f3ebd3]/80" />
            )}

            {hud.hoveredAnomaly && (
              <div className="mt-3 rounded-md border border-[#d6c35c]/35 bg-[#121009]/92 px-3 py-1.5 text-center">
                <div className="font-display text-xs font-semibold text-[#f5e482]">
                  {hud.hoveredAnomaly.title}
                </div>
                <div className="mt-0.5 font-mono-tabular text-[11px] text-[#ded5b6]">
                  {hud.hoveredAnomaly.discovered
                    ? 'Registrada · [E / Clique] Reinspecionar'
                    : '[E / Clique] Registrar Anomalia'}
                </div>
              </div>
            )}

            {!hud.hoveredAnomaly && hud.nearLoopExit && (
              <div className="mt-4 rounded-md border border-[#d6c35c]/30 bg-[#121009]/90 px-3 py-1.5 text-center font-mono-tabular text-xs text-[#f2df74]">
                Passagem Sem Saída · Continue para o próximo loop
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Touch Pad */}
      {!dockCollapsed && !jumpscare.active && !jumpscare.caughtScreen && (
        <div className="pointer-events-auto fixed bottom-20 left-4 flex flex-col items-center gap-1 sm:hidden">
          <button
            type="button"
            aria-label="Andar para frente"
            onPointerDown={() => onMobileMove(0, 1)}
            onPointerUp={() => onMobileMove(0, 0)}
            onPointerLeave={() => onMobileMove(0, 0)}
            className="flex h-11 w-11 items-center justify-center rounded-md border border-[#d6c35c]/30 bg-[#121009]/88 text-sm font-bold text-[#f3ebd3]"
          >
            ▲
          </button>
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Andar para esquerda"
              onPointerDown={() => onMobileMove(-1, 0)}
              onPointerUp={() => onMobileMove(0, 0)}
              onPointerLeave={() => onMobileMove(0, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-md border border-[#d6c35c]/30 bg-[#121009]/88 text-sm font-bold text-[#f3ebd3]"
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Andar para trás"
              onPointerDown={() => onMobileMove(0, -1)}
              onPointerUp={() => onMobileMove(0, 0)}
              onPointerLeave={() => onMobileMove(0, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-md border border-[#d6c35c]/30 bg-[#121009]/88 text-sm font-bold text-[#f3ebd3]"
            >
              ▼
            </button>
            <button
              type="button"
              aria-label="Andar para direita"
              onPointerDown={() => onMobileMove(1, 0)}
              onPointerUp={() => onMobileMove(0, 0)}
              onPointerLeave={() => onMobileMove(0, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-md border border-[#d6c35c]/30 bg-[#121009]/88 text-sm font-bold text-[#f3ebd3]"
            >
              ▶
            </button>
          </div>
        </div>
      )}

      {!dockCollapsed &&
        hud.hoveredAnomaly &&
        !jumpscare.active &&
        !jumpscare.caughtScreen && (
          <button
            type="button"
            onClick={onInspect}
            className="pointer-events-auto fixed right-4 bottom-24 min-h-[44px] rounded-md bg-[#d9c45b] px-4 py-2 font-display text-sm font-semibold text-[#151309] sm:hidden"
          >
            Registrar
          </button>
        )}

      {/* Help Popover */}
      {showHelp && !dockCollapsed && !jumpscare.active && !jumpscare.caughtScreen && (
        <div className="pointer-events-auto fixed bottom-20 left-1/2 z-20 w-[min(460px,92vw)] -translate-x-1/2 rounded-md border border-[#d6c35c]/30 bg-[#121009]/95 p-4 text-xs leading-relaxed text-[#e6dec2]">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-sm font-semibold text-[#f5e482]">
              Como Jogar
            </span>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="cursor-pointer text-[#c7be9e] hover:text-white"
            >
              Fechar
            </button>
          </div>
          <p className="text-[#cfc6a6]">
            Cada sala tem uma entidade caçando você. Use Shift para correr,
            desvie pelas pilastras e registre anomalias mirando e apertando E ou
            clicando. Se o monstro encostar em você, você leva um jumpscare.
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-1.5 font-mono-tabular text-[11px] text-[#d6c35c]">
            <div>WASD / Setas: Mover</div>
            <div>Shift: Correr</div>
            <div>E / Clique: Registrar</div>
            <div>F: Lanterna · H: Ocultar HUD</div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      {!jumpscare.active && !jumpscare.caughtScreen && (
        <div className="pointer-events-none fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            className="pointer-events-auto mb-1.5 flex cursor-pointer items-center gap-1.5 rounded-t-md border border-b-0 border-[#d6c35c]/25 bg-[#121009]/88 px-3 py-1 text-[11px] font-medium text-[#cfc6a6] transition-colors hover:text-[#fff7dc] whitespace-nowrap shrink-0"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mostrar Controles</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ocultar Controles [H]</span>
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto flex items-center gap-1.5 rounded-md border border-[#d6c35c]/25 bg-[#121009]/90 p-1.5">
              <button
                type="button"
                onClick={onToggleMute}
                className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium text-[#f3ebd3] transition-colors hover:bg-[#262214] whitespace-nowrap shrink-0"
              >
                {muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-[#d6c35c]" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#d6c35c]" aria-hidden="true" />
                )}
                <span>{muted ? 'Mudo' : 'Som'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleFlashlight}
                className={`flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  flashlightOn
                    ? 'bg-[#d6c35c]/20 text-[#f5e482]'
                    : 'text-[#cfc6a6] hover:bg-[#262214]'
                }`}
              >
                <Flashlight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lanterna [F]</span>
              </button>

              <button
                type="button"
                onClick={onNextRoom}
                className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium text-[#f3ebd3] transition-colors hover:bg-[#262214] whitespace-nowrap shrink-0"
              >
                <FastForward className="h-3.5 w-3.5 text-[#d6c35c]" aria-hidden="true" />
                <span>Forçar Loop</span>
              </button>

              <button
                type="button"
                onClick={() => setShowHelp((prev) => !prev)}
                className={`flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showHelp
                    ? 'bg-[#d6c35c]/20 text-[#f5e482]'
                    : 'text-[#cfc6a6] hover:bg-[#262214]'
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ajuda</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

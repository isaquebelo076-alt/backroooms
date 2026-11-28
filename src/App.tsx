import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { StartScreen } from './components/StartScreen';
import { BackroomsAudio } from './game/audio';
import { BackroomsEngine } from './game/BackroomsEngine';
import type { JumpscareInfo, RoomHUDState } from './game/types';

const INITIAL_HUD: RoomHUDState = {
  roomNumber: 1,
  roomLabel: 'Sala 01',
  themeLabel: 'Nível 0 · Sala Amarela',
  mutationLabel: 'Oscilação Elétrica Crítica',
  monsterName: 'Howler / Bacteria',
  monsterProximity: 0,
  anomaliesInRoom: 3,
  discoveredInRoom: 0,
  totalDiscovered: 0,
  corruptionLevel: 14,
  hoveredAnomaly: null,
  nearLoopExit: false,
  lastEventText: null,
  lastEventDetail: null,
};

const INITIAL_JUMPSCARE: JumpscareInfo = {
  active: false,
  caughtScreen: false,
  monsterName: 'Entidade Bacteria',
  monsterSubtitle: '',
  roomLabel: 'Sala 01',
  totalDiscovered: 0,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BackroomsEngine | null>(null);
  const audioRef = useRef<BackroomsAudio | null>(null);
  const glitchTimerRef = useRef<number | null>(null);

  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(true);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [glitching, setGlitching] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [hud, setHud] = useState<RoomHUDState>(INITIAL_HUD);
  const [jumpscare, setJumpscare] = useState<JumpscareInfo>(INITIAL_JUMPSCARE);

  const triggerGlitchFlash = useCallback(() => {
    setGlitching(false);
    requestAnimationFrame(() => {
      setGlitching(true);
    });
    if (glitchTimerRef.current !== null) {
      window.clearTimeout(glitchTimerRef.current);
    }
    glitchTimerRef.current = window.setTimeout(() => {
      setGlitching(false);
    }, 340);
  }, []);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const audio = new BackroomsAudio();
    audioRef.current = audio;

    const engine = new BackroomsEngine(mountEl, audio, {
      onHudUpdate: (nextHud) => {
        setHud(nextHud);
      },
      onGlitchFlash: triggerGlitchFlash,
      onPointerLockChange: (locked) => {
        setPointerLocked(locked);
      },
      onFlashlightChange: (on) => {
        setFlashlightOn(on);
      },
      onJumpscareChange: (info) => {
        setJumpscare(info);
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });
    engineRef.current = engine;

    return () => {
      if (glitchTimerRef.current !== null) {
        window.clearTimeout(glitchTimerRef.current);
      }
      engine.dispose();
      audio.dispose();
      engineRef.current = null;
      audioRef.current = null;
    };
  }, [triggerGlitchFlash]);

  const handleStart = useCallback(() => {
    setStarted(true);
    engineRef.current?.startGame();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleFlashlight = useCallback(() => {
    if (!engineRef.current) return;
    const nextState = engineRef.current.toggleFlashlight();
    setFlashlightOn(nextState);
  }, []);

  const handleNextRoom = useCallback(() => {
    engineRef.current?.forceNextRoom();
  }, []);

  const handleInspect = useCallback(() => {
    engineRef.current?.triggerInspect();
  }, []);

  const handleMobileMove = useCallback((x: number, y: number) => {
    engineRef.current?.setMobileMove(x, y);
  }, []);

  const handleRetryRoom = useCallback(() => {
    engineRef.current?.retryCurrentRoom();
  }, []);

  const handleRestartRun = useCallback(() => {
    engineRef.current?.restartFromRoomOne();
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0d0c08]">
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0c08]/95 p-6 text-center">
          <div className="max-w-md rounded-md border border-[#d6c35c]/30 bg-[#17150c] p-6">
            <h2 className="font-display text-lg font-semibold text-[#f5e482]">
              Sinal de Vídeo Interrompido
            </h2>
            <p className="mt-2 text-sm text-[#ded5b6]">
              O contexto gráfico WebGL foi suspenso pelo navegador. Recarregue a
              página para restaurar a câmera.
            </p>
          </div>
        </div>
      )}

      {!started && (
        <StartScreen
          onStart={handleStart}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {started && !contextLost && (
        <GameHUD
          hud={hud}
          jumpscare={jumpscare}
          glitching={glitching}
          muted={muted}
          flashlightOn={flashlightOn}
          pointerLocked={pointerLocked}
          onToggleMute={handleToggleMute}
          onToggleFlashlight={handleToggleFlashlight}
          onNextRoom={handleNextRoom}
          onInspect={handleInspect}
          onMobileMove={handleMobileMove}
          onRetryRoom={handleRetryRoom}
          onRestartRun={handleRestartRun}
        />
      )}
    </main>
  );
}

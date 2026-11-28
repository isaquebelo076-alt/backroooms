import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface StartScreenProps {
  onStart: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export function StartScreen({
  onStart,
  muted,
  onToggleMute,
}: StartScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0d0c08] text-[#f3ebd3]">
      {/* Background reference photo with fallback */}
      {!imgFailed ? (
        <img
          src="/assets/aistudio/images__6__f3e29817.jfif"
          alt="Corredor amarelo infinito com lâmpadas fluorescentes no teto"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 38%, #6d6125 0%, #24200c 58%, #0d0c08 100%)',
          }}
        />
      )}

      {/* Measured contrast scrim + VHS vignette */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0c08] via-[#0d0c08]/75 to-[#0d0c08]/55" />
      <div className="vhs-scanlines pointer-events-none absolute inset-0 opacity-55" />

      <div className="relative z-10 mx-auto flex w-full max-w-2xl flex-col items-start px-6 py-10 sm:px-10">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-[#d6c35c] font-mono-tabular">
          <span>Nível 0</span>
          <span aria-hidden="true">·</span>
          <span>Loop Infinito</span>
          <span aria-hidden="true">·</span>
          <span>Registro de Anomalias</span>
        </div>

        <h1
          className="font-display text-4xl font-bold tracking-tight text-[#fff7dc] sm:text-5xl"
          style={{ textWrap: 'balance' }}
        >
          Sala Amarela — Sem Saída
        </h1>

        <p className="mt-4 max-w-xl text-base leading-relaxed text-[#e6dec2]">
          Você entrou em uma sala amarela sem saída. Cada corredor leva apenas
          a outra variação bugada do mesmo espaço, repleta de objetos fora do
          lugar, falhas de colisão e anomalias.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onStart}
            className="min-h-[44px] cursor-pointer rounded-md bg-[#d9c45b] px-6 py-2.5 font-display text-base font-semibold text-[#151309] transition-colors hover:bg-[#ebd76e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5e79e] whitespace-nowrap shrink-0"
          >
            Entrar na Sala
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md border border-[#d6c35c]/30 bg-[#17150c]/90 px-4 py-2.5 text-sm font-medium text-[#f3ebd3] transition-colors hover:border-[#d6c35c]/60 hover:bg-[#232013] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5e79e] whitespace-nowrap shrink-0"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-[#d6c35c]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#d6c35c]" aria-hidden="true" />
            )}
            <span>{muted ? 'Áudio Desligado' : 'Áudio Ligado'}</span>
          </button>
        </div>

        <div className="mt-8 w-full border-t border-[#f3ebd3]/15 pt-5 text-xs leading-relaxed text-[#cbc2a4] font-mono-tabular">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>WASD / Setas — Caminhar (Shift corre)</div>
            <div>Mouse ou Arrastar — Olhar ao redor</div>
            <div>Clique ou E — Registrar anomalia</div>
            <div>F — Ligar / desligar lanterna</div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { Lightbulb, Sparkles } from 'lucide-react';
import type { LightingConfig } from '../../cinema/types';

interface LightingControllerProps {
  lighting: LightingConfig;
  onChangeLighting: (next: LightingConfig) => void;
}

export function LightingController({
  lighting,
  onChangeLighting,
}: LightingControllerProps) {
  const accentPercent = Math.round(lighting.screenAccentIntensity * 100);

  const toggleAmbient = () => {
    onChangeLighting({
      ...lighting,
      ambientEnabled: !lighting.ambientEnabled,
    });
  };

  const handleAccentIntensityChange = (value: number) => {
    onChangeLighting({
      ...lighting,
      screenAccentIntensity: value,
    });
  };

  const applyPreset = (ambientEnabled: boolean, screenAccentIntensity: number) => {
    onChangeLighting({ ambientEnabled, screenAccentIntensity });
  };

  return (
    <div
      role="region"
      aria-label="Auditorium lighting controller"
      className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg bg-[#070709] border border-white/[0.07]"
    >
      {/* Ambient Theatre Lights Toggle */}
      <div className="flex items-center gap-2.5">
        <Lightbulb
          className={`w-3.5 h-3.5 shrink-0 ${
            lighting.ambientEnabled ? 'text-amber-300' : 'text-zinc-500'
          }`}
          aria-hidden="true"
        />
        <span className="text-xs font-medium text-zinc-300 whitespace-nowrap">
          Ambient Lights
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={lighting.ambientEnabled}
          aria-label="Toggle ambient theatre lights"
          onClick={toggleAmbient}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 ${
            lighting.ambientEnabled
              ? 'bg-red-600 border-red-500'
              : 'bg-zinc-800 border-white/15'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
              lighting.ambientEnabled ? 'translate-x-4' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>

      <span className="hidden sm:inline h-4 w-px bg-white/10" aria-hidden="true" />

      {/* Screen-Facing Accent Light Intensity Slider */}
      <div className="flex items-center gap-2.5">
        <Sparkles className="w-3.5 h-3.5 text-red-400 shrink-0" aria-hidden="true" />
        <label
          htmlFor="screen-accent-slider"
          className="text-xs font-medium text-zinc-300 whitespace-nowrap"
        >
          Screen Accent
        </label>
        <input
          id="screen-accent-slider"
          type="range"
          min={0}
          max={2}
          step={0.05}
          value={lighting.screenAccentIntensity}
          onChange={(e) => handleAccentIntensityChange(Number.parseFloat(e.target.value))}
          aria-label="Screen-facing accent light intensity"
          className="w-24 sm:w-28 accent-red-600 cursor-pointer"
        />
        <span className="font-mono text-[11px] text-zinc-300 tabular-nums w-9 text-right">
          {accentPercent}%
        </span>
      </div>

      <span className="hidden md:inline h-4 w-px bg-white/10" aria-hidden="true" />

      {/* Quick Lighting Mood Presets */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => applyPreset(true, 1.0)}
          aria-pressed={lighting.ambientEnabled && Math.abs(lighting.screenAccentIntensity - 1.0) < 0.05}
          className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            lighting.ambientEnabled && Math.abs(lighting.screenAccentIntensity - 1.0) < 0.05
              ? 'bg-zinc-800 text-white'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          House
        </button>
        <button
          type="button"
          onClick={() => applyPreset(false, 1.25)}
          aria-pressed={!lighting.ambientEnabled && lighting.screenAccentIntensity >= 0.8}
          className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
            !lighting.ambientEnabled && lighting.screenAccentIntensity >= 0.8
              ? 'bg-zinc-800 text-white'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          Screening
        </button>
      </div>
    </div>
  );
}

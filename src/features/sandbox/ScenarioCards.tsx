import type {
  Locale,
  PerspectiveId,
  ScenarioId,
  UiCopy,
} from '@/types';
import { SCENARIO_PRESETS, getScenarioCopy } from '@/scenarios';
import { cn } from '@/lib/cn';

export interface ScenarioCardsProps {
  activeScenarioId: ScenarioId;
  perspective: PerspectiveId;
  locale: Locale;
  ui: UiCopy;
  onSelect: (id: ScenarioId) => void;
}

/**
 * 4 个紧凑实验剧本按钮卡片：横向一排，高亮当前剧本，
 * 并在下方用一行展示当前剧本的 watchFor 观察提示。
 */
export function ScenarioCards({
  activeScenarioId,
  perspective,
  locale,
  ui,
  onSelect,
}: ScenarioCardsProps) {
  const activePreset =
    SCENARIO_PRESETS.find((preset) => preset.id === activeScenarioId) ??
    SCENARIO_PRESETS[0];
  const activeCopy = getScenarioCopy(activePreset.id, perspective, locale);

  return (
    <section aria-label={ui.scenariosSectionAria} className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {SCENARIO_PRESETS.map((preset) => {
          const isActive = preset.id === activeScenarioId;
          const presetCopy = getScenarioCopy(preset.id, perspective, locale);

          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={isActive}
              title={presetCopy.summary}
              onClick={() => onSelect(preset.id)}
              className={cn(
                'flex flex-col gap-1 border-2 border-border rounded-base px-2.5 py-1.5 text-left text-foreground transition-all duration-100 select-none',
                'hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#000]',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                isActive
                  ? 'translate-x-[2px] translate-y-[2px] bg-main text-main-foreground shadow-none'
                  : 'bg-secondary-background shadow-shadow',
              )}
            >
              <span className="flex items-center justify-between gap-1.5">
                <span className="text-xs leading-none font-black tracking-tight">
                  {presetCopy.name}
                </span>
                <span
                  className={cn(
                    'border-2 border-border rounded-[3px] px-1 py-0.5 font-mono text-[9px] leading-none font-bold whitespace-nowrap',
                    isActive ? 'bg-secondary-background text-foreground' : 'bg-main text-main-foreground',
                  )}
                >
                  {presetCopy.badge}
                </span>
              </span>
              <span className="line-clamp-1 text-[10px] leading-tight font-medium text-foreground/65">
                {presetCopy.summary}
              </span>
            </button>
          );
        })}
      </div>

      <p className="flex items-center gap-2 border-2 border-border rounded-base bg-main/35 px-3 py-1.5 text-xs leading-snug font-semibold shadow-shadow">
        <span className="shrink-0 border-2 border-border rounded-[3px] bg-main px-1.5 py-0.5 text-[10px] leading-none font-black text-main-foreground">
          {ui.watchHereBadge}
        </span>
        <span className="text-foreground">{activeCopy.watchFor}</span>
      </p>
    </section>
  );
}

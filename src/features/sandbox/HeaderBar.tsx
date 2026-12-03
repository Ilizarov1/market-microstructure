import { HelpCircle } from 'lucide-react';
import type { PerspectiveCopy, PerspectiveId } from '@/types';
import { PERSPECTIVES } from '@/scenarios';
import { Button, Switch } from '@/components/neobrutalism';

export interface HeaderBarProps {
  perspective: PerspectiveId;
  copy: PerspectiveCopy;
  onPerspectiveChange: (perspective: PerspectiveId) => void;
  onOpenGuide?: () => void;
}

/**
 * 粗黑框顶栏：左侧一句话核心命题，右侧双世界观拨片开关。
 * 两个档位文案直接取自 M4 词典，不硬编码任何单视角措辞。
 */
export function HeaderBar({
  perspective,
  copy,
  onPerspectiveChange,
  onOpenGuide,
}: HeaderBarProps) {
  return (
    <header className="flex flex-col gap-2 border-2 border-border rounded-base bg-secondary-background px-3 py-2 shadow-shadow sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-2">
        <span className="hidden shrink-0 border-2 border-border rounded-[3px] bg-main px-1.5 py-0.5 font-mono text-[10px] leading-none font-black text-main-foreground shadow-shadow sm:inline-block">
          MICRO
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-base leading-tight font-black tracking-tight">
            {copy.appTitle}
          </h1>
          <p className="truncate text-[11px] leading-tight font-medium text-foreground/65">
            {copy.appSubtitle}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onOpenGuide ? (
          <Button
            size="sm"
            variant="default"
            onClick={onOpenGuide}
            title="打开 4 步界面读图与操作指引"
          >
            <HelpCircle className="size-3.5" aria-hidden="true" />
            怎么看？
          </Button>
        ) : null}
        <span className="hidden font-mono text-[10px] leading-none font-bold text-foreground/45 md:inline">
          双视角
        </span>
        <Switch
          checked={perspective === 'game'}
          onCheckedChange={(checked) =>
            onPerspectiveChange(checked ? 'game' : 'finance')
          }
          leftLabel={PERSPECTIVES.finance.switchLabel}
          rightLabel={PERSPECTIVES.game.switchLabel}
          ariaLabel="切换金融 ETF / 游戏交易行双世界观"
        />
      </div>
    </header>
  );
}

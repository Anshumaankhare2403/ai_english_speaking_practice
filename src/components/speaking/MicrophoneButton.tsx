import { Mic, Square } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MicrophoneButtonProps {
  recording: boolean;
  disabled?: boolean;
  pushToTalk?: boolean;
  onToggle: () => void;
  onPushStart?: () => void;
  onPushEnd?: () => void;
}

export function MicrophoneButton({
  recording,
  disabled,
  pushToTalk,
  onToggle,
  onPushStart,
  onPushEnd,
}: MicrophoneButtonProps) {
  return (
    <div className="relative flex items-center justify-center py-2">
      {recording && (
        <>
          <span className="animate-pulse-ring absolute h-24 w-24 rounded-full border-2 border-rose-500/50 bg-rose-500/15" />
          <span className="animate-pulse-ring absolute h-28 w-28 rounded-full border border-[var(--accent-primary)]/30 [animation-delay:0.45s]" />
        </>
      )}

      <button
        type="button"
        disabled={disabled}
        data-testid="speaking-mic-button"
        onClick={!pushToTalk ? onToggle : undefined}
        onPointerDown={pushToTalk ? onPushStart : undefined}
        onPointerUp={pushToTalk ? onPushEnd : undefined}
        onPointerLeave={pushToTalk && recording ? onPushEnd : undefined}
        aria-label={recording ? 'Stop recording' : 'Start speaking'}
        className={cn(
          'relative z-10 flex h-20 w-20 items-center justify-center rounded-full border transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--accent-primary)]/30 disabled:opacity-45 cursor-pointer shadow-lg',
          recording
            ? 'border-rose-400 bg-rose-600 text-white scale-105'
            : 'border-[var(--border-subtle)] bg-[var(--accent-primary)] text-[var(--accent-contrast)] hover:scale-105'
        )}
      >
        {recording ? (
          <Square className="h-7 w-7 fill-current" />
        ) : (
          <Mic className="h-8 w-8 stroke-[2.2]" />
        )}
      </button>
    </div>
  );
}

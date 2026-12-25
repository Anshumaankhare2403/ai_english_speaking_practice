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
    <div className="relative flex items-center justify-center">
      {recording && (
        <>
          <span className="animate-pulse-ring absolute h-24 w-24 rounded-full bg-rose-500/30" />
          <span className="animate-pulse-ring absolute h-28 w-28 rounded-full bg-sky-500/20 [animation-delay:0.4s]" />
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
          'relative z-10 flex h-20 w-20 items-center justify-center rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-400/50 disabled:opacity-50 cursor-pointer shadow-xl',
          recording
            ? 'bg-gradient-to-br from-rose-500 to-orange-500 text-white scale-105 shadow-rose-500/30'
            : 'bg-gradient-to-br from-sky-400 to-emerald-400 text-slate-950 hover:scale-105 shadow-sky-500/30'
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

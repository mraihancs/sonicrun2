import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, Smartphone, X } from 'lucide-react';
import { FREE_RUN_QUICK_CHIPS } from '../game/freeRunCommands';

export interface PhoneLogEntry {
  id: number;
  prompt: string;
  reply: string;
  ok: boolean;
}

interface PlayerPhoneProps {
  playerNum: 1 | 2;
  playerLabel: string;
  shortcutLabel: string;
  isOpen: boolean;
  ridingLabel: string | null;
  onToggle: () => void;
  onExecute: (command: string) => Promise<{ ok: boolean; reply: string }>;
  onDismount?: () => void;
}

export function PlayerPhone({
  playerNum,
  playerLabel,
  shortcutLabel,
  isOpen,
  ridingLabel,
  onToggle,
  onExecute,
  onDismount,
}: PlayerPhoneProps) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<PhoneLogEntry[]>([
    {
      id: 0,
      prompt: 'City Phone Ready',
      reply: 'Type anything to create it in the city (cars, dragons, weather, rings, gravity).',
      ok: true,
    },
  ]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const nextIdRef = useRef(1);

  useEffect(() => {
    if (isOpen) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 30);
      return () => window.clearTimeout(id);
    }
  }, [isOpen]);

  const submitCommand = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd || busy) return;
    setBusy(true);
    setText('');
    try {
      const res = await onExecute(cmd);
      setLogs((prev) => [
        ...prev.slice(-3),
        { id: nextIdRef.current++, prompt: cmd, reply: res.reply, ok: res.ok },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitCommand(text);
  };

  const accentBorder = playerNum === 2 ? 'border-rose-400/70' : 'border-sky-400/70';
  const accentText = playerNum === 2 ? 'text-rose-300' : 'text-sky-300';
  const accentBtn =
    playerNum === 2
      ? 'bg-rose-500 hover:bg-rose-400 text-white'
      : 'bg-sky-400 hover:bg-sky-300 text-slate-950';

  if (!isOpen) {
    return (
      <div className="flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          data-testid={`phone-toggle-p${playerNum}`}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggle();
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#08172b]/95 hover:bg-[#10294a] border ${accentBorder} text-white text-xs sm:text-sm font-display font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap`}
        >
          <Smartphone className={`w-4 h-4 shrink-0 ${accentText}`} />
          <span>{playerLabel} Phone</span>
          <span className="text-[10px] font-mono text-slate-300 hidden sm:inline">[{shortcutLabel}]</span>
        </button>

        {ridingLabel && onDismount && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onDismount();
            }}
            className="px-3 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Exit {ridingLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={`phone-panel-p${playerNum}`}
      className={`pointer-events-auto w-[250px] sm:w-[292px] rounded-[18px] sm:rounded-[22px] bg-[#071324]/95 border-2 ${accentBorder} shadow-[0_18px_45px_rgba(2,8,20,0.75)] text-white overflow-hidden flex flex-col`}
    >
      {/* Phone Top Bezel & Speaker Notch */}
      <div className="flex items-center justify-between px-3 py-1.5 sm:px-3.5 sm:py-2 bg-[#0c1f3a] border-b border-white/10">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Smartphone className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${accentText}`} />
          <span className="font-display font-bold text-xs tracking-wide">
            {playerLabel} Phone
          </span>
        </div>
        <div className="w-8 h-1 rounded-full bg-slate-600/80" aria-hidden="true" />
        <button
          type="button"
          aria-label={`Close ${playerLabel} Phone`}
          onClick={() => onToggle()}
          className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>
      </div>

      {/* Quick Spawn Chips */}
      <div className="px-2 sm:px-2.5 pt-1.5 pb-1.5 flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible gap-1 border-b border-white/10 bg-[#08172b]">
        {FREE_RUN_QUICK_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={busy}
            onClick={() => void submitCommand(chip.command)}
            className="shrink-0 px-2 py-0.5 sm:py-1 rounded-md bg-[#11294b] hover:bg-[#193b6b] text-[10px] sm:text-[11px] font-medium text-sky-100 border border-white/10 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            {chip.label}
          </button>
        ))}
        {ridingLabel && onDismount && (
          <button
            type="button"
            onClick={onDismount}
            className="shrink-0 px-2 py-0.5 sm:py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            Exit Vehicle
          </button>
        )}
      </div>

      {/* Screen Activity Feed */}
      <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 space-y-1 max-h-[68px] sm:max-h-[118px] overflow-y-auto text-[11px] sm:text-xs">
        {logs.map((entry) => (
          <div key={entry.id} className="leading-snug">
            <div className="font-semibold text-sky-200 truncate">{entry.prompt}</div>
            <div className={entry.ok ? 'text-slate-200' : 'text-rose-300'}>{entry.reply}</div>
          </div>
        ))}
        {busy && <div className="text-amber-300 font-semibold">Bringing to life...</div>}
      </div>

      {/* Input Composer */}
      <form onSubmit={handleSubmit} className="p-1.5 sm:p-2 bg-[#0c1f3a] border-t border-white/10 flex items-center gap-1.5">
        <input
          ref={inputRef}
          type="text"
          data-testid={`phone-input-p${playerNum}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              inputRef.current?.blur();
              onToggle();
            }
          }}
          placeholder="Type anything to bring to life..."
          maxLength={200}
          disabled={busy}
          className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#06101f] border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400"
        />
        <button
          type="submit"
          data-testid={`phone-submit-p${playerNum}`}
          disabled={busy || !text.trim()}
          aria-label={`Run command on ${playerLabel} Phone`}
          className={`p-2 rounded-lg font-bold transition-colors cursor-pointer disabled:opacity-45 ${accentBtn}`}
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}

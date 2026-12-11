import { useState, type RefObject } from "react";
import { ArrowUp, Camera, Loader2 } from "lucide-react";

interface NaturalLanguageBarProps {
  onParseText: (text: string) => Promise<void>;
  onOpenScanner: () => void;
  isParsing: boolean;
  error: string | null;
  inputRef?: RefObject<HTMLInputElement | null>;
}

const SAMPLE_MEALS = [
  "1 cup garlic rice and 2 pcs fried bangus",
  "1 bowl pork sinigang and 1 cup rice",
  "2 pandesal with peanut butter and black coffee",
];

export function NaturalLanguageBar({
  onParseText,
  onOpenScanner,
  isParsing,
  error,
  inputRef,
}: NaturalLanguageBarProps) {
  const [text, setText] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isParsing) return;
    await onParseText(trimmed);
    setText("");
  };

  return (
    <section
      aria-label="Quick meal logger"
      className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5"
    >
      <form onSubmit={handleSubmit} className="flex items-stretch gap-2">
        <div className="flex-1 relative">
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={isParsing}
            placeholder="What did you eat? e.g., 1 cup garlic rice and 2 pcs fried bangus"
            aria-label="Describe what you ate"
            className="w-full min-h-[48px] pl-4 pr-3 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-colors"
          />
        </div>

        <button
          type="button"
          onClick={onOpenScanner}
          aria-label="Snap food or nutrition label"
          title="Snap photo or upload"
          className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors shrink-0"
        >
          <Camera className="w-5 h-5" />
        </button>

        <button
          type="submit"
          disabled={!text.trim() || isParsing}
          aria-label="Analyze and log meal"
          className="min-h-[48px] px-4 flex items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold transition-colors shrink-0"
        >
          {isParsing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <ArrowUp className="w-4 h-4" />
          )}
          <span className="hidden sm:inline">Log</span>
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2.5 text-xs font-medium text-rose-600 px-1">
          {error}
        </p>
      )}

      <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <span className="text-[11px] font-medium text-slate-400 shrink-0">
          Try:
        </span>
        {SAMPLE_MEALS.map((sample) => (
          <button
            key={sample}
            type="button"
            disabled={isParsing}
            onClick={() => setText(sample)}
            className="text-xs text-slate-600 hover:text-emerald-700 bg-slate-100 hover:bg-emerald-50 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {sample}
          </button>
        ))}
      </div>
    </section>
  );
}

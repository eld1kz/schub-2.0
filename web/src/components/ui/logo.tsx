import { LOCKUP_WIDTH, MARK_BARS, WORD, WORD_TRANSFORM } from "@/lib/logo";

// The Schub logo, mark and wordmark, in the colour of the text around it
export function Logo() {
  return (
    <svg className="h-6 w-auto" viewBox={`0 0 ${LOCKUP_WIDTH} 32`} role="img" aria-label="Schub">
      <g fill="none" stroke="currentColor">
        <path d={MARK_BARS} strokeWidth="2.5" />
        <circle cx="16" cy="16" r="12" strokeWidth="3.2" />
      </g>
      <path d={WORD} transform={WORD_TRANSFORM} fill="currentColor" />
    </svg>
  );
}

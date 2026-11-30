import { SubmitButton } from "./submit-button";

// EN / RU: the current one in the foreground. `action` saves the choice; each button posts its language.
export function LanguageSwitch({ label, languages, current, action }: { label: string; languages: readonly { value: string; name: string }[]; current: string; action: (formData: FormData) => Promise<void> }) {
  return (
    <form action={action} aria-label={label} className="flex items-center gap-1.5 font-mono text-xs">
      {languages.map((l, i) => (
        <span key={l.value} className="flex items-center gap-1.5">
          {i > 0 && <span aria-hidden className="text-muted">/</span>}
          <SubmitButton
            variant="bare"
            name="locale"
            value={l.value}
            lang={l.value}
            title={l.name}
            aria-current={l.value === current ? "true" : undefined}
            className={`py-1 uppercase ${l.value === current ? "font-medium text-foreground" : "text-muted hover:text-foreground"}`}
          >
            {l.value}
          </SubmitButton>
        </span>
      ))}
    </form>
  );
}

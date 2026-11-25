import * as React from 'react'
import { ArrowUpRight } from 'lucide-react'

export interface SuggestedPromptProps {
  title: string
  prompt: string
  onSelect: (prompt: string) => void
  disabled?: boolean
}

export function SuggestedPrompt({
  title,
  prompt,
  onSelect,
  disabled = false,
}: SuggestedPromptProps): React.ReactElement {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(prompt)}
      className="group sg-card sg-card-interactive flex flex-col justify-between gap-2.5 p-4 text-left disabled:opacity-50"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-ink-primary group-hover:text-accent-primary">
          {title}
        </span>
        <ArrowUpRight
          className="h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-primary"
          aria-hidden="true"
        />
      </div>
      <p className="line-clamp-2 text-sm leading-relaxed text-ink-secondary">{prompt}</p>
    </button>
  )
}

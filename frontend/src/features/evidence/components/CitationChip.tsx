import * as React from 'react'
import { FileText } from 'lucide-react'
import { type NormalizedCitation, useChatStore } from '@/store/chatStore'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'
import { playUiSound } from '@/utils/soundFx'

export interface CitationChipProps {
  citation: NormalizedCitation
  className?: string
}

export function CitationChip({ citation, className }: CitationChipProps): React.ReactElement {
  const activeCitation = useChatStore((s) => s.activeCitation)
  const setActiveCitation = useChatStore((s) => s.setActiveCitation)
  const setEvidenceOpen = useUiStore((s) => s.setEvidenceOpen)

  const isSelected = activeCitation?.citation_id === citation.citation_id

  const handleOpen = () => {
    playUiSound('click')
    setActiveCitation(citation)
    setEvidenceOpen(true)
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98]',
        isSelected
          ? 'border-accent-blue bg-accent-blue text-white shadow-xs'
          : 'border-accent-blue/30 bg-accent-blueSoft text-accent-blue hover:border-accent-blue/60',
        className,
      )}
      aria-label={`Open citation ${citation.index}: ${citation.title}, page ${citation.page_number}`}
    >
      <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>[{citation.index}]</span>
      <span className="max-w-[140px] truncate">{citation.title}</span>
      <span className="opacity-80">p.{citation.page_number}</span>
    </button>
  )
}

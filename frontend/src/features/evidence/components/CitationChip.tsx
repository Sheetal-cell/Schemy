import * as React from 'react'
import { FileText } from 'lucide-react'
import type { Citation } from '@/api/schema'
import { useChatStore } from '@/store/chatStore'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'

export interface CitationChipProps {
  citation: Citation
  className?: string
}

export function CitationChip({ citation, className }: CitationChipProps): React.ReactElement {
  const activeCitation = useChatStore((s) => s.activeCitation)
  const setActiveCitation = useChatStore((s) => s.setActiveCitation)
  const setEvidenceOpen = useUiStore((s) => s.setEvidenceOpen)

  const isSelected = activeCitation?.citation_id === citation.citation_id

  const handleOpen = () => {
    setActiveCitation(citation)
    setEvidenceOpen(true)
  }

  return (
    <button
      type="button"
      onClick={handleOpen}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
        isSelected
          ? 'border-accent-blue bg-accent-blue text-white shadow-xs'
          : 'border-blue-200 bg-accent-blueSoft text-accent-blue hover:border-blue-300 hover:bg-blue-100',
        className,
      )}
      aria-label={`Open citation ${citation.index}: ${citation.document_title}, page ${citation.page_number}`}
    >
      <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>[{citation.index}]</span>
      <span className="max-w-[140px] truncate">{citation.document_title}</span>
      <span className="opacity-80">p.{citation.page_number}</span>
    </button>
  )
}

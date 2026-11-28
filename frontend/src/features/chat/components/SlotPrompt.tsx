import * as React from 'react'
import { HelpCircle } from 'lucide-react'
import type { SlotRequestItem, UserProfile } from '@/api/schema'
import { Button, Input, Select } from '@/components/ui'
import { useProfileStore } from '@/store/profileStore'
import {
  INDIAN_STATES_AND_UTS,
  PROFILE_CATEGORIES,
  PROFILE_CLASS_LEVELS,
  PROFILE_COURSE_TYPES,
  PROFILE_GENDERS,
  PROFILE_INSTITUTION_TYPES,
} from '@/utils/constants'
import { parseBoundedNumber } from '@/utils/validators'

export interface SlotPromptProps {
  slot: SlotRequestItem
  onApplyAndRecheck: (summaryText: string) => void
  disabled?: boolean
}

export function SlotPrompt({
  slot,
  onApplyAndRecheck,
  disabled = false,
}: SlotPromptProps): React.ReactElement {
  const profile = useProfileStore((s) => s.profile)
  const setField = useProfileStore((s) => s.setField)
  const [localText, setLocalText] = React.useState<string>('')

  React.useEffect(() => {
    const existing = profile[slot.field]
    setLocalText(existing === null || existing === undefined ? '' : String(existing))
  }, [profile, slot.field])

  const commitField = (raw: string) => {
    setLocalText(raw)
    switch (slot.field) {
      case 'annual_family_income_inr':
        setField(
          'annual_family_income_inr',
          parseBoundedNumber(raw, 0, 100_000_000, false),
        )
        break
      case 'marks_percent':
        setField('marks_percent', parseBoundedNumber(raw, 0, 100, true))
        break
      case 'age':
        setField('age', parseBoundedNumber(raw, 0, 120, false))
        break
      case 'disability':
        setField('disability', raw === '' ? null : raw === 'true')
        break
      default:
        setField(
          slot.field,
          (raw || null) as UserProfile[typeof slot.field],
        )
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!localText) return
    onApplyAndRecheck(`Updated ${slot.field} to ${localText}. Please re-check eligibility.`)
  }

  const selectOptions = React.useMemo(() => {
    if (slot.options?.length) return slot.options
    if (slot.field === 'category') {
      return PROFILE_CATEGORIES.map((c) => ({ value: c, label: c }))
    }
    if (slot.field === 'gender') {
      return PROFILE_GENDERS.map((g) => ({ value: g, label: g }))
    }
    if (slot.field === 'class_level') {
      return PROFILE_CLASS_LEVELS.map((lvl) => ({ value: lvl, label: lvl }))
    }
    if (slot.field === 'institution_type') {
      return PROFILE_INSTITUTION_TYPES.map((inst) => ({ value: inst, label: inst }))
    }
    if (slot.field === 'state_of_domicile') {
      return INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s }))
    }
    if (slot.field === 'course_type') {
      return PROFILE_COURSE_TYPES.map((c) => ({ value: c, label: c }))
    }
    if (slot.field === 'disability') {
      return [
        { value: 'true', label: 'Yes (PwD)' },
        { value: 'false', label: 'No' },
      ]
    }
    return null
  }, [slot])

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-2.5 rounded-xl border border-status-needsInfoBorder bg-status-needsInfoBg/60 p-3.5"
    >
      <div className="flex items-start gap-2">
        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-needsInfo" aria-hidden="true" />
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-ink-primary">{slot.question}</p>
          {slot.reason && <p className="text-[11px] text-ink-secondary">{slot.reason}</p>}
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1">
          {selectOptions ? (
            <Select
              aria-label={slot.question}
              value={localText}
              placeholder="Select..."
              options={selectOptions}
              onChange={(e) => commitField(e.target.value)}
            />
          ) : (
            <Input
              type="number"
              aria-label={slot.question}
              placeholder="Enter value..."
              value={localText}
              onChange={(e) => commitField(e.target.value)}
            />
          )}
        </div>
        <Button type="submit" size="md" disabled={!localText || disabled}>
          Apply &amp; Check
        </Button>
      </div>
    </form>
  )
}

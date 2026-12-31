import * as React from 'react'
import { HelpCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { SlotQuestionPayload, UserProfile } from '@/api/schema'
import { Button, Input, Select } from '@/components/ui'
import { useProfileStore } from '@/store/profileStore'
import {
  INDIAN_STATES_AND_UTS,
  PROFILE_CATEGORIES,
  PROFILE_CLASS_LEVELS,
  PROFILE_COURSE_TYPES,
  PROFILE_GENDERS,
  PROFILE_INSTITUTION_TYPES,
  PROFILE_STUDY_MODES,
} from '@/utils/constants'
import { parseBoundedNumber } from '@/utils/validators'

export interface SlotPromptProps {
  slot: SlotQuestionPayload
  onApplyAndRecheck: (summaryText: string) => void
  disabled?: boolean
}

const KNOWN_PROFILE_FIELDS = new Set<keyof UserProfile>([
  'annual_family_income_inr',
  'category',
  'gender',
  'state_of_domicile',
  'class_level',
  'course_type',
  'marks_percent',
  'institution_type',
  'disability',
  'age',
  'class_12_above_80th_percentile',
  'study_mode',
  'institution_recognized',
  'availing_other_scholarship',
])

export function SlotPrompt({
  slot,
  onApplyAndRecheck,
  disabled = false,
}: SlotPromptProps): React.ReactElement {
  const { t } = useTranslation()
  const profile = useProfileStore((s) => s.profile)
  const setField = useProfileStore((s) => s.setField)
  const [localText, setLocalText] = React.useState<string>('')

  const rawFieldName = slot.slot ?? slot.field ?? ''
  const profileField = KNOWN_PROFILE_FIELDS.has(rawFieldName as keyof UserProfile)
    ? (rawFieldName as keyof UserProfile)
    : null

  React.useEffect(() => {
    if (!profileField) return
    const existing = profile[profileField]
    setLocalText(existing === null || existing === undefined ? '' : String(existing))
  }, [profile, profileField])

  const commitField = (raw: string) => {
    setLocalText(raw)
    if (!profileField) return

    switch (profileField) {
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
      case 'class_12_above_80th_percentile':
      case 'institution_recognized':
      case 'availing_other_scholarship':
        setField(profileField, raw === '' ? null : raw === 'true')
        break
      default:
        setField(
          profileField,
          (raw || null) as UserProfile[typeof profileField],
        )
    }
  }

  const formatAnswerForParser = (raw: string): string => {
    // Keep submitted chat text aligned with backend `answer_parser.py` synonyms across EN/HI.
    switch (raw) {
      case 'class_10':
        return `${t('profile.options.class_10')} (class 10)`
      case 'class_12':
        return `${t('profile.options.class_12')} (class 12)`
      case 'ug':
        return t('profile.options.ug')
      case 'pg':
        return t('profile.options.pg')
      case 'aided':
        return 'aided'
      case 'true':
        return t('profile.options.yes')
      case 'false':
        return t('profile.options.no')
      default:
        return raw
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!localText.trim()) return
    const fieldLabel = profileField
      ? t(`profile.fields.${profileField}`)
      : rawFieldName || 'detail'
    onApplyAndRecheck(`${fieldLabel}: ${formatAnswerForParser(localText)}`)
  }

  const selectOptions = React.useMemo(() => {
    if (slot.options?.length) {
      return slot.options.map((opt) =>
        typeof opt === 'string'
          ? { value: opt, label: t(`profile.options.${opt}`, { defaultValue: opt }) }
          : opt,
      )
    }
    switch (profileField) {
      case 'category':
        return PROFILE_CATEGORIES.map((c) => ({ value: c, label: c }))
      case 'gender':
        return PROFILE_GENDERS.map((g) => ({ value: g, label: t(`profile.options.${g}`) }))
      case 'class_level':
        return PROFILE_CLASS_LEVELS.map((lvl) => ({
          value: lvl,
          label: t(`profile.options.${lvl}`),
        }))
      case 'study_mode':
        return PROFILE_STUDY_MODES.map((m) => ({
          value: m,
          label: t(`profile.options.${m}`),
        }))
      case 'institution_type':
        return PROFILE_INSTITUTION_TYPES.map((inst) => ({
          value: inst,
          label: t(`profile.options.${inst}`),
        }))
      case 'state_of_domicile':
        return INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s }))
      case 'course_type':
        return PROFILE_COURSE_TYPES.map((c) => ({ value: c, label: c }))
      case 'disability':
      case 'class_12_above_80th_percentile':
      case 'institution_recognized':
      case 'availing_other_scholarship':
        return [
          { value: 'true', label: t('profile.options.yes') },
          { value: 'false', label: t('profile.options.no') },
        ]
      default:
        return null
    }
  }, [profileField, slot.options, t])

  const isNumericField =
    profileField === 'annual_family_income_inr' ||
    profileField === 'marks_percent' ||
    profileField === 'age' ||
    slot.input_type === 'number'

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
              placeholder={t('profile.placeholders.select')}
              options={selectOptions}
              onChange={(e) => commitField(e.target.value)}
            />
          ) : (
            <Input
              type={isNumericField ? 'number' : 'text'}
              aria-label={slot.question}
              placeholder={t('profile.placeholders.enterValue')}
              value={localText}
              onChange={(e) => commitField(e.target.value)}
            />
          )}
        </div>
        <Button type="submit" size="md" disabled={!localText.trim() || disabled}>
          {t('chat.applyAndCheck')}
        </Button>
      </div>
    </form>
  )
}

import * as React from 'react'
import { ArrowRight, RotateCcw, Scale, Shield, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  ProfileCategory,
  ProfileClassLevel,
  ProfileGender,
  ProfileInstitutionType,
  ProfileStudyMode,
} from '@/api/schema'
import { Badge, Button, Input, Select } from '@/components/ui'
import {
  countFilledProfileFields,
  SAMPLE_FAMILIES,
  useProfileStore,
} from '@/store/profileStore'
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

function boolSelectValue(val: boolean | null): string {
  if (val === null) return ''
  return val ? 'true' : 'false'
}

function parseBoolSelect(raw: string): boolean | null {
  if (raw === '') return null
  return raw === 'true'
}

export interface ProfilePanelProps {
  onEvaluate?: () => void
  isEvaluating?: boolean
}

export function ProfilePanel({
  onEvaluate,
  isEvaluating = false,
}: ProfilePanelProps = {}): React.ReactElement {
  const { t } = useTranslation()
  const profile = useProfileStore((s) => s.profile)
  const activeSampleId = useProfileStore((s) => s.activeSampleId)
  const setField = useProfileStore((s) => s.setField)
  const loadSampleFamily = useProfileStore((s) => s.loadSampleFamily)
  const resetProfile = useProfileStore((s) => s.resetProfile)

  const filledCount = countFilledProfileFields(profile)
  const activeSample = SAMPLE_FAMILIES.find((item) => item.id === activeSampleId)

  const booleanOptions = [
    { value: 'true', label: t('profile.options.yes') },
    { value: 'false', label: t('profile.options.no') },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-ink-primary">{t('profile.title')}</h2>
            <Badge tone="accent">{t('profile.filledCount', { count: filledCount, total: 14 })}</Badge>
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t('profile.subtitle')}</p>
        </div>
      </div>

      {/* Sample Family Selector for Judges / Quick Testing */}
      <div className="space-y-2 rounded-xl border border-border-subtle bg-bg-canvas p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-primary">
            <Sparkles className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span>{t('profile.sampleSelectorTitle')}</span>
          </span>
          {activeSampleId && <Badge tone="pink">{t('profile.sampleBadge')}</Badge>}
        </div>

        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <Select
              aria-label={t('profile.sampleSelectorTitle')}
              value={activeSampleId ?? ''}
              placeholder={t('profile.samplePlaceholder')}
              options={SAMPLE_FAMILIES.map((sample) => ({
                value: sample.id,
                label: t(sample.labelKey),
              }))}
              onChange={(e) => {
                if (e.target.value) {
                  loadSampleFamily(e.target.value)
                } else {
                  resetProfile()
                }
              }}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={resetProfile}
            disabled={filledCount === 0 && !activeSampleId}
            aria-label={t('profile.clear')}
            title={t('profile.clear')}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('profile.clear')}</span>
          </Button>
        </div>

        {activeSample && (
          <p className="text-[11px] leading-relaxed text-ink-muted">
            {t(activeSample.descriptionKey)}
          </p>
        )}
      </div>

      {/* Exact 14 UserProfile fields from backend/app/schemas/profile.py */}
      <div className="grid grid-cols-1 gap-3">
        <Input
          type="number"
          min={0}
          max={100000000}
          step={5000}
          label={t('profile.fields.annual_family_income_inr')}
          placeholder={t('profile.placeholders.income')}
          value={profile.annual_family_income_inr ?? ''}
          onChange={(e) =>
            setField(
              'annual_family_income_inr',
              parseBoundedNumber(e.target.value, 0, 100_000_000, false),
            )
          }
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Select
            label={t('profile.fields.category')}
            placeholder={t('profile.placeholders.select')}
            value={profile.category ?? ''}
            options={PROFILE_CATEGORIES.map((c) => ({ value: c, label: c }))}
            onChange={(e) =>
              setField(
                'category',
                e.target.value ? (e.target.value as ProfileCategory) : null,
              )
            }
          />

          <Select
            label={t('profile.fields.gender')}
            placeholder={t('profile.placeholders.select')}
            value={profile.gender ?? ''}
            options={PROFILE_GENDERS.map((g) => ({
              value: g,
              label: t(`profile.options.${g}`),
            }))}
            onChange={(e) =>
              setField('gender', e.target.value ? (e.target.value as ProfileGender) : null)
            }
          />
        </div>

        <Select
          label={t('profile.fields.state_of_domicile')}
          placeholder={t('profile.placeholders.select')}
          value={profile.state_of_domicile ?? ''}
          options={INDIAN_STATES_AND_UTS.map((s) => ({ value: s, label: s }))}
          onChange={(e) => setField('state_of_domicile', e.target.value || null)}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Select
            label={t('profile.fields.class_level')}
            placeholder={t('profile.placeholders.select')}
            value={profile.class_level ?? ''}
            options={PROFILE_CLASS_LEVELS.map((lvl) => ({
              value: lvl,
              label: t(`profile.options.${lvl}`),
            }))}
            onChange={(e) =>
              setField(
                'class_level',
                e.target.value ? (e.target.value as ProfileClassLevel) : null,
              )
            }
          />

          <Select
            label={t('profile.fields.study_mode')}
            placeholder={t('profile.placeholders.select')}
            value={profile.study_mode ?? ''}
            options={PROFILE_STUDY_MODES.map((mode) => ({
              value: mode,
              label: t(`profile.options.${mode}`),
            }))}
            onChange={(e) =>
              setField(
                'study_mode',
                e.target.value ? (e.target.value as ProfileStudyMode) : null,
              )
            }
          />
        </div>

        <Select
          label={t('profile.fields.course_type')}
          placeholder={t('profile.placeholders.select')}
          value={profile.course_type ?? ''}
          options={PROFILE_COURSE_TYPES.map((course) => ({
            value: course,
            label: t(`profile.options.${course}`, { defaultValue: course }),
          }))}
          onChange={(e) => setField('course_type', e.target.value || null)}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Input
            type="number"
            min={0}
            max={100}
            step={0.1}
            label={t('profile.fields.marks_percent')}
            placeholder={t('profile.placeholders.marks')}
            value={profile.marks_percent ?? ''}
            onChange={(e) =>
              setField('marks_percent', parseBoundedNumber(e.target.value, 0, 100, true))
            }
          />

          <Input
            type="number"
            min={0}
            max={120}
            step={1}
            label={t('profile.fields.age')}
            placeholder={t('profile.placeholders.age')}
            value={profile.age ?? ''}
            onChange={(e) =>
              setField('age', parseBoundedNumber(e.target.value, 0, 120, false))
            }
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Select
            label={t('profile.fields.institution_type')}
            placeholder={t('profile.placeholders.select')}
            value={profile.institution_type ?? ''}
            options={PROFILE_INSTITUTION_TYPES.map((inst) => ({
              value: inst,
              label: t(`profile.options.${inst}`),
            }))}
            onChange={(e) =>
              setField(
                'institution_type',
                e.target.value ? (e.target.value as ProfileInstitutionType) : null,
              )
            }
          />

          <Select
            label={t('profile.fields.disability')}
            placeholder={t('profile.options.unknown')}
            value={boolSelectValue(profile.disability)}
            options={booleanOptions}
            onChange={(e) => setField('disability', parseBoolSelect(e.target.value))}
          />
        </div>

        {/* Remaining 3 CSSS boolean fields */}
        <div className="space-y-2.5 border-t border-border-subtle pt-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            {t('profile.additionalCriteriaHeading')}
          </p>

          <Select
            label={t('profile.fields.class_12_above_80th_percentile')}
            hint={t('profile.hints.class_12_above_80th_percentile')}
            placeholder={t('profile.options.unknown')}
            value={boolSelectValue(profile.class_12_above_80th_percentile)}
            options={booleanOptions}
            onChange={(e) =>
              setField('class_12_above_80th_percentile', parseBoolSelect(e.target.value))
            }
          />

          <Select
            label={t('profile.fields.institution_recognized')}
            hint={t('profile.hints.institution_recognized')}
            placeholder={t('profile.options.unknown')}
            value={boolSelectValue(profile.institution_recognized)}
            options={booleanOptions}
            onChange={(e) =>
              setField('institution_recognized', parseBoolSelect(e.target.value))
            }
          />

          <Select
            label={t('profile.fields.availing_other_scholarship')}
            hint={t('profile.hints.availing_other_scholarship')}
            placeholder={t('profile.options.unknown')}
            value={boolSelectValue(profile.availing_other_scholarship)}
            options={booleanOptions}
            onChange={(e) =>
              setField('availing_other_scholarship', parseBoolSelect(e.target.value))
            }
          />
        </div>
      </div>

      {onEvaluate && (
        <Button
          variant="primary"
          size="md"
          onClick={onEvaluate}
          isLoading={isEvaluating}
          className="w-full justify-center shadow-sm"
        >
          <Scale className="h-4 w-4" aria-hidden="true" />
          <span>{isEvaluating ? t('profile.evaluatingButton') : t('profile.evaluateButton')}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-border-subtle bg-bg-subtle p-2.5 text-[11px] text-ink-muted">
        <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-primary" aria-hidden="true" />
        <span>{t('profile.privacyNote')}</span>
      </div>
    </div>
  )
}

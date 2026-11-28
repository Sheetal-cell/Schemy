import * as React from 'react'
import { RotateCcw, Shield, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type {
  ProfileCategory,
  ProfileClassLevel,
  ProfileGender,
  ProfileInstitutionType,
} from '@/api/schema'
import { Badge, Button, Input, Select } from '@/components/ui'
import { countFilledProfileFields, useProfileStore } from '@/store/profileStore'
import {
  INDIAN_STATES_AND_UTS,
  PROFILE_CATEGORIES,
  PROFILE_CLASS_LEVELS,
  PROFILE_COURSE_TYPES,
  PROFILE_GENDERS,
  PROFILE_INSTITUTION_TYPES,
} from '@/utils/constants'
import { parseBoundedNumber } from '@/utils/validators'

export function ProfilePanel(): React.ReactElement {
  const { t } = useTranslation()
  const profile = useProfileStore((s) => s.profile)
  const setField = useProfileStore((s) => s.setField)
  const loadDemoProfile = useProfileStore((s) => s.loadDemoProfile)
  const resetProfile = useProfileStore((s) => s.resetProfile)

  const filledCount = countFilledProfileFields(profile)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ink-primary">{t('profile.title')}</h2>
            <Badge tone="accent">{t('profile.filledCount', { count: filledCount })}</Badge>
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t('profile.subtitle')}</p>
        </div>
      </div>

      {/* Quick actions */}
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={loadDemoProfile} className="flex-1">
          <Sparkles className="h-3.5 w-3.5 text-accent-primary" />
          <span>{t('profile.loadDemo')}</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={resetProfile}
          disabled={filledCount === 0}
          aria-label={t('profile.clear')}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{t('profile.clear')}</span>
        </Button>
      </div>

      {/* Exact 10 UserProfile fields from backend/app/schemas/profile.py */}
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
          label={t('profile.fields.course_type')}
          placeholder={t('profile.placeholders.select')}
          value={profile.course_type ?? ''}
          options={PROFILE_COURSE_TYPES.map((course) => ({ value: course, label: course }))}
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
            value={
              profile.disability === null ? '' : profile.disability ? 'true' : 'false'
            }
            options={[
              { value: 'true', label: t('profile.options.yes') },
              { value: 'false', label: t('profile.options.no') },
            ]}
            onChange={(e) => {
              if (e.target.value === '') setField('disability', null)
              else setField('disability', e.target.value === 'true')
            }}
          />
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-border-subtle bg-bg-subtle p-2.5 text-[11px] text-ink-muted">
        <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-primary" aria-hidden="true" />
        <span>{t('profile.privacyNote')}</span>
      </div>
    </div>
  )
}

import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CONTRACT_FIXTURES } from '@/api/mock/fixtures'
import { AppProviders } from '@/app/providers'
import { normalizeBackendVerdict, VerdictCard } from '@/features/verdict'
import i18n from '@/i18n'
import { detectInputLanguage } from '@/utils/validators'

const SIX_CSSS_RULE_IDS = [
  'class12_above_80th_percentile',
  'degree_course_not_diploma',
  'regular_mode',
  'recognised_institution',
  'no_other_scholarship',
  'family_income_up_to_4_5_lakh',
] as const

describe('CSSS bilingual rule labels, verdict normalization, and fixtures', () => {
  it('retains all 6 committed contract fixtures for testing', () => {
    expect(Object.keys(CONTRACT_FIXTURES)).toEqual([
      'eligible',
      'not_eligible',
      'needs_info',
      'refusal',
      'qa_answer',
      'injection_refusal',
    ])
  })

  it('renders all 6 CSSS rules in English and Hindi plus unknown rule IDs gracefully', async () => {
    const verdict = normalizeBackendVerdict({
      scheme_id: 'csss_college_university_guidelines',
      scheme_name: 'PM-USP CSSS',
      authority: 'Ministry of Education',
      verdict: 'NOT_ELIGIBLE',
      rules_verified: true,
      conditions: [
        ...SIX_CSSS_RULE_IDS.map((id) => ({
          condition_id: id,
          label: id,
          status: id === 'family_income_up_to_4_5_lakh' ? 'FAIL' : 'PASS',
          required: '<= 450000',
          user_value: id === 'family_income_up_to_4_5_lakh' ? 600000 : true,
          margin: id === 'family_income_up_to_4_5_lakh' ? 150000 : null,
          source_chunk_id: 'csss_college_university_guidelines:p2:c1',
        })),
        {
          condition_id: 'unknown_future_rule',
          label: 'Custom future check',
          status: 'UNKNOWN',
          required: 'verified',
        },
      ],
      missing_slots: [],
      required_documents: ['Income certificate'],
      official_url: 'https://scholarships.gov.in/',
    })

    await i18n.changeLanguage('en')
    const { rerender } = render(
      <AppProviders>
        <VerdictCard verdict={verdict} />
      </AppProviders>,
    )

    expect(screen.getByText('Class 12 Marks Above 80th Percentile')).toBeInTheDocument()
    expect(screen.getByText('Annual Family Income Up to ₹4,50,000')).toBeInTheDocument()
    expect(screen.getByText('Custom future check')).toBeInTheDocument()

    await i18n.changeLanguage('hi')
    rerender(
      <AppProviders>
        <VerdictCard verdict={verdict} />
      </AppProviders>,
    )

    expect(screen.getByText('कक्षा 12 में 80वें पर्सेंटाइल से ऊपर अंक')).toBeInTheDocument()
    expect(screen.getByText('वार्षिक पारिवारिक आय ₹4,50,000 तक')).toBeInTheDocument()
    await i18n.changeLanguage('en')
  })

  it('normalizes legacy FakeRuleEngine verdicts without fabricating eligibility', () => {
    const normalized = normalizeBackendVerdict({
      scheme_id: 'demo-scholarship',
      status: 'UNCERTAIN',
      rules_verified: false,
      conditions: [{ source_chunk_id: 'demo-p1', result: 'MET' }],
    })

    expect(normalized.verdict).toBe('UNCERTAIN')
    expect(normalized.rules_verified).toBe(false)
    expect(normalized.conditions[0].status).toBe('PASS')
  })

  it('detects Devanagari vs English input text accurately', () => {
    expect(detectInputLanguage('छात्रवृत्ति के लिए आवेदन कैसे करें')).toBe('hi')
    expect(detectInputLanguage('How to apply for CSSS?')).toBe('en')
    expect(detectInputLanguage('12345')).toBeNull()
  })
})

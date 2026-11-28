import type { SchemeDetail, SchemeSummary } from '@/api/schema'

/**
 * Exact manifest entries from `data/sources.json` (schema_version 1.1, prepared_on 2026-11-23).
 * Used in mock mode and as official reference metadata. No unverified eligibility rules are fabricated.
 */
export const OFFICIAL_SOURCE_SCHEMES: readonly SchemeSummary[] = [
  {
    scheme_id: 'csss_college_university_guidelines',
    scheme_name:
      'PM-USP Central Sector Scheme of Scholarship for College and University Students (CSSS)',
    authority: 'Department of Higher Education, Ministry of Education, Government of India',
    filename: 'csss_college_university_guidelines.pdf',
    download_url:
      'https://scholarships.gov.in/public/schemeGuidelines/CSSS_GUIDLINES_07022024_updated.pdf',
    source_page: 'https://scholarships.gov.in/All-Scholarships',
    document_year_or_period:
      'Applicable from academic year 2022-23 onwards; verify later amendments for 2026-27',
    verification_status: 'review_required',
    notes:
      'Corrected official Ministry PDF URL. The document itself says applicable from AY 2022-23 onwards; this does not establish that no later amendment exists.',
    categories: ['GEN', 'OBC', 'SC', 'ST', 'EWS'],
    benefit_summary: 'Official Central Sector scholarship guidelines for college & university students (verify current AY rate in PDF).',
    rules_verified: false,
  },
  {
    scheme_id: 'csss_2025_26_faq',
    scheme_name: 'PM-USP CSSS Frequently Asked Questions',
    authority: 'Department of Higher Education, Ministry of Education, Government of India',
    filename: 'csss_2025_26_faq.pdf',
    download_url: 'https://scholarships.gov.in/public/schemeGuidelines/FAQ_DOHE_CSSS.pdf',
    source_page: 'https://scholarships.gov.in/All-Scholarships',
    document_year_or_period: '2025-26 FAQ',
    verification_status: 'reference_only',
    notes:
      'Official 2025-26 FAQ; supporting explanatory material, not a substitute for scheme guidelines or a 2026-27 notification.',
    categories: ['GEN', 'OBC', 'SC', 'ST', 'EWS'],
    benefit_summary: 'Supporting 2025-26 explanatory FAQ for PM-USP CSSS.',
    rules_verified: false,
  },
  {
    scheme_id: 'pms_sc',
    scheme_name: 'Post Matric Scholarship for Scheduled Caste Students (PMS-SC)',
    authority: 'Department of Social Justice and Empowerment, Government of India',
    filename: 'pms_sc_guidelines.pdf',
    download_url: 'https://scholarships.gov.in/public/schemeGuidelines/Postmatric_SC.pdf',
    source_page: 'https://www.dosje.gov.in/',
    document_year_or_period: 'Guidelines effective from 2020-21',
    verification_status: 'historical_review_required',
    notes:
      'Document is historical; check current amendments and state implementation rules. Do not activate rules from this file alone.',
    categories: ['SC'],
    benefit_summary: 'Post-matric scholarship guidelines for SC students (historical review required).',
    rules_verified: false,
  },
  {
    scheme_id: 'pms_st',
    scheme_name: 'Post Matric Scholarship Scheme for Scheduled Tribe Students',
    authority: 'Ministry of Tribal Affairs, Government of India',
    filename: 'pms_st_guidelines_2023.pdf',
    download_url:
      'https://tribal.nic.in/downloads/guidelines/post-matric/Post-matric-guidelines-15032023.pdf',
    source_page: 'https://tribal.nic.in/Scholarship.aspx',
    document_year_or_period: '15 March 2023',
    verification_status: 'review_required',
    notes:
      'Official Ministry PDF and scheme page. Centrally sponsored scheme implemented by States/UTs; verify state portal rules and amendments.',
    categories: ['ST'],
    benefit_summary: 'Centrally sponsored post-matric scholarship guidelines for ST students.',
    rules_verified: false,
  },
  {
    scheme_id: 'st_national_fellowship_scholarship',
    scheme_name: 'National Fellowship and Scholarship for Higher Education of ST Students',
    authority: 'Ministry of Tribal Affairs, Government of India',
    filename: 'st_national_fellowship_scholarship_guidelines_2021_26.pdf',
    download_url:
      'https://tribal.nic.in/downloads/guidelines/NFS/GuidelinesFellowshipandScholarship2022.pdf',
    source_page: 'https://tribal.nic.in/KnowledgeHub.aspx',
    document_year_or_period:
      'Guidelines period 2021-22 to 2025-26; Ministry page also lists a 2023-24 amendment',
    verification_status: 'historical_review_required',
    notes:
      'The base PDF period ends in 2025-26. Obtain and review the 2023-24 amendment and any 2026-27 continuation/revision before use.',
    categories: ['ST'],
    benefit_summary: 'Higher education fellowship and scholarship guidelines for ST students (historical review required).',
    rules_verified: false,
  },
  {
    scheme_id: 'st_national_overseas',
    scheme_name: 'National Overseas Scholarship for ST Students',
    authority: 'Ministry of Tribal Affairs, Government of India',
    filename: 'st_national_overseas_guidelines_2022.pdf',
    download_url:
      'https://tribal.nic.in/downloads/guidelines/NOS/RevisedGuidelinesNOS07102022.pdf',
    source_page: 'https://tribal.nic.in/KnowledgeHub.aspx',
    document_year_or_period: 'Revised 7 October 2022',
    verification_status: 'historical_review_required',
    notes:
      'Older revision. The Ministry Knowledge Hub lists revised NOS guidelines; confirm active version and current selection-year notices.',
    categories: ['ST'],
    benefit_summary: 'Overseas higher-education scholarship guidelines for ST students (historical review required).',
    rules_verified: false,
  },
  {
    scheme_id: 'top_class_obc_college_guidelines',
    scheme_name: 'Top Class Education in College for OBC, EBC and DNT Students',
    authority: 'Department of Social Justice and Empowerment, Government of India',
    filename: 'top_class_obc_ebc_dnt_college_guidelines_2023.pdf',
    download_url:
      'https://scholarships.gov.in/public/schemeGuidelines/ApprovedmodifieddraftofTopClassCollege.pdf',
    source_page: 'https://www.dosje.gov.in/',
    document_year_or_period:
      '2023-24 guidelines; archive indicates publication validity ended 31 December 2025; 2026-27 institution/slot notice is separate',
    verification_status: 'historical_review_required',
    notes:
      'Ministry page lists 2026-27 institution and slot allocation separately, while older guidelines are archived. Obtain current 2026-27 guidelines before decisions.',
    categories: ['OBC', 'EWS'],
    benefit_summary: 'Top Class college education guidelines for OBC, EBC & DNT students (historical review required).',
    rules_verified: false,
  },
  {
    scheme_id: 'minority_scholarship_faq',
    scheme_name:
      'Pre-Matric, Post-Matric and Merit-cum-Means Scholarship Schemes for Minorities — FAQ',
    authority: 'Ministry of Minority Affairs, Government of India',
    filename: 'minority_scholarships_faq.pdf',
    download_url:
      'https://www.minorityaffairs.gov.in/WriteReadData/RTF1984/1671710676.pdf',
    source_page: 'https://www.minorityaffairs.gov.in/',
    document_year_or_period: 'FAQ document; publication date requires confirmation',
    verification_status: 'reference_only',
    notes:
      'FAQ is supporting context, not governing scheme guidelines. Verify current scheme availability and eligibility on NSP/Ministry pages.',
    categories: ['GEN', 'OBC', 'EWS'],
    benefit_summary: 'Supporting FAQ document for Minority scholarship schemes (reference only).',
    rules_verified: false,
  },
]

export function getMockSchemeDetail(schemeId: string): SchemeDetail | null {
  const summary = OFFICIAL_SOURCE_SCHEMES.find((item) => item.scheme_id === schemeId)
  if (!summary) return null

  return {
    ...summary,
    description: `${summary.notes} Academic year context: 2026-27. Per the repository verification policy (data/sources.json), no document in the manifest is automatically approved for definitive eligibility decisions until current-year amendments and state implementation rules are verified.`,
    effective_date: summary.document_year_or_period,
    eligibility_rules: [],
    required_documents: [
      'Confirm required documents directly in the official scheme PDF or National Scholarship Portal (scholarships.gov.in).',
    ],
    document_references: [
      {
        document_id: summary.scheme_id,
        title: summary.filename,
        source_url: summary.download_url,
      },
    ],
  }
}

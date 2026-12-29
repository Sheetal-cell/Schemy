export type SupportedLanguage = 'en' | 'hi'

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL?.toString().trim() || '/api/v1'

export const IS_MOCK_MODE: boolean =
  import.meta.env.VITE_MOCK_MODE === 'true' || import.meta.env.VITE_MOCK_MODE === '1'

export const DEFAULT_REQUEST_TIMEOUT_MS = 180_000
export const PDF_MAX_FILE_SIZE_BYTES_DEFAULT = 15 * 1024 * 1024
export const PDF_MAX_PAGES_DEFAULT = 100

export const INDIAN_STATES_AND_UTS: readonly string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
]

export const PROFILE_CATEGORIES = ['GEN', 'OBC', 'SC', 'ST', 'EWS'] as const
export const PROFILE_GENDERS = ['female', 'male', 'other'] as const
export const PROFILE_CLASS_LEVELS = ['class_10', 'class_12', 'ug', 'pg', 'diploma'] as const
export const PROFILE_INSTITUTION_TYPES = ['government', 'private', 'aided'] as const
export const PROFILE_STUDY_MODES = ['regular', 'distance', 'correspondence'] as const
export const PROFILE_COURSE_TYPES = [
  'General / Arts / Science / Commerce',
  'Engineering / Technology',
  'Medical / Nursing / Pharmacy',
  'Management / Law',
  'Polytechnic / Vocational',
  'PhD / Research Fellowship',
] as const

export const OFFICIAL_PORTAL_URL = 'https://scholarships.gov.in/'
export const REPOSITORY_URL = 'https://github.com/Sheetal-cell/SchemeGuide'

import type { WeekStartDay } from './habit'

export type ReminderPriority = 'low' | 'medium' | 'high' | 'critical'

export type ReminderBuiltInCategoryId =
  | 'bills'
  | 'insurance'
  | 'deadlines'
  | 'subscriptions'
  | 'taxes'
  | 'emi'
  | 'utilities'
  | 'health'
  | 'birthdays'
  | 'appointments'
  | 'travel'
  | 'events'
  | 'exams'
  | 'documents'
  | 'custom'

export type ReminderViewMode =
  | 'today'
  | 'calendar'
  | 'timeline'
  | 'categories'
  | 'bills'
  | 'vault'
  | 'history'

export type ReminderRecurrenceKind =
  | 'none'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly'
  | 'every_n'
  | 'custom'

export type ReminderRecurrenceUnit = 'days' | 'weeks' | 'months' | 'years'

export interface ReminderRecurrenceRule {
  kind: ReminderRecurrenceKind
  interval: number
  unit?: ReminderRecurrenceUnit
  /** 0 = Sun .. 6 = Sat */
  weekdays?: number[]
  /** For monthly/quarterly/half_yearly/yearly: keep anchor day (clamping e.g. 31->28/29) or force month end */
  monthlyMode?: 'day_of_month' | 'last_day'
  /** Original anchor day 1..31 preserved across month-end clamping */
  anchorDay?: number
  endDate?: string | null
}

export interface ReminderAlertStage {
  id: string
  /** Minutes before due timestamp (0 = exact time, 60 = 1h before, 1440 = 1d before) */
  offsetMinutes: number
  label?: string
  enabled: boolean
}

export interface ReminderChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface ReminderAttachment {
  id: string
  name: string
  kind: 'image' | 'pdf' | 'link'
  /** Data URL (for small local files) or external URL */
  url: string
  sizeBytes?: number
}

export interface ReminderPaymentEntry {
  id: string
  paidAtIso: string
  dueDate: string
  amount: number
  currency: string
  method?: string
  reference?: string
  note?: string
}

export interface ReminderMetadata {
  // Bills / EMI / Utilities / Subscriptions / Insurance
  amount?: number | null
  currency?: string
  payee?: string
  paymentMethod?: string
  accountNumber?: string
  paymentUrl?: string
  autoPay?: boolean

  // Insurance
  insuranceType?: 'health' | 'life' | 'vehicle' | 'home' | 'travel' | 'other'
  policyNumber?: string
  provider?: string
  premium?: number | null
  renewalDate?: string | null
  coverageAmount?: number | null

  // Work Deadlines
  project?: string

  // Subscriptions
  serviceName?: string
  billingCycle?: 'weekly' | 'monthly' | 'quarterly' | 'yearly'
  freeTrialEndDate?: string | null
  cancelBeforeDate?: string | null

  // Taxes & Government
  taxKind?:
    | 'ITR'
    | 'GST'
    | 'License'
    | 'Passport'
    | 'ID'
    | 'Vehicle PUC'
    | 'Registration'
    | 'Other'
  referenceNumber?: string
  authority?: string

  // EMI / Loans / Credit Card
  minimumDue?: number | null
  statementDate?: string | null
  lender?: string

  // Rent / Utilities
  utilityType?:
    | 'rent'
    | 'electricity'
    | 'water'
    | 'internet'
    | 'phone'
    | 'gas'
    | 'other'
  consumerNumber?: string

  // Health
  healthKind?: 'medicine' | 'doctor' | 'checkup' | 'vaccination' | 'refill'
  dosage?: string
  scheduleTimes?: string[]
  doctorOrClinic?: string

  // Birthdays & Anniversaries
  personName?: string
  giftIdea?: string

  // Travel
  travelType?: 'flight' | 'train' | 'bus' | 'hotel' | 'other'
  bookingRef?: string
  checkInTime?: string
  origin?: string
  destination?: string

  // Documents expiring
  docType?:
    | 'passport'
    | 'visa'
    | 'warranty'
    | 'domain'
    | 'hosting'
    | 'contract'
    | 'other'
  documentNumber?: string
  expiryDate?: string | null
  issuer?: string

  // Events / Exams / Appointments
  locationOrLink?: string
  subjectOrHost?: string
}

export interface ReminderCategory {
  id: string
  name: string
  emoji: string
  color: string
  builtIn?: boolean
  defaultAlertOffsetsMin?: number[]
  defaultSoundId?: string
}

export type ReminderStatus = 'active' | 'completed' | 'skipped'

export interface ReminderItem {
  id: string
  title: string
  description: string
  categoryId: string
  /** Local date YYYY-MM-DD in `timeZone` */
  dueDate: string
  /** Local time HH:mm (24h) or null when `allDay` is true */
  dueTime: string | null
  allDay: boolean
  /** IANA timezone identifier, e.g. 'Asia/Kolkata' */
  timeZone: string
  priority: ReminderPriority
  tags: string[]
  attachments: ReminderAttachment[]
  url?: string
  colorLabel?: string
  pinned?: boolean

  // Cross-module links
  linkedTaskId?: string | null
  linkedGoalId?: string | null
  linkedNoteId?: string | null
  linkedHabitId?: string | null

  // Recurrence & multi-stage alerts
  recurrence: ReminderRecurrenceRule
  alerts: ReminderAlertStage[]
  soundId?: string | null
  ringMode?: 'default' | 'once' | 'repeat' | 'until_dismissed'
  ringCount?: number

  // Snooze & Escalation runtime state
  snoozedUntilIso?: string | null
  escalationCount?: number
  lastEscalatedAtIso?: string | null

  // Details & logs
  metadata: ReminderMetadata
  checklist: ReminderChecklistItem[]
  notes: string
  paymentHistory: ReminderPaymentEntry[]

  // Lifecycle & LWW Sync
  status: ReminderStatus
  completedAt?: string | null
  completedOnTime?: boolean | null
  archived?: boolean
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export type SoundPitchLabel = 'low' | 'medium' | 'high'
export type SoundGroupId = 'soft' | 'medium' | 'high' | 'urgent'

export interface ReminderCustomSound {
  id: string
  name: string
  dataUrl: string
  pitch: SoundPitchLabel
  createdAt: string
}

export interface ReminderFilterPreset {
  id: string
  name: string
  categoryId?: string | 'all'
  priority?: ReminderPriority | 'all'
  status?: 'all' | 'active' | 'overdue' | 'completed' | 'skipped'
  tag?: string
  search?: string
  minAmount?: number | null
  maxAmount?: number | null
}

export interface PrioritySoundRule {
  soundId: string
  repeatCount: number
  ringUntilDismissed: boolean
}

export interface ReminderSettings {
  defaultSoundId: string
  volume: number // 0..1
  toneShift: SoundPitchLabel
  ringDurationSec: number
  repeatCount: number
  ringUntilDismissed: boolean
  gentleWakeFadeIn: boolean
  vibrationEnabled: boolean
  muted: boolean
  soundOffStillNotify: boolean
  ttsEnabled: boolean
  prioritySounds: Record<ReminderPriority, PrioritySoundRule>

  escalationEnabled: boolean
  escalationIntervalMin: number
  escalationMaxRepeats: number
  escalationVolumeStep: number

  defaultSnoozeMinutes: number
  quietHoursEnabled: boolean
  quietStart: string // HH:mm
  quietEnd: string // HH:mm
  criticalOverridesQuietHours: boolean

  currency: string
  timeFormat: '12h' | '24h'
  weekStart: WeekStartDay

  privacyBlurSensitive: boolean
  vaultPinHash?: string | null
  /** Desktop behavior hints (persisted in settings) */
  minimizeToTray: boolean
  launchAtStartup: boolean
}

export type ReminderBadgeId =
  | 'never-late'
  | 'early-bird-payer'
  | 'renewal-master'
  | 'streak-7-ontime'
  | 'zero-overdue'

export interface ReminderGamification {
  xp: number
  currentOnTimeStreak: number
  bestOnTimeStreak: number
  earnedBadgeIds: ReminderBadgeId[]
  lastCompletedDateKey?: string
}

export interface RemindersStore {
  reminders: ReminderItem[]
  categories: ReminderCategory[]
  customSounds: ReminderCustomSound[]
  filterPresets: ReminderFilterPreset[]
  settings: ReminderSettings
  gamification: ReminderGamification
  updatedAt: string
}

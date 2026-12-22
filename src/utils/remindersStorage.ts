import type {
  ReminderAlertStage,
  ReminderCategory,
  ReminderGamification,
  ReminderItem,
  ReminderSettings,
  RemindersStore,
} from '../types/reminders'
import { getTodayParts } from './calendar'
import { addDaysCalendar, addMonthsCalendar, getLocalTimeZone } from './reminderRecurrence'

import { editionStorageKey } from '../config/edition'

const REMINDERS_STORAGE_KEY = editionStorageKey('mugen_reminders_v1')

export function createRemId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export const DEFAULT_REMINDER_CATEGORIES: ReminderCategory[] = [
  {
    id: 'bills',
    name: 'Bills & Payments',
    emoji: '🧾',
    color: '#F4A261',
    builtIn: true,
    defaultAlertOffsetsMin: [4320, 1440, 0],
    defaultSoundId: 'classic-bell',
  },
  {
    id: 'insurance',
    name: 'Insurance',
    emoji: '🛡️',
    color: '#6FA8DC',
    builtIn: true,
    defaultAlertOffsetsMin: [43200, 21600, 10080, 1440, 0],
    defaultSoundId: 'bright-alarm-beeps',
  },
  {
    id: 'deadlines',
    name: 'Work Deadlines',
    emoji: '💼',
    color: '#9B8AE6',
    builtIn: true,
    defaultAlertOffsetsMin: [1440, 60, 0],
    defaultSoundId: 'digital-beep',
  },
  {
    id: 'subscriptions',
    name: 'Subscriptions',
    emoji: '🔄',
    color: '#F29BB5',
    builtIn: true,
    defaultAlertOffsetsMin: [4320, 1440, 0],
    defaultSoundId: 'notification-ping',
  },
  {
    id: 'taxes',
    name: 'Taxes & Gov',
    emoji: '🏛️',
    color: '#E76F51',
    builtIn: true,
    defaultAlertOffsetsMin: [21600, 10080, 1440, 0],
    defaultSoundId: 'bright-alarm-beeps',
  },
  {
    id: 'emi',
    name: 'EMI & Cards',
    emoji: '💳',
    color: '#E63946',
    builtIn: true,
    defaultAlertOffsetsMin: [4320, 1440, 60, 0],
    defaultSoundId: 'rapid-double-beep',
  },
  {
    id: 'utilities',
    name: 'Rent & Utilities',
    emoji: '⚡',
    color: '#F2C94C',
    builtIn: true,
    defaultAlertOffsetsMin: [4320, 1440, 0],
    defaultSoundId: 'classic-bell',
  },
  {
    id: 'health',
    name: 'Health & Meds',
    emoji: '💊',
    color: '#52B788',
    builtIn: true,
    defaultAlertOffsetsMin: [15, 0],
    defaultSoundId: 'gentle-chimes',
  },
  {
    id: 'birthdays',
    name: 'Birthdays & Anniv',
    emoji: '🎂',
    color: '#FF758F',
    builtIn: true,
    defaultAlertOffsetsMin: [10080, 1440, 0],
    defaultSoundId: 'harp-arpeggio',
  },
  {
    id: 'appointments',
    name: 'Appointments',
    emoji: '🗓️',
    color: '#4EA8DE',
    builtIn: true,
    defaultAlertOffsetsMin: [1440, 60, 15, 0],
    defaultSoundId: 'xylophone-bright',
  },
  {
    id: 'travel',
    name: 'Travel & Flights',
    emoji: '✈️',
    color: '#00B4D8',
    builtIn: true,
    defaultAlertOffsetsMin: [1440, 180, 60, 0],
    defaultSoundId: 'school-bell',
  },
  {
    id: 'events',
    name: 'Events',
    emoji: '🎉',
    color: '#C77DFF',
    builtIn: true,
    defaultAlertOffsetsMin: [1440, 60, 0],
    defaultSoundId: 'crystal-chord',
  },
  {
    id: 'exams',
    name: 'Exams',
    emoji: '🎓',
    color: '#4361EE',
    builtIn: true,
    defaultAlertOffsetsMin: [10080, 1440, 60, 0],
    defaultSoundId: 'kitchen-timer-ring',
  },
  {
    id: 'documents',
    name: 'Documents Expiring',
    emoji: '🪪',
    color: '#2A9D8F',
    builtIn: true,
    defaultAlertOffsetsMin: [43200, 21600, 10080, 1440, 0],
    defaultSoundId: 'rapid-pulses',
  },
  {
    id: 'custom',
    name: 'Custom / Other',
    emoji: '✨',
    color: '#9CA3AF',
    builtIn: true,
    defaultAlertOffsetsMin: [60, 0],
    defaultSoundId: 'notification-ping',
  },
]

export interface AlertPresetSpec {
  id: string
  name: string
  description: string
  offsetsMin: number[]
}

export const ALERT_PRESETS: AlertPresetSpec[] = [
  {
    id: 'preset-bill',
    name: 'Bill: 3d + 1d + same day',
    description: '3 days, 1 day, and at due time',
    offsetsMin: [4320, 1440, 0],
  },
  {
    id: 'preset-insurance',
    name: 'Insurance: 30 + 15 + 7 + 1 days',
    description: '30d, 15d, 7d, 1d before & due day',
    offsetsMin: [43200, 21600, 10080, 1440, 0],
  },
  {
    id: 'preset-deadline',
    name: 'Deadline: 1d + 1h + exact',
    description: '1 day, 1 hour before & due time',
    offsetsMin: [1440, 60, 0],
  },
  {
    id: 'preset-urgent',
    name: 'Critical: 1d + 1h + 15m + exact',
    description: '4 stages leading up to exact time',
    offsetsMin: [1440, 60, 15, 0],
  },
  {
    id: 'preset-exact',
    name: 'Exact time only',
    description: 'Single alert at due time',
    offsetsMin: [0],
  },
]

export function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes <= 0) return 'At due time'
  if (offsetMinutes < 60) return `${offsetMinutes}m before`
  if (offsetMinutes < 1440) {
    const h = Math.round((offsetMinutes / 60) * 10) / 10
    return `${h}h before`
  }
  const d = Math.round((offsetMinutes / 1440) * 10) / 10
  return `${d}d before`
}

export function makeAlertStages(offsetsMin: number[]): ReminderAlertStage[] {
  return [...new Set(offsetsMin)]
    .sort((a, b) => b - a)
    .map((offsetMinutes) => ({
      id: createRemId('al'),
      offsetMinutes,
      label: formatOffsetLabel(offsetMinutes),
      enabled: true,
    }))
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  defaultSoundId: 'classic-bell',
  volume: 0.8,
  toneShift: 'medium',
  ringDurationSec: 8,
  repeatCount: 2,
  ringUntilDismissed: false,
  gentleWakeFadeIn: true,
  vibrationEnabled: true,
  muted: false,
  soundOffStillNotify: true,
  ttsEnabled: false,
  prioritySounds: {
    low: { soundId: 'gentle-chimes', repeatCount: 1, ringUntilDismissed: false },
    medium: { soundId: 'classic-bell', repeatCount: 2, ringUntilDismissed: false },
    high: { soundId: 'bright-alarm-beeps', repeatCount: 3, ringUntilDismissed: false },
    critical: { soundId: 'emergency-alarm', repeatCount: 5, ringUntilDismissed: true },
  },
  escalationEnabled: true,
  escalationIntervalMin: 5,
  escalationMaxRepeats: 4,
  escalationVolumeStep: 0.15,
  defaultSnoozeMinutes: 10,
  quietHoursEnabled: false,
  quietStart: '23:00',
  quietEnd: '07:00',
  criticalOverridesQuietHours: true,
  currency: '₹',
  timeFormat: '12h',
  weekStart: 'mon',
  privacyBlurSensitive: false,
  vaultPinHash: null,
  minimizeToTray: true,
  launchAtStartup: false,
}

export const DEFAULT_REMINDER_GAMIFICATION: ReminderGamification = {
  xp: 120,
  currentOnTimeStreak: 4,
  bestOnTimeStreak: 7,
  earnedBadgeIds: ['early-bird-payer'],
}

export function hashVaultPin(pin: string): string {
  // Simple deterministic digest (non-reversible for local vault lock)
  let h1 = 0x811c9dc5
  let h2 = 0x9e3779b9
  const salted = `mugen-vault:${pin}`
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i)
    h1 ^= ch
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= ch + i
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`
}

export interface StarterPackSpec {
  id: string
  name: string
  emoji: string
  description: string
  items: (todayKey: string, tz: string, currency: string) => ReminderItem[]
}

export const STARTER_PACKS: StarterPackSpec[] = [
  {
    id: 'pack-monthly-bills',
    name: 'Monthly Bills',
    emoji: '🧾',
    description: 'Electricity, Internet, Rent & Credit Card',
    items: (todayKey, tz, currency) => {
      const nowIso = new Date().toISOString()
      const base = (
        title: string,
        cat: string,
        dayOffset: number,
        amount: number,
        payee: string,
      ): ReminderItem => ({
        id: createRemId('rem'),
        title,
        description: `Monthly ${title.toLowerCase()}`,
        categoryId: cat,
        dueDate: addDaysCalendar(todayKey, dayOffset),
        dueTime: '09:00',
        allDay: false,
        timeZone: tz,
        priority: 'high',
        tags: ['bills', 'monthly'],
        attachments: [],
        recurrence: { kind: 'monthly', interval: 1 },
        alerts: makeAlertStages([4320, 1440, 0]),
        metadata: { amount, currency, payee, autoPay: false },
        checklist: [
          { id: createRemId('chk'), text: 'Verify bill amount', done: false },
          { id: createRemId('chk'), text: 'Save receipt / reference', done: false },
        ],
        notes: '',
        paymentHistory: [],
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      return [
        base('Electricity Bill', 'utilities', 2, 1850, 'Power Grid'),
        base('Fiber Internet Bill', 'utilities', 5, 999, 'Broadband ISP'),
        base('Monthly Rent', 'utilities', 10, 18000, 'Landlord'),
        base('Credit Card Bill', 'emi', 7, 6400, 'Primary Bank'),
      ]
    },
  },
  {
    id: 'pack-insurance',
    name: 'Annual Insurance Renewals',
    emoji: '🛡️',
    description: 'Health, Term Life & Vehicle policies',
    items: (todayKey, tz, currency) => {
      const nowIso = new Date().toISOString()
      return [
        {
          id: createRemId('rem'),
          title: 'Health Insurance Renewal',
          description: 'Annual family floater renewal',
          categoryId: 'insurance',
          dueDate: addDaysCalendar(todayKey, 25),
          dueTime: '10:00',
          allDay: false,
          timeZone: tz,
          priority: 'critical',
          tags: ['insurance', 'health'],
          attachments: [],
          recurrence: { kind: 'yearly', interval: 1 },
          alerts: makeAlertStages([43200, 21600, 10080, 1440, 0]),
          metadata: {
            insuranceType: 'health',
            provider: 'Care Health',
            policyNumber: 'POL-HL-9042',
            premium: 14500,
            currency,
            coverageAmount: 1000000,
          },
          checklist: [{ id: createRemId('chk'), text: 'Check NCB & cashless hospital list', done: false }],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: createRemId('rem'),
          title: 'Vehicle Insurance Renewal',
          description: 'Comprehensive car/bike policy',
          categoryId: 'insurance',
          dueDate: addDaysCalendar(todayKey, 45),
          dueTime: '10:00',
          allDay: false,
          timeZone: tz,
          priority: 'high',
          tags: ['insurance', 'vehicle'],
          attachments: [],
          recurrence: { kind: 'yearly', interval: 1 },
          alerts: makeAlertStages([21600, 10080, 1440, 0]),
          metadata: {
            insuranceType: 'vehicle',
            provider: 'Motor Shield',
            policyNumber: 'POL-VH-3318',
            premium: 6200,
            currency,
            coverageAmount: 500000,
          },
          checklist: [],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ]
    },
  },
  {
    id: 'pack-vehicle-docs',
    name: 'Vehicle Documents',
    emoji: '🪪',
    description: 'PUC certificate, RC & Driving License',
    items: (todayKey, tz) => {
      const nowIso = new Date().toISOString()
      return [
        {
          id: createRemId('rem'),
          title: 'Vehicle PUC Renewal',
          description: '6-month emission check',
          categoryId: 'taxes',
          dueDate: addDaysCalendar(todayKey, 18),
          dueTime: '11:00',
          allDay: false,
          timeZone: tz,
          priority: 'high',
          tags: ['vehicle', 'puc'],
          attachments: [],
          recurrence: { kind: 'half_yearly', interval: 1 },
          alerts: makeAlertStages([10080, 1440, 0]),
          metadata: { taxKind: 'Vehicle PUC', authority: 'RTO / Emission Center' },
          checklist: [],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: createRemId('rem'),
          title: 'Passport Expiry Check',
          description: 'Ensure 6+ months validity before travel',
          categoryId: 'documents',
          dueDate: addMonthsCalendar(todayKey, 6),
          dueTime: '09:30',
          allDay: true,
          timeZone: tz,
          priority: 'medium',
          tags: ['passport', 'docs'],
          attachments: [],
          recurrence: { kind: 'none', interval: 1 },
          alerts: makeAlertStages([43200, 10080, 1440]),
          metadata: { docType: 'passport', issuer: 'Passport Office' },
          checklist: [],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ]
    },
  },
  {
    id: 'pack-medicine',
    name: 'Medicine Routine',
    emoji: '💊',
    description: 'Morning vitamins, evening dose & monthly refill',
    items: (todayKey, tz) => {
      const nowIso = new Date().toISOString()
      return [
        {
          id: createRemId('rem'),
          title: 'Morning Vitamin D3 + Omega-3',
          description: 'Take after breakfast',
          categoryId: 'health',
          dueDate: todayKey,
          dueTime: '09:00',
          allDay: false,
          timeZone: tz,
          priority: 'medium',
          tags: ['medicine', 'daily'],
          attachments: [],
          recurrence: { kind: 'daily', interval: 1 },
          alerts: makeAlertStages([15, 0]),
          metadata: { healthKind: 'medicine', dosage: '1 capsule each', scheduleTimes: ['09:00'] },
          checklist: [],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: createRemId('rem'),
          title: 'Monthly Prescription Refill',
          description: 'Order pharmacy refill before running out',
          categoryId: 'health',
          dueDate: addDaysCalendar(todayKey, 20),
          dueTime: '18:00',
          allDay: false,
          timeZone: tz,
          priority: 'high',
          tags: ['refill', 'health'],
          attachments: [],
          recurrence: { kind: 'monthly', interval: 1 },
          alerts: makeAlertStages([4320, 1440, 0]),
          metadata: { healthKind: 'refill' },
          checklist: [],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ]
    },
  },
  {
    id: 'pack-freelancer',
    name: 'Freelancer Invoicing',
    emoji: '💼',
    description: 'Send client invoices, follow up & quarterly GST/tax',
    items: (todayKey, tz, currency) => {
      const nowIso = new Date().toISOString()
      return [
        {
          id: createRemId('rem'),
          title: 'Send Monthly Client Invoices',
          description: 'Export timesheets and email invoices',
          categoryId: 'deadlines',
          dueDate: addMonthsCalendar(todayKey, 0, { lastDay: true }),
          dueTime: '16:00',
          allDay: false,
          timeZone: tz,
          priority: 'high',
          tags: ['invoice', 'freelance'],
          attachments: [],
          recurrence: { kind: 'monthly', interval: 1, monthlyMode: 'last_day' },
          alerts: makeAlertStages([1440, 60, 0]),
          metadata: { project: 'Client Billing', amount: 45000, currency },
          checklist: [
            { id: createRemId('chk'), text: 'Attach focus hours summary', done: false },
            { id: createRemId('chk'), text: 'Confirm payment link', done: false },
          ],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        {
          id: createRemId('rem'),
          title: 'Quarterly Advance Tax / GST Filing',
          description: 'Reconcile receipts and file quarterly return',
          categoryId: 'taxes',
          dueDate: addDaysCalendar(todayKey, 30),
          dueTime: '11:00',
          allDay: false,
          timeZone: tz,
          priority: 'critical',
          tags: ['taxes', 'gst'],
          attachments: [],
          recurrence: { kind: 'quarterly', interval: 1 },
          alerts: makeAlertStages([21600, 10080, 1440, 0]),
          metadata: { taxKind: 'GST', authority: 'Tax Portal' },
          checklist: [],
          notes: '',
          paymentHistory: [],
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      ]
    },
  },
]

export function createSeedRemindersStore(): RemindersStore {
  const { dateKey } = getTodayParts()
  const tz = getLocalTimeZone()
  const nowIso = new Date().toISOString()

  const reminders: ReminderItem[] = [
    {
      id: 'rem-seed-elec',
      title: 'Pay Electricity Bill',
      description: 'Monthly home power bill',
      categoryId: 'utilities',
      dueDate: addDaysCalendar(dateKey, 1),
      dueTime: '10:00',
      allDay: false,
      timeZone: tz,
      priority: 'high',
      tags: ['bills', 'home'],
      attachments: [],
      url: 'https://pay.example.com/electricity',
      pinned: true,
      recurrence: { kind: 'monthly', interval: 1, anchorDay: 19 },
      alerts: makeAlertStages([4320, 1440, 60, 0]),
      metadata: {
        amount: 1640,
        currency: '₹',
        payee: 'BESCOM',
        utilityType: 'electricity',
        consumerNumber: 'CA-882410',
        autoPay: false,
      },
      checklist: [
        { id: 'chk-1', text: 'Check meter reading units', done: true },
        { id: 'chk-2', text: 'Pay via UPI and save receipt', done: false },
      ],
      notes: 'Usually drops around the 18th–20th.',
      paymentHistory: [
        {
          id: 'pay-prev-1',
          paidAtIso: addDaysCalendar(dateKey, -29) + 'T10:12:00.000Z',
          dueDate: addDaysCalendar(dateKey, -30),
          amount: 1520,
          currency: '₹',
          method: 'UPI',
          reference: 'TXN-99104',
        },
      ],
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'rem-seed-sub',
      title: 'Cancel Cloud Design Pro Trial',
      description: 'Free trial ends soon — decide whether to keep or cancel',
      categoryId: 'subscriptions',
      dueDate: addDaysCalendar(dateKey, 1),
      dueTime: '18:00',
      allDay: false,
      timeZone: tz,
      priority: 'critical',
      tags: ['subscription', 'trial'],
      attachments: [],
      recurrence: { kind: 'monthly', interval: 1 },
      alerts: makeAlertStages([1440, 60, 0]),
      metadata: {
        serviceName: 'Cloud Design Pro',
        amount: 1299,
        currency: '₹',
        billingCycle: 'monthly',
        freeTrialEndDate: addDaysCalendar(dateKey, 2),
        cancelBeforeDate: addDaysCalendar(dateKey, 1),
      },
      checklist: [],
      notes: '',
      paymentHistory: [],
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'rem-seed-ins',
      title: 'Car Comprehensive Insurance Renewal',
      description: 'Annual motor policy renewal',
      categoryId: 'insurance',
      dueDate: addDaysCalendar(dateKey, 14),
      dueTime: '11:00',
      allDay: false,
      timeZone: tz,
      priority: 'high',
      tags: ['insurance', 'car'],
      attachments: [],
      recurrence: { kind: 'yearly', interval: 1 },
      alerts: makeAlertStages([43200, 21600, 10080, 1440, 0]),
      metadata: {
        insuranceType: 'vehicle',
        provider: 'HDFC ERGO',
        policyNumber: 'MV-2026-88412',
        premium: 8900,
        currency: '₹',
        coverageAmount: 650000,
        renewalDate: addDaysCalendar(dateKey, 14),
      },
      checklist: [{ id: 'chk-ins-1', text: 'Verify zero-dep add-on', done: false }],
      notes: '',
      paymentHistory: [],
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'rem-seed-passport',
      title: 'Passport Renewal Window',
      description: 'Renew before 6-month validity window closes',
      categoryId: 'documents',
      dueDate: addDaysCalendar(dateKey, 42),
      dueTime: '09:30',
      allDay: true,
      timeZone: tz,
      priority: 'medium',
      tags: ['passport', 'travel'],
      attachments: [],
      recurrence: { kind: 'none', interval: 1 },
      alerts: makeAlertStages([43200, 10080, 1440]),
      metadata: {
        docType: 'passport',
        documentNumber: 'Z9418204',
        expiryDate: addDaysCalendar(dateKey, 42),
        issuer: 'MEA Passport Seva',
      },
      checklist: [],
      notes: '',
      paymentHistory: [],
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'rem-seed-paid',
      title: 'Fiber Broadband Monthly Bill',
      description: 'Paid on time!',
      categoryId: 'utilities',
      dueDate: addDaysCalendar(dateKey, -3),
      dueTime: '10:00',
      allDay: false,
      timeZone: tz,
      priority: 'medium',
      tags: ['internet', 'bills'],
      attachments: [],
      recurrence: { kind: 'monthly', interval: 1 },
      alerts: makeAlertStages([1440, 0]),
      metadata: {
        amount: 999,
        currency: '₹',
        payee: 'ACT Fibernet',
        utilityType: 'internet',
      },
      checklist: [],
      notes: '',
      paymentHistory: [
        {
          id: 'pay-act-1',
          paidAtIso: addDaysCalendar(dateKey, -4) + 'T14:20:00.000Z',
          dueDate: addDaysCalendar(dateKey, -3),
          amount: 999,
          currency: '₹',
          method: 'Card',
          reference: 'ACT-7712',
        },
      ],
      status: 'completed',
      completedAt: addDaysCalendar(dateKey, -4) + 'T14:20:00.000Z',
      completedOnTime: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  return {
    reminders,
    categories: DEFAULT_REMINDER_CATEGORIES,
    customSounds: [],
    filterPresets: [
      { id: 'fp-bills', name: 'Bills & EMIs', categoryId: 'bills', status: 'active' },
      { id: 'fp-critical', name: 'Critical Only', priority: 'critical', status: 'active' },
    ],
    settings: { ...DEFAULT_REMINDER_SETTINGS },
    gamification: { ...DEFAULT_REMINDER_GAMIFICATION },
    updatedAt: nowIso,
  }
}

export function loadRemindersStore(): RemindersStore {
  try {
    const raw = localStorage.getItem(REMINDERS_STORAGE_KEY)
    if (!raw) {
      const seed = createSeedRemindersStore()
      saveRemindersStore(seed)
      return seed
    }
    const parsed = JSON.parse(raw) as Partial<RemindersStore>
    if (!Array.isArray(parsed.reminders)) {
      const seed = createSeedRemindersStore()
      saveRemindersStore(seed)
      return seed
    }
    return {
      reminders: parsed.reminders,
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : DEFAULT_REMINDER_CATEGORIES,
      customSounds: Array.isArray(parsed.customSounds) ? parsed.customSounds : [],
      filterPresets: Array.isArray(parsed.filterPresets) ? parsed.filterPresets : [],
      settings: {
        ...DEFAULT_REMINDER_SETTINGS,
        ...(parsed.settings ?? {}),
        prioritySounds: {
          ...DEFAULT_REMINDER_SETTINGS.prioritySounds,
          ...(parsed.settings?.prioritySounds ?? {}),
        },
      },
      gamification: {
        ...DEFAULT_REMINDER_GAMIFICATION,
        ...(parsed.gamification ?? {}),
      },
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    }
  } catch {
    return createSeedRemindersStore()
  }
}

export function saveRemindersStore(store: RemindersStore): void {
  try {
    localStorage.setItem(REMINDERS_STORAGE_KEY, JSON.stringify(store))
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetRemindersStore(keepEmpty = false): RemindersStore {
  const store: RemindersStore = keepEmpty
    ? {
        reminders: [],
        categories: DEFAULT_REMINDER_CATEGORIES,
        customSounds: [],
        filterPresets: [],
        settings: { ...DEFAULT_REMINDER_SETTINGS },
        gamification: {
          xp: 0,
          currentOnTimeStreak: 0,
          bestOnTimeStreak: 0,
          earnedBadgeIds: [],
        },
        updatedAt: new Date().toISOString(),
      }
    : createSeedRemindersStore()
  saveRemindersStore(store)
  return store
}

export function remindersToCsv(store: RemindersStore): string {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? '')
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s
  }
  const rows: string[][] = [
    ['Title', 'Category', 'Due Date', 'Time', 'Priority', 'Status', 'Recurrence', 'Amount', 'Tags', 'Completed At'],
  ]
  for (const r of store.reminders) {
    if (r.deletedAt) continue
    const cat = store.categories.find((c) => c.id === r.categoryId)?.name ?? r.categoryId
    const amt = r.metadata.amount ?? r.metadata.premium ?? ''
    rows.push([
      r.title,
      cat,
      r.dueDate,
      r.allDay ? 'All Day' : r.dueTime ?? '',
      r.priority,
      r.status,
      r.recurrence.kind,
      amt !== '' ? `${r.metadata.currency ?? store.settings.currency}${amt}` : '',
      r.tags.join(';'),
      r.completedAt ?? '',
    ])
  }
  return rows.map((row) => row.map(esc).join(',')).join('\n')
}

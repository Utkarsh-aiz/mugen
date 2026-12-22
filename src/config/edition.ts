import { PREMIUM_BRAND } from './brand.premium'

export type AppEdition = 'funky' | 'premium'

export const EDITION: AppEdition =
  import.meta.env.VITE_EDITION === 'premium' ? 'premium' : 'funky'

export const isPremium = EDITION === 'premium'

/**
 * Single source of truth for the Premium edition brand name & identifiers.
 * Edit `src/config/brand.premium.ts` to rebrand the entire Premium edition.
 */
export const PREMIUM_BRAND_NAME = PREMIUM_BRAND.displayName
export const FUNKY_BRAND_NAME = 'MUGEN'

export const EDITION_CONFIG = {
  edition: EDITION,
  isPremium,
  appName: isPremium ? PREMIUM_BRAND.displayName : FUNKY_BRAND_NAME,
  shortName: isPremium ? PREMIUM_BRAND.shortName : FUNKY_BRAND_NAME,
  tagline: isPremium ? PREMIUM_BRAND.tagline : 'Habits, Notes & Focus Timer',
  description: isPremium
    ? PREMIUM_BRAND.description
    : 'MUGEN — Habits, Notes & Focus Timer in one local-first bullet-journal dashboard.',
  appId: isPremium ? PREMIUM_BRAND.androidApplicationId : 'com.mugen.timetable',
  protocol: isPremium ? PREMIUM_BRAND.protocol : 'mugen',
  storagePrefix: isPremium ? PREMIUM_BRAND.storagePrefix : 'htp',
  themeColor: isPremium ? PREMIUM_BRAND.themeColorDark : '#2E6F40',
  favicon: isPremium ? PREMIUM_BRAND.favicon : '/favicon.svg',
  manifest: isPremium ? PREMIUM_BRAND.manifest : '/manifest.webmanifest',
  privacyUrl: isPremium ? PREMIUM_BRAND.privacyUrl : '/privacy.html',
  termsUrl: isPremium ? PREMIUM_BRAND.termsUrl : '/terms.html',
  supportEmail: PREMIUM_BRAND.supportEmail,
  websiteUrl: PREMIUM_BRAND.websiteUrl,
} as const

export type PremiumThemeMode = 'obsidian' | 'ivory' | 'system'
export type PremiumAccentId =
  | 'champagne'
  | 'emerald'
  | 'rose'
  | 'sapphire'
  | 'indigo'
export type DensityMode = 'comfortable' | 'compact'
export type FontScaleMode = 'sm' | 'md' | 'lg'
export type AnimationLevel = 'full' | 'reduced' | 'off'

export type HomeWidgetId =
  | 'today-habits'
  | 'focus-card'
  | 'tasks-card'
  | 'reminders-card'
  | 'notes-card'

export interface PremiumPreferences {
  premiumTheme: PremiumThemeMode
  premiumAccent: PremiumAccentId
  density: DensityMode
  fontSize: FontScaleMode
  animationLevel: AnimationLevel
  uiClickSounds: boolean
  hapticsEnabled: boolean
  homeWidgetOrder: HomeWidgetId[]
  hiddenHomeWidgets: HomeWidgetId[]
  onboardingCompleted: boolean
  tourCompleted: boolean
  memberWelcomeSeen: boolean
}

export const DEFAULT_HOME_WIDGET_ORDER: HomeWidgetId[] = [
  'today-habits',
  'focus-card',
  'tasks-card',
  'reminders-card',
  'notes-card',
]

export const DEFAULT_PREMIUM_PREFS: PremiumPreferences = {
  premiumTheme: 'obsidian',
  premiumAccent: 'champagne',
  density: 'comfortable',
  fontSize: 'md',
  animationLevel: 'full',
  uiClickSounds: false,
  hapticsEnabled: true,
  homeWidgetOrder: DEFAULT_HOME_WIDGET_ORDER,
  hiddenHomeWidgets: [],
  onboardingCompleted: false,
  tourCompleted: false,
  memberWelcomeSeen: false,
}

export interface PremiumAccentSpec {
  id: PremiumAccentId
  label: string
  swatch: string
  obsidian: {
    accent: string
    accentHover: string
    accentSoft: string
    accentText: string
    accentBorder: string
  }
  ivory: {
    accent: string
    accentHover: string
    accentSoft: string
    accentText: string
    accentBorder: string
  }
}

export const PREMIUM_ACCENTS: Record<PremiumAccentId, PremiumAccentSpec> = {
  champagne: {
    id: 'champagne',
    label: 'Champagne Gold',
    swatch: '#D4B270',
    obsidian: {
      accent: '#D4B270',
      accentHover: '#E0C389',
      accentSoft: 'rgba(212, 178, 112, 0.14)',
      accentText: '#E8CFA0',
      accentBorder: 'rgba(212, 178, 112, 0.34)',
    },
    ivory: {
      accent: '#9C7632',
      accentHover: '#826023',
      accentSoft: 'rgba(156, 118, 50, 0.11)',
      accentText: '#75561E',
      accentBorder: 'rgba(156, 118, 50, 0.30)',
    },
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatch: '#34D399',
    obsidian: {
      accent: '#34D399',
      accentHover: '#52DFA9',
      accentSoft: 'rgba(52, 211, 153, 0.13)',
      accentText: '#6EE7B7',
      accentBorder: 'rgba(52, 211, 153, 0.32)',
    },
    ivory: {
      accent: '#0E7454',
      accentHover: '#0A5C42',
      accentSoft: 'rgba(14, 116, 84, 0.10)',
      accentText: '#09523B',
      accentBorder: 'rgba(14, 116, 84, 0.28)',
    },
  },
  rose: {
    id: 'rose',
    label: 'Rose Quartz',
    swatch: '#E58AA7',
    obsidian: {
      accent: '#E58AA7',
      accentHover: '#EE9FB9',
      accentSoft: 'rgba(229, 138, 167, 0.13)',
      accentText: '#F2B1C6',
      accentBorder: 'rgba(229, 138, 167, 0.32)',
    },
    ivory: {
      accent: '#A93A5E',
      accentHover: '#8F2D4D',
      accentSoft: 'rgba(169, 58, 94, 0.10)',
      accentText: '#872947',
      accentBorder: 'rgba(169, 58, 94, 0.28)',
    },
  },
  sapphire: {
    id: 'sapphire',
    label: 'Sapphire',
    swatch: '#6EA8FE',
    obsidian: {
      accent: '#6EA8FE',
      accentHover: '#8AB9FE',
      accentSoft: 'rgba(110, 168, 254, 0.14)',
      accentText: '#9EC5FE',
      accentBorder: 'rgba(110, 168, 254, 0.32)',
    },
    ivory: {
      accent: '#1E52A8',
      accentHover: '#164087',
      accentSoft: 'rgba(30, 82, 168, 0.10)',
      accentText: '#163D7D',
      accentBorder: 'rgba(30, 82, 168, 0.28)',
    },
  },
  indigo: {
    id: 'indigo',
    label: 'Electric Indigo',
    swatch: '#8B95F6',
    obsidian: {
      accent: '#8B95F6',
      accentHover: '#A3ABF8',
      accentSoft: 'rgba(139, 149, 246, 0.14)',
      accentText: '#B6BCFA',
      accentBorder: 'rgba(139, 149, 246, 0.32)',
    },
    ivory: {
      accent: '#4338CA',
      accentHover: '#3730A3',
      accentSoft: 'rgba(67, 56, 202, 0.10)',
      accentText: '#312E81',
      accentBorder: 'rgba(67, 56, 202, 0.28)',
    },
  },
}

const PREMIUM_PREFS_KEY = `${PREMIUM_BRAND.storagePrefix}_prefs_v1`

/**
 * Namespaces localStorage / IndexedDB / cache keys for the Premium edition
 * so both editions never collide on the same origin or device.
 */
export function editionStorageKey(baseKey: string): string {
  return isPremium ? `${PREMIUM_BRAND.storagePrefix}:${baseKey}` : baseKey
}

export function loadPremiumPrefs(): PremiumPreferences {
  try {
    const raw = localStorage.getItem(PREMIUM_PREFS_KEY)
    if (!raw) return DEFAULT_PREMIUM_PREFS
    const parsed = JSON.parse(raw) as Partial<PremiumPreferences>
    return {
      ...DEFAULT_PREMIUM_PREFS,
      ...parsed,
      homeWidgetOrder:
        Array.isArray(parsed.homeWidgetOrder) && parsed.homeWidgetOrder.length > 0
          ? parsed.homeWidgetOrder
          : DEFAULT_HOME_WIDGET_ORDER,
      hiddenHomeWidgets: Array.isArray(parsed.hiddenHomeWidgets)
        ? parsed.hiddenHomeWidgets
        : [],
    }
  } catch {
    return DEFAULT_PREMIUM_PREFS
  }
}

export function savePremiumPrefs(prefs: PremiumPreferences): void {
  try {
    localStorage.setItem(PREMIUM_PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // ignore storage quota errors
  }
}

export function resolveEffectivePremiumTheme(
  mode: PremiumThemeMode,
): 'obsidian' | 'ivory' {
  if (mode === 'obsidian' || mode === 'ivory') return mode
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: light)').matches
  ) {
    return 'ivory'
  }
  return 'obsidian'
}

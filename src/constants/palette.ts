import type {
  AccentPaletteId,
  MoodId,
  SectionKey,
  WeatherId,
} from '../types/habit'

export interface WeekColorSpec {
  week: number
  label: string
  hex: string
  tintLight: string
  tintDark: string
  headerBgLight: string
  headerBgDark: string
}

/**
 * Consistent week palette across headers, checkboxes, bars, tints, and daily activity bars.
 * W1 pink #F29BB5, W2 orange #F4A261, W3 yellow #F2C94C, W4 blue #6FA8DC, W5 purple #9B8AE6,
 * and grey for any spillover days (Week 6).
 */
export const WEEK_PALETTE: WeekColorSpec[] = [
  {
    week: 1,
    label: 'WEEK 1',
    hex: '#F29BB5',
    tintLight: 'rgba(242, 155, 181, 0.08)',
    tintDark: 'rgba(242, 155, 181, 0.11)',
    headerBgLight: 'rgba(242, 155, 181, 0.28)',
    headerBgDark: 'rgba(242, 155, 181, 0.26)',
  },
  {
    week: 2,
    label: 'WEEK 2',
    hex: '#F4A261',
    tintLight: 'rgba(244, 162, 97, 0.08)',
    tintDark: 'rgba(244, 162, 97, 0.11)',
    headerBgLight: 'rgba(244, 162, 97, 0.28)',
    headerBgDark: 'rgba(244, 162, 97, 0.26)',
  },
  {
    week: 3,
    label: 'WEEK 3',
    hex: '#F2C94C',
    tintLight: 'rgba(242, 201, 76, 0.09)',
    tintDark: 'rgba(242, 201, 76, 0.11)',
    headerBgLight: 'rgba(242, 201, 76, 0.30)',
    headerBgDark: 'rgba(242, 201, 76, 0.24)',
  },
  {
    week: 4,
    label: 'WEEK 4',
    hex: '#6FA8DC',
    tintLight: 'rgba(111, 168, 220, 0.08)',
    tintDark: 'rgba(111, 168, 220, 0.11)',
    headerBgLight: 'rgba(111, 168, 220, 0.28)',
    headerBgDark: 'rgba(111, 168, 220, 0.26)',
  },
  {
    week: 5,
    label: 'WEEK 5',
    hex: '#9B8AE6',
    tintLight: 'rgba(155, 138, 230, 0.08)',
    tintDark: 'rgba(155, 138, 230, 0.11)',
    headerBgLight: 'rgba(155, 138, 230, 0.28)',
    headerBgDark: 'rgba(155, 138, 230, 0.26)',
  },
  {
    week: 6,
    label: 'WEEK 6',
    hex: '#9CA3AF',
    tintLight: 'rgba(156, 163, 175, 0.08)',
    tintDark: 'rgba(156, 163, 175, 0.10)',
    headerBgLight: 'rgba(156, 163, 175, 0.24)',
    headerBgDark: 'rgba(156, 163, 175, 0.22)',
  },
]

export function getWeekColorSpec(weekNumber: number): WeekColorSpec {
  const index = Math.max(0, Math.min(WEEK_PALETTE.length - 1, weekNumber - 1))
  return WEEK_PALETTE[index]
}

export const DONUT_COLORS = {
  daily: '#F29BB5',
  weekly: '#6FA8DC',
  monthly: '#F4A261',
} as const

export interface MoodSpec {
  id: MoodId
  label: string
  emoji: string
  color: string
  valence: 'positive' | 'neutral' | 'low'
}

export const MOODS: MoodSpec[] = [
  { id: 'happy', label: 'Happy', emoji: '😊', color: '#F29BB5', valence: 'positive' },
  { id: 'loved', label: 'Loved', emoji: '🥰', color: '#E9779B', valence: 'positive' },
  { id: 'calm', label: 'Calm', emoji: '😌', color: '#74C69D', valence: 'positive' },
  { id: 'okay', label: 'Okay', emoji: '😐', color: '#F2C94C', valence: 'neutral' },
  { id: 'tired', label: 'Tired', emoji: '😴', color: '#9B8AE6', valence: 'low' },
  { id: 'sad', label: 'Sad', emoji: '😢', color: '#6FA8DC', valence: 'low' },
  { id: 'stressed', label: 'Stressed', emoji: '😤', color: '#F4A261', valence: 'low' },
]

export const MOOD_MAP: Record<MoodId, MoodSpec> = Object.fromEntries(
  MOODS.map((m) => [m.id, m]),
) as Record<MoodId, MoodSpec>

export interface WeatherSpec {
  id: WeatherId
  label: string
  emoji: string
  color: string
}

export const WEATHERS: WeatherSpec[] = [
  { id: 'sunny', label: 'Sunny', emoji: '☀️', color: '#F2C94C' },
  { id: 'partly-cloudy', label: 'Partly cloudy', emoji: '⛅', color: '#F4A261' },
  { id: 'cloudy', label: 'Cloudy', emoji: '☁️', color: '#9CA3AF' },
  { id: 'rainy', label: 'Rainy', emoji: '🌧️', color: '#6FA8DC' },
  { id: 'stormy', label: 'Stormy', emoji: '⛈️', color: '#7C6CE0' },
  { id: 'windy', label: 'Windy', emoji: '💨', color: '#74C69D' },
  { id: 'snowy', label: 'Snowy', emoji: '❄️', color: '#A5D8FF' },
]

export const WEATHER_MAP: Record<WeatherId, WeatherSpec> = Object.fromEntries(
  WEATHERS.map((w) => [w.id, w]),
) as Record<WeatherId, WeatherSpec>

export const ACCENT_PALETTES: Record<
  AccentPaletteId,
  {
    label: string
    headerLight: string
    headerDark: string
    headerTextLight: string
    headerTextDark: string
    primaryAccent: string
    badgeBgLight: string
    badgeBgDark: string
  }
> = {
  'rose-berry': {
    label: 'Rose & Blossom (Classic)',
    headerLight: '#FBE4EC',
    headerDark: '#2E1E26',
    headerTextLight: '#6B3448',
    headerTextDark: '#F6B8CD',
    primaryAccent: '#F29BB5',
    badgeBgLight: '#E6F4EA',
    badgeBgDark: '#1E3527',
  },
  'sage-botanical': {
    label: 'Sage & Botanical',
    headerLight: '#E3F1E8',
    headerDark: '#1D2D24',
    headerTextLight: '#28523A',
    headerTextDark: '#9BE0B6',
    primaryAccent: '#52B788',
    badgeBgLight: '#E6F4EA',
    badgeBgDark: '#1E3527',
  },
  'lavender-sky': {
    label: 'Lavender & Sky',
    headerLight: '#EAE6FB',
    headerDark: '#242136',
    headerTextLight: '#433878',
    headerTextDark: '#C4B5FD',
    primaryAccent: '#9B8AE6',
    badgeBgLight: '#E6F4EA',
    badgeBgDark: '#1E3527',
  },
}

export const DEFAULT_SECTION_TITLES: Record<SectionKey, string> = {
  summary: 'MONTHLY SUMMARY',
  activity: 'TOP HABITS & DAILY ACTIVITY',
  daily: 'DAILY HABITS',
  moodWeatherSleep: 'MOOD, WEATHER & SLEEP',
  weekly: 'WEEKLY HABITS',
  monthly: 'MONTHLY HABITS + LEARNING',
  review: 'MONTHLY REVIEW & SMART INSIGHTS',
}

export const EMOJI_CHOICES = [
  '😴', '💧', '☀️', '🍬', '📖', '🏃‍♀️', '🥗', '🧘', '📵', '✍️',
  '🌳', '👨‍👩‍👧', '☕', '🌿', '💪', '🧠', '🎨', '🎵', '🧹', '💊',
  '🚶', '🍵', '💰', '📵', '🦷', '🌸', '🔥', '⭐', '🛌', '🍎',
]

export const HABIT_COLOR_CHOICES = [
  '#F29BB5',
  '#F4A261',
  '#F2C94C',
  '#6FA8DC',
  '#9B8AE6',
  '#52B788',
  '#E76F51',
  '#4EA8DE',
]

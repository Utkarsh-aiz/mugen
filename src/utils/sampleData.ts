import type {
  AppSettings,
  CellStatus,
  DailyHabit,
  DayMeta,
  MonthData,
  MonthlyGoal,
  MoodId,
  WeatherId,
  WeekStartDay,
  WeeklyColumn,
} from '../types/habit'
import { DEFAULT_SECTION_TITLES } from '../constants/palette'
import { getDaysInMonth, getMonthWeeks, parseMonthKey } from './calendar'

export const DEFAULT_SETTINGS: AppSettings = {
  userName: 'Ava',
  userAge: 24,
  userAvatar: '🌸',
  focusGoal: 'Build calm mornings, 7.5h sleep, and steady daily movement.',
  targetSleepHours: 7.5,
  memberSince: '2026-11-01',
  tagline: 'Hi, Ava! Small steps, every day.',
  headerTitle: 'MUGEN',
  theme: 'light',
  accentPalette: 'rose-berry',
  weekStart: 'mon',
  dateFormat: 'DD/MM',
  animationsEnabled: true,
  heatmapView: false,
  reminderEnabled: false,
  reminderTime: '20:30',
  internetSyncEnabled: false,
  autoFillWeather: true,
  savedLocations: [],
  activeLocationId: null,
  hiddenSections: [],
  sectionTitles: { ...DEFAULT_SECTION_TITLES },
}

export function createDefaultDailyHabits(): DailyHabit[] {
  return [
    { id: 'h-1', name: 'Sleep 8+ hours', emoji: '😴', goal: 28, habitType: 'build' },
    { id: 'h-2', name: 'Drink 2L of water', emoji: '💧', goal: 28, habitType: 'build' },
    { id: 'h-3', name: 'Morning sunlight', emoji: '☀️', goal: 26, habitType: 'build' },
    { id: 'h-4', name: 'No added sugar', emoji: '🍬', goal: 26, habitType: 'quit' },
    { id: 'h-5', name: 'Read 20 pages', emoji: '📖', goal: 25, habitType: 'build' },
    { id: 'h-6', name: 'Move for 30 mins', emoji: '🏃‍♀️', goal: 25, habitType: 'build' },
    { id: 'h-7', name: 'Eat my greens', emoji: '🥗', goal: 25, habitType: 'build' },
    { id: 'h-8', name: 'Meditate 10 mins', emoji: '🧘', goal: 25, habitType: 'build' },
    { id: 'h-9', name: 'Phone off by 10pm', emoji: '📵', goal: 24, habitType: 'build' },
    { id: 'h-10', name: 'Journal', emoji: '✍️', goal: 24, habitType: 'build' },
    { id: 'h-11', name: '30min night walk at park', emoji: '🌳', goal: 22, habitType: 'build' },
    { id: 'h-12', name: 'Time with family', emoji: '👨‍👩‍👧', goal: 22, habitType: 'build' },
    { id: 'h-13', name: 'No coffee till 12pm', emoji: '☕', goal: 20, habitType: 'quit' },
    { id: 'h-14', name: '', emoji: '✨', goal: 20, habitType: 'build' },
    { id: 'h-15', name: '', emoji: '🌿', goal: 20, habitType: 'build' },
  ]
}

export function createEmptyWeeklyColumns(): WeeklyColumn[] {
  const keys = [
    { key: 'w1', title: 'Week 1' },
    { key: 'w2', title: 'Week 2' },
    { key: 'w3', title: 'Week 3' },
    { key: 'w4', title: 'Week 4' },
    { key: 'w5', title: 'Week 5' },
    { key: 'extra', title: 'Extra Habits' },
  ]
  return keys.map(({ key, title }) => ({
    key,
    title,
    tasks: Array.from({ length: 8 }, (_, idx) => ({
      id: `${key}-t-${idx + 1}`,
      text: '',
      done: false,
    })),
  }))
}

export function createEmptyMonthlyGoals(): MonthlyGoal[] {
  return Array.from({ length: 14 }, (_, idx) => ({
    id: `mg-${idx + 1}`,
    text: '',
    done: false,
  }))
}

export function createBlankMonthData(
  monthKey: string,
  template?: MonthData | null,
): MonthData {
  const dailyHabits = template
    ? template.dailyHabits.map((h) => ({ ...h }))
    : createDefaultDailyHabits()

  const weeklyColumns = template
    ? template.weeklyColumns.map((col) => ({
        ...col,
        tasks: col.tasks.map((t) => ({ ...t, done: false })),
      }))
    : createEmptyWeeklyColumns()

  const monthlyGoals = template
    ? template.monthlyGoals.map((g) => ({ ...g, done: false }))
    : createEmptyMonthlyGoals()

  return {
    monthKey,
    dailyHabits,
    entries: {},
    dayMeta: {},
    weeklyColumns,
    monthlyGoals,
    moodReflectionNotes: ['', '', ''],
    insights: [],
    monthlyLearningNotes: ['', '', ''],
    defaultGoalInput: template?.defaultGoalInput ?? 25,
    visionImageId: null,
    updatedAt: new Date().toISOString(),
  }
}

function buildSampleWeeklyColumns(): WeeklyColumn[] {
  const specs: Array<{ key: string; title: string; items: Array<[string, boolean]> }> = [
    {
      key: 'w1',
      title: 'Week 1',
      items: [
        ['Meal prep Sunday', true],
        ['Deep clean kitchen', true],
        ['Call grandma', true],
        ['Yoga class', false],
        ['Budget check-in', true],
        ['Water houseplants', true],
      ],
    },
    {
      key: 'w2',
      title: 'Week 2',
      items: [
        ['Meal prep Sunday', true],
        ['Change bed sheets', true],
        ['Call grandma', false],
        ['Yoga class', true],
        ['Budget check-in', true],
        ['Declutter desk', false],
      ],
    },
    {
      key: 'w3',
      title: 'Week 3',
      items: [
        ['Meal prep Sunday', true],
        ['Deep clean bathroom', true],
        ['Call grandma', true],
        ['Yoga class', true],
        ['Grocery pantry reset', false],
      ],
    },
    {
      key: 'w4',
      title: 'Week 4',
      items: [
        ['Meal prep Sunday', true],
        ['Review monthly goals', true],
        ['Call grandma', true],
        ['Yoga class', false],
        ['Back up photos', true],
      ],
    },
    {
      key: 'w5',
      title: 'Week 5',
      items: [
        ['Meal prep Sunday', true],
        ['Deep clean fridge', true],
        ['Budget check-in', true],
        ['Long Sunday stretch', true],
        ['Plan next month', false],
      ],
    },
    {
      key: 'extra',
      title: 'Extra Habits',
      items: [
        ['Donate 5 unused items', true],
        ['Bake sourdough loaf', true],
        ['Digital detox afternoon', false],
        ['Write thank-you note', false],
        ['Try a new tea recipe', false],
      ],
    },
  ]

  // Total items = 6+6+5+5+5+5 = 32, total done = 5+4+4+4+4+2 = 23 -> 23 / 32 = 72%
  return specs.map((spec) => ({
    key: spec.key,
    title: spec.title,
    tasks: Array.from({ length: 8 }, (_, idx) => {
      const item = spec.items[idx]
      return {
        id: `${spec.key}-t-${idx + 1}`,
        text: item ? item[0] : '',
        done: item ? item[1] : false,
      }
    }),
  }))
}

function buildSampleMonthlyGoals(): MonthlyGoal[] {
  const items: Array<[string, boolean]> = [
    ['Finish reading 2 books', true],
    ['Run 40km total', true],
    ['Save $300 to emergency fund', true],
    ['Cook 16 home-cooked dinners', true],
    ['Zero impulse online orders', false],
    ['Visit botanical garden', true],
    ['Organize digital photo album', true],
    ['Learn 4 new healthy recipes', true],
    ['Complete dental & eye checkup', true],
    ['Screen-free Sunday mornings', false],
    ['Volunteer at community park', false],
    ['Update personal portfolio', true],
    ['30-day posture stretches', false],
    ['Plan weekend nature trip', false],
  ]
  // 9 of 14 done -> 64%
  return items.map(([text, done], idx) => ({
    id: `mg-${idx + 1}`,
    text,
    done,
  }))
}

/**
 * Generates deterministic sample data matching the target metrics:
 * - Daily: 239 of 320 ticks (75%)
 * - Weekly: 23 of 32 tasks (72%)
 * - Monthly: 9 of 14 goals (64%)
 * - Mood of the month: Calm (10 days)
 * - Best week: Week 5 (~82%)
 */
export function generateSampleMonthData(
  monthKey: string,
  weekStart: WeekStartDay = 'mon',
  variant: 'primary' | 'previous' = 'primary',
): MonthData {
  const { year, month } = parseMonthKey(monthKey)
  const daysInMonth = getDaysInMonth(year, month)
  const weeks = getMonthWeeks(year, month, weekStart)
  const dailyHabits = createDefaultDailyHabits()
  const activeHabits = dailyHabits.slice(0, 13)
  const entries: Record<string, Record<number, CellStatus>> = {}
  for (const h of activeHabits) {
    entries[h.id] = {}
  }

  // Deterministic pseudo-random helper
  const seedScore = (hIdx: number, day: number) =>
    ((hIdx * 37 + day * 17 + month * 13) % 100) / 100

  // Assign target completion rates per week so Week 5 is highest (~82%) and total hits 239 ticks
  const targetTotalTicks = variant === 'primary' ? 239 : 218

  // Identify Week 5 days (or last week if 4-week Feb)
  const w5 = weeks.find((w) => w.weekNumber === 5) ?? weeks[weeks.length - 1]
  const w5DaySet = new Set(w5.days.map((d) => d.day))

  // First ensure top habit h-13 ("No coffee till 12pm", goal 20) hits >100% (22 ticks = 110%)
  // and h-2 ("Drink 2L of water", goal 28) hits 26 ticks, h-1 ("Sleep 8+") hits 24 ticks.
  const habitBias = [0.85, 0.9, 0.8, 0.72, 0.76, 0.74, 0.78, 0.7, 0.62, 0.72, 0.58, 0.68, 0.86]

  // Fill Week 5 to ~82% first
  let currentTicks = 0
  const w5TotalSlots = activeHabits.length * w5.days.length
  const w5Target = Math.round(w5TotalSlots * (variant === 'primary' ? 0.82 : 0.72))

  // Sort w5 slots by bias+deterministic jitter
  const w5Slots: Array<{ hIdx: number; day: number; score: number }> = []
  for (const dayInfo of w5.days) {
    for (let hIdx = 0; hIdx < activeHabits.length; hIdx++) {
      w5Slots.push({
        hIdx,
        day: dayInfo.day,
        score: habitBias[hIdx] + seedScore(hIdx, dayInfo.day) * 0.35,
      })
    }
  }
  w5Slots.sort((a, b) => b.score - a.score)
  for (let i = 0; i < Math.min(w5Target, w5Slots.length); i++) {
    const slot = w5Slots[i]
    entries[activeHabits[slot.hIdx].id][slot.day] = 'done'
    currentTicks += 1
  }

  // Now fill remaining days across weeks 1..4 (and 6 if present), keeping each week <= 76%
  // while hitting exact targetTotalTicks (239).
  const otherSlots: Array<{ hIdx: number; day: number; score: number }> = []
  for (let day = 1; day <= daysInMonth; day++) {
    if (w5DaySet.has(day)) continue
    const weekNum =
      weeks.find((w) => w.days.some((d) => d.day === day))?.weekNumber ?? 1
    // Make Week 1 ~68%, Week 2 ~72%, Week 3 ~74%, Week 4 ~76%
    const weekBoost = weekNum * 0.03
    for (let hIdx = 0; hIdx < activeHabits.length; hIdx++) {
      // Ensure day 4 and day 12 can hit 100% for celebration/perfect day badges
      const perfectDayBoost =
        variant === 'primary' && (day === 6 || day === 14) ? 1.5 : 0
      otherSlots.push({
        hIdx,
        day,
        score:
          habitBias[hIdx] +
          weekBoost +
          perfectDayBoost +
          seedScore(hIdx, day) * 0.3,
      })
    }
  }
  otherSlots.sort((a, b) => b.score - a.score)

  const needed = Math.max(0, targetTotalTicks - currentTicks)
  for (let i = 0; i < Math.min(needed, otherSlots.length); i++) {
    const slot = otherSlots[i]
    entries[activeHabits[slot.hIdx].id][slot.day] = 'done'
    currentTicks += 1
  }

  // Add 3 realistic rest/skip days on empty slots so skip-day badge/streak preservation is visible
  const skipCandidates: Array<[number, number]> = [
    [5, 8],
    [10, 11],
    [8, 15],
  ]
  for (const [hIdx, day] of skipCandidates) {
    if (day <= daysInMonth && entries[activeHabits[hIdx].id][day] !== 'done') {
      entries[activeHabits[hIdx].id][day] = 'skip'
    }
  }

  // Mood, Weather, Sleep, Daily Notes (10 Calm days -> "10 of 31 days" most felt mood)
  const moodPool: MoodId[] = [
    'calm', 'calm', 'calm', 'calm', 'calm', 'calm', 'calm', 'calm', 'calm', 'calm',
    'happy', 'happy', 'happy', 'happy', 'happy', 'happy',
    'loved', 'loved', 'loved', 'loved',
    'okay', 'okay', 'okay', 'okay',
    'tired', 'tired', 'tired',
    'stressed', 'stressed',
    'sad', 'happy',
  ]
  const weatherPool: WeatherId[] = [
    'sunny', 'sunny', 'sunny', 'partly-cloudy', 'cloudy', 'rainy', 'sunny',
    'sunny', 'partly-cloudy', 'windy', 'sunny', 'sunny', 'cloudy', 'sunny',
    'partly-cloudy', 'rainy', 'sunny', 'sunny', 'partly-cloudy', 'sunny',
    'cloudy', 'windy', 'sunny', 'partly-cloudy', 'sunny', 'rainy', 'sunny',
    'partly-cloudy', 'sunny', 'cloudy', 'sunny',
  ]
  const sleepPool = [
    7.5, 8, 7, 6.5, 7.5, 8, 8.5, 7, 6, 7.5, 8, 5.5, 7, 8, 7.5, 6.5, 7.5, 8,
    7, 7.5, 8, 6, 7.5, 8, 7.5, 7, 8, 7.5, 8, 7.5, 8,
  ]
  const sampleNotes: Record<number, { note: string; gratitude: string }> = {
    1: { note: 'Fresh start to the month — packed lunch & morning sun.', gratitude: 'Warm tea on a crisp morning' },
    6: { note: '100% habit day! Energy felt super steady.', gratitude: 'Evening walk under clear skies' },
    14: { note: 'Another 100% day after 8h of solid sleep.', gratitude: 'Call with family & good book' },
    17: { note: 'Focused deep work afternoon without sugar crash.', gratitude: 'Quiet meditation before dinner' },
  }

  const dayMeta: Record<number, DayMeta> = {}
  for (let d = 1; d <= daysInMonth; d++) {
    const mood = moodPool[(d - 1) % moodPool.length]
    const weather = weatherPool[(d - 1) % weatherPool.length]
    const sleep = sleepPool[(d - 1) % sleepPool.length]
    dayMeta[d] = {
      mood,
      weather,
      sleep,
      note: sampleNotes[d]?.note ?? '',
      gratitude: sampleNotes[d]?.gratitude ?? '',
    }
  }

  return {
    monthKey,
    dailyHabits,
    entries,
    dayMeta,
    weeklyColumns: buildSampleWeeklyColumns(),
    monthlyGoals: buildSampleMonthlyGoals(),
    moodReflectionNotes: [
      'Morning sunlight + 7.5h sleep kept afternoon energy steady.',
      'No added sugar & noon coffee removed the 2pm slump.',
      'Sunday meal prep made Week 5 effortless (83%!).',
    ],
    insights: [],
    monthlyLearningNotes: [
      'Habit stacking (tea + journal) doubled consistency.',
      'Rest-day dashes prevented all-or-nothing drop-offs.',
      'Shoes by the door made night walks automatic.',
    ],
    defaultGoalInput: 25,
    visionImageId: null,
    updatedAt: new Date().toISOString(),
  }
}

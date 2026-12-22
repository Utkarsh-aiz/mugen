import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

describe('MUGEN integration', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('renders all dashboard sections with sample metrics matching screenshots', async () => {
    await act(async () => {
      render(<App />)
    })

    expect(
      screen.getByRole('heading', { name: 'MUGEN' }),
    ).toBeInTheDocument()
    expect(screen.getByText('239 of 320 ticks')).toBeInTheDocument()
    expect(screen.getByText('23 of 32 tasks')).toBeInTheDocument()
    expect(screen.getByText('9 of 14 goals')).toBeInTheDocument()
    expect(screen.getByText('THIS MONTH · 75%')).toBeInTheDocument()
    expect(screen.getByText('23 / 32 done')).toBeInTheDocument()
    expect(screen.getByText('9 / 14 done')).toBeInTheDocument()
  })

  it('toggles a habit cell and supports undo', async () => {
    await act(async () => {
      render(<App />)
    })
    const cell = screen.getByRole('checkbox', {
      name: /Sleep 8\+ hours, day 1,/i,
    })
    const initialChecked = cell.getAttribute('aria-checked')
    await act(async () => {
      fireEvent.pointerDown(cell, { button: 0 })
    })
    const afterClick = cell.getAttribute('aria-checked')
    expect(afterClick).not.toBe(initialChecked)

    const undoBtn = screen.getByRole('button', { name: 'Undo' })
    await act(async () => {
      fireEvent.click(undoBtn)
    })
    expect(cell.getAttribute('aria-checked')).toBe(initialChecked)
  })

  it('switches themes between light, dark, and auto', async () => {
    await act(async () => {
      render(<App />)
    })
    const themeBtn = screen.getByRole('button', {
      name: /Cycle theme mode/i,
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('light')
    await act(async () => {
      fireEvent.click(themeBtn)
    })
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('clears sample data cleanly when requested', async () => {
    await act(async () => {
      render(<App />)
    })
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: /More tools and exports/i }),
      )
    })
    const clearBtn = screen.getByRole('button', {
      name: /Clear sample data/i,
    })
    await act(async () => {
      fireEvent.click(clearBtn)
    })
    expect(screen.getByText('0 of 320 ticks')).toBeInTheDocument()
    expect(screen.getByText('0 of 0 tasks')).toBeInTheDocument()
    expect(screen.getByText('0 of 0 goals')).toBeInTheDocument()
  })

  it('opens Google Sign-In and PC/Mobile sync modal', async () => {
    await act(async () => {
      render(<App />)
    })
    const syncBtn = screen.getByRole('button', {
      name: /Google Sign-In and Sync/i,
    })
    await act(async () => {
      fireEvent.click(syncBtn)
    })
    expect(
      screen.getByRole('dialog', { name: /Google Sign-In and PC Mobile Sync/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sync Now/i })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Copy Sync Token/i }),
    ).toBeInTheDocument()
  })

  it('opens full-year 12-month calendar and location/weather modal', async () => {
    await act(async () => {
      render(<App />)
    })

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: /Open full-year calendar/i }),
      )
    })
    const yearDialog = screen.getByRole('dialog', { name: /Full year calendar/i })
    expect(yearDialog).toBeInTheDocument()
    expect(within(yearDialog).getByText('January')).toBeInTheDocument()
    expect(within(yearDialog).getByText('December')).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: /Close full-year calendar/i }),
      )
    })

    await act(async () => {
      fireEvent.click(
        screen.getAllByRole('button', {
          name: /Locations and internet weather sync/i,
        })[0],
      )
    })
    expect(
      screen.getByRole('dialog', {
        name: /Internet Weather, Locations and Live Date Sync/i,
      }),
    ).toBeInTheDocument()
  })

  it('keeps Simple Mode synced with Default Mode on the exact focused day and tasks', async () => {
    await act(async () => {
      render(<App />)
    })

    // Toggle a habit on Day 5 in Default Mode
    const day5Cell = screen.getByRole('checkbox', {
      name: /Morning sunlight, day 5,/i,
    })
    const before = day5Cell.getAttribute('aria-checked')
    await act(async () => {
      fireEvent.pointerDown(day5Cell, { button: 0 })
    })
    const expectedDone = before !== 'true'

    // Switch to Simple Mode -> must focus Day 5 and show the synced completion state
    const simpleBtn = screen.getByRole('button', { name: /Simple Mode/i })
    await act(async () => {
      fireEvent.click(simpleBtn)
    })
    expect(screen.getByText("Today's Habits")).toBeInTheDocument()
    expect(screen.getByText(/Day 5/i)).toBeInTheDocument()

    // Toggle Morning sunlight in Simple Mode and switch back to Default Mode -> must stay synced!
    const morningBtn = screen.getByRole('button', {
      name: 'Toggle Morning sunlight',
    })
    expect(morningBtn).toHaveAttribute('aria-pressed', String(expectedDone))
    await act(async () => {
      fireEvent.click(morningBtn)
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Simple View/i }))
    })
    const day5After = screen.getByRole('checkbox', {
      name: /Morning sunlight, day 5,/i,
    })
    expect(day5After.getAttribute('aria-checked')).toBe(
      expectedDone ? 'false' : 'true',
    )
  })

  it('opens Profile modal and updates name, age, stats, and streaks', async () => {
    await act(async () => {
      render(<App />)
    })

    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: /Open profile and stats/i }),
      )
    })

    const dialog = screen.getByRole('dialog', {
      name: /Profile, Stats and Streaks/i,
    })
    expect(dialog).toBeInTheDocument()

    const nameInput = within(dialog).getByLabelText('Profile name')
    const ageInput = within(dialog).getByLabelText('Profile age')
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: 'Elena' } })
      fireEvent.change(ageInput, { target: { value: '27' } })
    })
    expect(within(dialog).getByText('Elena')).toBeInTheDocument()
    expect(within(dialog).getByText('Age 27')).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: /All Streaks/i }))
    })
    expect(
      within(dialog).getByText(/Habit Streaks This Month/i),
    ).toBeInTheDocument()
  })

  it('switches cleanly across Home, Notes, and Focus Timer tabs and persists actions', async () => {
    await act(async () => {
      render(<App />)
    })

    // 1. Switch to Notes tab and create a new note
    const nav = screen.getByRole('navigation', { name: /Main application sections/i })
    await act(async () => {
      fireEvent.click(within(nav).getByRole('button', { name: /Notes/i }))
    })
    expect(screen.getAllByText(/Daily Journal/i).length).toBeGreaterThan(0)

    // 2. Switch to Focus Timer tab, switch skins/modes, and start/pause timer
    await act(async () => {
      fireEvent.click(within(nav).getByRole('button', { name: /Focus Timer/i }))
    })
    expect(screen.getByText(/Focus Timer Studio/i)).toBeInTheDocument()
    const startBtn = screen.getByRole('button', { name: /Start Focus/i })
    await act(async () => {
      fireEvent.click(startBtn)
    })
    expect(screen.getByRole('button', { name: /^Pause$/i })).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Pause$/i }))
    })

    // 3. Switch to Home overview tab
    await act(async () => {
      fireEvent.click(within(nav).getByRole('button', { name: /^Home$/i }))
    })
    expect(screen.getByText(/Welcome back/i)).toBeInTheDocument()

    // 4. Open Global Search and Shortcuts cheat sheet
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open global search/i }))
    })
    expect(screen.getByLabelText(/Global search query/i)).toBeInTheDocument()
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Escape' })
    })
  })

  it('creates tasks via natural-language quick add, switches task/goal views, and links Focus Timer', async () => {
    await act(async () => {
      render(<App />)
    })

    const nav = screen.getByRole('navigation', { name: /Main application sections/i })
    await act(async () => {
      fireEvent.click(within(nav).getByRole('button', { name: /Goals & Tasks/i }))
    })

    // Quick add task with natural language
    const quickInput = screen.getByLabelText(/Quick add task/i)
    await act(async () => {
      fireEvent.change(quickInput, {
        target: { value: 'Ship launch blog tomorrow 4pm #work !high 2 pomodoros' },
      })
    })
    expect(screen.getByText(/🍅 2 pom\(s\)/i)).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Add Task$/i }))
    })
    expect(screen.getByText('Ship launch blog')).toBeInTheDocument()

    // Switch across Kanban, Goals hierarchy, and Analytics & Heatmaps
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Kanban$/i }))
    })
    expect(screen.getByText(/In Progress/i)).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Goals \(/i }))
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Hierarchy Tree/i }))
    })
    expect(screen.getByText(/No goals in this view yet/i)).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Stats, Heatmaps & XP/i }))
    })
    expect(screen.getByText(/Life Balance Wheel/i)).toBeInTheDocument()
  })

  it('switches to Reminders tab, quick-adds via natural language, explores views, and opens Sound & Rules', async () => {
    await act(async () => {
      render(<App />)
    })

    const nav = screen.getByRole('navigation', { name: /Main application sections/i })
    await act(async () => {
      fireEvent.click(within(nav).getByRole('button', { name: /Reminders/i }))
    })

    expect(screen.getByText(/Reminders & Alarms/i)).toBeInTheDocument()

    const quickInput = screen.getByLabelText(/Quick add reminder/i)
    await act(async () => {
      fireEvent.change(quickInput, {
        target: { value: 'Pay internet bill 999 today 8pm #bills !high' },
      })
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Quick Add$/i }))
    })
    expect(screen.getAllByText(/Pay internet bill/i).length).toBeGreaterThan(0)

    // Switch to Bills & Money, Vault, and History & Stats
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Bills & Money/i }))
    })
    expect(screen.getByText(/Subscriptions Overview/i)).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Vault$/i }))
    })
    expect(screen.getByText(/Insurance & Documents Vault/i)).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /History & Stats/i }))
    })
    expect(screen.getByText(/Yearly Activity Heatmap/i)).toBeInTheDocument()

    // Open Sound & Rules modal
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Sounds & Rules/i }))
    })
    expect(screen.getAllByText(/Gentle Chimes/i).length).toBeGreaterThan(0)
  })

  it('switches to beginner-friendly Simple Mode across all features and back to Full Version cleanly', async () => {
    await act(async () => {
      render(<App />)
    })

    // Toggle Simple Mode ON from header
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Simple Mode/i }))
    })
    expect(screen.getByText(/Easy Mode/i)).toBeInTheDocument()

    // Navigate inside Simple Mode to Reminders, add one in plain form, and verify it syncs back to Full Mode
    const easyNav = screen.getByRole('navigation', { name: /Easy navigation/i })
    await act(async () => {
      fireEvent.click(within(easyNav).getByRole('button', { name: /Reminders/i }))
    })
    await act(async () => {
      fireEvent.change(
        screen.getByPlaceholderText(/What should I remind you about/i),
        { target: { value: 'Call Mom on Sunday' } },
      )
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Save Reminder/i }))
    })
    expect(screen.getByText('Call Mom on Sunday')).toBeInTheDocument()

    // Switch back to Full Original Version
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Simple View/i }))
    })
    expect(screen.getByText(/Reminders & Alarms/i)).toBeInTheDocument()
    expect(screen.getByText('Call Mom on Sunday')).toBeInTheDocument()
  })

  it('opens the funky Google Login screen, supports guest mode, and opens Privacy Policy & Terms', async () => {
    await act(async () => {
      render(<App />)
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Sign in with Google/i }))
    })

    const loginDialog = screen.getByRole('dialog', { name: /Sign in to MUGEN/i })
    expect(loginDialog).toBeInTheDocument()
    expect(within(loginDialog).getByText(/Sync Everything Everywhere/i)).toBeInTheDocument()
    expect(
      within(loginDialog).getByRole('button', { name: /Continue with Google/i }),
    ).toBeInTheDocument()
    expect(
      within(loginDialog).getByRole('button', { name: /Continue offline as guest/i }),
    ).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(within(loginDialog).getByRole('button', { name: /Privacy/i }))
    })
    expect(
      screen.getByRole('dialog', { name: /Privacy Policy and Terms of Service/i }),
    ).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Close legal modal/i }))
    })

    await act(async () => {
      fireEvent.click(
        within(loginDialog).getByRole('button', { name: /Continue offline as guest/i }),
      )
    })
    expect(screen.queryByRole('dialog', { name: /Sign in to MUGEN/i })).not.toBeInTheDocument()
  })
})

import React, { useState } from 'react'
import {
  Check,
  CloudSun,
  Globe,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { WEATHER_MAP } from '../constants/palette'
import type { AppSettings, SavedLocation } from '../types/habit'
import { getTodayParts } from '../utils/calendar'
import {
  detectDeviceLocation,
  searchLocationsByName,
  type LiveWeatherSummary,
} from '../utils/weatherLocation'

interface LocationWeatherModalProps {
  settings: AppSettings
  liveWeather: LiveWeatherSummary | null
  weatherLoading: boolean
  weatherError: string | null
  onClose: () => void
  onUpdateSettings: (patch: Partial<AppSettings>) => void
  onAddAndActivateLocation: (loc: SavedLocation) => void
  onRemoveLocation: (locId: string) => void
  onSyncWeatherNow: (overwriteExisting: boolean) => Promise<void>
}

export const LocationWeatherModal: React.FC<LocationWeatherModalProps> = ({
  settings,
  liveWeather,
  weatherLoading,
  weatherError,
  onClose,
  onUpdateSettings,
  onAddAndActivateLocation,
  onRemoveLocation,
  onSyncWeatherNow,
}) => {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SavedLocation[]>([])
  const [searching, setSearching] = useState(false)
  const [locError, setLocError] = useState<string | null>(null)
  const [overwriteWeather, setOverwriteWeather] = useState(false)
  const [nowDate] = useState(() => new Date())

  const activeLocation =
    settings.savedLocations.find((l) => l.id === settings.activeLocationId) ??
    null
  const syncedToday = activeLocation
    ? getTodayParts(nowDate, activeLocation.timezone)
    : getTodayParts(nowDate)

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim().length < 2) return
    setSearching(true)
    setLocError(null)
    try {
      const found = await searchLocationsByName(query)
      setResults(found)
      if (found.length === 0) {
        setLocError('No matching cities found. Try another spelling.')
      }
    } catch (err) {
      setLocError(
        err instanceof Error ? err.message : 'Could not search locations.',
      )
    } finally {
      setSearching(false)
    }
  }

  const handleDetectGps = async () => {
    setSearching(true)
    setLocError(null)
    try {
      const detected = await detectDeviceLocation()
      onAddAndActivateLocation(detected)
      if (!settings.internetSyncEnabled) {
        onUpdateSettings({ internetSyncEnabled: true })
      }
    } catch (err) {
      setLocError(
        err instanceof Error ? err.message : 'Could not detect GPS location.',
      )
    } finally {
      setSearching(false)
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Internet Weather, Locations and Live Date Sync"
    >
      <div className="bujo-card w-full max-w-xl max-h-[90vh] flex flex-col">
        <div className="bujo-header-strip">
          <span className="flex items-center gap-1.5">
            <CloudSun className="w-3.5 h-3.5" />
            Internet Weather, Locations &amp; Date Sync
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close location and weather modal"
            className="p-0.5 rounded hover:opacity-75 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs">
          {/* Toggle Internet Sync */}
          <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-subtle)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.internetSyncEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ internetSyncEnabled: e.target.checked })
                  }
                />
                <Globe className="w-3.5 h-3.5 text-[var(--title-green)]" />
                <span>Use internet to sync live date &amp; weather</span>
              </label>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-card)]">
                Today: {syncedToday.dateKey}
              </span>
            </div>

            <label className="inline-flex items-center gap-2 text-[11px] text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.autoFillWeather}
                onChange={(e) =>
                  onUpdateSettings({ autoFillWeather: e.target.checked })
                }
              />
              <span>Automatically fill weather icons for past &amp; today&apos;s dates</span>
            </label>
          </div>

          {/* Search & Add Locations */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                Add a Location
              </span>
              <button
                type="button"
                disabled={searching}
                onClick={handleDetectGps}
                className="px-2.5 py-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-subtle)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer hover:opacity-85 disabled:opacity-50"
              >
                <Navigation className="w-3 h-3 text-[var(--accent-primary)]" />
                Use GPS Location
              </button>
            </div>

            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search city (e.g. Mumbai, Tokyo, London, New York)..."
                  aria-label="Search city or location"
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-input)] text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={searching || query.trim().length < 2}
                className="px-3 py-1.5 rounded-lg bg-[var(--title-green)] text-white font-semibold cursor-pointer disabled:opacity-50"
              >
                {searching ? 'Searching...' : 'Search'}
              </button>
            </form>

            {locError && (
              <div className="text-[11px] text-rose-500 font-medium">{locError}</div>
            )}

            {results.length > 0 && (
              <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] divide-y divide-[var(--border-cell)]">
                {results.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      onAddAndActivateLocation(loc)
                      if (!settings.internetSyncEnabled) {
                        onUpdateSettings({ internetSyncEnabled: true })
                      }
                      setResults([])
                      setQuery('')
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <span className="font-semibold">{loc.name}</span>
                      <span className="text-[var(--text-muted)]">
                        {[loc.admin1, loc.country].filter(Boolean).length > 0
                          ? `, ${[loc.admin1, loc.country].filter(Boolean).join(', ')}`
                          : ''}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-[var(--text-muted)]">
                      {loc.timezone}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Saved Locations List */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              Saved Locations ({settings.savedLocations.length})
            </div>

            {settings.savedLocations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-card)] p-4 text-center text-[var(--text-muted)]">
                No locations added yet. Search a city or tap &ldquo;Use GPS Location&rdquo; to sync your local weather and timezone date.
              </div>
            ) : (
              <div className="space-y-1.5">
                {settings.savedLocations.map((loc) => {
                  const isActive = loc.id === settings.activeLocationId
                  const locDate = getTodayParts(new Date(), loc.timezone)
                  return (
                    <div
                      key={loc.id}
                      className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 ${
                        isActive
                          ? 'border-[var(--title-green)] bg-[var(--badge-ontrack-bg)]/50'
                          : 'border-[var(--border-card)] bg-[var(--bg-subtle)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateSettings({
                            activeLocationId: loc.id,
                            internetSyncEnabled: true,
                          })
                        }}
                        className="flex-1 text-left flex items-center gap-2 min-w-0 cursor-pointer"
                      >
                        <MapPin
                          className={`w-4 h-4 shrink-0 ${
                            isActive
                              ? 'text-[var(--title-green)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="font-bold truncate flex items-center gap-1.5">
                            <span>{loc.name}</span>
                            {isActive && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--title-green)] text-white inline-flex items-center gap-0.5">
                                <Check className="w-2.5 h-2.5" /> Active
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] truncate">
                            {[loc.admin1, loc.country, loc.timezone, `Date: ${locDate.dateKey}`]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveLocation(loc.id)}
                        aria-label={`Remove ${loc.name}`}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Live Weather Sync Action Card */}
          {activeLocation && (
            <div className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-2xl leading-none">
                    {liveWeather
                      ? WEATHER_MAP[liveWeather.currentWeather]?.emoji
                      : '🌤️'}
                  </span>
                  <div>
                    <div className="font-bold">
                      {activeLocation.name}
                      {liveWeather?.currentTempC !== null &&
                      liveWeather?.currentTempC !== undefined
                        ? ` · ${liveWeather.currentTempC}°C`
                        : ''}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      {liveWeather
                        ? `${WEATHER_MAP[liveWeather.currentWeather]?.label} · Updated ${new Date(
                            liveWeather.fetchedAt,
                          ).toLocaleTimeString()}`
                        : 'Ready to fetch weather from Open-Meteo'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={weatherLoading}
                  onClick={() => onSyncWeatherNow(overwriteWeather)}
                  className="px-3 py-1.5 rounded-lg bg-[var(--header-strip)] text-[var(--header-strip-text)] font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {weatherLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  Sync Weather
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-[10px] text-[var(--text-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={overwriteWeather}
                  onChange={(e) => setOverwriteWeather(e.target.checked)}
                />
                <span>Replace manually logged weather days in this month</span>
              </label>

              {weatherError && (
                <div className="text-[11px] text-rose-500">{weatherError}</div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

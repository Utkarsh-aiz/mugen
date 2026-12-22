import type { SavedLocation, WeatherId } from '../types/habit'
import { getDaysInMonth, getTodayParts } from './calendar'

export interface LiveWeatherSummary {
  locationId: string
  locationName: string
  currentTempC: number | null
  currentWeather: WeatherId
  timezone: string
  fetchedAt: string
  dailyWeatherMap: Record<number, WeatherId>
}

export function mapWmoCodeToWeatherId(
  code: number,
  windSpeedKmh = 0,
): WeatherId {
  if (code === 95 || code === 96 || code === 99) return 'stormy'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snowy'
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rainy'
  if (windSpeedKmh >= 35 && code <= 3) return 'windy'
  if (code === 3 || code === 45 || code === 48) return 'cloudy'
  if (code === 1 || code === 2) return 'partly-cloudy'
  return 'sunny'
}

export async function searchLocationsByName(
  query: string,
): Promise<SavedLocation[]> {
  const trimmed = query.trim()
  if (trimmed.length < 2) return []

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed,
  )}&count=6&language=en&format=json`
  const res = await fetch(url)
  if (!res.ok) {
    throw new Error(`Location search failed (${res.status})`)
  }
  const data = (await res.json()) as {
    results?: Array<{
      id?: number
      name: string
      admin1?: string
      country?: string
      latitude: number
      longitude: number
      timezone?: string
    }>
  }

  return (data.results ?? []).map((item, idx) => ({
    id: `loc-${item.id ?? `${item.latitude}-${item.longitude}-${idx}`}`,
    name: item.name,
    admin1: item.admin1,
    country: item.country,
    latitude: item.latitude,
    longitude: item.longitude,
    timezone: item.timezone || 'UTC',
  }))
}

export async function detectDeviceLocation(): Promise<SavedLocation> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Geolocation is not supported on this device.')
  }

  const coords = await new Promise<{ latitude: number; longitude: number }>(
    (resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          }),
        (err) => reject(new Error(err.message || 'Location permission denied.')),
        { enableHighAccuracy: false, timeout: 10000 },
      )
    },
  )

  // Resolve timezone via Open-Meteo and friendly city name via BigDataCloud (best-effort)
  const tzRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${coords.latitude}&longitude=${coords.longitude}&current=weather_code&timezone=auto`,
  )
  let timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  if (tzRes.ok) {
    const tzJson = (await tzRes.json()) as { timezone?: string }
    if (tzJson.timezone) timezone = tzJson.timezone
  }

  let cityName = timezone.split('/').pop()?.replace(/_/g, ' ') || 'Current Location'
  let country: string | undefined
  let admin1: string | undefined

  try {
    const revRes = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.latitude}&longitude=${coords.longitude}&localityLanguage=en`,
    )
    if (revRes.ok) {
      const revJson = (await revRes.json()) as {
        city?: string
        locality?: string
        principalSubdivision?: string
        countryName?: string
      }
      cityName = revJson.city || revJson.locality || cityName
      admin1 = revJson.principalSubdivision || undefined
      country = revJson.countryName || undefined
    }
  } catch {
    // Keep timezone fallback name
  }

  return {
    id: `loc-gps-${Date.now()}`,
    name: cityName,
    admin1,
    country,
    latitude: Math.round(coords.latitude * 10000) / 10000,
    longitude: Math.round(coords.longitude * 10000) / 10000,
    timezone,
  }
}

export async function fetchWeatherForLocationMonth(
  location: SavedLocation,
  year: number,
  month: number,
): Promise<LiveWeatherSummary> {
  const daysInMonth = getDaysInMonth(year, month)
  const locToday = getTodayParts(new Date(), location.timezone)
  const mm = String(month).padStart(2, '0')
  const startDate = `${year}-${mm}-01`
  const maxDay =
    year === locToday.year && month === locToday.month
      ? locToday.day
      : year < locToday.year || (year === locToday.year && month < locToday.month)
        ? daysInMonth
        : 0

  // 1. Fetch current live weather + recent 31 days from Forecast API
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,wind_speed_10m_max&past_days=31&forecast_days=1&timezone=${encodeURIComponent(
    location.timezone || 'auto',
  )}`

  const forecastRes = await fetch(forecastUrl)
  if (!forecastRes.ok) {
    throw new Error(`Weather API error (${forecastRes.status})`)
  }
  const forecastJson = (await forecastRes.json()) as {
    timezone?: string
    current?: {
      temperature_2m?: number
      weather_code?: number
      wind_speed_10m?: number
    }
    daily?: {
      time?: string[]
      weather_code?: number[]
      wind_speed_10m_max?: number[]
    }
  }

  const resolvedTz = forecastJson.timezone || location.timezone || 'UTC'
  const currentTempC =
    typeof forecastJson.current?.temperature_2m === 'number'
      ? Math.round(forecastJson.current.temperature_2m)
      : null
  const currentWeather = mapWmoCodeToWeatherId(
    forecastJson.current?.weather_code ?? 0,
    forecastJson.current?.wind_speed_10m ?? 0,
  )

  const dailyWeatherMap: Record<number, WeatherId> = {}
  const targetPrefix = `${year}-${mm}-`

  const applyDailySeries = (
    times: string[] = [],
    codes: number[] = [],
    winds: number[] = [],
  ) => {
    times.forEach((dateStr, idx) => {
      if (!dateStr.startsWith(targetPrefix)) return
      const dayNum = Number(dateStr.slice(8, 10))
      if (dayNum >= 1 && dayNum <= maxDay) {
        dailyWeatherMap[dayNum] = mapWmoCodeToWeatherId(
          codes[idx] ?? 0,
          winds[idx] ?? 0,
        )
      }
    })
  }

  applyDailySeries(
    forecastJson.daily?.time,
    forecastJson.daily?.weather_code,
    forecastJson.daily?.wind_speed_10m_max,
  )

  // If viewing an older past month with missing days, query Open-Meteo Archive API
  if (maxDay > 0 && Object.keys(dailyWeatherMap).length < maxDay) {
    const endDate = `${year}-${mm}-${String(maxDay).padStart(2, '0')}`
    try {
      const archiveUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${location.latitude}&longitude=${location.longitude}&start_date=${startDate}&end_date=${endDate}&daily=weather_code,wind_speed_10m_max&timezone=${encodeURIComponent(
        resolvedTz,
      )}`
      const archRes = await fetch(archiveUrl)
      if (archRes.ok) {
        const archJson = (await archRes.json()) as {
          daily?: {
            time?: string[]
            weather_code?: number[]
            wind_speed_10m_max?: number[]
          }
        }
        applyDailySeries(
          archJson.daily?.time,
          archJson.daily?.weather_code,
          archJson.daily?.wind_speed_10m_max,
        )
      }
    } catch {
      // Forecast series already applied best-effort
    }
  }

  return {
    locationId: location.id,
    locationName: location.name,
    currentTempC,
    currentWeather,
    timezone: resolvedTz,
    fetchedAt: new Date().toISOString(),
    dailyWeatherMap,
  }
}

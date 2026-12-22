import { describe, expect, it } from 'vitest'
import { mapWmoCodeToWeatherId } from './weatherLocation'

describe('weather code mapping', () => {
  it('maps Open-Meteo WMO codes to app weather IDs', () => {
    expect(mapWmoCodeToWeatherId(0)).toBe('sunny')
    expect(mapWmoCodeToWeatherId(2)).toBe('partly-cloudy')
    expect(mapWmoCodeToWeatherId(3)).toBe('cloudy')
    expect(mapWmoCodeToWeatherId(61)).toBe('rainy')
    expect(mapWmoCodeToWeatherId(73)).toBe('snowy')
    expect(mapWmoCodeToWeatherId(95)).toBe('stormy')
    expect(mapWmoCodeToWeatherId(1, 40)).toBe('windy')
  })
})

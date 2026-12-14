import { describe, expect, it } from 'vitest'
import {
  dateToAdminValue,
  formatAdminDateValue,
  formatMonth,
  monthRangeLabel,
  parseAdminDate,
  parseAdminDateInput,
  projectRangeLabel,
  yearRangeLabel,
} from '../src/components/admin/lib/format'

describe('admin date fields', () => {
  it('converts between stored values and slash-formatted labels', () => {
    expect(formatAdminDateValue('2024-03', 'month')).toBe('2024/03')
    expect(formatAdminDateValue('2024-03-15', 'day')).toBe('2024/03/15')
    expect(formatAdminDateValue(2024, 'year')).toBe('2024')
    expect(formatAdminDateValue('', 'month')).toBe('')

    const parsed = parseAdminDate('2024-03', 'month')
    expect(parsed).not.toBeNull()
    expect(dateToAdminValue(parsed!, 'month')).toBe('2024-03')
    expect(dateToAdminValue(parseAdminDate('2024-03-15', 'day')!, 'day')).toBe('2024-03-15')
    expect(dateToAdminValue(parseAdminDate(2024, 'year')!, 'year')).toBe('2024')
  })

  it('parses stored, slash-formatted and legacy labels and rejects impossible dates', () => {
    expect(dateToAdminValue(parseAdminDateInput('2024/03', 'month')!, 'month')).toBe('2024-03')
    expect(dateToAdminValue(parseAdminDateInput('2024/03/15', 'day')!, 'day')).toBe('2024-03-15')
    expect(dateToAdminValue(parseAdminDateInput('marzo de 2024', 'month')!, 'month')).toBe('2024-03')
    expect(dateToAdminValue(parseAdminDateInput('15 mar 2024', 'day')!, 'day')).toBe('2024-03-15')
    expect(dateToAdminValue(parseAdminDateInput('2024', 'year')!, 'year')).toBe('2024')
    expect(parseAdminDate('2024-02-31', 'day')).toBeNull()
    expect(parseAdminDate('2024-13', 'month')).toBeNull()
    expect(parseAdminDateInput('2024/02/31', 'day')).toBeNull()
    expect(parseAdminDateInput('2024/13', 'month')).toBeNull()
    expect(parseAdminDateInput('no es una fecha', 'month')).toBeNull()
  })

  it('keeps date range representations consistent', () => {
    expect(formatMonth('2024-03')).toBe('mar 2024')
    expect(monthRangeLabel('2024-03', null)).toBe('mar 2024 — actualidad')
    expect(monthRangeLabel('2024-03', '2024-08')).toBe('mar 2024 — ago 2024')
    expect(yearRangeLabel(2018, null)).toBe('2018 — en curso')
    expect(yearRangeLabel(2018, 2023)).toBe('2018 — 2023')
    expect(projectRangeLabel('2024-01', '2024-12')).toBe('2024')
    expect(projectRangeLabel('2024-03', '2024-08')).toBe('mar 2024 — ago 2024')
    expect(projectRangeLabel('2024-03', null)).toBe('mar 2024 — actualidad')
  })
})

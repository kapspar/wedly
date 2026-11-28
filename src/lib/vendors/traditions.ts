export const weddingTraditions = [
  ['tamil-hindu', 'Tamil Hindu'],
  ['tamil-catholic', 'Tamil Catholic'],
  ['tamil-christian', 'Tamil Christian (other denominations)'],
  ['tamil-muslim', 'Tamil Muslim'],
  ['punjabi-sikh', 'Punjabi Sikh'],
  ['gujarati-hindu', 'Gujarati Hindu'],
  ['bengali-hindu', 'Bengali Hindu'],
  ['south-asian-muslim', 'South Asian Muslim'],
  ['east-asian-tea-ceremony', 'East Asian tea ceremony'],
  ['filipino-catholic', 'Filipino Catholic'],
  ['caribbean-weddings', 'Caribbean weddings'],
  ['west-african-traditional', 'West African traditional'],
  ['jewish', 'Jewish'],
  ['interfaith', 'Interfaith'],
] as const

export const directoryTraditions = weddingTraditions.map(([key, label]) => [
  key, key === 'tamil-christian' ? 'Tamil Christian' : label,
] as const)

export function traditionFilter(value: unknown) {
  if (value === 'hindu') return 'tamil-hindu'
  if (value === 'christian') return 'tamil-christian'
  return weddingTraditions.find(([key]) => key === value)?.[0]
}

export function matchingTraditions(tradition: NonNullable<ReturnType<typeof traditionFilter>>) {
  return tradition === 'tamil-christian' ? [tradition, 'tamil-catholic'] : [tradition]
}

export function canonicalTraditionHref(path: string, filters: Record<string, unknown>) {
  const tradition = traditionFilter(filters.tradition)
  if (tradition && tradition !== filters.tradition) {
    return directoryHref(path, { ...filters, tradition })
  }
}

export function selectedTraditions(values: readonly string[]) {
  return weddingTraditions.filter(([key]) => values.includes(key))
}

export function directoryHref(path: string, filters: Record<string, unknown>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    const entry = key === 'tradition' ? traditionFilter(value) : value
    if (typeof entry === 'string' && entry) query.set(key, entry)
    if (Array.isArray(entry)) {
      for (const item of entry) {
        if (typeof item === 'string') query.append(key, item)
      }
    }
  }
  return query.size ? `${path}?${query}` : path
}

export function directoryPattern(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return undefined
  return `%${value.trim().slice(0, 120).replace(/[\\%_]/g, '\\$&')}%`
}

export function directorySearch(value: unknown) {
  const pattern = directoryPattern(value)
  if (!pattern) return undefined
  const argument = JSON.stringify(pattern)
  return ['name', 'description', 'city'].map(field => `${field}.ilike.${argument}`).join(',')
}

export const vendorsPerPage = 24

export function requestedDirectoryPage(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return 1
  const page = Number(value)
  return Number.isSafeInteger(page) ? Math.min(page, Math.floor(2_147_483_647 / vendorsPerPage)) : 1
}

export function directoryPageCount(total: number) {
  return Math.max(1, Math.ceil(total / vendorsPerPage))
}

export function directoryRange(page: number) {
  const start = (page - 1) * vendorsPerPage
  return { start, end: start + vendorsPerPage - 1 }
}

export function codePointCount(value: string) {
  return Array.from(value).length
}

export function formatCharacterCount(value: number) {
  return value.toLocaleString('ko-KR')
}

/** Consume a search_jump target if it matches the expected FTS type. */
export function consumeSearchJump(expectedType) {
  try {
    const raw = sessionStorage.getItem('search_jump')
    if (!raw) return null
    const jump = JSON.parse(raw)
    if (jump.type !== expectedType) return null
    sessionStorage.removeItem('search_jump')
    return jump
  } catch {
    return null
  }
}
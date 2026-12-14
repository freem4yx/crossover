/**
 * Токенайзер формул: разбивает строку на числа, имена, операторы и скобки.
 * Никакого eval — только белый список символов ниже.
 */
export type Token =
  | { type: 'number'; value: number; pos: number }
  | { type: 'ident'; name: string; pos: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^'; pos: number }
  | { type: 'lparen'; pos: number }
  | { type: 'rparen'; pos: number }

export class TokenizeError extends Error {
  pos: number

  constructor(message: string, pos: number) {
    super(message)
    this.name = 'TokenizeError'
    this.pos = pos
  }
}

const isDigit = (ch: string | undefined): boolean =>
  ch !== undefined && ch >= '0' && ch <= '9'

const isLetter = (ch: string | undefined): boolean =>
  ch !== undefined &&
  ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z'))

/** Приводим «красивые» юникод-символы из вставки к ASCI-операторам. */
function normalizeOperator(ch: string): string {
  switch (ch) {
    case '−':
    case '–':
    case '—':
      return '-'
    case '·':
    case '×':
      return '*'
    case '÷':
      return '/'
    default:
      return ch
  }
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  let i = 0

  while (i < source.length) {
    const ch = source[i]

    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i += 1
      continue
    }

    // Число: 12, 3.5, .5, 1e-3 (но «2e» без цифры — это 2 * e).
    if (isDigit(ch) || (ch === '.' && isDigit(source[i + 1]))) {
      const start = i
      while (isDigit(source[i])) i += 1
      if (source[i] === '.') {
        i += 1
        while (isDigit(source[i])) i += 1
      }
      if (source[i] === 'e' || source[i] === 'E') {
        let j = i + 1
        if (source[j] === '+' || source[j] === '-') j += 1
        if (isDigit(source[j])) {
          while (isDigit(source[j])) j += 1
          i = j
        }
      }
      tokens.push({ type: 'number', value: Number(source.slice(start, i)), pos: start })
      continue
    }

    if (isLetter(ch)) {
      const start = i
      while (isLetter(source[i])) i += 1
      tokens.push({ type: 'ident', name: source.slice(start, i).toLowerCase(), pos: start })
      continue
    }

    if (ch === 'π' || ch === 'Π') {
      tokens.push({ type: 'ident', name: 'pi', pos: i })
      i += 1
      continue
    }

    const op = normalizeOperator(ch)
    if (op === '+' || op === '-' || op === '*' || op === '/' || op === '^') {
      tokens.push({ type: 'op', value: op, pos: i })
      i += 1
      continue
    }

    if (ch === '(' || ch === ')') {
      tokens.push({ type: ch === '(' ? 'lparen' : 'rparen', pos: i })
      i += 1
      continue
    }

    throw new TokenizeError(`Unknown character "${ch}"`, i)
  }

  return tokens
}

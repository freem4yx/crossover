/**
 * Рекурсивный спуск по грамматике:
 *   expression := term (('+' | '-') term)*
 *   term       := unary (('*' | '/') unary | implicit-unary)*
 *   unary      := ('+' | '-') unary | power
 *   power      := primary ('^' unary)?
 *   primary    := number | ident '(' expr ')' | ident | '(' expression ')'
 *
 * `^` право-ассоциативен, поэтому -x^2 = -(x^2), а 2^-3 = 1/8.
 * Неявное умножение: 2x, 3sin(x), (x+1)(x-1), x(x+1).
 * На выходе — замыкание (x) => number; eval/new Function не используются.
 */
import { CONSTANTS, CONSTANT_LIST, FUNCTION_LIST, FUNCTIONS } from './functions'
import type { Token } from './tokenizer'
import { tokenize } from './tokenizer'

export type Expr = (x: number) => number

export class ParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ParseError'
  }
}

const constant = (value: number): Expr => () => value
const variable = (): Expr => (x) => x
const negate = (inner: Expr): Expr => (x) => -inner(x)
const add = (left: Expr, right: Expr): Expr => (x) => left(x) + right(x)
const subtract = (left: Expr, right: Expr): Expr => (x) => left(x) - right(x)
const multiply = (left: Expr, right: Expr): Expr => (x) => left(x) * right(x)
const divide = (left: Expr, right: Expr): Expr => (x) => left(x) / right(x)
const power = (base: Expr, exponent: Expr): Expr => (x) => Math.pow(base(x), exponent(x))

const startsValue = (token: Token): boolean =>
  token.type === 'number' || token.type === 'ident' || token.type === 'lparen'

function describe(token: Token): string {
  switch (token.type) {
    case 'number':
      return String(token.value)
    case 'ident':
      return token.name
    case 'op':
      return token.value
    case 'lparen':
      return '('
    case 'rparen':
      return ')'
    default:
      return '?'
  }
}

class Parser {
  tokens: Token[]
  index: number

  constructor(tokens: Token[]) {
    this.tokens = tokens
    this.index = 0
  }

  peek(): Token | undefined {
    return this.index < this.tokens.length ? this.tokens[this.index] : undefined
  }

  advance(): Token | undefined {
    const token = this.peek()
    if (token) this.index += 1
    return token
  }

  parseFormula(): Expr {
    if (this.tokens.length === 0) throw new ParseError('Empty formula')

    const expr = this.parseExpression()
    const rest = this.peek()
    if (rest) {
      if (rest.type === 'rparen') throw new ParseError('Unexpected ")"')
      throw new ParseError(`Unexpected character "${describe(rest)}"`)
    }
    return expr
  }

  parseExpression(): Expr {
    let left = this.parseTerm()
    for (;;) {
      const token = this.peek()
      if (token && token.type === 'op' && (token.value === '+' || token.value === '-')) {
        this.advance()
        const right = this.parseTerm()
        left = token.value === '+' ? add(left, right) : subtract(left, right)
        continue
      }
      return left
    }
  }

  parseTerm(): Expr {
    let left = this.parseUnary()
    for (;;) {
      const token = this.peek()
      if (token && token.type === 'op' && (token.value === '*' || token.value === '/')) {
        this.advance()
        const right = this.parseUnary()
        left = token.value === '*' ? multiply(left, right) : divide(left, right)
        continue
      }
      if (token && startsValue(token)) {
        // Неявное умножение: 2x, 3sin(x), (x+1)(x-1).
        const right = this.parseUnary()
        left = multiply(left, right)
        continue
      }
      return left
    }
  }

  parseUnary(): Expr {
    const token = this.peek()
    if (token && token.type === 'op' && (token.value === '-' || token.value === '+')) {
      this.advance()
      const inner = this.parseUnary()
      return token.value === '-' ? negate(inner) : inner
    }
    return this.parsePower()
  }

  parsePower(): Expr {
    const base = this.parsePrimary()
    const token = this.peek()
    if (token && token.type === 'op' && token.value === '^') {
      this.advance()
      const exponent = this.parseUnary()
      return power(base, exponent)
    }
    return base
  }

  parsePrimary(): Expr {
    const token = this.advance()
    if (!token) throw new ParseError('Formula ends unexpectedly')

    if (token.type === 'number') return constant(token.value)

    if (token.type === 'lparen') {
      const inner = this.parseExpression()
      const closing = this.advance()
      if (!closing || closing.type !== 'rparen') throw new ParseError('Missing ")"')
      return inner
    }

    if (token.type === 'ident') return this.parseIdentifier(token.name)

    if (token.type === 'rparen') throw new ParseError('Unexpected ")"')
    throw new ParseError(`Unexpected operator "${token.value}"`)
  }

  parseIdentifier(name: string): Expr {
    const fn = FUNCTIONS[name]
    if (fn) {
      const opening = this.advance()
      if (!opening || opening.type !== 'lparen') {
        throw new ParseError(`Expected "(" after "${name}"`)
      }
      const start = this.peek()
      if (!start) throw new ParseError('Missing ")"')
      if (start.type === 'rparen') {
        this.advance()
        throw new ParseError(`Missing argument for "${name}"`)
      }
      const argument = this.parseExpression()
      const closing = this.advance()
      if (!closing || closing.type !== 'rparen') throw new ParseError('Missing ")"')
      return (x) => fn(argument(x))
    }

    if (name === 'x') return variable()

    const value = CONSTANTS[name]
    if (value !== undefined) return constant(value)

    throw new ParseError(
      `Unknown function or value "${name}". Available: ${FUNCTION_LIST}, ${CONSTANT_LIST}, x`,
    )
  }
}

export function compile(source: string): Expr {
  const tokens = tokenize(source)
  return new Parser(tokens).parseFormula()
}

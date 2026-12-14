/** Встроенные математические функции и константы. */
export type MathFunction = (value: number) => number

export const FUNCTIONS: Record<string, MathFunction> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
}

export const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
}

/** Список для подсказок и сообщений об ошибках. */
export const FUNCTION_LIST = 'sin, cos, tan, asin, acos, atan, sqrt, abs, ln, log, exp'
export const CONSTANT_LIST = 'pi, e'

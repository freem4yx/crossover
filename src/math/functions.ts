/** Встроенные математические функции и константы. */
export type MathFunction = (value: number) => number

export const FUNCTIONS: Record<string, MathFunction> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
}

export const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
}

/** Список для подсказок и сообщений об ошибках. */
export const FUNCTION_LIST = 'sin, cos, tan, sqrt, abs, ln'
export const CONSTANT_LIST = 'pi, e'

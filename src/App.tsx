import { useEffect, useMemo, useRef, useState } from 'react'
import { FunctionRow } from '@/components/FunctionRow'
import { GraphCanvas } from '@/components/GraphCanvas'
import { QuickKeys } from '@/components/QuickKeys'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { compile } from '@/math/parser'
import type { Curve } from '@/plot/render'
import type { Viewport } from '@/plot/viewport'
import { Trash2 } from 'lucide-react'
import { MAX_EXPR_LENGTH, MAX_ROWS } from '@/lib/limits'
import { encodeShareState, isValidViewport, parseShareState } from '@/lib/share'
import type { SharedState } from '@/lib/share'


const COLORS = ['#00B4D8', '#E5C52B', '#39FF14']

/** Цвет для строки по индексу: из базовой палитры, затем генерируемый по HSL. */
function getColor(index: number): string {
  if (index < COLORS.length) return COLORS[index]
  const hue = (index * 137.508) % 360
  return `hsl(${hue}, 70%, 55%)`
}

const EXAMPLES: Array<{ label: string; value: string }> = [
  { label: 'sin(x)', value: 'sin(x)' },
  { label: 'x²', value: 'x^2' },
  { label: '1/x', value: '1/x' },
]

/** Аккаунт пользователя (mock, без бэкенда). Данные каждого аккаунта изолированы в localStorage. */
type Account = {
  id: string
  name: string
  email: string
  createdAt: number
}

/** Демо-аккаунты: создаются при первом запуске, если аккаунтов ещё нет. */
const DEMO_ACCOUNTS: Account[] = [
  { id: 'crossover-account-1', name: 'Demo Student', email: 'student@example.com', createdAt: 1 },
  { id: 'crossover-account-2', name: 'Alex', email: 'alex@demo.local', createdAt: 2 },
  { id: 'crossover-account-3', name: 'Maria', email: 'maria@demo.local', createdAt: 3 },
]

/** Ключи хранения в localStorage. */
const STORAGE_KEY_ACCOUNTS = 'crossover_accounts'
const STORAGE_KEY_ACTIVE_ACCOUNT = 'crossover_active_account'
const STATE_KEY_PREFIX = 'crossover_state_'
const LEGACY_STORAGE_KEY = 'crossover_session'

function stateKey(accountId: string): string {
  return `${STATE_KEY_PREFIX}${accountId}`
}

function isAccount(value: unknown): value is Account {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Account).id === 'string' &&
    typeof (value as Account).name === 'string' &&
    typeof (value as Account).email === 'string' &&
    typeof (value as Account).createdAt === 'number'
  )
}

function loadAccounts(): Account[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACCOUNTS)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!Array.isArray(data)) return null
    const accounts = data.filter(isAccount)
    return accounts.length > 0 ? accounts : null
  } catch {
    return null
  }
}

function saveAccounts(accounts: Account[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACCOUNTS, JSON.stringify(accounts))
  } catch {
    // Игнорируем ошибки записи (квота хранилища, приватный режим).
  }
}

function loadActiveAccountId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_ACTIVE_ACCOUNT)
  } catch {
    return null
  }
}

function saveActiveAccountId(accountId: string | null): void {
  try {
    if (accountId) {
      localStorage.setItem(STORAGE_KEY_ACTIVE_ACCOUNT, accountId)
    } else {
      localStorage.removeItem(STORAGE_KEY_ACTIVE_ACCOUNT)
    }
  } catch {
    // Игнорируем ошибки записи/удаления.
  }
}

function loadAccountState(accountId: string): Partial<SavedState> | null {
  try {
    const raw = localStorage.getItem(stateKey(accountId))
    if (!raw) return null
    return normalizeSavedState(JSON.parse(raw))
  } catch {
    return null
  }
}

function saveAccountState(accountId: string, state: Partial<SavedState>): void {
  try {
    localStorage.setItem(stateKey(accountId), JSON.stringify(state))
  } catch {
    // Игнорируем ошибки записи.
  }
}

function clearAccountState(accountId: string): void {
  try {
    localStorage.removeItem(stateKey(accountId))
  } catch {
    // Игнорируем ошибки удаления.
  }
}

/** Первичная загрузка: демо-аккаунты или миграция из старого хранилища crossover_session. */
function bootstrapAccounts(): Account[] {
  const stored = loadAccounts()
  if (stored && stored.length > 0) {
    // Ссылка на несуществующий активный аккаунт — сбрасываем (гостевой вид).
    const active = loadActiveAccountId()
    if (active && !stored.some((item) => item.id === active)) {
      saveActiveAccountId(null)
    }
    return stored
  }

  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (raw) {
      const legacy = JSON.parse(raw) as Partial<LegacyState> | null
      if (legacy && legacy.user && legacy.user.email && legacy.user.name) {
        const account: Account = {
          id: crypto.randomUUID(),
          name: legacy.user.name,
          email: legacy.user.email,
          createdAt: Date.now(),
        }
        saveAccounts([account])
        saveAccountState(account.id, {
          rows: legacy.rows ?? [],
          active: legacy.active ?? 0,
          emphasis: legacy.emphasis ?? 0,
          selectedArea: legacy.selectedArea ?? null,
          viewport: legacy.viewport ?? null,
        })
        saveActiveAccountId(account.id)
        try {
          localStorage.removeItem(LEGACY_STORAGE_KEY)
        } catch {
          // Игнорируем.
        }
        return [account]
      }
    }
  } catch {
    // Повреждённое старое хранилище — начинаем с демо-аккаунтов.
  }

  saveAccounts(DEMO_ACCOUNTS)
  saveActiveAccountId(DEMO_ACCOUNTS[0].id)
  return [...DEMO_ACCOUNTS]
}

/** Одна строка функции: выражение, оператор сравнения и цвет кривой. */
type Row = {
  id: string
  expr: string
  op: '=' | '<=' | '>='
  color: string
}

/** Состояние одного аккаунта, которое сохраняется между перезагрузками страницы. */
type SavedState = {
  rows: Row[]
  active: number
  emphasis: number | null
  selectedArea: { rowIndices: number[] } | null
  viewport: Viewport | null
}

/** Результат парсинга одной строки формулы. */
type Parsed = {
  fn: ((x: number) => number) | null
  error: string | null
}

/** Старое единое хранилище crossover_session (до разделения на аккаунты). */
type LegacyState = SavedState & {
  user: { email: string; name: string }
}

/** Проверяет сохранённую строку функции: повреждённый localStorage не должен ломать приложение. */
function sanitizeRow(value: unknown, index: number): Row | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>
  if (typeof raw.expr !== 'string') return null
  const op = raw.op === '<=' || raw.op === '>=' ? raw.op : '='
  return {
    id:
      typeof raw.id === 'string' && raw.id.length > 0
        ? raw.id
        : crypto.randomUUID(),
    expr: raw.expr.slice(0, MAX_EXPR_LENGTH),
    op,
    color:
      typeof raw.color === 'string' && raw.color.length > 0
        ? raw.color
        : getColor(index),
  }
}

/** Нормализует состояние аккаунта из localStorage, отбрасывая некорректные поля. */
function normalizeSavedState(value: unknown): Partial<SavedState> | null {
  if (typeof value !== 'object' || value === null) return null
  const raw = value as Record<string, unknown>
  const result: Partial<SavedState> = {}

  if (Array.isArray(raw.rows)) {
    const rows = raw.rows
      .map((row, index) => sanitizeRow(row, index))
      .filter((row): row is Row => row !== null)
      .slice(0, MAX_ROWS)
    if (rows.length > 0) result.rows = rows
  }

  if (typeof raw.active === 'number' && Number.isInteger(raw.active) && raw.active >= 0) {
    result.active = raw.active
  }

  if (raw.emphasis === null) {
    result.emphasis = null
  } else if (
    typeof raw.emphasis === 'number' &&
    Number.isInteger(raw.emphasis) &&
    raw.emphasis >= 0
  ) {
    result.emphasis = raw.emphasis
  }

  if (raw.selectedArea && typeof raw.selectedArea === 'object') {
    const indices = (raw.selectedArea as Record<string, unknown>).rowIndices
    if (Array.isArray(indices)) {
      const rowIndices = indices.filter(
        (index): index is number =>
          typeof index === 'number' && Number.isInteger(index) && index >= 0,
      )
      if (rowIndices.length > 0) result.selectedArea = { rowIndices }
    }
  }

  if (isValidViewport(raw.viewport)) result.viewport = raw.viewport
  return result
}

/** Начальные строки для аккаунта: из его состояния в localStorage или одна пустая. */
function initialRows(accountId: string | null): Row[] {
  if (!accountId) {
    return [{ id: crypto.randomUUID(), expr: '', op: '=', color: getColor(0) }]
  }
  const saved = loadAccountState(accountId)
  const savedRows =
    saved?.rows && saved.rows.length > 0 ? saved.rows : null
  return savedRows ?? [{ id: crypto.randomUUID(), expr: '', op: '=', color: getColor(0) }]
}

function hasSavedGraph(accountId: string | null): boolean {
  if (!accountId) return false
  return Boolean(
    loadAccountState(accountId)?.rows?.some((row) => row.expr.trim() !== ''),
  )
}

/** Состояние и обработчики одного аккаунта. Пересоздаётся при смене аккаунта (через key в App). */
function AccountState({
  accountId,
  resetToken,
  sharedState,
  onSharedDone,
  onSaveShared,
}: {
  accountId: string | null
  resetToken: number
  sharedState: SharedState | null
  onSharedDone: () => void
  onSaveShared: (state: SavedState) => void
}) {
  const [rows, setRows] = useState<Row[]>(() => {
    if (sharedState) {
      return sharedState.rows.map((row, index) => ({
        id: crypto.randomUUID(),
        expr: row.expr,
        op: row.op,
        color: getColor(index),
      }))
    }
    return initialRows(accountId)
  })
  const [active, setActive] = useState<number>(() => {
    if (sharedState) {
      return Math.max(0, Math.min(sharedState.active, rows.length - 1))
    }
    const saved = loadAccountState(accountId ?? '')
    const maxIndex = rows.length - 1
    if (typeof saved?.active !== 'number') return 0
    return Math.max(0, Math.min(saved.active, maxIndex))
  })
  const [emphasis, setEmphasis] = useState<number | null>(() => {
    if (sharedState) {
      if (sharedState.emphasis === null) return null
      return Math.max(0, Math.min(sharedState.emphasis, rows.length - 1))
    }
    const saved = loadAccountState(accountId ?? '')
    return saved?.emphasis !== undefined ? saved.emphasis : 0
  })
  const [selectedArea, setSelectedArea] = useState<{ rowIndices: number[] } | null>(() => {
    if (sharedState) return null
    const saved = loadAccountState(accountId ?? '')
    if (!saved?.selectedArea) return null
    const valid = saved.selectedArea.rowIndices.filter(
      (i) => i >= 0 && i < rows.length,
    )
    return valid.length > 0 ? { rowIndices: valid } : null
  })
  const [viewport, setViewport] = useState<Viewport | null>(() => {
    if (sharedState) return sharedState.viewport
    const saved = loadAccountState(accountId ?? '')
    return saved?.viewport ?? null
  })
  const [shareStatus, setShareStatus] = useState<'idle' | 'copied' | 'error'>('idle')
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  // Сохраняет состояние аккаунта в localStorage при каждом изменении.
  useEffect(() => {
    if (!accountId || sharedState) return
    const state: SavedState = {
      rows,
      active,
      emphasis,
      selectedArea,
      viewport,
    }
    saveAccountState(accountId, state)
  }, [accountId, sharedState, rows, active, emphasis, selectedArea, viewport])

  useEffect(() => {
    if (shareStatus === 'idle') return
    const timer = window.setTimeout(() => setShareStatus('idle'), 2500)
    return () => window.clearTimeout(timer)
  }, [shareStatus])

  const parsed = useMemo<Parsed[]>(() =>
    rows.map((row) => {
      const source = row.expr.trim()
      if (!source) return { fn: null, error: null }
      try {
        return { fn: compile(source), error: null }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Could not parse the formula'
        return { fn: null, error: message }
      }
    }),
    [rows],
  )

  const curves = useMemo<Curve[]>(() => {
    const list: Curve[] = []
    parsed.forEach((item, index) => {
      if (item.fn) {
        list.push({
          color: rows[index].color,
          expr: rows[index].expr.trim(),
          fn: item.fn,
          row: index,
          active: index === emphasis,
          op: rows[index].op,
        })
      }
    })
    return list
  }, [parsed, rows, emphasis])

  const addRow = () => {
    if (rows.length >= MAX_ROWS) return
    const newRow: Row = {
      id: crypto.randomUUID(),
      expr: '',
      op: '=',
      color: getColor(rows.length),
    }
    setRows((prev) => [...prev, newRow])
    setActive((prev) => prev + 1)
    setEmphasis(rows.length)
  }

  const handleAreaSelect = (rowIndices: number[] | null) => {
    setSelectedArea(rowIndices ? { rowIndices } : null)
    // При выделении области сбрасываем подсветку отдельной кривой.
    if (rowIndices) setEmphasis(null)
  }

  const removeRow = (index: number) => {
    if (rows.length <= 1) return
    setRows((prev) => prev.filter((_, i) => i !== index))
    setActive((prev) => {
      if (prev === index) return Math.max(0, index - 1)
      if (prev > index) return prev - 1
      return prev
    })
    setEmphasis((prev) => {
      if (prev === index) return Math.max(0, index - 1)
      if (prev !== null && prev > index) return prev - 1
      return prev
    })
    // Если удалённая строка входила в выделенную область — сбрасываем выделение.
    setSelectedArea((prev) => {
      if (!prev) return null
      if (prev.rowIndices.includes(index)) return null
      return {
        rowIndices: prev.rowIndices
          .map((i) => (i > index ? i - 1 : i))
          .filter((i, idx, arr) => arr.indexOf(i) === idx),
      }
    })
  }

  const changeRowExpr = (index: number, value: string) => {
    setRows((prev) =>
      prev.map((row, i) =>
        i === index
          ? { ...row, expr: value.slice(0, MAX_EXPR_LENGTH) }
          : row,
      ),
    )
  }

  const changeRowOp = (index: number, op: '=' | '<=' | '>=') => {
    setRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, op } : row)),
    )
  }

  const changeExpr = (index: number, value: string) => {
    changeRowExpr(index, value)
  }

  /** Меняет значение поля и ставит каретку, когда React применит новое значение. */
  const applyExpr = (index: number, value: string, cursor: number) => {
    changeRowExpr(index, value)
    requestAnimationFrame(() => {
      const input = inputs.current[index]
      if (!input) return
      input.focus()
      input.setSelectionRange(cursor, cursor)
    })
  }

  const insertText = (text: string) => {
    const input = inputs.current[active]
    const current = rows[active]?.expr ?? ''
    const start = input?.selectionStart ?? current.length
    const end = input?.selectionEnd ?? current.length
    applyExpr(
      active,
      current.slice(0, start) + text + current.slice(end),
      start + text.length,
    )
  }

  const applyExample = (text: string) => {
    applyExpr(active, text, text.length)
  }

  const removeRowByIndex = (index: number) => {
    removeRow(index)
  }

  const shareGraph = async () => {
    const hash = encodeShareState({
      rows: rows.map((row) => ({ expr: row.expr, op: row.op })),
      active,
      emphasis,
      viewport,
    })
    const url = `${window.location.origin}${window.location.pathname}${hash}`
    try {
      await navigator.clipboard.writeText(url)
      setShareStatus('copied')
    } catch {
      setShareStatus('error')
    }
  }

  const clearShareHash = () => {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    )
  }

  const saveSharedAsNewAccount = () => {
    onSaveShared({
      rows,
      active,
      emphasis,
      selectedArea,
      viewport,
    })
    clearShareHash()
  }

  const discardShared = () => {
    clearShareHash()
    onSharedDone()
  }

  const emptyHint = rows.every((row) => row.expr.trim() === '')
  const hint =
    curves.length > 0
      ? null
      : emptyHint
        ? 'Enter a function above — for example, sin(x)'
        : 'No valid formulas yet — fix the error above'

  return (
    <>
      {sharedState && (
        <div
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-[10px] border border-accent-border bg-accent-soft px-3 py-2 text-[13px]"
        >
          <span className="text-foreground">
            Shared graph — your own formulas are unchanged.
          </span>
          {accountId ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="ml-auto h-8 rounded-md px-3 text-[13px]"
              onClick={saveSharedAsNewAccount}
            >
              Save as new account
            </Button>
          ) : (
            <span className="ml-auto text-muted-foreground">Sign in to save</span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 rounded-md px-3 text-[13px]"
            onClick={discardShared}
          >
            {accountId ? 'Back to my account' : 'Close shared graph'}
          </Button>
        </div>
      )}
      <Card className="gap-3 rounded-[14px] px-4 py-3.5 ring-border">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-col gap-1.5 max-h-[200px] overflow-y-auto pr-2">
            {rows.map((row, index) => (
              <FunctionRow
                key={row.id}
                index={index}
                color={row.color}
                value={row.expr}
                op={row.op}
                error={parsed[index].error}
                active={active === index}
                isAreaBoundary={selectedArea?.rowIndices.includes(index) ?? false}
                onChange={(next) => changeExpr(index, next)}
                onOpChange={(op) => changeRowOp(index, op)}
                onFocus={() => {
                  setActive(index)
                  setEmphasis(index)
                  setSelectedArea(null)
                }}
                onActivate={() => {
                  setActive(index)
                  setEmphasis(index)
                  setSelectedArea(null)
                  inputs.current[index]?.focus()
                }}
                onRemove={() => removeRowByIndex(index)}
                inputRef={(element) => {
                  inputs.current[index] = element
                }}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addRow}
            disabled={rows.length >= MAX_ROWS}
            className="h-8 shrink-0 rounded-md px-3 text-[13px] self-start"
          >
            + Add function
          </Button>
        </div>

        <QuickKeys onInsert={insertText} />

        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="text-muted-foreground">Examples:</span>
          {EXAMPLES.map((example) => (
            <Button
              key={example.label}
              type="button"
              variant="outline"
              size="sm"
              className="h-7 rounded-full border-dashed px-3 text-xs font-normal text-muted-foreground hover:text-foreground"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => applyExample(example.value)}
            >
              {example.label}
            </Button>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-auto h-7 rounded-full border-dashed px-3 text-xs font-normal text-muted-foreground hover:text-foreground"
            onClick={shareGraph}
          >
            Share
          </Button>
          {shareStatus !== 'idle' && (
            <span
              role="status"
              aria-live="polite"
              className="text-xs text-muted-foreground"
            >
              {shareStatus === 'copied' ? 'Link copied' : 'Could not copy link'}
            </span>
          )}
        </div>
      </Card>

      <GraphCanvas
        curves={curves}
        hint={hint}
        initialViewport={viewport ?? undefined}
        resetSignal={resetToken}
        onViewportChange={setViewport}
        selectedArea={selectedArea}
        onAreaSelect={handleAreaSelect}
        onPick={(row) => {
          setEmphasis(row)
          setSelectedArea(null)
          if (row !== null) setActive(row)
        }}
      />
    </>
  )
}

export default function App() {
  const [accounts, setAccounts] = useState<Account[]>(() => bootstrapAccounts())
  const [activeAccountId, setActiveAccountId] = useState<string | null>(() =>
    loadActiveAccountId(),
  )
  const [showManager, setShowManager] = useState(false)
  const [creatingName, setCreatingName] = useState('')
  const [creatingEmail, setCreatingEmail] = useState('')
  const [resetToken, setResetToken] = useState(0)
  const [sharedState, setSharedState] = useState<SharedState | null>(() =>
    parseShareState(window.location.hash),
  )

  // Активный аккаунт, прошедший валидацию против сохранённого списка.
  const effectiveAccountId = useMemo(() => {
    if (activeAccountId === null) return null
    return accounts.some((item) => item.id === activeAccountId)
      ? activeAccountId
      : null
  }, [activeAccountId, accounts])
  const account = useMemo(
    () => accounts.find((item) => item.id === effectiveAccountId),
    [accounts, effectiveAccountId],
  )
  const [sharedPrompt, setSharedPrompt] = useState<boolean>(() =>
    Boolean(sharedState) && hasSavedGraph(effectiveAccountId),
  )

  useEffect(() => {
    saveAccounts(accounts)
  }, [accounts])

  useEffect(() => {
    saveActiveAccountId(effectiveAccountId)
  }, [effectiveAccountId])

  const handleCreateAccount = () => {
    const name = creatingName.trim()
    const email = creatingEmail.trim()
    if (!name || !email) return
    if (
      accounts.some(
        (item) => item.email.toLowerCase() === email.toLowerCase(),
      )
    ) {
      return
    }
    const next: Account = {
      id: crypto.randomUUID(),
      name,
      email,
      createdAt: Date.now(),
    }
    setAccounts((prev) => [...prev, next])
    setCreatingName('')
    setCreatingEmail('')
    setActiveAccountId(next.id)
    setShowManager(false)
  }

  const handleSwitchAccount = (accountId: string) => {
    setActiveAccountId(accountId)
    setShowManager(false)
  }

  const handleDeleteAccount = (accountId: string) => {
    if (
      !window.confirm(
        'Delete this account? Its formulas and graph window will be removed.',
      )
    ) {
      return
    }
    setAccounts((prev) => prev.filter((item) => item.id !== accountId))
    clearAccountState(accountId)
    setActiveAccountId((current) => (current === accountId ? null : current))
    setShowManager(false)
  }

  /** Выход: гостевой вид без сохранения, данные аккаунта остаются в localStorage. */
  const handleSignOut = () => {
    setActiveAccountId(null)
    setShowManager(false)
  }

  const clearShareHash = () => {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}`,
    )
  }

  const handleKeepMyGraph = () => {
    clearShareHash()
    setSharedState(null)
    setSharedPrompt(false)
  }

  const handleOpenSharedGraph = () => {
    setSharedPrompt(false)
  }

  const handleSaveShared = (state: SavedState) => {
    let name = 'Shared graph'
    let suffix = 2
    while (accounts.some((item) => item.name === name)) {
      name = `Shared graph ${suffix}`
      suffix += 1
    }
    const next: Account = {
      id: crypto.randomUUID(),
      name,
      email: `shared-${crypto.randomUUID().slice(0, 8)}@demo.local`,
      createdAt: Date.now(),
    }
    saveAccountState(next.id, state)
    setAccounts((prev) => [...prev, next])
    setActiveAccountId(next.id)
    setSharedState(null)
    setSharedPrompt(false)
  }

  const effectiveSharedState = sharedPrompt ? null : sharedState

  return (
    <div className="mx-auto flex h-dvh min-h-[640px] w-full max-w-[1040px] flex-col gap-3 px-5 pt-5 pb-6 max-sm:h-auto max-sm:min-h-dvh max-sm:gap-2.5 max-sm:px-3 max-sm:pt-3.5 max-sm:pb-5">
      <header className="flex items-start justify-between gap-4 max-sm:flex-col max-sm:items-stretch">
        <h1 className="text-xl font-semibold tracking-[-0.01em]">CrossOver</h1>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0 rounded-md px-3.5 text-[13px]"
            onClick={() => setResetToken((token) => token + 1)}
          >
            Reset
          </Button>
          {account ? (
            <>
              <span className="text-[13px] text-muted-foreground truncate max-w-[160px]">
                {account.name}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 rounded-md px-3.5 text-[13px]"
                onClick={() => setShowManager(true)}
              >
                Accounts
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 rounded-md px-3.5 text-[13px]"
                onClick={handleSignOut}
              >
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 rounded-md px-3.5 text-[13px]"
                onClick={() => setShowManager(true)}
              >
                Sign in
              </Button>
            </>
          )}
        </div>
      </header>

      <AccountState
        key={`${String(effectiveAccountId)}-${effectiveSharedState ? 'shared' : 'local'}`}
        accountId={effectiveAccountId}
        resetToken={resetToken}
        sharedState={effectiveSharedState}
        onSharedDone={() => {
          setSharedState(null)
          setSharedPrompt(false)
        }}
        onSaveShared={handleSaveShared}
      />

      <Dialog
        open={sharedPrompt}
        onOpenChange={(open) => {
          if (!open) handleKeepMyGraph()
        }}
      >
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Open shared graph?</DialogTitle>
            <DialogDescription>
              This account already has formulas. Opening the shared graph keeps
              your current graph saved and shows the shared graph separately.
              You can return to your account at any time.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleKeepMyGraph}>
              Keep my graph
            </Button>
            <Button type="button" onClick={handleOpenSharedGraph}>
              Open shared graph
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showManager} onOpenChange={setShowManager}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Accounts</DialogTitle>
            <DialogDescription>
              Each account keeps its own formulas, active string, graph window
              and selection in this browser's localStorage. No server, no sync
              between devices. Demo only — not real authentication.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 mt-2">
            {accounts.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-md border px-3 py-2 text-[13px]"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: getColor(accounts.indexOf(item)) }}
                />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-foreground truncate">
                    {item.name}
                  </div>
                  <div className="text-muted-foreground text-[11px] truncate">
                    {item.email}
                  </div>
                </div>
                {item.id === effectiveAccountId ? (
                  <span className="text-[11px] text-muted-foreground">
                    Active
                  </span>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleSwitchAccount(item.id)}
                  >
                    Switch
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => handleDeleteAccount(item.id)}
                  aria-label={`Delete account ${item.name}`}
                >
                  <Trash2 className="size-4" />
                  <span className="sr-only">Delete</span>
                </Button>
              </div>
            ))}
          </div>
          <DialogFooter showCloseButton>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                handleCreateAccount()
              }}
              className="flex flex-col gap-2"
            >
              <Input
                value={creatingName}
                onChange={(event) => setCreatingName(event.target.value)}
                placeholder="Name"
                aria-label="Account name"
                maxLength={80}
              />
              <Input
                value={creatingEmail}
                onChange={(event) => setCreatingEmail(event.target.value)}
                placeholder="email@example.com"
                aria-label="Account email"
                maxLength={254}
              />
              <Button type="submit">Create account</Button>
            </form>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

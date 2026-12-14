import type { MouseEvent } from 'react'
import { X } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { MAX_EXPR_LENGTH } from '@/lib/limits'

type Props = {
  index: number
  color: string
  value: string
  op: '=' | '<=' | '>='
  error: string | null
  active: boolean
  /** Строка является границей выделенной области. */
  isAreaBoundary?: boolean
  onChange: (value: string) => void
  onOpChange: (op: '=' | '<=' | '>=') => void
  onFocus: () => void
  onActivate: () => void
  onRemove: () => void
  inputRef: (element: HTMLInputElement | null) => void
}

const OPERATORS: Array<'=' | '<=' | '>=' > = ['=', '<=', '>=']

export function FunctionRow({
  index,
  color,
  value,
  op,
  error,
  active,
  isAreaBoundary = false,
  onChange,
  onOpChange,
  onFocus,
  onActivate,
  onRemove,
  inputRef,
}: Props) {
  const handleRowClick = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    onActivate()
  }

  return (
    <div
      onClick={handleRowClick}
      className={cn(
        'grid cursor-text grid-cols-[12px_30px_auto_minmax(0,1fr)_28px] items-center gap-2 rounded-[10px] border px-2 py-0.5 transition-colors',
        'focus-within:border-accent-border focus-within:ring-[3px] focus-within:ring-[var(--focus-halo)]',
        isAreaBoundary
          ? 'border-accent-border bg-accent-soft'
          : active
            ? 'border-border-strong bg-surface-hover'
            : 'border-transparent',
      )}
    >
      <span
        className="size-2.5 justify-self-center rounded-full"
        style={{ background: color }}
      />
      <span className="text-[15px] leading-none whitespace-nowrap text-muted-foreground">
        y =
      </span>
      <div className="flex gap-0.5 items-center justify-self-stretch">
        {OPERATORS.map((operator) => (
          <Button
            key={operator}
            type="button"
            variant={op === operator ? 'default' : 'outline'}
            size="icon-xs"
            onClick={() => onOpChange(operator)}
            className="size-5 text-[10px] leading-none"
            aria-label={`Operator ${operator}`}
          >
            {operator}
          </Button>
        ))}
      </div>
      <Input
        ref={inputRef}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
        placeholder={index === 0 ? 'e.g. sin(x)' : 'another function'}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        maxLength={MAX_EXPR_LENGTH}
        aria-label={`Function ${index + 1}`}
        className="h-9 min-w-0 rounded-md border-0 bg-transparent px-0.5 text-[16px] text-foreground shadow-none placeholder:text-[13px] focus-visible:border-0 focus-visible:ring-0"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onRemove}
        aria-label={`Remove function ${index + 1}`}
        className="size-7 text-muted-foreground hover:text-foreground"
      >
        <X className="size-4" />
      </Button>
      {error && (
        <div className="col-[3/-1] pb-1 text-xs leading-snug text-destructive">
          {error}
        </div>
      )}
    </div>
  )
}

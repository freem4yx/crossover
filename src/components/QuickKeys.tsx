import { Button } from '@/components/ui/button'

type Props = {
  onInsert: (text: string) => void
}

const KEYS: Array<{ label: string; text: string }> = [
  { label: 'sin', text: 'sin(' },
  { label: 'cos', text: 'cos(' },
  { label: 'tan', text: 'tan(' },
  { label: 'asin', text: 'asin(' },
  { label: 'acos', text: 'acos(' },
  { label: 'atan', text: 'atan(' },
  { label: '√', text: 'sqrt(' },
  { label: 'ln', text: 'ln(' },
  { label: 'log', text: 'log(' },
  { label: 'exp', text: 'exp(' },
  { label: '|x|', text: 'abs(' },
  { label: 'π', text: 'pi' },
  { label: 'e', text: 'e' },
  { label: 'x²', text: '^2' },
  { label: 'x³', text: '^3' },
  { label: '^', text: '^' },
  { label: '(', text: '(' },
  { label: ')', text: ')' },
]

export function QuickKeys({ onInsert }: Props) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quick insert">
      {KEYS.map((key) => (
        <Button
          key={key.label}
          type="button"
          variant="outline"
          size="sm"
          className="h-8 min-w-9 rounded-md px-2.5 text-[13px] font-normal"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onInsert(key.text)}
        >
          {key.label}
        </Button>
      ))}
    </div>
  )
}

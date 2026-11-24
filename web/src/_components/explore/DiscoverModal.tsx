'use client'

import {
  ChevronLeft,
  ChevronRight,
  Check,
  Clock,
  Shuffle,
  Tag,
  X,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

interface BudgetBucket {
  label: string
  min: number | null
  max: number | null
}

const BUDGETS: BudgetBucket[] = [
  { label: 'Any budget', min: null, max: null },
  { label: 'Under Rs 1,000', min: 0, max: 1000 },
  { label: 'Rs 1,000 – 3,000', min: 1000, max: 3000 },
  { label: 'Rs 3,000 – 7,000', min: 3000, max: 7000 },
  { label: 'Rs 7,000+', min: 7000, max: null },
]

const INTENTS = [
  {
    value: 'surprise',
    label: 'Surprise me',
    desc: 'A handpicked mix',
    Icon: Shuffle,
  },
  {
    value: 'newest',
    label: 'Newest drops',
    desc: 'Freshest listings first',
    Icon: Clock,
  },
  {
    value: 'value',
    label: 'Best value',
    desc: 'Lowest prices first',
    Icon: Tag,
  },
] as const

type Intent = (typeof INTENTS)[number]['value']
type StepKey = 'category' | 'budget' | 'intent' | 'condition'

interface DiscoverModalProps {
  open: boolean
  onClose: () => void
  categories: string[]
  conditions: string[]
}

export default function DiscoverModal({
  open,
  onClose,
  categories,
  conditions,
}: DiscoverModalProps) {
  const router = useRouter()

  const steps = useMemo<StepKey[]>(
    () => ['category', 'budget', 'intent', ...(conditions.length ? (['condition'] as StepKey[]) : [])],
    [conditions.length]
  )

  const [step, setStep] = useState(0)
  const [category, setCategory] = useState<string>('Any')
  const [budget, setBudget] = useState(0) // index into BUDGETS
  const [intent, setIntent] = useState<Intent>('surprise')
  const [condition, setCondition] = useState<string>('Any')

  const cardRef = useRef<HTMLDivElement>(null)
  const advanceTimer = useRef<number | null>(null)

  // Note: the modal is remounted on each open (via a `key` in the parent), so
  // step/answer state starts fresh without a reset effect.

  // Lock body scroll + close on Escape while open.
  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  // Clean up any pending auto-advance timer on unmount/close.
  useEffect(() => {
    return () => {
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current)
    }
  }, [])

  const isLast = step === steps.length - 1

  const goNext = useCallback(() => {
    setStep((s) => Math.min(s + 1, steps.length - 1))
  }, [steps.length])

  const goBack = () => setStep((s) => Math.max(s - 1, 0))

  // Tap-to-advance: picking an option on a non-final step nudges forward so the
  // quiz feels quick. The user can still tap Back to revise.
  const pickAndAdvance = (apply: () => void) => {
    apply()
    if (!isLast) {
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current)
      advanceTimer.current = window.setTimeout(goNext, 240)
    }
  }

  const handleReveal = () => {
    const params = new URLSearchParams()
    if (category !== 'Any') params.set('category', category)
    const b = BUDGETS[budget]
    if (b.min != null) params.set('min', String(b.min))
    if (b.max != null) params.set('max', String(b.max))
    params.set('intent', intent)
    if (condition !== 'Any') params.set('condition', condition)
    onClose()
    router.push(`/discover?${params.toString()}`)
  }

  if (!open) return null

  const currentKey = steps[step]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Find your match"
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#2B211C]/60 backdrop-blur-sm"
      />

      {/* Card */}
      <div
        ref={cardRef}
        className="animate-fade-up border-border/60 bg-surface relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="border-border/50 relative flex items-center gap-3 border-b px-5 py-4 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-primary text-base leading-none font-bold sm:text-lg">
              Find your match
            </h2>
            <p className="text-primary/55 mt-1 font-sans text-[11px] sm:text-xs">
              Step {step + 1} of {steps.length}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-primary/50 hover:text-primary hover:bg-background flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>

        {/* Progress bar */}
        <div className="bg-border/40 h-1 w-full">
          <div
            className="bg-secondary h-full rounded-r-full transition-[width] duration-300 ease-out"
            style={{ width: `${((step + 1) / steps.length) * 100}%` }}
          />
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-6">
          {currentKey === 'category' && (
            <StepShell
              title="What are you hunting for?"
              hint="Pick a category, or keep it open."
            >
              <ChipGrid
                options={['Any', ...categories]}
                selected={category}
                onSelect={(v) => pickAndAdvance(() => setCategory(v))}
                labelFor={(v) => (v === 'Any' ? 'Any category' : v)}
              />
            </StepShell>
          )}

          {currentKey === 'budget' && (
            <StepShell
              title="What's your budget?"
              hint="We'll keep matches in range."
            >
              <ChipGrid
                options={BUDGETS.map((b) => b.label)}
                selected={BUDGETS[budget].label}
                onSelect={(label) =>
                  pickAndAdvance(() =>
                    setBudget(BUDGETS.findIndex((b) => b.label === label))
                  )
                }
              />
            </StepShell>
          )}

          {currentKey === 'intent' && (
            <StepShell
              title="How should we pick?"
              hint="This sets the vibe of your results."
            >
              <div className="grid gap-3">
                {INTENTS.map(({ value, label, desc, Icon }) => {
                  const active = intent === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => pickAndAdvance(() => setIntent(value))}
                      className={`group flex cursor-pointer items-center gap-3.5 rounded-2xl border px-4 py-3.5 text-left transition-all duration-200 ${
                        active
                          ? 'border-secondary bg-secondary/10 shadow-sm'
                          : 'border-border/70 bg-surface hover:border-secondary/50 hover:bg-secondary/5'
                      }`}
                    >
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          active
                            ? 'bg-secondary text-primary'
                            : 'bg-background text-primary/70 group-hover:text-primary'
                        }`}
                      >
                        <Icon className="h-5 w-5" strokeWidth={2.2} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="text-primary block font-sans text-sm font-bold">
                          {label}
                        </span>
                        <span className="text-primary/55 block font-sans text-xs">
                          {desc}
                        </span>
                      </span>
                      {active && (
                        <Check
                          className="text-secondary h-5 w-5 shrink-0"
                          strokeWidth={2.6}
                        />
                      )}
                    </button>
                  )
                })}
              </div>
            </StepShell>
          )}

          {currentKey === 'condition' && (
            <StepShell
              title="Any condition preference?"
              hint="Optional - leave open for the widest pick."
            >
              <ChipGrid
                options={['Any', ...conditions]}
                selected={condition}
                onSelect={(v) => pickAndAdvance(() => setCondition(v))}
                labelFor={(v) => (v === 'Any' ? 'Any condition' : v)}
              />
            </StepShell>
          )}
        </div>

        {/* Footer */}
        <div className="border-border/50 flex items-center justify-between gap-3 border-t px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            disabled={step === 0}
            className="text-primary/70 hover:text-primary inline-flex cursor-pointer items-center gap-1.5 font-sans text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-0"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2.4} />
            Back
          </button>

          {isLast ? (
            <button
              type="button"
              onClick={handleReveal}
              className="group bg-primary text-surface hover:bg-primary/90 relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-full px-6 py-2.5 font-sans text-sm font-bold tracking-wide shadow-sm transition-colors duration-200"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full"
                style={{ transition: 'transform 900ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              >
                <span className="absolute inset-y-0 left-0 w-1/3 bg-white/20 blur-md" />
              </span>
              <span className="relative">Reveal my matches</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={goNext}
              className="bg-primary text-surface hover:bg-primary/90 inline-flex cursor-pointer items-center gap-2 rounded-full px-6 py-2.5 font-sans text-sm font-bold tracking-wide shadow-sm transition-colors duration-200"
            >
              Next
              <ChevronRight className="h-4 w-4" strokeWidth={2.4} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function StepShell({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  children: React.ReactNode
}) {
  return (
    <div className="animate-fade-up">
      <h3 className="font-heading text-primary text-lg font-bold tracking-tight sm:text-xl">
        {title}
      </h3>
      <p className="text-primary/55 mt-1 mb-5 font-sans text-sm">{hint}</p>
      {children}
    </div>
  )
}

function ChipGrid({
  options,
  selected,
  onSelect,
  labelFor,
}: {
  options: string[]
  selected: string
  onSelect: (value: string) => void
  labelFor?: (value: string) => string
}) {
  return (
    <div className="flex flex-wrap gap-2.5">
      {options.map((opt) => {
        const active = selected === opt
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onSelect(opt)}
            className={`cursor-pointer rounded-full border px-4 py-2 font-sans text-sm font-semibold transition-all duration-200 ${
              active
                ? 'border-primary bg-primary text-surface shadow-sm'
                : 'border-border/70 bg-surface text-primary/75 hover:border-secondary/50 hover:bg-secondary/10 hover:text-primary'
            }`}
          >
            {labelFor ? labelFor(opt) : opt}
          </button>
        )
      })}
    </div>
  )
}

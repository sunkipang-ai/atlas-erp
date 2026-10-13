import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/cn'
import type { SalesStatus } from '@/lib/types'

const tones = {
  ok: 'bg-ok-bg text-ok',
  void: 'bg-void-bg text-void',
  warn: 'bg-warn-bg text-warn',
  info: 'bg-brand-50 text-brand-700',
  neutral: 'bg-subtle text-ink-2 border border-line',
}

export function Badge({
  tone = 'neutral',
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-1 rounded px-1.5 text-2xs font-semibold whitespace-nowrap',
        tones[tone],
        className,
      )}
      {...props}
    />
  )
}

const statusTone: Record<SalesStatus, keyof typeof tones> = {
  NORMAL: 'ok',
  CANCELLED: 'void',
  RETURNED: 'warn',
}

export function StatusBadge({ status, label }: { status: SalesStatus; label: string }) {
  return (
    <Badge tone={statusTone[status]} data-status={status}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {label}
    </Badge>
  )
}

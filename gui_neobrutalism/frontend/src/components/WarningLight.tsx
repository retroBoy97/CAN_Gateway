import { Fuel } from 'lucide-react'

import { cn } from '@/lib/utils'

// Low-fuel warning light, like the one on a dashboard. state "unknown" = no recent status
export function WarningLight({ state }: { state: 'on' | 'off' | 'unknown' }) {
  const on = state === 'on'
  return (
    <div className="flex items-center gap-4">
      <div
        className={cn(
          'grid size-16 shrink-0 place-items-center rounded-full border-[3px] border-border transition-colors duration-500 sm:size-20',
          on ? 'warning-glow bg-warning' : 'bg-white text-neutral-400 shadow-shadow',
        )}
      >
        <Fuel className="size-7 sm:size-9" />
      </div>
      <div>
        <div className="text-xs font-bold tracking-wider uppercase">Low-fuel warning</div>
        <div
          className={cn(
            'mt-1 inline-block rounded-base border-2 border-border px-2 font-heading text-xl font-black',
            on ? 'bg-warning' : 'bg-white',
          )}
        >
          {state === 'unknown' ? '--' : on ? 'ON' : 'OFF'}
        </div>
      </div>
    </div>
  )
}

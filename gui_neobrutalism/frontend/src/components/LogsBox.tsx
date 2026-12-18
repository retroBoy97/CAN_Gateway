import { useEffect, useRef, useState } from 'react'
import { Trash2 } from 'lucide-react'

import type { LogEntry } from '@/api'
import { cn } from '@/lib/utils'

type Tab = 'arduino' | 'pi'

// Colour of the CAN id chip for each kind of message
const CHIP_STYLE = {
  status: 'bg-main text-black',
  reply: 'bg-white text-black',
  command: 'bg-warning text-black',
}

function LogLine({ entry }: { entry: LogEntry }) {
  let text_color = 'text-neutral-100'
  if (entry.text.includes('refused') || entry.text.includes('unknown')) {
    text_color = 'text-warning'
  } else if (entry.text.includes('accepted')) {
    text_color = 'text-main'
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-white/10 px-3 py-2 hover:bg-white/5 sm:px-4">
      <span className="text-neutral-500 tabular-nums">{entry.time}</span>
      <span className={cn('rounded-[3px] px-1.5 py-px text-[11px] font-bold', CHIP_STYLE[entry.kind])}>
        {entry.can_id}
      </span>
      <span className={cn('min-w-0', text_color)}>{entry.text}</span>
      {entry.repeat > 1 && (
        <span
          className="rounded-[3px] bg-warning px-1.5 py-px text-[11px] font-bold text-black"
          title={`The same frame was received ${entry.repeat} times in a row`}
        >
          ×{entry.repeat}
        </span>
      )}
      <span className="ml-auto text-neutral-500">{entry.data_hex}</span>
    </div>
  )
}

export function LogsBox({ logs, on_clear }: { logs: LogEntry[]; on_clear: () => void }) {
  const [tab, set_tab] = useState<Tab>('arduino')
  const box_ref = useRef<HTMLDivElement>(null)
  const follow_newest = useRef(true) // false while the user scrolls up to read older lines

  const shown_logs = logs.filter((entry) => entry.source === tab)
  const arduino_count = logs.filter((entry) => entry.source === 'arduino').length
  const pi_count = logs.length - arduino_count

  function on_scroll() {
    const box = box_ref.current
    if (box) {
      follow_newest.current = box.scrollHeight - box.scrollTop - box.clientHeight < 40
    }
  }

  // Scroll to the newest line when new lines arrive (unless the user scrolled up)
  useEffect(() => {
    const box = box_ref.current
    if (box && follow_newest.current) {
      box.scrollTop = box.scrollHeight
    }
  }, [shown_logs.length, tab])

  function change_tab(new_tab: Tab) {
    follow_newest.current = true
    set_tab(new_tab)
  }

  function tab_button(name: Tab, label: string, count: number) {
    const active = tab === name
    return (
      <button
        type="button"
        onClick={() => change_tab(name)}
        className={cn(
          'flex items-center gap-2 rounded-t-base border-2 border-b-0 border-border px-4 py-2 text-sm font-bold transition-colors',
          active ? 'bg-black text-white' : 'bg-white text-black hover:bg-main',
        )}
      >
        {label}
        <span
          className={cn(
            'rounded-[3px] border border-border px-1.5 text-[11px] tabular-nums',
            active ? 'bg-main text-black' : 'bg-neutral-100',
          )}
        >
          {count}
        </span>
      </button>
    )
  }

  return (
    <section>
      <h2 className="font-heading text-lg font-black uppercase">Logs</h2>
      <p className="mt-1 mb-4 text-sm font-medium text-neutral-600">
        CAN frames seen by the gateway, newest at the bottom (Pi clock).
      </p>

      <div className="flex items-end justify-between">
        <div className="flex gap-1.5">
          {tab_button('arduino', 'Arduino', arduino_count)}
          {tab_button('pi', 'Pi', pi_count)}
        </div>
        <button
          type="button"
          onClick={on_clear}
          className="flex items-center gap-1.5 rounded-t-base border-2 border-b-0 border-border bg-white px-4 py-2 text-sm font-bold transition-colors hover:bg-danger"
        >
          <Trash2 className="size-4" />
          Clear
        </button>
      </div>

      <div
        ref={box_ref}
        onScroll={on_scroll}
        className="logs-scroll h-80 overflow-y-auto rounded-b-base border-2 border-border bg-black font-mono text-xs shadow-shadow sm:h-96 sm:text-[13px]"
      >
        {shown_logs.length === 0 ? (
          <div className="grid h-full place-items-center px-6 text-center text-neutral-500">
            {tab === 'arduino'
              ? 'No message from the Arduino yet.'
              : 'No command sent yet. Choose a threshold or a period above.'}
          </div>
        ) : (
          shown_logs.map((entry) => <LogLine key={entry.id} entry={entry} />)
        )}
      </div>
    </section>
  )
}

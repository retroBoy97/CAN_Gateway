import { useEffect, useState } from 'react'
import { Check, CircleAlert, LoaderCircle } from 'lucide-react'

import { ECU_TIMEOUT_SECONDS, send_setting, type CommandResult } from '@/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

export type Option = {
  value: number // value sent to the server (% or ms)
  number_text: string // "20"
  unit_text: string // "%"
}

type Props = {
  title: string
  description: string
  setting: 'threshold' | 'period'
  options: Option[]
  current_value: number | null // from the ECU's latest status, null if the ECU isn't responding
  format_value: (value: number) => string // 30 → "30 %"
}

function describe_failure(reply: CommandResult, format_value: (value: number) => string) {
  if (reply.result === 'refused' && reply.value_in_use !== null) {
    return `Refused by the ECU (out of range). Still ${format_value(reply.value_in_use)}.`
  }
  if (reply.result === 'no answer') {
    return `ECU not responding: no reply within ${ECU_TIMEOUT_SECONDS} s.`
  }
  if (reply.result === 'gateway unreachable') {
    return 'Gateway unreachable: check the connection to the Raspberry Pi.'
  }
  return `Unexpected reply: ${reply.result}.`
}

// A title and 3 square buttons. The highlighted button is the value the ECU really uses.
export function SettingGroup({ title, description, setting, options, current_value, format_value }: Props) {
  const [sending_value, set_sending_value] = useState<number | null>(null) // waiting for the ECU's reply
  const [accepted_value, set_accepted_value] = useState<number | null>(null) // accepted, status not updated yet
  const [error_message, set_error_message] = useState<string | null>(null)

  // Once the ECU's status shows the accepted value, the status takes over again
  useEffect(() => {
    if (accepted_value !== null && current_value === accepted_value) {
      set_accepted_value(null)
    }
  }, [accepted_value, current_value])

  // Safety: never keep showing an accepted value the status doesn't confirm
  useEffect(() => {
    if (accepted_value === null) {
      return
    }
    const timer = window.setTimeout(() => set_accepted_value(null), 4000)
    return () => window.clearTimeout(timer)
  }, [accepted_value])

  const ecu_available = current_value !== null
  const highlighted_value = accepted_value ?? current_value
  const current_is_an_option = options.some((option) => option.value === current_value)

  async function choose(value: number) {
    if (value === highlighted_value || sending_value !== null) {
      return
    }
    set_sending_value(value)
    set_error_message(null)
    const reply = await send_setting(setting, value)
    set_sending_value(null)
    if (reply.result === 'accepted') {
      set_accepted_value(reply.value_in_use)
    } else {
      set_error_message(describe_failure(reply, format_value))
    }
  }

  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="text-lg font-black uppercase">{title}</CardTitle>
        <CardDescription className="font-medium text-neutral-600">{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid max-w-sm grid-cols-3 gap-4">
          {options.map((option) => {
            const selected = option.value === highlighted_value
            const sending = option.value === sending_value
            return (
              <Button
                key={option.value}
                variant={selected ? 'noShadow' : 'neutral'}
                disabled={!ecu_available || sending_value !== null}
                onClick={() => choose(option.value)}
                className={cn(
                  'relative aspect-square h-auto w-full flex-col gap-0',
                  // selected = pressed in: shifted onto its shadow's place
                  selected && 'translate-x-boxShadowX translate-y-boxShadowY',
                  sending && 'animate-pulse bg-main/30',
                  // while a value is being sent, keep the current one and the sent one fully visible
                  (selected || sending) && ecu_available && 'data-disabled:opacity-100',
                )}
              >
                {selected && <Check className="absolute top-1.5 right-1.5 size-4" />}
                {sending ? (
                  <LoaderCircle className="size-7! animate-spin" />
                ) : (
                  <span className="font-heading text-3xl font-black tabular-nums sm:text-4xl">{option.number_text}</span>
                )}
                <span className="text-xs font-bold">{sending ? 'Sending' : option.unit_text}</span>
              </Button>
            )
          })}
        </div>

        <div className="mt-5 min-h-5 text-sm font-semibold">
          {error_message && (
            <p className="flex items-start gap-2 rounded-base border-2 border-border bg-danger px-3 py-2">
              <CircleAlert className="mt-0.5 size-4 shrink-0" />
              {error_message}
            </p>
          )}
          {!error_message && ecu_available && !current_is_an_option && accepted_value === null && (
            <p className="text-neutral-600">The ECU currently uses {format_value(current_value)} (set from elsewhere).</p>
          )}
          {!error_message && !ecu_available && <p className="text-neutral-600">Available when the ECU responds.</p>}
        </div>
      </CardContent>
    </Card>
  )
}

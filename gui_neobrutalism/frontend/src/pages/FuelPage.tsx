import { ArrowLeft } from 'lucide-react'

import type { Connection, Gateway } from '@/api'
import { FuelGauge } from '@/components/FuelGauge'
import { LogsBox } from '@/components/LogsBox'
import { SettingGroup, type Option } from '@/components/SettingGroup'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { WarningLight } from '@/components/WarningLight'
import { cn } from '@/lib/utils'

const THRESHOLD_OPTIONS: Option[] = [
  { value: 20, number_text: '20', unit_text: '%' },
  { value: 30, number_text: '30', unit_text: '%' },
  { value: 50, number_text: '50', unit_text: '%' },
]

const PERIOD_OPTIONS: Option[] = [
  { value: 1000, number_text: '1', unit_text: 's' },
  { value: 2000, number_text: '2', unit_text: 's' },
  { value: 3000, number_text: '3', unit_text: 's' },
]

function format_percent(value: number) {
  return `${value} %`
}

function format_period(milliseconds: number) {
  return `${milliseconds / 1000} s`
}

// Text shown when there is no live data, for each connection problem
const UNAVAILABLE_TEXT: Record<Connection, string> = {
  connecting: 'Connecting...',
  'gateway unreachable': 'Gateway unreachable',
  'ecu not responding': 'ECU not responding',
  online: '',
}

export function FuelPage({ gateway }: { gateway: Gateway }) {
  const { status, seconds_since_status, connection, logs, clear_logs } = gateway
  const online = connection === 'online' && status !== null
  const live_status = online ? status : null // never show stale values

  return (
    <div className="animate-in pt-6 duration-500 fade-in slide-in-from-bottom-2 sm:pt-10">
      <a href="#/" className={buttonVariants({ variant: 'neutral', size: 'sm' })}>
        <ArrowLeft />
        All features
      </a>

      <div className="mt-5 mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-black tracking-tight uppercase sm:text-4xl">Fuel level monitoring</h1>
          <p className="mt-1 text-sm font-medium text-neutral-600">
            Tank ECU (Arduino) ↔ gateway (Raspberry Pi) over CAN
            <span className="hidden sm:inline"> · IDs 0x100, 0x200, 0x201</span>
          </p>
        </div>
        <Badge className={cn('gap-2 px-3 py-1 font-bold', online ? 'bg-main' : 'bg-danger')}>
          <span className={cn('size-2 rounded-full border border-border', online ? 'animate-pulse bg-white' : 'bg-black')} />
          {online ? 'ECU online' : UNAVAILABLE_TEXT[connection]}
        </Badge>
      </div>

      <div className="space-y-8">
        {/* Live fuel level */}
        <Card className="grid items-center gap-8 bg-white p-6 sm:p-8 md:grid-cols-[1fr_auto] md:gap-12">
          <FuelGauge
            fuel={live_status ? live_status.fuel : null}
            threshold={live_status ? live_status.threshold : null}
            warning={live_status ? live_status.warning : false}
            unavailable_text={UNAVAILABLE_TEXT[connection] || 'ECU not responding'}
          />
          <div className="flex flex-col gap-6 md:min-w-64">
            <WarningLight state={live_status === null ? 'unknown' : live_status.warning ? 'on' : 'off'} />
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t-2 border-border pt-5 text-sm">
              <dt className="font-semibold text-neutral-600">Warning below</dt>
              <dd className="text-right font-extrabold tabular-nums">
                {live_status ? format_percent(live_status.threshold) : '--'}
              </dd>
              <dt className="font-semibold text-neutral-600">Status every</dt>
              <dd className="text-right font-extrabold tabular-nums">
                {live_status ? format_period(live_status.period_ms) : '--'}
              </dd>
              <dt className="font-semibold text-neutral-600">Last status</dt>
              <dd className="text-right font-extrabold tabular-nums">
                {seconds_since_status !== null && online ? `${seconds_since_status.toFixed(1)} s ago` : '--'}
              </dd>
            </dl>
          </div>
        </Card>

        <div className="grid gap-8 md:grid-cols-2">
          <SettingGroup
            title="Threshold"
            description="The low-fuel warning turns on below this level."
            setting="threshold"
            options={THRESHOLD_OPTIONS}
            current_value={live_status ? live_status.threshold : null}
            format_value={format_percent}
          />
          <SettingGroup
            title="Period"
            description="Time between two status messages from the ECU."
            setting="period"
            options={PERIOD_OPTIONS}
            current_value={live_status ? live_status.period_ms : null}
            format_value={format_period}
          />
        </div>

        <LogsBox logs={logs} on_clear={clear_logs} />
      </div>
    </div>
  )
}

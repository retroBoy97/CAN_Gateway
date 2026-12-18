// Talks to server.py: reads the gateway state and sends new settings to the ECU
import { useEffect, useRef, useState } from 'react'

export type Status = {
  fuel: number // %
  warning: boolean // low-fuel warning light
  threshold: number // %
  period_ms: number // time between two status messages
}

export type LogEntry = {
  id: number
  time: string // "14:32:05.123" (Pi clock)
  source: 'arduino' | 'pi'
  kind: 'status' | 'reply' | 'command'
  can_id: string // "0x100"
  data_hex: string // "3C 00 1E 0A"
  text: string // readable description
  repeat: number // same frame received several times in a row (bus wiring fault)
}

type State = {
  status: Status | null
  seconds_since_status: number | null
  logs: LogEntry[]
  newest_log_id: number
}

export type CommandResult = {
  result: 'accepted' | 'refused' | 'unknown parameter' | 'no answer' | 'invalid value' | 'gateway unreachable'
  value_in_use: number | null
}

// What the page knows about the link: page → gateway (Pi) → ECU (Arduino)
export type Connection = 'connecting' | 'gateway unreachable' | 'ecu not responding' | 'online'

// The ECU sends a status every 1 to 3 s: nothing for longer than this means it stopped
export const ECU_TIMEOUT_SECONDS = 5
const POLL_INTERVAL_MS = 500
const MAX_LOG_LINES = 500

async function get_state(after_id: number): Promise<State> {
  const response = await fetch(`/api/state?after=${after_id}`)
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return response.json()
}

export async function send_setting(setting: 'threshold' | 'period', value: number): Promise<CommandResult> {
  try {
    const response = await fetch(`/api/${setting}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    })
    return await response.json()
  } catch {
    return { result: 'gateway unreachable', value_in_use: null }
  }
}

// Asks the server for the state every 500 ms.
// Used once in App, so the logs survive going back to the home page.
export function useGateway() {
  const [status, set_status] = useState<Status | null>(null)
  const [seconds_since_status, set_seconds_since_status] = useState<number | null>(null)
  const [logs, set_logs] = useState<LogEntry[]>([])
  const [first_answer_received, set_first_answer_received] = useState(false)
  const [gateway_reachable, set_gateway_reachable] = useState(true)
  const last_log_id = useRef(0)

  useEffect(() => {
    let stopped = false
    let timer: number | undefined

    async function poll() {
      try {
        const state = await get_state(last_log_id.current)
        if (stopped) {
          return
        }
        set_status(state.status)
        set_seconds_since_status(state.seconds_since_status)
        set_gateway_reachable(true)
        set_first_answer_received(true)

        if (state.newest_log_id < last_log_id.current) {
          last_log_id.current = 0 // the server restarted: its log ids start again from 1
        } else if (state.logs.length > 0) {
          last_log_id.current = state.logs[state.logs.length - 1].id
          set_logs((old_logs) => [...old_logs, ...state.logs].slice(-MAX_LOG_LINES))
        }
      } catch {
        if (!stopped) {
          set_gateway_reachable(false)
          set_first_answer_received(true)
        }
      }
      if (!stopped) {
        timer = window.setTimeout(poll, POLL_INTERVAL_MS)
      }
    }

    poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [])

  function clear_logs() {
    set_logs([])
  }

  let connection: Connection = 'online'
  if (!first_answer_received) {
    connection = 'connecting'
  } else if (!gateway_reachable) {
    connection = 'gateway unreachable'
  } else if (status === null || seconds_since_status === null || seconds_since_status > ECU_TIMEOUT_SECONDS) {
    connection = 'ecu not responding'
  }

  return { status, seconds_since_status, connection, logs, clear_logs }
}

export type Gateway = ReturnType<typeof useGateway>

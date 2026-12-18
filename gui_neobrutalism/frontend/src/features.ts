// The ECU features shown on the home page.
// Planned features = what ACTIA's ECUs and diagnostic tools do, and what the internship topic
// (secure remote configuration of an ECU over CAN) involves.
// Sources: actia.co.uk/multidiag, actia.co.uk/multiplexing, ime-actia.de/en/?p=2639 (telematics units)
import {
  CloudDownload,
  DoorOpen,
  Fuel,
  Lightbulb,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export type Feature = {
  slug: string // used in the page address: #/feature/<slug>
  title: string
  description: string // one line, on the home tile
  details: string // a few sentences, on the feature's own page
  icon: LucideIcon
}

// Implemented end to end (it has its own page: #/fuel)
export const FUEL_FEATURE: Feature = {
  slug: 'fuel',
  title: 'Fuel level monitoring',
  description: 'Live fuel level and low-fuel warning, with the threshold and status period set remotely.',
  details: '',
  icon: Fuel,
}

// Each one opens a page with "Will be implemented during the internship"
export const PLANNED_FEATURES: Feature[] = [
  {
    slug: 'secure-access',
    title: 'Secure access',
    description: 'Authenticate the operator before any read or write reaches the ECU.',
    details:
      'Classic CAN has no authentication: an ECU accepts every frame it receives, so remote access has to be controlled at the gateway. ' +
      'Before a read or a write is forwarded to the ECU, the gateway checks who is connected and what they are allowed to change. ' +
      "ACTIA's telematics units likewise include integrated cybersecurity, in compliance with UNECE R155.",
    icon: ShieldCheck,
  },
  {
    slug: 'fault-codes',
    title: 'Fault codes',
    description: "Read and clear the ECU's diagnostic trouble codes (DTC).",
    details:
      'Read the diagnostic trouble codes (DTC) stored by the ECU, show what each one means, and clear them once the fault is fixed. ' +
      "Reading and erasing faults is one of the main functions of ACTIA's Multi-DIAG diagnostic tool; through the gateway, it can be done remotely.",
    icon: TriangleAlert,
  },
  {
    slug: 'parameters-coding',
    title: 'Parameters & coding',
    description: "Read and write the ECU's configuration parameters and coding.",
    details:
      "Read the ECU's configuration parameters and write new values, as the fuel module already does for its warning threshold and status period, extended to the full set of parameters. " +
      'The ECU validates each value before applying it. ' +
      "Parameter reading, ECU configuration and coding are functions of ACTIA's Multi-DIAG tool.",
    icon: SlidersHorizontal,
  },
  {
    slug: 'actuator-tests',
    title: 'Actuator tests',
    description: 'Drive an output on request to check the wiring and the actuator.',
    details:
      'Ask the ECU to drive one of its outputs on request, such as a lamp or a valve, to check the wiring and the actuator without running the whole vehicle function. ' +
      "Actuator testing is one of the functions of ACTIA's Multi-DIAG diagnostic tool.",
    icon: Zap,
  },
  {
    slug: 'door-control',
    title: 'Door control',
    description: 'Door states and settings, as handled by multiplexing ECUs.',
    details:
      'Monitor the state of each door and change door-related settings remotely. ' +
      "Door control is one of the electrical functions that ACTIA's multiplexing systems control and monitor, alongside lighting, heating and wipers.",
    icon: DoorOpen,
  },
  {
    slug: 'lighting-control',
    title: 'Lighting control',
    description: 'Exterior and interior lighting functions of the body ECU.',
    details:
      "Monitor and configure the vehicle's exterior and interior lighting functions. " +
      "Both are among the electrical functions that ACTIA's multiplexing systems control and monitor.",
    icon: Lightbulb,
  },
  {
    slug: 'remote-software-update',
    title: 'Remote software update',
    description: 'Update the ECU software over the air, securely.',
    details:
      "Update the ECU's software remotely, with the new software verified before it is installed. " +
      "ACTIA's telematics units support secure over-the-air (OTA) updates, in compliance with UNECE R156, the UN regulation on software updates.",
    icon: CloudDownload,
  },
]

// The planned feature for a slug, or undefined if there is none
export function find_planned_feature(slug: string) {
  return PLANNED_FEATURES.find((feature) => feature.slug === slug)
}

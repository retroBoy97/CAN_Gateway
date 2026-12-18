"""
Terminal interface for the CAN gateway.
Run on the Pi: python3 terminal.py
"""

import gateway

HELP = """Commands:
  status            show the next status sent by the ECU
  monitor           show every status, until Ctrl+C
  threshold <%>     set the low-fuel threshold, e.g. threshold 30
  delay <ms>        set the time between status messages, e.g. delay 2000
  help              show this list
  quit              exit"""


def print_status(status):
    if status is None:
        print("No status received: ECU not responding")
        return

    fuel, warning, threshold, delay = status
    if warning:
        warning_text = "ON"
    else:
        warning_text = "OFF"
    print(f"Fuel {fuel}% | warning {warning_text} | threshold {threshold}% | delay {delay} ms")


def print_result(result, value_in_use, unit):
    if result == "accepted":
        print(f"Accepted: now {value_in_use}{unit}")
    elif result == "refused":
        print(f"Refused by the ECU (out of range): still {value_in_use}{unit}")
    elif result == "unknown parameter":
        print("The ECU doesn't know this parameter")
    elif result == "invalid value":
        print("Invalid value: doesn't fit in one CAN byte (delay: use a multiple of 100 ms)")
    else:
        print("ECU not responding")


def monitor():
    print("Showing every status, Ctrl+C to stop")
    try:
        while True:
            print_status(gateway.read_status())
    except KeyboardInterrupt:
        print()


def main():
    print(HELP)
    while True:
        words = input("> ").split()
        if len(words) == 0:
            continue
        command = words[0]

        if command == "quit":
            break
        elif command == "help":
            print(HELP)
        elif command == "status":
            print_status(gateway.read_status())
        elif command == "monitor":
            monitor()
        elif command == "threshold" and len(words) == 2 and words[1].isdigit():
            result, value_in_use = gateway.set_threshold(int(words[1]))
            print_result(result, value_in_use, "%")
        elif command == "delay" and len(words) == 2 and words[1].isdigit():
            result, value_in_use = gateway.set_delay(int(words[1]))
            print_result(result, value_in_use, " ms")
        else:
            print("Unknown command, type help")


# Ctrl+C or Ctrl+D at the prompt: exit quietly instead of printing an error
try:
    main()
except (KeyboardInterrupt, EOFError):
    print()

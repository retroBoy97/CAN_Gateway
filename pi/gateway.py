"""
CAN gateway for the tank ECU (Arduino): read its status and change its settings.
"""

import time
import can

# CAN IDs
STATUS_ID = 0x100         # Arduino -> Pi: fuel status
SET_PARAMETER_ID = 0x200  # Pi -> Arduino: set parameter
REPLY_ID = 0x201          # Arduino -> Pi: reply

# Parameter IDs (byte 0 of 0x200)
PARAMETER_THRESHOLD = 0x01  # low-fuel threshold, %
PARAMETER_DELAY = 0x02      # time between two status messages, x100 ms

# The Arduino sends its status and handles commands once per delay_time (max 3 s),
# so wait a bit longer than that before saying it's not responding
TIMEOUT_SECONDS = 3.5


def open_bus():
    """Connect to can0. A connection receives every message sent on the bus after it opens."""
    return can.Bus(interface="socketcan", channel="can0")


def wait_for_message(bus, wanted_id, timeout):
    """Return the next message with this ID, or None if none arrives within timeout seconds."""
    deadline = time.time() + timeout
    while True:
        time_left = deadline - time.time()
        if time_left <= 0:
            return None
        message = bus.recv(timeout=time_left)   # None if nothing arrived in time
        if message is not None and message.arbitration_id == wanted_id:
            return message


def read_status():
    """
    Wait for the next status (0x100) and decode it.
    Returns (fuel %, warning True/False, threshold %, delay ms), or None if none arrives.
    """
    # with: the connection closes by itself at the end of the block
    with open_bus() as bus:
        message = wait_for_message(bus, STATUS_ID, TIMEOUT_SECONDS)

    if message is None:
        return None

    # 0x100 = [fuel %, warning 0/1, threshold %, delay x100 ms]
    fuel = message.data[0]
    warning = message.data[1] == 1
    threshold = message.data[2]
    delay = message.data[3] * 100
    return fuel, warning, threshold, delay


def set_parameter(parameter, value):
    """
    Send 0x200 = [parameter, value] and wait for the 0x201 reply.
    Returns (result, value in use).
    result: "accepted", "refused", "unknown parameter" or "no answer".
    """
    # Open the connection before sending, so the reply can't arrive before we listen
    with open_bus() as bus:
        command = can.Message(arbitration_id=SET_PARAMETER_ID, data=[parameter, value], is_extended_id=False)
        try:
            bus.send(command)
        except can.CanError:
            # The Pi's send queue is full: earlier commands are still waiting for an ECU to acknowledge them
            return "no answer", None
        reply = wait_for_message(bus, REPLY_ID, TIMEOUT_SECONDS)

    if reply is None:
        return "no answer", None

    # 0x201 = [parameter, status, value in use]
    status = reply.data[1]
    value_in_use = reply.data[2]
    if status == 0x00:
        return "accepted", value_in_use
    if status == 0x01:
        return "refused", value_in_use
    return "unknown parameter", value_in_use


def set_threshold(percent):
    """Set the low-fuel threshold (%). Returns (result, threshold in use)."""
    if percent < 0 or percent > 255:          # must fit in one CAN byte
        return "invalid value", None
    return set_parameter(PARAMETER_THRESHOLD, percent)


def set_delay(milliseconds):
    """Set the time between status messages (ms). Returns (result, delay in use in ms)."""
    # The CAN byte holds the delay in units of 100 ms (0..255)
    if milliseconds % 100 != 0 or milliseconds < 0 or milliseconds > 25500:
        return "invalid value", None

    result, value_in_use = set_parameter(PARAMETER_DELAY, milliseconds // 100)
    if value_in_use is not None:
        value_in_use = value_in_use * 100     # back to ms
    return result, value_in_use

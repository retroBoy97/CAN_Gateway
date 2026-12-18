"""
Web server for the CAN gateway GUI (neobrutalism version).
- Serves the web page (dist/, built from frontend/)
- Reads the CAN bus in the background: latest ECU status + logs
- Small API used by the page to read the state and change settings

Run on the Pi:  python3 server.py   then open http://<Pi IP>:5000
"""

import os
import sys
import threading
import time
from datetime import datetime

import can
from flask import Flask, jsonify, request, send_from_directory

# gateway.py (step 6) is in the repo's pi/ folder, next to this version's folder
THIS_FOLDER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(THIS_FOLDER, "..", "pi"))
import gateway  # noqa: E402  (must come after the sys.path line above)

PORT = 5000
PAGE_FOLDER = os.path.join(THIS_FOLDER, "dist")   # created by "npm run build" in frontend/
MAX_LOG_ENTRIES = 500

# The bus currently has a wiring fault: the Arduino sometimes resends the same frame
# several times in a row (~0.2 ms apart). Identical frames closer than this are shown
# as one log line with a repeat count instead of many identical lines.
REPEAT_WINDOW_SECONDS = 0.010

app = Flask(__name__, static_folder=None)

# Shared between the CAN reading thread and the web requests (protected by data_lock)
latest_status = None        # last decoded 0x100, None until the first one arrives
latest_status_time = None   # time.time() when it arrived
log_entries = []            # oldest first, at most MAX_LOG_ENTRIES
next_log_id = 1
data_lock = threading.Lock()

# Only one command to the ECU at a time (two phones clicking at once)
command_lock = threading.Lock()


# ---------- Turning CAN frames into readable log lines ----------

def format_period(milliseconds):
    seconds = milliseconds / 1000
    return f"{seconds:g} s"          # 1000 -> "1 s", 500 -> "0.5 s"


def describe_status(data):
    """0x100 = [fuel %, warning 0/1, threshold %, period x100 ms]"""
    if len(data) < 4:
        return "Status (malformed frame)"
    warning_text = "ON" if data[1] == 1 else "OFF"
    return (f"Status · fuel {data[0]} % · warning {warning_text} · "
            f"threshold {data[2]} % · period {format_period(data[3] * 100)}")


def describe_command(data):
    """0x200 = [parameter, value]"""
    if len(data) < 2:
        return "Set parameter (malformed frame)"
    parameter, value = data[0], data[1]
    if parameter == gateway.PARAMETER_THRESHOLD:
        return f"Set threshold → {value} %"
    if parameter == gateway.PARAMETER_DELAY:
        return f"Set period → {format_period(value * 100)}"
    return f"Set parameter 0x{parameter:02X} → {value}"


def describe_reply(data):
    """0x201 = [parameter, status, value in use]"""
    if len(data) < 3:
        return "Reply (malformed frame)"
    parameter, status, value = data[0], data[1], data[2]

    if parameter == gateway.PARAMETER_THRESHOLD:
        name, value_text = "threshold", f"{value} %"
    elif parameter == gateway.PARAMETER_DELAY:
        name, value_text = "period", format_period(value * 100)
    else:
        return f"Reply · parameter 0x{parameter:02X} unknown to the ECU"

    if status == 0x00:
        return f"Reply · {name} accepted · now {value_text}"
    if status == 0x01:
        return f"Reply · {name} refused (out of range) · still {value_text}"
    return f"Reply · {name} · unexpected status 0x{status:02X}"


# ---------- Background thread: read the CAN bus forever ----------

def add_log_entry(message, source, kind, text):
    """Add a log line, or count a repeat if it's the same frame resent right away."""
    global next_log_id
    data_hex = " ".join(f"{byte:02X}" for byte in message.data)

    if len(log_entries) > 0:
        last = log_entries[-1]
        same_frame = last["can_id"] == message.arbitration_id and last["data_hex"] == data_hex
        if same_frame and message.timestamp - last["last_frame_time"] < REPEAT_WINDOW_SECONDS:
            last["repeat"] += 1
            last["last_frame_time"] = message.timestamp
            return

    log_entries.append({
        "id": next_log_id,
        "time": datetime.fromtimestamp(message.timestamp).strftime("%H:%M:%S.%f")[:-3],
        "source": source,            # "arduino" or "pi"
        "kind": kind,                # "status", "reply" or "command"
        "can_id": message.arbitration_id,
        "data_hex": data_hex,
        "text": text,
        "repeat": 1,
        "last_frame_time": message.timestamp,
    })
    next_log_id += 1
    if len(log_entries) > MAX_LOG_ENTRIES:
        log_entries.pop(0)


def handle_message(message):
    global latest_status, latest_status_time
    can_id = message.arbitration_id
    data = message.data

    with data_lock:
        if can_id == gateway.STATUS_ID:
            if len(data) >= 4:
                latest_status = {
                    "fuel": data[0],
                    "warning": data[1] == 1,
                    "threshold": data[2],
                    "period_ms": data[3] * 100,
                }
                latest_status_time = time.time()
            add_log_entry(message, "arduino", "status", describe_status(data))

        elif can_id == gateway.REPLY_ID:
            add_log_entry(message, "arduino", "reply", describe_reply(data))

        elif can_id == gateway.SET_PARAMETER_ID:
            # Commands sent by any program on the Pi (this page, terminal.py, cansend)
            # come back to this connection once they are on the bus
            add_log_entry(message, "pi", "command", describe_command(data))


def read_can_forever():
    while True:
        try:
            with gateway.open_bus() as bus:
                while True:
                    message = bus.recv()      # waits for the next message
                    if message is not None:
                        handle_message(message)
        except (can.CanError, OSError) as error:
            # e.g. can0 is down: try again in 2 s
            print(f"CAN error: {error}, retrying in 2 s")
            time.sleep(2)


# ---------- API used by the web page ----------

@app.get("/api/state")
def get_state():
    """Latest status + log lines newer than ?after=<id>"""
    after = request.args.get("after", default=0, type=int)

    with data_lock:
        seconds_since_status = None
        if latest_status_time is not None:
            seconds_since_status = round(time.time() - latest_status_time, 2)

        new_entries = []
        for entry in log_entries:
            if entry["id"] <= after:
                continue
            if time.time() - entry["last_frame_time"] < REPEAT_WINDOW_SECONDS:
                break   # repeats may still arrive: send it next time
            new_entries.append({
                "id": entry["id"],
                "time": entry["time"],
                "source": entry["source"],
                "kind": entry["kind"],
                "can_id": f"0x{entry['can_id']:03X}",
                "data_hex": entry["data_hex"],
                "text": entry["text"],
                "repeat": entry["repeat"],
            })

        # Lets the page notice a server restart (ids start again from 1)
        newest_log_id = log_entries[-1]["id"] if len(log_entries) > 0 else 0

        return jsonify({
            "status": latest_status,
            "seconds_since_status": seconds_since_status,
            "logs": new_entries,
            "newest_log_id": newest_log_id,
        })


def read_value():
    """The "value" field of the request's JSON body, or None if missing / not a whole number."""
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return None
    value = body.get("value")
    if not isinstance(value, int) or isinstance(value, bool):
        return None
    return value


@app.post("/api/threshold")
def set_threshold():
    value = read_value()
    if value is None:
        return jsonify({"result": "invalid value", "value_in_use": None}), 400
    with command_lock:
        result, value_in_use = gateway.set_threshold(value)
    return jsonify({"result": result, "value_in_use": value_in_use})


@app.post("/api/period")
def set_period():
    value = read_value()   # in ms
    if value is None:
        return jsonify({"result": "invalid value", "value_in_use": None}), 400
    with command_lock:
        result, value_in_use = gateway.set_delay(value)
    return jsonify({"result": result, "value_in_use": value_in_use})


# ---------- The web page itself ----------

@app.get("/")
def page():
    return send_from_directory(PAGE_FOLDER, "index.html")


@app.get("/<path:file_name>")
def page_files(file_name):
    return send_from_directory(PAGE_FOLDER, file_name)


if __name__ == "__main__":
    threading.Thread(target=read_can_forever, daemon=True).start()
    app.run(host="0.0.0.0", port=PORT, threaded=True)

// Tank ECU: reads the fuel level sender (potentiometer), drives the low-fuel warning (LED),
// sends its status on CAN and applies new settings sent by the Pi (see Messages.md)

#include <SPI.h>       // Arduino's built-in SPI support
#include <mcp2515.h>   // autowp-mcp2515 library: MCP2515 commands
#include <EEPROM.h>    // Arduino's built-in EEPROM support: settings survive restarts

const int POTENTIOMETER_PIN = A0;  // potentiometer middle leg
const int LED_PIN = 7;             // LED through its resistor

// CAN module
const int CAN_CS_PIN = 10;         // module CS
const int INT_PIN = 2;             // module INT: goes to 0 when a message is waiting

MCP2515 mcp2515(CAN_CS_PIN);       // the library talks to the module through CS on D10

// CAN IDs
const uint32_t STATUS_ID        = 0x100;  // Arduino -> Pi: fuel status
const uint32_t SET_PARAMETER_ID = 0x200;  // Pi -> Arduino: set parameter
const uint32_t REPLY_ID         = 0x201;  // Arduino -> Pi: reply

// Parameter IDs (byte 0 of 0x200)
const uint8_t PARAMETER_THRESHOLD = 0x01; // low-fuel threshold, %
const uint8_t PARAMETER_DELAY     = 0x02; // time between two status messages, x100 ms

// Reply status (byte 1 of 0x201)
const uint8_t STATUS_ACCEPTED = 0x00;
const uint8_t STATUS_REFUSED  = 0x01; // value out of range
const uint8_t STATUS_UNKNOWN  = 0x02; // unknown parameter ID

// Allowed ranges and defaults
const uint8_t THRESHOLD_MIN     = 5;  // %
const uint8_t THRESHOLD_MAX     = 50; // %
const uint8_t THRESHOLD_DEFAULT = 20; // %
const uint16_t DELAY_MIN        = 1000;  // ms = 0.1 s
const uint16_t DELAY_MAX        = 3000; // ms = 2 s
const uint16_t DELAY_DEFAULT    = 1000; // ms = 1 s

// EEPROM addresses (1 byte each)
const int EEPROM_THRESHOLD_ADDRESS = 0;
const int EEPROM_DELAY_ADDRESS     = 1;

// Settings in use: loaded from EEPROM at startup, changed by the Pi
uint8_t low_fuel_threshold;        // %
unsigned long delay_time;          // ms between two status messages

// Set by the interrupt, cleared in loop().
volatile bool message_waiting = false;

// Interrupt: only note that a message is waiting, the reading is done in loop()
void on_can_interrupt() {
  message_waiting = true;
}

void setup() {
  Serial.begin(9600);
  pinMode(LED_PIN, OUTPUT);

  // Settings: load from EEPROM, use the defaults if never saved (a new EEPROM holds 0xFF = 255)
  low_fuel_threshold = EEPROM.read(EEPROM_THRESHOLD_ADDRESS);
  if (low_fuel_threshold < THRESHOLD_MIN || low_fuel_threshold > THRESHOLD_MAX) {
    low_fuel_threshold = THRESHOLD_DEFAULT;
  }

  delay_time = EEPROM.read(EEPROM_DELAY_ADDRESS) * 100UL;  // EEPROM keeps x100 ms (1 byte), convert to ms
  if (delay_time < DELAY_MIN || delay_time > DELAY_MAX) {
    delay_time = DELAY_DEFAULT;
  }

  Serial.print("Settings: threshold=");
  Serial.print(low_fuel_threshold);
  Serial.print("%  delay=");
  Serial.print(delay_time);
  Serial.println("ms");

  // Reset the MCP2515 and check it answers
  if (!(mcp2515.reset() == MCP2515::ERROR_OK)) {
    Serial.println("MCP2515 not responding: check VCC, GND, CS, SI, SO, SCK");
    while (true) {}                // stop here on purpose
  }

  // Bus speed: 500 kbit/s, calculated from the 8 MHz crystal
  if (!(mcp2515.setBitrate(CAN_500KBPS, MCP_8MHZ) == MCP2515::ERROR_OK)) {
    Serial.println("setBitrate failed");
    while (true) {}                // stop here on purpose
  }

  // Normal mode: real communication on the CAN wires
  if (!(mcp2515.setNormalMode() == MCP2515::ERROR_OK)) {
    Serial.println("normal mode failed");
    while (true) {}                // stop here on purpose
  }

  // INT: interrupt when it falls to 0 (a message is waiting)
  pinMode(INT_PIN, INPUT);
  attachInterrupt(digitalPinToInterrupt(INT_PIN), on_can_interrupt, FALLING);

  Serial.println("MCP2515 OK: 500 kbit/s, 8 MHz crystal, normal mode");
}

void loop() {
  // 1) Commands from the Pi.
  //    digitalRead is a safety net: if INT was already at 0 (e.g. after a bus error),
  //    no new falling edge comes, so the interrupt alone would never fire again
  if (message_waiting || digitalRead(INT_PIN) == LOW) {
    message_waiting = false;
    read_all_messages();
  }

  // 2) Fuel level and low-fuel warning
  int raw = analogRead(POTENTIOMETER_PIN);  // 0..1023
  int fuel = map(raw, 0, 1023, 0, 100);     // 0..100 %

  bool warning = fuel < low_fuel_threshold;
  digitalWrite(LED_PIN, warning ? HIGH : LOW);

  Serial.print("raw=");
  Serial.print(raw);
  Serial.print("  fuel=");
  Serial.print(fuel);
  Serial.print("%  warning=");
  Serial.print(warning ? "ON" : "OFF");
  Serial.print("  threshold=");
  Serial.print(low_fuel_threshold);
  Serial.print("%  delay=");
  Serial.print(delay_time);
  Serial.println("ms");

  // 3) Status on CAN: ID 0x100, data = [fuel %, warning 0/1, threshold %, delay x100 ms]
  can_frame message;
  message.can_id = STATUS_ID;
  message.can_dlc = 4;
  message.data[0] = fuel;
  message.data[1] = warning;
  message.data[2] = low_fuel_threshold;
  message.data[3] = delay_time / 100;
  if (!(mcp2515.sendMessage(&message) == MCP2515::ERROR_OK)) {
    Serial.println("send failed");
  }

  // 4) Wait before the next status (the Pi can change delay_time)
  delay(delay_time);
}

// Read every waiting message: INT only rises again when none are left
void read_all_messages() {
  can_frame received;
  while (mcp2515.readMessage(&received) == MCP2515::ERROR_OK) {
    if (received.can_id == SET_PARAMETER_ID) {
      handle_set_parameter(received);
    }
  }

  // Bus errors also pull INT to 0: clear them so INT can rise again
  mcp2515.clearERRIF();
  mcp2515.clearMERR();
}

// 0x200 = [parameter ID, value]: check the value, apply it, save it, reply
void handle_set_parameter(can_frame command) {
  if (command.can_dlc < 2) {
    return;                        // no parameter ID + value: malformed, ignored
  }

  uint8_t parameter = command.data[0];
  uint8_t value = command.data[1];

  if (parameter == PARAMETER_THRESHOLD) {
    if (value >= THRESHOLD_MIN && value <= THRESHOLD_MAX) {
      low_fuel_threshold = value;
      EEPROM.update(EEPROM_THRESHOLD_ADDRESS, value);  // only writes if the value changed
      send_reply(parameter, STATUS_ACCEPTED, low_fuel_threshold);
    } else {
      send_reply(parameter, STATUS_REFUSED, low_fuel_threshold);
    }
  } else if (parameter == PARAMETER_DELAY) {
    unsigned long new_delay = value * 100UL;        // CAN byte is in x100 ms, convert to ms
    if (new_delay >= DELAY_MIN && new_delay <= DELAY_MAX) {
      delay_time = new_delay;
      EEPROM.update(EEPROM_DELAY_ADDRESS, value);      // EEPROM keeps x100 ms (1 byte), only writes if changed
      send_reply(parameter, STATUS_ACCEPTED, value);
    } else {
      send_reply(parameter, STATUS_REFUSED, delay_time / 100);
    }
  } else {
    send_reply(parameter, STATUS_UNKNOWN, 0);
  }
}

// 0x201 = [parameter ID, status, value now in use]
void send_reply(uint8_t parameter, uint8_t status, uint8_t value) {
  can_frame reply;
  reply.can_id = REPLY_ID;
  reply.can_dlc = 3;
  reply.data[0] = parameter;
  reply.data[1] = status;
  reply.data[2] = value;
  if (!(mcp2515.sendMessage(&reply) == MCP2515::ERROR_OK)) {
    Serial.println("reply send failed");
  }

  Serial.print("Command: parameter=");
  Serial.print(parameter);
  if (status == STATUS_ACCEPTED) {
    Serial.print(" accepted");
  } else if (status == STATUS_REFUSED) {
    Serial.print(" refused (out of range)");
  } else {
    Serial.print(" unknown parameter");
  }
  Serial.print(", value in use=");
  Serial.println(value);
}

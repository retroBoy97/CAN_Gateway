// Tank ECU: reads the fuel level sender (potentiometer), drives the low-fuel warning (LED),
// sends the fuel level on CAN every second

#include <SPI.h>       // Arduino's built-in SPI support
#include <mcp2515.h>   // autowp-mcp2515 library: MCP2515 commands

const int POTENTIOMETER_PIN = A0;            // potentiometer middle leg
const int LED_PIN = 7;             // LED through its resistor
const int LOW_FUEL_THRESHOLD = 20; // %

// CAN module
const int CAN_CS_PIN = 10;         // module CS

MCP2515 mcp2515(CAN_CS_PIN);       // the library talks to the module through CS on D10

void setup() {
  Serial.begin(9600);
  pinMode(LED_PIN, OUTPUT);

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

  Serial.println("MCP2515 OK: 500 kbit/s, 8 MHz crystal, normal mode");
}

void loop() {
  int raw = analogRead(POTENTIOMETER_PIN);           // 0..1023
  int fuel = map(raw, 0, 1023, 0, 100);    // 0..100 %

  bool warning = fuel < LOW_FUEL_THRESHOLD;
  digitalWrite(LED_PIN, warning ? HIGH : LOW);

  Serial.print("raw=");
  Serial.print(raw);
  Serial.print("  fuel=");
  Serial.print(fuel);
  Serial.print("%  warning=");
  Serial.println(warning ? "ON" : "OFF");

  // Send the fuel level on CAN: ID 0x100, data = [fuel %, warning 0/1]
  can_frame message;
  message.can_id = 0x100;
  message.can_dlc = 2;
  message.data[0] = fuel;
  message.data[1] = warning;
  if (!(mcp2515.sendMessage(&message) == MCP2515::ERROR_OK)) {
    Serial.println("send failed");
  }

  delay(1000);
}

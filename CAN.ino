// Test: potentiometer (fuel level sender) + LED (low-fuel warning light)

const int POTENTIOMETER_PIN = A0;            // potentiometer middle leg
const int LED_PIN = 7;             // LED through its resistor
const int LOW_FUEL_THRESHOLD = 20; // %

void setup() {
  Serial.begin(9600);
  pinMode(LED_PIN, OUTPUT);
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

  delay(1000);
}

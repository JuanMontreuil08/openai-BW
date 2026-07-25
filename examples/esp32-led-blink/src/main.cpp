#include <Arduino.h>

namespace {
constexpr uint8_t kLedPin = 23;
constexpr unsigned long kBlinkIntervalMs = 1000;
}  // namespace

void setup() {
  pinMode(kLedPin, OUTPUT);
  digitalWrite(kLedPin, LOW);

  Serial.begin(115200);
  Serial.println("ESP32 LED blink started");
}

void loop() {
  digitalWrite(kLedPin, HIGH);
  Serial.println("LED ON");
  delay(kBlinkIntervalMs);

  digitalWrite(kLedPin, LOW);
  Serial.println("LED OFF");
  delay(kBlinkIntervalMs);
}

/*
   RP2040 Hardware Test - Blink GP15 & GP16 LEDs
   
   Chương trình kiểm tra kết nối phần cứng độc lập.
   Tự động nháy xen kẽ 2 đèn LED ở GP15 và GP16 mà không cần kết nối Serial.
*/

const int LED_LEFT_PIN = 15;  // Chân GP15
const int LED_RIGHT_PIN = 16; // Chân GP16

void setup() {
  pinMode(LED_LEFT_PIN, OUTPUT);
  pinMode(LED_RIGHT_PIN, OUTPUT);
}

void loop() {
  // Bật LED trái, tắt LED phải
  digitalWrite(LED_LEFT_PIN, HIGH);
  digitalWrite(LED_RIGHT_PIN, LOW);
  delay(500); // Đợi 0.5 giây
  
  // Tắt LED trái, bật LED phải
  digitalWrite(LED_LEFT_PIN, LOW);
  digitalWrite(LED_RIGHT_PIN, HIGH);
  delay(500); // Đợi 0.5 giây
}

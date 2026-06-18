/*
   RP2040 LED Controller
   
   Bật/tắt 2 đèn LED kết nối ở chân GP15 và GP16.
   Nhận dữ liệu từ cổng Serial (USB) định dạng: "LED:<left_val>,<right_val>\n"
   Trong đó:
     - left_val/right_val > 0: Bật đèn (HIGH).
     - left_val/right_val = 0: Tắt đèn (LOW).
*/

// Định nghĩa chân cắm LED
const int LED_LEFT_PIN = 15;  // Chân GP15 cho LED trái
const int LED_RIGHT_PIN = 16; // Chân GP16 cho LED phải

void setup() {
  // Khởi tạo Serial tốc độ 115200 baud
  Serial.begin(115200);
  
  // Thiết lập chân LED là OUTPUT
  pinMode(LED_LEFT_PIN, OUTPUT);
  pinMode(LED_RIGHT_PIN, OUTPUT);
  
  // Ban đầu tắt hoàn toàn cả 2 đèn
  digitalWrite(LED_LEFT_PIN, LOW);
  digitalWrite(LED_RIGHT_PIN, LOW);
}

void loop() {
  // Đọc dữ liệu từ Serial nếu có
  if (Serial.available() > 0) {
    // Đọc đến ký tự xuống dòng
    String input = Serial.readStringUntil('\n');
    input.trim();
    
    // Kiểm tra định dạng bắt đầu bằng "LED:"
    if (input.startsWith("LED:")) {
      int commaIndex = input.indexOf(',');
      if (commaIndex > 0) {
        // Tách giá trị điều khiển LED
        String leftStr = input.substring(4, commaIndex);
        String rightStr = input.substring(commaIndex + 1);
        
        int leftVal = leftStr.toInt();
        int rightVal = rightStr.toInt();
        
        // Điều khiển Bật/Tắt LED bằng tín hiệu kỹ thuật số
        digitalWrite(LED_LEFT_PIN, leftVal > 0 ? HIGH : LOW);
        digitalWrite(LED_RIGHT_PIN, rightVal > 0 ? HIGH : LOW);
      }
    }
  }
}

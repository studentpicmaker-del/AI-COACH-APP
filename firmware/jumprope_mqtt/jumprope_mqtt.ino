/*
 * 跳繩感測器（Wi-Fi ＋ MQTT 版）── 先用 Wemos D1 R1 測試，之後可直接換 ESP32-C3
 * 功能：算跳繩次數、動作完整度、節奏，透過 Wi-Fi 送到雲端公布欄（MQTT），
 *       App（AI健康教練 → 運動 → 連接感測器 → Wi-Fi 感測器）輸入配對碼就能即時顯示。
 *
 * ── 第一次使用 ───────────────────────────────
 *   1. Arduino IDE → 工具 → 管理程式庫 → 搜尋「PubSubClient」（作者 Nick O'Leary）→ 安裝。
 *   2. 開發板：
 *        Wemos D1 R1  → 「LOLIN(WeMos) D1 R1」（esp8266 套件）
 *        ESP32-C3     → 「ESP32C3 Dev Module」，並開「USB CDC On Boot：Enabled」
 *   3. 在下面「① Wi-Fi 設定」填上 Wi-Fi 名稱和密碼，可以填很多組（只能用 2.4GHz 的 Wi-Fi）。
 *   4. 上傳後打開「序列埠監控窗」（115200），會看到：
 *        Wi-Fi 已連線
 *        配對碼：7K3Q      ← 把這 4 個字輸入 App
 *
 * ── 換地方、有新的 Wi-Fi 時（不用重燒）─────────
 *   插電後找不到存過的 Wi-Fi，板子會開一個熱點「AICoach-配對碼」（密碼 CHANGE_ME）。
 *   手機連上去 → 跳出設定頁 → 選 Wi-Fi、輸入密碼 → 儲存。板子會永久記住，最多 8 組。
 *   想在有 Wi-Fi 時先新增別的：在序列埠監控窗輸入 w。
 *
 * ── 接線 ─────────────────────────────────────
 *   MPU-6050   Wemos D1 R1                    ESP32-C3 Super Mini
 *   VCC     →  3.3V                           3.3V
 *   GND     →  GND                            GND
 *   SDA     →  板子上標「SDA」的腳（=GPIO4）   GPIO8
 *   SCL     →  板子上標「SCL」的腳（=GPIO5）   GPIO9
 *   （D1 R1 的 SDA/SCL 在 AREF 旁邊；也可以接 D14=SDA、D15=SCL）
 *
 * ── 和 App 溝通的格式（和藍牙版 motion_chip.ino 一樣）──────
 *   感測器 → App（頻道 aicoach/配對碼/up）："C,次數,完整度%,節奏星數"
 *   App → 感測器（頻道 aicoach/配對碼/cmd）："S,編號" 開始、"P" 暫停、"B" 查電量
 *   上線狀態（頻道 aicoach/配對碼/status）："online" / "offline"
 *   目前只做跳繩；不管 App 選哪種運動，都先用跳繩的方法計數。
 */
#include <Wire.h>
#include <PubSubClient.h>
#if defined(ESP8266)
  #include <ESP8266WiFi.h>
  #include <ESP8266WiFiMulti.h>
  ESP8266WiFiMulti wifiMulti;
  const int PIN_SDA = 4, PIN_SCL = 5;
#else
  #include <WiFi.h>
  #include <WiFiMulti.h>
  WiFiMulti wifiMulti;
  const int PIN_SDA = 8, PIN_SCL = 9;
#endif

#include "wifi_setup.h"   // 用手機新增 Wi-Fi，不用重燒

// ========== ① Wi-Fi 設定（可以存很多組；之後新增請直接用手機，不必改這裡）==========
// 開機時會掃描附近，自動連「有存過、而且訊號最強」的那一個；斷線也會自動重找。
// 要新增就多加一行 {"名稱", "密碼"},　沒有密碼的 Wi-Fi 密碼留空 ""。
// 大小寫、空格都要一樣；只能用 2.4GHz。
struct WifiItem { const char* name; const char* pass; };
const WifiItem WIFI_LIST[] = {
  {"", ""},     // 填上自己的 Wi-Fi 名稱、密碼（不要把填好的版本上傳到公開的地方）
  {"", ""},
  {"", ""},
  {"", ""},
};
// ===============================================

// 雲端公布欄：HiveMQ 免費公開 broker（不用註冊）
const char* MQTT_HOST = "broker.hivemq.com";
const int   MQTT_PORT = 1883;

// 跳繩計數參數（11/30 實測調整：每下有一大一小兩個波峰，小的在大的後 0.2–0.3 秒）
float HIGH_TH = 0.80;      // 上門檻（g）
float LOW_TH  = 0.25;      // 下門檻（g）
unsigned long MIN_GAP = 380;   // 兩下波峰最短間隔（毫秒）

const uint8_t MPU = 0x68;
WiFiClient net;
PubSubClient mqtt(net);
char code[5];               // 配對碼（4 個字）
char tUp[40], tCmd[40], tStatus[40];

bool running = false, above = false;
int reps = 0, goodReps = 0;
float base = 1.0, peak = 0, avgPeak = 0, avgGap = 0, gapVar = 0;
unsigned long peakMs = 0, lastRepMs = 0, lastSendMs = 0;

// ---------- 配對碼：由晶片編號產生，每塊板子固定不變 ----------
void makeCode() {
#if defined(ESP8266)
  uint32_t id = ESP.getChipId();
#else
  uint64_t mac = ESP.getEfuseMac();
  uint32_t id = (uint32_t)(mac >> 24) ^ (uint32_t)mac;
#endif
  const char* A = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";   // 去掉容易看錯的 0 O 1 I L
  for (int i = 0; i < 4; i++) { code[i] = A[id % 31]; id /= 31; }
  code[4] = 0;
  snprintf(tUp, sizeof(tUp), "aicoach/%s/up", code);
  snprintf(tCmd, sizeof(tCmd), "aicoach/%s/cmd", code);
  snprintf(tStatus, sizeof(tStatus), "aicoach/%s/status", code);
}

// ---------- MPU-6050 ----------
void wr(uint8_t r, uint8_t v) { Wire.beginTransmission(MPU); Wire.write(r); Wire.write(v); Wire.endTransmission(); }
bool readAcc(float& ax, float& ay, float& az) {
  Wire.beginTransmission(MPU); Wire.write(0x3B);
  if (Wire.endTransmission(false) != 0) return false;
  if (Wire.requestFrom(MPU, (uint8_t)6) != 6) return false;
  int16_t v[3];
  for (int i = 0; i < 3; i++) { int16_t hi = Wire.read(); v[i] = (hi << 8) | Wire.read(); }
  ax = v[0] / 4096.0; ay = v[1] / 4096.0; az = v[2] / 4096.0;   // ±8g
  return true;
}

// ---------- 送資料給 App ----------
void sendStatus() {
  int quality = reps ? (100 * goodReps / reps) : 0;
  int stars = 0;
  if (reps >= 3 && avgGap > 0) {
    float cv = sqrt(gapVar) / avgGap;            // 間隔越穩定，cv 越小
    stars = cv < 0.08 ? 5 : cv < 0.15 ? 4 : cv < 0.25 ? 3 : cv < 0.4 ? 2 : 1;
  }
  char buf[32];
  snprintf(buf, sizeof(buf), "C,%d,%d,%d", reps, quality, stars);
  mqtt.publish(tUp, buf);
  lastSendMs = millis();
  Serial.print(F("→ App：")); Serial.println(buf);
}
void sendBattery() { mqtt.publish(tUp, "B,100"); }   // 目前用 USB 供電，固定回 100

void startCount() {
  reps = goodReps = 0; above = false; base = 1.0;
  peak = avgPeak = avgGap = gapVar = 0; lastRepMs = 0;
  running = true;
  sendStatus();
}

// ---------- 收到 App 的指令 ----------
void onMessage(char* topic, byte* payload, unsigned int len) {
  String c; for (unsigned int i = 0; i < len; i++) c += (char)payload[i];
  c.trim();
  Serial.print(F("← App：")); Serial.println(c);
  if (c.startsWith("S")) startCount();
  else if (c == "P") { running = false; sendStatus(); }
  else if (c == "B") sendBattery();
}

// ---------- 連線 ----------
void setupWiFi() {
  WiFi.persistent(false);              // 名單以程式裡的為準
  WiFi.mode(WIFI_STA);
#if defined(ESP32)
  // ESP32-C3 Super Mini 的天線很小，預設發射功率太大反而連不上，降低功率比較穩
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
#endif
  Serial.println(F("存好的 Wi-Fi："));
  for (const SavedWifi& w : saved.item) {      // 用手機新增的
    if (!w.name[0]) continue;
    wifiMulti.addAP(w.name, w.pass[0] ? w.pass : nullptr);
    Serial.print(F("  - ")); Serial.println(w.name);
  }
  for (const WifiItem& w : WIFI_LIST) {
    if (!w.name[0] || isSaved(w.name)) continue;   // 沒填、或手機已設定過的跳過
    wifiMulti.addAP(w.name, w.pass[0] ? w.pass : nullptr);
    Serial.print(F("  - ")); Serial.println(w.name);
  }
}
void connectWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  Serial.println(F("尋找附近存過的 Wi-Fi…"));
  if (wifiMulti.run(10000) == WL_CONNECTED) {
    Serial.print(F("Wi-Fi 已連線：")); Serial.print(WiFi.SSID());
    Serial.print(F("，IP：")); Serial.println(WiFi.localIP());
    closeSetup();
  } else Serial.println(F("附近沒有連得上的 Wi-Fi：檢查名稱、密碼，以及是不是 2.4GHz。稍後重試…"));
}
void connectMqtt() {
  if (mqtt.connected() || WiFi.status() != WL_CONNECTED) return;
  static unsigned long lastTry = 0;
  if (millis() - lastTry < 3000) return;
  lastTry = millis();
  char cid[24]; snprintf(cid, sizeof(cid), "aicoach-%s-%lu", code, millis() % 10000);
  // 斷線時公布欄會自動幫我們貼上 "offline"
  if (mqtt.connect(cid, nullptr, nullptr, tStatus, 0, true, "offline")) {
    mqtt.publish(tStatus, "online", true);
    mqtt.subscribe(tCmd);
    Serial.println(F("雲端公布欄已連線"));
    Serial.print(F("配對碼：")); Serial.println(code);
    sendStatus();
  } else {
    Serial.print(F("雲端公布欄連不上，錯誤碼 ")); Serial.println(mqtt.state());
  }
}

// ---------- 跳繩計數（以波峰為準）----------
void countRep(unsigned long now) {
  reps++;
  bool good;
  if (reps <= 3) { avgPeak += (peak - avgPeak) / reps; good = true; }   // 前 3 下當標準
  else { good = peak >= 0.6 * avgPeak; avgPeak = 0.9 * avgPeak + 0.1 * peak; }
  if (good) goodReps++;
  if (lastRepMs > 0) {
    float gap = peakMs - lastRepMs;
    if (avgGap == 0) avgGap = gap;
    float d = gap - avgGap;
    avgGap += 0.2 * d;
    gapVar = 0.8 * (gapVar + 0.2 * d * d);
  }
  lastRepMs = peakMs;
  sendStatus();
}

void process(float ax, float ay, float az, unsigned long now) {
  float mag = sqrt(ax * ax + ay * ay + az * az);
  base = 0.98 * base + 0.02 * mag;
  float signal = fabs(mag - base);              // 晃動大小
  if (!running) return;
  if (!above) {
    if (signal > HIGH_TH) { above = true; peak = signal; peakMs = now; }
  } else {
    if (signal > peak) { peak = signal; peakMs = now; }
    if (signal < LOW_TH) {
      above = false;
      if (lastRepMs == 0 || peakMs - lastRepMs >= MIN_GAP) countRep(now);
    }
  }
}

void setup() {
  Serial.begin(115200);
#if defined(ESP32)
  // C3 用 USB 當序列埠：等電腦的序列埠監控窗接上（最多 4 秒），開機訊息才不會漏掉
  unsigned long w = millis();
  while (!Serial && millis() - w < 4000) delay(10);
  delay(300);
#else
  delay(500);
#endif
  Serial.println(F("\n=== 跳繩感測器（Wi-Fi ＋ MQTT）==="));
  makeCode();
  Wire.begin(PIN_SDA, PIN_SCL);
  Wire.setClock(400000);
  Wire.beginTransmission(MPU);
  if (Wire.endTransmission() != 0) Serial.println(F("⚠️ 找不到 MPU-6050，請檢查 SDA/SCL 接線"));
  wr(0x6B, 0x00);   // 叫醒
  wr(0x1A, 0x03);   // 低通濾波約 44Hz
  wr(0x1C, 0x10);   // ±8g
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMessage);
  mqtt.setKeepAlive(20);
  loadSaved();
  setupWiFi();
  connectWiFi();
  if (WiFi.status() != WL_CONNECTED) openSetup(code);
  Serial.print(F("配對碼：")); Serial.println(code);
}

void loop() {
  static unsigned long lastWifiTry = 0;
  static int wifiFails = 0;
  loopSetup();
  if (WiFi.status() == WL_CONNECTED) wifiFails = 0;
  // 設定熱點開著時改成每分鐘找一次；有手機正在設定就先不找，免得打斷
  else if (millis() - lastWifiTry > (setupOpen ? 60000UL : 10000UL) && !(setupOpen && WiFi.softAPgetStationNum() > 0)) {
    connectWiFi();
    lastWifiTry = millis();
    if (WiFi.status() != WL_CONNECTED && ++wifiFails >= 2) openSetup(code);
  }
  connectMqtt();
  mqtt.loop();

  // 也可以在序列埠監控窗輸入 s 開始、p 暫停（沒有 App 時測試用）
  if (Serial.available()) {
    char c = tolower(Serial.read());
    if (c == 's') startCount(); else if (c == 'p') { running = false; sendStatus(); }
    else if (c == 'w') openSetup(code);        // 手動打開 Wi-Fi 設定熱點
  }

  static unsigned long nextMs = 0;
  unsigned long now = millis();
  if ((long)(now - nextMs) >= 0) {
    nextMs = now + 20;                          // 每秒 50 筆
    float ax, ay, az;
    if (readAcc(ax, ay, az)) process(ax, ay, az, now);
  }
  // 每 10 秒在序列埠印一次狀態，方便確認板子有在跑
  static unsigned long lastLog = 0;
  if (now - lastLog > 10000) {
    lastLog = now;
    Serial.print(F("[狀態] Wi-Fi：")); Serial.print(WiFi.status() == WL_CONNECTED ? F("已連線") : F("未連線"));
    Serial.print(F("  雲端：")); Serial.print(mqtt.connected() ? F("已連線") : F("未連線"));
    Serial.print(F("  配對碼：")); Serial.println(code);
  }
  // 每 5 秒回報一次目前狀態（App 剛連上時也能馬上看到數字）
  if (mqtt.connected() && now - lastSendMs > 5000) sendStatus();
  // 每 30 秒重新貼一次 online：板子重開機時，舊連線遲來的 offline 會蓋掉它，這樣能自動更正
  static unsigned long lastOnline = 0;
  if (mqtt.connected() && now - lastOnline > 30000) { lastOnline = now; mqtt.publish(tStatus, "online", true); }
}

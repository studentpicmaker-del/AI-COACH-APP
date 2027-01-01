// 用手機設定 Wi-Fi（不用重燒程式）
// 找不到存過的 Wi-Fi 時，板子會自己開一個熱點「AICoach-配對碼」。
// 手機連上去後會跳出設定網頁，選 Wi-Fi、輸入密碼，板子就會永久記住（斷電也不會忘）。
#pragma once
#include <EEPROM.h>
#include <DNSServer.h>
#if defined(ESP8266)
  #include <ESP8266WebServer.h>
  ESP8266WebServer web(80);
#else
  #include <WebServer.h>
  WebServer web(80);
#endif

const char* SETUP_PASS = "CHANGE_ME";   // 設定熱點的密碼（至少 8 個字，請改成自己的）
const int   MAX_SAVED = 8;               // 最多記住幾組，滿了會忘掉最舊的
const uint32_t SAVE_MAGIC = 0xA1C0AC01;

struct SavedWifi { char name[33]; char pass[65]; };
struct SavedData { uint32_t magic; SavedWifi item[MAX_SAVED]; };
SavedData saved;                         // 依新到舊排列，name 空白 = 沒有

DNSServer dns;
bool setupOpen = false;                  // 設定熱點是不是開著
unsigned long restartAt = 0;
String nearby;                           // 附近 Wi-Fi 的選單（HTML）

// ---------- 永久記憶 ----------
void loadSaved() {
  EEPROM.begin(sizeof(SavedData));
  EEPROM.get(0, saved);
  if (saved.magic != SAVE_MAGIC) { memset(&saved, 0, sizeof(saved)); saved.magic = SAVE_MAGIC; }
  for (SavedWifi& w : saved.item) { w.name[32] = 0; w.pass[64] = 0; }
}
bool writeSaved() { EEPROM.put(0, saved); return EEPROM.commit(); }
void forgetAt(int i) {
  for (; i < MAX_SAVED - 1; i++) saved.item[i] = saved.item[i + 1];
  memset(&saved.item[MAX_SAVED - 1], 0, sizeof(SavedWifi));
}
bool isSaved(const char* name) {
  for (const SavedWifi& w : saved.item) if (w.name[0] && !strcmp(w.name, name)) return true;
  return false;
}
bool rememberWifi(const String& name, const String& pass) {
  for (int i = MAX_SAVED - 1; i >= 0; i--) if (name == saved.item[i].name) forgetAt(i);   // 同名 → 更新密碼
  for (int i = MAX_SAVED - 1; i > 0; i--) saved.item[i] = saved.item[i - 1];
  memset(&saved.item[0], 0, sizeof(SavedWifi));
  strncpy(saved.item[0].name, name.c_str(), 32);
  strncpy(saved.item[0].pass, pass.c_str(), 64);
  return writeSaved();
}

// ---------- 設定網頁 ----------
String esc(const String& s) {
  String o;
  for (unsigned int i = 0; i < s.length(); i++) {
    char c = s[i];
    if (c == '&') o += F("&amp;"); else if (c == '<') o += F("&lt;"); else if (c == '>') o += F("&gt;");
    else if (c == '"') o += F("&quot;"); else if (c == '\'') o += F("&#39;"); else o += c;
  }
  return o;
}
void scanNearby() {
  nearby = "";
  int n = WiFi.scanNetworks();
  String seen = "\n";
  for (int i = 0; i < n && i < 25; i++) {
    String s = WiFi.SSID(i);
    if (!s.length() || seen.indexOf("\n" + s + "\n") >= 0) continue;
    seen += s + "\n";
    nearby += "<option value=\"" + esc(s) + "\">" + esc(s) + "</option>";
  }
  WiFi.scanDelete();
}
void sendPage(const String& body) {
  String h = F("<!doctype html><html lang=zh-Hant><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'>"
    "<title>感測器 Wi-Fi 設定</title><style>body{font:18px -apple-system,sans-serif;margin:0 auto;padding:20px;max-width:420px;background:#f5f6f7;color:#1c2024}"
    "h1{font-size:24px}h2{font-size:18px;margin-top:28px}label{display:block;margin:14px 0 6px}select,input,button{font:inherit;width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #ccd2d7;background:#fff}"
    "button{background:#1f9d6a;color:#fff;border:0;font-weight:700;margin-top:18px}.r{display:flex;align-items:center;gap:10px;margin:8px 0}.r span{flex:1;overflow-wrap:anywhere}.r button{width:auto;margin:0;background:#fff;color:#c53030;border:1px solid #c53030;padding:8px 14px}</style>");
  web.send(200, "text/html; charset=utf-8", h + body);
}
void pageHome() {
  String b = F("<h1>感測器 Wi-Fi 設定</h1><form method=post action=/save><label>選擇 Wi-Fi</label><select name=s><option value=''>── 請選擇 ──</option>");
  b += nearby;
  b += F("</select><label>清單沒有的話，自己輸入名稱</label><input name=n maxlength=32 autocapitalize=off autocorrect=off>"
         "<label>密碼（沒有密碼就留空）</label><input name=p maxlength=63 autocapitalize=off autocorrect=off><button>儲存並連線</button></form>");
  bool any = false;
  for (int i = 0; i < MAX_SAVED; i++) {
    if (!saved.item[i].name[0]) continue;
    if (!any) { b += F("<h2>已記住的 Wi-Fi</h2>"); any = true; }
    b += "<form class=r method=post action=/del><span>" + esc(saved.item[i].name) + "</span><input type=hidden name=s value=\"" + esc(saved.item[i].name) + "\"><button>刪除</button></form>";
  }
  sendPage(b);
}
void pageSave() {
  String s = web.arg("n"); s.trim();
  if (!s.length()) s = web.arg("s");
  String p = web.arg("p");
  if (!s.length() || s.length() > 32 || (p.length() && p.length() < 8) || p.length() > 63) {
    sendPage(F("<h1>還不能儲存</h1><p>請選擇或輸入 Wi-Fi 名稱；密碼要 8 個字以上，沒有密碼就留空。</p><p><a href='/'>回上一頁</a></p>"));
    return;
  }
  if (!rememberWifi(s, p)) { sendPage(F("<h1>儲存失敗</h1><p><a href='/'>再試一次</a></p>")); return; }
  sendPage("<h1>已記住「" + esc(s) + "」</h1><p>感測器正在重新啟動並連線，這個熱點會消失。</p><p>如果約 30 秒後熱點又出現，代表密碼打錯了，請再連上來重設一次。</p>");
  restartAt = millis() + 2000;
}
void pageDel() {
  String s = web.arg("s");
  for (int i = MAX_SAVED - 1; i >= 0; i--) if (s.length() && s == saved.item[i].name) forgetAt(i);
  writeSaved();
  web.sendHeader("Location", "/"); web.send(303, "text/plain", "");
}

// ---------- 開關設定熱點 ----------
void openSetup(const char* code) {
  if (setupOpen) return;
  static bool routes = false;
  WiFi.mode(WIFI_AP_STA);
  scanNearby();
  String ap = String("AICoach-") + code;
  WiFi.softAP(ap.c_str(), SETUP_PASS);
#if defined(ESP32)
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
#endif
  delay(100);
  dns.start(53, "*", WiFi.softAPIP());
  if (!routes) {
    routes = true;
    web.on("/", pageHome);
    web.on("/save", HTTP_POST, pageSave);
    web.on("/del", HTTP_POST, pageDel);
    web.onNotFound([]() { web.sendHeader("Location", "http://" + WiFi.softAPIP().toString() + "/"); web.send(302, "text/plain", ""); });
  }
  web.begin();
  setupOpen = true;
  Serial.println(F("────────────────────────────"));
  Serial.print(F("請用手機連這個 Wi-Fi：")); Serial.println(ap);
  Serial.print(F("密碼：")); Serial.println(SETUP_PASS);
  Serial.println(F("連上後會跳出設定頁；沒跳出來就用瀏覽器開 http://192.168.4.1"));
  Serial.println(F("────────────────────────────"));
}
void closeSetup() {
  if (!setupOpen) return;
  dns.stop(); web.stop();
  WiFi.softAPdisconnect(true);
  WiFi.mode(WIFI_STA);
#if defined(ESP32)
  WiFi.setTxPower(WIFI_POWER_8_5dBm);
#endif
  setupOpen = false;
}
void loopSetup() {
  if (setupOpen) { dns.processNextRequest(); web.handleClient(); }
  if (restartAt && (long)(millis() - restartAt) >= 0) ESP.restart();
}

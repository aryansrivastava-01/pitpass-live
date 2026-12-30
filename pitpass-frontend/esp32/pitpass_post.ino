// Paste into your existing sketch. Supports both local http:// and deployed https:// URLs.
// If a sensor fails, pass NAN for it: the website will show "No data", never a fake value.
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>

// Local laptop: "http://192.168.1.10:8000/api/telemetry"
// Deployed cloud: "https://your-pitpass-site.onrender.com/api/telemetry"
const char* SERVER = "https://your-pitpass-site.onrender.com/api/telemetry";
const char* DEVICE_KEY = "change-me"; // must match DEVICE_KEY on the server
const char* PIT_ID = "JH-001";        // must match VITE_PIT_ID on the website

String num(float v) { return isnan(v) ? "null" : String(v, 2); }

bool postJson(const String& body) {
  if (WiFi.status() != WL_CONNECTED) return false;
  String url(SERVER);

  // Retry once in case a free cloud server is waking up from sleep
  for (int attempt = 0; attempt < 2; attempt++) {
    HTTPClient http;
    WiFiClientSecure secureClient;
    bool okBegin = false;

    if (url.startsWith("https://")) {
      secureClient.setInsecure(); // accepts Render / Railway / cloud TLS certs without pinning
      okBegin = http.begin(secureClient, SERVER);
    } else {
      okBegin = http.begin(SERVER);
    }
    if (!okBegin) return false;

    http.setTimeout(15000); // allow time for cloud cold-start wake
    http.addHeader("Content-Type", "application/json");
    http.addHeader("X-Device-Key", DEVICE_KEY);
    int code = http.POST(body);
    http.end();
    if (code == 200) return true;
    delay(1500);
  }
  return false;
}

bool sendReading(float temp, float tds, float ec, float turbidity, float batteryPct) {
  String body = String("{\"pit\":\"") + PIT_ID + "\",\"temp\":" + num(temp) + ",\"tds\":" + num(tds) +
                ",\"ec\":" + num(ec) + ",\"turbidity\":" + num(turbidity) + ",\"battery\":" + num(batteryPct) + "}";
  return postJson(body);
}

// Extended PitPass 2.0 helper: pass NAN for any water or solar channel not yet wired.
bool sendPitPass2Reading(
  float temp, float tds, float ec, float turbidity, float ph,
  float airTemp, float humidity, float lm35, float rainWet, float batteryPct,
  float pvAV, float pvAI, float pvBV, float pvBI,
  float battV, float battI, float battSoc, float loadV, float loadI, float gridAvailable
) {
  String body = String("{\"pit\":\"") + PIT_ID +
                "\",\"temp\":" + num(temp) + ",\"tds\":" + num(tds) + ",\"ec\":" + num(ec) +
                ",\"turbidity\":" + num(turbidity) + ",\"ph\":" + num(ph) +
                ",\"air_temp\":" + num(airTemp) + ",\"humidity\":" + num(humidity) +
                ",\"lm35\":" + num(lm35) + ",\"rain\":" + num(rainWet) + ",\"battery\":" + num(batteryPct) +
                ",\"pv_a_v\":" + num(pvAV) + ",\"pv_a_i\":" + num(pvAI) +
                ",\"pv_b_v\":" + num(pvBV) + ",\"pv_b_i\":" + num(pvBI) +
                ",\"batt_v\":" + num(battV) + ",\"batt_i\":" + num(battI) + ",\"batt_soc\":" + num(battSoc) +
                ",\"load_v\":" + num(loadV) + ",\"load_i\":" + num(loadI) +
                ",\"grid_available\":" + num(gridAvailable) + "}";
  return postJson(body);
}
// DS18B20 returns -127 when it is not connected: convert it first, e.g.  if (t < -100) t = NAN;

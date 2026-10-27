#include <Arduino.h>

// PERFUMIA Arduino Mega 2560 - LED-only hardware contract (115200 USB Serial).
// Physical actuators MUST stay disconnected/disabled until their implementation
// has proper homing, emergency-stop, limit switches and verified sensors.
//
// Raspberry Pi -> Mega:
//   PING
//   STATUS
//   START|<hardware-job-uuid>|<rack-row>|<rack-column>
//   CLEAR|<job-id>     (sent only after backend accepts verified DONE)
//   EVENT_OK|<job-id>|<stage-or-QR>  (Pi acknowledges a verified stage)
//
// Mega -> Raspberry Pi:
//   PONG
//   READY|IDLE                         (or BUSY|job-id|LED_ON)
//   ACK|<job-id>|STARTED               (LED pin 13 is now ON)
//   ACK|<job-id>|ALREADY_STARTED       (repeated START, no action)
//   ERR|BUSY / ERR|FORMAT / ERR|LOCATION / ERR|COMMAND
//
// When real hardware is installed, KEEP the START protocol unchanged.
// From completed, sensor-verified hardware movements, emit exactly:
//   STAGE|<job-id>|PLACING
//   STAGE|<job-id>|CLOSING
//   STAGE|<job-id>|CONVEYING
//   STAGE|<job-id>|QR_SCANNING
//   QR|<job-id>|<actual scanned QR token or URL>
//   STAGE|<job-id>|DONE       (only after wax is truly finished)
// Future firmware must retry STAGE / QR events until EVENT_OK is received.
// Do not report fake stages in LED demo. The backend validates transitions.

// ISD1820 microphone/speaker module: OUTSIDE the product's current motor pins.
// ISD1820-S16 wiring chosen to match the photographed handwritten plan:
// D2 -> 5V-to-3.3V level divider -> REC   (HIGH while recording)
// D3 -> 5V-to-3.3V level divider -> PLAYE (one HIGH pulse to play)
// D4 -> 5V-to-3.3V level divider -> PLAYL (kept LOW / not used in UI)
// Module VCC -> external regulated 3.3V, GND -> common GND.
// Speaker -> module SP+ / SP- (NEVER connect SP- to GND).
// This analog chip only stores ~10 seconds of sound on-chip. It cannot send
// digital audio to the Pi or backend through REC/PLAYE/PLAYL. For uploaded WAV
// voice notes, use a separate USB mic on the Pi in PERFUMIA_VOICE_MODE=hybrid.
static const uint8_t VOICE_REC = 2;
static const uint8_t VOICE_PLAY_E = 3;
static const uint8_t VOICE_PLAY_L = 4;
static const unsigned long MAX_REC_MS = 9000UL; // Prevent chip overflow/hanging REC HIGH
static const unsigned long PLAY_PULSE_MS = 110UL;
static bool voiceRecording = false;
static bool voiceRecordedThisBoot = false;
static unsigned long recordStartMs = 0;
static unsigned long playPulseMs = 0;
static bool playingPulse = false;
static const uint8_t STATUS_LED = LED_BUILTIN; // MEGA 2560: D13
static const size_t BUFFER_SIZE = 126;
char lineBuffer[BUFFER_SIZE];
size_t lineLength = 0;
bool droppingLongLine = false;
String activeJob;

bool validUuid(const String &candidate) {
  if (candidate.length() != 36) return false;
  for (int i = 0; i < 36; i++) {
    const char ch = candidate.charAt(i);
    if (i == 8 || i == 13 || i == 18 || i == 23) {
      if (ch != '-') return false;
    } else if (!isxdigit(static_cast<unsigned char>(ch))) {
      return false;
    }
  }
  return true;
}

void updateVoicePins() {
  const unsigned long now = millis();
  if (voiceRecording && (unsigned long)(now - recordStartMs) >= MAX_REC_MS) {
    digitalWrite(VOICE_REC, LOW);
    voiceRecording = false;
    voiceRecordedThisBoot = true;
    Serial.println(F("VOICE|AUTO_STOP|MAX_9S"));
  }
  if (playingPulse && (unsigned long)(now - playPulseMs) >= PLAY_PULSE_MS) {
    digitalWrite(VOICE_PLAY_E, LOW);
    playingPulse = false;
  }
}

void processCommand(const String &command) {
  // Local demo only. Audio stored on ISD1820, NOT on the Pi or in a database.
  // Refuse simultaneous hardware movement job to avoid conflicts.
  if (command.startsWith("VOICE|")) {
    if (command == "VOICE|STATUS") {
      Serial.print(F("VOICE|STATUS|"));
      Serial.println(voiceRecording ? F("RECORDING") : (voiceRecordedThisBoot ? F("READY_TO_PLAY") : F("EMPTY")));
      return;
    }
    if (command == "VOICE|REC_STOP") {
      if (voiceRecording) {
        digitalWrite(VOICE_REC, LOW);
        voiceRecording = false;
        voiceRecordedThisBoot = true;
      }
      Serial.println(F("VOICE|ACK|REC_STOPPED"));
      return;
    }
    if (activeJob.length()) {
      Serial.println(F("ERR|VOICE_JOB_ACTIVE"));
      return;
    }
    if (command == "VOICE|REC_START") {
      if (voiceRecording) {
        Serial.println(F("VOICE|ACK|REC_STARTED"));
        return;
      }
      // Recording takes priority over playback. Always finish PLAYE pulse.
      digitalWrite(VOICE_PLAY_E, LOW);
      digitalWrite(VOICE_PLAY_L, LOW);
      playingPulse = false;
      voiceRecordedThisBoot = false;
      digitalWrite(VOICE_REC, HIGH);
      recordStartMs = millis();
      voiceRecording = true;
      Serial.println(F("VOICE|ACK|REC_STARTED"));
      return;
    }
    if (command == "VOICE|PLAY") {
      if (voiceRecording) {
        Serial.println(F("ERR|VOICE_RECORDING"));
        return;
      }
      if (!voiceRecordedThisBoot) {
        Serial.println(F("ERR|VOICE_NO_RECORDING"));
        return;
      }
      // Edge-triggered replay of analog audio stored in the ISD1820.
      digitalWrite(VOICE_PLAY_E, LOW);
      delay(5);
      digitalWrite(VOICE_PLAY_E, HIGH);
      playPulseMs = millis();
      playingPulse = true;
      Serial.println(F("VOICE|ACK|PLAYING"));
      return;
    }
    Serial.println(F("ERR|VOICE_COMMAND"));
    return;
  }

  if (command == "PING") {
    Serial.println(F("PONG"));
    return;
  }
  if (command == "STATUS") {
    if (activeJob.length()) {
      Serial.print(F("BUSY|"));
      Serial.print(activeJob);
      Serial.println(F("|LED_ON"));
    } else {
      Serial.println(F("READY|IDLE"));
    }
    return;
  }
  if (command.startsWith("CLEAR|")) {
    const String jobId = command.substring(6);
    if (!validUuid(jobId) || !activeJob.equalsIgnoreCase(jobId)) {
      Serial.println(F("ERR|CLEAR_MISMATCH"));
      return;
    }
    digitalWrite(STATUS_LED, LOW);
    activeJob = "";
    Serial.print(F("ACK|"));
    Serial.print(jobId);
    Serial.println(F("|CLEARED"));
    return;
  }
  if (command.startsWith("EVENT_OK|")) {
    // LED demo never emits stages. This keeps the wire protocol stable for
    // later actuator firmware which will retain/replay unacknowledged events.
    return;
  }
  if (!command.startsWith("START|")) {
    Serial.println(F("ERR|COMMAND"));
    return;
  }

  const int a = command.indexOf('|', 6);
  const int b = a < 0 ? -1 : command.indexOf('|', a + 1);
  if (a < 0 || b < 0 || command.indexOf('|', b + 1) >= 0) {
    Serial.println(F("ERR|FORMAT"));
    return;
  }
  const String jobId = command.substring(6, a);
  const String rowText = command.substring(a + 1, b);
  const String colText = command.substring(b + 1);
  if (!validUuid(jobId) || rowText.length() != 1 || colText.length() != 1 ||
      rowText[0] < '1' || rowText[0] > '4' ||
      colText[0] < '1' || colText[0] > '4') {
    Serial.println(F("ERR|LOCATION"));
    return;
  }
  if (voiceRecording) {
    Serial.println(F("ERR|VOICE_RECORDING"));
    return;
  }
  if (activeJob.length()) {
    if (activeJob.equalsIgnoreCase(jobId)) {
      Serial.print(F("ACK|"));
      Serial.print(activeJob);
      Serial.println(F("|ALREADY_STARTED"));
    } else {
      Serial.println(F("ERR|BUSY"));
    }
    return;
  }
  activeJob = jobId;
  digitalWrite(STATUS_LED, HIGH); // ONLY physical action in demo firmware
  Serial.print(F("ACK|"));
  Serial.print(activeJob);
  Serial.println(F("|STARTED"));
}

void setup() {
  // OUTPUT pins default LOW so recording is OFF at every startup.
  digitalWrite(VOICE_REC, LOW);
  digitalWrite(VOICE_PLAY_E, LOW);
  digitalWrite(VOICE_PLAY_L, LOW);
  pinMode(VOICE_REC, OUTPUT);
  pinMode(VOICE_PLAY_E, OUTPUT);
  pinMode(VOICE_PLAY_L, OUTPUT);
  pinMode(STATUS_LED, OUTPUT);
  digitalWrite(STATUS_LED, LOW);
  Serial.begin(115200);
  // No delay required: Python keeps serial open, waits for auto-reset to finish.
  Serial.println(F("PERFUMIA MEGA READY"));
}

void loop() {
  updateVoicePins();
  while (Serial.available() > 0) {
    const char c = static_cast<char>(Serial.read());
    if (c == '\r') continue;
    if (c == '\n') {
      if (droppingLongLine) {
        Serial.println(F("ERR|TOO_LONG"));
      } else if (lineLength > 0) {
        lineBuffer[lineLength] = '\0';
        processCommand(String(lineBuffer));
      }
      lineLength = 0;
      droppingLongLine = false;
      continue;
    }
    if (droppingLongLine) continue;
    if (lineLength + 1 >= BUFFER_SIZE) {
      droppingLongLine = true;
    } else {
      lineBuffer[lineLength++] = c;
    }
  }
}

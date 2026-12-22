#include <Arduino.h>
#include <string.h>
#include <stdlib.h>
#include <EEPROM.h>
#include <Servo.h>

// V81 OPTO update: Arduino internal pull-ups; external 10k resistors removed.
// NC loop must energize optocoupler when released: LOW released, HIGH pressed/open.
// Confirm output voltages and polarity with motor power isolated before motion.
// FSR intentionally not installed or configured.

/* V76: X=28mm/s and Y=8mm/s are boot defaults; Y 8 begins at 2mm/s with symmetric 40mm ramp.
   Y=3 requires verification of load support, no step loss, D26 electrical stability, and motor wiring first.
   NO acceleration command is permitted while any axis is moving.
   PERFUMIA V76 | C=140mm B=280mm A=430mm; quiet/selectable normal Y motion; staged 50+50+40mm diagnostic; gentle 1cm UP calibration in 5 x 250-pulse operator-gated stages; X unchanged.
   V78: TEST_C2 X(D2=240mm) -> Y(C=130mm) -> Z(+75mm) only after
   measured Z calibration and separate explicit per-boot Z_C2_ENABLE.
   Z mounted calibration: supervised 500-pulse OUT batches (max 2000 total) from physically confirmed
   D25 home, measure total physical displacement in tenths of a mm, submit
   Z_CAL_TENTHS_N, then operator-armed slow return to D25 and visually
   confirm via Z_AT_HOME. Never auto-extend before successful calibration.
   Z PPM saved to EEPROM; Z position still unknown after reset; no front hardware limit.
   V77: D25 Z HOME NC contact-to-GND added. HIGH is pressed OR broken cable.
   Z_AT_HOME requires a stationary 150ms HIGH and operator's genuine visual
   verification of mechanical actuation. No automatic Z motion-to-home because
   Z mechanical direction, clearance and pulses/mm remain uncalibrated.
   Z bench pulses are bounded, require stable D25 LOW at start, and pause
   immediately on D25 HIGH; a final stop requires stable HIGH. Z zero is invalidated by any Z bench motion.
   TEST FIRMWARE ONLY -- not a dispensing/paid-order controller.

   Hardware from user's V46:
   X TB6600 style: STEP/PUL- D8, DIR- D9, ENA- D10, common-anode +5V.
   X HOME D22 and FAR D23, NC-to-GND; HIGH means pressed OR broken wire.
   X: 80 steps/mm, positive direction LOW, 0..900mm safe travel.
   Y TB6600 style: STEP/PUL- D2, DIR- D3, ENA- D4, common-anode +5V.
   Y: 125 steps/mm NOMINAL from V46, UP=LOW, DOWN=HIGH, D26 bottom NC.
   Y row centers: D=0, C=130, B=270, A=420mm; NO UPPER LIMIT.
   Z STEP/DIR/EN restored to D43,D44,D45; D25 remains the Z home switch.
   V69 only permits isolated, unloaded, bounded Z motor tests; no Z position.
   A manual zero reference is informational.

   X centers from D22: D1=40, D2=240 (10mm toward HOME from V49),
   D3=455, D4=660mm (10mm toward HOME from V50); all rows share X centers.
   X navigation is DIRECT from the current referenced coordinate (including
   negative moves such as D3 -> D2), and never automatically visits D1.
   A software reset DOES NOT establish real-world position. Last successful X/Y
   estimate is checkpointed to EEPROM only while idle/referenced. A deliberate
   RESTORE_POSITION_UNMOVED command is required to re-trust it after inspecting
   the physical carriage, wiring and reference switches. Never trust after
   power loss, manual movement, motor slip or loss of holding torque.

   X and Y positions are estimated from commanded STEP pulses after referencing.
   Missed steps, belt slip, switch faults or manual movement can invalidate them.
   NEVER automatically trust EEPROM positions after reset/power loss.
   Upon FAULT/STOP the axis coordinates become untrusted.
   Never move X while Y is above verified D / D26 bottom.
   No movement occurs at boot. Physical e-stop and vertical anti-drop required.
   V58: after a FAULT, XY positions remain UNKNOWN and EEPROM invalid.
   Bounded automatic D26 recovery: ONCE ARMED, search DOWN up to the remaining
   250 commanded pulses of this boot (~2 mm NOMINAL, NOT calibrated) without
   an arbitrary limit on number of intermittent D26 HIGH events. Every HIGH
   INSTANTLY INHIBITS Y STEP. A continuously HIGH D26 for 60ms stops the search;
   after a brief HIGH then LOW, verify LOW for 45ms before continuing.
   A 45-second recovery wall-time cap and hard total-pulse cap prevent
   unbounded motion; a cap ends UNKNOWN, never fabricates Y=0.
   The operator MUST independently verify real physical clearance and support
   the vertical load. The HIGH sensor level also means broken NC wiring.
   No firmware can distinguish a broken cable or EMI from real contact.
   Stop immediately if actual clearance is lost, motor stalls, or switch
   assembly approaches its mechanical limit. Never run into HIGH.
   V59: already-released normal upward moves do not FAULT on a single
   short D26 HIGH. They PAUSE motor pulses immediately at any HIGH,
   require a continuous 60ms HIGH for a latched FAULT, or wait for 80ms
   uninterrupted LOW before resuming the SAME remaining pulse count.
   This is NOT permission to drive through HIGH, or a replacement for proper
   shielding, NC wiring and an independent physical emergency stop.
   V60: Y_CAL_10 is a separate bounded manual 1cm UP-ONLY diagnostic.
   After confirming D26=LOW steadily while stationary before motion, it
   does not gate upward pulses on D26 (the BOTTOM switch is behind it).
   This is an intentionally limited exception to V59 D26 fault monitoring:
   a broken D26 NC wire during calibration would not stop its 1250 pulses.
   DO NOT use this short test as a production motion safety policy.
   Full travel needs corrected cable routing and an independent e-stop.
   V61: unlike V60's abrupt constant 6500us 1250-pulse run, Y_CAL_10
   uses V55's already-observed smooth 250-pulse test ramp and STOPS
   after every 250 pulse batch, pending physical inspection. Only a
   deliberate Y_CAL_NEXT_250 continues; 5 batches total (1250 pulses).
   This is a slow, bounded diagnostic, not proof of actual 1cm travel.
   Each batch prechecks D26 LOW and D23 LOW; D26 is not monitored while
   moving UP (V60 exception), and DOWN safety remains unchanged.
   Never approve calibration if motor jerks, stalls or actual travel
   differs from 1cm. No upper Y endstop and no encoder.
   V65: X HOME D22 NC receives an immediate STEP inhibit on a first raw HIGH
   candidate. Only a continuously HIGH 60ms is a qualified contact candidate;
   this must still pass the existing 2500ms stationary hold. A brief HIGH that
   returns to continuously LOW for 80ms resumes the SAME bounded HOME_X run,
   without fabricating X=0 or restarting the 920mm pulse counter. A candidate
   that never settles within 2500ms ends in FAULT with position UNKNOWN.
   IMPORTANT: the switch must be mechanically sound and physical end clearance
   is still required. This is not permission to step while D22 reads HIGH.
   V71: Y row centers D=0,C=130,B=270,A=420mm. A raised 20mm vs V70; B,C,D unchanged.
   Z bench diagnostics only: isolated/unloaded motor with 200 pulses in
   either direction; 400 pulses only after explicit 200-pulse inspection.
   No Z coordinates, homing, auto travel, or EEPROM Z storage. Z enable
   is ON only during the bounded test, then OFF. NEVER attach an untested
   Z axis to a mechanism without verified limits and measured clearance.
   Z direction HIGH/LOW only denotes electrical direction; physical
   direction depends on motor wiring. Hardware e-stop is mandatory.
   V76 update to V68: while normal Y_MOVING is descending, raw D26 HIGH immediately
   inhibits STEP and enters stationary verify (Y_DOWN_D26_VERIFY).
   After 60ms uninterrupted HIGH, a contact within the original 10mm
   expected-zero margin terminates and references D; sustained HIGH
   farther away latches FAULT. After 80ms uninterrupted LOW a brief
   candidate is rejected and the SAME remaining step count resumes with
   a new gentle ramp. Short HIGH events do not trip a count-based FAULT;
   unstable D26 for >2500ms still latches FAULT. No pulses
   are allowed while D26 is HIGH. The firmware CANNOT distinguish a
   genuine endstop from a severed NC wire or sustained EMI; verify wiring.
   V67 (historical): C center was changed to 130mm; B/A were
   previously 300/450mm. V69 set them to 260/390mm; V70 set them to 270/400mm; V71 uses B270/A420mm.  Y normal motion
   historically defaulted to QUIET (0.8->2mm/s); V76 defaults to NAV8;
   command
   Y_PROFILE_V66 returns to the proven V66 1.5->2.5mm/s ramp.  The
   Y driver remains ENABLED to hold the gravitational load; software
   cannot guarantee silence or correct a loose coil, resonance or unsafe
   driver current.  KEEP physical emergency-stop and anti-drop support.
   The optional staged C diagnostic is now 50+50+40mm, not 50+50+50.
   V66 (historical): operator-gated Y-only climb from D26 to old C=150mm
   in exactly three 50mm stages.  Each stage needs deliberate arming,
   100ms stable limit checks, free overhead clearance, physical load support;
   30s arming timeout and no movement on boot.  Y normal 2.5mm/s ramp,
   NOT X=28mm/s.  Retains existing Y_MOVING D26 departure protection and
   interruption behavior, X navigation and all EEPROM calibration.  A stage
   never proves physical 50mm displacement without measurement.  If Y slips
   or fault/reset/manual movement occurs, re-reference Y at physical D26.
   V64: A brief D26 HIGH is never permission to descend into the switch.
   Before each manually armed batch, transient HIGH events are tolerated by
   WAITING without steps for a continuously LOW window (80ms) within 1800ms.
   When DOWN is running, even a single raw HIGH immediately inhibits STEP;
   stable HIGH for 60ms latches stop pending physical switch verification.
   If LOW recovers continuously for 80ms, motion resumes from remaining pulse
   count with gentle ramp. Unresolved bouncing >2500ms triggers fault.
   Any electrical glitch prohibits speed escalation until the wiring is fixed.
   The carriage is vertical: secure anti-drop and emergency stop required.
   V63: speed ladder for UNKNOWN Y manual descent only. Initial 4mm/s,
   optional 8mm/s after verified 5mm smooth, optional 28mm/s (X speed)
   only after a smooth actual 1cm at 8mm/s and with at least 3cm
   measured real downward clearance for a 2cm test. 28mm/s is NOT
   assumed safe under gravity; a fast-stage D26 transient latches FAULT.
   No fast motion beyond 35mm nominal cumulative travel per boot.
   Never switch off motor power with unsupported vertical carriage.
   V62: independent manual descent from UNKNOWN Y in operator-inspected bounded
   stages, <=53mm commanded in one boot (6625 pulses), NO FAKE HOME.
   All D26 HIGH events pause pulses; stable HIGH >=60ms stops indefinitely
   until operator visually confirms real mechanical actuation; noisy input
   cannot be made fail-safe by firmware and may require cable separation.
   Do not reuse this diagnostic for normal operation.
   Y can be tested from D26 with Y_AT_D even if X reference was lost;
   no X navigation can occur until X position is re-established.
*/

namespace HW {
constexpr uint8_t X_STEP=8, X_DIR=9, X_EN=10, X_HOME=22, X_FAR=23;
constexpr uint8_t Y_STEP=2, Y_DIR=3, Y_EN=4, Y_BOTTOM=26;
constexpr uint8_t GRIP_SERVO=11, GRIP_SWITCH=27, GRIP_SWITCH_2=28;
// D28 direct dry contact: COM to Arduino GND, NC to D28 (default).
// Set false ONLY if using COM to GND and NO to D28 instead.
constexpr bool GRIP_D28_DIRECT_NC=true;
constexpr uint8_t GRIP_D28_PRESSED_LEVEL=GRIP_D28_DIRECT_NC?HIGH:LOW;
constexpr uint8_t Z_STEP=43, Z_DIR=44, Z_EN=45, Z_HOME=25; // NC loop via optocoupler; HIGH pressed/open
constexpr uint8_t EN_ON=HIGH, EN_OFF=LOW;
constexpr uint8_t X_POS_DIR=LOW, X_NEG_DIR=HIGH;
constexpr uint8_t Y_UP_DIR=LOW, Y_DOWN_DIR=HIGH;
constexpr uint8_t Z_OUT_DIR=HIGH, Z_IN_DIR=LOW; // V89: reversed mounted Z travel direction; verify physically with a SHORT supervised test
constexpr uint16_t Z_C2_INSERT_MM=75; // V108: 7.5cm; saved physical Z pulses/mm
constexpr uint16_t Z_ALLOWED_TRAVEL_MM=180; // conservative software cap within approximate 200mm rail
constexpr uint16_t Z_CAL_PULSES=500;
constexpr uint16_t Z_CAL_MAX_PULSES=2000; // four individually supervised batches
constexpr uint32_t Z_C2_ENABLE_EXPIRY_MS=120000UL;
// V84: isolated calibration timing change; other mounted travel retains its existing timing.
// V85: Z-only short, supervised calibration diagnostics. Actual mechanics must be checked.
// A longer step pulse gives the driver a clear LOW input; it does not add torque.
constexpr uint8_t Z_PULSE_LOW_US=100;
constexpr uint16_t Z_CAL_SMALL_BATCH_PULSES=100U;
constexpr uint32_t Z_ENABLE_SETTLE_US=150000UL;
// GENTLE: slower ramp for initial short checks. ALT: alternative pulse rate to
// diagnose low-speed resonance; use only after electrical/mechanical checks.
constexpr uint32_t Z_CAL_GENTLE_START_US=24000UL, Z_CAL_GENTLE_CRUISE_US=8000UL; // ~42 to 125 pulses/s (was 33 to 83)
constexpr uint32_t Z_CAL_ALT_START_US=12000UL, Z_CAL_ALT_CRUISE_US=5000UL;
constexpr uint32_t Z_CAL_RAMP_PULSES=125UL;
constexpr uint32_t Z_MOUNTED_INTERVAL_US=5000UL; // V116: 200pps forward; verify physical travel
constexpr uint32_t Z_RETURN_INTERVAL_US=5000UL; // V116: 200pps cruise; slow approach to D25
constexpr uint16_t Z_HOME_EXTRA_PULSES=250;
constexpr uint32_t Z_MOUNTED_TIMEOUT_MS=220000UL;
constexpr uint16_t XP=80, YP=125;
// V51: D4 reduced from 670 to 660mm (10mm toward D22/HOME).
// D1=40, D2=240, D3=455mm unchanged; shared by all rows.
constexpr int16_t X_CENTER[4]={40,240,455,660};
constexpr int16_t Y_ROW[4]={0,140,280,430}; // V108: C/B/A lifted 10mm
// All Y values are nominal millimetres above D26. Gaps: 130,140,150mm.
constexpr int16_t X_SAFE_MM=900; // D23 known ~910mm, leave 10mm
constexpr uint32_t HOME_MAX_PULSES=920UL*XP;
constexpr uint32_t MOVE_TIMEOUT_MS=320000UL;
constexpr uint32_t HOME_TIMEOUT_MS=150000UL;
constexpr uint32_t Y_TIMEOUT_MS=720000UL;
constexpr uint16_t SWITCH_VERIFY_MS=60;
constexpr uint16_t X_D22_LOW_RESUME_MS=80;
// V112: departure / unexpected D22 HIGH => STOP X steps, verify a stable LOW
// before continuing. Never assume a persistent HIGH is harmless noise.
constexpr uint16_t X_MOVE_D22_LOW_RECOVERY_MS=100;
constexpr uint16_t X_MOVE_D22_PAUSE_MAX_MS=2500;
constexpr uint16_t X_D22_VERIFY_MAX_MS=2500;
constexpr uint16_t HOME_PAUSE_NOISE_GRACE_MS=250; // no pulses; short transient only
constexpr uint16_t HOME_PAUSE_MAX_MS=7000;
constexpr uint8_t HOME_PAUSE_MAX_NOISE_EVENTS=3;
constexpr uint16_t SWITCH_TIMEOUT_MS=800;
constexpr uint16_t Y_UP_D26_HIGH_CONFIRM_MS=60;
constexpr uint16_t Y_UP_D26_LOW_RECOVERY_MS=80;
constexpr uint16_t Y_UP_D26_VERIFY_MAX_MS=2500; // sustained uncertainty is a fault
constexpr uint16_t Y_DOWN_D26_VERIFY_MAX_MS=2500;
constexpr uint16_t Y_DOWN_D26_LOW_RECOVERY_MS=80;
// Normal Y move: no arbitrary count-based FAULT for short D26 HIGH pulses.
// Each HIGH still immediately inhibits STEP. Persistent HIGH or inability to
// re-establish LOW within 2500ms remains a safety fault. Overall move timeout
// and bounded destination travel remain enforced.
constexpr uint32_t Y_CAL_HARD_TIMEOUT_MS=120000UL; // per-batch bound
constexpr uint16_t Y_CAL_BATCH_PULSES=250U; // 5 x 250 = 1250 pulses nominal 1cm
constexpr uint32_t Y_C_STAGE_PULSES=50UL*YP; // first 50mm, second 50mm, final 40mm
constexpr uint32_t Y_C_MAX_PULSES=(uint32_t)Y_ROW[1]*YP; // C center: 140mm
constexpr uint32_t Y_C_ARM_EXPIRY_MS=30000UL;
constexpr uint16_t Y_MANUAL_DOWN_MAX_PULSES=53U*YP; // 53 mm hard cap per boot
constexpr uint16_t Y_MANUAL_DOWN_HALF_MM_PULSES=(YP+1U)/2U; // 0.05 cm ~63 pulses
constexpr uint32_t Y_MANUAL_DOWN_PAUSE_MAX_MS=2500UL; // noisy D26 -> FAULT, no blind driving
constexpr uint32_t Y_MANUAL_DOWN_BATCH_TIMEOUT_MS=120000UL;
constexpr uint16_t Y_MANUAL_DOWN_PRECHECK_LOW_MS=80U;
constexpr uint16_t Y_MANUAL_DOWN_PRECHECK_WALL_MS=1800U; // never wait forever
constexpr uint16_t Y_DOWN_FAST_MAX_CUM_PULSES=35U*YP; // no fast moves after 3.5cm commanded
constexpr uint16_t Y_DOWN_FAST_2CM_PULSES=20U*YP;
constexpr uint32_t Y_DOWN_DEFAULT_START_US=12000UL;
constexpr uint32_t Y_DOWN_4MM_S_CRUISE_US=2000UL; // 500p/s / 125p/mm = 4mm/s
constexpr uint32_t Y_DOWN_8MM_S_CRUISE_US=1000UL; // 1000p/s = 8mm/s
constexpr uint32_t Y_DOWN_28MM_S_CRUISE_US=286UL; // ~3496p/s = 28mm/s

// Short Y check is bounded in PULSES, not proven millimetres until measured.
// First test is capped at nominal 15mm, and STOPS IMMEDIATELY once the
// bottom D26 switch has stayed released for 60ms. Operator observes upward
// direction before separately commanding the nominal 50mm total.
// Neither length is measured in the real world until Y pulses/mm calibrated.
constexpr uint16_t Y_RELEASE_MAX_PULSES=15U*YP;
constexpr uint16_t Y_50MM_TOTAL_PULSES=50U*YP;
constexpr uint16_t Y_SHORT_RETURN_EXTRA_PULSES=2U*YP;
// Staged diagnostic: never force the entire 15mm trial without inspection.
// Y values are commanded pulses, NOT guaranteed physical distance.
constexpr uint16_t Y_DIAG_BATCH_PULSES=250U; // nominal 2 mm per command
constexpr uint32_t Y_DIAG_START_US=12000UL; // easy initial steps, ~83 pulses/s
constexpr uint32_t Y_DIAG_CRUISE_US=4500UL; // max ~222 pulses/s
constexpr uint32_t Y_DIAG_RAMP_PULSES=160UL; // rounded acceleration and deceleration
// D26 bottom recovery: one conservative, bounded retry when contact bounces.
// These limits are PULSES, not calibrated millimeters. Never pulse while D26=HIGH.
constexpr uint16_t Y_REAPPROACH_MAX_EXTRA_PULSES=100U; // nominal 0.8mm max after first HIGH
constexpr uint16_t Y_RECOVER_BATCH_PULSES=50U; // nominal 0.4mm per operator-armed request
constexpr uint16_t Y_RECOVER_SESSION_CAP_PULSES=250U; // nominal 2mm cumulative, per boot
constexpr uint8_t Y_REAPPROACH_MAX_CONTACTS=3; // for normal Y return
constexpr uint32_t Y_RECOVER_AUTO_WALL_CAP_MS=45000UL; // inclusive of switch bounce waits
constexpr uint16_t Y_REAPPROACH_STABLE_LOW_MS=45;
constexpr uint32_t Y_REAPPROACH_INTERVAL_US=13000UL; // ~77 pulses/s maximum

static_assert(Y_RELEASE_MAX_PULSES<Y_50MM_TOTAL_PULSES, "Y test limits invalid");
constexpr uint16_t Y_BOTTOM_RELEASE_CAP_MM=8;
constexpr uint16_t Y_RETURN_EXTRA_MM=2;
constexpr uint16_t Y_EARLY_SWITCH_MARGIN_MM=10;
constexpr uint32_t X_HOME_INTERVAL_US=1250UL; // 10mm/s, modestly faster than V48 7.7mm/s
constexpr uint8_t X_PULSE_LOW_US=12, Y_PULSE_LOW_US=25; // longer Y optocoupler pulse
constexpr uint32_t MOTOR_SETTLE_US=20000UL;
constexpr uint16_t Z_TEST_FIRST_PULSES=200U; // >100, bench only, no known distance
constexpr uint16_t Z_TEST_SECOND_PULSES=400U; // unlocked after operator verifies 200
constexpr uint32_t Z_TEST_ARM_EXPIRY_MS=30000UL;
constexpr uint32_t Z_TEST_TIMEOUT_MS=15000UL;
constexpr uint32_t Z_TEST_START_US=20000UL;
constexpr uint32_t Z_TEST_CRUISE_US=8000UL;
constexpr uint16_t Z_TEST_RAMP_PULSES=60U;
}
static_assert(HW::Y_STEP!=HW::X_STEP && HW::Y_DIR!=HW::X_DIR, "XY pin conflict");
static_assert(HW::XP>0 && HW::YP>0, "Invalid calibration");
static_assert(HW::X_CENTER[0] < HW::X_CENTER[1] &&
              HW::X_CENTER[1] < HW::X_CENTER[2] &&
              HW::X_CENTER[2] < HW::X_CENTER[3] &&
              HW::X_CENTER[3] < HW::X_SAFE_MM,
              "X target centers not ordered or outside safe range");

// Reuse V46's already-passed NC wiring test at EEPROM addresses 4000-4003.
constexpr int D26_EE=4000;
constexpr uint8_t D26_TAG[3]={0xD2,0x37,0xA9};
// Separate 4 bytes for Y=125 physical calibration approval (not position).
constexpr int Y_CAL_EE=3992;
constexpr uint8_t Y_CAL_TAG[4]={0x47,0x59,0x7D,0xC2};
bool d26TestSaved=false;
bool yCalibrationApproved=false;
uint8_t d26ReleaseSample=255;

bool xKnown=false, yKnown=false, zReferenceOnly=false; // Z zero confirmed manually, not encoder-referenced
int32_t xPos=0, yPos=0; // steps from X D22, Y D26
bool xAtHomeOperatorConfirmed=false;
bool yAtBottomOperatorConfirmed=false;
uint8_t approvedRow=0; // 0=D; explicit upper travel clearance per boot

bool xHome() { return digitalRead(HW::X_HOME)==HIGH; }
// D23 direct NC-to-GND: LOW when released, HIGH when pressed OR wire broken.
bool xFar()  { return digitalRead(HW::X_FAR)==HIGH; }
// D27 through NC optocoupler (same polarity as D25): HIGH on contact / open circuit.
// V117: D27 optocoupler active HIGH; D28 direct dry contact, polarity normalized.
uint8_t gripContactMask() {
  return (digitalRead(HW::GRIP_SWITCH)==HIGH?1:0) |
         (digitalRead(HW::GRIP_SWITCH_2)==HW::GRIP_D28_PRESSED_LEVEL?2:0);
}
bool gripContact() { return gripContactMask()==3; } // BOTH pressed
bool gripAnyContact() { return gripContactMask()!=0; } // either pressed or open wire
bool yBottom() { return digitalRead(HW::Y_BOTTOM)==HIGH; }
bool zHome() { return digitalRead(HW::Z_HOME)==HIGH; } // NC pressed OR disconnected wire
bool zReleasedStable(uint16_t ms=100) {
  const uint32_t t=millis();
  while((uint32_t)(millis()-t)<ms) {
    if(zHome()) return false;
    delay(1);
  }
  return true;
}
bool zPressedStable(uint16_t ms=150) {
  const uint32_t t=millis();
  while((uint32_t)(millis()-t)<ms) {
    if(!zHome()) return false;
    delay(1);
  }
  return true;
}

void xEnable(bool value) { digitalWrite(HW::X_EN, value?HW::EN_ON:HW::EN_OFF); }
void yEnable(bool value) { digitalWrite(HW::Y_EN, value?HW::EN_ON:HW::EN_OFF); }
void zEnable(bool value) { digitalWrite(HW::Z_EN, value?HW::EN_ON:HW::EN_OFF); }

void printMm(int32_t steps, uint16_t ppm) {
  // 2 decimals (not a claim of real positioning accuracy).
  const bool neg=steps<0;
  const uint32_t hundredths=((uint32_t)(neg?-steps:steps)*100UL+(ppm/2))/ppm;
  if (neg) Serial.print('-');
  Serial.print(hundredths/100UL); Serial.print('.');
  uint8_t frac=hundredths%100UL;
  if (frac<10) Serial.print('0');
  Serial.print(frac);
}
char rowName(uint8_t row) { return "DCBA"[row<=3?row:0]; }
void printXCenters() {
  Serial.print(F("X_CENTERS_MM"));
  for (uint8_t i=0; i<4; ++i) {
    Serial.print(F("|D")); Serial.print((int)(i+1));
    Serial.print('|'); Serial.print(HW::X_CENTER[i]);
  }
  Serial.println();
}
void printYRows() {
  Serial.println(F("Y_ROWS_MM|D|0|C|140|B|280|A|430|GAPS_MM|140|140|150"));
}



void loadPreferences() {
  d26TestSaved=(EEPROM.read(D26_EE)==D26_TAG[0] &&
                EEPROM.read(D26_EE+1)==D26_TAG[1] &&
                EEPROM.read(D26_EE+2)==D26_TAG[2] &&
                (EEPROM.read(D26_EE+3)==1 || EEPROM.read(D26_EE+3)==2));
  yCalibrationApproved=true;
  for (uint8_t i=0;i<4;++i) if (EEPROM.read(Y_CAL_EE+i)!=Y_CAL_TAG[i]) yCalibrationApproved=false;
}
void saveD26(uint8_t kind=1) {
  EEPROM.update(D26_EE+3,0);
  for(uint8_t i=0;i<3;++i) EEPROM.update(D26_EE+i,D26_TAG[i]);
  EEPROM.update(D26_EE+3,kind); d26TestSaved=true;
}
void saveYCalibration() {
  for(uint8_t i=0;i<4;++i) EEPROM.update(Y_CAL_EE+i,Y_CAL_TAG[i]);
  yCalibrationApproved=true;
}
void invalidateYCalibration() {
  EEPROM.update(Y_CAL_EE,0); yCalibrationApproved=false;
}

// V14-like X speed profile (12us pulse; quiet smooth ramp, 24mm/s default).
enum class Speed : uint8_t { QUIET_8, SMOOTH_15, FAST_24, FAST_28, FAST_32 };
Speed xSpeed=Speed::FAST_32; // V116: supervised 32mm/s; SPEED_FAST_28 or SPEED_FAST_24 if needed
void speedStatus() {
  Serial.print(F("X_SPEED|"));
  switch(xSpeed) {
    case Speed::QUIET_8: Serial.println(F("QUIET_8|8MM_S"));break;
    case Speed::SMOOTH_15: Serial.println(F("SMOOTH_15|15MM_S"));break;
    case Speed::FAST_28: Serial.println(F("FAST_28|28MM_S|DEFAULT_V49_PROFILE"));break;
    case Speed::FAST_32: Serial.println(F("FAST_32|32MM_S|V116_DEFAULT_TEST_PROFILE"));break;
    default: Serial.println(F("FAST_24|24MM_S|QUIET_FALLBACK"));break;
  }
}

// Only one motor moves at a time; positional coordinates updated pulse by pulse.
// Normal referenced Y movement profile, NEVER disable Y holding torque to quiet it.
enum class YMoveProfile : uint8_t { QUIET_2, ORIGINAL_V66_2_5, EXPERIMENT_3, BENCH_MATCH_X_32, NAV_8, NAV_16, NAV_32, DELIVERY_32 };
YMoveProfile yMoveProfile=YMoveProfile::NAV_8; // V76 default requested: ramped 8mm/s
void yProfileStatus() {
  if(yMoveProfile==YMoveProfile::QUIET_2)
    Serial.println(F("Y_MOVE_PROFILE|QUIET_2MM_S|START_0_8MM_S|RAMP_10MM|Y_HOLD_ON"));
  else if(yMoveProfile==YMoveProfile::DELIVERY_32)
    Serial.println(F("Y_MOVE_PROFILE|DELIVERY_32MM_S|START_2MM_S|ACCEL_DECEL_UP_TO_100MM|Y_HOLD_ON|HIGH_SPEED_UNVALIDATED"));
  else if(yMoveProfile==YMoveProfile::ORIGINAL_V66_2_5)
    Serial.println(F("Y_MOVE_PROFILE|V66_2_5MM_S|START_1_5MM_S|RAMP_6MM|Y_HOLD_ON"));
  else if(yMoveProfile==YMoveProfile::EXPERIMENT_3)
    Serial.println(F("Y_MOVE_PROFILE|TEST_3MM_S|START_1_0MM_S|RAMP_12MM|Y_HOLD_ON|VERIFY_NO_STALL"));
  else if(yMoveProfile==YMoveProfile::BENCH_MATCH_X_32)
    Serial.println(F("Y_MOVE_PROFILE|BENCH_32MM_S|START_2MM_S|RAMP_8MM|UP_ONLY_20MM|ONE_SHOT|NO_NAVIGATION"));
  else if(yMoveProfile==YMoveProfile::NAV_8)
    Serial.println(F("Y_MOVE_PROFILE|NAV_8MM_S|START_2MM_S|ACCEL_DECEL_40MM|Y_HOLD_ON"));
  else if(yMoveProfile==YMoveProfile::NAV_16)
    Serial.println(F("Y_MOVE_PROFILE|NAV_16MM_S|START_2MM_S|ACCEL_DECEL_75MM|Y_HOLD_ON"));
  else
    Serial.println(F("Y_MOVE_PROFILE|NAV_32MM_S|START_2MM_S|ACCEL_DECEL_100MM|Y_HOLD_ON|NO_ENCODER|VERIFY_ESTOP"));
}

enum class Mode : uint8_t { IDLE, X_HOMING, X_HOME_VERIFY, X_HOME_PAUSE, Y_UNKNOWN_HOME, Y_UNKNOWN_VERIFY,
  Z_TEST, Z_MOUNTED, X_MOVING, Y_MOVING, Y_BOTTOM_VERIFY, Y_CAL_10, Y_UP_D26_VERIFY, Y_DOWN_D26_VERIFY, Y_TEST_UP, Y_TEST_TO_50, Y_TEST_RETURN, Y_RECOVERY_RETURN, Y_MANUAL_DOWN, Y_MANUAL_D26_VERIFY, DELIVERY_X, FAULT };
Mode mode=Mode::IDLE;
uint32_t startedMs=0, lastStepUs=0, enabledUs=0, switchHighSince=0;
uint32_t phasePulses=0, plannedPulses=0, lastIntervalUs=0;
int8_t xSign=1,ySign=1;
int32_t xTarget=0,yTarget=0;
bool xDeparturePending=false, yDeparturePending=false;
bool xDepartureReleased=false,yDepartureReleased=false;
bool xMoveD22Paused=false;
uint32_t xMoveD22PausedAt=0, xMoveD22LowSince=0;
uint32_t releaseLowSince=0;
uint32_t homeHighSince=0;
uint32_t xHomeVerifyStartedMs=0, xHomeLowSinceMs=0;
uint16_t xHomeTransientCount=0; // D22 HIGH noise candidates during HOME_X this boot
uint32_t pauseStartedMs=0, pauseGoodSinceMs=0, pauseLostSinceMs=0;
uint8_t pauseNoiseEvents=0;

// Unexpected D26 HIGH while moving UP, AFTER the bottom was released:
// STOP pulses while investigating; never blindly step into an active limit.
Mode yUpResumeMode=Mode::IDLE;
uint32_t yUpHighStartedMs=0, yUpLowStartedMs=0, yUpVerifyStartedMs=0;
bool yUpLastObservedHigh=true;
uint16_t yUpD26TransientCount=0;
// V68: descending D26 HIGH candidate state -- NO STEP output while verifying.
uint32_t yDownVerifyStartedMs=0, yDownHighSinceMs=0, yDownLowSinceMs=0;
bool yDownLastObservedHigh=true;
uint16_t yDownD26TransientCount=0; // saturating diagnostic counter, not a movement cutoff
uint32_t yNormalDownRampOriginPulses=0;
uint32_t yNormalUpRampOriginPulses=0;
bool yCal10Complete=false;
uint16_t yCalStepsDone=0; // completed stages in current 1cm attempt; NO real distance claim
bool yCalBatchPending=false; // operator must verify SMOOTH real upward movement
bool yCStageArmed=false, yCStageActive=false;
uint32_t yCStageArmedAtMs=0;
// V62: bounded, user-inspected DOWN travel from a physically unknown Y position.
// This is NOT homing by a claimed 5.3cm distance. D26 always inhibits DOWN pulses.
enum class YDownSpeed : uint8_t { SAFE_4, MEDIUM_8, MATCH_X_28 };
YDownSpeed yDownSpeed=YDownSpeed::SAFE_4;
bool yDownFourVerified=false, yDownEightVerified=false;
uint16_t yDownLastBatchPulses=0;
YDownSpeed yDownLastBatchSpeed=YDownSpeed::SAFE_4;
uint16_t yDownLastBatchNoise=0;
bool yDownLastBatchReady=false;
uint32_t yManualRampOriginPulses=0; // restart gentle acceleration after D26 pause
bool yManualDownArmed=false;
uint32_t yManualDownArmMs=0; // physical clearance approval expires after 30 seconds
uint16_t yManualDownTotal=0; // command pulses since this boot; hard cap 53 mm
uint32_t yManualVerifyStarted=0, yManualHighStarted=0, yManualLowStarted=0;
bool yManualLastHigh=true;
uint16_t yManualNoiseEvents=0;
bool yDownPrecheckNoiseEver=false; // disallows 8/28 when resting wire is noisy
bool yShortTestReadyToReturn=false; // set after debounced D26 release / 50mm trial
bool yShortReturnInProgress=false;
uint32_t yShortReleaseLowSinceMs=0;
// D26 return: first candidate always cuts motor pulses, then verifies 60ms.
// Only stable LOW after a transient permits a VERY short slow re-approach.
bool yReturnSawContact=false;
bool yRecoveryMode=false;
bool yRecoverArmed=false;
bool yRecoveryAuto=false; // automated bounded search, not an unlimited limit chase
bool yRecoveryNeedsPhysicalConfirm=false;
// V75: explicitly armed, operator-supervised Y-first re-homing.
// Not automatic on reset/FAULT; an NC HIGH could be a cut wire.
bool xyHomeArmed=false, xyHomeAwaitYConfirm=false, xyHomeAwaitX=false;
uint32_t xyHomeArmedAtMs=0, xyHomeHighSinceMs=0, xyHomeLowSinceMs=0, xyHomeVerifyStartedMs=0;
bool xyHomeLastHigh=true;
uint16_t xyHomeNoiseEvents=0; // saturating diagnostic counter
constexpr uint32_t XY_HOME_ARM_TIMEOUT_MS=30000UL;
constexpr uint32_t Y_UNKNOWN_HOME_MAX_PULSES=430UL*HW::YP; // never an unlimited search
constexpr uint32_t Y_UNKNOWN_HOME_MAX_MS=420000UL;
constexpr uint32_t Y_UNKNOWN_HOME_PAUSE_MAX_MS=2500UL;
constexpr uint32_t Y_UNKNOWN_HOME_STEP_US=7000UL; // ~1.14 mm/s, supports vertical torque

uint32_t yRecoveryWallStartedMs=0;
uint16_t yReturnExtraSinceContact=0;
uint16_t yReturnContactEvents=0;
uint32_t yReturnStableLowSinceMs=0;
uint16_t yRecoverSessionPulses=0; // includes all recovery batches THIS boot

uint16_t yDiagPulses=0; // attempted, not measured travel
bool yDiagAwaitOperator=false;
bool yDiagUserSawUp=false;

// A navigation request: D/C/B/A + bin 1..4; progresses only after each axis completes.
// A navigation request: D/C/B/A + bin 1..4; progresses only after each axis completes.
bool navActive=false;
uint8_t navRow=0, navBin=0;
// Z diagnostic: electrical pulses only, no Z position is estimated.
// Each batch is individually armed; 400 requires inspection of a 200 test.
bool zTestArmed=false, zTest200Observed=false, zTest200AwaitInspection=false;
// Mounted Z: calibration always by actual ruler measurement, never inferred from Y.
// Z PPM saved in EEPROM; never assume the Z physical position after reset.
bool zKnown=false, zCalPending=false, zC2Enabled=false, zC2Sequence=false, zAutoSequenceRunning=false;
// Only the calibration SPEED PROFILE is volatile; measured PPM is persisted.
enum class ZCalProfile:uint8_t { GENTLE, ALTERNATE };
ZCalProfile zCalProfile=ZCalProfile::GENTLE;
void printZCalProfile() {
  Serial.println(zCalProfile==ZCalProfile::GENTLE
    ? F("Z_CAL_PROFILE|GENTLE|START_42PPS|CRUISE_125PPS|100_PULSE_FIRST")
    : F("Z_CAL_PROFILE|ALTERNATE|START_83PPS|CRUISE_200PPS|OPERATOR_SUPERVISED"));
}
uint16_t zPpm=0;
// V91: nonvolatile PHYSICAL Z calibration (not position) stored at 4020..4027.
// First flash imports the operator's previously measured 100 pulses / 1.2mm
// => rounded 83 pulses/mm. This is explicitly tied to unchanged hardware.
// Z position is NEVER restored at startup; physically verify D25 then Z_AT_HOME.
constexpr int Z_CAL_EE=4020;
constexpr uint32_t Z_CAL_MAGIC=0x5A43414CUL;
constexpr uint16_t Z_PREVIOUSLY_MEASURED_PPM=83U;
struct ZCalibrationRecord { uint32_t magic; uint16_t ppm; uint16_t check; };
static_assert(sizeof(ZCalibrationRecord)==8, "Unexpected Z EEPROM record size");
static_assert(Z_CAL_EE+sizeof(ZCalibrationRecord)<=4096, "Z calibration exceeds Mega EEPROM");
bool zCalibrationSaved=false;
uint16_t zCalCheck(uint16_t ppm) {return (uint16_t)(ppm ^ 0xA55AU);}
void saveZCalibration(uint16_t ppm) {
  if(ppm<10U || ppm>2000U) return;
  ZCalibrationRecord r={Z_CAL_MAGIC,ppm,zCalCheck(ppm)};
  EEPROM.update(Z_CAL_EE,0); // invalidate transaction before payload write
  r.magic &= 0xFFFFFF00UL;
  EEPROM.put(Z_CAL_EE,r);
  EEPROM.update(Z_CAL_EE,(uint8_t)(Z_CAL_MAGIC & 0xFF)); // final commit
  zCalibrationSaved=true;
}
void loadZCalibration() {
  ZCalibrationRecord r={};
  EEPROM.get(Z_CAL_EE,r);
  if(r.magic==Z_CAL_MAGIC && r.ppm>=10U && r.ppm<=2000U && r.check==zCalCheck(r.ppm)) {
    zPpm=r.ppm;zCalibrationSaved=true;
    Serial.print(F("Z_CAL_EEPROM_LOADED|PPM|"));Serial.println(zPpm);
  } else {
    // Import only the user's previously measured value; not auto-homing.
    zPpm=Z_PREVIOUSLY_MEASURED_PPM;
    saveZCalibration(zPpm);
    Serial.println(F("Z_CAL_EEPROM_INITIALIZED|PPM|83|PREVIOUS_100_PULSES_1_2MM_MEASUREMENT|CHECK_HARDWARE_UNCHANGED"));
  }
}
void printZSavedCalibration() {
  Serial.print(F("Z_CAL_SAVED|EEPROM|"));Serial.print(zCalibrationSaved?F("YES"):F("NO"));
  Serial.print(F("|PPM|"));Serial.print(zPpm);
  Serial.println(F("|POSITION_NOT_PERSISTED|D25_HOME_CONFIRM_REQUIRED_AFTER_RESET"));
}
uint16_t zCalTotal=0;
bool zCalReleased=false;
int32_t zPosSteps=0;
uint32_t zC2EnableMs=0;
enum class ZOp:uint8_t { NONE, CAL_OUT, HOME_IN, C2_OUT };
ZOp zOp=ZOp::NONE;
void beginZMounted(ZOp op,uint32_t pulses);
// V93: incremental gripper motion; mechanical opening direction is learned by the operator.
// D27 is the GRIP sensor; D26 remains exclusively the Y-bottom limit.
Servo gripServo;
// V111: D27 dynamic closing plus NINETEEN slow 1-degree steps after verified contact.
// D27 validation retained only while wiring is unchanged; no force measurement.
// 160 is only the servo command range boundary, NOT a validated mechanical safe limit.
// DO NOT run with a bottle until the jaw mechanics have been verified to be safe
// across the possible travel; use physical emergency power disconnect.
constexpr uint8_t GRIP_SERVO_COMMAND_MAX=160;
// NINETEEN extra degrees can STILL overload fragile glass; check actual load and padding.
constexpr uint8_t GRIP_AFTER_CONTACT_EXTRA_DEG=9; // V116: +9 degrees after BOTH inputs stable; not force feedback
constexpr uint8_t GRIP_SINGLE_SIDE_MAX_EXTRA_DEG=9; // maximum extra close after first side before second side
constexpr uint16_t GRIP_AFTER_CONTACT_SETTLE_MS=500; // V114: allow gripper to settle before Z retracts
constexpr int GRIP_D27_VERIFIED_EE=4036; // two bytes; separate from open angle record
constexpr int GRIP_OPEN_EE=4032; // avoids Z record 4020..4027 and XY records
constexpr uint8_t GRIP_OPEN_TAG=0xC7;
uint8_t gripOpenAngle=5, gripCloseAngle=GRIP_SERVO_COMMAND_MAX, gripAngle=90;
bool gripOpenLearned=true, gripCloseLearned=false;
void loadGripOpen() {
  uint8_t a=EEPROM.read(GRIP_OPEN_EE+1);
  if(EEPROM.read(GRIP_OPEN_EE)==GRIP_OPEN_TAG && a<=20 &&
     EEPROM.read(GRIP_OPEN_EE+2)==(uint8_t)(a^0xA5U)) {
    gripOpenAngle=a;gripOpenLearned=true;
    Serial.print(F("GRIP_OPEN_EEPROM_LOADED|DEG|"));Serial.println(a);
  } else {
    gripOpenAngle=5;gripOpenLearned=true;
    Serial.println(F("GRIP_OPEN_DEFAULT|5_DEG|OPERATOR_PREVIOUSLY_TESTED|SAVE_WITH_GRIP_SET_OPEN_HERE"));
  }
}
void saveGripOpen() {
  EEPROM.update(GRIP_OPEN_EE,0);
  EEPROM.update(GRIP_OPEN_EE+1,gripOpenAngle);
  EEPROM.update(GRIP_OPEN_EE+2,(uint8_t)(gripOpenAngle^0xA5U));
  EEPROM.update(GRIP_OPEN_EE,GRIP_OPEN_TAG);
}
bool gripOpenTested=false, gripReleasedVerified=false, gripPressedVerified=false;
uint8_t gripIndependentVerifiedMask=0;
void clearGripD27SavedVerification() {
  EEPROM.update(GRIP_D27_VERIFIED_EE,0);
}
void saveGripD27Verification() {
  EEPROM.update(GRIP_D27_VERIFIED_EE,0);
  EEPROM.update(GRIP_D27_VERIFIED_EE+1,HW::GRIP_D28_DIRECT_NC?0x73:0x74);
  EEPROM.update(GRIP_D27_VERIFIED_EE,0xD8);
}
void loadGripD27Verification() {
  if(EEPROM.read(GRIP_D27_VERIFIED_EE)!=0xD8 ||
     EEPROM.read(GRIP_D27_VERIFIED_EE+1)!=(HW::GRIP_D28_DIRECT_NC?0x73:0x74)) {
    Serial.println(F("GRIP_DUAL_CHECK|NEW_D28_REQUIRES_VALIDATION|TEST_EACH_THEN_BOTH"));return;
  }
  // Saved electrical test is valid only for the UNCHANGED sensor wiring.
  // Require released LOW continuously for 350ms before reusing it.
  for(uint16_t i=0;i<350;++i) {
    if(gripAnyContact()) {
      Serial.println(F("GRIP_DUAL_SAVED_TEST_NOT_REUSED|HIGH_AT_BOOT|INSPECT_SWITCH"));return;
    }
    delay(1);
  }
  gripPressedVerified=true;gripReleasedVerified=true;gripIndependentVerifiedMask=3;
  Serial.println(F("GRIP_DUAL_TEST_REUSED|LOW_STABLE_350MS|UNCHANGED_WIRING_ONLY"));
}
bool gripArmed=false, gripAutoRequested=false, gripClosing=false, gripOpening=false;
bool gripTestClosing=false, gripOpeningMarksTested=false;
bool gripHolding=false, gripRetractionActive=false;
uint8_t gripTargetAngle=90;
uint32_t gripLostSinceMs=0;
uint32_t gripArmedMs=0, gripStartedMs=0, gripNextStepMs=0, gripHighSince=0;
bool gripExtraContactStepPending=false;
uint8_t gripExtraStepsCompleted=0;
uint32_t gripExtraStepAtMs=0;
uint8_t gripContactFirstAngle=0;
bool gripFirstSideSeen=false;
uint8_t gripFirstSideAngle=0;
constexpr uint16_t GRIP_STABLE_MS=300;
constexpr uint32_t GRIP_STEP_INTERVAL_MS=85UL, GRIP_TIMEOUT_MS=16000UL;
constexpr uint32_t GRIP_ARM_MS=180000UL;
constexpr uint8_t GRIP_JOG_DEGREES=2;
bool gripLowRangeArmed=false;
uint32_t gripLowRangeArmedAtMs=0;
void gripStatus() {
  const uint8_t mask=gripContactMask();
  Serial.print(F("GRIP|D27|"));Serial.print((mask&1)?F("HIGH_CONTACT_OR_WIRE"):F("LOW_RELEASED"));
  Serial.print(F("|D28|"));Serial.print((mask&2)?F("PRESSED_LOGICAL_HIGH"):F("RELEASED_LOGICAL_LOW"));
  Serial.print(F("|D28_RAW|"));Serial.print(digitalRead(HW::GRIP_SWITCH_2)==HIGH?F("HIGH"):F("LOW"));
  Serial.print(F("|D28_DIRECT_MODE|"));Serial.print(HW::GRIP_D28_DIRECT_NC?F("NC"):F("NO"));
  Serial.print(F("|BOTH_HIGH|"));Serial.print(mask==3?F("YES"):F("NO"));
  Serial.print(F("|INDEPENDENT_TEST_MASK|"));Serial.print(gripIndependentVerifiedMask);
  Serial.print(F("|SERVO_D11|ANGLE|"));Serial.print(gripAngle);
  Serial.print(F("|ATTACHED|"));Serial.print(gripServo.attached()?F("YES"):F("NO"));
  Serial.print(F("|OPEN|"));Serial.print(gripOpenAngle);
  Serial.print(F("|CLOSE_MAX|"));Serial.print(gripCloseAngle);
  Serial.print(F("|OPEN_LEARNED|"));Serial.print(gripOpenLearned?F("YES"):F("NO"));
  Serial.print(F("|CLOSE_LEARNED|NOT_REQUIRED|STOP_ON_BOTH_D27_D28|SERVO_COMMAND_RANGE_END|"));Serial.print(GRIP_SERVO_COMMAND_MAX);
  Serial.print(F("|OPEN_TESTED|"));Serial.print(gripOpenTested?F("YES"):F("NO"));
  Serial.print(F("|CONTACT_EXTRA_DEG|"));Serial.print(GRIP_AFTER_CONTACT_EXTRA_DEG);
  Serial.print(F("|PRESS_VERIFIED|"));Serial.print(gripPressedVerified?F("YES"):F("NO"));
  Serial.print(F("|RELEASE_VERIFIED|"));Serial.print(gripReleasedVerified?F("YES"):F("NO"));
  Serial.print(F("|ARMED|"));Serial.print(gripArmed?F("YES"):F("NO"));
  Serial.print(F("|CLOSING|"));Serial.print(gripClosing?F("YES"):F("NO"));
  Serial.print(F("|OPENING|"));Serial.print(gripOpening?F("YES"):F("NO"));
  Serial.print(F("|HOLDING|"));Serial.println(gripHolding?F("YES"):F("NO"));
}
void gripWrite(uint8_t a) {
  // Preload the target BEFORE first attachment; initial attachment may still jump
  // if the physical shaft angle differs. Never attach with a bottle in place.
  gripServo.write(a);
  if(!gripServo.attached()) gripServo.attach(HW::GRIP_SERVO);
  gripAngle=a;
}
bool gripAnglesReady() {
  return gripOpenLearned && gripOpenAngle<GRIP_SERVO_COMMAND_MAX;
}
void beginGripIncremental(uint8_t target,bool marksOpen) {
  gripTargetAngle=target;gripOpening=true;gripOpeningMarksTested=marksOpen;
  gripStartedMs=millis();gripNextStepMs=gripStartedMs;
  Serial.print(F("GRIP_INCREMENTAL_START|FROM|"));Serial.print(gripAngle);
  Serial.print(F("|TO|"));Serial.print(gripTargetAngle);
  Serial.println(F("|1_DEG_EVERY_85MS"));
}
void startGripClosing(bool automatic=true) {
  // Both supervised and automatic closing require dual switch verification.
  // Automatic pickup/return still requires the previously validated, saved switch.
  if(!gripAnglesReady() || !gripServo.attached() || !gripOpenTested ||
     gripAnyContact() || gripAngle!=gripOpenAngle || !gripPressedVerified || !gripReleasedVerified ||
     (automatic && (!gripAutoRequested || !zKnown || zPosSteps<=0))) {
    gripAutoRequested=false;
    Serial.println(F("GRIP_BLOCKED|CHECK_ATTACHED_OPEN_TESTED_BOTH_LOW_OPEN_ANGLE|REQUIRES_DUAL_VERIFICATION"));
    return;
  }
  gripAutoRequested=false;gripClosing=true;gripTestClosing=!automatic;gripHolding=false;
  gripStartedMs=millis();gripNextStepMs=gripStartedMs;gripHighSince=0;
  gripExtraContactStepPending=false;gripExtraStepsCompleted=0;gripExtraStepAtMs=0;gripContactFirstAngle=0;gripFirstSideSeen=false;gripFirstSideAngle=0;
  Serial.println(automatic?
    F("GRIP_CLOSING_AUTO|D27_D28_BOTH_HIGH_STABLE_300MS|PLUS_9_DEG|HOLD_THEN_Z_RETURN|16S_MAX"):
    F("GRIP_CLOSING_TEST|D27_D28_BOTH_HIGH_STABLE_300MS|PLUS_9_DEG|NO_Z_MOVEMENT|16S_MAX"));
}
// V111: bounded, single-use full pick-and-deliver path. No automatic boot motion.
enum class DeliveryStage : uint8_t { OFF, PICK_X, PICK_Y, PICK_Z, PICK_GRIP,
  PICK_RETRACT, LIFT_190, FAR_X, DROP_LOWER_50, DROP_Z,
  DROP_Z_LOWER_50, DROP_OPEN, DROP_Z_RAISE_50, DROP_RETRACT,
  DROP_RAISE_50, RETURN_X, RETURN_Y, FINISHED, PICK_LIFT };
DeliveryStage deliveryStage=DeliveryStage::OFF;
uint8_t deliveryRow=0, deliveryBin=0;
bool pickupLiftClearanceConfirmed=false;
bool deliveryXToFar=false;
uint32_t deliveryXStarted=0,deliveryXLastUs=0,deliveryXPulses=0;
uint32_t deliveryLimitSince=0,deliveryLimitLowSince=0,deliveryLimitCandidateSince=0;
constexpr uint16_t DELIVERY_HEIGHT_MM=190;
constexpr uint16_t DELIVERY_LOWER_MM=50; // V110: descend 50mm from 190mm at D23 before Z insertion
constexpr uint16_t DELIVERY_DROP_Y_MM=DELIVERY_HEIGHT_MM-DELIVERY_LOWER_MM;
static_assert(DELIVERY_DROP_Y_MM==140, "delivery target must be Y=140mm");
constexpr uint16_t DELIVERY_INSERT_MM=100;
constexpr uint16_t DELIVERY_Z_EXTENDED_Y_MM=DELIVERY_DROP_Y_MM-50; // 90mm height: one supervised 5cm down/up while Z=100mm
static_assert(DELIVERY_Z_EXTENDED_Y_MM==90, "Z extended Y delivery endpoint");
constexpr uint32_t DELIVERY_X_MAX_PULSES=920UL*HW::XP; // forward search travel only
constexpr uint32_t DELIVERY_X_RETURN_MAX_COORD_MM=1100UL; // HARD absolute far-X plausibility bound, NOT a new forward target
uint32_t deliveryXRunPulseCap=DELIVERY_X_MAX_PULSES;
constexpr uint32_t DELIVERY_X_MAX_TIME_MS=180000UL;
bool deliveryActive() { return deliveryStage!=DeliveryStage::OFF && deliveryStage!=DeliveryStage::FINISHED; }
bool zRetractedForXY();
bool deliveryFarStage() { return deliveryActive() &&
  (deliveryStage==DeliveryStage::DROP_Z || deliveryStage==DeliveryStage::DROP_OPEN ||
   deliveryStage==DeliveryStage::DROP_RETRACT ||
   deliveryStage==DeliveryStage::DROP_Z_LOWER_50 || deliveryStage==DeliveryStage::DROP_Z_RAISE_50); }
bool deliveryAtFar() { return deliveryFarStage() && xFar(); }
// Only the delivery's bounded 190<->140mm Y segment may move while D23 is HIGH.
// Z must be fully at HOME; X remains stationary. A lost D23 immediately faults.
bool deliveryYExtendedAtFar() {
  return deliveryActive() && xFar() &&
    (deliveryStage==DeliveryStage::DROP_Z_LOWER_50 || deliveryStage==DeliveryStage::DROP_Z_RAISE_50) &&
    mode!=Mode::FAULT && zKnown && zPpm>0 &&
    zPosSteps==(int32_t)DELIVERY_INSERT_MM*zPpm && !zHome() &&
    yKnown && yPos>=(int32_t)DELIVERY_Z_EXTENDED_Y_MM*HW::YP &&
    yPos<=(int32_t)DELIVERY_DROP_Y_MM*HW::YP;
}
bool deliveryYAtFar() {
  return deliveryActive() && xFar() &&
   (((deliveryStage==DeliveryStage::DROP_LOWER_50 || deliveryStage==DeliveryStage::DROP_RAISE_50) && zRetractedForXY()) ||
    deliveryYExtendedAtFar());
}
void deliveryAbort(const __FlashStringHelper* reason);
void deliveryProgress();
void beginYMove(int32_t dest);
void tickDeliveryX();
bool deliveryConfirmZHome();
void deliveryStart(uint8_t row,uint8_t bin);

void tickGrip() {
  if(!gripClosing && !gripOpening) return;
  const uint32_t now=millis();
  if(gripOpening) {
    if((uint32_t)(now-gripStartedMs)>GRIP_TIMEOUT_MS) {
      gripOpening=false;gripOpenTested=false;
      Serial.println(F("GRIP_OPEN_TIMEOUT|STOP|CHECK_MECHANICAL_CLEARANCE"));return;
    }
    if((uint32_t)(now-gripNextStepMs)<GRIP_STEP_INTERVAL_MS) return;
    gripNextStepMs=now;
    if(gripAngle==gripTargetAngle) {
      gripOpening=false;
      if(gripOpeningMarksTested) gripOpenTested=true;
      Serial.print(F("GRIP_OPEN_OR_JOG_DONE|ANGLE|"));Serial.println(gripAngle);
      return;
    }
    const int8_t dir=gripTargetAngle>gripAngle?1:-1;
    gripWrite((uint8_t)((int)gripAngle+dir));
    return;
  }
  // After BOTH inputs stable, command nine EXTRA degrees, one degree
  // at a time. This is NOT force feedback or proof that a glass bottle is safe.
  if(gripExtraContactStepPending) {
    if(!gripContact()) {
      gripClosing=false;gripTestClosing=false;gripExtraContactStepPending=false;
      Serial.println(F("GRIP_FAILED|D27_OR_D28_LOST_AFTER_EXTRA_STEP|NO_Z_RETURN"));return;
    }
    if((uint32_t)(now-gripExtraStepAtMs)<GRIP_STEP_INTERVAL_MS) return;
    if(gripExtraStepsCompleted<GRIP_AFTER_CONTACT_EXTRA_DEG) {
      if(gripAngle>=GRIP_SERVO_COMMAND_MAX) {
        gripClosing=false;gripTestClosing=false;gripExtraContactStepPending=false;
        Serial.println(F("GRIP_FAILED|POST_CONTACT_SERVO_RANGE_END|NO_Z_RETURN"));return;
      }
      gripWrite((uint8_t)(gripAngle+1));
      ++gripExtraStepsCompleted;
      gripExtraStepAtMs=now;
      return;
    }
    // Let the final step settle before recognizing completed grip contact.
    if((uint32_t)(now-gripExtraStepAtMs)<GRIP_AFTER_CONTACT_SETTLE_MS) return;
    gripExtraContactStepPending=false;
    gripClosing=false;
    Serial.print(F("GRIP_CONTACT_STABLE|D27_D28|300MS|FIRST_ANGLE|"));Serial.print(gripContactFirstAngle);
    Serial.print(F("|EXTRA_DEG|"));Serial.print(gripAngle-gripContactFirstAngle);
    Serial.print(F("|HOLD_ANGLE|"));Serial.println(gripAngle);
    if(gripTestClosing) {
      gripTestClosing=false;gripHolding=false;
      Serial.println(F("GRIP_TEST_CONTACT_OK|NO_Z_RETURN|VERIFY_PHYSICAL_GRIP_NO_SLIP"));return;
    }
    gripHolding=true; // Leave Servo attached: pulses continue at commanded hold angle; no force feedback.
    Serial.println(F("GRIP_Z_RETURN_START|KEEP_SERVO_TORQUE|CHECK_REAR_CLEARANCE"));
    if(mode!=Mode::IDLE || !zKnown || zPosSteps<=0 || zHome() || xFar()) {
      Serial.println(F("GRIP_RETURN_BLOCKED|Z_STAYS_EXTENDED|CHECK_LIMITS"));return;
    }
    if(deliveryStage==DeliveryStage::PICK_GRIP) {
      deliveryStage=DeliveryStage::PICK_LIFT;
      Serial.println(F("PICK_LIFT_Y15|Z_STAYS_EXTENDED|SERVO_HOLD"));
      beginYMove(yPos+15L*HW::YP);
      if(mode!=Mode::Y_MOVING) deliveryAbort(F("PICK_LIFT_START_BLOCKED"));
      return;
    }
    gripRetractionActive=true;gripLostSinceMs=0;
    beginZMounted(ZOp::HOME_IN,(uint32_t)zPosSteps+HW::Z_HOME_EXTRA_PULSES);
    if(mode!=Mode::Z_MOUNTED) gripRetractionActive=false;
    return;
  }
  const uint8_t mask=gripContactMask();
  if(mask && !gripFirstSideSeen) {
    gripFirstSideSeen=true;gripFirstSideAngle=gripAngle;
    Serial.print(F("GRIP_FIRST_SIDE|MASK|"));Serial.print(mask);
    Serial.print(F("|ANGLE|"));Serial.println(gripAngle);
  }
  if(mask==3) {
    if(!gripHighSince) gripHighSince=now?now:1;
    if((uint32_t)(now-gripHighSince)>=GRIP_STABLE_MS) {
      gripContactFirstAngle=gripAngle;
      if((uint16_t)gripAngle+GRIP_AFTER_CONTACT_EXTRA_DEG>GRIP_SERVO_COMMAND_MAX) {
        gripClosing=false;gripTestClosing=false;
        Serial.println(F("GRIP_FAILED|NO_ROOM_FOR_POST_CONTACT_TIGHTENING|NO_Z_RETURN"));return;
      }
      gripExtraContactStepPending=true;
      gripExtraStepsCompleted=0;
      gripExtraStepAtMs=now;
      Serial.print(F("GRIP_BOTH_CONFIRMED|FIRST_ANGLE|"));Serial.print(gripContactFirstAngle);
      Serial.println(F("|EXTRA_9_DEG|ONE_DEG_EVERY_85MS|SETTLE_500MS|CHECK_LOAD"));
      return;

    }
  } else gripHighSince=0;
  if((uint32_t)(now-gripStartedMs)>GRIP_TIMEOUT_MS) {
    gripClosing=false;gripTestClosing=false;
    Serial.println(F("GRIP_FAILED|TIMEOUT_16S|NO_Z_RETURN|CHECK_JAWS_AND_SENSOR"));return;
  }
  if(mask==3) return; // hold angle until BOTH stay HIGH for 300ms
  if(gripFirstSideSeen && gripAngle-gripFirstSideAngle>=GRIP_SINGLE_SIDE_MAX_EXTRA_DEG) {
    gripClosing=false;gripTestClosing=false;gripExtraContactStepPending=false;
    Serial.println(F("GRIP_FAILED|SECOND_SWITCH_NOT_HIGH_WITHIN_9_DEG|NO_Z_RETURN|CHECK_ALIGNMENT"));return;
  }
  if((uint32_t)(now-gripNextStepMs)<GRIP_STEP_INTERVAL_MS) return;
  gripNextStepMs=now;
  if(gripAngle>=GRIP_SERVO_COMMAND_MAX) {
    gripClosing=false;gripTestClosing=false;
    Serial.println(F("GRIP_FAILED|SERVO_COMMAND_RANGE_END_NO_STABLE_DUAL_CONTACT|NO_Z_RETURN|CHECK_MECHANICS"));return;
  }
  const int8_t dir=1; // physical closing verified by operator = increasing angle
  gripWrite((uint8_t)((int)gripAngle+dir));
}

bool zMountedArmed=false, zHomeArmed=false, zHomeContactPending=false;
uint32_t zArmAtMs=0;
uint32_t zHomeHighSince=0;
bool zHomeSeenReleased=false;
bool zCalD25HighActive=false; // V88 rear switch monitor state for bounded CAL_OUT only
// V81: a transient HIGH is never a confirmed limit. No step pulses during
// uncertainty. Require continuous HIGH 150ms, or continuous LOW 80ms to resume.
constexpr uint16_t Z_HIGH_CONFIRM_MS=150;
constexpr uint16_t Z_LOW_RECOVER_MS=80;
constexpr uint16_t Z_NOISE_TIMEOUT_MS=2500;
uint32_t zFilterStartMs=0, zFilterHighMs=0, zFilterLowMs=0;
uint16_t zIgnoredGlitches=0;
enum class ZFilterResult:uint8_t { CLEAR, PAUSED, HIGH_CONFIRMED, UNSTABLE };
void resetZFilter() {zFilterStartMs=0;zFilterHighMs=0;zFilterLowMs=0;}
ZFilterResult checkZFiltered(uint32_t nowMs) {
  const bool high=zHome();
  if(!zFilterStartMs && !high) return ZFilterResult::CLEAR;
  if(!zFilterStartMs) {
    zFilterStartMs=nowMs?nowMs:1;
    zFilterHighMs=zFilterStartMs;
    zFilterLowMs=0;
    digitalWrite(HW::Z_STEP,HIGH);
    Serial.println(F("Z_D25_HIGH_CANDIDATE|PULSES_PAUSED|FILTER_150MS"));
  }
  if((uint32_t)(nowMs-zFilterStartMs)>Z_NOISE_TIMEOUT_MS)
    return ZFilterResult::UNSTABLE;
  if(high) {
    if(!zFilterHighMs) zFilterHighMs=nowMs?nowMs:1;
    zFilterLowMs=0;
    if((uint32_t)(nowMs-zFilterHighMs)>=Z_HIGH_CONFIRM_MS)
      return ZFilterResult::HIGH_CONFIRMED;
  } else {
    zFilterHighMs=0;
    if(!zFilterLowMs) zFilterLowMs=nowMs?nowMs:1;
    if((uint32_t)(nowMs-zFilterLowMs)>=Z_LOW_RECOVER_MS) {
      resetZFilter();
      if(zIgnoredGlitches<65535U) ++zIgnoredGlitches;
      Serial.print(F("Z_D25_NOISE_IGNORED|LOW_STABLE_80MS|COUNT|"));
      Serial.println(zIgnoredGlitches);
      return ZFilterResult::CLEAR;
    }
  }
  return ZFilterResult::PAUSED;
}
// X/Y motion is interlocked while Z is extended or its actual rear reference
// is uncertain. D25 HIGH can also mean broken NC wire: visual checks remain required.
bool zRetractedForXY() {
  return !zCalPending && !zHomeContactPending &&
         (zReferenceOnly || (zKnown && zPosSteps==0)) && zHome();
}

uint32_t zTestArmAtMs=0;
uint16_t zTestPulsesDone=0;

// High-speed Y can ONLY be entered via an operator-armed, short bench test.
// A vertical loaded axis without an upper physical limit must NOT run full travel at 32mm/s.
bool y32BenchArmed=false, y32BenchRunning=false;
// Navigation speed must be intentionally selected after every boot.
// Phase qualification is NEVER persisted; electrical faults revoke it.
uint8_t yNavVerifiedMax=3; // 3 => 8mm/s may be tried, 8=>16, 16=>32
bool yNavPendingInspection=false;
uint8_t yNavPendingSpeed=0;
uint32_t yNavMotionStartedSteps=0;
uint32_t yNavMotionStartedAtMs=0;
uint32_t yNavMotionStartD26Events=0;

uint32_t y32BenchArmMs=0;
constexpr uint16_t Y32_BENCH_MM=20;
constexpr uint32_t Y32_BENCH_ARM_MS=15000UL;
bool busy() { return (mode!=Mode::IDLE && mode!=Mode::FAULT) || gripClosing || gripOpening; }

// EEPROM positions are estimates, never proof of physical location.
// EEPROM only writes when motion starts/ends or a reference is confirmed.
// Transaction: invalidate the first magic byte BEFORE moving; commit it LAST.
// If reset happens mid-motion, the old checkpoint cannot be restored.
constexpr int POSITION_EE=3952; // 32 bytes reserved, no overlap with 3992/4000
constexpr uint32_t POSITION_MAGIC=0x5053569BUL;
// EEPROM format retains absolute XY steps/physical zero; row centers change
// but XY reference, pulses/mm and EEPROM coordinate format do not change.
// Never restore a saved checkpoint unless the operator verified zero motion.
constexpr uint16_t POSITION_REV=50;
constexpr uint16_t CENTERS_SIGNATURE=7756; // Retain V49/V50/V51 EEPROM physical XY format compatibility
struct PositionRecord {
  uint32_t magic;
  uint16_t revision;
  int32_t xSteps;
  int32_t ySteps;
  uint16_t xPpm;
  uint16_t yPpm;
  uint16_t centersSignature;
  uint8_t crc;
};
static_assert(sizeof(PositionRecord)<=32, "EEPROM position record too large");
static_assert(POSITION_EE+32<=Y_CAL_EE, "EEPROM settings overlap");
PositionRecord lastSaved={};
bool checkpointAvailable=false;

uint8_t crcStep(uint8_t crc,uint8_t data) {
  crc^=data;
  for(uint8_t j=0;j<8;++j) crc=(crc & 0x80) ? (uint8_t)((crc<<1)^0x07) : (uint8_t)(crc<<1);
  return crc;
}
uint8_t positionCrc(const PositionRecord &r) {
  uint8_t crc=0xAC;
  const uint32_t v[]={r.revision,(uint32_t)r.xSteps,(uint32_t)r.ySteps,
                      r.xPpm,r.yPpm,r.centersSignature};
  for(uint8_t i=0;i<6;++i) for(uint8_t b=0;b<4;++b)
    crc=crcStep(crc,(uint8_t)(v[i]>>(8*b)));
  return crc;
}
bool validCheckpoint(const PositionRecord &r) {
  return r.magic==POSITION_MAGIC && r.revision==POSITION_REV &&
         r.xPpm==HW::XP && r.yPpm==HW::YP &&
         r.centersSignature==CENTERS_SIGNATURE && r.crc==positionCrc(r) &&
         r.xSteps>=0 && r.xSteps<=(int32_t)HW::X_SAFE_MM*HW::XP &&
         r.ySteps>=0 && r.ySteps<=(int32_t)HW::Y_ROW[3]*HW::YP;
}
void loadCheckpoint() {
  checkpointAvailable=false;
  EEPROM.get(POSITION_EE,lastSaved);
  checkpointAvailable=validCheckpoint(lastSaved);
}
void invalidateCheckpoint() {
  EEPROM.update(POSITION_EE,0); // first byte of 0x...9B magic
  checkpointAvailable=false;
}
void saveCheckpoint() {
  if(!xKnown || !yKnown || mode!=Mode::IDLE) return;
  PositionRecord r={};
  r.magic=POSITION_MAGIC; r.revision=POSITION_REV;
  r.xSteps=xPos; r.ySteps=yPos;
  r.xPpm=HW::XP; r.yPpm=HW::YP;
  r.centersSignature=CENTERS_SIGNATURE; r.crc=positionCrc(r);
  invalidateCheckpoint();
  // Store an invalid magic until all payload fields have been written.
  r.magic &= 0xFFFFFF00UL;
  EEPROM.put(POSITION_EE,r);
  EEPROM.update(POSITION_EE,(uint8_t)(POSITION_MAGIC & 255));
  r.magic=POSITION_MAGIC;
  lastSaved=r;checkpointAvailable=true;
}
void printSavedPosition() {
  Serial.print(F("SAVED_POSITION|"));
  if(!checkpointAvailable) {Serial.println(F("NONE_OR_INVALID|REFERENCE_X_Y_ONCE"));return;}
  Serial.print(F("X|"));printMm(lastSaved.xSteps,HW::XP);
  Serial.print(F("MM|Y|"));printMm(lastSaved.ySteps,HW::YP);
  Serial.println(F("MM|UNTRUSTED_AFTER_RESET|RESTORE_POSITION_UNMOVED_REQUIRES_VISUAL_CONFIRMATION"));
}
void printPosition() {
  Serial.print(F("POS|X|"));
  if(xKnown) { printMm(xPos,HW::XP); Serial.print(F("MM|OPEN_LOOP_ESTIMATE")); }
  else Serial.print(F("UNKNOWN|HOME_X_REQUIRED"));
  Serial.print(F("|Y|"));
  if(yKnown) { printMm(yPos,HW::YP); Serial.print(F("MM|OPEN_LOOP_ESTIMATE")); }
  else Serial.print(F("UNKNOWN|Y_AT_D_REQUIRED"));
  Serial.print(F("|Z|"));
  if(zKnown && zPpm) {printMm(zPosSteps,zPpm);Serial.println(F("MM|MOUNTED_OPEN_LOOP_ESTIMATE"));}
  else Serial.println(zReferenceOnly?F("0MM|D25_PHYSICALLY_CONFIRMED|NO_Z_MM_TRACKING"):
                               F("UNKNOWN|D25_Z_HOME_NOT_CONFIRMED|NO_Z_CALIBRATION"));
}
void printLimits() {
  Serial.print(F("LIMITS|D22_X_HOME|")); Serial.print(xHome()?F("HIGH_PRESSED_OR_WIRE"):F("LOW_FREE"));
  Serial.print(F("|D23_X_FAR|")); Serial.print(xFar()?F("HIGH_PRESSED_OR_WIRE"):F("LOW_FREE"));
  Serial.print(F("|D26_Y_BOTTOM|")); Serial.print(yBottom()?F("HIGH_PRESSED_OR_WIRE"):F("LOW_FREE"));
  Serial.print(F("|D25_Z_HOME|")); Serial.println(zHome()?F("HIGH_PRESSED_OR_WIRE"):F("LOW_FREE"));
}
void fail(const __FlashStringHelper* why) {
  deliveryStage=DeliveryStage::OFF;
  gripArmed=false;gripAutoRequested=false;gripClosing=false;gripOpening=false;gripTestClosing=false;gripRetractionActive=false;
  if(mode==Mode::Y_MANUAL_DOWN || mode==Mode::Y_MANUAL_D26_VERIFY)
    yManualDownTotal+=(uint16_t)phasePulses; // count all attempts, even failed

  digitalWrite(HW::X_STEP,HIGH); digitalWrite(HW::Y_STEP,HIGH);
  // V87: Stop STEP pulses on a fault, but preserve Z holding torque if Z was moving.
  // Do not turn on Z unexpectedly for faults on other axes.
  const bool zWasMoving=(mode==Mode::Z_MOUNTED || mode==Mode::Z_TEST);
  digitalWrite(HW::Z_STEP,HIGH);
  if(zWasMoving) zEnable(true);
  zTestArmed=false; zTest200AwaitInspection=false;zCalD25HighActive=false;resetZFilter();
  zKnown=false;zCalPending=false;zC2Enabled=false;zC2Sequence=false;zAutoSequenceRunning=false;
  zMountedArmed=false;zHomeArmed=false;zHomeContactPending=false;zOp=ZOp::NONE;
  // Keep coil holding torque on Y to reduce drop risk. Mechanical support needed.
  xEnable(true); yEnable(true);
  xKnown=false; yKnown=false; zReferenceOnly=false;
  xMoveD22Paused=false;xMoveD22PausedAt=0;xMoveD22LowSince=0;
  xAtHomeOperatorConfirmed=false; yAtBottomOperatorConfirmed=false;
  navActive=false; mode=Mode::FAULT;
  xyHomeArmed=false;xyHomeAwaitYConfirm=false;xyHomeAwaitX=false;
  y32BenchArmed=false; y32BenchRunning=false; yMoveProfile=YMoveProfile::QUIET_2;
  yNavVerifiedMax=3; yNavPendingInspection=false; yNavPendingSpeed=0;
  yShortTestReadyToReturn=false;
  invalidateCheckpoint();
  yShortTestReadyToReturn=false;
  yShortReturnInProgress=false;
  yDiagAwaitOperator=false;
  yDiagUserSawUp=false;
  yRecoverArmed=false; yRecoveryMode=false;
  yRecoveryAuto=false; yRecoveryNeedsPhysicalConfirm=false;
  yReturnSawContact=false;
  yCal10Complete=false;
  yCalBatchPending=false;
  yCalStepsDone=0;
  yCStageArmed=false; yCStageActive=false;
  yManualDownArmed=false;
  yDownLastBatchReady=false;
  Serial.print(F("FAULT|"));Serial.println(why);
  Serial.println(F("PULSES_STOPPED|POSITION_INVALID|DRIVER_HOLD_ON|RESET_REQUIRED"));
  printLimits();
}

uint32_t smoothInterval(uint32_t total, uint32_t done,
                        uint32_t ramp, uint32_t startUs, uint32_t cruiseUs) {
  const uint32_t left=total>done?total-done:0;
  uint32_t progress=done<left?done:left;
  if (ramp>total/2UL) ramp=total/2UL;
  if (!ramp || progress>=ramp) return cruiseUs;
  // Smoothstep t*t*(3-2t) in Q10. Integer math fits 32 bits.
  uint32_t t=progress*1024UL/ramp;
  uint32_t t2=t*t/1024UL;
  uint32_t s=t2*(3072UL-2UL*t)/1024UL;
  return startUs-(startUs-cruiseUs)*s/1024UL;
}
uint32_t intervalForStep() {
  if(mode==Mode::Y_UNKNOWN_HOME) return Y_UNKNOWN_HOME_STEP_US;
  if(mode==Mode::X_HOMING) return HW::X_HOME_INTERVAL_US; // 10mm/s; raw D22 cuts steps instantly
  if(mode==Mode::X_MOVING) {
    uint32_t start=1563UL, cruise=521UL, ramp=2800UL;
    if(xSpeed==Speed::QUIET_8) {start=3125UL;cruise=1563UL;ramp=2400UL;}
    if(xSpeed==Speed::SMOOTH_15) {start=2500UL;cruise=833UL;ramp=2400UL;}
    if(xSpeed==Speed::FAST_28) {start=1563UL;cruise=446UL;ramp=3600UL;}
    if(xSpeed==Speed::FAST_32) {start=1563UL;cruise=391UL;ramp=4800UL;}
    return smoothInterval(plannedPulses,phasePulses,ramp,start,cruise);
  }
  if(mode==Mode::Y_RECOVERY_RETURN ||
     (mode==Mode::Y_TEST_RETURN && yReturnSawContact))
    return HW::Y_REAPPROACH_INTERVAL_US; // slow near the endstop, no acceleration
  if(mode==Mode::Y_TEST_UP || mode==Mode::Y_TEST_TO_50 || mode==Mode::Y_TEST_RETURN)
    return smoothInterval(plannedPulses,phasePulses,HW::Y_DIAG_RAMP_PULSES,
                          HW::Y_DIAG_START_US,HW::Y_DIAG_CRUISE_US);
  if(mode==Mode::Y_CAL_10)
    // Same start, cruise, and per-batch smooth acceleration/deceleration
    // as the Y_TEST_UP_250 profile that previously moved smoothly.
    return smoothInterval(plannedPulses,phasePulses,HW::Y_DIAG_RAMP_PULSES,
                          HW::Y_DIAG_START_US,HW::Y_DIAG_CRUISE_US);
  if(mode==Mode::Y_MANUAL_DOWN) {
    // Always very slow for <=1mm manual approach; no high-speed override.
    if(plannedPulses<=HW::YP) return HW::Y_REAPPROACH_INTERVAL_US;
    const uint32_t sinceRestart=phasePulses-yManualRampOriginPulses;
    const uint32_t remainingRun=plannedPulses-yManualRampOriginPulses;
    const uint32_t cruise=(yDownSpeed==YDownSpeed::MATCH_X_28)?HW::Y_DOWN_28MM_S_CRUISE_US:
       (yDownSpeed==YDownSpeed::MEDIUM_8)?HW::Y_DOWN_8MM_S_CRUISE_US:
          HW::Y_DOWN_4MM_S_CRUISE_US;
    const uint32_t ramp=(yDownSpeed==YDownSpeed::MATCH_X_28)?800UL:
       (yDownSpeed==YDownSpeed::MEDIUM_8)?600UL:300UL;
    return smoothInterval(remainingRun,sinceRestart,ramp,HW::Y_DOWN_DEFAULT_START_US,cruise);
  }
  if(mode==Mode::Y_MOVING) {
    if(yDeparturePending && !yDepartureReleased) return 6500UL;
    // After a stationary D26 transient re-enter the original smooth profile
    // from its START interval. Maintain total phasePulses and absolute yPos.
    const uint32_t origin=(ySign<0)?yNormalDownRampOriginPulses:yNormalUpRampOriginPulses;
    const uint32_t localDone=phasePulses-origin;
    const uint32_t localTotal=plannedPulses-origin;
    if(yMoveProfile==YMoveProfile::QUIET_2)
      return smoothInterval(localTotal,localDone,1250UL,10000UL,5000UL);
    if(deliveryStage==DeliveryStage::PICK_LIFT)
      return smoothInterval(localTotal,localDone,750UL,4000UL,1000UL);
    if(yMoveProfile==YMoveProfile::DELIVERY_32)
      return smoothInterval(localTotal,localDone,12500UL,4000UL,250UL); // 125 pulses/mm, peak 32mm/s; 100mm symmetric easing
    if(yMoveProfile==YMoveProfile::ORIGINAL_V66_2_5)
      return smoothInterval(localTotal,localDone,750UL,5200UL,3200UL);
    if(yMoveProfile==YMoveProfile::EXPERIMENT_3)
      return smoothInterval(localTotal,localDone,1500UL,8000UL,2667UL);
    if(yMoveProfile==YMoveProfile::NAV_8)
      return smoothInterval(localTotal,localDone,5000UL,4000UL,1000UL);
    if(yMoveProfile==YMoveProfile::NAV_16)
      return smoothInterval(localTotal,localDone,8750UL,4000UL,500UL);
    if(yMoveProfile==YMoveProfile::NAV_32) {
      // Gradual rise AND fall: last 100mm begins slowing, ending near 2mm/s.
      // Short moves use symmetric half-distance ramps rather than abruptly stopping.
      // Absolute Y coordinate and pulses/mm are unchanged.
      // If D26 pauses down travel, restart ramp from low speed.
      return smoothInterval(localTotal,localDone,12500UL,4000UL,250UL);
    }
    // Only the isolated 20mm bench test uses this shorter 8mm ramp.
    return smoothInterval(localTotal,localDone,1000UL,4000UL,250UL);
  }
  return 6500UL;
}
void sendStep(uint8_t pin, uint8_t pulseUs) {
  digitalWrite(pin,LOW); delayMicroseconds(pulseUs); digitalWrite(pin,HIGH);
}

void continueNavigation();
void finishZMounted(bool homedCandidate=false) {
  digitalWrite(HW::Z_STEP,HIGH);
  if(zOp==ZOp::CAL_OUT && zIgnoredGlitches>0)
    Serial.println(F("Z_CAL_D25_ANOMALIES|REAR_HOME_SIGNAL_UNRELIABLE|FIX_WIRING_BEFORE_AUTOMATED_MOVES"));
  // Keep Z enabled after mounted movement; mechanical brake/holding requirements
  // depend on apparatus. Manual E-stop required.
  mode=Mode::IDLE;zOp=ZOp::NONE;
  if(homedCandidate) {
    if(gripRetractionActive) {
      gripRetractionActive=false;
      Serial.println(F("GRIP_PICKUP_RETURN_HOME_CANDIDATE|SERVO_HOLDING|D25_FILTERED"));
    }
    zKnown=false;zReferenceOnly=false;zHomeContactPending=true;
    zC2Enabled=false;zC2Sequence=false;
    Serial.println(F("Z_D25_CONTACT_STOP|CANDIDATE_ONLY|CONFIRM_REAL_PRESS_WITH_Z_AT_HOME|NO_MORE_PULSES"));
  } else if(zCalPending) {
    zCalTotal += (uint16_t)phasePulses;
    zCalReleased=zHomeSeenReleased;
    Serial.print(F("Z_CAL_BATCH_DONE|TOTAL_PULSES|"));Serial.print(zCalTotal);
    Serial.println(zHome()?F("|D25_HIGH|INSPECT_MOTOR_SHAFT_AND_CLEARANCE|NO_MORE_PULSES_IF_JERKING"):
                          F("|D25_LOW|MEASURE_REAL_DISTANCE_FROM_INITIAL_MARK|Z_CAL_TENTHS_N"));
    if(zCalTotal>=HW::Z_CAL_MAX_PULSES && zHome()) {
      fail(F("Z_CAL_CAP_REACHED_D25_STILL_HIGH|INSPECT_SWITCH_AND_WIRING"));return;
    }
  } else {
    Serial.println(F("Z_MOUNTED_TARGET_PULSES_DONE|POSITION_ESTIMATED|CHECK_ACTUAL_CLEARANCE"));
    if(zAutoSequenceRunning) {
      zAutoSequenceRunning=false;zC2Sequence=false;zC2Enabled=false;
      Serial.println(F("Z75_DONE|INSPECT_REAL_75MM_INSERTION"));
      if(gripAutoRequested) startGripClosing();
      else Serial.println(F("NO_GRIP_AUTOMATION_ARMED|Z_STAYS_EXTENDED"));
    }
  }
  printPosition();
}
// V115: use one D23 sample per Z tick; pause on loss at delivery station.
uint32_t zD23PauseAt=0, zD23HighAt=0, zD23LowAt=0;
void tickZMounted(uint32_t nowMs) {
  if(mode!=Mode::Z_MOUNTED) return;
  const bool farExpected = deliveryStage==DeliveryStage::DROP_Z || deliveryStage==DeliveryStage::DROP_RETRACT;
  const bool farHigh = xFar();
  if(farExpected && (!farHigh || zD23PauseAt)) {
    digitalWrite(HW::Z_STEP,HIGH);
    if(!zD23PauseAt) {
      zD23PauseAt=nowMs?nowMs:1;
      Serial.println(F("Z_D23_LOW_CANDIDATE|PULSES_PAUSED"));
    }
    if((uint32_t)(nowMs-zD23PauseAt)>=2500UL) {
      fail(F("Z_D23_UNSTABLE|CHECK_WIRING"));return;
    }
    if(!farHigh) {
      zD23HighAt=0;
      if(!zD23LowAt) zD23LowAt=nowMs?nowMs:1;
      if((uint32_t)(nowMs-zD23LowAt)>=80UL) {
        fail(F("DELIVERY_D23_FAR_LOST_STABLE_LOW|CHECK_SWITCH"));return;
      }
      return;
    }
    zD23LowAt=0;
    if(!zD23HighAt) zD23HighAt=nowMs?nowMs:1;
    if((uint32_t)(nowMs-zD23HighAt)<100UL) return;
    zD23PauseAt=zD23HighAt=zD23LowAt=0;
    lastStepUs=micros();
    Serial.println(F("Z_D23_HIGH_STABLE_100MS|RESUME"));
  }
  if(zOp==ZOp::CAL_OUT && !yBottom()) {fail(F("Z_CAL_Y_BOTTOM_LOST|STOP"));return;}
  if(gripRetractionActive) {
    if(!gripContact()) {
      if(!gripLostSinceMs) gripLostSinceMs=nowMs?nowMs:1;
      if((uint32_t)(nowMs-gripLostSinceMs)>=200UL) {
        gripRetractionActive=false;
        fail(F("GRIP_D27_OR_D28_LOST_200MS_DURING_Z_RETRACT|STOP|CHECK_BOTTLE"));return;
      }
    } else gripLostSinceMs=0;
  }
  // V113: Z HOME_IN has NO elapsed-time cutoff. It is still bounded by
  // plannedPulses (measured extension plus 250 extra), the D25 filtered
  // home switch, signal-integrity guard, interlocks, and operator STOP.
  // A stationary/stalled motor must never be allowed to pulse indefinitely.
  // Other Z operations retain their time cap as an additional safeguard.
  if(farHigh && !farExpected) {
    Serial.print(F("Z_FAULT_DIAG|D23_UNEXPECTED_HIGH|Z_OP|"));
    Serial.print(zOp==ZOp::HOME_IN?F("HOME_IN"):zOp==ZOp::C2_OUT?F("C2_OUT"):F("CAL_OUT"));
    Serial.print(F("|PULSES_DONE|"));Serial.print(phasePulses);
    Serial.print(F("|PULSES_CAP|"));Serial.println(plannedPulses);
    fail(F("Z_D23_UNEXPECTED_HIGH|CHECK_SWITCH_OR_NOISE"));return;
  }
  if(zOp!=ZOp::HOME_IN && (uint32_t)(nowMs-startedMs)>HW::Z_MOUNTED_TIMEOUT_MS) {
    Serial.print(F("Z_FAULT_DIAG|NON_HOME_TIME_CAP|PULSES_DONE|"));Serial.print(phasePulses);
    Serial.print(F("|PULSES_CAP|"));Serial.println(plannedPulses);
    fail(F("Z_NON_HOME_TIME_CAP|Z_UNKNOWN"));return;
  }
  // Upon the FIRST unexpected raw HIGH, pause all Z pulses. This is NOT
  // a final stop or HOME: only 150ms of uninterrupted HIGH qualifies.
  // Momentary HIGH is ignored after 80ms uninterrupted LOW. Never advance
  // toward a hard endstop while HIGH is unresolved.
  // V88: During bounded, explicitly armed CAL_OUT only, D25 is a rear HOME
  // switch behind the moving carriage. Record abnormal HIGH readings but do
  // not pause OUT steps due to that one rear-switch input. Never apply this
  // exception to HOME_IN or C2_OUT, and never treat noisy D25 as a valid home.
  // Physical front clearance, supervision and a hardware E-stop are required.
  if(zOp==ZOp::CAL_OUT && zHomeSeenReleased && zHome()) {
    if(!zCalD25HighActive) {
      zCalD25HighActive=true;
      if(zIgnoredGlitches<65535U) ++zIgnoredGlitches;
      Serial.print(F("Z_CAL_OUT_D25_UNEXPECTED_HIGH|MONITOR_ONLY|EVENT|"));
      Serial.println(zIgnoredGlitches);
    }
  } else if(zOp==ZOp::CAL_OUT && zCalD25HighActive && !zHome()) {
    zCalD25HighActive=false;
    Serial.println(F("Z_CAL_OUT_D25_BACK_LOW|MONITOR_ONLY"));
  }
  const bool checkLimit = (zOp!=ZOp::CAL_OUT) && ((zOp==ZOp::HOME_IN) || zHomeSeenReleased);
  if(checkLimit) {
    ZFilterResult r=checkZFiltered(nowMs);
    if(r==ZFilterResult::UNSTABLE) {
      fail(F("Z_D25_UNSTABLE_2500MS|NO_MORE_PULSES|CHECK_WIRING"));return;
    }
    if(r==ZFilterResult::HIGH_CONFIRMED) {
      if(zOp==ZOp::HOME_IN) {resetZFilter();finishZMounted(true);return;}
      fail(F("Z_D25_STABLE_HIGH_WHILE_FORWARD|REAL_CONTACT_OR_BROKEN_WIRE"));return;
    }
    if(r==ZFilterResult::PAUSED) return;
  }
  if(!zHome()) zHomeSeenReleased=true;
  // CAL_OUT starts on the mechanically pressed switch. Each batch ends
  // after 500 pulses; operator must inspect before separately arming another.
  // A still-pressed switch at the end of a batch requires stationary inspection.
  // C2 departure may initially keep the home switch pressed, but must
  // physically release within 8mm of calibrated motion.
  if(zOp==ZOp::C2_OUT && !zHomeSeenReleased &&
     phasePulses>=(uint32_t)8*zPpm) {
    fail(F("Z_D25_NOT_RELEASED_WITHIN_8MM|CHECK_DIRECTION"));return;
  }
  if(phasePulses>=plannedPulses) {
    if(zOp==ZOp::HOME_IN) {
      Serial.print(F("Z_FAULT_DIAG|D25_NOT_REACHED|HOME_IN|PULSES_DONE|"));Serial.print(phasePulses);
      Serial.print(F("|PULSES_CAP|"));Serial.print(plannedPulses);
      Serial.print(F("|D25|"));Serial.println(zHome()?F("HIGH"):F("LOW"));
      fail(F("Z_HOME_NOT_FOUND_WITHIN_CALIBRATED_PULSE_CAP|CHECK_MOTOR_D25|NO_ASSUMED_ZERO"));return;
    }
    finishZMounted();return;
  }
  const uint32_t nowUs=micros();
  if((uint32_t)(nowUs-enabledUs)<HW::Z_ENABLE_SETTLE_US) return;
  const uint32_t interval=(zOp==ZOp::CAL_OUT)
    ? smoothInterval(plannedPulses,phasePulses,HW::Z_CAL_RAMP_PULSES,
                     zCalProfile==ZCalProfile::GENTLE?HW::Z_CAL_GENTLE_START_US:HW::Z_CAL_ALT_START_US,
                     zCalProfile==ZCalProfile::GENTLE?HW::Z_CAL_GENTLE_CRUISE_US:HW::Z_CAL_ALT_CRUISE_US)
    : ((zOp==ZOp::HOME_IN)?smoothInterval(
       plannedPulses>HW::Z_HOME_EXTRA_PULSES ? plannedPulses-HW::Z_HOME_EXTRA_PULSES : plannedPulses,
       phasePulses, 500UL, 6000UL, HW::Z_RETURN_INTERVAL_US):
       smoothInterval(plannedPulses,phasePulses,250UL,16000UL,HW::Z_MOUNTED_INTERVAL_US));
  if((uint32_t)(nowUs-lastStepUs)<interval) return;
  // Last-moment check, NO STEP on any unexpected raw HIGH.
  if(zOp==ZOp::HOME_IN && zHome()) return;
  if(zOp==ZOp::C2_OUT && zHomeSeenReleased && zHome()) return; // CAL_OUT rear D25 is diagnostic-only in V88
  if(xFar()!=farExpected) return; // recheck immediately before pulse
  lastStepUs=micros();sendStep(HW::Z_STEP,HW::Z_PULSE_LOW_US);
  ++phasePulses;
  if(zKnown && zPpm) zPosSteps+=(zOp==ZOp::HOME_IN?-1:1);
}
void beginZMounted(ZOp op,uint32_t pulses) {
  // Calibration from D25 pressed is a special departure case. Other forward
  // moves require released D25 and a measured coordinate.
  if(mode!=Mode::IDLE || navActive || (xFar() && !deliveryAtFar()) || pulses==0 ||
     (op==ZOp::CAL_OUT && ((!zReferenceOnly && !zCalPending) || !zPressedStable() || !xKnown || !yKnown || yPos!=0 || !yBottom() ||
        (zCalPending && zCalReleased) || (uint32_t)zCalTotal+pulses>HW::Z_CAL_MAX_PULSES)) ||
     (op!=ZOp::CAL_OUT && (!zKnown || !zPpm)) ||
     (op==ZOp::C2_OUT && !deliveryAtFar() && (!xKnown || !yKnown || xPos!=(int32_t)HW::X_CENTER[navBin]*HW::XP || yPos!=(int32_t)HW::Y_ROW[navRow]*HW::YP)) ||
     (op==ZOp::C2_OUT && (zPosSteps<0 || zPosSteps+(int32_t)pulses>(int32_t)HW::Z_ALLOWED_TRAVEL_MM*zPpm))) {
    Serial.println(F("BLOCKED|Z_MOUNTED_REQUIRES_IDLE|VALID_HOME_CAL|CLEARANCE|D23_FREE"));return;
  }
  zD23PauseAt=zD23HighAt=zD23LowAt=0;
  zOp=op;phasePulses=0;plannedPulses=pulses;
  zHomeHighSince=0;zHomeSeenReleased=false;zCalD25HighActive=false;zHomeContactPending=false;resetZFilter();
  if(!zCalPending) zIgnoredGlitches=0;
  if(op==ZOp::CAL_OUT) {if(!zCalPending) {zCalTotal=0;zCalReleased=false;}zCalPending=true;zReferenceOnly=false;zKnown=false;zPosSteps=0;}
  digitalWrite(HW::Z_DIR,op==ZOp::HOME_IN?HW::Z_IN_DIR:HW::Z_OUT_DIR);
  digitalWrite(HW::Z_STEP,HIGH);zEnable(true);
  mode=Mode::Z_MOUNTED;startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  if(op==ZOp::CAL_OUT) printZCalProfile();
  Serial.print(F("Z_MOUNTED_STARTED|OP|"));Serial.print(op==ZOp::CAL_OUT?F("CAL_OUT"):op==ZOp::HOME_IN?F("RETURN_HOME"):(deliveryStage==DeliveryStage::DROP_Z?F("DELIVERY_FORWARD_100MM"):F("BIN_FORWARD_75MM")));
  Serial.print(F("|PULSES|"));Serial.println(plannedPulses);
}

void finishMove() {
  digitalWrite(HW::X_STEP,HIGH); digitalWrite(HW::Y_STEP,HIGH);
  mode=Mode::IDLE;
  if(yNavPendingInspection && yNavMotionStartedSteps>0 && yNavMotionStartedAtMs>0) {
    // If a route needed X after Y returns to D, force a stop for physical inspection.
    // Never automatically continue to X or a subsequent upper row during unverified high-speed motion.
    if(navActive) {
      navActive=false;gripAutoRequested=false;
      Serial.println(F("Y_NAV_PAUSED_ROUTE|NO_NEXT_AXIS_UNTIL_PHYSICAL_INSPECTION|REISSUE_TEST_BIN_AFTER_ACK"));
    }
    Serial.println(F("Y_NAV_SPEED_TEST_PULSES_COMPLETE|INSPECT_REAL_TRAVEL|NO_SLIP|NO_JERK|NO_D26_TRANSIENT|ACK_ONLY_IF_SAFE"));
  }
  if(y32BenchRunning) {
    y32BenchRunning=false;
    yMoveProfile=YMoveProfile::QUIET_2; // fail-safe reset after the ONE test
    Serial.println(F("Y_32_BENCH_DONE|PROFILE_RESET_TO_QUIET|CHECK_REAL_20MM_AND_NO_SLIP"));
  }
  saveCheckpoint();
  Serial.println(F("MOVE_OK|STEP_TARGET_COMPLETED|POSITION_IS_ESTIMATED"));
  if(yCStageActive) {
    Serial.print(F("Y_C_STAGE_DONE|HEIGHT_MM_NOMINAL|")); printMm(yPos,HW::YP);
    Serial.println(F("|MEASURE_REAL_POSITION|SMOOTH_AND_CLEARANCE_CHECK_BEFORE_NEXT_STAGE"));
    yCStageActive=false;
  }
  printPosition();
  continueNavigation();
}

void beginXHome(bool commanded);
// Y must be recovered BEFORE X; no XY pulses while state is unknown unless
// the user explicitly armed a supervised search and supplied a physical support.
void armXYHome() {
  if(mode!=Mode::IDLE || navActive || !d26TestSaved || !yCalibrationApproved ||
     !zRetractedForXY() || xFar() || yNavPendingInspection || yCalBatchPending || yDiagPulses ||
     yRecoveryNeedsPhysicalConfirm) {
    Serial.println(F("BLOCKED|XY_HOME_ARM_REQUIRES_IDLE_TESTED_NC_NO_PENDING_CHECK"));return;
  }
  xyHomeArmed=true;xyHomeArmedAtMs=millis();
  Serial.println(F("XY_HOME_ARMED|30S|SUPPORT_VERTICAL_LOAD|VERIFY_Y_DOWN_CLEARANCE_430MM_MAX|ESTOP|WATCH_LIMITS"));
}
void startXYHome() {
  if(!xyHomeArmed || !zRetractedForXY() || (uint32_t)(millis()-xyHomeArmedAtMs)>XY_HOME_ARM_TIMEOUT_MS ||
     mode!=Mode::IDLE || navActive || xFar() || !d26TestSaved ||
     yNavPendingInspection || yRecoveryNeedsPhysicalConfirm) {
    xyHomeArmed=false;
    Serial.println(F("BLOCKED|XY_HOME_NEEDS_RECENT_ARM_NO_PENDING_CHECK"));return;
  }
  xyHomeArmed=false;
  // Do not 'home' on a static HIGH; HIGH might indicate broken NC wiring.
  if(yBottom()) {
    xyHomeAwaitYConfirm=true;xyHomeAwaitX=false;
    Serial.println(F("XY_HOME_Y_ALREADY_HIGH|NO_Y_STEPS|VERIFY_REAL_D26_ACTUATION|SEND_XY_HOME_CONFIRM_Y"));
    return;
  }
  // LOW continuous for 100ms is a prerequisite, not proof of physical clearance.
  for(uint16_t i=0;i<100;++i) {
    if(yBottom() || xFar()) {
      Serial.println(F("BLOCKED|XY_HOME_Y_INPUT_UNSTABLE|NO_STEPS"));return;
    }
    delay(1);
  }
  invalidateCheckpoint();
  xKnown=false;yKnown=false;
  xAtHomeOperatorConfirmed=false;yAtBottomOperatorConfirmed=false;
  xyHomeAwaitYConfirm=false;xyHomeAwaitX=false;xyHomeNoiseEvents=0;
  phasePulses=0;plannedPulses=Y_UNKNOWN_HOME_MAX_PULSES;
  digitalWrite(HW::Y_DIR,HW::Y_DOWN_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_UNKNOWN_HOME;
  startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.println(F("XY_HOME_Y_SEARCH|DOWN_SLOW_1_14MM_S|MAX_430MM|STOP_ON_FIRST_D26_HIGH|CONFIRM_PHYSICAL_D26_BEFORE_X"));
}
void confirmXYHomeY() {
  if(mode!=Mode::IDLE || !xyHomeAwaitYConfirm || !yBottom() || xFar()) {
    Serial.println(F("BLOCKED|XY_HOME_CONFIRM_Y_REQUIRES_STATIONARY_D26_HIGH_AND_REAL_CONTACT"));return;
  }
  for(uint16_t i=0;i<150;++i) {
    if(!yBottom() || xFar()) {
      Serial.println(F("BLOCKED|XY_HOME_D26_NOT_STABLY_HIGH"));return;
    }
    delay(1);
  }
  xyHomeAwaitYConfirm=false;
  yKnown=true;yPos=0;yAtBottomOperatorConfirmed=true;
  // X is allowed to move ONLY once bottom has been physically confirmed.
  if(xHome()) {
    xyHomeAwaitX=true;
    Serial.println(F("XY_HOME_X_ALREADY_HIGH|NO_X_STEPS|VERIFY_REAL_D22_ACTUATION|SEND_X_AT_HOME"));
    return;
  }
  xyHomeAwaitX=false;
  Serial.println(F("XY_HOME_Y_CONFIRMED|STARTING_BOUNDED_X_HOME"));
  beginXHome(true);
}

void beginXHome(bool commanded) {
  if(busy() || mode==Mode::FAULT) {Serial.println(F("BLOCKED|BUSY_OR_FAULT"));return;}
  if(!yKnown || yPos!=0 || !yAtBottomOperatorConfirmed || !yBottom() || xFar() || !zRetractedForXY()) {
    Serial.println(F("BLOCKED|X_HOME_REQUIRES_Y_AT_D_AND_LIMITS_OK"));return;
  }
  if(xHome()) {
    // At boot HIGH can be pressed or broken wire; require visual confirmation.
    if(xKnown && xPos==0 && xAtHomeOperatorConfirmed) {
      Serial.println(F("X_HOME|ALREADY_REFERENCED"));continueNavigation();
    } else Serial.println(F("BLOCKED|D22_HIGH|PHYSICALLY_CHECK_AND_SEND_X_AT_HOME"));
    return;
  }
  invalidateCheckpoint();
  mode=Mode::X_HOMING; phasePulses=0; plannedPulses=HW::HOME_MAX_PULSES;
  xKnown=false; xAtHomeOperatorConfirmed=false;
  xHomeTransientCount=0; xHomeVerifyStartedMs=0; xHomeLowSinceMs=0;
  xDeparturePending=false;
  digitalWrite(HW::X_DIR,HW::X_NEG_DIR);
  digitalWrite(HW::X_STEP,HIGH); xEnable(true);
  startedMs=millis(); lastStepUs=micros(); enabledUs=lastStepUs;
  Serial.println(commanded?F("X_HOME_STARTED|TOWARD_D22|BOUNDED_920MM"):
                           F("X_FIRST_REFERENCE|TOWARD_D22|BOUNDED_920MM"));
}
void beginXMove(int32_t dest) {
  if(!xKnown || !yKnown || yPos!=0 || !yBottom() || !yAtBottomOperatorConfirmed || !zRetractedForXY()) {
    Serial.println(F("BLOCKED|X_MOVE_REQUIRES_KNOWN_X_AND_Y_D_ZERO"));navActive=false;return;
  }
  if(dest<0 || dest>(int32_t)HW::X_SAFE_MM*HW::XP || xFar()) {
    fail(F("X_TARGET_UNSAFE_OR_D23_OPEN"));return;
  }
  if(dest==xPos) {continueNavigation();return;}
  if(xPos==0 && !xHome()) {fail(F("X_HOME_SWITCH_NOT_PRESSED_AT_REFERENCED_ZERO"));return;}
  invalidateCheckpoint();
  xSign=dest>xPos?1:-1;
  xTarget=dest;
  plannedPulses=(uint32_t)(dest>xPos?dest-xPos:xPos-dest);
  phasePulses=0; xDeparturePending=(xPos==0 && xSign>0);xDepartureReleased=false;
  releaseLowSince=0;
  xMoveD22Paused=false;xMoveD22PausedAt=0;xMoveD22LowSince=0;
  digitalWrite(HW::X_DIR,xSign>0?HW::X_POS_DIR:HW::X_NEG_DIR);
  digitalWrite(HW::X_STEP,HIGH);xEnable(true);
  mode=Mode::X_MOVING;startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("X_DIRECT|FROM_MM|"));printMm(xPos,HW::XP);
  Serial.print(F("|TO_MM|"));printMm(dest,HW::XP);
  Serial.print(F("|DELTA_STEPS|"));Serial.println(plannedPulses);
}
void beginYMove(int32_t dest) {
  if(yMoveProfile==YMoveProfile::BENCH_MATCH_X_32 &&
     (!y32BenchRunning || navActive || dest<=yPos ||
      dest-yPos!=(int32_t)Y32_BENCH_MM*HW::YP)) {
    Serial.println(F("BLOCKED|Y_32_ONLY_SINGLE_ARMED_20MM_UP_BENCH_NO_NAV"));
    navActive=false;return;
  }
  yCStageArmed=false; // any Y movement consumes any unused authorization
  const bool deliveryFarYAllowed = deliveryActive() && xFar() &&
       (deliveryStage==DeliveryStage::DROP_LOWER_50 || deliveryStage==DeliveryStage::DROP_RAISE_50) &&
       zRetractedForXY() &&
       (dest==(int32_t)DELIVERY_DROP_Y_MM*HW::YP || dest==(int32_t)DELIVERY_HEIGHT_MM*HW::YP) &&
       yPos>=(int32_t)DELIVERY_DROP_Y_MM*HW::YP &&
       yPos<=(int32_t)DELIVERY_HEIGHT_MM*HW::YP;
  const bool pickupLiftAllowed = deliveryStage==DeliveryStage::PICK_LIFT &&
       deliveryActive() && !xFar() && xKnown && yKnown && zKnown && !zHome() &&
       gripHolding && gripContact() && zPpm && zPosSteps==(int32_t)HW::Z_C2_INSERT_MM*zPpm &&
       xPos==(int32_t)HW::X_CENTER[deliveryBin]*HW::XP &&
       yPos==(int32_t)HW::Y_ROW[deliveryRow]*HW::YP && dest==yPos+15L*HW::YP;
  const bool deliveryExtendedYAllowed = deliveryYExtendedAtFar() &&
       (dest==(int32_t)DELIVERY_Z_EXTENDED_Y_MM*HW::YP ||
        dest==(int32_t)DELIVERY_DROP_Y_MM*HW::YP);
  if(!yKnown || !yCalibrationApproved || (xFar() && !(deliveryFarYAllowed || deliveryExtendedYAllowed)) ||
     yDiagPulses>0 || (!zRetractedForXY() && !deliveryExtendedYAllowed && !pickupLiftAllowed)) {
    Serial.println(F("BLOCKED|Y_REFERENCE_OR_125_CAL_NOT_APPROVED_OR_DIAG_IN_PROGRESS"));navActive=false;return;
  }
  if(dest<0 || dest>(int32_t)HW::Y_ROW[3]*HW::YP) {
    fail(F("Y_SOFT_LIMIT_BEYOND_A_430MM"));return;
  }
  if(dest==yPos) {continueNavigation();return;}
  if((yMoveProfile==YMoveProfile::NAV_8 || yMoveProfile==YMoveProfile::NAV_16 || yMoveProfile==YMoveProfile::NAV_32)
     && (yNavPendingInspection || !d26TestSaved || !yCalibrationApproved)) {
    Serial.println(F("BLOCKED|Y_NAV_SPEED_REQUIRES_PREVIOUS_PHYSICAL_INSPECTION|NO_MOTION"));
    navActive=false;return;
  }
  if(yPos==0 && !yBottom()) {fail(F("Y_D26_NOT_PRESSED_AT_REFERENCED_ZERO"));return;}
  if(yPos>0 && yBottom()) {fail(F("Y_D26_HIGH_AWAY_FROM_BOTTOM_OR_WIRE"));return;}
  invalidateCheckpoint();
  ySign=dest>yPos?1:-1;
  yTarget=dest;
  phasePulses=0;
  plannedPulses=(uint32_t)(ySign>0?dest-yPos:yPos-dest);
  // For return to D, allow up to 2mm MORE pulses to find the actual limit;
  // never accept a switch trip more than 10mm before expected zero.
  if(dest==0) plannedPulses+=(uint32_t)HW::Y_RETURN_EXTRA_MM*HW::YP;
  yDeparturePending=yPos==0 && ySign>0;
  yDepartureReleased=false; releaseLowSince=0;
  yDownD26TransientCount=0;
  yNormalDownRampOriginPulses=0;
  yNormalUpRampOriginPulses=0;
  if(yMoveProfile==YMoveProfile::NAV_8 || yMoveProfile==YMoveProfile::NAV_16 || yMoveProfile==YMoveProfile::NAV_32) {
    const uint8_t requestedSpeed=(yMoveProfile==YMoveProfile::NAV_8)?8:
                                 (yMoveProfile==YMoveProfile::NAV_16)?16:32;
    // First NAV8 run requires physical inspection. Once NAV8 is actually
    // verified in this boot it does not pause every subsequent row change.
    // Any D26 glitch must still be diagnosed before speed escalation.
    if(requestedSpeed>yNavVerifiedMax) {
      yNavPendingInspection=true;
      yNavPendingSpeed=requestedSpeed;
      yNavMotionStartedSteps=plannedPulses;
      yNavMotionStartedAtMs=millis();
      yNavMotionStartD26Events=yUpD26TransientCount;
    }
  }
  digitalWrite(HW::Y_DIR,ySign>0?HW::Y_UP_DIR:HW::Y_DOWN_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_MOVING; startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("Y_DIRECT|FROM_MM|"));printMm(yPos,HW::YP);
  Serial.print(F("|TO_MM|"));printMm(dest,HW::YP);
  Serial.print(F("|DIRECTION|"));Serial.println(ySign>0?F("UP"):F("DOWN"));
  yProfileStatus();
}

// WARNING: never use as a normal row move. Only after verifying motor rating,
// physical anti-drop support, no jerk/stall, D26 stability, clearance and e-stop.
void armY32Bench() {
  if(mode!=Mode::IDLE || navActive || y32BenchRunning ||
     !xKnown || !yKnown || !yCalibrationApproved || !d26TestSaved || xFar() ||
     yBottom() || yPos<20L*HW::YP || yPos>380L*HW::YP ||
     yDiagPulses>0 || yCalBatchPending || yRecoveryNeedsPhysicalConfirm) {
    Serial.println(F("BLOCKED|Y_32_BENCH_NEEDS_XY_KNOWN|Y_20_TO_380|D26_LOW|NO_FAULT|LOAD_SUPPORTED"));return;
  }
  y32BenchArmed=true;y32BenchArmMs=millis();
  Serial.println(F("Y_32_BENCH_ARMED|EXPIRES_15S|OPERATOR_ASSERTS_NO_JERK|REAL_30MM_UP_CLEARANCE|ANTI_DROP|E_STOP|NO_UPPER_LIMIT"));
}
void runY32Bench() {
  if(!y32BenchArmed || mode!=Mode::IDLE || navActive ||
     (uint32_t)(millis()-y32BenchArmMs)>Y32_BENCH_ARM_MS ||
     !xKnown || !yKnown || xFar() || yBottom() ||
     yPos<20L*HW::YP || yPos>380L*HW::YP) {
    y32BenchArmed=false;
    Serial.println(F("BLOCKED|Y_32_BENCH_NOT_ARMED_OR_LIMITS_CHANGED"));return;
  }
  y32BenchArmed=false;
  // Any instability blocks: DO NOT defeat the NC input or nearby mechanical bounds.
  for(uint8_t i=0;i<100;++i) {
    if(xFar() || yBottom()) {
      Serial.println(F("BLOCKED|Y_32_BENCH_LIMIT_UNSTABLE"));return;
    }
    delay(1);
  }
  y32BenchRunning=true;
  yMoveProfile=YMoveProfile::BENCH_MATCH_X_32;
  const int32_t destination=yPos+(int32_t)Y32_BENCH_MM*HW::YP;
  beginYMove(destination);
  if(mode!=Mode::Y_MOVING) {
    y32BenchRunning=false;
    yMoveProfile=YMoveProfile::QUIET_2;
  } else {
    Serial.println(F("Y_32_BENCH_STARTED|UP_20MM_ONLY|NO_AUTOMATIC_REPEAT|NO_POSITION_SENSOR"));
  }
}

// V67: optional staged diagnostic of C=130mm: 50mm, 50mm, 30mm.
// No upper hardware limit. Operator must verify unobstructed overhead
// clearance (stage distance plus >=5mm), physical load support and e-stop.
void armYCStage() {
  if(mode!=Mode::IDLE || navActive || !xKnown || !yKnown ||
     !yCalibrationApproved || !d26TestSaved || xFar() ||
     yDiagPulses>0 || yCalBatchPending || yRecoveryNeedsPhysicalConfirm ||
     !(yPos==0 || yPos==(int32_t)HW::Y_C_STAGE_PULSES ||
       yPos==2L*(int32_t)HW::Y_C_STAGE_PULSES) ||
     (yPos==0 && !yAtBottomOperatorConfirmed)) {
    Serial.println(F("BLOCKED|Y_C_ARM_REQUIRES_REFERENCED_X_Y|Y_AT_0_50_100MM|NO_FAULT|CAL_APPROVED"));return;
  }
  // The bottom NC switch should be pressed ONLY at zero. A continuous
  // correct reading while stationary is required before arming.
  const bool expectedPressed=(yPos==0);
  for(uint8_t t=0;t<100;++t) {
    if(xFar() || yBottom()!=expectedPressed) {
      Serial.println(F("BLOCKED|Y_C_D26_OR_D23_NOT_STABLE_100MS|CHECK_WIRING"));return;
    }
    delay(1);
  }
  yCStageArmed=true;yCStageArmedAtMs=millis();
  Serial.print(F("Y_C_5CM_ARMED|FROM_MM|"));printMm(yPos,HW::YP);
  Serial.println(F("|ONE_STAGE_ONLY|30S_EXPIRY|REQUIRES_STAGE_DISTANCE_PLUS_5MM_CLEARANCE|SUPPORT_LOAD"));
}
void startYCStage() {
  if(mode!=Mode::IDLE || !yCStageArmed ||
     (uint32_t)(millis()-yCStageArmedAtMs)>HW::Y_C_ARM_EXPIRY_MS ||
     navActive || !xKnown || !yKnown || !yCalibrationApproved ||
     xFar() || yDiagPulses>0 || yCalBatchPending ||
     !(yPos==0 || yPos==(int32_t)HW::Y_C_STAGE_PULSES ||
       yPos==2L*(int32_t)HW::Y_C_STAGE_PULSES)) {
    yCStageArmed=false;
    Serial.println(F("BLOCKED|Y_C_5CM_NOT_ARMED_OR_STALE_OR_INVALID_POSITION"));return;
  }
  const bool expectedPressed=(yPos==0);
  // Check again immediately before commanding movement.
  for(uint8_t t=0;t<100;++t) {
    if(xFar() || yBottom()!=expectedPressed) {
      yCStageArmed=false;
      Serial.println(F("BLOCKED|Y_C_LIMIT_NOT_STABLE_BEFORE_MOVE"));return;
    }
    delay(1);
  }
  const int32_t remaining=(int32_t)HW::Y_C_MAX_PULSES-yPos;
  if(remaining<=0) {
    yCStageArmed=false;
    Serial.println(F("BLOCKED|Y_C_130MM_HARD_STAGE_CAP"));return;
  }
  const int32_t stagePulses=remaining<(int32_t)HW::Y_C_STAGE_PULSES?
     remaining:(int32_t)HW::Y_C_STAGE_PULSES;
  const int32_t next=yPos+stagePulses;
  beginYMove(next); // retain D26 departure protection, soft stops, checkpointing
  if(mode==Mode::Y_MOVING) {
    yCStageActive=true;
    Serial.print(F("Y_C_STAGE_STARTED|TARGET_MM|"));printMm(next,HW::YP);
    Serial.print(F("|STAGE_PULSES|"));Serial.print(stagePulses);
    Serial.println(F("|STOP_AT_TARGET|NO_UPPER_ENDSTOP"));
  } else yCStageActive=false;
}

// Stage 1: explicit 250-step batches UP, stopping immediately on D26 LOW.
// Cumulative 15mm nominal cap. Each batch requires observing REAL upward
// carriage motion before allowing the next. No X move.
void beginYShortUpTest() {
  if(busy() || mode==Mode::FAULT || navActive || !yKnown ||
     !d26TestSaved || !yBottom() || xFar() || yShortTestReadyToReturn ||
     yDiagAwaitOperator || (yDiagPulses==0 &&
       (yPos!=0 || !yAtBottomOperatorConfirmed)) ||
     (yDiagPulses!=0 && yPos!=(int32_t)yDiagPulses)) {
    Serial.println(F("BLOCKED|Y_DIAG_REQUIRES_D26_HIGH_AND_OPERATOR_CHECK_AFTER_EACH_BATCH"));return;
  }
  if(yDiagPulses>=HW::Y_RELEASE_MAX_PULSES) {
    Serial.println(F("BLOCKED|Y_DIAG_15MM_NOMINAL_CAP|NO_MORE_MOTION|CHECK_MECHANICS_WIRING"));return;
  }
  delay(HW::SWITCH_VERIFY_MS);
  if(!yBottom() || xFar()) {Serial.println(F("BLOCKED|D26_UNSTABLE_OR_X_FAR"));return;}
  invalidateCheckpoint();
  yShortReleaseLowSinceMs=0;
  phasePulses=0;
  const uint16_t remaining=(uint16_t)(HW::Y_RELEASE_MAX_PULSES-yDiagPulses);
  plannedPulses=remaining<HW::Y_DIAG_BATCH_PULSES?remaining:HW::Y_DIAG_BATCH_PULSES;
  digitalWrite(HW::Y_DIR,HW::Y_UP_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_TEST_UP;startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("Y_GENTLE_BATCH_STARTED|UP|STEPS|"));Serial.print(plannedPulses);
  Serial.print(F("|ALREADY_ATTEMPTED|"));Serial.print(yDiagPulses);
  Serial.println(F("|RAMPED|Y_POSITION_OPEN_LOOP_UNVERIFIED"));
}
// Stage 2: after actual upward motion and D26 release are confirmed by user,
// continue directly to a TOTAL nominal 50mm above the starting switch state.
void beginYTestTo50() {
  if(busy() || mode==Mode::FAULT || navActive || !yKnown ||
     !yShortTestReadyToReturn || !yDiagUserSawUp || yPos<=0 ||
     yPos>HW::Y_RELEASE_MAX_PULSES || yBottom() || xFar()) {
    Serial.println(F("BLOCKED|Y_50MM_REQUIRES_COMPLETED_RELEASE_AND_D26_LOW"));return;
  }
  if(!d26TestSaved) {Serial.println(F("BLOCKED|D26_TEST_MISSING"));return;}
  delay(HW::SWITCH_VERIFY_MS);
  if(yBottom() || xFar()) {Serial.println(F("BLOCKED|D26_NOT_STABLY_RELEASED"));return;}
  yShortTestReadyToReturn=false;
  phasePulses=0;
  plannedPulses=HW::Y_50MM_TOTAL_PULSES-(uint32_t)yPos;
  invalidateCheckpoint();
  digitalWrite(HW::Y_DIR,HW::Y_UP_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_TEST_TO_50;startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("Y_TO_50_STARTED|ADDITIONAL_PULSES|"));Serial.print(plannedPulses);
  Serial.println(F("|NOMINAL_TOTAL_50MM|STOP_IF_D26_HIGH|SUPPORT_LOAD"));
}
// Sending this command is the operator's declaration that real upward
// carriage motion (not only motor noise/vibration) has been observed.
void confirmYPhysicalUp() {
  if(busy() || mode==Mode::FAULT || !yKnown || xFar() ||
     (!yDiagAwaitOperator && !yShortTestReadyToReturn)) {
    Serial.println(F("BLOCKED|COMPLETE_Y_GENTLE_BATCH_OR_D26_RELEASE_FIRST"));return;
  }
  yDiagUserSawUp=true;
  yDiagAwaitOperator=false;
  Serial.println(F("Y_REAL_UP_OPERATOR_CONFIRMED|NEXT_BATCH_ALLOWED_IF_D26_HIGH|NO_MOTION"));
}
// Only if carriage has been physically checked at actual bottom D (not merely
// an actuated switch), allow resetting estimated Y after a trial without release.
void cancelYDiagnosticAtD() {
  if(busy() || mode==Mode::FAULT || navActive || yShortTestReadyToReturn ||
     !d26TestSaved || !yBottom() || xFar() || yDiagPulses==0) {
    Serial.println(F("BLOCKED|CANCEL_ONLY_AFTER_FAILED_SHORT_TRIAL_AT_REAL_D"));return;
  }
  delay(HW::SWITCH_VERIFY_MS);
  if(!yBottom() || xFar()) {Serial.println(F("BLOCKED|D26_UNSTABLE"));return;}
  yDiagPulses=0;yDiagAwaitOperator=false;yDiagUserSawUp=false;
  yPos=0;yKnown=true;yAtBottomOperatorConfirmed=true;
  saveCheckpoint();
  Serial.println(F("Y_DIAG_CANCELLED|OPERATOR_ASSERTS_PHYSICAL_D_BOTTOM|Y_ZERO_REESTABLISHED"));
  printPosition();
}
// A bounded batch is NOT a successful homing unless D26 stays HIGH.
// Return to IDLE with Y still UNKNOWN, so user can visually inspect
// the REAL clearance and explicitly re-arm the next 50-pulse batch.
void finishYRecoveryBatch() {
  digitalWrite(HW::Y_STEP,HIGH);
  mode=Mode::IDLE;
  const bool wasAuto=yRecoveryAuto;
  yRecoverArmed=false; yRecoveryMode=false; yRecoveryAuto=false;
  yRecoveryNeedsPhysicalConfirm=false;
  yShortReturnInProgress=false;
  yReturnSawContact=false;
  yKnown=false; yAtBottomOperatorConfirmed=false;
  Serial.print(wasAuto?F("Y_RECOVERY_AUTO_DONE|THIS_RUN_PULSES|"):
               F("Y_RECOVERY_BATCH_DONE|THIS_BATCH_PULSES|"));Serial.print(phasePulses);
  Serial.print(F("|SESSION_PULSES|"));Serial.print(yRecoverSessionPulses);
  Serial.println(F("|D26_LOW|Y_UNKNOWN|CHECK_REAL_CLEARANCE_BEFORE_NEXT_BATCH"));
  printLimits();
  if(yRecoverSessionPulses>=HW::Y_RECOVER_SESSION_CAP_PULSES)
    Serial.println(F("Y_RECOVERY_SESSION_CAP_REACHED|250_PULSES|NO_STABLE_D26|Y_STILL_UNKNOWN|CHECK_SWITCH_GEOMETRY_OR_EMI"));
}
void beginYShortReturnTest() {
  if(busy() || mode==Mode::FAULT || navActive || !yKnown ||
     !yShortTestReadyToReturn || !yDiagUserSawUp || yPos<=0 ||
     yPos>HW::Y_50MM_TOTAL_PULSES || yBottom() || xFar()) {
    Serial.println(F("BLOCKED|Y_TEST_RETURN_REQUIRES_D26_RELEASED_COMPLETED_TEST"));return;
  }
  yShortTestReadyToReturn=false; yShortReturnInProgress=true;
  yReturnSawContact=false; yReturnExtraSinceContact=0;
  yReturnContactEvents=0; yReturnStableLowSinceMs=0; yRecoveryMode=false;
  phasePulses=0;
  plannedPulses=(uint32_t)yPos+HW::Y_SHORT_RETURN_EXTRA_PULSES;
  digitalWrite(HW::Y_DIR,HW::Y_DOWN_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_TEST_RETURN;startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("Y_TEST_RETURN_STARTED|DOWN_TO_D26|MAX_PULSES|"));Serial.println(plannedPulses);
}

// ONLY for the exact post-FAULT condition: Y stopped just ABOVE D26 (LOW),
// after an observed short downwards approach. It does not pretend to know Y.
// The operator must SUPPORT the vertical load and verify >=2mm real
// clear downward travel FOR EACH BATCH. No X move or checkpoint restore.
void armYBottomRecovery() {
  if(busy() || mode==Mode::FAULT || navActive || !d26TestSaved ||
     yBottom() || xFar() || yKnown || yRecoveryNeedsPhysicalConfirm ||
     yRecoverSessionPulses>=HW::Y_RECOVER_SESSION_CAP_PULSES) {
    Serial.println(F("BLOCKED|Y_RECOVERY_ARM_REQUIRES_UNKNOWN_Y_D26_LOW_IDLE_AND_SESSION_BELOW_250"));return;
  }
  yRecoverArmed=true;
  Serial.println(F("Y_RECOVERY_ARMED|OPERATOR_ATTESTS_LOAD_SUPPORTED_AND_AT_LEAST_3MM_REAL_DOWN_CLEARANCE|NEXT_Y_RECOVER_D26_AUTO_OR_Y_RECOVER_D26_50"));
}
void beginYBottomRecovery(bool automatic=false) {
  if(!yRecoverArmed || busy() || mode==Mode::FAULT || navActive ||
     !d26TestSaved || yKnown || yRecoveryNeedsPhysicalConfirm || yBottom() || xFar() ||
     yRecoverSessionPulses>=HW::Y_RECOVER_SESSION_CAP_PULSES) {
    Serial.println(F("BLOCKED|Y_RECOVERY_REQUIRES_ARMED_UNKNOWN_Y_D26_LOW_AND_SESSION_CAP"));return;
  }
  // LOW must be continuously observed while stationary before moving.
  delay(100);
  if(yBottom() || xFar()) {
    yRecoverArmed=false;
    Serial.println(F("BLOCKED|Y_RECOVERY_LIMITS_CHANGED_NO_MOTION"));return;
  }
  yRecoverArmed=false;
  invalidateCheckpoint();
  yShortTestReadyToReturn=false; yDiagPulses=0;
  yDiagAwaitOperator=false; yDiagUserSawUp=false;
  yKnown=false; yAtBottomOperatorConfirmed=false;
  yReturnSawContact=false; yReturnExtraSinceContact=0;
  yReturnContactEvents=0; yReturnStableLowSinceMs=0;
  yShortReturnInProgress=true; yRecoveryMode=true;
  yRecoveryAuto=automatic;
  yRecoveryWallStartedMs=millis();
  phasePulses=0;
  const uint16_t remaining=HW::Y_RECOVER_SESSION_CAP_PULSES-yRecoverSessionPulses;
  plannedPulses=automatic?remaining:
    (remaining<HW::Y_RECOVER_BATCH_PULSES?remaining:HW::Y_RECOVER_BATCH_PULSES);
  digitalWrite(HW::Y_DIR,HW::Y_DOWN_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_RECOVERY_RETURN;
  startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(automatic?F("Y_RECOVERY_AUTO_STARTED|DOWN|MAX_PULSES|"):
             F("Y_RECOVERY_BATCH_STARTED|DOWN|MAX_PULSES|"));
  Serial.print(plannedPulses);
  Serial.print(F("|SESSION_BEFORE|"));Serial.print(yRecoverSessionPulses);
  Serial.println(F("|SLOW|PAUSE_ANY_D26_HIGH|RESUME_AFTER_STABLE_LOW|STOP_AT_STABLE_HIGH|Y_UNKNOWN|125_PPM_UNVERIFIED"));
}

// On unexpected HIGH, STOP STEP output immediately. A short HIGH must
// NOT invalidate calibration, but stable HIGH is a genuine safety FAULT.
// V68: do not fault from a single HIGH edge while normal Y is descending.
// This function is entered before any further STEP can be issued.
void pauseYDownForD26Check() {
  if(mode!=Mode::Y_MOVING || ySign>=0) return;
  digitalWrite(HW::Y_STEP,HIGH);
  mode=Mode::Y_DOWN_D26_VERIFY;
  yDownVerifyStartedMs=millis();
  yDownHighSinceMs=yDownVerifyStartedMs;
  yDownLowSinceMs=0;
  yDownLastObservedHigh=true;
  Serial.print(F("Y_DOWN_D26_HIGH_CANDIDATE|PULSES_PAUSED|VERIFY_60MS|Y_EST_MM|"));
  printMm(yPos,HW::YP);
  Serial.println(F("|NO_ZERO_ASSUMED"));
}

void pauseYUpForD26Check() {
  if(mode!=Mode::Y_CAL_10 && mode!=Mode::Y_TEST_TO_50 && mode!=Mode::Y_MOVING) return;
  digitalWrite(HW::Y_STEP,HIGH);
  yUpResumeMode=mode;
  mode=Mode::Y_UP_D26_VERIFY;
  yUpVerifyStartedMs=millis();
  yUpHighStartedMs=yUpVerifyStartedMs;
  yUpLowStartedMs=0;
  yUpLastObservedHigh=true;
  Serial.println(F("Y_UP_D26_HIGH_CANDIDATE|PULSES_PAUSED|VERIFY_60MS|NO_POSITION_LOSS_YET"));
}

// V64: D26 NC-to-ground is LOW when released. We must NEVER issue a
// downward pulse while it reads HIGH, because HIGH also means real bottom
// contact or a broken NC wire. Do not reject a command for a SINGLE short
// HIGH during stationary precheck: wait for a genuinely continuous LOW window.
// Time-capped: persistent HIGH/EMI blocks movement rather than driving blind.
bool waitManualDownStableReleased() {
  uint16_t stableLow=0;
  uint16_t highEvents=0;
  bool previousHigh=false;
  for(uint16_t t=0;t<HW::Y_MANUAL_DOWN_PRECHECK_WALL_MS;++t) {
    if(xFar()) {
      Serial.println(F("BLOCKED|Y_DOWN_D23_HIGH_IN_PRECHECK|NO_PULSES"));
      return false;
    }
    const bool high=yBottom();
    if(high) {
      if(!previousHigh) ++highEvents;
      stableLow=0;
    } else {
      ++stableLow;
      if(stableLow>=HW::Y_MANUAL_DOWN_PRECHECK_LOW_MS) {
        if(highEvents) {
          yDownPrecheckNoiseEver=true;
          Serial.print(F("Y_DOWN_PRECHECK_RECOVERED|LOW_STABLE_80MS|HIGH_EVENTS|"));
          Serial.println(highEvents);
        }
        return true;
      }
    }
    previousHigh=high;
    delay(1);
  }
  if(highEvents) yDownPrecheckNoiseEver=true;
  Serial.print(F("BLOCKED|Y_DOWN_D26_NOT_STABLY_RELEASED_WITHIN_1800MS|HIGH_EVENTS|"));
  Serial.print(highEvents);
  Serial.println(F("|NO_PULSES|CHECK_NC_CABLE_AND_SWITCH"));
  return false;
}

// V62: Movement toward D26 from UNKNOWN position must use operator-verified
// clearance before EACH short batch. High D26 is always a NO-PULSE condition.
void armManualDown() {
  if(mode!=Mode::IDLE || navActive || !yCalibrationApproved || !d26TestSaved ||
     yKnown || yRecoveryNeedsPhysicalConfirm || yCalBatchPending ||
     yManualDownTotal>=HW::Y_MANUAL_DOWN_MAX_PULSES || xFar()) {
    Serial.println(F("BLOCKED|Y_DOWN_ARM_REQUIRES_IDLE_UNKNOWN_Y_VERIFIED_CAL_SESSION_CAP_AND_D23_FREE"));return;
  }
  if(!waitManualDownStableReleased()) return;
  yManualDownArmed=true; yManualDownArmMs=millis();
  Serial.print(F("Y_DOWN_ARMED|ONE_BATCH_ONLY|EXPIRES_30S|SPEED_MM_S|"));
  Serial.print(yDownSpeed==YDownSpeed::MATCH_X_28?28:yDownSpeed==YDownSpeed::MEDIUM_8?8:4);
  Serial.println(F("|MEASURE_REAL_CLEARANCE_BEYOND_BATCH|FAST_2CM_NEEDS_AT_LEAST_3CM_REAL_CLEARANCE|SUPPORT_LOAD"));
}
void startManualDown(uint16_t pulses) {
  // Caller must independently ensure enough real clearance BEYOND selected batch.
  // 1cm requires >=1.2cm unobstructed; 0.5cm >=0.7cm; 0.1cm >=0.2cm.
  if(!yManualDownArmed || (uint32_t)(millis()-yManualDownArmMs)>30000UL ||
     mode!=Mode::IDLE || navActive || yKnown ||
     !yCalibrationApproved || !d26TestSaved || yCalBatchPending ||
     yRecoveryNeedsPhysicalConfirm || xFar() ||
     (uint32_t)yManualDownTotal+pulses>HW::Y_MANUAL_DOWN_MAX_PULSES ||
     (yDownSpeed==YDownSpeed::MATCH_X_28 &&
        (pulses<10U*HW::YP || (uint32_t)yManualDownTotal+pulses>HW::Y_DOWN_FAST_MAX_CUM_PULSES))) {
    Serial.println(F("BLOCKED|Y_DOWN_NEEDS_NEW_CLEARANCE_OK|D26_LOW|MAX_53MM_SESSION|FAST_ONLY_1_OR_2CM_AND_BELOW_35MM_TOTAL|NO_MOTION"));return;
  }
  // A single momentary HIGH should not instantly BLOCK the command;
  // WAIT for continuous LOW instead, with NO motor pulses during precheck.
  // Once motion starts, ANY raw HIGH still pauses STEP instantly.
  if(!waitManualDownStableReleased()) {
    yManualDownArmed=false;
    return;
  }
  yManualDownArmed=false;
  invalidateCheckpoint();
  yKnown=false;yAtBottomOperatorConfirmed=false;
  phasePulses=0;plannedPulses=pulses;
  yManualRampOriginPulses=0;
  yDownLastBatchReady=false;
  digitalWrite(HW::Y_DIR,HW::Y_DOWN_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_MANUAL_DOWN;
  startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("Y_DOWN_GENTLE_BATCH_STARTED|DOWN|PULSES|"));Serial.print(pulses);
  Serial.print(F("|SESSION_BEFORE|"));Serial.print(yManualDownTotal);
  Serial.print(F("|SPEED_MM_S|"));
  Serial.print(yDownSpeed==YDownSpeed::MATCH_X_28?28:yDownSpeed==YDownSpeed::MEDIUM_8?8:4);
  Serial.println(F("|RAMPED|PAUSE_ON_ANY_D26_HIGH|STOP_ON_STABLE_HIGH|NEVER_AUTO_SET_ZERO"));
}
void manualDownAbort() {
  if(mode!=Mode::Y_MANUAL_DOWN && mode!=Mode::Y_MANUAL_D26_VERIFY &&
     !yManualDownArmed) {
    Serial.println(F("BLOCKED|NO_MANUAL_DOWN_ACTIVE_OR_ARMED"));return;
  }
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  if(mode==Mode::Y_MANUAL_DOWN || mode==Mode::Y_MANUAL_D26_VERIFY)
    yManualDownTotal+=(uint16_t)phasePulses;
  yManualDownArmed=false;mode=Mode::IDLE;
  yKnown=false;yAtBottomOperatorConfirmed=false;
  invalidateCheckpoint();
  Serial.print(F("Y_DOWN_ABORTED|HOLD_ON|Y_UNKNOWN|SESSION_PULSES|"));
  Serial.println(yManualDownTotal);
}

// Z TEST: physically ISOLATED motor/driver only (no attached machinery).
// D43 STEP, D44 DIR, D45 EN. Common-anode polarity follows X/Y assumption.
// No Z limits, mm calibration or position proof; NEVER update XY coordinates.
void armZTest() {
  if(mode!=Mode::IDLE || navActive || yManualDownArmed || yCStageArmed ||
     yRecoveryNeedsPhysicalConfirm || yCalBatchPending) {
    Serial.println(F("BLOCKED|Z_ARM_IDLE_ONLY|NO_XY_ACTIVITY_OR_PENDING_DIAGNOSTIC"));return;
  }
  if(!zReleasedStable()) {
    Serial.println(F("BLOCKED|Z_D25_MUST_BE_RELEASED_STABLE_100MS|NO_Z_STEPS"));return;
  }
  zTestArmed=true; zTestArmAtMs=millis();
  Serial.println(F("Z_TEST_ARMED|30S|ONLY_ISOLATED_UNLOADED_BENCH|D25_RELEASED|VERIFY_DIRECTION_AND_CLEARANCE|ESTOP"));
}
void startZTest(bool forward, uint16_t requested) {
  if(mode!=Mode::IDLE || navActive || !zTestArmed ||
     (uint32_t)(millis()-zTestArmAtMs)>HW::Z_TEST_ARM_EXPIRY_MS ||
     (requested!=HW::Z_TEST_FIRST_PULSES && requested!=HW::Z_TEST_SECOND_PULSES) ||
     (requested==HW::Z_TEST_SECOND_PULSES && !zTest200Observed) ||
     !zReleasedStable()) {
    zTestArmed=false;
    Serial.println(F("BLOCKED|Z_TEST_ARM_REQUIRED|400_NEEDS_Z_TEST_200_OK|NO_MOTION"));return;
  }
  // Consume authorization before pulsing; no automatic repeat or boot movement.
  zTestArmed=false; zTest200AwaitInspection=false;
  zReferenceOnly=false;zKnown=false;zC2Enabled=false; // bench movement invalidates Z position
  phasePulses=0; plannedPulses=requested; zTestPulsesDone=0;resetZFilter();zIgnoredGlitches=0;
  digitalWrite(HW::Z_DIR,forward?LOW:HIGH);
  digitalWrite(HW::Z_STEP,HIGH);
  zEnable(true);
  mode=Mode::Z_TEST;
  startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("Z_TEST_STARTED|DIR_ELECTRICAL|"));Serial.print(forward?F("LOW"):F("HIGH"));
  Serial.print(F("|PULSES|"));Serial.print(requested);
  Serial.println(F("|NO_Z_MM_OR_POSITION_ASSUMED|D25_RAW_HIGH_ABORTS|WATCH_SHAFT|ESTOP_IF_UNSAFE"));
}
void tickZTest(uint32_t nowMs) {
  if(mode!=Mode::Z_TEST) return;
  // Electrical direction of an isolated motor may be unknown. Even a
  // brief HIGH must pause pulses; only stable HIGH triggers final stop.
  const ZFilterResult limit=checkZFiltered(nowMs);
  if(limit==ZFilterResult::UNSTABLE) {
    fail(F("Z_D25_TEST_UNSTABLE_2500MS|CHECK_WIRING"));return;
  }
  if(limit==ZFilterResult::HIGH_CONFIRMED) {
    digitalWrite(HW::Z_STEP,HIGH);zEnable(true);mode=Mode::IDLE;
    zReferenceOnly=false;zTest200AwaitInspection=false;zTest200Observed=false;
    resetZFilter();
    Serial.println(F("Z_TEST_STOPPED|D25_STABLE_HIGH_150MS|NO_Z_ZERO_ASSUMED|INSPECT_SWITCH"));return;
  }
  if(limit==ZFilterResult::PAUSED) return;
  if((uint32_t)(nowMs-startedMs)>HW::Z_TEST_TIMEOUT_MS) {
    digitalWrite(HW::Z_STEP,HIGH);zEnable(true);mode=Mode::IDLE;
    zTest200AwaitInspection=false;
    Serial.println(F("Z_TEST_TIMEOUT|NO_MORE_Z_PULSES|NO_POSITION_ASSUMED"));return;
  }
  if(phasePulses>=plannedPulses) {
    digitalWrite(HW::Z_STEP,HIGH);zEnable(true);mode=Mode::IDLE;
    if(plannedPulses==HW::Z_TEST_FIRST_PULSES) zTest200AwaitInspection=true;
    Serial.print(F("Z_TEST_FINISHED|PULSES_SENT|"));Serial.print(phasePulses);
    Serial.println(F("|DRIVER_HOLD_ON|Z_POSITION_UNKNOWN|INSPECT_PHYSICAL_ROTATION"));
    if(zTest200AwaitInspection) Serial.println(F("Z_TEST_200_READY_FOR_INSPECTION|Z_TEST_200_OK_ONLY_IF_SMOOTH_UNLOADED"));
    return;
  }
  const uint32_t nowUs=micros();
  if((uint32_t)(nowUs-enabledUs)<HW::MOTOR_SETTLE_US) return;
  const uint32_t interval=smoothInterval(plannedPulses,phasePulses,
       HW::Z_TEST_RAMP_PULSES,HW::Z_TEST_START_US,HW::Z_TEST_CRUISE_US);
  if((uint32_t)(nowUs-lastStepUs)<interval) return;
  if(zHome()) return; // last-moment inhibit: pause on next tick
  lastStepUs=micros();sendStep(HW::Z_STEP,HW::Z_PULSE_LOW_US);
  ++phasePulses;
}

// Verify switch signals with no pulses, never creep into a hard stop.
void tick() {
  // V94: Gripper motion is handled independently by tickGrip().
  // Do not enter XYZ stepper timeout logic while XYZ is IDLE.
  if(mode==Mode::IDLE || mode==Mode::FAULT || mode==Mode::DELIVERY_X) return;
  uint32_t nowMs=millis();
  if(mode==Mode::Z_TEST) {tickZTest(nowMs);return;}
  if(mode==Mode::Z_MOUNTED) {tickZMounted(nowMs);return;}
  if(mode==Mode::Y_UNKNOWN_HOME || mode==Mode::Y_UNKNOWN_VERIFY) {
    if(xFar() || (uint32_t)(nowMs-startedMs)>Y_UNKNOWN_HOME_MAX_MS ||
       phasePulses>=Y_UNKNOWN_HOME_MAX_PULSES) {
      fail(F("XY_HOME_Y_SEARCH_LIMIT_OR_TIMEOUT|POSITION_UNKNOWN"));return;
    }
    if(mode==Mode::Y_UNKNOWN_HOME) {
      if(yBottom()) {
        // Fail closed on every HIGH. Never step into active/possibly broken NC.
        digitalWrite(HW::Y_STEP,HIGH);
        mode=Mode::Y_UNKNOWN_VERIFY;
        xyHomeVerifyStartedMs=nowMs;xyHomeHighSinceMs=nowMs;
        xyHomeLowSinceMs=0;xyHomeLastHigh=true;
        Serial.println(F("XY_HOME_D26_HIGH_CANDIDATE|NO_STEPS|VERIFY_60MS"));return;
      }
      if((uint32_t)(micros()-enabledUs)<HW::MOTOR_SETTLE_US) return;
      if((uint32_t)(micros()-lastStepUs)<Y_UNKNOWN_HOME_STEP_US) return;
      if(yBottom() || xFar()) return;
      lastStepUs=micros();sendStep(HW::Y_STEP,HW::Y_PULSE_LOW_US);
      ++phasePulses;
      return;
    }
    if((uint32_t)(nowMs-xyHomeVerifyStartedMs)>Y_UNKNOWN_HOME_PAUSE_MAX_MS) {
      fail(F("XY_HOME_D26_UNSTABLE_2500MS|CHECK_WIRING"));return;
    }
    if(yBottom()) {
      if(!xyHomeLastHigh) xyHomeHighSinceMs=nowMs;
      xyHomeLastHigh=true;
      if((uint32_t)(nowMs-xyHomeHighSinceMs)>=HW::SWITCH_VERIFY_MS) {
        mode=Mode::IDLE;xyHomeAwaitYConfirm=true;
        Serial.println(F("XY_HOME_D26_HIGH_STABLE|Y_STILL_UNKNOWN|PHYSICALLY_CHECK_SWITCH|SEND_XY_HOME_CONFIRM_Y"));
        printLimits();return;
      }
    } else {
      if(xyHomeLastHigh) xyHomeLowSinceMs=nowMs;
      xyHomeLastHigh=false;
      if((uint32_t)(nowMs-xyHomeLowSinceMs)>=HW::Y_DOWN_D26_LOW_RECOVERY_MS) {
        if(xyHomeNoiseEvents<65535U) ++xyHomeNoiseEvents;
        // No arbitrary 4-glitch FAULT. Each candidate still halted all STEP
        // output, and only 80ms of continuous LOW permits another pulse.
        // The existing hard travel and wall-time caps remain in force.
        mode=Mode::Y_UNKNOWN_HOME;lastStepUs=micros();
        Serial.print(F("XY_HOME_D26_BRIEF_HIGH|LOW_STABLE_80MS|RESUMING_BOUNDED_SEARCH|NOISE_COUNT|"));
        Serial.println(xyHomeNoiseEvents);
      }
    }
    return;
  }
  if(mode==Mode::Y_MANUAL_D26_VERIFY) {
    // No motion during verification, so a wire break/noise cannot drive into D26.
    if(xFar()) {fail(F("Y_DOWN_D23_HIGH_WHILE_PAUSED"));return;}
    if((uint32_t)(nowMs-yManualVerifyStarted)>HW::Y_MANUAL_DOWN_PAUSE_MAX_MS) {
      fail(F("Y_DOWN_D26_TOO_NOISY_2500MS|NO_MORE_PULSES|CHECK_WIRING"));return;
    }
    if(yBottom()) {
      if(!yManualLastHigh) yManualHighStarted=nowMs;
      yManualLastHigh=true;
      if((uint32_t)(nowMs-yManualHighStarted)>=HW::SWITCH_VERIFY_MS) {
        digitalWrite(HW::Y_STEP,HIGH);
        yManualDownTotal+=(uint16_t)phasePulses;
        yManualDownArmed=false;
        mode=Mode::IDLE;
        yKnown=false;yAtBottomOperatorConfirmed=false;
        yRecoveryNeedsPhysicalConfirm=true; // reused operator confirmation only
        Serial.print(F("Y_DOWN_D26_STABLE_HIGH_STOP|SESSION_PULSES|"));
        Serial.print(yManualDownTotal);
        Serial.println(F("|Y_UNKNOWN|CHECK_PHYSICAL_SWITCH|THEN_Y_CONFIRM_D26_PHYSICAL"));
        printLimits();printPosition();return;
      }
    } else {
      if(yManualLastHigh) yManualLowStarted=nowMs;
      yManualLastHigh=false;
      if((uint32_t)(nowMs-yManualLowStarted)>=HW::Y_UP_D26_LOW_RECOVERY_MS) {
        ++yManualNoiseEvents;
        if(yDownSpeed==YDownSpeed::MATCH_X_28) {
          fail(F("Y_DOWN_FAST_D26_NOISE|NO_RESUME_AT_28|FIX_LIMIT_WIRING"));return;
        }
        mode=Mode::Y_MANUAL_DOWN;
        yManualRampOriginPulses=phasePulses; // restart slowly, not abruptly
        lastStepUs=micros();
        Serial.print(F("Y_DOWN_D26_BRIEF_HIGH|LOW_STABLE_80MS|RAMP_RESTARTS_SLOWLY|DONE|"));
        Serial.println(phasePulses);
      }
    }
    return;
  }
  if(mode==Mode::Y_UP_D26_VERIFY) {
    // No Y pulses in this state, ever. Both HIGH and LOW must be stable.
    if(xFar() && !deliveryYAtFar()) { fail(F("X_D23_HIGH_WHILE_Y_UP_PAUSED"));return; }
    if((uint32_t)(nowMs-yUpVerifyStartedMs)>HW::Y_UP_D26_VERIFY_MAX_MS) {
      fail(F("Y_UP_D26_UNSTABLE_TOO_LONG|CHECK_EMI_NC_WIRING"));return;
    }
    if(yBottom()) {
      if(!yUpLastObservedHigh) yUpHighStartedMs=nowMs;
      yUpLastObservedHigh=true;
      if((uint32_t)(nowMs-yUpHighStartedMs)>=HW::Y_UP_D26_HIGH_CONFIRM_MS) {
        fail(F("Y_UP_D26_STABLE_HIGH_60MS|MOTOR_STOPPED|CHECK_SWITCH_OR_WIRE"));
      }
    } else {
      if(yUpLastObservedHigh) yUpLowStartedMs=nowMs;
      yUpLastObservedHigh=false;
      if((uint32_t)(nowMs-yUpLowStartedMs)>=HW::Y_UP_D26_LOW_RECOVERY_MS) {
        mode=yUpResumeMode;
        if(mode==Mode::Y_MOVING) yNormalUpRampOriginPulses=phasePulses;
        lastStepUs=micros(); // no catch-up pulses; keep phasePulses unchanged
        ++yUpD26TransientCount;
        Serial.print(F("Y_UP_D26_TRANSIENT_IGNORED|LOW_STABLE_80MS|RESUMING_SAME_MOVE|PULSES_DONE|"));
        Serial.println(phasePulses);
      }
    }
    return;
  }
  if(mode==Mode::Y_DOWN_D26_VERIFY) {
    // No pulses while confirming D26. A persistent open NC wire fails closed.
    if(xFar() && !deliveryYAtFar()) {fail(F("Y_DOWN_D23_HIGH_WHILE_D26_PAUSED"));return;}
    if((uint32_t)(nowMs-yDownVerifyStartedMs)>HW::Y_DOWN_D26_VERIFY_MAX_MS) {
      fail(F("Y_DOWN_D26_UNSTABLE_2500MS|NO_PULSES|CHECK_NC_WIRING"));return;
    }
    if(yBottom()) {
      if(!yDownLastObservedHigh) yDownHighSinceMs=nowMs;
      yDownLastObservedHigh=true;
      if((uint32_t)(nowMs-yDownHighSinceMs)>=HW::SWITCH_VERIFY_MS) {
        if(yTarget!=0 || yPos>(int32_t)HW::Y_EARLY_SWITCH_MARGIN_MM*HW::YP) {
          fail(F("Y_DOWN_D26_STABLE_HIGH_TOO_EARLY|REAL_CONTACT_OR_WIRE|CHECK_MECHANICS"));
          return;
        }
        // Only a persistent HIGH near the EXPECTED bottom can reference D.
        // The NC wire can also read HIGH when broken: physical verification
        // remains required before trusting this for unattended operation.
        digitalWrite(HW::Y_STEP,HIGH);
        mode=Mode::IDLE;
        yKnown=true; yPos=0; yAtBottomOperatorConfirmed=true;
        saveCheckpoint();
        Serial.println(F("Y_DOWN_D26_HIGH_STABLE_60MS|WITHIN_EXPECTED_ZERO_MARGIN|PULSES_STOPPED"));
        Serial.println(F("Y_REFERENCED|D26_BOTTOM|Y_ZERO_0MM"));
        printPosition();
        continueNavigation();
      }
    } else {
      if(yDownLastObservedHigh) yDownLowSinceMs=nowMs;
      yDownLastObservedHigh=false;
      if((uint32_t)(nowMs-yDownLowSinceMs)>=HW::Y_DOWN_D26_LOW_RECOVERY_MS) {
        if(yDownD26TransientCount<65535U) ++yDownD26TransientCount;
        // A short HIGH does not consume a fixed number of retries.
        // Retain immediate step inhibit, 60ms qualified HIGH, 80ms LOW
        // recovery, 2500ms uncertain-signal cutoff, and motion timeout.
        mode=Mode::Y_MOVING;
        yNormalDownRampOriginPulses=phasePulses;
        lastStepUs=micros(); // no catch-up steps; same absolute yPos/remaining pulses
        Serial.print(F("Y_DOWN_D26_BRIEF_HIGH_IGNORED|LOW_STABLE_80MS|SAME_TARGET|PULSES_DONE|"));
        Serial.print(phasePulses);
        Serial.print(F("|TRANSIENTS|")); Serial.println(yDownD26TransientCount);
      }
    }
    return;
  }
  if(yRecoveryMode && (mode==Mode::Y_RECOVERY_RETURN || mode==Mode::Y_BOTTOM_VERIFY) &&
     (uint32_t)(nowMs-yRecoveryWallStartedMs)>HW::Y_RECOVER_AUTO_WALL_CAP_MS) {
    fail(F("Y_RECOVERY_WALL_TIME_CAP_45S|NO_STABLE_D26|STOP|Y_UNKNOWN"));return;
  }
  if((uint32_t)(nowMs-startedMs) > ((mode==Mode::X_HOMING)?HW::HOME_TIMEOUT_MS:
        (mode==Mode::Y_MOVING||mode==Mode::Y_CAL_10||mode==Mode::Y_TEST_UP||mode==Mode::Y_TEST_TO_50||mode==Mode::Y_TEST_RETURN||mode==Mode::Y_RECOVERY_RETURN)?HW::Y_TIMEOUT_MS:HW::MOVE_TIMEOUT_MS)) {
    fail(F("MOTION_TIMEOUT"));return;
  }
  if(mode==Mode::Y_MANUAL_DOWN) {
    if(xFar()) {fail(F("Y_DOWN_D23_HIGH"));return;}
    if((uint32_t)(nowMs-startedMs)>HW::Y_MANUAL_DOWN_BATCH_TIMEOUT_MS) {
      fail(F("Y_DOWN_BATCH_TIMEOUT|Y_UNKNOWN"));return;
    }
    if(yBottom()) {
      digitalWrite(HW::Y_STEP,HIGH);
      mode=Mode::Y_MANUAL_D26_VERIFY;
      yManualVerifyStarted=nowMs;
      yManualHighStarted=nowMs;
      yManualLowStarted=0;
      yManualLastHigh=true;
      Serial.print(F("Y_DOWN_D26_HIGH_CANDIDATE|NO_PULSES|VERIFY_60MS|PULSES_IN_BATCH|"));
      Serial.println(phasePulses);
      return;
    }
    if(phasePulses>=plannedPulses) {
      digitalWrite(HW::Y_STEP,HIGH);
      yManualDownTotal+=(uint16_t)phasePulses;
      yDownLastBatchPulses=(uint16_t)phasePulses;
      yDownLastBatchSpeed=yDownSpeed;
      yDownLastBatchNoise=yManualNoiseEvents;
      yDownLastBatchReady=true;
      mode=Mode::IDLE;
      Serial.print(F("Y_DOWN_BATCH_DONE|SESSION_PULSES|"));Serial.print(yManualDownTotal);
      Serial.println(F("|Y_UNKNOWN|CHECK_REAL_DISTANCE_TO_D26|ARM_NEXT_ONLY_IF_CLEARANCE"));
      return;
    }
  }
  if(mode==Mode::X_HOME_PAUSE) {
    // No motion while verifying the stationary home switch. Reject sustained
    // loss, repeated bouncing, or any far limit; don't trip on one brief edge.
    if(xFar()) {fail(F("D23_HIGH_DURING_X_HOME_HOLD"));return;}
    const bool xOk=xHome(), yOk=yBottom();
    if(!xOk || !yOk) {
      if(!pauseLostSinceMs) {
        pauseLostSinceMs=nowMs?nowMs:1;
        pauseGoodSinceMs=0;
        ++pauseNoiseEvents;
        Serial.print(F("X_HOME_HOLD_TRANSIENT|NO_PULSES|INPUT|"));
        Serial.println(!xOk?F("D22_LOW"):F("D26_LOW"));
      }
      if(pauseNoiseEvents>HW::HOME_PAUSE_MAX_NOISE_EVENTS ||
         (uint32_t)(nowMs-pauseLostSinceMs)>=HW::HOME_PAUSE_NOISE_GRACE_MS) {
        fail(F("X_HOME_HOLD_LIMIT_LOST_250MS_OR_REPEATED|CHECK_D22_D26_WIRING"));
      }
      return;
    }
    if(pauseLostSinceMs) {
      pauseLostSinceMs=0;
      pauseGoodSinceMs=nowMs?nowMs:1;
      Serial.println(F("X_HOME_HOLD_SIGNAL_RECOVERED|RECHECK_2500MS|NO_PULSES"));
    }
    if((uint32_t)(nowMs-pauseStartedMs)>=HW::HOME_PAUSE_MAX_MS) {
      fail(F("X_HOME_HOLD_NOISE_TIMEOUT_7000MS"));return;
    }
    if(pauseGoodSinceMs && (uint32_t)(nowMs-pauseGoodSinceMs)>=2500UL) {
      // Final raw check before trusting a reference / enabling outbound.
      if(!xHome() || !yBottom() || xFar()) return;
      mode=Mode::IDLE; xKnown=true; xPos=0; xAtHomeOperatorConfirmed=true;
      saveCheckpoint();
      Serial.println(F("X_REFERENCED|D22|X_ZERO_0MM"));printPosition();continueNavigation();
    }
    return;
  }
  if(mode==Mode::X_HOME_VERIFY) {
    // No steps while investigating D22. One EMI HIGH is NOT homed.
    // A continuous HIGH still qualifies as a candidate only; successful
    // reference requires the existing stationary hold too.
    if(xFar() || !yBottom()) {fail(F("X_HOME_VERIFY_X_FAR_OR_Y_D26_LOST"));return;}
    if((uint32_t)(nowMs-xHomeVerifyStartedMs)>HW::X_D22_VERIFY_MAX_MS) {
      fail(F("X_D22_UNSTABLE_2500MS|NO_MOTION|CHECK_NC_WIRING"));return;
    }
    if(xHome()) {
      xHomeLowSinceMs=0;
      if(!switchHighSince) switchHighSince=nowMs?nowMs:1;
      if((uint32_t)(nowMs-switchHighSince)>=HW::SWITCH_VERIFY_MS) {
        mode=Mode::X_HOME_PAUSE;startedMs=nowMs;
        pauseStartedMs=nowMs;
        pauseGoodSinceMs=nowMs?nowMs:1;
        pauseLostSinceMs=0; pauseNoiseEvents=0;
        Serial.println(F("X_D22_HIGH_STABLE_60MS|NO_PULSES|HOLD_2500MS|NOT_HOMED_YET"));
      }
    } else {
      // A brief HIGH was not a true confirmed switch actuation.
      switchHighSince=0;
      if(!xHomeLowSinceMs) xHomeLowSinceMs=nowMs?nowMs:1;
      if((uint32_t)(nowMs-xHomeLowSinceMs)>=HW::X_D22_LOW_RESUME_MS) {
        ++xHomeTransientCount;
        mode=Mode::X_HOMING;
        lastStepUs=micros(); // no catch-up pulses; same phase count/time budget
        Serial.print(F("X_D22_BRIEF_HIGH_IGNORED|LOW_STABLE_80MS|HOME_RESUMED|PULSES_DONE|"));
        Serial.print(phasePulses);
        Serial.print(F("|TRANSIENT_COUNT|"));Serial.println(xHomeTransientCount);
      }
    }
    return;
  }
  if(mode==Mode::Y_BOTTOM_VERIFY) {
    const bool on=yBottom();
    if(on) {
      yReturnStableLowSinceMs=0; // debounce any new HIGH before reapproach
      if(!switchHighSince) switchHighSince=nowMs?nowMs:1;
      if((uint32_t)(nowMs-switchHighSince)>=HW::SWITCH_VERIFY_MS) {
          if(yRecoveryMode) {
            // Electrically stable HIGH is NOT proof of physical endstop actuation:
            // NC wire breakage or long EMI burst can also read HIGH.
            digitalWrite(HW::Y_STEP,HIGH);
            mode=Mode::IDLE;
            yKnown=false; yAtBottomOperatorConfirmed=false;
            yRecoveryNeedsPhysicalConfirm=true;
            yShortReturnInProgress=false; yReturnSawContact=false;
            yRecoveryMode=false; yRecoveryAuto=false; yRecoverArmed=false;
            Serial.println(F("Y_RECOVERY_D26_STABLE_HIGH|STOPPED|Y_UNKNOWN_UNTIL_Y_CONFIRM_D26_PHYSICAL"));
            printLimits(); printPosition();
            return;
          }
          mode=Mode::IDLE; yKnown=true; yPos=0; yAtBottomOperatorConfirmed=true;
          saveCheckpoint();
          if(yShortReturnInProgress) {
            const bool recoveryFinished=yRecoveryMode;
            yShortReturnInProgress=false;yDiagPulses=0;
            yDiagAwaitOperator=false;yDiagUserSawUp=false;
            yReturnSawContact=false;yRecoveryMode=false;yRecoveryAuto=false;
            if(recoveryFinished)
              Serial.println(F("Y_RECOVERY_OK|D26_STABLE_HIGH|Y_ZERO_RESTORED|X_MAY_STILL_BE_UNKNOWN"));
            else
              Serial.println(F("Y_TEST_RETURN_OK|D26_STABLE_HIGH|Y_ZERO_RESTORED"));
          }
          Serial.println(F("Y_REFERENCED|D26_BOTTOM|Y_ZERO_0MM"));printPosition();continueNavigation();
        return;
      }
    } else {
      switchHighSince=0;
      // Only for the explicitly requested Y D26 return/recovery test.
      // After contact bounced back to LOW, wait 45ms before permitting
      // up to 100 extra very slow pulses (total recovery itself <=125).
      if(mode==Mode::Y_BOTTOM_VERIFY && yShortReturnInProgress) {
        if(!yReturnStableLowSinceMs) yReturnStableLowSinceMs=nowMs?nowMs:1;
        if((uint32_t)(nowMs-yReturnStableLowSinceMs)>=HW::Y_REAPPROACH_STABLE_LOW_MS) {
          if(yRecoveryMode) {
            // Many short HIGH spikes DO NOT cause a separate fault.
            // Each spike stops pulses; after LOW has been stable 45 ms,
            // continue until a STABLE HIGH or the firm pulse/time cap.
            if(phasePulses>=plannedPulses) { finishYRecoveryBatch();return; }
          } else if(yReturnContactEvents>=HW::Y_REAPPROACH_MAX_CONTACTS ||
                    yReturnExtraSinceContact>=HW::Y_REAPPROACH_MAX_EXTRA_PULSES ||
                    phasePulses>=plannedPulses) {
            fail(F("Y_D26_REAPPROACH_CAP_OR_REPEAT|NO_MORE_DOWN_STEPS|CHECK_SWITCH_PLACEMENT"));return;
          }
          mode=yRecoveryMode?Mode::Y_RECOVERY_RETURN:Mode::Y_TEST_RETURN;
          yReturnStableLowSinceMs=0;
          lastStepUs=micros(); // start slow, never catch up missed pulses
          if(yRecoveryMode) Serial.println(F("Y_D26_BOUNCED_LOW|RECOVERY_RESUMES_WITHIN_BOUNDED_RUN|HIGH_STOPS_PULSES"));
          else Serial.println(F("Y_D26_BOUNCED_LOW|REAPPROACH_SLOW|MAX_100_EXTRA_PULSES_SINCE_FIRST_TOUCH|HIGH_STOPS_PULSES"));
        }
      }
    }
    if((uint32_t)(nowMs-startedMs)>=HW::SWITCH_TIMEOUT_MS)
      fail(F("LIMIT_UNSTABLE_NO_MORE_PULSES"));
    return;
  }
  if(mode==Mode::X_HOMING || mode==Mode::X_MOVING) {
    if(xFar() || !yBottom()) {fail(F("X_LIMIT_OR_Y_D26_LOST"));return;}
    // V112: When D22 unexpectedly remains HIGH on departure or flickers HIGH
    // after release, inhibit ALL X STEP pulses while HIGH. Reuse the remaining
    // pulse count only after uninterrupted LOW for 100ms, otherwise FAULT.
    // Do not increase the 8mm departure allowance or step blindly through HIGH.
    if(mode==Mode::X_MOVING && xMoveD22Paused) {
      digitalWrite(HW::X_STEP,HIGH);
      if((uint32_t)(nowMs-xMoveD22PausedAt)>HW::X_MOVE_D22_PAUSE_MAX_MS) {
        fail(F("X_D22_PAUSE_TIMEOUT_2500MS|HIGH_OR_UNSTABLE|CHECK_SWITCH_WIRING_OR_STALL"));return;
      }
      if(xHome()) { xMoveD22LowSince=0; return; }
      if(!xMoveD22LowSince) xMoveD22LowSince=nowMs?nowMs:1;
      if((uint32_t)(nowMs-xMoveD22LowSince)<HW::X_MOVE_D22_LOW_RECOVERY_MS) return;
      xMoveD22Paused=false;xMoveD22PausedAt=0;xMoveD22LowSince=0;
      if(xDeparturePending && !xDepartureReleased) xDepartureReleased=true;
      lastStepUs=micros();
      Serial.println(F("X_D22_LOW_STABLE_100MS|RESUME_REMAINING_STEPS|NO_NEW_ZERO"));
      return;
    }
    if(mode==Mode::X_HOMING && xHome()) {
      digitalWrite(HW::X_STEP,HIGH); mode=Mode::X_HOME_VERIFY;
      switchHighSince=nowMs?nowMs:1;
      xHomeVerifyStartedMs=nowMs; xHomeLowSinceMs=0;
      Serial.println(F("X_D22_HIGH_CANDIDATE|PULSES_PAUSED|VERIFY_60MS|LOW_80MS_RESUMES"));return;
    }
    if(mode==Mode::X_MOVING) {
      if(xDeparturePending && !xDepartureReleased) {
        if(!xHome()) {
          if(!releaseLowSince) releaseLowSince=nowMs?nowMs:1;
          if((uint32_t)(nowMs-releaseLowSince)>=HW::SWITCH_VERIFY_MS)
            {xDepartureReleased=true;Serial.println(F("X_D22_RELEASED"));}
        } else releaseLowSince=0;
        if(phasePulses >= (uint32_t)8*HW::XP && !xDepartureReleased) {
          digitalWrite(HW::X_STEP,HIGH);
          xMoveD22Paused=true;xMoveD22PausedAt=nowMs?nowMs:1;xMoveD22LowSince=0;
          Serial.println(F("X_D22_HIGH_AFTER_8MM|PULSES_PAUSED|WAIT_LOW_100MS|TIMEOUT_2500MS"));return;
        }
      } else if(xHome()) {
        digitalWrite(HW::X_STEP,HIGH);
        xMoveD22Paused=true;xMoveD22PausedAt=nowMs?nowMs:1;xMoveD22LowSince=0;
        Serial.println(F("X_D22_UNEXPECTED_HIGH|PULSES_PAUSED|WAIT_LOW_100MS|TIMEOUT_2500MS"));return;
      }
      if(phasePulses>=plannedPulses) {xPos=xTarget;finishMove();return;}
    } else if(phasePulses>=plannedPulses) {fail(F("X_HOME_NOT_FOUND_WITHIN_920MM"));return;}
  }
  if(mode==Mode::Y_TEST_UP) {
    if(xFar()) {fail(F("Y_TEST_X_FAR_HIGH"));return;}
    if(!yBottom()) {
      // Stop pulsing immediately on the first LOW; only observe/debounce.
      if(!yShortReleaseLowSinceMs) yShortReleaseLowSinceMs=nowMs?nowMs:1;
      if((uint32_t)(nowMs-yShortReleaseLowSinceMs)>=HW::SWITCH_VERIFY_MS) {
        mode=Mode::IDLE;
        yShortTestReadyToReturn=true;
        yDiagAwaitOperator=false;
        yAtBottomOperatorConfirmed=false;
        Serial.print(F("Y_D26_RELEASE_CONFIRMED|ATTEMPTED_STEPS_FROM_D|"));Serial.print(yDiagPulses);
        Serial.println(F("|NEXT_CONFIRM_Y_REAL_UP_BEFORE_50MM_OR_RETURN"));
        printPosition();printLimits();
      }
      return;
    }
    yShortReleaseLowSinceMs=0;
    if(phasePulses>=plannedPulses) {
      mode=Mode::IDLE;
      yDiagAwaitOperator=true;
      yAtBottomOperatorConfirmed=false;
      Serial.print(F("Y_GENTLE_BATCH_DONE|ATTEMPTED_STEPS_FROM_D|"));Serial.print(yDiagPulses);
      Serial.print(F("|D26_STILL_HIGH|NOMINAL_MM|"));printMm(yDiagPulses,HW::YP);
      Serial.println(F("|NOT_PROOF_OF_MOTION"));
      if(yDiagPulses>=HW::Y_RELEASE_MAX_PULSES)
        Serial.println(F("Y_DIAG_CAP_REACHED|DO_NOT_SEND_MORE_PULSES|CHECK_COILS_CURRENT_MECHANICAL_LOAD"));
      else
        Serial.println(F("Y_NEXT_BATCH_BLOCKED_UNTIL_Y_CONFIRM_MOVING_UP|ONLY_IF_CARRIAGE_REALLY_ROSE"));
      printPosition();
      return;
    }
  }
  if(mode==Mode::Y_TEST_TO_50) {
    if(xFar()) {fail(F("Y_TEST_50MM_X_FAR"));return;}
    if(yBottom()) {pauseYUpForD26Check();return;}
    if(phasePulses>=plannedPulses) {
      mode=Mode::IDLE;
      yShortTestReadyToReturn=true;
      Serial.println(F("Y_TEST_TO_50_DONE|NOMINAL_TOTAL_50MM|D26_LOW|MEASURE_PHYSICAL_DISTANCE"));
      printPosition();printLimits();return;
    }
  }
  if(mode==Mode::Y_TEST_RETURN || mode==Mode::Y_RECOVERY_RETURN) {
    if(xFar()) {fail(F("Y_TEST_X_FAR_HIGH"));return;}
    if(yBottom()) {
      // Never drive into HIGH; STOP NOW and demand a stable 60ms HIGH.
      // If the switch relaxes to LOW, bounded re-approach is allowed.
      digitalWrite(HW::Y_STEP,HIGH);
      yReturnSawContact=true; ++yReturnContactEvents;
      yReturnStableLowSinceMs=0;
      mode=Mode::Y_BOTTOM_VERIFY;
      switchHighSince=nowMs?nowMs:1;startedMs=nowMs;
      Serial.print(F("Y_TEST_D26_CANDIDATE|PULSES_STOPPED|VERIFY_60MS|CONTACTS|"));
      Serial.println(yReturnContactEvents);
      return;
    }
    if(phasePulses>=plannedPulses) {
      if(yRecoveryMode) {finishYRecoveryBatch();return;}
      fail(F("Y_D26_NOT_REACHED_WITHIN_BOUNDED_DOWN_STEPS|CHECK_PHYSICAL_CLEARANCE"));return;
    }
    if(!yRecoveryMode && yReturnSawContact &&
       yReturnExtraSinceContact>=HW::Y_REAPPROACH_MAX_EXTRA_PULSES) {
      fail(F("Y_D26_REAPPROACH_100_PULSE_CAP|STOPPED|CHECK_SWITCH"));return;
    }
  }
  if(mode==Mode::Y_MOVING && deliveryStage==DeliveryStage::PICK_LIFT &&
     (!zKnown || zHome() || zPosSteps!=(int32_t)HW::Z_C2_INSERT_MM*zPpm ||
      !gripContact() || !gripHolding || xFar())) {
    fail(F("PICK_LIFT_INTERLOCK_LOST"));return;
  }
  if(mode==Mode::Y_MOVING &&
     (deliveryStage==DeliveryStage::DROP_Z_LOWER_50 || deliveryStage==DeliveryStage::DROP_Z_RAISE_50) &&
     (!zKnown || zPosSteps!=(int32_t)DELIVERY_INSERT_MM*zPpm || zHome())) {
    fail(F("DELIVERY_Z_POSITION_OR_D25_CHANGED_DURING_EXTENDED_Y"));return;
  }
  if(mode==Mode::Y_MOVING &&
     (deliveryStage==DeliveryStage::DROP_LOWER_50 || deliveryStage==DeliveryStage::DROP_RAISE_50 ||
      deliveryStage==DeliveryStage::DROP_Z_LOWER_50 || deliveryStage==DeliveryStage::DROP_Z_RAISE_50) &&
     !xFar()) {
    fail(F("DELIVERY_D23_LOST_DURING_Y_AT_FAR|PULSES_STOPPED"));return;
  }
  if(mode==Mode::Y_MOVING || mode==Mode::Y_CAL_10) {
    if(mode==Mode::Y_MOVING && xFar() && !deliveryYAtFar()) {fail(F("Y_D23_HIGH_OUTSIDE_ALLOWED_DELIVERY_STAGE"));return;}
    if(mode==Mode::Y_CAL_10) {
      if(xFar()) {fail(F("Y_CAL_D23_HIGH"));return;}
      if((uint32_t)(nowMs-startedMs)>HW::Y_CAL_HARD_TIMEOUT_MS) {
        fail(F("Y_CAL_10_TIME_CAP|NO_CAL_SAVED"));return;
      }
      // V60: UP-ONLY 1cm manual calibration moves AWAY from D26 (bottom).
      // D26 was released and checked for 100ms BEFORE motion. Do not
      // repeatedly trip on known motor-cable EMI during this bounded 1250
      // pulse trial. X_FAR, STOP, pulse cap and timeout remain active.
      if(phasePulses>=plannedPulses) {
        digitalWrite(HW::Y_STEP,HIGH);
        yCalStepsDone+=(uint16_t)phasePulses;
        mode=Mode::IDLE;
        if(yCalStepsDone>=10U*HW::YP) {
          yCal10Complete=true;
          yCalBatchPending=false;
          Serial.println(F("Y_CAL_10_DONE|1250_PULSES|1CM_NOMINAL|GENTLE_5_BATCHES|MEASURE_REAL_1CM|Y_CAL_OK_ONLY_IF_REAL_1CM_AND_NO_STALL"));
        } else {
          yCalBatchPending=true;
          Serial.print(F("Y_CAL_BATCH_DONE|PULSES_TOTAL|"));Serial.print(yCalStepsDone);
          Serial.println(F("|OF|1250|PAUSED_FOR_PHYSICAL_SMOOTHNESS_CHECK|NEXT_Y_CAL_NEXT_250_ONLY_IF_SMOOTH"));
        }
        return;
      }
    } else if(ySign>0) {
      if(yDeparturePending && !yDepartureReleased) {
        if(!yBottom()) {
          if(!releaseLowSince) releaseLowSince=nowMs?nowMs:1;
          if((uint32_t)(nowMs-releaseLowSince)>=HW::SWITCH_VERIFY_MS)
            {yDepartureReleased=true;Serial.println(F("Y_D26_RELEASED"));}
        } else releaseLowSince=0;
        if(phasePulses>=(uint32_t)HW::Y_BOTTOM_RELEASE_CAP_MM*HW::YP && !yDepartureReleased) {
          fail(F("Y_D26_STILL_HIGH_AFTER_8MM|CHECK_UP_DIRECTION_OR_WIRING"));return;
        }
      } else if(yBottom()) {pauseYUpForD26Check();return;}
      if(phasePulses>=plannedPulses) {yPos=yTarget;finishMove();return;}
    } else { // moving DOWN
      if(yBottom()) {
        pauseYDownForD26Check();
        return;
      }
      if(phasePulses>=plannedPulses) {
        if(yTarget==0) {fail(F("D26_NOT_FOUND_WITHIN_RETURN_PLUS_2MM"));return;}
        yPos=yTarget;finishMove();return;
      }
    }
  }
  const uint32_t nowUs=micros();
  if((uint32_t)(nowUs-enabledUs)<HW::MOTOR_SETTLE_US) return;
  if((uint32_t)(nowUs-lastStepUs)<intervalForStep()) return;
  // Raw step gate: always re-check at the moment of each pulse.
  if((mode==Mode::X_HOMING||mode==Mode::X_MOVING) &&
     (xFar()||!yBottom()||(mode==Mode::X_HOMING&&xHome()) ||
      (mode==Mode::X_MOVING && (!xDeparturePending||xDepartureReleased) && xHome()))) return;
  if(mode==Mode::Y_MANUAL_DOWN && (yBottom() || xFar())) return; // D26 hard step gate
  if(mode==Mode::Y_TEST_UP && !yBottom()) return;
  if(mode==Mode::Y_TEST_TO_50 && yBottom()) return;
  if((mode==Mode::Y_TEST_RETURN || mode==Mode::Y_RECOVERY_RETURN) &&
     (yBottom() || (!yRecoveryMode && yReturnSawContact &&
       yReturnExtraSinceContact>=HW::Y_REAPPROACH_MAX_EXTRA_PULSES))) return;
  // V60: only calibration skips D26 while going UP after stationary LOW check.
  // Normal Y navigation retains its V59 safety gating unchanged.
  if(mode==Mode::Y_MOVING &&
     ((ySign<0 && yBottom()) ||
      (ySign>0 && (!yDeparturePending||yDepartureReleased) && yBottom()))) return;
  lastStepUs=micros();
  if(mode==Mode::X_HOMING||mode==Mode::X_MOVING) {
    sendStep(HW::X_STEP,HW::X_PULSE_LOW_US);
    ++phasePulses;
    if(mode==Mode::X_MOVING) xPos+=xSign; // tracked after X referenced
  } else {
    sendStep(HW::Y_STEP,HW::Y_PULSE_LOW_US);
    ++phasePulses;
    if(mode==Mode::Y_MOVING) yPos+=ySign;
    if(mode==Mode::Y_TEST_UP || mode==Mode::Y_TEST_TO_50) ++yPos;
    if(mode==Mode::Y_TEST_UP) ++yDiagPulses;
    if(mode==Mode::Y_TEST_RETURN) --yPos;
    // Recovery has unknown Y position; never invent a coordinate.
    if(mode==Mode::Y_TEST_RETURN || mode==Mode::Y_RECOVERY_RETURN) {
      if(yReturnSawContact) ++yReturnExtraSinceContact;
      if(mode==Mode::Y_RECOVERY_RETURN) ++yRecoverSessionPulses;
    }
    if(mode==Mode::Y_CAL_10) yKnown=false; // manual calibration location is unreferenced
    // Manual down stays UNKNOWN until the actual D26 actuation is inspected.
  }
}

void continueNavigation() {
  if(!navActive || busy() || mode==Mode::FAULT) return;
  const int32_t desiredX=(int32_t)HW::X_CENTER[navBin]*HW::XP;
  const int32_t desiredY=(int32_t)HW::Y_ROW[navRow]*HW::YP;
  if(!yKnown) {Serial.println(F("BLOCKED|Y_POSITION_UNKNOWN|PHYSICALLY_REFERENCE_D26_AND_SEND_Y_AT_D"));navActive=false;return;}
  if(navRow && (!yCalibrationApproved || navRow>approvedRow)) {
    Serial.println(F("BLOCKED|Y_CAL_125_AND_ROW_CLEARANCE_REQUIRED"));navActive=false;return;
  }
  // X can only move while Y is home. If changing X from any upper row,
  // return Y to D first, then move X directly (NOT home X each request).
  if(yPos!=0 && (!xKnown || xPos!=desiredX)) { beginYMove(0);return; }
  if(!xKnown) {
    if(xHome()) {
      Serial.println(F("BLOCKED|X_D22_HIGH_UNREFERENCED|VISUALLY_CHECK_AND_SEND_X_AT_HOME"));
      navActive=false;return;
    }
    beginXHome(false);return;
  }
  if(xPos!=desiredX) {beginXMove(desiredX);return;}
  if(yPos!=desiredY) {beginYMove(desiredY);return;}
  // Every selected bin uses the same XY -> Z 75mm workflow.
  // Z is one-shot operator enabled and uses the saved physical calibration.
  if(zC2Sequence) {
    if(!zC2Enabled || !zKnown || zPosSteps!=0 || !zPressedStable() || zPpm==0 ||
       zIgnoredGlitches!=0 || (uint32_t)(millis()-zC2EnableMs)>HW::Z_C2_ENABLE_EXPIRY_MS) {
      zC2Sequence=false;zC2Enabled=false;navActive=false;
      Serial.println(F("Z75_PAUSED|HOME_OR_CAL_OR_D25_UNRELIABLE|NO_Z_PULSES"));return;
    }
    zC2Sequence=false;zC2Enabled=false;navActive=false; // one-shot, no repeat
    zAutoSequenceRunning=true;
    Serial.print(F("BIN_XY_REACHED|"));Serial.print(rowName(navRow));Serial.print(navBin+1);
    Serial.println(F("|BEGIN_Z_75MM|OPERATOR_SUPERVISION_REQUIRED"));
    beginZMounted(ZOp::C2_OUT,(uint32_t)HW::Z_C2_INSERT_MM*zPpm);
    if(mode!=Mode::Z_MOUNTED) zAutoSequenceRunning=false;
    return;
  }
  navActive=false;
  Serial.print(F("BIN_REACHED_ESTIMATED|"));Serial.print(rowName(navRow));
  Serial.println((int)(navBin+1));
  printPosition();
}

void requestBin(uint8_t row,uint8_t bin) {
  if(deliveryActive()) {Serial.println(F("BLOCKED|DELIVERY_ACTIVE"));return;}
  if(mode==Mode::FAULT||busy()||navActive||yDiagPulses>0 || !zRetractedForXY()) {Serial.println(F("BLOCKED|MOVE_IN_PROGRESS_OR_FAULT_OR_Y_DIAG_OR_Z_NOT_HOME"));return;}
  if(row>3||bin>3) {Serial.println(F("BLOCKED|BAD_BIN"));return;}
  if(yNavPendingInspection) {Serial.println(F("BLOCKED|Y_NAV_PHYSICAL_INSPECTION_PENDING"));return;}
  if(!d26TestSaved) {Serial.println(F("BLOCKED|D26_TEST_NOT_SAVED|D26_HELP"));return;}
  if(row && (!yCalibrationApproved||row>approvedRow)) {
    Serial.println(F("BLOCKED|Y_CAL_125_OR_ROW_CLEARANCE_NOT_APPROVED"));return;
  }
  if(!yKnown) {Serial.println(F("BLOCKED|Y_ZERO_UNKNOWN|Y_AT_D_REQUIRED"));return;}
  if(xFar()) {fail(F("D23_X_FAR_HIGH"));return;}
  // Arm must be issued before selecting a destination. A TEST_* without
  // verified Z readiness remains XY-only, never an unexpected 75mm reach.
  const bool insertReady=zC2Enabled && zKnown && zPpm>0 && zPosSteps==0 &&
       zPressedStable() && zIgnoredGlitches==0 &&
       (uint32_t)(millis()-zC2EnableMs)<=HW::Z_C2_ENABLE_EXPIRY_MS;
  zC2Sequence=insertReady;
  if(insertReady && gripArmed) {
    if(!gripAnglesReady() || !gripOpenTested || !gripPressedVerified || !gripReleasedVerified || gripAnyContact() ||
       (uint32_t)(millis()-gripArmedMs)>GRIP_ARM_MS) {
      zC2Enabled=false;zC2Sequence=false;gripArmed=false;
      Serial.println(F("BLOCKED|GRIP_ARM_EXPIRED_OR_BOTH_NOT_RELEASED|NO_MOTION"));return;
    }
    gripAutoRequested=true;gripArmed=false;
  } else gripAutoRequested=false;
  if(zC2Enabled && !insertReady) {
    zC2Enabled=false;
    Serial.println(F("BLOCKED|Z75_ARMED_BUT_NOT_READY|CHECK_HOME_CAL_D25|NO_XY_OR_Z_MOTION"));return;
  }
  navRow=row;navBin=bin;navActive=true;
  Serial.print(F("NAV_REQUEST|"));Serial.print(rowName(row));Serial.print((int)bin+1);
  Serial.println(zC2Sequence?F("|XYZ_75MM_AFTER_XY"):F("|XY_ONLY|USE_Z_INSERT_ENABLE_FOR_Z"));
  printPosition();continueNavigation();
}

// Start/resume one 250-pulse UP batch of a total 1250-pulse (nominal 1cm)
// calibration. Physically check the carriage for a real smooth rise after
// EVERY batch. No position is trusted, even if pulses were sent.
void startYCalibrationBatch() {
  if(mode==Mode::FAULT || busy() || navActive || xFar() || yBottom() ||
     yCalStepsDone>=10U*HW::YP) {
    Serial.println(F("BLOCKED|Y_CAL_BATCH_REQUIRES_IDLE_D23_LOW_D26_LOW_AND_REMAINING_STEPS"));return;
  }
  // Genuine precheck before EACH batch. No false confidence from only
  // one low reading. Physical upper clearance and support are operator duties.
  for(uint16_t i=0;i<100;++i) {
    if(yBottom() || xFar()) {
      Serial.println(F("BLOCKED|Y_CAL_D26_OR_D23_UNSTABLE_BEFORE_BATCH"));return;
    }
    delay(1);
  }
  invalidateCheckpoint();
  yKnown=false;yAtBottomOperatorConfirmed=false;yCal10Complete=false;
  uint16_t remaining=(uint16_t)(10U*HW::YP-yCalStepsDone);
  plannedPulses=remaining<HW::Y_CAL_BATCH_PULSES?remaining:HW::Y_CAL_BATCH_PULSES;
  phasePulses=0;ySign=1;yCalBatchPending=false;
  digitalWrite(HW::Y_DIR,HW::Y_UP_DIR);
  digitalWrite(HW::Y_STEP,HIGH);yEnable(true);
  mode=Mode::Y_CAL_10;startedMs=millis();lastStepUs=micros();enabledUs=lastStepUs;
  Serial.print(F("Y_CAL_GENTLE_BATCH_STARTED|UP|THIS_BATCH|"));Serial.print(plannedPulses);
  Serial.print(F("|TOTAL_BEFORE|"));Serial.print(yCalStepsDone);
  Serial.println(F("|TOTAL_TARGET|1250|SMOOTH_RAMP_12000_TO_4500_US|D26_PRECHECK_ONLY|ABORT_IF_JERKY"));
}
void beginYCalibration10() {
  if(yShortTestReadyToReturn || yDiagPulses>0 || yCalBatchPending ||
     mode==Mode::FAULT || busy() || navActive) {
    Serial.println(F("BLOCKED|Y_CAL_10_REQUIRES_IDLE_NO_DIAG_OR_PENDING_BATCH|USE_Y_CAL_NEXT_250_OR_Y_CAL_ABORT"));return;
  }
  yCalStepsDone=0;
  yCal10Complete=false;
  yCalBatchPending=false;
  startYCalibrationBatch();
}
void continueYCalibration10() {
  if(mode!=Mode::IDLE || !yCalBatchPending || yCal10Complete ||
     yCalStepsDone==0 || yCalStepsDone>=10U*HW::YP) {
    Serial.println(F("BLOCKED|Y_CAL_NEXT_250_REQUIRES_COMPLETED_SMOOTH_BATCH"));return;
  }
  // Calling this command is a physical-inspection confirmation that the
  // last 250-pulse batch moved the CARRIAGE UP SMOOTHLY, not only the shaft.
  startYCalibrationBatch();
}
void abortYCalibration() {
  if(mode==Mode::FAULT) {Serial.println(F("BLOCKED|FAULT_RESET_REQUIRED"));return;}
  if(mode!=Mode::Y_CAL_10 && !yCalBatchPending && !yCal10Complete) {
    Serial.println(F("BLOCKED|NO_Y_CAL_RUNNING_OR_PENDING"));return;
  }
  digitalWrite(HW::Y_STEP,HIGH);
  yEnable(true); // hold the vertical axis, physical anti-drop required
  mode=Mode::IDLE;
  yCalBatchPending=false;yCal10Complete=false;yCalStepsDone=0;
  yKnown=false;yAtBottomOperatorConfirmed=false;
  invalidateCheckpoint();
  Serial.println(F("Y_CAL_ABORTED|NO_MORE_PULSES|Y_POSITION_UNKNOWN|HOLD_ENABLED|MECHANICAL_SUPPORT_REQUIRED"));
}

void restorePositionUnmoved() {
  if(busy() || mode==Mode::FAULT || navActive || xKnown || yKnown || !checkpointAvailable) {
    Serial.println(F("BLOCKED|RESTORE_ONLY_ON_FRESH_BOOT_WITH_SAVED_CHECKPOINT"));return;
  }
  if(!d26TestSaved || xFar() ||
     (xHome() != (lastSaved.xSteps==0)) ||
     (yBottom() != (lastSaved.ySteps==0)) ||
     (lastSaved.ySteps>0 && !yCalibrationApproved)) {
    Serial.println(F("BLOCKED|SAVED_POSITION_LIMITS_DISAGREE_OR_Y_CAL_REQUIRED|HOME_AXES"));return;
  }
  // Recheck raw levels after an uninterrupted observation window.
  const bool homeAtZero=lastSaved.xSteps==0, bottomAtZero=lastSaved.ySteps==0;
  delay(100);
  if(xFar() || xHome()!=homeAtZero || yBottom()!=bottomAtZero) {
    Serial.println(F("BLOCKED|LIMIT_NOT_STABLE_FOR_RESTORE"));return;
  }
  // The operator sending this exact command attests the carriages have NOT
  // been moved (incl. by gravity) since the snapshot. Not sensor-proven.
  xPos=lastSaved.xSteps; yPos=lastSaved.ySteps;
  xKnown=true; yKnown=true;
  xAtHomeOperatorConfirmed=homeAtZero;
  yAtBottomOperatorConfirmed=bottomAtZero;
  Serial.println(F("POSITION_RESTORED|OPERATOR_ATTESTED_UNMOVED|OPEN_LOOP_NOT_ENCODER_VERIFIED"));
  printPosition();
}

// -----------------------------------------------------------------------------
// V111 supervised full delivery: TEST_A1..TEST_D4, one command after HOME_CONFIRM_ALL.
// Old axis calibration remains intact. A real switch HIGH could mean a cut NC wire.
// The operator must verify contacts mechanically before allowing a glass bottle.
// -----------------------------------------------------------------------------
void deliveryAbort(const __FlashStringHelper* reason) {
  Serial.print(F("DELIVERY_STOP|"));Serial.println(reason);
  deliveryStage=DeliveryStage::OFF;
  // Never claim a known XYZ coordinate after an unexpected motion failure.
  if(mode==Mode::DELIVERY_X) {
    digitalWrite(HW::X_STEP,HIGH);xEnable(true);mode=Mode::IDLE;
    xKnown=false;invalidateCheckpoint();
  }
  gripAutoRequested=false;
  if(mode!=Mode::IDLE && mode!=Mode::FAULT) fail(reason);
}

bool deliveryConfirmZHome() {
  // Only after a commanded HOME_IN actually stopped at D25 for 150ms.
  if(mode!=Mode::IDLE || !zHomeContactPending || !zPressedStable(150)) return false;
  zHomeContactPending=false;zKnown=true;zReferenceOnly=true;zPosSteps=0;
  Serial.println(F("DELIVERY_Z_HOME|D25_STABLE|ZERO_RESTORED|NO_ENCODER"));
  return true;
}

void deliveryStart(uint8_t row,uint8_t bin) {
  if(deliveryActive() || mode!=Mode::IDLE || navActive || !xKnown || !yKnown || !zKnown ||
     xPos!=0 || yPos!=0 || zPosSteps!=0 || !xHome() || !yBottom() ||
     !zPressedStable() || xFar() || gripAnyContact() || !gripServo.attached() ||
     gripAngle!=5 || !gripOpenTested || !gripPressedVerified || !gripReleasedVerified ||
     !d26TestSaved || !yCalibrationApproved || !zCalibrationSaved || !zPpm ||
     yNavPendingInspection || row>3 || bin>3) {
    Serial.println(F("BLOCKED|DELIVERY_START_REQUIRES_HOME_CONFIRM_ALL|DUAL_SAVED_VALID|SERVO_5|ALL_LIMITS_NORMAL"));
    return;
  }
  if(!pickupLiftClearanceConfirmed) {
    Serial.println(F("BLOCKED|PICK_LIFT_CLEARANCE_OK_REQUIRED|VERIFY_15MM_ABOVE_BOTTLE_WITH_Z_EXTENDED"));return;
  }
  if((int32_t)HW::Y_ROW[row]+15>HW::Y_ROW[3]) {
    Serial.println(F("BLOCKED|PICK_LIFT_EXCEEDS_Y430_SOFT_LIMIT|MEASURE_A_ROW_CLEARANCE"));return;
  }
  pickupLiftClearanceConfirmed=false; // one delivery only
  deliveryRow=row;deliveryBin=bin;navRow=row;navBin=bin;
  yMoveProfile=YMoveProfile::DELIVERY_32; // V110: supervised delivery, gentle ramp to 32 mm/s
  // Do not clear a pending speed-test inspection from another operation.
  deliveryStage=DeliveryStage::PICK_X;
  Serial.print(F("DELIVERY_BEGIN|"));Serial.print(rowName(row));Serial.print((int)bin+1);
  Serial.println(F("|X_Y_Z75_GRIP9_YUP15_ZHOME_Y190_XD23_Y140_Z100_Y90_OPEN5_Y140_ZHOME_Y190_XD22_YD26"));
  beginXMove((int32_t)HW::X_CENTER[bin]*HW::XP);
  if(mode!=Mode::X_MOVING && xPos!=(int32_t)HW::X_CENTER[bin]*HW::XP) deliveryAbort(F("SOURCE_X_START_FAILED"));
}

void deliveryStartXLimit(bool toFar) {
  if(mode!=Mode::IDLE || !xKnown || !yKnown || yPos!=(int32_t)DELIVERY_HEIGHT_MM*HW::YP ||
     !zRetractedForXY() || (toFar && xFar()) || (!toFar && xHome())) {
    deliveryAbort(F("X_LIMIT_START_BLOCKED|CHECK_Y190_ZHOME_SWITCHES"));return;
  }
  deliveryXToFar=toFar;
  // V110 fault: D23 measured near 985mm but return cap was 920mm, guaranteed to abort before D22.
  // Use a bounded return based on the *estimated* current coordinate + 20mm contact tolerance.
  if(!toFar && (xPos<=0 || xPos>(int32_t)DELIVERY_X_RETURN_MAX_COORD_MM*HW::XP)) {
    deliveryAbort(F("X_RETURN_START_COORD_OUTSIDE_PLAUSIBLE_BOUNDS|CHECK_REAL_DISTANCE"));return;
  }
  deliveryXRunPulseCap=toFar?DELIVERY_X_MAX_PULSES:
    (uint32_t)xPos+20UL*HW::XP;
  if(deliveryXRunPulseCap>DELIVERY_X_RETURN_MAX_COORD_MM*HW::XP)
    deliveryXRunPulseCap=DELIVERY_X_RETURN_MAX_COORD_MM*HW::XP;
  deliveryXPulses=0;deliveryLimitSince=0;deliveryLimitLowSince=0;deliveryLimitCandidateSince=0;
  deliveryXStarted=millis();deliveryXLastUs=micros();
  invalidateCheckpoint();
  digitalWrite(HW::X_DIR,toFar?HW::X_POS_DIR:HW::X_NEG_DIR);
  digitalWrite(HW::X_STEP,HIGH);xEnable(true);
  mode=Mode::DELIVERY_X;
  Serial.print(toFar?F("DELIVERY_X_TO_D23|SLOW_BOUNDED|STOP_ON_HIGH_60MS"):
                       F("DELIVERY_X_TO_D22|SLOW_BOUNDED|STOP_ON_HIGH_60MS"));
  Serial.print(F("|PULSE_CAP|"));Serial.print(deliveryXRunPulseCap);
  Serial.print(F("|EST_X_MM|"));printMm(xPos,HW::XP);Serial.println();
}

void tickDeliveryX() {
  if(mode!=Mode::DELIVERY_X) return;
  const uint32_t now=millis();
  const bool timedOut=(uint32_t)(now-deliveryXStarted)>DELIVERY_X_MAX_TIME_MS;
  const bool pulseCap=deliveryXPulses>=deliveryXRunPulseCap;
  const bool wrongSwitch=(deliveryXToFar && xHome() && deliveryXPulses>8UL*HW::XP) ||
                         (!deliveryXToFar && xFar() && deliveryXPulses>8UL*HW::XP);
  const bool interlock=!zRetractedForXY() || !yKnown || yPos!=(int32_t)DELIVERY_HEIGHT_MM*HW::YP;
  if(timedOut || pulseCap || wrongSwitch || interlock) {
    Serial.print(F("X_RETURN_DIAG|DIRECTION|"));Serial.print(deliveryXToFar?F("TO_D23"):F("TO_D22"));
    Serial.print(F("|REASON|"));Serial.print(timedOut?F("TIMEOUT"):pulseCap?F("PULSE_CAP"):wrongSwitch?F("WRONG_LIMIT_ACTIVE"):F("Z_OR_Y_INTERLOCK"));
    Serial.print(F("|PULSES|"));Serial.print(deliveryXPulses);
    Serial.print(F("|CAP|"));Serial.print(deliveryXRunPulseCap);
    Serial.print(F("|D22|"));Serial.print(xHome()?F("HIGH"):F("LOW"));
    Serial.print(F("|D23|"));Serial.print(xFar()?F("HIGH"):F("LOW"));
    Serial.print(F("|X_EST_MM|"));printMm(xPos,HW::XP);Serial.println();
    deliveryAbort(F("X_LIMIT_TIMEOUT_OR_PULSE_CAP_OR_SWITCH_OR_INTERLOCK"));return;
  }
  const bool high=deliveryXToFar?xFar():xHome();
  if(high) {
    digitalWrite(HW::X_STEP,HIGH);
    if(!deliveryLimitCandidateSince) deliveryLimitCandidateSince=now?now:1;
    if(!deliveryLimitSince) deliveryLimitSince=now?now:1;
    deliveryLimitLowSince=0;
    if((uint32_t)(now-deliveryLimitSince)>=60UL) {
      mode=Mode::IDLE;
      if(deliveryXToFar) {
        deliveryStage=DeliveryStage::FAR_X;
        Serial.println(F("DELIVERY_X_FAR_D23|STABLE_HIGH_60MS|PULSES_STOPPED"));
      } else {
        xPos=0;xKnown=true;xAtHomeOperatorConfirmed=true;
        deliveryStage=DeliveryStage::RETURN_X;
        Serial.println(F("DELIVERY_X_HOME_D22|STABLE_HIGH_60MS|PULSES_STOPPED"));
      }
    }
    return;
  }
  if(deliveryLimitCandidateSince) {
    deliveryLimitSince=0;
    if(!deliveryLimitLowSince) deliveryLimitLowSince=now?now:1;
    if((uint32_t)(now-deliveryLimitCandidateSince)>2500UL) {
      deliveryAbort(F("X_SWITCH_BOUNCE_TIMEOUT"));return;
    }
    if((uint32_t)(now-deliveryLimitLowSince)<80UL) return;
    deliveryLimitCandidateSince=0;deliveryLimitLowSince=0;
  }
  if((uint32_t)(micros()-deliveryXLastUs)<1250UL) return; // ~10mm/s
  if((deliveryXToFar && xFar()) || (!deliveryXToFar && xHome())) return;
  deliveryXLastUs=micros();sendStep(HW::X_STEP,HW::X_PULSE_LOW_US);
  ++deliveryXPulses;
  if(deliveryXToFar) xPos+=1;else xPos-=1;
}

void deliveryProgress() {
  if(!deliveryActive() || mode==Mode::FAULT) return;
  if((deliveryStage==DeliveryStage::PICK_LIFT || deliveryStage==DeliveryStage::LIFT_190 || deliveryStage==DeliveryStage::FAR_X ||
      deliveryStage==DeliveryStage::DROP_LOWER_50 || deliveryStage==DeliveryStage::DROP_Z ||
      deliveryStage==DeliveryStage::DROP_Z_LOWER_50) && !gripContact()) {
    // D27 is only a contact switch, never proof of full grip strength.
    deliveryAbort(F("D27_OR_D28_CONTACT_LOST_WHILE_CARRYING"));return;
  }
  // Allow no stage transition while the current axis or servo is moving.
  if(mode!=Mode::IDLE || gripClosing || gripOpening) return;
  const int32_t sx=(int32_t)HW::X_CENTER[deliveryBin]*HW::XP;
  const int32_t sy=(int32_t)HW::Y_ROW[deliveryRow]*HW::YP;
  switch(deliveryStage) {
    case DeliveryStage::PICK_X:
      if(xPos!=sx) {deliveryAbort(F("PICK_X_POSITION_MISMATCH"));return;}
      deliveryStage=DeliveryStage::PICK_Y;
      if(yPos!=sy) beginYMove(sy);
      break;
    case DeliveryStage::PICK_Y:
      if(yPos!=sy) {deliveryAbort(F("PICK_Y_POSITION_MISMATCH"));return;}
      deliveryStage=DeliveryStage::PICK_Z;
      beginZMounted(ZOp::C2_OUT,(uint32_t)HW::Z_C2_INSERT_MM*zPpm);
      if(mode!=Mode::Z_MOUNTED) deliveryAbort(F("PICK_Z_START_BLOCKED"));
      break;
    case DeliveryStage::PICK_Z:
      if(zPosSteps!=(int32_t)HW::Z_C2_INSERT_MM*zPpm) {
        deliveryAbort(F("PICK_Z_TRAVEL_MISMATCH"));return;
      }
      deliveryStage=DeliveryStage::PICK_GRIP;
      gripAutoRequested=true;startGripClosing(true);
      if(!gripClosing) deliveryAbort(F("PICK_GRIP_START_BLOCKED"));
      break;
    case DeliveryStage::PICK_GRIP:
      // Grip callback starts Z HOME_IN after stable D27 + nineteen-degree tightening.
      // Grip completion immediately starts Z return, so usually mode!=IDLE.
      if(!gripRetractionActive && !gripClosing) deliveryAbort(F("PICK_NO_Z_RETRACTION"));
      break;
    case DeliveryStage::PICK_LIFT:
      if(yPos!=sy+15L*HW::YP || !zKnown || zHome() ||
         zPosSteps!=(int32_t)HW::Z_C2_INSERT_MM*zPpm || !gripHolding || !gripContact()) {
        deliveryAbort(F("PICK_LIFT_15_NOT_CONFIRMED"));return;
      }
      deliveryStage=DeliveryStage::PICK_RETRACT;
      gripRetractionActive=true;gripLostSinceMs=0;
      Serial.println(F("PICK_LIFT_15_DONE|START_Z_HOME|SERVO_HOLD"));
      beginZMounted(ZOp::HOME_IN,(uint32_t)zPosSteps+HW::Z_HOME_EXTRA_PULSES);
      if(mode!=Mode::Z_MOUNTED) deliveryAbort(F("PICK_RETRACT_START_BLOCKED"));
      break;
    case DeliveryStage::PICK_RETRACT:
      if(!deliveryConfirmZHome() || !gripHolding || !gripContact()) {
        deliveryAbort(F("PICK_Z_HOME_OR_DUAL_GRIP_NOT_CONFIRMED"));return;
      }
      deliveryStage=DeliveryStage::LIFT_190;
      beginYMove((int32_t)DELIVERY_HEIGHT_MM*HW::YP);
      if(mode!=Mode::Y_MOVING && yPos!=(int32_t)DELIVERY_HEIGHT_MM*HW::YP)
        deliveryAbort(F("DELIVERY_Y190_BLOCKED"));
      break;
    case DeliveryStage::LIFT_190:
      if(yPos!=(int32_t)DELIVERY_HEIGHT_MM*HW::YP) {deliveryAbort(F("Y190_NOT_REACHED"));return;}
      deliveryStage=DeliveryStage::FAR_X;
      deliveryStartXLimit(true);
      break;
    case DeliveryStage::FAR_X:
      if(!xFar()) {deliveryAbort(F("D23_NOT_PRESSED"));return;}
      deliveryStage=DeliveryStage::DROP_LOWER_50;
      Serial.println(F("DELIVERY_D23_CONFIRMED|LOWER_Y_FROM_190_TO_140MM|Z_HOME_REQUIRED"));
      beginYMove((int32_t)DELIVERY_DROP_Y_MM*HW::YP);
      if(mode!=Mode::Y_MOVING) deliveryAbort(F("DROP_Y_LOWER_50_START_BLOCKED"));
      break;
    case DeliveryStage::DROP_LOWER_50:
      if(!xFar() || yPos!=(int32_t)DELIVERY_DROP_Y_MM*HW::YP || !zRetractedForXY()) {
        deliveryAbort(F("DROP_Y_140_NOT_REACHED_OR_D23_LOST"));return;
      }
      deliveryStage=DeliveryStage::DROP_Z;
      beginZMounted(ZOp::C2_OUT,(uint32_t)DELIVERY_INSERT_MM*zPpm);
      if(mode!=Mode::Z_MOUNTED) deliveryAbort(F("DROP_Z100_START_BLOCKED"));
      break;
    case DeliveryStage::DROP_Z:
      if(zPosSteps!=(int32_t)DELIVERY_INSERT_MM*zPpm || !xFar()) {
        deliveryAbort(F("DROP_Z100_NOT_REACHED"));return;
      }
      deliveryStage=DeliveryStage::DROP_Z_LOWER_50;
      Serial.println(F("DELIVERY_Z100_REACHED|Y_DOWN_50_WITH_Z_EXTENDED|140_TO_90MM|CLEARANCE_REQUIRED"));
      beginYMove((int32_t)DELIVERY_Z_EXTENDED_Y_MM*HW::YP);
      if(mode!=Mode::Y_MOVING) deliveryAbort(F("DROP_Z_EXTENDED_Y_DOWN_START_BLOCKED"));
      break;
    case DeliveryStage::DROP_Z_LOWER_50:
      if(!xFar() || yPos!=(int32_t)DELIVERY_Z_EXTENDED_Y_MM*HW::YP ||
         !zKnown || zPosSteps!=(int32_t)DELIVERY_INSERT_MM*zPpm) {
        deliveryAbort(F("DROP_Z_EXTENDED_Y90_MISMATCH"));return;
      }
      deliveryStage=DeliveryStage::DROP_OPEN;
      gripHolding=false;
      beginGripIncremental(5,true);
      break;
    case DeliveryStage::DROP_OPEN:
      if(gripAngle!=5 || gripAnyContact() || yPos!=(int32_t)DELIVERY_Z_EXTENDED_Y_MM*HW::YP) {
        deliveryAbort(F("DROP_OPEN_5_OR_DUAL_RELEASE_OR_Y90_FAILED"));return;
      }
      deliveryStage=DeliveryStage::DROP_Z_RAISE_50;
      Serial.println(F("DELIVERY_GRIP_OPEN|Y_UP_50_WITH_Z_EXTENDED|90_TO_140MM"));
      beginYMove((int32_t)DELIVERY_DROP_Y_MM*HW::YP);
      if(mode!=Mode::Y_MOVING) deliveryAbort(F("DROP_Z_EXTENDED_Y_UP_START_BLOCKED"));
      break;
    case DeliveryStage::DROP_Z_RAISE_50:
      if(!xFar() || yPos!=(int32_t)DELIVERY_DROP_Y_MM*HW::YP ||
         !zKnown || zPosSteps!=(int32_t)DELIVERY_INSERT_MM*zPpm || gripAngle!=5) {
        deliveryAbort(F("DROP_Z_EXTENDED_Y140_RETURN_FAILED"));return;
      }
      deliveryStage=DeliveryStage::DROP_RETRACT;
      beginZMounted(ZOp::HOME_IN,(uint32_t)zPosSteps+HW::Z_HOME_EXTRA_PULSES);
      if(mode!=Mode::Z_MOUNTED) deliveryAbort(F("DROP_Z_HOME_START_BLOCKED"));
      break;
    case DeliveryStage::DROP_RETRACT:
      if(!deliveryConfirmZHome()) {deliveryAbort(F("DROP_Z_HOME_NOT_CONFIRMED"));return;}
      deliveryStage=DeliveryStage::DROP_RAISE_50;
      Serial.println(F("DELIVERY_DROP_Z_HOME|RAISE_Y_FROM_140_TO_190MM_BEFORE_RETURN_X"));
      beginYMove((int32_t)DELIVERY_HEIGHT_MM*HW::YP);
      if(mode!=Mode::Y_MOVING) deliveryAbort(F("DROP_Y_RAISE_50_START_BLOCKED"));
      break;
    case DeliveryStage::DROP_RAISE_50:
      if(!xFar() || yPos!=(int32_t)DELIVERY_HEIGHT_MM*HW::YP || !zRetractedForXY()) {
        deliveryAbort(F("DROP_Y_190_RETURN_NOT_REACHED_OR_D23_LOST"));return;
      }
      deliveryStage=DeliveryStage::RETURN_X;
      deliveryStartXLimit(false);
      break;
    case DeliveryStage::RETURN_X:
      if(!xHome() || xPos!=0) {deliveryAbort(F("X_HOME_D22_NOT_CONFIRMED"));return;}
      deliveryStage=DeliveryStage::RETURN_Y;
      beginYMove(0);
      if(mode!=Mode::Y_MOVING && yPos!=0) deliveryAbort(F("RETURN_Y_START_BLOCKED"));
      break;
    case DeliveryStage::RETURN_Y:
      if(!yBottom() || yPos!=0 || !xHome() || !zHome() || gripAngle!=5) {
        deliveryAbort(F("RETURN_Y_HOME_NOT_CONFIRMED"));return;
      }
      deliveryStage=DeliveryStage::FINISHED;
      saveCheckpoint();
      Serial.println(F("DELIVERY_COMPLETE|X_D22_HOME|Y_D26_HOME|Z_D25_HOME|GRIP_5_DEG"));
      break;
    default:break;
  }
}

char input[64]; uint8_t used=0; bool dropping=false;
void command(char *s) {
  while(*s==' '||*s=='\t') ++s;
  size_t n=strlen(s);
  while(n && (s[n-1]==' '||s[n-1]=='\t')) s[--n]=0;
  for(size_t i=0;i<n;++i) if(s[i]>='a'&&s[i]<='z') s[i]-=32;
  if(!*s) return;
  if(!strcmp(s,"STOP")) {fail(F("OPERATOR_STOP"));return;}
  if(!strcmp(s,"GRIP_STATUS")) {gripStatus();return;}
  if(!strcmp(s,"DELIVERY_STATUS")) {
    Serial.print(F("DELIVERY|STAGE|"));Serial.print((int)deliveryStage);
    Serial.print(F("|ROW|"));Serial.print(rowName(deliveryRow));
    Serial.print(F("|BIN|"));Serial.println((int)deliveryBin+1);
    printPosition();printLimits();gripStatus();return;
  }
  if(!strcmp(s,"HOME_CONFIRM_ALL")) {
    // Operator places all three axes physically on their mechanical HOME switches.
    if(mode!=Mode::IDLE || deliveryActive() || navActive || xFar() ||
       !xHome() || !yBottom() || !zPressedStable() || !d26TestSaved ||
       !yCalibrationApproved || !zCalibrationSaved || zPpm==0 || yNavPendingInspection) {
      Serial.println(F("BLOCKED|HOME_CONFIRM_ALL|NEED_D22_D26_D25_PHYSICALLY_PRESSED_D23_FREE_IDLE_SAVED_CAL"));return;
    }
    delay(150);
    if(!xHome() || !yBottom() || !zHome() || xFar()) {
      Serial.println(F("BLOCKED|HOME_SIGNALS_UNSTABLE"));return;
    }
    // This is an explicit PHYSICAL confirmation, never use EEPROM position as truth.
    xKnown=true;yKnown=true;zKnown=true;zReferenceOnly=true;
    xPos=0;yPos=0;zPosSteps=0;zHomeContactPending=false;
    xAtHomeOperatorConfirmed=true;yAtBottomOperatorConfirmed=true;
    approvedRow=3; // User specifically confirmed mechanical clearance for the installed rows.
    yMoveProfile=YMoveProfile::DELIVERY_32; // Smooth 32mm/s delivery; no 8mm/s verification bypass.
    saveCheckpoint();
    Serial.println(F("HOME_ALL_CONFIRMED|X_D22|Y_D26|Z_D25|ZERO|NO_RECALIBRATION|USER_PHYSICAL_ATTESTATION"));
    printPosition();return;
  }
  if(deliveryActive()) {Serial.println(F("BLOCKED|DELIVERY_RUNNING|ONLY_STOP_STATUS_DELIVERY_STATUS"));return;}
  if(!strcmp(s,"PICK_LIFT_CLEARANCE_OK")) {
    if(mode!=Mode::IDLE || busy() || navActive || deliveryActive()) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    pickupLiftClearanceConfirmed=true;
    Serial.println(F("PICK_LIFT_CLEARANCE_CONFIRMED|ONE_DELIVERY|15MM_UP_WITH_Z_EXTENDED"));return;
  }
  if(!strcmp(s,"GRIP_SWITCH_CHECK")) {
    if(busy() || navActive) {Serial.println(F("BLOCKED|GRIP_SWITCH_CHECK_IDLE_ONLY"));return;}
    uint16_t highs27=0,highs28=0,both=0,changes=0;uint8_t prev=gripContactMask();
    for(uint16_t i=0;i<500;++i) {
      const uint8_t v=gripContactMask();
      if (v & 1) { ++highs27; }
      if (v & 2) { ++highs28; }
      if (v == 3) { ++both; }
      if (v != prev) { ++changes; }
      prev = v;
      delay(1);
    }
    Serial.print(F("GRIP_SWITCH_CHECK|D27_HIGH|"));Serial.print(highs27);
    Serial.print(F("|D28_HIGH|"));Serial.print(highs28);
    Serial.print(F("|BOTH_HIGH|"));Serial.print(both);
    Serial.print(F("|SAMPLES|500|TRANSITIONS|"));Serial.println(changes);return;
  }
  if(!strcmp(s,"GRIP_D27_PRESSED_OK") || !strcmp(s,"GRIP_D28_PRESSED_OK")) {
    if(busy() || navActive || gripHolding) {Serial.println(F("BLOCKED|GRIP_TEST_IDLE_ONLY"));return;}
    const uint8_t expected=!strcmp(s,"GRIP_D27_PRESSED_OK")?1:2;
    clearGripD27SavedVerification();gripPressedVerified=false;gripReleasedVerified=false;
    for(uint16_t i=0;i<350;++i) {
      if(gripContactMask()!=expected) {
        gripIndependentVerifiedMask=0;
        Serial.println(F("GRIP_INDEPENDENT_TEST_FAIL|PRESS_ONLY_REQUESTED_SWITCH"));return;
      }
      delay(1);
    }
    gripIndependentVerifiedMask|=expected;
    Serial.print(F("GRIP_INDEPENDENT_TEST_OK|MASK|"));Serial.println(gripIndependentVerifiedMask);return;
  }
  if(!strcmp(s,"GRIP_PRESSED_OK")) {
    if(busy() || navActive || gripHolding || gripIndependentVerifiedMask!=3) {
      Serial.println(F("BLOCKED|TEST_D27_AND_D28_SEPARATELY_FIRST"));return;
    }
    clearGripD27SavedVerification();gripPressedVerified=false;gripReleasedVerified=false;
    for(uint16_t i=0;i<350;++i) {
      if(!gripContact()) {Serial.println(F("GRIP_PRESSED_FAIL|BOTH_HIGH_REQUIRED"));return;}
      delay(1);
    }
    gripPressedVerified=true;
    Serial.println(F("GRIP_BOTH_PRESSED_STABLE_350MS|RELEASE_BOTH_AND_SEND_GRIP_RELEASED_OK"));return;
  }
  if(!strcmp(s,"GRIP_RELEASED_OK")) {
    if(busy() || navActive || gripHolding || !gripPressedVerified || gripIndependentVerifiedMask!=3) {
      Serial.println(F("BLOCKED|GRIP_RELEASED_VERIFY_NEEDS_BOTH_PRESSED_TEST"));return;
    }
    for(uint16_t i=0;i<350;++i) {
      if(gripAnyContact()) {gripReleasedVerified=false;clearGripD27SavedVerification();Serial.println(F("GRIP_RELEASE_FAIL|BOTH_LOW_REQUIRED"));return;}
      delay(1);
    }
    gripReleasedVerified=true;saveGripD27Verification();
    Serial.println(F("GRIP_BOTH_RELEASED_STABLE_350MS|SAVED_EEPROM|NO_RETEST_ON_UNCHANGED_WIRING"));return;
  }
  // One-shot approval for every manual jog below 20 degrees; 1-degree steps below 10 degrees.
  // This does NOT bypass the hardware's mechanical end stops. Never use on a loaded gripper.
  if(!strcmp(s,"GRIP_LOW_RANGE_ARM")) {
    if(mode!=Mode::IDLE || navActive || gripClosing || gripOpening || gripHolding ||
       gripArmed || !zRetractedForXY() || !gripServo.attached() || gripAnyContact() ||
       gripAngle>20 || gripAngle>160) {
      Serial.println(F("BLOCKED|GRIP_LOW_RANGE_ARM_REQUIRES_IDLE_ATTACHED_BOTH_LOW_ANGLE_0_TO_20"));return;
    }
    gripLowRangeArmed=true;gripLowRangeArmedAtMs=millis();
    Serial.println(F("GRIP_LOW_RANGE_ARMED|ONE_JOG_ONLY|15S|MIN_0|STEP_1_DEG_BELOW_10|STOP_IF_MECHANICAL_RESISTANCE"));return;
  }
  // Explicit servo first-attach position selected by operator. Attaching a servo
  // at either angle can IMMEDIATELY jump there; verify free mechanical travel first.
  // This is not a persistent opening calibration and no motion occurs at boot.
  if(!strcmp(s,"GRIP_ATTACH_20") || !strcmp(s,"GRIP_ATTACH_90")) {
    if(mode!=Mode::IDLE || navActive || gripClosing || gripOpening || gripHolding || gripArmed || !zRetractedForXY() || gripAnyContact()) {
      Serial.println(F("BLOCKED|ATTACH_REQUIRES_IDLE_Z_HOME_BOTH_LOW_EMPTY_GRIPPER"));return;
    }
    const uint8_t target=!strcmp(s,"GRIP_ATTACH_20")?20:90;
    gripLowRangeArmed=false;
    gripWrite(target);gripOpenTested=false;
    Serial.print(F("GRIP_ATTACHED|ANGLE|"));Serial.print(target);
    Serial.println(F("|CHECK_FIRST_ATTACH_JUMP|NO_OBJECTS|NOW_JOG_2_DEGREES"));return;
  }
  if(!strcmp(s,"GRIP_JOG_PLUS") || !strcmp(s,"GRIP_JOG_MINUS")) {
    if(mode!=Mode::IDLE || navActive || gripClosing || gripOpening || gripHolding || gripArmed ||
       !zRetractedForXY() || !gripServo.attached() || gripAnyContact()) {
      Serial.println(F("BLOCKED|JOG_REQUIRES_IDLE_Z_HOME_ATTACHED_BOTH_LOW_NO_OBJECT"));return;
    }
    const int8_t dir=!strcmp(s,"GRIP_JOG_PLUS")?1:-1;
    // Under 10 degrees use 1-degree supervised increments for fine adjustment.
    const uint8_t step=(gripAngle<=10 && dir<0) || (gripAngle<10 && dir>0) ? 1 : GRIP_JOG_DEGREES;
    const int next=(int)gripAngle+dir*step;
    if(next<0 || next>160) {Serial.println(F("BLOCKED|GRIP_JOG_HARD_RANGE_0_160"));return;}
    if(next<20) {
      if(!gripLowRangeArmed || (uint32_t)(millis()-gripLowRangeArmedAtMs)>15000UL) {
        gripLowRangeArmed=false;
        Serial.println(F("BLOCKED|BELOW_20_REQUIRES_GRIP_LOW_RANGE_ARM_EACH_JOG"));return;
      }
    }
    gripLowRangeArmed=false;
    gripOpenTested=false;gripArmed=false;
    beginGripIncremental((uint8_t)next,false);return;
  }
  if(!strcmp(s,"GRIP_SET_CLOSE_LIMIT_HERE")) {
    Serial.println(F("GRIP_NO_CLOSE_ANGLE_TO_SAVE|D27_D28_CONTROL_STOP|NO_FIXED_BOTTLE_CLOSE_ANGLE"));return;
  }
  if(!strcmp(s,"GRIP_SET_OPEN_HERE")) {
    if(mode!=Mode::IDLE || navActive || gripClosing || gripOpening || gripHolding || gripArmed ||
       !gripServo.attached() || !zRetractedForXY() || gripAnyContact()) {
      Serial.println(F("BLOCKED|LEARN_REQUIRES_STATIONARY_EMPTY_GRIPPER_BOTH_LOW_Z_HOME"));return;
    }
    if(gripAngle>20) {Serial.println(F("BLOCKED|OPEN_SAVE_ALLOWED_0_TO_20_ONLY"));return;}
    gripOpenAngle=gripAngle;gripOpenLearned=true;saveGripOpen();
    gripOpenTested=false; // changing open angle does not invalidate D27 electrical test
    Serial.println(F("GRIP_OPEN_SAVED_EEPROM|CLOSING_WILL_STOP_ON_BOTH_NOT_SAVED_ANGLE|RETEST_SWITCHES"));gripStatus();return;
  }
  // Backward compatible angle setting: close angles are retired; only open may be set.
  if(!strncmp(s,"GRIP_OPEN_ANGLE_",16) || !strncmp(s,"GRIP_CLOSE_ANGLE_",17)) {
    const bool open=s[5]=='O';const char* value=s+(open?16:17);
    char* tail=nullptr;long a=strtol(value,&tail,10);
    if(mode!=Mode::IDLE || navActive || gripClosing || gripOpening || gripHolding || gripArmed ||
       !tail || *tail || !open || a<0 || a>20) {
      Serial.println(F("BLOCKED|GRIP_ANGLE_RANGE_20_TO_160_IDLE_ONLY"));return;
    }
    gripOpenAngle=(uint8_t)a;gripOpenLearned=true;saveGripOpen();
    gripOpenTested=false; // electrical D27 verification still valid if wiring unchanged
    Serial.println(F("GRIP_ANGLE_SET|NO_SERVO_MOVEMENT|RETEST_OPEN_AND_SWITCH"));gripStatus();return;
  }
  if(!strcmp(s,"GRIP_TEST_OPEN") || !strcmp(s,"GRIP_OPEN")) {
    if(mode!=Mode::IDLE || navActive || gripClosing || gripOpening || gripHolding || gripArmed ||
       !zRetractedForXY() || !gripServo.attached() || !gripOpenLearned) {
      Serial.println(F("BLOCKED|GRIP_OPEN_REQUIRES_LEARNED_ANGLE_ATTACHED_SERVO_IDLE_Z_HOME_EMPTY"));return;
    }
    gripOpenTested=false;
    beginGripIncremental(gripOpenAngle,true);return;
  }
  if(!strcmp(s,"GRIP_TEST_CLOSE") || !strcmp(s,"GRIP_CLOSE_AUTO")) {
    if(mode!=Mode::IDLE || navActive || gripClosing || gripOpening || gripHolding || gripArmed ||
       !zRetractedForXY()) {
      Serial.println(F("BLOCKED|GRIP_TEST_CLOSE_REQUIRES_IDLE_Z_HOME_EMPTY_OR_SAFE_TEST_LOAD"));return;
    }
    // Fail closed if the switch is already HIGH (contact OR open NC wire).
    // Check it is released steadily before starting any supervised motion.
    for(uint16_t i=0;i<100;++i) {
      if(gripAnyContact()) {Serial.println(F("GRIP_BLOCKED|BOTH_NOT_RELEASED_STABLE|NO_TEST_MOTION"));return;}
      delay(1);
    }
    startGripClosing(false);return;
  }
  if(!strcmp(s,"GRIP_AUTO_ARM")) {
    if(busy() || navActive || !gripAnglesReady() || !gripOpenTested ||
       !gripPressedVerified || !gripReleasedVerified || gripAngle!=gripOpenAngle ||
       gripAnyContact() || gripHolding || !zRetractedForXY()) {
      Serial.println(F("BLOCKED|GRIP_ARM_NEEDS_SAVED_OPEN_TESTED_DUAL_PRESS_RELEASE_Z_HOME"));return;
    }
    gripArmed=true;gripArmedMs=millis();
    Serial.println(F("GRIP_AUTO_ARMED|180S|NEXT_Z_INSERT_ENABLE_THEN_TEST_BIN|D27_D28_STABLE_300MS"));return;
  }
  if(!strcmp(s,"GRIP_AUTO_DISABLE")) {
    if(gripClosing || gripOpening || gripRetractionActive) {
      Serial.println(F("BLOCKED|ACTIVE_GRIP|USE_STOP_OR_ESTOP"));return;
    }
    gripArmed=false;gripAutoRequested=false;
    Serial.println(F("GRIP_AUTO_DISABLED"));return;
  }
  // V87 diagnostic: abandon an unfinished Z calibration WITHOUT MOVEMENT.
  // Z remains unknown until the carriage genuinely presses D25 again.
  if(!strcmp(s,"Z_CAL_ABORT")) {
    if(mode!=Mode::IDLE || navActive) {
      Serial.println(F("BLOCKED|Z_CAL_ABORT_REQUIRES_IDLE|USE_PHYSICAL_ESTOP_IF_MOVING"));return;
    }
    zCalPending=false;zMountedArmed=false;zCalTotal=0;zCalReleased=false;
    zKnown=false;zReferenceOnly=false;zPosSteps=0;
    loadZCalibration(); // abort does not erase the previously measured EEPROM value
    zC2Enabled=false;zC2Sequence=false;zHomeContactPending=false;
    Serial.println(F("Z_CAL_ABORTED|NO_MOTION|Z_UNKNOWN|PHYSICALLY_REHOME_BEFORE_NEW_CAL"));
    printPosition();return;
  }
  if(!strcmp(s,"Z_CAL_SAVED")) {printZSavedCalibration();return;}
  if(!strcmp(s,"Z_CAL_DIAG")) {
    Serial.print(F("Z_CAL_DIAG|TOTAL_COMMANDED_PULSES|"));Serial.print(zCalTotal);
    Serial.print(F("|PENDING|"));Serial.print(zCalPending?F("YES"):F("NO"));
    Serial.print(F("|D25|"));Serial.print(zHome()?F("HIGH"):F("LOW"));
    Serial.print(F("|HIGH_GLITCHES_IGNORED|"));Serial.println(zIgnoredGlitches);
    Serial.println(F("NO_SHAFT_ENCODER|COMMANDED_PULSES_DO_NOT_PROVE_ACTUAL_MOTION"));return;
  }
  // While awaiting calibration measurement or inspection, forbid unrelated motion.
  if(zCalPending && strcmp(s,"Z_CAL_SAVED") && strcmp(s,"Z_CAL_ABORT") && strcmp(s,"Z_CAL_DIAG") && strcmp(s,"Z_CAL_ARM") && strcmp(s,"Z_CAL_OUT_100") && strcmp(s,"Z_CAL_OUT_500") &&
     strncmp(s,"Z_CAL_TENTHS_",13) && strcmp(s,"LIMITS") && strcmp(s,"OPTO_CHECK") &&
     strcmp(s,"Z_FILTER_STATUS") && strcmp(s,"Z_SWITCH_CHECK") && strcmp(s,"Z_D25_RAW") &&
     strcmp(s,"POSITION") && strcmp(s,"STATUS") && strcmp(s,"POS") &&
     strcmp(s,"Z_CAL_PROFILE_STATUS")) {
    Serial.println(F("BLOCKED|Z_CAL_PENDING|COMPLETE_MEASUREMENT_OR_STOP"));return;
  }
  if(!strcmp(s,"XY_HOME_ARM")) {armXYHome();return;}
  if(!strcmp(s,"XY_HOME_START")) {startXYHome();return;}
  if(!strcmp(s,"XY_HOME_CONFIRM_Y")) {confirmXYHomeY();return;}
  if(!strcmp(s,"Z_CAL_ARM")) {
    if(mode!=Mode::IDLE || navActive || !xKnown || !yKnown || yPos!=0 ||
       !yBottom() || xFar() || (!zReferenceOnly && !zCalPending) || !zPressedStable() || (zCalPending && (zCalReleased || zCalTotal>=HW::Z_CAL_MAX_PULSES))) {
      Serial.println(F("BLOCKED|Z_CAL_ARM_REQUIRES_XY_KNOWN_Y_D_Z_HOME_PRESSED|NO_MOTION"));return;
    }
    zMountedArmed=true;zArmAtMs=millis();
    Serial.println(F("Z_CAL_ARMED|30S|FIRST_TRY_Z_CAL_OUT_100|500_ONLY_AFTER_SMOOTH_REAL_MOTION|ESTOP"));return;
  }
  if(!strcmp(s,"Z_CAL_PROFILE_STATUS")) {printZCalProfile();return;}
  if(!strcmp(s,"Z_CAL_PROFILE_GENTLE") || !strcmp(s,"Z_CAL_PROFILE_ALT")) {
    if(mode!=Mode::IDLE || navActive || zCalPending || zMountedArmed) {
      Serial.println(F("BLOCKED|Z_PROFILE_CHANGE_ONLY_IDLE_BEFORE_CALIBRATION"));return;
    }
    zCalProfile=!strcmp(s,"Z_CAL_PROFILE_GENTLE")?ZCalProfile::GENTLE:ZCalProfile::ALTERNATE;
    printZCalProfile();return;
  }
  if(!strcmp(s,"Z_CAL_OUT_100") || !strcmp(s,"Z_CAL_OUT_500")) {
    if(!zMountedArmed || (uint32_t)(millis()-zArmAtMs)>30000UL) {
      Serial.println(F("BLOCKED|Z_CAL_ARM_FIRST"));return;
    }
    const uint16_t pulses=!strcmp(s,"Z_CAL_OUT_100")?HW::Z_CAL_SMALL_BATCH_PULSES:HW::Z_CAL_PULSES;
    if(pulses==HW::Z_CAL_PULSES && zIgnoredGlitches>0) {
      zMountedArmed=false;
      Serial.println(F("BLOCKED|Z_500_D25_TRANSIENT_SEEN|INSPECT_LIMIT_WIRING_AND_MOTOR|NO_MOTION"));return;
    }
    zMountedArmed=false;
    beginZMounted(ZOp::CAL_OUT,pulses);return;
  }
  if(!strncmp(s,"Z_CAL_TENTHS_",13)) {
    char *end=nullptr;
    long tenths=strtol(s+13,&end,10);
    if(mode!=Mode::IDLE || navActive || !zCalPending || zHome() || !end || *end ||
       tenths<1 || tenths>1000 || zCalTotal==0 || !zCalReleased) {
      Serial.println(F("BLOCKED|Z_CAL_TENTHS_N|MEASURE_TOTAL_PULSES_IN_TENTHS_OF_MM|1_TO_1000"));return;
    }
    for(uint8_t i=0;i<80;++i) {if(zHome()) {Serial.println(F("BLOCKED|D25_NOT_STABLY_RELEASED"));return;} delay(1);}
    const uint32_t ppm=(10UL*zCalTotal+tenths/2)/(uint32_t)tenths;
    if(ppm<10 || ppm>2000) {
      Serial.println(F("BLOCKED|Z_PPM_OUTSIDE_10_TO_2000"));return;
    }
    zPpm=(uint16_t)ppm;zKnown=true;zPosSteps=zCalTotal;
    zCalPending=false;zMountedArmed=false;
    saveZCalibration(zPpm);
    Serial.print(F("Z_CAL_MEASURED|PPM|"));Serial.print(zPpm);
    Serial.println(F("|EEPROM_SAVED|NEXT_Z_HOME_ARM_THEN_Z_HOME_START|NEEDS_REAL_LIMIT"));printPosition();return;
  }
  if(!strcmp(s,"Z_HOME_ARM")) {
    if(mode!=Mode::IDLE || navActive || !zKnown || !zPpm || zHome() ||
       zPosSteps<=0 || xFar()) {
      Serial.println(F("BLOCKED|Z_HOME_ARM_REQUIRES_KNOWN_Z_OUTSIDE_D25_IDLE"));return;
    }
    zHomeArmed=true;zArmAtMs=millis();
    Serial.println(F("Z_HOME_ARMED|30S|SLOW_RETURN_TO_D25|CHECK_REAR_CLEARANCE|ESTOP"));return;
  }
  if(!strcmp(s,"Z_HOME_START")) {
    if(!zHomeArmed || (uint32_t)(millis()-zArmAtMs)>30000UL ||
       mode!=Mode::IDLE || !zKnown || zHome() || xFar()) {
      zHomeArmed=false;Serial.println(F("BLOCKED|Z_HOME_ARM_REQUIRED_AND_D25_RELEASED"));return;
    }
    zHomeArmed=false;
    beginZMounted(ZOp::HOME_IN,(uint32_t)zPosSteps+HW::Z_HOME_EXTRA_PULSES);return;
  }
  if(!strcmp(s,"Z_C2_ENABLE") || !strcmp(s,"Z_INSERT_ENABLE")) {
    if(mode!=Mode::IDLE || navActive || !xKnown || !yKnown || !zKnown ||
       zPosSteps!=0 || !zPressedStable() || !zPpm || xFar() || zIgnoredGlitches!=0 ||
       (uint32_t)HW::Z_C2_INSERT_MM*zPpm*12000UL/1000UL > HW::Z_MOUNTED_TIMEOUT_MS) {
      Serial.println(F("BLOCKED|Z_C2_ENABLE_NEEDS_XYZ_REFERENCED_Z_CAL_AND_D25_REAL_PRESSED"));return;
    }
    zC2Enabled=true;zC2EnableMs=millis();
    Serial.println(F("Z_INSERT_ENABLE_OK|120S|NEXT_TEST_BIN_X_THEN_Y_THEN_Z_75MM|ONE_SHOT|CLEARANCE_75MM_PLUS_MARGIN|ESTOP"));return;
  }
  if(!strcmp(s,"Z_C2_DISABLE") || !strcmp(s,"Z_INSERT_DISABLE")) {zC2Enabled=false;zC2Sequence=false;Serial.println(F("Z_INSERT_DISABLED"));return;}
  if(!strcmp(s,"Z_TEST_ARM")) {armZTest();return;}
  if(!strcmp(s,"Z_TEST_200_OK")) {
    if(mode!=Mode::IDLE || !zTest200AwaitInspection) {
      Serial.println(F("BLOCKED|Z_TEST_200_OK_REQUIRES_FINISHED_200_AND_PHYSICAL_INSPECTION"));return;
    }
    zTest200AwaitInspection=false;zTest200Observed=true;
    Serial.println(F("Z_TEST_200_OPERATOR_CONFIRMED|400_PULSES_OPTION_UNLOCKED|NO_Z_POSITION_ASSUMED"));return;
  }
  if(!strcmp(s,"Z_TEST_FWD_200")) {startZTest(true,HW::Z_TEST_FIRST_PULSES);return;}
  if(!strcmp(s,"Z_TEST_REV_200")) {startZTest(false,HW::Z_TEST_FIRST_PULSES);return;}
  if(!strcmp(s,"Z_TEST_FWD_400")) {startZTest(true,HW::Z_TEST_SECOND_PULSES);return;}
  if(!strcmp(s,"Z_TEST_REV_400")) {startZTest(false,HW::Z_TEST_SECOND_PULSES);return;}
  if(!strcmp(s,"Z_TEST_STATUS")) {
    Serial.print(F("Z_TEST|ARMED|"));Serial.print(zTestArmed?F("YES"):F("NO"));
    Serial.print(F("|200_OBSERVED|"));Serial.print(zTest200Observed?F("YES"):F("NO"));
    Serial.println(F("|Z_POSITION_UNKNOWN|NOT_HOMED|NO_LIMITS"));return;
  }
  if(!strcmp(s,"LIMITS")) {printLimits();gripStatus();return;}
  if(!strcmp(s,"OPTO_CHECK")) {
    if(mode!=Mode::IDLE || navActive) {
      Serial.println(F("BLOCKED|OPTO_CHECK_IDLE_ONLY|NO_MOTION"));return;
    }
    // Read-only diagnostic, approximately one second; no motion commands.
    const uint8_t pins[4]={HW::X_HOME,HW::X_FAR,HW::Y_BOTTOM,HW::Z_HOME};
    uint16_t highs[4]={0}, changes[4]={0};
    bool last[4];
    for(uint8_t j=0;j<4;++j) last[j]=digitalRead(pins[j])==HIGH;
    for(uint16_t i=0;i<1000U;++i) {
      for(uint8_t j=0;j<4;++j) {
        const bool v=digitalRead(pins[j])==HIGH;
        if(v) ++highs[j];
        if(v!=last[j]) ++changes[j];
        last[j]=v;
      }
      delay(1);
    }
    for(uint8_t j=0;j<4;++j) {
      Serial.print(F("OPTO_CHECK|PIN|"));Serial.print(pins[j]);
      Serial.print(F("|HIGH_SAMPLES|"));Serial.print(highs[j]);
      Serial.print(F("|LOW_SAMPLES|"));Serial.print(1000U-highs[j]);
      Serial.print(F("|TRANSITIONS|"));Serial.println(changes[j]);
    }
    Serial.println(F("OPTO_CHECK_DONE|NO_MOTION|VERIFY_PHYSICAL_SWITCH_STATE"));return;
  }
  if(!strcmp(s,"Z_FILTER_STATUS")) {
    Serial.print(F("Z_FILTER|PIN|25|HIGH_CONFIRM_MS|150|LOW_RECOVER_MS|80|MAX_UNSTABLE_MS|2500|IGNORED_GLITCHES|"));
    Serial.println(zIgnoredGlitches);return;
  }
  if(!strcmp(s,"Z_SWITCH_CHECK")) {
    if(mode!=Mode::IDLE || navActive) {
      Serial.println(F("BLOCKED|Z_SWITCH_CHECK_IDLE_ONLY|NO_MOTION"));return;
    }
    // No motion: sample D25 for approximately 1 second. This is a
    // diagnostic, not a substitute for the immediate raw limits in motion.
    uint16_t highs=0,lows=0,changes=0;
    bool last=zHome();
    for(uint16_t i=0;i<1000U;++i) {
      const bool v=zHome();
      if(v) ++highs; else ++lows;
      if(v!=last) ++changes;
      last=v;
      delay(1);
    }
    Serial.print(F("Z_SWITCH_CHECK|PIN|25|HIGH_SAMPLES|"));Serial.print(highs);
    Serial.print(F("|LOW_SAMPLES|"));Serial.print(lows);
    Serial.print(F("|TRANSITIONS|"));Serial.print(changes);
    Serial.println(F("|NO_MOTION|REJECT_UNSTABLE_SIGNAL"));return;
  }
  if(!strcmp(s,"Z_D25_RAW")) {
    Serial.println(zHome()?F("Z_D25_RAW|HIGH_1|PRESSED_OR_WIRE"):F("Z_D25_RAW|LOW_0|RELEASED"));return;
  }
  if(!strcmp(s,"Z_LIMIT_TEST")) {
    if(busy()||mode==Mode::FAULT||navActive) {Serial.println(F("BLOCKED|Z_LIMIT_TEST_IDLE_ONLY"));return;}
    Serial.println(zHome()?F("Z_LIMIT_TEST|D25_HIGH|PRESSED_OR_WIRE|CHECK_PHYSICAL_CONTACT"):
                           F("Z_LIMIT_TEST|D25_LOW|RELEASED"));return;
  }
  if(!strcmp(s,"Z_AT_HOME")) {
    if(mode!=Mode::IDLE || navActive || xFar() || !zPressedStable()) {
      Serial.println(F("BLOCKED|Z_AT_HOME_REQUIRES_IDLE_STABLE_D25_HIGH_150MS_AND_VISUAL_PHYSICAL_CONFIRM"));return;
    }
    // Operator must visually verify carriage is physically depressing D25.
    // This is NOT an automatic or encoder-based homing operation.
    zReferenceOnly=true;
    if(zPpm>0 && zCalibrationSaved) {
      zKnown=true;zPosSteps=0;zHomeContactPending=false;
    }
    Serial.println(F("Z_ZERO_CONFIRMED_BY_OPERATOR|D25|0MM|SAVED_Z_CAL_ACTIVE_IF_VALID"));
    printPosition();return;
  }
  if(!strcmp(s,"Z_ZERO_CLEAR")) {
    if(busy() || mode==Mode::FAULT) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    zReferenceOnly=false;zKnown=false;zCalPending=false;zC2Enabled=false;
    Serial.println(F("Z_ZERO_CLEARED|UNKNOWN"));return;
  }
  if(!strcmp(s,"SAVED_POSITION")) {printSavedPosition();return;}
  if(!strcmp(s,"RESTORE_POSITION_UNMOVED")) {restorePositionUnmoved();return;}
  if(!strcmp(s,"CLEAR_SAVED_POSITION")) {
    if(busy()||mode==Mode::FAULT) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    invalidateCheckpoint();Serial.println(F("SAVED_POSITION_CLEARED"));return;
  }
  if(!strcmp(s,"CENTERS")) {printXCenters();return;}
  if(!strcmp(s,"Y_ROWS")) {printYRows();return;}
  if(!strcmp(s,"POSITION")||!strcmp(s,"POS")||!strcmp(s,"STATUS")||
     !strcmp(s,"Y_STATUS")||!strcmp(s,"Z_STATUS")||!strcmp(s,"X_STATUS")) {
    printPosition();printLimits();gripStatus();speedStatus();printSavedPosition();
    Serial.println(F("Z_V91|Z_CAL_ABORT|Z_CAL_DIAG|Z_CAL_SAVED|Z_SWITCH_CHECK|Z_FILTER_STATUS|Z_CAL_ARM|Z_CAL_OUT_100|Z_CAL_OUT_500|Z_CAL_PROFILE_STATUS|Z_CAL_PROFILE_GENTLE|Z_CAL_PROFILE_ALT|Z_CAL_TENTHS_N|Z_HOME_ARM|Z_HOME_START|Z_AT_HOME|Z_INSERT_ENABLE|Z_INSERT_DISABLE|TEST_A1..D4"));
    Serial.print(F("Z_CAL|PPM_EEPROM|"));Serial.print(zPpm);
    Serial.print(F("|KNOWN|"));Serial.print(zKnown?F("YES"):F("NO"));
    Serial.print(F("|C2_ENABLED|"));Serial.println(zC2Enabled?F("YES"):F("NO"));
    Serial.print(F("STATE|"));Serial.println(mode==Mode::IDLE?F("IDLE"):mode==Mode::FAULT?F("FAULT"):F("MOVING"));
    Serial.print(F("D26_TEST_SAVED|"));Serial.println(d26TestSaved?F("YES"):F("NO"));
    Serial.print(F("Y_125_VERIFIED|"));Serial.println(yCalibrationApproved?F("YES"):F("NO"));
    Serial.print(F("MAX_APPROVED_ROW|"));Serial.println(rowName(approvedRow));
    Serial.print(F("Y_DIAG_ATTEMPTED_STEPS|"));Serial.println(yDiagPulses);
    Serial.print(F("Y_DIAG_AWAIT_INSPECTION|"));Serial.println(yDiagAwaitOperator?F("YES"):F("NO"));
    Serial.print(F("Y_RECOVERY_NEEDS_PHYSICAL_CONFIRM|"));
    Serial.println(yRecoveryNeedsPhysicalConfirm?F("YES"):F("NO"));
    Serial.print(F("Y_RECOVERY_SESSION_PULSES|"));Serial.print(yRecoverSessionPulses);
    Serial.println(F("|CAP|250|RECHECK_PHYSICAL_CLEARANCE_EACH_BATCH"));
    Serial.print(F("X_D22_HOME_TRANSIENT_HIGH_COUNT|"));Serial.println(xHomeTransientCount);
    Serial.print(F("Y_DOWN_D26_TRANSIENTS_THIS_MOVE|"));Serial.println(yDownD26TransientCount);
    yProfileStatus();
    Serial.print(F("Y_NAV|VERIFIED_TO|"));Serial.print(yNavVerifiedMax);
    Serial.print(F("MM_S|INSPECTION_PENDING|"));Serial.println(yNavPendingInspection?F("YES"):F("NO"));
    Serial.print(F("Y_C_STAGE|POSITION_MM|"));
    if(yKnown) printMm(yPos,HW::YP); else Serial.print(F("UNKNOWN"));
    Serial.print(F("|ARMED|")); Serial.println(yCStageArmed?F("YES"):F("NO"));
    Serial.print(F("Y_DOWN_SPEED|"));
    Serial.print(yDownSpeed==YDownSpeed::MATCH_X_28?28:yDownSpeed==YDownSpeed::MEDIUM_8?8:4);
    Serial.print(F("MM_S|FOUR_VERIFIED|"));Serial.print(yDownFourVerified?F("YES"):F("NO"));
    Serial.print(F("|EIGHT_VERIFIED|"));Serial.println(yDownEightVerified?F("YES"):F("NO"));
    Serial.print(F("Y_DOWN_PRECHECK_NOISE_EVER|"));
    Serial.println(yDownPrecheckNoiseEver?F("YES|DO_NOT_ESCALATE_SPEED"):F("NO"));
    Serial.print(F("Y_DOWN_SESSION_PULSES|"));Serial.print(yManualDownTotal);
    Serial.println(F("|MAX_6625|Y_UNKNOWN_UNTIL_PHYSICAL_D26_CONFIRMED"));
    Serial.print(F("Y_CAL_1CM_BATCH_PROGRESS|"));Serial.print(yCalStepsDone);
    Serial.print(F("|OF|1250|PENDING_CONFIRM|"));
    Serial.println(yCalBatchPending?F("YES"):F("NO"));
    return;
  }
  if(!strcmp(s,"HELP")) {
    Serial.println(F("V117_GRIP|GRIP_STATUS|GRIP_SWITCH_CHECK|GRIP_ATTACH_20|GRIP_ATTACH_90|GRIP_JOG_PLUS|GRIP_JOG_MINUS|GRIP_LOW_RANGE_ARM|GRIP_SET_OPEN_HERE|GRIP_CLOSE_AUTO|GRIP_TEST_OPEN|GRIP_TEST_CLOSE|GRIP_D27_PRESSED_OK|GRIP_D28_PRESSED_OK|GRIP_PRESSED_OK|GRIP_RELEASED_OK|GRIP_AUTO_ARM|GRIP_AUTO_DISABLE"));
    Serial.println(F("V110_DELIVERY|HOME_CONFIRM_ALL|TEST_A1_TO_D4|DELIVERY_STATUS|STOP|GRIP_BOOT_5"));
    Serial.println(F("OPTO_DIAGNOSTICS|OPTO_CHECK|LIMITS|INTERNAL_PULLUP|NO_FSR"));
    Serial.println(F("V91_MOUNTED_Z|Z_CAL_ABORT|Z_CAL_DIAG|Z_CAL_SAVED|Z_CAL_ARM|Z_CAL_OUT_100|Z_CAL_OUT_500|Z_CAL_PROFILE_STATUS|Z_CAL_PROFILE_GENTLE|Z_CAL_PROFILE_ALT|Z_CAL_TENTHS_N|Z_HOME_ARM|Z_HOME_START|Z_AT_HOME|Z_INSERT_ENABLE|Z_INSERT_DISABLE|TEST_A1..D4"));
    Serial.println(F("Z_D25|Z_D25_RAW|Z_SWITCH_CHECK|Z_FILTER_STATUS|Z_LIMIT_TEST|Z_AT_HOME|Z_ZERO_CLEAR|BENCH_TEST_ONLY_ON_ISOLATED_MOTOR"));
    Serial.println(F("COMMANDS|CENTERS|Y_ROWS|POSITION|LIMITS|SAVED_POSITION|RESTORE_POSITION_UNMOVED|CLEAR_SAVED_POSITION|Y_AT_D|X_AT_HOME|HOME_X|TEST_D1..D4|TEST_C1..C4|TEST_B1..B4|TEST_A1..A4|Y_RETURN_D|C_TRAVEL_OK|B_TRAVEL_OK|A_TRAVEL_OK"));
    Serial.println(F("Y_GENTLE_DIAG|Y_TEST_UP_250|Y_CONFIRM_MOVING_UP|Y_DIAG_CANCEL_AT_D|Y_TEST_TO_50MM|Y_TEST_RETURN_D"));
    Serial.println(F("Y_RECOVERY|Y_RECOVERY_CLEARANCE_OK|Y_RECOVER_D26_AUTO|Y_RECOVER_D26_50|Y_CONFIRM_D26_PHYSICAL|NO_EIGHT_CONTACT_LIMIT|250_PULSE_SESSION_CAP"));
    Serial.println(F("V61_Y_CAL_10|1CM_TOTAL|250_STEPS_PER_BATCH|NEXT_Y_CAL_NEXT_250_ONLY_IF_SMOOTH|Y_CAL_ABORT|1250_TOTAL|NO_MIDMOVE_D26|OTHER_MODES_UNCHANGED"));
    Serial.println(F("V67_C_UP|Y_C_ARM_5CM|Y_C_UP_5CM|THREE_STAGES_50_100_140MM|OPTIONAL_DIAGNOSTIC"));
    Serial.println(F("V74_Y_NAV|Y_NAV_8|Y_NAV_16|Y_NAV_32|Y_NAV_INSPECT_OK|Y_NAV_INSPECT_FAIL|Y_NAV_STATUS|SPEED_LADDER|RAMPED_NAVIGATION"));
    Serial.println(F("V76_SUPERVISED_HOMING|XY_HOME_ARM|XY_HOME_START|XY_HOME_CONFIRM_Y|Y_FIRST_THEN_X|NO_AUTOMOTION_ON_FAULT"));
    Serial.println(F("V73_Y_BENCH|Y_32_BENCH_ARM|Y_32_BENCH_UP_20MM|SEPARATE_FROM_NAVIGATION"));
    Serial.println(F("V116_DELIVERY_Y|32MM_S|NAV_8MM_S|START_2MM_S|RAMP_40MM|FIRST_TEST_NEEDS_INSPECTION"));
    Serial.println(F("V76_Y_DOWN_D26|RAW_HIGH_PAUSE_NO_PULSES|HIGH_60MS_STABLE_FAULT_IF_EARLY|LOW_80MS_RESUME|NO_ARBITRARY_TRANSIENT_COUNT_FAULT|TIME_LIMITS_RETAINED"));
    Serial.println(F("V65_X_D22_HOME|RAW_HIGH_PAUSE|HIGH_STABLE_60MS_PLUS_HOLD_2500MS|LOW_STABLE_80MS_RESUME|VERIFY_MAX_2500MS"));
    Serial.println(F("V64_D26|WAIT_LOW_80MS_BEFORE_BATCH_MAX_1800MS|RAW_HIGH_PAUSES_STEP|STABLE_HIGH_60MS_STOP|STABLE_LOW_80MS_RESUME|MAX_VERIFY_2500MS"));
    Serial.println(F("V63_DOWN_SPEED|Y_SPEED_4|Y_DOWN_4_SMOOTH_OK|Y_SPEED_8|Y_DOWN_8_SMOOTH_OK|Y_SPEED_X_28|Y_DOWN_2CM|FAST_28_ONLY_AFTER_4_AND_8_VERIFIED"));
    Serial.println(F("V62_DOWN_UNKNOWN_Y|Y_DOWN_CLEARANCE_OK|Y_DOWN_1CM|Y_DOWN_HALF_CM|Y_DOWN_1MM|Y_DOWN_HALF_MM|Y_DOWN_ABORT|STOP|D26_STABLE_HIGH_REQUIRES_PHYSICAL_CONFIRM"));
    Serial.println(F("SETUP|D26_RELEASED|D26_PRESSED|D26_USE_PREVIOUS_TEST|Y_CAL_10|Y_CAL_NEXT_250|Y_CAL_ABORT|Y_CAL_OK|Y_CAL_PREVIOUS_OK|SPEED_FAST_24|SPEED_FAST_28|SPEED_FAST_32|SPEED_SMOOTH|SPEED_QUIET_8|Z_REFERENCE_ZERO|POSITION_LOST|STOP"));
    return;
  }
  if(!strcmp(s,"D26_HELP")) {
    Serial.println(F("D26_NC|RELEASED_LOW|PRESSED_HIGH|NO_REPEAT_IF_SAVED|HIGH_CAN_BE_BROKEN_WIRE"));return;
  }
  if(!strcmp(s,"D26_RAW")) {Serial.println(yBottom()?F("D26_RAW|HIGH_1"):F("D26_RAW|LOW_0"));return;}
  if(!strcmp(s,"D26_RELEASED")) {
    if(busy()||mode==Mode::FAULT||navActive) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    d26ReleaseSample=digitalRead(HW::Y_BOTTOM);
    Serial.print(F("D26_RELEASED_CAPTURE|"));Serial.println(d26ReleaseSample==LOW?F("LOW"):F("HIGH"));return;
  }
  if(!strcmp(s,"D26_PRESSED")) {
    if(busy()||mode==Mode::FAULT||navActive||d26ReleaseSample==255) {
      Serial.println(F("BLOCKED|FIRST_RELEASE_AND_D26_RELEASED"));return;
    }
    if(d26ReleaseSample==LOW && yBottom()) {
      saveD26();Serial.println(F("D26_NC_PASS|SAVED_ACROSS_RESET"));
    } else Serial.println(F("D26_NC_FAIL|NO_MATCH|NO_MOTION"));
    d26ReleaseSample=255;return;
  }
  if(!strcmp(s,"D26_USE_PREVIOUS_TEST")) {
    if(busy()||mode==Mode::FAULT||navActive) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    // Only for unchanged wiring already tested electrically, operator attestation.
    if(!d26TestSaved) {
      // This is an operator attestation of a prior complete NC switch test
      // on unchanged D26 wiring, NOT a new electrical measurement.
      if(!yBottom() || xFar()) {
        Serial.println(F("BLOCKED|PREVIOUS_TEST_IMPORT_REQUIRES_PHYSICAL_Y_D_AND_D26_HIGH"));return;
      }
      delay(HW::SWITCH_VERIFY_MS);
      if(!yBottom()) {Serial.println(F("BLOCKED|D26_UNSTABLE"));return;}
      saveD26(2);
      Serial.println(F("D26_PRIOR_TEST_OPERATOR_ATTESTED|SAVED|NOT_A_LIVE_TEST"));return;
    }
    Serial.println(F("D26_PREVIOUS_TEST_ALREADY_SAVED"));return;
  }
  if(!strcmp(s,"Y_PROFILE_QUIET") || !strcmp(s,"Y_PROFILE_V66") || !strcmp(s,"Y_PROFILE_TEST_3")) {
    if(mode!=Mode::IDLE || navActive || yCStageArmed) {
      Serial.println(F("BLOCKED|Y_PROFILE_CHANGE_IDLE_UNARMED_ONLY"));return;
    }
    yMoveProfile=(!strcmp(s,"Y_PROFILE_QUIET"))?YMoveProfile::QUIET_2:
      (!strcmp(s,"Y_PROFILE_V66"))?YMoveProfile::ORIGINAL_V66_2_5:
        YMoveProfile::EXPERIMENT_3;
    yProfileStatus();return;
  }
  if(!strcmp(s,"Y_NAV_8") || !strcmp(s,"Y_NAV_16") || !strcmp(s,"Y_NAV_32")) {
    if(mode!=Mode::IDLE || navActive || yCStageArmed || y32BenchRunning || yNavPendingInspection) {
      Serial.println(F("BLOCKED|Y_NAV_PROFILE_REQUIRES_IDLE_AND_PREVIOUS_INSPECTION"));return;
    }
    const uint8_t requested=(!strcmp(s,"Y_NAV_8"))?8:(!strcmp(s,"Y_NAV_16"))?16:32;
    if((requested==16 && yNavVerifiedMax<8) || (requested==32 && yNavVerifiedMax<16)) {
      Serial.println(F("BLOCKED|Y_NAV_SPEED_LADDER|VERIFY_8_THEN_16_BEFORE_32"));return;
    }
    yMoveProfile=requested==8?YMoveProfile::NAV_8:
      requested==16?YMoveProfile::NAV_16:YMoveProfile::NAV_32;
    yProfileStatus();return;
  }
  if(!strcmp(s,"Y_NAV_INSPECT_OK")) {
    // Operator attests a completed, MEASURED full Y move, no lost steps,
    // no shudder/noise/spikes, and no motor overheating. Does not prove itself.
    if(mode!=Mode::IDLE || navActive || !yNavPendingInspection || !yKnown ||
       !d26TestSaved || yNavPendingSpeed==0 ||
       yNavMotionStartedSteps<20UL*HW::YP ||
       yUpD26TransientCount!=yNavMotionStartD26Events || yDownD26TransientCount!=0) {
      Serial.println(F("BLOCKED|Y_NAV_ACK_NEEDS_COMPLETED_20MM_MOVE_NO_D26_NOISE_AND_PHYSICAL_CHECK"));return;
    }
    if(yNavPendingSpeed==8 && yNavVerifiedMax<8) yNavVerifiedMax=8;
    if(yNavPendingSpeed==16 && yNavVerifiedMax<16) yNavVerifiedMax=16;
    yNavPendingInspection=false;yNavPendingSpeed=0;
    Serial.print(F("Y_NAV_PHYSICAL_INSPECTION_ATTESTED|MAX_VERIFIED_SPEED|"));
    Serial.print(yNavVerifiedMax);Serial.println(F("MM_S|POSITION_STILL_OPEN_LOOP"));return;
  }
  if(!strcmp(s,"Y_NAV_INSPECT_FAIL")) {
    if(mode!=Mode::IDLE) {Serial.println(F("BLOCKED|STOP_MOTION_FIRST"));return;}
    yNavVerifiedMax=3;yNavPendingInspection=false;yNavPendingSpeed=0;
    yMoveProfile=YMoveProfile::QUIET_2;
    xKnown=false;yKnown=false;invalidateCheckpoint();
    Serial.println(F("Y_NAV_FAILED|POSITIONS_INVALID|REHOME_AND_FIX_MECHANICAL_ISSUE"));return;
  }
  if(!strcmp(s,"Y_NAV_STATUS")) {
    yProfileStatus();
    Serial.print(F("Y_NAV|VERIFIED_TO|"));Serial.print(yNavVerifiedMax);
    Serial.print(F("MM_S|INSPECTION_PENDING|"));Serial.println(yNavPendingInspection?F("YES"):F("NO"));return;
  }
  if(!strcmp(s,"Y_PROFILE_STATUS")) {yProfileStatus();return;}
  if(!strcmp(s,"Y_32_BENCH_ARM")) {armY32Bench();return;}
  if(!strcmp(s,"Y_32_BENCH_UP_20MM")) {runY32Bench();return;}
  if(!strcmp(s,"Y_C_ARM_5CM")) {armYCStage();return;}
  if(!strcmp(s,"Y_C_UP_5CM")) {startYCStage();return;}
  if(!strcmp(s,"Y_TEST_UP_250")) {beginYShortUpTest();return;}
  if(!strcmp(s,"Y_TEST_RELEASE_15MM")) {Serial.println(F("OLD_15MM_AUTO_TEST_DISABLED|USE_Y_TEST_UP_250"));return;}
  if(!strcmp(s,"Y_CONFIRM_MOVING_UP")) {confirmYPhysicalUp();return;}
  if(!strcmp(s,"Y_DIAG_CANCEL_AT_D")) {cancelYDiagnosticAtD();return;}
  if(!strcmp(s,"Y_TEST_TO_50MM")) {beginYTestTo50();return;}
  if(!strcmp(s,"Y_TEST_UP_2MM")) {Serial.println(F("USE_Y_TEST_UP_250|GENTLE_STEPS|D26_MAY_STAY_HIGH"));return;}
  if(!strcmp(s,"Y_TEST_RETURN_D")) {beginYShortReturnTest();return;}
  if(!strcmp(s,"Y_RECOVERY_CLEARANCE_OK")) {armYBottomRecovery();return;}
  if(!strcmp(s,"Y_RECOVER_D26_50")) {beginYBottomRecovery(false);return;}
  if(!strcmp(s,"Y_RECOVER_D26_AUTO")) {beginYBottomRecovery(true);return;}
  if(!strcmp(s,"Y_CONFIRM_D26_PHYSICAL")) {
    if(mode!=Mode::IDLE || !yRecoveryNeedsPhysicalConfirm || !d26TestSaved || !yBottom() || xFar()) {
      Serial.println(F("BLOCKED|Y_CONFIRM_REQUIRES_STABLE_HIGH_AND_OBSERVED_PHYSICAL_SWITCH"));return;
    }
    delay(150);
    if(!yBottom() || xFar()) {Serial.println(F("BLOCKED|D26_HIGH_NOT_STABLE_FOR_PHYSICAL_CONFIRM"));return;}
    yRecoveryNeedsPhysicalConfirm=false; yKnown=true; yPos=0; yAtBottomOperatorConfirmed=true;
    yDiagPulses=0; yDiagAwaitOperator=false; yDiagUserSawUp=false;
    saveCheckpoint();
    Serial.println(F("Y_RECOVERY_OK|PHYSICAL_D26_CONFIRMED_BY_OPERATOR|Y_ZERO_RESTORED"));
    printPosition();return;
  }
  if(!strcmp(s,"Y_RECOVER_D26_1MM")) {Serial.println(F("V57_USE_Y_RECOVER_D26_50|MAX_50_PULSES_PER_BATCH"));return;}
  if(!strcmp(s,"Y_SPEED_4")) {
    if(mode!=Mode::IDLE || yManualDownArmed) {Serial.println(F("BLOCKED|SPEED_CHANGE_IDLE_UNARMED_ONLY"));return;}
    yDownSpeed=YDownSpeed::SAFE_4;Serial.println(F("Y_DOWN_SPEED_SET|4MM_S|GENTLE_RAMP"));return;
  }
  if(!strcmp(s,"Y_DOWN_4_SMOOTH_OK")) {
    if(mode!=Mode::IDLE || !yDownLastBatchReady ||
       yDownLastBatchSpeed!=YDownSpeed::SAFE_4 || yDownLastBatchPulses<5U*HW::YP ||
       yDownLastBatchNoise!=0) {Serial.println(F("BLOCKED|VERIFY_REAL_SMOOTH_5MM_AT_4_NO_D26_NOISE_FIRST"));return;}
    yDownFourVerified=true;yDownLastBatchReady=false;
    Serial.println(F("Y_DOWN_4MM_S_PHYSICAL_SMOOTHNESS_ATTESTED|8MM_S_OPTION_UNLOCKED"));return;
  }
  if(!strcmp(s,"Y_SPEED_8")) {
     if(mode!=Mode::IDLE || yManualDownArmed || !yDownFourVerified ||
        yManualNoiseEvents || yDownPrecheckNoiseEver) {
       Serial.println(F("BLOCKED|8MM_S_REQUIRES_SMOOTH_5MM_AT_4_AND_NO_D26_NOISE"));return;
    }
    yDownSpeed=YDownSpeed::MEDIUM_8;Serial.println(F("Y_DOWN_SPEED_SET|8MM_S|RAMPED|TEST_1CM_AND_MEASURE"));return;
  }
  if(!strcmp(s,"Y_DOWN_8_SMOOTH_OK")) {
    if(mode!=Mode::IDLE || !yDownLastBatchReady ||
       yDownLastBatchSpeed!=YDownSpeed::MEDIUM_8 || yDownLastBatchPulses<10U*HW::YP ||
       yDownLastBatchNoise!=0) {Serial.println(F("BLOCKED|VERIFY_REAL_SMOOTH_1CM_AT_8_NO_D26_NOISE_FIRST"));return;}
    yDownEightVerified=true;yDownLastBatchReady=false;
    Serial.println(F("Y_DOWN_8MM_S_PHYSICAL_SMOOTHNESS_ATTESTED|X_28_OPTION_UNLOCKED|ONLY_WITH_REAL_CLEARANCE"));return;
  }
  if(!strcmp(s,"Y_SPEED_X_28")) {
    if(mode!=Mode::IDLE || yManualDownArmed || !yDownFourVerified ||
       !yDownEightVerified || yManualNoiseEvents || yDownPrecheckNoiseEver ||
       yManualDownTotal>=HW::Y_DOWN_FAST_MAX_CUM_PULSES) {
       Serial.println(F("BLOCKED|28MM_S_REQUIRES_SMOOTH_4_AND_8_TESTS|NO_D26_NOISE|BEFORE_35MM_TOTAL"));return;
    }
    yDownSpeed=YDownSpeed::MATCH_X_28;
    Serial.println(F("Y_DOWN_SPEED_SET|28MM_S_MAX|MEASURE_3CM_PLUS_CLEARANCE_BEFORE_Y_DOWN_2CM|RAMPED|FAST_GLITCH_FAULT"));return;
  }
  if(!strcmp(s,"Y_DOWN_CLEARANCE_OK")) {armManualDown();return;}
  if(!strcmp(s,"Y_DOWN_2CM")) {
    if(yDownSpeed!=YDownSpeed::MATCH_X_28) {Serial.println(F("BLOCKED|2CM_BATCH_ONLY_AFTER_28_SPEED_VERIFICATION_AND_REAL_3CM_CLEARANCE"));return;}
    startManualDown(HW::Y_DOWN_FAST_2CM_PULSES);return;
  }
  if(!strcmp(s,"Y_DOWN_1CM")) {startManualDown(10U*HW::YP);return;}
  if(!strcmp(s,"Y_DOWN_HALF_CM")) {startManualDown(5U*HW::YP);return;}
  if(!strcmp(s,"Y_DOWN_1MM")) {startManualDown(HW::YP);return;}
  if(!strcmp(s,"Y_DOWN_HALF_MM")) {startManualDown(HW::Y_MANUAL_DOWN_HALF_MM_PULSES);return;}
  if(!strcmp(s,"Y_DOWN_ABORT")) {manualDownAbort();return;}
  if(!strcmp(s,"Y_CAL_10")) {beginYCalibration10();return;}
  if(!strcmp(s,"Y_CAL_NEXT_250")) {continueYCalibration10();return;}
  if(!strcmp(s,"Y_CAL_ABORT")) {abortYCalibration();return;}
  if(!strcmp(s,"Y_CAL_OK")) {
    if(!yCal10Complete||busy()||mode==Mode::FAULT) {Serial.println(F("BLOCKED|DO_Y_CAL_10_AND_MEASURE_FIRST"));return;}
    saveYCalibration();yCal10Complete=false;
    yCalStepsDone=0;yCalBatchPending=false;
    Serial.println(F("Y_125_STEPS_PER_MM|OPERATOR_VERIFIED_REAL_1CM_SMOOTH_NO_STALL|SAVED"));return;
  }
  if(!strcmp(s,"Y_CAL_PREVIOUS_OK")) {
    if(busy()||mode==Mode::FAULT||navActive) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    // A truthful operator statement that 125 pulses/mm were previously measured.
    saveYCalibration();Serial.println(F("Y_125_OPERATOR_ATTESTED_PREVIOUS_PHYSICAL_MEASUREMENT|SAVED"));return;
  }
  if(!strcmp(s,"Y_CAL_FORGET")) {if(busy()){Serial.println(F("BLOCKED|BUSY"));return;}invalidateYCalibration();approvedRow=0;Serial.println(F("Y_125_CAL_FORGOTTEN"));return;}
  if(!strcmp(s,"Y_AT_D")) {
    if(xyHomeAwaitYConfirm) {Serial.println(F("USE_XY_HOME_CONFIRM_Y_TO_CONTINUE_X"));return;}
    if(yRecoveryNeedsPhysicalConfirm) {Serial.println(F("USE_Y_CONFIRM_D26_PHYSICAL|DO_NOT_AUTO_REFERENCE"));return;}
    if(yDiagPulses>0) {Serial.println(F("BLOCKED|Y_DIAG_ATTEMPTS_EXIST|VERIFY_REAL_BOTTOM_AND_Y_DIAG_CANCEL_AT_D"));return;}
    if(busy()||mode==Mode::FAULT||navActive||!d26TestSaved||!yBottom()) {
      Serial.println(F("BLOCKED|Y_AT_D_NEEDS_PHYSICAL_BOTTOM_D26_HIGH_AND_SAVED_NC_TEST"));return;
    }
    delay(HW::SWITCH_VERIFY_MS);
    if(!yBottom()) {Serial.println(F("BLOCKED|D26_UNSTABLE"));return;}
    invalidateCheckpoint();
    yKnown=true;yPos=0;yAtBottomOperatorConfirmed=true;
    saveCheckpoint();
    Serial.println(F("Y_ZERO_CONFIRMED_BY_OPERATOR|D26|0MM"));printPosition();return;
  }
  if(!strcmp(s,"X_AT_HOME")) {
    if(busy()||mode==Mode::FAULT||navActive||!xHome()||xFar()||!yKnown||yPos!=0||!yBottom()) {
      Serial.println(F("BLOCKED|PHYSICAL_X_D22_PRESSED_AND_Y_AT_D_REQUIRED"));return;
    }
    delay(HW::SWITCH_VERIFY_MS);
    if(!xHome()) {Serial.println(F("BLOCKED|X_D22_UNSTABLE"));return;}
    invalidateCheckpoint();
    xKnown=true;xPos=0;xAtHomeOperatorConfirmed=true;xyHomeAwaitX=false;
    saveCheckpoint();
    Serial.println(F("X_ZERO_CONFIRMED_BY_OPERATOR|D22|0MM"));printPosition();return;
  }
  if(!strcmp(s,"HOME_X")) { if(navActive) {Serial.println(F("BLOCKED|NAV_ACTIVE"));return;}beginXHome(true);return;}
  if(!strcmp(s,"Y_RETURN_D")) {
    if(yNavPendingInspection) {Serial.println(F("BLOCKED|Y_NAV_INSPECTION_PENDING|DO_NOT_MOVE_UNTIL_CHECK"));return;}
    if(busy()||mode==Mode::FAULT||navActive||!yKnown||!yCalibrationApproved) {
      Serial.println(F("BLOCKED|RETURN_REQUIRES_KNOWN_CALIBRATED_Y"));return;
    }
    if(yPos==0) {Serial.println(F("Y_ALREADY_AT_D"));return;}
    beginYMove(0);return;
  }
  if(!strcmp(s,"SPEED_FAST_24")||!strcmp(s,"SPEED_FAST_28")||
     !strcmp(s,"SPEED_FAST_32")||
     !strcmp(s,"SPEED_SMOOTH")||!strcmp(s,"SPEED_QUIET_8")) {
    if(busy()||mode==Mode::FAULT) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    if(!strcmp(s,"SPEED_FAST_24")) xSpeed=Speed::FAST_24;
    if(!strcmp(s,"SPEED_FAST_28")) xSpeed=Speed::FAST_28;
    if(!strcmp(s,"SPEED_FAST_32")) xSpeed=Speed::FAST_32;
    if(!strcmp(s,"SPEED_SMOOTH")) xSpeed=Speed::SMOOTH_15;
    if(!strcmp(s,"SPEED_QUIET_8")) xSpeed=Speed::QUIET_8;
    speedStatus();return;
  }
  if(!strcmp(s,"SPEED_STATUS")) {speedStatus();return;}
  if(!strcmp(s,"C_TRAVEL_OK")||!strcmp(s,"B_TRAVEL_OK")||!strcmp(s,"A_TRAVEL_OK")) {
    if(busy()||mode==Mode::FAULT||navActive||!yCalibrationApproved||!d26TestSaved) {
      Serial.println(F("BLOCKED|Y_CAL_AND_D26_REQUIRED"));return;
    }
    const uint8_t row=s[0]=='C'?1:s[0]=='B'?2:3;
    if(row>approvedRow) approvedRow=row;
    Serial.print(F("Y_ROW_CLEARANCE_OPERATOR_CONFIRMED|MAX|"));
    Serial.print(rowName(approvedRow));Serial.println(F("|NO_UPPER_LIMIT|VERIFY_SUPPORT"));return;
  }
  if(!strcmp(s,"POSITION_LOST")) {
    if(busy()||mode==Mode::FAULT||navActive) {Serial.println(F("BLOCKED|IDLE_ONLY"));return;}
    invalidateCheckpoint();
    yDiagPulses=0;yDiagAwaitOperator=false;yDiagUserSawUp=false;
    xKnown=false;yKnown=false;zReferenceOnly=false;zKnown=false;zC2Enabled=false;zC2Sequence=false;
    yRecoveryNeedsPhysicalConfirm=false;
    xAtHomeOperatorConfirmed=false;yAtBottomOperatorConfirmed=false;
    Serial.println(F("POSITION_INVALIDATED|REFERENCE_X_D22_Y_D26_BEFORE_NEXT_MOVE"));return;
  }
  if(!strcmp(s,"Z_REFERENCE_ZERO")) {
    Serial.println(F("USE_Z_AT_HOME|D25_MUST_BE_PHYSICALLY_PRESSED|NO_FAKE_ZERO"));return;
  }
  if(!strcmp(s,"TEST_BOX")) {
    Serial.println(F("BLOCKED|BOX_905MM_TOO_CLOSE_TO_D23_910MM|NEEDS_10MM_MARGIN"));return;
  }
  const char* p=s;
  if(!strncmp(p,"TEST_",5)) p+=5;
  if(strlen(p)==2 && p[1]>='1' && p[1]<='4') {
    uint8_t row=255;
    if(p[0]=='D') row=0; else if(p[0]=='C') row=1;
    else if(p[0]=='B') row=2; else if(p[0]=='A') row=3;
    if(row!=255) {deliveryStart(row,(uint8_t)(p[1]-'1'));return;}
  }
  Serial.println(F("UNKNOWN_COMMAND|HELP"));
}

void pollSerial() {
  // Bounded input parsing to avoid long blocking stalls during stepper motion.
  for(uint8_t budget=0;budget<12 && Serial.available()>0;++budget) {
    char c=(char)Serial.read();
    if(c=='\r') continue;
    if(c=='\n') {
      if(dropping) Serial.println(F("INPUT_TOO_LONG"));
      else {input[used]=0;command(input);}
      used=0;dropping=false;
    } else if(!dropping) {
      if(used<sizeof(input)-1) input[used++]=c; else dropping=true;
    }
  }
}

void setup() {
  digitalWrite(HW::X_STEP,HIGH);pinMode(HW::X_STEP,OUTPUT);
  digitalWrite(HW::Y_STEP,HIGH);pinMode(HW::Y_STEP,OUTPUT);
  digitalWrite(HW::X_DIR,HW::X_POS_DIR);pinMode(HW::X_DIR,OUTPUT);
  digitalWrite(HW::Y_DIR,HW::Y_UP_DIR);pinMode(HW::Y_DIR,OUTPUT);
  digitalWrite(HW::X_EN,HW::EN_OFF);pinMode(HW::X_EN,OUTPUT);
  digitalWrite(HW::Y_EN,HW::EN_ON);pinMode(HW::Y_EN,OUTPUT);
  // Internal pull-ups enabled on all four outputs.
  pinMode(HW::X_HOME,INPUT_PULLUP);pinMode(HW::X_FAR,INPUT_PULLUP);
  pinMode(HW::Y_BOTTOM,INPUT_PULLUP);
  pinMode(HW::Z_HOME,INPUT_PULLUP);
  pinMode(HW::GRIP_SWITCH,INPUT_PULLUP); // NC: LOW released, HIGH contact/open
  pinMode(HW::GRIP_SWITCH_2,INPUT_PULLUP); // direct dry switch to GND; no optocoupler
  digitalWrite(HW::Z_STEP,HIGH);pinMode(HW::Z_STEP,OUTPUT);
  digitalWrite(HW::Z_DIR,LOW);pinMode(HW::Z_DIR,OUTPUT);
  digitalWrite(HW::Z_EN,HW::EN_OFF);pinMode(HW::Z_EN,OUTPUT);
  pinMode(LED_BUILTIN,OUTPUT);digitalWrite(LED_BUILTIN,LOW);
  Serial.begin(115200);loadPreferences();loadCheckpoint();loadZCalibration();loadGripOpen();loadGripD27Verification();
  // V110: user-requested 5-degree startup. The shaft may jump IMMEDIATELY on attach.
  // Install jaws in the 5-degree open position before powering the servo.
  gripOpenAngle=5;gripOpenLearned=true;gripWrite(5);gripOpenTested=true;
  Serial.println(F("GRIP_BOOT_ATTACHED|OPEN_5_DEG|CHECK_SHAFT_ALIGNED_BEFORE_POWER|NO_BOTTLE"));
  Serial.println(HW::GRIP_D28_DIRECT_NC?F("D28_DIRECT_NC|COM_GND|NC_D28|PRESSED_HIGH"):F("D28_DIRECT_NO|COM_GND|NO_D28|PRESSED_LOW_LOGICAL_HIGH"));
  Serial.println(F("OPTO_INTERNAL_PULLUP|D22_D23_D26_D25|HIGH_PRESSED_OR_WIRE|OPTO_CHECK|NO_FSR|Z_CAL_EEPROM_PPM_83_PREVIOUSLY_MEASURED|Z_PROFILE_SELECTABLE|Z_PULSE_100US"));
  Serial.println(F("PERFUMIA_XYZ_V117|B280_A430|Y_DELIVERY_32MM_S|X32_Y32_Z200PPS|D26_DOWN_VERIFY|CAL_PRESERVED|MANUAL_TEST_ONLY"));
  Serial.println(F("X_D8_D9_D10|X_D22_HOME_D23_FAR|80_PPM|SMOOTH_FAST32_DEFAULT|OPTIONAL_FAST28|HOME10"));
  Serial.println(F("Y_D2_D3_D4|D26_BOTTOM|125_PPM_SAVED_MEASUREMENT_REQUIRED|UP_LOW|D0_C130_B280_A430"));
  Serial.println(F("Z_D43_D44_D45|Z_HOME_D25_NC|CAL_OUT_D25_MONITOR_ONLY|HOME_IN_C2_D25_FILTERED|MOUNTED_500_PULSE_BATCH_MEASURE"));
  Serial.print(F("D26_TEST_SAVED|"));Serial.println(d26TestSaved?F("YES"):F("NO"));
  Serial.print(F("Y_PPM125_PREVIOUSLY_APPROVED|"));Serial.println(yCalibrationApproved?F("YES"):F("NO"));
  Serial.println(F("POSITION_AFTER_RESET_UNKNOWN|SAVED_POSITION_CANDIDATE_REQUIRES_RESTORE_POSITION_UNMOVED"));
  Serial.println(F("NO_UPPER_Y_ENDSTOP|PHYSICAL_TRAVEL_CLEARANCE_REQUIRED|BOX_BLOCKED"));
  Serial.println(F("Y_GENTLE_TEST_COMMANDS|Y_TEST_UP_250|Y_CONFIRM_MOVING_UP|Y_DIAG_CANCEL_AT_D|Y_TEST_TO_50MM|Y_TEST_RETURN_D"));
  Serial.println(F("Y_CAL_10|1CM_NOMINAL|5_STAGES_X_250_PULSES|PROVEN_Y_GENTLE_250_RAMP|MANUAL_NEXT|Y_CAL_ABORT|D26_PRECHECK_PER_STAGE|UP_ONLY"));
  Serial.println(F("Y_AFTER_FAULT_RECOVERY|Y_RECOVERY_CLEARANCE_OK|Y_RECOVER_D26_AUTO|Y_RECOVER_D26_50|Y_CONFIRM_D26_PHYSICAL|AUTO_MAX_250_PULSES|NO_CONTACT_CAP|SUPPORT_LOAD"));
  Serial.println(F("X_V112_MOVE|D22_HIGH_PAUSES|LOW_STABLE_100MS_RESUMES|2500MS_MAX|NO_PULSES_WHILE_HIGH_AFTER_RELEASE"));
  Serial.println(F("X_V65_HOME|D22_RAW_HIGH_PAUSE|HIGH_60MS_CONFIRM|LOW_80MS_RESUME|HOLD_2500MS|NO_FALSE_ZERO_ON_SHORT_HIGH"));
  Serial.println(F("Y_V67_C_STAGES|Y_C_ARM_5CM_THEN_Y_C_UP_5CM|TARGETS_50_100_140MM|OPTIONAL"));
  Serial.println(F("Y_V68_BOX_TESTS|C_TRAVEL_OK|TEST_C1..C4|C_IS_140MM_ABOVE_D26|RETURN_TO_D_BEFORE_X_MOVE"));
  Serial.println(F("Y_V76_D26_DOWN|RAW_HIGH_PAUSE|HIGH_60MS_VERIFY|LOW_80MS_RESUME|NO_4_TRANSIENT_LIMIT|NEVER_STEP_WHILE_HIGH"));
  Serial.println(F("Y_V64_MANUAL_DOWN|DEFAULT_4MM_S|LOW_80MS_PRECHECK_WITHIN_1800MS|PAUSE_ANY_HIGH|STOP_STABLE_HIGH_60MS|TIME_CAPS|MAX_6625_PULSES"));
  Serial.println(F("Y_DOWN_COMMANDS|Y_DOWN_CLEARANCE_OK|Y_DOWN_HALF_CM|Y_DOWN_1CM|Y_DOWN_2CM_FAST_ONLY|Y_DOWN_1MM|Y_DOWN_HALF_MM|Y_DOWN_ABORT|D26_ANY_HIGH_PAUSE|HIGH_STABLE_60MS_STOP|LOW_STABLE_80MS_RESUME|PRECHECK_LOW_80MS|PHYSICAL_CONFIRM_ZERO"));
  printXCenters();printYRows();speedStatus();yProfileStatus();printLimits();printPosition();printSavedPosition();
  Serial.println(F("Z_V91_COMMANDS|Z_CAL_ABORT|Z_CAL_DIAG|Z_CAL_SAVED|Z_SWITCH_CHECK|Z_FILTER_STATUS|Z_CAL_ARM|Z_CAL_OUT_100|Z_CAL_OUT_500|Z_CAL_PROFILE_STATUS|Z_CAL_PROFILE_GENTLE|Z_CAL_PROFILE_ALT|Z_CAL_TENTHS_N|Z_HOME_ARM|Z_HOME_START|Z_AT_HOME|Z_INSERT_ENABLE|Z_INSERT_DISABLE|TEST_A1..D4"));
  Serial.println(F("Y_32_BENCH_COMMANDS|Y_32_BENCH_ARM|Y_32_BENCH_UP_20MM|BENCH_UP_20MM_ONLY|LOAD_SUPPORT_MANDATORY"));
  Serial.println(F("Y_NAV_SPEEDS|Y_NAV_8_DEFAULT|Y_NAV_16|Y_NAV_32|Y_NAV_INSPECT_OK|Y_NAV_INSPECT_FAIL|Y_NAV_STATUS|FIRST_8_MOVE_REQUIRES_INSPECTION"));
  Serial.println(F("V76_Y_DEFAULT_8|D26_SHORT_HIGH_PAUSES_AND_RESUMES|REPEATED_NOISE_REQUIRES_WIRING_REPAIR"));
  Serial.println(F("V75_XY_HOME|XY_HOME_ARM|XY_HOME_START|XY_HOME_CONFIRM_Y|Y_SLOW_FIRST|X_AFTER_PHYSICAL_CONFIRM|NO_AUTO_BOOT_OR_FAULT"));
  Serial.println(F("V90_Z_CAL_OUT_ONLY|D25_REAR_HOME_MONITOR_ONLY|500_PULSE_CAP_PER_BATCH|HOME_IN_AND_C2_LIMITS_ACTIVE"));
  printZSavedCalibration();
  Serial.println(F("V117_GRIP|D11_SERVO|D27_AND_D28_SENSORS_NOT_D26|GRIP_ATTACH_90|GRIP_JOG_PLUS_MINUS|GRIP_LOW_RANGE_ARM|GRIP_SET_OPEN_HERE|GRIP_CLOSE_AUTO|GRIP_TEST_OPEN|GRIP_TEST_CLOSE|GRIP_AUTO_ARM"));
  Serial.println(F("V113_Z_HOME|NO_WALL_TIME_CUTOFF|D25_150MS|CALIBRATED_PULSE_CAP|D23_DIAGNOSTIC|STOP"));
  Serial.println(F("V117_FULL_DELIVERY|HOME_CONFIRM_ALL|PICK_LIFT_CLEARANCE_OK|THEN_TEST_C4_OR_OTHER_BIN|DELIVERY_STATUS|STOP"));
  Serial.println(F("TYPE_HELP|SEND_EACH_COMMAND_WITH_NEWLINE"));
}
void loop() {
  if(deliveryActive() && (deliveryStage==DeliveryStage::PICK_LIFT || deliveryStage==DeliveryStage::LIFT_190 ||
     deliveryStage==DeliveryStage::FAR_X || deliveryStage==DeliveryStage::DROP_LOWER_50 ||
     deliveryStage==DeliveryStage::DROP_Z || deliveryStage==DeliveryStage::DROP_Z_LOWER_50) &&
     !gripContact()) {
    deliveryAbort(F("D27_OR_D28_CONTACT_LOST_WHILE_CARRYING"));
  }
  // Run movement before parsing serial to keep STEP timing less jittery.
  tick();tickGrip();tickDeliveryX();deliveryProgress();pollSerial();
}

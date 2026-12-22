# ANVESHAK — AI-Powered Smart Helmet for Underground Mine Safety

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%7C%20Vite%20%7C%20Tailwind-cyan)](https://react.dev/)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express%20%7C%20SerialPort-green)](https://nodejs.org/)
[![Hardware](https://img.shields.io/badge/Hardware-ESP32%20%7C%20LoRa%20%7C%20MQ--2%20%7C%20MQ--4%20%7C%20MPU6050-red)](https://espressif.com/)

**ANVESHAK** is an open-source student prototype for studying helmet telemetry. It combines an ESP32, gas and motion sensors, a LoRa gateway and a dashboard that explains how software scores simulated or reported events.

**[Open the interactive telemetry demo](https://anveshak-lab.kazuya-kun-0873.chatgpt.site)** · [Give feedback](https://github.com/chandoliajatin08/ANVESHAK/issues/new?template=demo-feedback.md) · [Release readiness](#release-readiness)

Try **Sensor switch** at 39 and 40 seconds. The first MQ-4 sample starts a new history. Next, try **Blank ppm** at 40 seconds. The raw reading remains visible. The demo replays synthetic data without connecting to a device. **Give feedback** opens a public GitHub issue draft with your scenario and time. Review it before posting.

Built by **Team Project X** (Vivekananda Global University) for the problem statement *"AI-Powered Underground Mine Safety, Monitoring and Rescue System"* (theme: Smart Automation).

---

## Try the prototype in one minute

> **Student prototype for bench experiments only.** Scores describe the software model. A low score does not establish safe conditions. Missing gas readings appear as unavailable. See the [safety disclaimer](#safety-disclaimer).

From the repository root with Node.js 22 or 24, run these commands offline. They use synthetic packets and need no npm install, radio, credentials or server.

```sh
node backend/test-ai.js
node --test backend/*.test.js src/utils/*.test.js
```

| Demo input | Expected output |
| --- | --- |
| Raw ADC increases from 500 to 740 in 60 seconds | Rising trend, 240 ADC/min |
| Sudden jump after stable samples | Spike flag set |
| Simulated SOS | 100, CRITICAL |
| Gateway sample | Sequence 42, RSSI −71, SNR 8.2 |

The first command prints examples. The second fails on regressions. For a first contribution, see [how to reproduce a packet problem](CONTRIBUTING.md).

## Problem

Underground miners face gas leaks, falls and roof collapses, and with no network underground, rescue teams often learn too late. In 2024, Indian coal mines recorded **38 fatal accidents** (DGMS Annual Report 2024, provisional). Fixed gas monitors don't move with the miner, simple wearable alarms only warn the person wearing them, and radio links fail through rock.

## Solution

| Layer | What it does |
| --- | --- |
| **Helmet node (ESP32)** | MQ-4 (methane) and MQ-2 (smoke / combustible gas) sensing, MPU6050 fall detection, SOS button, OLED, buzzer, LED and voice alerts (DFPlayer). All local alerts work **without** the laptop. |
| **LoRa link (433 MHz)** | The helmet sends a compact packet every second, and immediately on any alert, to a LoRa gateway. |
| **Gateway (ESP32 #2)** | Receives LoRa packets, adds signal strength (RSSI/SNR) and forwards them to the laptop over USB. |
| **Backend (`backend/anveshak-server.js`)** | Reads the gateway, runs the **AI risk engine**, streams live data to the dashboard (Server-Sent Events), optional Firebase sync. |
| **Dashboard (React)** | Live sensors, AI risk panel, alerts and SOS, history with CSV export, link health. |

---

## System Architecture

```mermaid
graph LR
    subgraph Helmet["Helmet node (ESP32)"]
        MQ4["MQ-4 methane"] --> H[ESP32]
        MQ2["MQ-2 gas/smoke"] --> H
        MPU["MPU6050 motion"] --> H
        SOS["SOS button"] --> H
        H --> LOCAL["OLED + buzzer + LED + voice (DFPlayer)"]
    end
    H -- "LoRa 433 MHz" --> GW["Gateway ESP32 + LoRa"]
    H -. "USB cable (fallback)" .-> BE
    GW -- "USB serial" --> BE["Backend: anveshak-server.js + AI engine"]
    BE -- "Server-Sent Events" --> UI["React dashboard"]
    BE -. "optional" .-> FB["Firebase RTDB"]
```

---

## AI Risk Engine (`backend/ai-engine.js`)

Runs on every packet:

1. **Gas trend prediction** — fits a straight line (linear regression) to the last 60 s of gas readings and predicts the **time until the danger level**, e.g. *"Danger level predicted in ~4 min"*.
2. **Gas anomaly detection** — flags **sudden spikes** far above the recent average (z-score), even below the danger threshold.
3. **Fall confidence** — the helmet confirms falls itself (free fall → impact → lying still + tilted). The engine scores how strongly each impact matches a real fall using the features the helmet sends (peak g, free-fall minimum, tilt, stillness).
4. **Explainable miner risk score (0–100)** — gas level (up to 40), gas trend/spike (up to 15), fall (30), no movement after a fall (20) or for a long time (10). **SOS sets the score to 100.** Every point comes with a reason shown on the dashboard.

Each helmet has separate 60-second histories for MQ-4 methane (ppm), MQ-2 combustible gas (ppm) and each sensor’s raw ADC readings. In raw mode the higher reading is selected (MQ-2 wins ties). Only the selected measurement updates its history. When the measurement changes, the engine uses any matching samples still in the window. It reports `learning` until at least 8 samples span 15 seconds. The current gas level still contributes to the score during learning.

Fall confidence requires a positive integer impact ID and finite values for `peakG`, `minG`, `tiltDeg` and `stillRatio`. A blank minimum leaves confidence unavailable (`null`). A measured zero is valid. A complete repeat of the same impact can supply the missing data. Without an impact ID, the previous score may appear as `lastImpactScore` only. The helmet's fall flag and SOS still count toward risk when confidence is unavailable.

The backend keeps separate risk histories for live and simulated packets, even when they share a device ID. Mark test inputs with `isSimulated: true`, `isTestPacket: true` or `source: "test-packet"`. Each stream tracks its own gas trends, time since movement and last impact score. Unmarked packets use the live history. Test packets can still appear in the dashboard and history feed.

Run `node --test backend/gas-history.test.js backend/fall-confidence.test.js backend/telemetry.test.js` from the repository root with Node.js 22 or 24 to check metric changes, history expiry, incomplete impact reports and simulated packet isolation. These tests use synthetic readings and require no npm install.

To see example risk scores without hardware, run the demo.

```bash
cd backend
npm run test:ai
npm test
```

**Planned:** a trained ML fall classifier (Random Forest on recorded MPU6050 data: falls vs sitting, bending, walking, dropping the helmet), compared against the current rule-based detection.

---

## Hardware

### Bill of materials (per helmet + one gateway)

| Component | Purpose |
| --- | --- |
| ESP32 DevKit V1 × 2 | Helmet controller + gateway |
| LoRa Ra-02 (SX1278, 433 MHz) × 2 + 433 MHz antennas | Wireless link without internet |
| MQ-4 gas sensor | Methane (main explosive gas in coal mines) |
| MQ-2 gas sensor | Smoke / LPG / combustible gases |
| MPU6050 | Fall and movement detection |
| 0.96" SSD1306 OLED | Status on the helmet |
| DFPlayer Mini + small 8 Ω speaker + microSD | Voice alerts |
| Buzzer, red LED, push button | Audible / visible alerts, SOS |
| 18650 cell, TP4056 (with protection), MT3608 boost (5 V) | Battery power |

### Helmet pin map

| Module | Module pin | ESP32 pin | Power | Notes |
| --- | --- | --- | --- | --- |
| MQ-2 | AO | GPIO 34 | 5 V | Through 10 kΩ/10 kΩ divider (AO → 10k → GPIO → 10k → GND) |
| MQ-4 | AO | GPIO 35 | 5 V | Same divider |
| MPU6050 | SDA / SCL | GPIO 21 / 22 | 3.3 V | I²C 0x68 |
| OLED | SDA / SCL | GPIO 21 / 22 | 3.3 V | I²C 0x3C (shared bus) |
| LoRa Ra-02 | SCK / MISO / MOSI | GPIO 18 / 19 / 23 | **3.3 V only** | Antenna attached before power-on |
| LoRa Ra-02 | NSS / RST / DIO0 | GPIO 5 / 14 / 26 | | |
| DFPlayer | RX / TX | GPIO 17 (via 1 kΩ) / GPIO 16 | 5 V | Speaker on SPK1 / SPK2 |
| SOS button | one leg | GPIO 4 | | Other leg to GND (INPUT_PULLUP) |
| Buzzer | + | GPIO 25 | | |
| Alert LED | anode | GPIO 32 (via 220 Ω) | | |

The **gateway** uses the same LoRa pins (and an optional OLED on GPIO 21/22) and is powered by the laptop's USB.

### LoRa packet format

```
ANV,device,loraSeq,status,sos,fall,mq2Adc,mq2Ppm,mq4Adc,mq4Ppm,ax,ay,az,gx,gy,gz,devTemp,roll,pitch,impactId,peakG,minG,peakGyro,tilt,still
```

The gateway forwards it as `[ANVESHAK_LORA]<packet>|<RSSI>|<SNR>`. The dashboard uses the LoRa sequence number to show packet loss.

---

## Setup

### 1. Helmet firmware — `hardware/anveshak_esp32_firmware/`

1. Arduino IDE 2.x with the **ESP32 board package** (Espressif). Board: **ESP32 Dev Module**.
2. Libraries: `Adafruit SSD1306`, `Adafruit GFX Library`, `LoRa` (Sandeep Mistry), `DFRobotDFPlayerMini`. (`Blynk` only if you enable it.)
3. Feature switches at the top of the sketch: `USE_MQ4`, `USE_DFPLAYER`, `USE_WIFI_HTTP` (off by default), `USE_BLYNK` (off), `CALIBRATION_MODE`.
4. **Gas calibration:** set `CALIBRATION_MODE 1`, upload, keep the helmet in clean air for 20+ minutes, copy the printed `MQ2_R0` and `MQ4_R0` values into the sketch, set `CALIBRATION_MODE 0` and upload again. Until then, raw ADC thresholds are used.
5. **Voice files:** microSD (FAT32) with a folder `mp3` containing `0001.mp3` (gas warning), `0002.mp3` (gas danger — evacuate), `0003.mp3` (fall detected), `0004.mp3` (SOS sent), `0005.mp3` (alert cleared).

**Button:** short press = SOS. Hold 2 s = cancel SOS / fall ("I'm OK").

### 2. Gateway firmware — `hardware/anveshak_gateway/`

Upload to the second ESP32 and connect it to the laptop by USB. It prints `[GATEWAY] Ready` and then one line per packet received.

### 3. Backend — `backend/anveshak-server.js`

```bash
cd backend
npm install
cp .env.example .env      # Windows: copy .env.example .env
# set SERIAL_PORT=COM14 (Windows) or /dev/ttyUSB0 (Linux), or leave empty to auto-detect
npm start
```

The backend runs on `http://localhost:5000` (`/api/stream`, `/api/latest`, `/api/history`, `POST /api/ingest`, `/health`). Firebase sync is optional and stays off unless configured in `.env`.

**No LoRa? Use the cable:** plug the helmet into the laptop instead of the gateway. The helmet also prints its full data as `[ANVESHAK_DATA]{json}` on USB, so the dashboard works the same way.

### 4. Dashboard

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

In **History**, select a date range and choose **Export CSV Dataset**. The download includes all loaded records in that range, across pages. The table search only filters the on-screen list. The UTF-8 file keeps the original 12 columns and preserves alert text such as `Zone #3, check "A"`. Use a CSV reader that supports quoted fields because one alert can span multiple lines.

---

### Incident records in History

When a stored alert is absent, History uses the reported SOS and fall flags and helmet status. The alert count tracks records with an incident. A simultaneous SOS and fall share one row, with both messages in the CSV. Raw ADC values alone do not generate retrospective alerts.

| Previous interpretation | Reported incidents preserved |
| --- | --- |
| ![Missed helmet events](docs/incidents-before.png) | ![History showing fall, warning, danger and combined flags](docs/incidents-after.png) |

### Dashboard diagnostics and sensor availability

The Device Diagnostics page reports the ESP32 heartbeat separately from individual sensor telemetry. MQ-2 is marked **DATA RECEIVED** only when a finite raw ADC or ppm value is present; MPU-6050 is marked **DATA RECEIVED** only when all three acceleration axes are present. Missing values are shown as **NO READING**, while display and SOS-button electrical health remain **NOT REPORTED** because the current telemetry packet does not include hardware acknowledgements for those peripherals.

Use **Check Telemetry** to print a software-side summary of the latest packet. This is not an I2C/GPIO probe and cannot certify that a physical sensor or peripheral is functioning. The page displays unavailable values as `--` rather than substituting zeros or example measurements.

The status helper has offline unit tests:

```bash
node --test src/utils/deviceDiagnostics.test.js
```

## Release readiness

The software tests use simulated input. The project is still a bench prototype. For a stable release, record the following checks against the same candidate commit.

- [ ] Build both ESP32 sketches and document the board package and library versions.
- [ ] Verify SOS activation and cancellation, fall-event replay with a test fixture, and local alerts on the bench.
- [ ] Record calibration status and compare missing, zero and valid sensor readings end to end.
- [ ] Confirm USB and LoRa ingestion, link loss, reconnect and recovery on the actual boards.

Provide the commit, setup, expected result, actual result and a sanitized log for each check. Keep any failures visible. A software release does not certify the helmet for mine use.

## Project Status

**Working on hardware:** MQ-2 gas sensing, MPU6050 motion sensing, OLED display, buzzer alarm, live dashboard over USB.

**Implemented in code, being tested on hardware:** SOS button, on-helmet fall detection (50 Hz), MQ-4 methane sensing with calibration, DFPlayer voice alerts, LoRa gateway link with RSSI / packet loss, AI risk engine and dashboard AI panel.

**Planned:** trained ML fall classifier, UWB location (UWB tags on helmets + anchors in the tunnel to show each worker's exact position), ambient temperature/humidity sensor (BME280), LoRa relay nodes for long tunnels, mine-map safe-route planning.

> The temperature shown is the **MPU6050 chip temperature**, not the air around the miner.

---

## Repository Structure

```
ANVESHAK/
├── hardware/
│   ├── anveshak_esp32_firmware/   # helmet node firmware
│   └── anveshak_gateway/          # LoRa receiver gateway firmware
├── backend/
│   ├── anveshak-server.js         # backend server (serial / HTTP ingestion, SSE stream)
│   ├── ai-engine.js               # AI risk engine
│   ├── lora-parser.js             # LoRa gateway line parser
│   ├── test-ai.js                 # AI engine test without hardware
│   └── cloudFunction.js           # optional Firebase Cloud Function ingestion
├── src/                           # React dashboard
│   └── components/visualizers/AiRiskPanel.jsx
└── README.md
```

---

## Team Project X (Vivekananda Global University)

| Member | NIAT ID | Role |
| --- | --- | --- |
| **Jatin Chandolia** (Team Leader) | N25J01A0094 | Hardware: circuit, sensors, LoRa, wiring and helmet build |
| **Mohd Uvais** | N25J01A0374 | Frontend: live dashboard, alerts and AI risk display |
| **Sahil Tilani** | N25J01A0352 | Presentation, documentation and testing support |

---

## Safety Disclaimer

> **ANVESHAK is a student prototype.** It is not a certified life-safety device and has not been evaluated under ATEX, IECEx or mining safety standards. The MQ-series sensors are low-cost and need calibration against reference instruments. Do not use it as a primary safety device in real hazardous environments.

## License

MIT — see [LICENSE](./LICENSE).

# Wearable xAPI Integration Layer (WXIL)

An Express.js middleware that bridges **Google Fit** wearable/health data with the **Experience API (xAPI)** standard, translating real-time biometric telemetry into interoperable learning records. Built with granular consent controls and a full GDPR Article 17 erasure pipeline.

> **Portfolio project** — demonstrates API integration, data-pipeline design, privacy engineering, and full-stack dashboard development.

<!-- Replace with an actual screenshot or GIF of the running dashboard -->
![Dashboard Screenshot](https://via.placeholder.com/960x540.png?text=WXIL+Dashboard+Screenshot)

---

## Features

- **Google Fit OAuth 2.0 Sync** — Connect a Google account and pull heart rate, step count, and calorie data from the Google Fit REST API.
- **Health Connect Simulator** — Interactive real-time simulator with sliders for heart rate and motion metrics across three preconfigured training activities.
- **WXIL Translation Engine** — Converts raw biometric telemetry into fully compliant xAPI statements with actor/verb/object structure, scored results, and contextual extensions.
- **Live Translation Pipeline UI** — Split-pane visualization showing raw ingest → context enrichment → xAPI output in real time.
- **In-Memory eLRS** — Local experiential Learning Record Store with search, expand-to-inspect, and flush capabilities.
- **Consent-Gated Filtering** — Granular toggles (physiological, motion, location) that strip data categories from generated statements in-stream.
- **GDPR Article 17 Erasure** — One-click workflow that withdraws consent, pseudonymizes historical statements, scrubs sensitive extensions, and publishes xAPI voiding statements.
- **External LRS Mirroring** — Optionally forward every generated statement to an external xAPI-compliant LRS via Basic Auth.
- **Real-Time Biometric Charts** — Chart.js line graphs plotting heart rate and computed stress index during active workouts.

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["Browser Dashboard"]
        UI["Interactive UI\n(HTML / CSS / JS)"]
        Chart["Chart.js\nBiometrics"]
    end

    subgraph Server["Express.js Server"]
        OAuth["Google OAuth 2.0\nLogin & Token Refresh"]
        Sim["Health Connect\nSimulator Engine"]
        WXIL["WXIL Translation\nEngine"]
        Consent["Consent &\nGDPR Manager"]
        LRS["In-Memory\neLRS"]
    end

    Google["Google Fit\nREST API"]
    ExtLRS["External LRS\n(Optional)"]

    UI -- "REST API calls" --> Server
    OAuth -- "Token exchange" --> Google
    Google -- "Aggregated fitness data" --> WXIL
    Sim -- "Simulated telemetry" --> WXIL
    Consent -- "Filter policies" --> WXIL
    WXIL -- "xAPI statements" --> LRS
    WXIL -- "Mirror (Basic Auth)" --> ExtLRS
    LRS -- "Statements JSON" --> UI
    Sim -- "Live tick data" --> Chart
```

---

## Tech Stack

| Layer      | Technology                              |
| ---------- | --------------------------------------- |
| Runtime    | Node.js                                 |
| Framework  | Express 4                               |
| Auth       | Google OAuth 2.0 (authorization code)   |
| HTTP Client| Axios                                   |
| Sessions   | express-session (in-memory store)        |
| IDs        | uuid v4                                 |
| Frontend   | Vanilla HTML / CSS / JavaScript         |
| Charts     | Chart.js (CDN)                          |
| Icons      | Font Awesome 6 (CDN)                    |
| Fonts      | Inter + Outfit (Google Fonts)           |

---

## Project Structure

```
├── server.js              # Express app — routes, OAuth, simulator, WXIL engine, LRS, GDPR
├── public/
│   ├── index.html         # Dashboard UI (single-page)
│   ├── css/style.css      # Dark-theme glassmorphic stylesheet
│   └── js/app.js          # Client-side logic, Chart.js, simulator controls
├── docs/
│   └── PR-FAQ.md          # Product PR-FAQ document
├── .env.example           # Environment variable template
├── package.json
├── package-lock.json
├── LICENSE
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9

### Installation

```bash
git clone https://github.com/<your-username>/wearable-xapi-integration-layer-mvp.git
cd wearable-xapi-integration-layer-mvp
npm install
```

### Environment Variables

Copy the example file and fill in any values you need:

```bash
cp .env.example .env
```

| Variable                  | Required | Description                                             |
| ------------------------- | -------- | ------------------------------------------------------- |
| `PORT`                    | No       | Server port (default: `3000`)                           |
| `SESSION_SECRET`          | No       | Express session secret (a default is used if unset)     |
| `GOOGLE_CLIENT_ID`        | No       | Google Cloud OAuth 2.0 client ID                        |
| `GOOGLE_CLIENT_SECRET`    | No       | Google Cloud OAuth 2.0 client secret                    |
| `GOOGLE_REDIRECT_URI`     | No       | OAuth callback URL (default: `http://localhost:3000/oauth2callback`) |
| `EXTERNAL_LRS_ENDPOINT`   | No       | URL of an external xAPI LRS to mirror statements to     |
| `EXTERNAL_LRS_USERNAME`   | No       | Basic Auth username for the external LRS                |
| `EXTERNAL_LRS_PASSWORD`   | No       | Basic Auth password for the external LRS                |

> **Note:** If no Google credentials are configured, the app runs in **Simulator-Only mode** automatically — no Google account required.

### Run

```bash
npm start          # production
npm run dev        # development (--watch)
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## API Endpoints

| Method | Path                            | Description                                            |
| ------ | ------------------------------- | ------------------------------------------------------ |
| GET    | `/auth/google`                  | Initiates Google OAuth 2.0 login flow                  |
| GET    | `/oauth2callback`               | Handles the Google OAuth callback and stores tokens     |
| POST   | `/api/google/disconnect`        | Clears stored Google tokens and resets user identity    |
| POST   | `/api/google/sync`              | Fetches last 15 min of Google Fit data, translates to xAPI |
| GET    | `/api/simulator/state`          | Returns current simulator state, user, and consent      |
| POST   | `/api/simulator/start`          | Starts a simulated workout for a given activity type    |
| POST   | `/api/simulator/tick`           | Advances the simulator by one tick (5 s of biometric data) |
| POST   | `/api/simulator/stop`           | Stops the workout, runs WXIL translation, stores xAPI   |
| GET    | `/api/lrs/statements`           | Lists stored xAPI statements (optional `?actorEmail=` filter) |
| POST   | `/api/lrs/flush`                | Clears all statements from the in-memory LRS            |
| POST   | `/api/consent/update`           | Saves granular consent preferences (physiological, motion, location) |
| POST   | `/api/consent/withdraw-and-void`| GDPR Art. 17 erasure: voids, pseudonymizes, and scrubs records |

---

## Sample xAPI Statement

Below is an abbreviated statement produced by the WXIL engine after a simulated surgical-training workout:

```json
{
  "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "timestamp": "2026-12-08T10:30:00.000Z",
  "actor": {
    "objectType": "Agent",
    "name": "Dr. Deven Patel",
    "mbox": "mailto:deven@learnsphere.com"
  },
  "verb": {
    "id": "http://adlnet.gov/expapi/verbs/performed",
    "display": { "en-US": "performed" }
  },
  "object": {
    "objectType": "Activity",
    "id": "http://learnsphere.com/activities/laparoscopic-suturing-level-2",
    "definition": {
      "name": { "en-US": "Laparoscopic Suturing - Knot Tying - Level 2" },
      "type": "http://adlnet.gov/expapi/activities/performance"
    }
  },
  "result": {
    "completion": true,
    "success": true,
    "duration": "PT2M30S",
    "score": { "raw": 82, "min": 0, "max": 100 },
    "extensions": {
      "http://learnsphere.com/extensions/heart_rate_avg": 88,
      "http://learnsphere.com/extensions/stress_index": 34,
      "http://learnsphere.com/extensions/steps": 15,
      "http://learnsphere.com/extensions/calories_burned": 3.2
    }
  },
  "context": {
    "extensions": {
      "http://learnsphere.com/extensions/device_type": "Google Health Connect Simulator",
      "http://learnsphere.com/extensions/consent_mode": {
        "physiological": true,
        "motion": true,
        "location": true
      }
    }
  }
}
```

---

## Training Activities

The simulator ships with three preconfigured activity profiles, each mapping telemetry to a different competency:

| # | Activity | Competency | Scoring Logic |
|---|----------|-----------|---------------|
| 1 | Laparoscopic Suturing (Surgical Training) | Stress Resilience & Surgical Precision | High heart rate → elevated stress → score penalty |
| 2 | Ergonomic Heavy Lifting (Industrial Safety) | Ergonomic Safety Compliance | Sudden posture hazards reduce score by 25 points |
| 3 | Cardio Endurance & Active Health | Active Lifestyle & Calorie Management | Score = percentage of target calorie burn achieved |

---

## Privacy & GDPR

This project implements privacy by design:

- **Consent-gated data flow** — Each telemetry category (physiological, motion, location) can be independently toggled. Disabled categories are stripped before the xAPI statement is generated; no opt-out data ever reaches the LRS.
- **GDPR Article 17 — Right to Erasure** — The `/api/consent/withdraw-and-void` endpoint:
  1. Revokes all consent flags (stops future data collection).
  2. Pseudonymizes the actor on every existing statement (name → "Anonymized Learner", mbox → random anonymous address).
  3. Deletes sensitive biometric extensions (heart rate, stress, steps, calories, location).
  4. Publishes xAPI **voiding statements** (`http://adlnet.gov/expapi/verbs/voided`) referencing each original statement ID, tagged with `GDPR_Article_17_RightToErasure`.
- **No persistent storage** — The MVP uses an in-memory store; nothing is written to disk.

---

## Roadmap & Limitations

- [ ] Persistent storage (PostgreSQL / MongoDB) to replace the in-memory LRS
- [ ] Token refresh handled transparently via middleware instead of inline checks
- [ ] Production session store (Redis / connect-pg-simple) instead of in-memory sessions
- [ ] WebSocket push for real-time simulator ticks instead of polling
- [ ] Multi-user support with proper authentication and per-user data isolation
- [ ] Rate limiting and input validation on all API endpoints
- [ ] Unit and integration tests
- [ ] Docker containerization and CI/CD pipeline
- [ ] Support for additional wearable platforms (Apple HealthKit, Samsung Health)

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Author

**Devendra Rawat**

Built as a portfolio demonstration of API integration, data-pipeline architecture, privacy engineering, and full-stack development.

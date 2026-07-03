# LearnSphere WXIL MVP (Google Health Integration)

This repository contains the Minimum Viable Product (MVP) of the **Wearable xAPI Integration Layer (WXIL)**. This system bridges the gap between real-world performance telemetry collected from the **Google Health Ecosystem** and learning platforms by translating raw physiological, motion, and contextual data into standardized, interoperable **xAPI statements** stored in an **Experiential Learning Record Store (eLRS)**.

## Core Features
1. **Google Fit OAuth Sync**: Synchronize live data (heart rate, step metrics, calories) from Google Fit cloud storage.
2. **On-Device Health Connect Simulator**: A real-time control console to simulate biometric readings for three training activities.
3. **WXIL Translation Visualizer**: A live, split-pane JSON view showing raw data ingestion on the left, context mapping in the center, and translated xAPI statements on the right.
4. **GDPR Consent & Erasure Control**: Granular switches to strip specific data types (physiological, motion, location) in-stream, and a single-click "Withdraw & Void" action implementing GDPR Article 17 protocols (voiding statements, pseudonymization, and database scrubbing).
5. **Interactive Biometrics Chart**: Real-time line graphs showing live heart rate fluctuations and stress indicators using Chart.js.

---

## 3 Pre-configured Learning Activities & Competency Profiles
- **Activity 1: Surgical Laparoscopy Training (Stress & Precision)**
  - *Competency*: Stress Resilience & Surgical Precision
  - *Telemetry mapping*: Tracks heart rate spikes and hand micro-tremors (motion) to estimate performance quality.
- **Activity 2: Ergonomic Heavy Lifting (Industrial Safety)**
  - *Competency*: Ergonomic Safety Compliance
  - *Telemetry mapping*: Captures step reps and sudden ergonomic hazards (abrupt posture changes).
- **Activity 3: Health Conscious Training (Calorie Expenditure)**
  - *Competency*: Active Lifestyle & Calorie Management
  - *Telemetry mapping*: Correlates elevated heart rate and step counts over time to calculate actual energy expenditure (calories burned).

---

## Getting Started

### 1. Prerequisites
- **Node.js** (v18.0.0 or higher recommended)
- **npm** (v9.0.0 or higher)

### 2. Installation
Clone or navigate to the project directory:
```bash
npm install
```

### 3. Google Fit API OAuth 2.0 Credentials (Optional)
To query active Google Fit cloud data, you must configure a Google Cloud Developer Project:
1. Go to the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project.
3. Search for the **Google Fit API** in the API Library and click **Enable**.
4. Go to **APIs & Services > OAuth consent screen**. Create an external screen and add the following scopes:
   - `.../auth/fitness.activity.read`
   - `.../auth/fitness.heart_rate.read`
   - `.../auth/fitness.body.read`
5. Go to **Credentials > Create Credentials > OAuth client ID**.
   - Select **Web Application**.
   - Add Authorized Redirect URIs: `http://localhost:3000/oauth2callback`.
6. Copy the **Client ID** and **Client Secret** into your `.env` file in the root workspace:

```env
PORT=3000
SESSION_SECRET=your_custom_session_secret
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:3000/oauth2callback
```

*Note: If no Google credentials are set, the application will run in **Simulator-Only mode** automatically.*

### 4. Running the Application
Start the server:
```bash
npm start
```
Or run in development watch mode:
```bash
npm run dev
```

Open your browser and navigate to:
```
http://localhost:3000
```

---

## How to Test the MVP

### Testing the On-Device Health Connect Simulator
1. Select an activity (e.g. *Activity 1: Surgical Laparoscopy*).
2. Click **Start Workout**. The simulator console activates, and the status bar changes to "Workout in Progress".
3. Drag the **Heart Rate** and **Tremors / Reps / Steps** sliders to simulate real-time activity shifts. The biometrics line graph will plot the telemetry in real-time.
4. (Optional) For Activity 2, click **Trigger Sudden Posture Hazard** to simulate an ergonomic safety breach.
5. Click **Stop & Translate**.
6. **Watch the WXIL pipeline in action**:
   - The **Raw Ingest** panel displays the telemetry payload received.
   - The **Enriched Context** shows identity and targeted competencies mapped.
   - The **xAPI Output** prints the generated compliant statement.
   - The statement appears instantly in the **eLRS Feed** (you can click any statement to expand and copy the JSON).

### Testing Consent-Gated Filtering
1. Uncheck **Physiological Data** or **Motion & Performance** in the Consent & Privacy Console.
2. Click **Save Permissions**.
3. Run a simulated workout and click **Stop & Translate**.
4. Inspect the generated xAPI statement in the pipeline or eLRS feed. Observe that all biometric parameters for that category have been scrubbed or omitted.

### Testing GDPR Article 17 Right-to-Erasure Workflow
1. Record a few statements in the eLRS feed.
2. In the Consent & Privacy Console, click **Withdraw Consent & Void All Data**.
3. Confirm the warning prompt.
4. **Observe the results**:
   - All historical statements in the eLRS feed are updated: the Actor name is changed to `"Anonymized Learner"`, mbox is hashed to an anonymous identifier, and all physiological or motion metrics are erased.
   - A series of **Voiding Statements** are generated with the verb `http://adlnet.gov/expapi/verbs/voided` pointing to the original statement IDs.

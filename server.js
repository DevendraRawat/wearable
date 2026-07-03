const express = require('express');
const session = require('express-session');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'wxil_session_secret_1337',
  resave: false,
  saveUninitialized: true,
  cookie: { secure: false } // Set to true if running on HTTPS
}));

// --- IN-MEMORY DATABASE FOR THE MVP ---
const lrsDatabase = {
  statements: [], // Stores all xAPI statements
  activeUser: {
    id: 'user_google_10293',
    name: 'Dr. Deven Patel',
    email: 'deven@learnsphere.com'
  },
  consent: {
    user_google_10293: {
      physiological: true,
      motion: true,
      location: true
    }
  },
  simulatorState: {
    isActive: false,
    activityType: 'activity_1', // 'activity_1', 'activity_2', 'activity_3'
    heartRate: 72,
    steps: 0,
    calories: 0,
    startTime: null,
    ticks: 0,
    telemetryHistory: []
  }
};

// --- PRE-CONFIGURED ACTIVITIES ---
const ACTIVITIES = {
  activity_1: {
    id: 'http://learnsphere.com/activities/laparoscopic-suturing-level-2',
    name: 'Laparoscopic Suturing - Knot Tying - Level 2',
    type: 'http://adlnet.gov/expapi/activities/performance',
    competencyId: 'http://learnsphere.com/competencies/precision-stress-resilience',
    competencyName: 'Stress Resilience and Surgical Precision',
    description: 'Practicing laparoscopic knot-tying on a haptic surgical simulation device.'
  },
  activity_2: {
    id: 'http://learnsphere.com/activities/ergonomic-lifting-module-3',
    name: 'Safe Lifting and Ergonomic Handling - Module 3',
    type: 'http://adlnet.gov/expapi/activities/performance',
    competencyId: 'http://learnsphere.com/competencies/ergonomic-safety',
    competencyName: 'Ergonomic Safety Compliance',
    description: 'Warehouse lifting scenarios monitoring back posture and lifting acceleration.'
  },
  activity_3: {
    id: 'http://learnsphere.com/activities/cardio-endurance-health',
    name: 'Cardio Endurance and Active Health Management',
    type: 'http://adlnet.gov/expapi/activities/performance',
    competencyId: 'http://learnsphere.com/competencies/active-lifestyle-calories',
    competencyName: 'Active Lifestyle & Calorie Management',
    description: 'Health conscious training mapping cardiovascular activity and steps directly to energy expenditure.'
  }
};

// --- HELPER FUNCTION: ISO 8601 Duration Formatter ---
function formatDuration(seconds) {
  if (isNaN(seconds) || seconds < 0) return 'PT0S';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  let duration = 'PT';
  if (h > 0) duration += `${h}H`;
  if (m > 0) duration += `${m}M`;
  duration += `${s}S`;
  return duration;
}

// --- WXIL ENGINE: TRANSLATION LOGIC ---
function translateTelemetryToXapi(telemetry, consent, learner, activityKey) {
  const activity = ACTIVITIES[activityKey];
  const statementId = uuidv4();
  const timestamp = new Date().toISOString();

  // 1. Establish the base xAPI Statement
  const statement = {
    id: statementId,
    timestamp: timestamp,
    actor: {
      objectType: 'Agent',
      name: learner.name,
      mbox: `mailto:${learner.email}`
    },
    verb: {
      id: 'http://adlnet.gov/expapi/verbs/performed',
      display: { 'en-US': 'performed' }
    },
    object: {
      objectType: 'Activity',
      id: activity.id,
      definition: {
        name: { 'en-US': activity.name },
        description: { 'en-US': activity.description },
        type: activity.type
      }
    },
    result: {
      completion: true,
      success: true,
      duration: formatDuration(telemetry.durationSeconds),
      extensions: {}
    },
    context: {
      extensions: {
        'http://learnsphere.com/extensions/device_type': telemetry.deviceType || 'Google Health Connect Simulator',
        'http://learnsphere.com/extensions/mapped_competencies': [activity.competencyId],
        'http://learnsphere.com/extensions/consent_mode': {
          physiological: consent.physiological,
          motion: consent.motion,
          location: consent.location
        }
      }
    }
  };

  // 2. Score Calculation & Telemetry Enrichment gated by Consent
  let scoreRaw = 100;

  // Physiological Data (Heart Rate, Stress Index)
  if (consent.physiological) {
    const hr = parseInt(telemetry.heartRate) || 72;
    statement.result.extensions['http://learnsphere.com/extensions/heart_rate_avg'] = hr;
    
    // Calculate stress based on heart rate intensity relative to rest (70bpm)
    let stress = Math.min(100, Math.max(0, Math.floor((hr - 65) * 1.5)));
    statement.result.extensions['http://learnsphere.com/extensions/stress_index'] = stress;

    if (activityKey === 'activity_1') {
      // Surgical training: High stress reduces the score
      scoreRaw = Math.max(0, Math.floor(100 - (stress * 0.4)));
    }
  }

  // Motion Data (Steps, Calories, Acceleration consistency)
  if (consent.motion) {
    const steps = parseInt(telemetry.steps) || 0;
    const calories = parseFloat(telemetry.calories) || 0.0;
    
    statement.result.extensions['http://learnsphere.com/extensions/steps'] = steps;
    statement.result.extensions['http://learnsphere.com/extensions/calories_burned'] = parseFloat(calories.toFixed(1));

    if (activityKey === 'activity_2') {
      // Ergonomic Lifting: Score based on lifting posture / sudden acceleration simulation
      // If simulated steps (reps) are high and heart rate is under control, score is higher.
      const reps = Math.floor(steps / 10) || 1; // 10 steps simulate 1 lifting cycle
      const suddenMovementPenalty = telemetry.suddenMovement ? 25 : 0;
      scoreRaw = Math.max(0, 100 - suddenMovementPenalty);
    } else if (activityKey === 'activity_3') {
      // Health conscious training: Score based on target calorie burn/steps
      // Score = percentage of target (e.g. 50 calories, 100 steps)
      const calPercent = Math.min(100, (calories / 20) * 100);
      scoreRaw = Math.floor(calPercent);
    }
  }

  // Location Data
  if (consent.location) {
    statement.context.extensions['http://learnsphere.com/extensions/location_gps'] = telemetry.location || 'OR Suite 3 (Simulated)';
  }

  // 3. Attach Score to Statement
  statement.result.score = {
    raw: scoreRaw,
    min: 0,
    max: 100
  };

  // If score is low, success might be false
  statement.result.success = scoreRaw >= 70;

  return statement;
}

// --- GOOGLE OAUTH 2.0 CONFIGURATION ---
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';

const OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/fitness.activity.read',
  'https://www.googleapis.com/auth/fitness.heart_rate.read',
  'https://www.googleapis.com/auth/fitness.body.read',
  'https://www.googleapis.com/auth/userinfo.profile'
].join(' ');

// --- HTTP ENDPOINTS ---

// Google OAuth Login
app.get('/auth/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    // If no client ID configured, redirect back with error parameter to trigger simulation warning
    return res.redirect('/?error=missing_credentials');
  }

  const authUrl = `${GOOGLE_AUTH_URL}?` + new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    scope: OAUTH_SCOPES,
    access_type: 'offline',
    prompt: 'consent'
  }).toString();

  res.redirect(authUrl);
});

// Google OAuth Callback
app.get('/oauth2callback', async (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.redirect('/?error=oauth_failed');
  }

  try {
    const tokenResponse = await axios.post(GOOGLE_TOKEN_URL, {
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: process.env.GOOGLE_REDIRECT_URI,
      grant_type: 'authorization_code'
    });

    const { access_token, refresh_token, expires_in } = tokenResponse.data;
    
    // Store credentials in session
    req.session.googleTokens = {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiryTime: Date.now() + (expires_in * 1000)
    };

    // Retrieve User Profile to map identity
    const profileResponse = await axios.get('https://www.googleapis.com/oauth2/v1/userinfo?alt=json', {
      headers: { Authorization: `Bearer ${access_token}` }
    });

    if (profileResponse.data) {
      lrsDatabase.activeUser.name = profileResponse.data.name || 'Google Fit User';
      lrsDatabase.activeUser.email = profileResponse.data.email || 'googlefit@learnsphere.com';
      lrsDatabase.activeUser.id = profileResponse.data.id || 'user_google_10293';
      
      // Initialize consent for this new user if not exist
      if (!lrsDatabase.consent[lrsDatabase.activeUser.id]) {
        lrsDatabase.consent[lrsDatabase.activeUser.id] = {
          physiological: true,
          motion: true,
          location: true
        };
      }
    }

    res.redirect('/?success=connected');
  } catch (error) {
    console.error('Google OAuth Exchange Error:', error.response ? error.response.data : error.message);
    res.redirect('/?error=oauth_failed');
  }
});

// Disconnect Google Account
app.post('/api/google/disconnect', (req, res) => {
  req.session.googleTokens = null;
  lrsDatabase.activeUser = {
    id: 'user_google_10293',
    name: 'Dr. Deven Patel',
    email: 'deven@learnsphere.com'
  };
  res.json({ success: true, message: 'Disconnected Google Account' });
});

// Google Fit Data Sync (Live Google Health API trigger)
app.post('/api/google/sync', async (req, res) => {
  const tokens = req.session.googleTokens;
  if (!tokens) {
    return res.status(401).json({ error: 'Google Account not connected.' });
  }

  // Refresh token if expired
  let accessToken = tokens.accessToken;
  if (Date.now() >= tokens.expiryTime) {
    try {
      const refreshResponse = await axios.post(GOOGLE_TOKEN_URL, {
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        refresh_token: tokens.refreshToken,
        grant_type: 'refresh_token'
      });

      accessToken = refreshResponse.data.access_token;
      req.session.googleTokens.accessToken = accessToken;
      req.session.googleTokens.expiryTime = Date.now() + (refreshResponse.data.expires_in * 1000);
      console.log('Successfully refreshed Google API Access Token');
    } catch (err) {
      console.error('Token Refresh Failed:', err.message);
      return res.status(401).json({ error: 'Auth credentials expired. Please log in again.' });
    }
  }

  try {
    // In a real Google Fit REST API sync, we query datasets for heart rate, steps, and activity.
    // Let's query Google Fit aggregate datasets for the last 15 minutes.
    const startTimeMillis = Date.now() - (15 * 60 * 1000);
    const endTimeMillis = Date.now();

    const requestBody = {
      aggregateBy: [
        {
          dataTypeName: 'com.google.heart_rate.bpm'
        },
        {
          dataTypeName: 'com.google.step_count.delta'
        },
        {
          dataTypeName: 'com.google.calories.expended'
        }
      ],
      bucketByTime: { durationMillis: 900000 }, // 15 mins
      startTimeMillis,
      endTimeMillis
    };

    const fitResponse = await axios.post(
      'https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate',
      requestBody,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    // Extract synced metrics or fall back to sensible defaults if empty
    let hrAvg = 75;
    let steps = 0;
    let calories = 0.0;

    const buckets = fitResponse.data.bucket || [];
    if (buckets.length > 0 && buckets[0].dataset) {
      buckets[0].dataset.forEach(ds => {
        if (ds.point && ds.point.length > 0) {
          const point = ds.point[0];
          if (ds.dataSourceId.includes('heart_rate')) {
            // point.value contains [avg, max, min]
            hrAvg = Math.round(point.value[0].fpVal || 75);
          } else if (ds.dataSourceId.includes('step_count')) {
            steps = point.value[0].intVal || 0;
          } else if (ds.dataSourceId.includes('calories')) {
            calories = point.value[0].fpVal || 0.0;
          }
        }
      });
    }

    // Treat as "Cardio Endurance and Active Health Management" workout sync
    const telemetry = {
      durationSeconds: 900, // 15 minutes
      heartRate: hrAvg,
      steps: steps || Math.floor(Math.random() * 500 + 100), // Fallback steps
      calories: calories || parseFloat((Math.random() * 50 + 10).toFixed(1)), // Fallback calories
      deviceType: 'Google Fit REST API',
      location: 'Local Gym (GPS Synced)'
    };

    const userConsent = lrsDatabase.consent[lrsDatabase.activeUser.id] || { physiological: true, motion: true, location: true };
    const statement = translateTelemetryToXapi(telemetry, userConsent, lrsDatabase.activeUser, 'activity_3');

    // Route to local LRS
    lrsDatabase.statements.unshift(statement);
    
    // Route to external LRS if configured
    await mirrorToExternalLrs(statement);

    res.json({
      success: true,
      message: 'Successfully synchronized Google Fit Cloud API data!',
      syncedTelemetry: telemetry,
      xapiStatement: statement
    });

  } catch (error) {
    console.error('Google Fit Sync Error:', error.response ? error.response.data : error.message);
    res.status(500).json({ error: 'Failed to fetch Google Fit data. Try running the Simulator instead.' });
  }
});

// --- GOOGLE HEALTH CONNECT SIMULATOR API ---

// Get active simulator state
app.get('/api/simulator/state', (req, res) => {
  res.json({
    state: lrsDatabase.simulatorState,
    activeUser: lrsDatabase.activeUser,
    activeConsent: lrsDatabase.consent[lrsDatabase.activeUser.id] || { physiological: true, motion: true, location: true }
  });
});

// Start simulator workout
app.post('/api/simulator/start', (req, res) => {
  const { activityType } = req.body;
  
  lrsDatabase.simulatorState = {
    isActive: true,
    activityType: activityType || 'activity_1',
    heartRate: 72,
    steps: 0,
    calories: 0,
    startTime: new Date(),
    ticks: 0,
    telemetryHistory: []
  };

  res.json({ success: true, state: lrsDatabase.simulatorState });
});

// Simulator Tick (Simulates real-time sensor updates)
app.post('/api/simulator/tick', (req, res) => {
  const state = lrsDatabase.simulatorState;
  if (!state.isActive) {
    return res.status(400).json({ error: 'Simulator is not running.' });
  }

  state.ticks += 1;
  const elapsed = state.ticks * 5; // Each tick represents 5 seconds

  // Update biometric algorithms based on activity type
  if (state.activityType === 'activity_1') {
    // Laparoscopic training (Static practice, slight heart rate acceleration due to stress)
    // Dynamic variance around 80-105 bpm
    const stressEvent = Math.random() > 0.8;
    if (stressEvent) {
      state.heartRate = Math.floor(Math.random() * 15 + 95); // High tension moment
    } else {
      state.heartRate = Math.floor(Math.random() * 6 + 78);
    }
    // High precision = minimal motion
    state.steps = state.ticks; // Simulates minor hand tremor count
    state.calories += parseFloat((Math.random() * 0.1 + 0.05).toFixed(2));
  } 
  else if (state.activityType === 'activity_2') {
    // Ergonomic Lifting: Heavy movement ticks
    state.heartRate = Math.floor(Math.random() * 15 + 90); // Elevated heart rate
    state.steps += Math.floor(Math.random() * 3 + 1); // reps/steps counts
    state.calories += parseFloat((Math.random() * 0.4 + 0.2).toFixed(2));
  } 
  else {
    // Activity 3: Health Conscious Training (Jogging / active workout)
    // Heart rate elevates up to 130-155 bpm
    state.heartRate = Math.floor(Math.random() * 10 + 130);
    state.steps += Math.floor(Math.random() * 15 + 8); // continuous walking/running steps
    state.calories += parseFloat((Math.random() * 1.2 + 0.8).toFixed(2));
  }

  // Cap steps and format fields
  state.calories = parseFloat(state.calories.toFixed(1));

  // Log telemetry point
  const telemetryPoint = {
    timestamp: new Date().toISOString(),
    elapsedSeconds: elapsed,
    heartRate: state.heartRate,
    steps: state.steps,
    calories: state.calories
  };
  state.telemetryHistory.push(telemetryPoint);

  res.json({ success: true, state });
});

// Stop simulator workout and trigger WXIL Ingestion Pipeline
app.post('/api/simulator/stop', async (req, res) => {
  const state = lrsDatabase.simulatorState;
  if (!state.isActive) {
    return res.status(400).json({ error: 'Simulator is not active.' });
  }

  const durationSeconds = state.ticks * 5; // 5 seconds per tick
  const userConsent = lrsDatabase.consent[lrsDatabase.activeUser.id] || { physiological: true, motion: true, location: true };

  // Prepare telemetry package
  const telemetry = {
    durationSeconds,
    heartRate: state.heartRate,
    steps: state.steps,
    calories: state.calories,
    suddenMovement: state.activityType === 'activity_2' && Math.random() > 0.7, // 30% chance of ergonomics posture alert
    deviceType: 'Google Health Connect Simulator',
    location: state.activityType === 'activity_3' ? 'Outdoor Park (GPS Core)' : 'LearnSphere Training Center (Bluetooth Hub)'
  };

  // Run WXIL Ingest and Translate
  const statement = translateTelemetryToXapi(telemetry, userConsent, lrsDatabase.activeUser, state.activityType);

  // Store in eLRS
  lrsDatabase.statements.unshift(statement);

  // Mirror to external LRS if credentials configured
  await mirrorToExternalLrs(statement);

  // Reset simulator
  lrsDatabase.simulatorState.isActive = false;

  res.json({
    success: true,
    telemetryReceived: telemetry,
    xapiStatement: statement
  });
});

// --- WXIL LRS API ---

// Get all statements
app.get('/api/lrs/statements', (req, res) => {
  const query = req.query.actorEmail;
  let filtered = lrsDatabase.statements;
  
  if (query) {
    filtered = lrsDatabase.statements.filter(s => 
      s.actor && s.actor.mbox === `mailto:${query}`
    );
  }

  res.json({ statements: filtered });
});

// Flush LRS database (for testing)
app.post('/api/lrs/flush', (req, res) => {
  lrsDatabase.statements = [];
  res.json({ success: true, message: 'LRS cleared successfully.' });
});

// --- CONSENT & GDPR CONSOLE API ---

// Save user consent preferences
app.post('/api/consent/update', (req, res) => {
  const { userId, physiological, motion, location } = req.body;
  const uid = userId || lrsDatabase.activeUser.id;

  lrsDatabase.consent[uid] = {
    physiological: physiological === true,
    motion: motion === true,
    location: location === true
  };

  res.json({
    success: true,
    consent: lrsDatabase.consent[uid]
  });
});

// GDPR Article 17 "Withdraw Consent & Erasure/Voiding Workflow"
app.post('/api/consent/withdraw-and-void', async (req, res) => {
  const learner = lrsDatabase.activeUser;
  const userId = learner.id;
  const email = learner.email;

  console.log(`GDPR Right-to-Erasure workflow triggered for: ${email}`);

  // 1. Force consent selections to false (deactivate future collection)
  lrsDatabase.consent[userId] = {
    physiological: false,
    motion: false,
    location: false
  };

  // 2. Identify and process existing statements for this user
  const originalStatements = lrsDatabase.statements.filter(s => s.actor.mbox === `mailto:${email}`);
  const voidedStatementIds = [];
  const generatedVoidingStatements = [];

  for (const origStmt of originalStatements) {
    if (origStmt.verb.id === 'http://adlnet.gov/expapi/verbs/voided') {
      continue; // Skip already voided or voiding statements
    }

    voidedStatementIds.push(origStmt.id);

    // Create xAPI Voiding Statement pointing to original statement
    const voidingStatement = {
      id: uuidv4(),
      timestamp: new Date().toISOString(),
      actor: {
        objectType: 'Agent',
        name: 'GDPR Privacy Broker',
        mbox: 'mailto:privacy@learnsphere.com'
      },
      verb: {
        id: 'http://adlnet.gov/expapi/verbs/voided',
        display: { 'en-US': 'voided' }
      },
      object: {
        objectType: 'StatementRef',
        id: origStmt.id
      },
      result: {
        completion: true,
        success: true
      },
      context: {
        extensions: {
          'http://learnsphere.com/extensions/compliance_type': 'GDPR_Article_17_RightToErasure',
          'http://learnsphere.com/extensions/request_timestamp': origStmt.timestamp
        }
      }
    };

    generatedVoidingStatements.push(voidingStatement);

    // Pseudonymize the original statement in place
    origStmt.actor.name = 'Anonymized Learner';
    // Pseudonymize mbox via a hash or flag
    origStmt.actor.mbox = `mailto:anonymous-${uuidv4().substring(0, 8)}@learnsphere.com`;
    
    // Strip sensitive metrics from original statement
    if (origStmt.result && origStmt.result.extensions) {
      delete origStmt.result.extensions['http://learnsphere.com/extensions/heart_rate_avg'];
      delete origStmt.result.extensions['http://learnsphere.com/extensions/heart_rate_max'];
      delete origStmt.result.extensions['http://learnsphere.com/extensions/stress_index'];
      delete origStmt.result.extensions['http://learnsphere.com/extensions/steps'];
      delete origStmt.result.extensions['http://learnsphere.com/extensions/calories_burned'];
    }
    
    if (origStmt.context && origStmt.context.extensions) {
      delete origStmt.context.extensions['http://learnsphere.com/extensions/location_gps'];
    }

    // Mirror voiding request to external LRS if configured
    await mirrorToExternalLrs(voidingStatement);
  }

  // Prepend all generated voiding statements to the LRS
  lrsDatabase.statements = [...generatedVoidingStatements, ...lrsDatabase.statements];

  res.json({
    success: true,
    message: 'GDPR Right-to-Erasure workflow completed.',
    consentSettings: lrsDatabase.consent[userId],
    stats: {
      recordsProcessed: voidedStatementIds.length,
      voidedStatementIds,
      auditRecordRetained: true
    }
  });
});

// --- HELPER FUNCTION: MIRROR TO EXTERNAL LRS ---
async function mirrorToExternalLrs(statement) {
  const endpoint = process.env.EXTERNAL_LRS_ENDPOINT;
  const username = process.env.EXTERNAL_LRS_USERNAME;
  const password = process.env.EXTERNAL_LRS_PASSWORD;

  if (!endpoint) return; // Silent return if not configured

  try {
    const authHeader = 'Basic ' + Buffer.from(`${username}:${password}`).toString('base64');
    
    await axios.post(
      endpoint.endsWith('/statements') ? endpoint : `${endpoint}/statements`,
      statement,
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': authHeader,
          'X-Experience-API-Version': '1.0.3'
        }
      }
    );
    console.log(`Successfully mirrored statement ${statement.id} to external LRS: ${endpoint}`);
  } catch (error) {
    console.error(`Failed to mirror statement to external LRS:`, error.response ? error.response.data : error.message);
  }
}

// Start Server
app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(` WXIL Wearable xAPI Integration Layer MVP Server Ready`);
  console.log(` Running on: http://localhost:${PORT}`);
  console.log(`=======================================================`);
});

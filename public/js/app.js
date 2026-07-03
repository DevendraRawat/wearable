// --- WXIL Client Application Logic ---

document.addEventListener('DOMContentLoaded', () => {
  // --- UI Elements ---
  const displayUserName = document.getElementById('display-user-name');
  const googleConnectionPill = document.getElementById('google-connection-pill');
  const connectionStatusPill = document.getElementById('connection-status-pill');
  const selectActivity = document.getElementById('select-activity');
  
  const btnConnectGoogle = document.getElementById('btn-connect-google');
  const btnSyncGoogle = document.getElementById('btn-sync-google');
  const btnDisconnectGoogle = document.getElementById('btn-disconnect-google');
  const oauthErrorMsg = document.getElementById('oauth-error-msg');
  
  const btnStartSim = document.getElementById('btn-start-sim');
  const btnStopSim = document.getElementById('btn-stop-sim');
  const simConsole = document.getElementById('simulator-console');
  const simDuration = document.getElementById('sim-duration');
  
  const sliderHr = document.getElementById('slider-hr');
  const valSliderHr = document.getElementById('val-slider-hr');
  const sliderSteps = document.getElementById('slider-steps');
  const valSliderSteps = document.getElementById('val-slider-steps');
  const labelSliderSteps = document.getElementById('label-slider-steps');
  
  const simErgoTriggerArea = document.getElementById('sim-ergo-trigger-area');
  const btnTriggerPostureError = document.getElementById('btn-trigger-posture-error');
  const postureAlertBadge = document.getElementById('posture-alert-badge');
  
  const jsonRawTelemetry = document.getElementById('json-raw-telemetry');
  const jsonXapiStatement = document.getElementById('json-xapi-statement');
  
  const enrichLearner = document.getElementById('enrich-learner');
  const enrichActivity = document.getElementById('enrich-activity');
  const enrichCompetency = document.getElementById('enrich-competency');
  const enrichConsent = document.getElementById('enrich-consent');
  
  const metricHr = document.getElementById('metric-hr');
  const metricStress = document.getElementById('metric-stress');
  const metricExtra = document.getElementById('metric-extra');
  const metricExtraUnit = document.getElementById('metric-extra-unit');
  const metricExpenditureBox = document.getElementById('metric-expenditure-box');
  
  const lrsFeed = document.getElementById('lrs-feed');
  const btnClearLrs = document.getElementById('btn-clear-lrs');
  const searchLrs = document.getElementById('search-lrs');
  
  const consentPhysiological = document.getElementById('consent-physiological');
  const consentMotion = document.getElementById('consent-motion');
  const consentLocation = document.getElementById('consent-location');
  const btnSaveConsent = document.getElementById('btn-save-consent');
  const btnWithdrawVoid = document.getElementById('btn-withdraw-void');
  
  const toast = document.getElementById('toast-notification');
  const toastMessage = document.getElementById('toast-message');

  // --- State Variables ---
  let biometricsChart = null;
  let activeUser = null;
  let simInterval = null;
  let elapsedSeconds = 0;
  let simPostureHazard = false;
  let chartDataPoints = [];
  let googleConnected = false;

  // --- INITIALIZATION ---
  initApp();

  function initApp() {
    checkUrlParams();
    initChart();
    fetchSimulatorState();
    fetchLrsStatements();
    setupEventListeners();
  }

  // Check URL params for OAuth status callbacks
  function checkUrlParams() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('success')) {
      showToast('Successfully authorized and connected Google Fit API!', 'success');
      // Clean URL
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (urlParams.has('error')) {
      const error = urlParams.get('error');
      if (error === 'missing_credentials') {
        oauthErrorMsg.classList.remove('alert-hidden');
        showToast('Google credentials missing in .env. Falling back to Simulator.', 'warning');
      } else {
        showToast('Google OAuth authentication failed.', 'danger');
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  // Setup live Chart.js
  function initChart() {
    const ctx = document.getElementById('biometricsChart').getContext('2d');
    
    biometricsChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Heart Rate (bpm)',
            borderColor: '#ff4a6b',
            backgroundColor: 'rgba(255, 74, 107, 0.1)',
            data: [],
            yAxisID: 'y-hr',
            tension: 0.3,
            fill: true
          },
          {
            label: 'Stress Index',
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.05)',
            data: [],
            yAxisID: 'y-stress',
            tension: 0.3,
            borderDash: [5, 5],
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { color: 'rgba(255, 255, 255, 0.03)' },
            ticks: { color: '#9ca3af', font: { size: 10 } }
          },
          'y-hr': {
            type: 'linear',
            position: 'left',
            min: 50,
            max: 180,
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            ticks: { color: '#9ca3af', font: { size: 10 } }
          },
          'y-stress': {
            type: 'linear',
            position: 'right',
            min: 0,
            max: 100,
            grid: { drawOnChartArea: false },
            ticks: { color: '#9ca3af', font: { size: 10 } }
          }
        },
        plugins: {
          legend: {
            labels: { color: '#f3f4f6', font: { size: 11 } }
          }
        }
      }
    });
  }

  // --- API CALLS ---

  // Get current simulator & user consent config
  async function fetchSimulatorState() {
    try {
      const response = await fetch('/api/simulator/state');
      const data = await response.json();
      
      activeUser = data.activeUser;
      displayUserName.textContent = activeUser.name;
      
      // Update Consent UI checkbox
      consentPhysiological.checked = data.activeConsent.physiological;
      consentMotion.checked = data.activeConsent.motion;
      consentLocation.checked = data.activeConsent.location;

      updateEnrichmentUI(data.activeConsent);

      // Handle OAuth visibility status
      // We can check backend session status in real-world, but for the MVP, 
      // if URL had connected, we know it's active. Let's make a mock session check.
      const hasTokens = window.location.href.includes('connected');
      if (hasTokens || data.activeUser.email.includes('google')) {
        googleConnected = true;
        googleConnectionPill.classList.remove('status-disconnected');
        googleConnectionPill.classList.add('status-connected');
        googleConnectionPill.innerHTML = '<i class="fa-brands fa-google"></i> Google Fit: Synchronized';
        btnConnectGoogle.classList.add('btn-hidden');
        btnDisconnectGoogle.classList.remove('btn-hidden');
        btnSyncGoogle.removeAttribute('disabled');
      }

      if (data.state.isActive) {
        // Resume simulation view
        resumeSimulator(data.state);
      }
    } catch (error) {
      console.error('Error fetching simulator state:', error);
    }
  }

  // Fetch xAPI statements from local LRS
  async function fetchLrsStatements() {
    try {
      const response = await fetch('/api/lrs/statements');
      const data = await response.json();
      renderLrsFeed(data.statements);
    } catch (error) {
      console.error('Error fetching LRS:', error);
    }
  }

  // Render LRS statements to UI list
  function renderLrsFeed(statements) {
    if (!statements || statements.length === 0) {
      lrsFeed.innerHTML = `
        <div class="lrs-placeholder">
          <i class="fa-solid fa-inbox"></i>
          <p>No Experiential xAPI statements logged in eLRS.</p>
        </div>`;
      return;
    }

    const searchTerm = searchLrs.value.toLowerCase().trim();

    lrsFeed.innerHTML = '';
    let matchCount = 0;

    statements.forEach(stmt => {
      // Build summary attributes
      const id = stmt.id;
      const time = new Date(stmt.timestamp).toLocaleTimeString();
      const date = new Date(stmt.timestamp).toLocaleDateString();
      const actorName = stmt.actor.name;
      const verbDisplay = stmt.verb.display['en-US'];
      const objectName = stmt.object.definition.name['en-US'];
      const success = stmt.result ? stmt.result.success : true;
      const score = stmt.result && stmt.result.score ? stmt.result.score.raw : null;
      
      const isVoided = stmt.verb.id.includes('voided');
      
      // Basic search filter match
      if (searchTerm) {
        const textToSearch = `${actorName} ${verbDisplay} ${objectName} ${id}`.toLowerCase();
        if (!textToSearch.includes(searchTerm)) return;
      }

      matchCount++;

      // Construct html representation
      const card = document.createElement('div');
      card.className = 'xapi-card';
      card.dataset.id = id;

      let statusClass = success ? 'status-pass' : 'status-fail';
      let statusIcon = success ? '<i class="fa-solid fa-check"></i>' : '<i class="fa-solid fa-xmark"></i>';
      if (isVoided) {
        statusClass = 'status-void';
        statusIcon = '<i class="fa-solid fa-ban"></i>';
      }

      let scoreDisplay = '';
      if (score !== null) {
        scoreDisplay = `<span class="xapi-score ${success ? 'score-pass' : 'score-fail'}">Score: ${score}/100</span>`;
      }

      card.innerHTML = `
        <div class="xapi-card-header">
          <div class="xapi-status-icon ${statusClass}">
            ${statusIcon}
          </div>
          <div class="xapi-summary">
            <span class="xapi-title">
              <span class="actor-name">${actorName}</span>
              <span class="verb-txt">${verbDisplay}</span>
              <span class="object-txt">${objectName}</span>
            </span>
            <span class="xapi-meta">
              <span><i class="fa-regular fa-clock"></i> ${date} ${time}</span>
              <span>ID: ...${id.substring(0, 8)}</span>
            </span>
          </div>
          ${scoreDisplay}
        </div>
        <div class="xapi-card-body">
          <pre class="xapi-json-pre">${JSON.stringify(stmt, null, 2)}</pre>
        </div>
      `;

      // Accordion click handler
      card.querySelector('.xapi-card-header').addEventListener('click', () => {
        card.classList.toggle('expanded');
      });

      lrsFeed.appendChild(card);
    });

    if (matchCount === 0 && searchTerm) {
      lrsFeed.innerHTML = `
        <div class="lrs-placeholder">
          <i class="fa-solid fa-circle-question"></i>
          <p>No statements matching your filter search.</p>
        </div>`;
    }
  }

  // Update WXIL Context Panel values
  function updateEnrichmentUI(consent) {
    if (activeUser) {
      enrichLearner.textContent = `${activeUser.name} (${activeUser.email})`;
    }

    const activityKey = selectActivity.value;
    const actMap = {
      activity_1: 'Surgical Laparoscopy Knot-tying',
      activity_2: 'Ergonomic Lifting safety',
      activity_3: 'Calorie conscious exercise'
    };
    enrichActivity.textContent = actMap[activityKey];

    const compMap = {
      activity_1: 'Surgical Precision & Stress Resilience',
      activity_2: 'Ergonomic Safety Compliance',
      activity_3: 'Active Lifestyle & Calorie Management'
    };
    enrichCompetency.textContent = compMap[activityKey];

    // Build consent label string
    const filters = [];
    if (!consent.physiological) filters.push('Physiological Striped');
    if (!consent.motion) filters.push('Motion Striped');
    if (!consent.location) filters.push('Location Striped');
    
    enrichConsent.innerHTML = filters.length === 0 
      ? '<span class="text-green"><i class="fa-solid fa-shield"></i> Standard (No Filters)</span>' 
      : `<span class="text-red"><i class="fa-solid fa-filter"></i> Stripping: ${filters.join(', ')}</span>`;
  }

  // Toggle layout labels based on simulator activity dropdown
  function adjustSimulatorLabels() {
    const activity = selectActivity.value;
    
    // UI elements depend on active activity
    if (activity === 'activity_1') {
      labelSliderSteps.innerHTML = '<i class="fa-solid fa-hand-holding"></i> Hand Micro-tremor count';
      sliderSteps.min = 0;
      sliderSteps.max = 200;
      sliderSteps.value = 5;
      valSliderSteps.textContent = '5 tremors';
      simErgoTriggerArea.classList.add('hidden');
      
      metricExtraUnit.textContent = 'tremors';
    } 
    else if (activity === 'activity_2') {
      labelSliderSteps.innerHTML = '<i class="fa-solid fa-person-walking"></i> Lifting repetitions';
      sliderSteps.min = 0;
      sliderSteps.max = 30;
      sliderSteps.value = 0;
      valSliderSteps.textContent = '0 reps';
      simErgoTriggerArea.classList.remove('hidden');
      
      metricExtraUnit.textContent = 'lifts';
    } 
    else {
      labelSliderSteps.innerHTML = '<i class="fa-solid fa-person-running"></i> Step Count';
      sliderSteps.min = 0;
      sliderSteps.max = 5000;
      sliderSteps.value = 100;
      valSliderSteps.textContent = '100 steps';
      simErgoTriggerArea.classList.add('hidden');
      
      metricExtraUnit.textContent = 'steps';
    }

    const consent = {
      physiological: consentPhysiological.checked,
      motion: consentMotion.checked,
      location: consentLocation.checked
    };
    updateEnrichmentUI(consent);
  }

  // --- EVENT LISTENERS SETUP ---
  function setupEventListeners() {
    
    // Select activity dropdown change
    selectActivity.addEventListener('change', () => {
      adjustSimulatorLabels();
    });

    // Slider inputs
    sliderHr.addEventListener('input', (e) => {
      valSliderHr.textContent = `${e.target.value} bpm`;
      metricHr.textContent = e.target.value;
      
      // Live calculate stress estimate on frontend
      const hr = parseInt(e.target.value);
      const stress = Math.min(100, Math.max(0, Math.floor((hr - 65) * 1.5)));
      metricStress.textContent = stress;
    });

    sliderSteps.addEventListener('input', (e) => {
      const activity = selectActivity.value;
      if (activity === 'activity_1') {
        valSliderSteps.textContent = `${e.target.value} tremors`;
        metricExtra.textContent = e.target.value;
      } else if (activity === 'activity_2') {
        valSliderSteps.textContent = `${e.target.value} reps`;
        metricExtra.textContent = e.target.value;
      } else {
        valSliderSteps.textContent = `${e.target.value} steps`;
        metricExtra.textContent = e.target.value;
      }
    });

    // Simulator control: START
    btnStartSim.addEventListener('click', async () => {
      const activityType = selectActivity.value;
      
      try {
        const response = await fetch('/api/simulator/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ activityType })
        });
        const data = await response.json();
        
        if (data.success) {
          resumeSimulator(data.state);
          showToast('Health Connect Simulator workout session started!', 'success');
        }
      } catch (err) {
        console.error(err);
      }
    });

    // Simulator control: STOP
    btnStopSim.addEventListener('click', async () => {
      stopSimulatorAndSubmit();
    });

    // Ergo posture warning trigger
    btnTriggerPostureError.addEventListener('click', () => {
      simPostureHazard = true;
      postureAlertBadge.classList.remove('hidden');
      showToast('Posture hazard simulation registered in telemetry!', 'warning');
      setTimeout(() => {
        postureAlertBadge.classList.add('hidden');
      }, 3000);
    });

    // Consent settings: SAVE
    btnSaveConsent.addEventListener('click', async () => {
      const consent = {
        userId: activeUser ? activeUser.id : null,
        physiological: consentPhysiological.checked,
        motion: consentMotion.checked,
        location: consentLocation.checked
      };

      try {
        const response = await fetch('/api/consent/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(consent)
        });
        const data = await response.json();
        if (data.success) {
          showToast('Privacy & Consent parameters updated.', 'success');
          updateEnrichmentUI(data.consent);
        }
      } catch (err) {
        console.error(err);
      }
    });

    // GDPR withdraw & void
    btnWithdrawVoid.addEventListener('click', async () => {
      const confirmAction = confirm("WARNING:\nThis initiates the GDPR Right to Erasure (Article 17) pipeline.\n\nThis will:\n1. Revoke all active consent channels.\n2. Scrub all physiological and performance biometrics from LRS logs.\n3. Publish xAPI Voiding Statements targeting your historical data.\n\nDo you wish to proceed?");
      if (!confirmAction) return;

      try {
        const response = await fetch('/api/consent/withdraw-and-void', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        const data = await response.json();
        
        if (data.success) {
          showToast('GDPR Erasure executed. Data voided and pseudonymized!', 'warning');
          
          // Disable consent checkboxes
          consentPhysiological.checked = false;
          consentMotion.checked = false;
          consentLocation.checked = false;

          updateEnrichmentUI(data.consentSettings);
          
          // Refresh statement feed immediately
          await fetchLrsStatements();
        }
      } catch (err) {
        console.error(err);
      }
    });

    // Synchronize Google Cloud Fit Data
    btnSyncGoogle.addEventListener('click', async () => {
      showToast('Contacting Google Health repository...', 'info');
      try {
        const response = await fetch('/api/google/sync', { method: 'POST' });
        const data = await response.json();
        
        if (data.success) {
          showToast('Google Fit cloud telemetry successfully synced!', 'success');
          
          // Render pipeline
          jsonRawTelemetry.textContent = JSON.stringify(data.syncedTelemetry, null, 2);
          jsonXapiStatement.textContent = JSON.stringify(data.xapiStatement, null, 2);
          
          // Refresh chart and LRS feed
          await fetchLrsStatements();
          
          // Add data point to chart
          const hr = data.syncedTelemetry.heartRate;
          const stress = Math.min(100, Math.max(0, Math.floor((hr - 65) * 1.5)));
          updateChartData('Sync', hr, stress);
        } else {
          showToast(data.error || 'Failed to sync Google data.', 'danger');
        }
      } catch (err) {
        showToast('Sync request error. Verify OAuth key configuration.', 'danger');
      }
    });

    // Disconnect Google Account
    btnDisconnectGoogle.addEventListener('click', async () => {
      try {
        const response = await fetch('/api/google/disconnect', { method: 'POST' });
        const data = await response.json();
        if (data.success) {
          showToast('Disconnected Google Health Account.', 'warning');
          googleConnectionPill.classList.remove('status-connected');
          googleConnectionPill.classList.add('status-disconnected');
          googleConnectionPill.innerHTML = '<i class="fa-brands fa-google"></i> Google Fit: Disconnected';
          btnConnectGoogle.classList.remove('btn-hidden');
          btnDisconnectGoogle.classList.add('btn-hidden');
          btnSyncGoogle.setAttribute('disabled', 'true');
          displayUserName.textContent = 'Dr. Deven Patel';
          activeUser = {
            id: 'user_google_10293',
            name: 'Dr. Deven Patel',
            email: 'deven@learnsphere.com'
          };
        }
      } catch (err) {
        console.error(err);
      }
    });

    // Clear LRS
    btnClearLrs.addEventListener('click', async () => {
      const confirmFlush = confirm("Clear all xAPI statements in LRS database?");
      if (!confirmFlush) return;

      try {
        const response = await fetch('/api/lrs/flush', { method: 'POST' });
        const data = await response.json();
        if (data.success) {
          showToast('eLRS cleared.', 'warning');
          fetchLrsStatements();
        }
      } catch (err) {
        console.error(err);
      }
    });

    // Search LRS inputs
    searchLrs.addEventListener('input', () => {
      fetchLrsStatements();
    });
  }

  // --- SIMULATION WORKFLOW LOOP ---

  function resumeSimulator(state) {
    // Select activity dropdown is locked during active training sessions
    selectActivity.setAttribute('disabled', 'true');
    btnStartSim.setAttribute('disabled', 'true');
    btnStopSim.removeAttribute('disabled');
    simConsole.classList.remove('console-disabled');
    
    // Unlock sliders
    sliderHr.removeAttribute('disabled');
    sliderSteps.removeAttribute('disabled');

    // Sync initial dropdown selection
    selectActivity.value = state.activityType;
    adjustSimulatorLabels();

    // Clear old chart
    biometricsChart.data.labels = [];
    biometricsChart.data.datasets[0].data = [];
    biometricsChart.data.datasets[1].data = [];
    biometricsChart.update();
    chartDataPoints = [];

    // Begin interval simulation
    // We run the interval faster (e.g. every 1.5 seconds) so that the MVP 
    // demonstrates values ticking dynamically without long delays.
    elapsedSeconds = state.ticks * 5;
    updateDurationText();

    connectionStatusPill.classList.remove('status-simulator');
    connectionStatusPill.classList.add('status-connected');
    connectionStatusPill.innerHTML = '<i class="fa-solid fa-heart-pulse"></i> Workout In Progress...';

    simInterval = setInterval(async () => {
      // Trigger tick on server
      try {
        const response = await fetch('/api/simulator/tick', { method: 'POST' });
        const data = await response.json();
        
        if (data.success) {
          const serverState = data.state;
          elapsedSeconds = serverState.ticks * 5;
          updateDurationText();

          // Sync sliders with server drift algorithms
          sliderHr.value = serverState.heartRate;
          valSliderHr.textContent = `${serverState.heartRate} bpm`;
          metricHr.textContent = serverState.heartRate;

          // Steps
          sliderSteps.value = serverState.steps;
          valSliderSteps.textContent = getStepsTextFormatted(serverState.steps);
          metricExtra.textContent = serverState.steps;

          // Stress index calculation
          const hrVal = parseInt(serverState.heartRate);
          const stressVal = Math.min(100, Math.max(0, Math.floor((hrVal - 65) * 1.5)));
          metricStress.textContent = stressVal;

          // Add to Chart
          const tickLabel = `${elapsedSeconds}s`;
          updateChartData(tickLabel, hrVal, stressVal);

          // Update pipeline ingestion window dynamically
          jsonRawTelemetry.textContent = JSON.stringify({
            ticks: serverState.ticks,
            elapsedSeconds: elapsedSeconds,
            heartRate: serverState.heartRate,
            steps: serverState.steps,
            calories: serverState.calories,
            postureAlert: simPostureHazard
          }, null, 2);
        }
      } catch (err) {
        console.error('Tick Error:', err);
      }
    }, 1500);
  }

  async function stopSimulatorAndSubmit() {
    if (simInterval) {
      clearInterval(simInterval);
      simInterval = null;
    }

    // Submit STOP request to backend
    try {
      const response = await fetch('/api/simulator/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      
      if (data.success) {
        showToast('Workout complete! Telemetry translated to xAPI statement.', 'success');
        
        // Reset controls
        selectActivity.removeAttribute('disabled');
        btnStartSim.removeAttribute('disabled');
        btnStopSim.setAttribute('disabled', 'true');
        simConsole.classList.add('console-disabled');
        
        sliderHr.setAttribute('disabled', 'true');
        sliderSteps.setAttribute('disabled', 'true');

        connectionStatusPill.classList.remove('status-connected');
        connectionStatusPill.classList.add('status-simulator');
        connectionStatusPill.innerHTML = '<i class="fa-solid fa-microchip"></i> Simulator Mode Active';

        // Render pipeline outputs
        jsonRawTelemetry.textContent = JSON.stringify(data.telemetryReceived, null, 2);
        jsonXapiStatement.textContent = JSON.stringify(data.xapiStatement, null, 2);

        // Reset indicators
        metricHr.textContent = '--';
        metricStress.textContent = '--';
        metricExtra.textContent = '--';
        simDuration.textContent = '00:00';
        simPostureHazard = false;

        // Refresh LRS statement feed
        await fetchLrsStatements();
      }
    } catch (err) {
      console.error(err);
    }
  }

  // --- CHART HELPERS ---
  function updateChartData(label, hr, stress) {
    if (biometricsChart) {
      // Limit to 20 data points
      if (biometricsChart.data.labels.length > 20) {
        biometricsChart.data.labels.shift();
        biometricsChart.data.datasets[0].data.shift();
        biometricsChart.data.datasets[1].data.shift();
      }
      
      biometricsChart.data.labels.push(label);
      biometricsChart.data.datasets[0].data.push(hr);
      biometricsChart.data.datasets[1].data.push(stress);
      biometricsChart.update();
    }
  }

  // --- OTHER HELPERS ---

  function updateDurationText() {
    const minutes = Math.floor(elapsedSeconds / 60);
    const seconds = elapsedSeconds % 60;
    const padMin = String(minutes).padStart(2, '0');
    const padSec = String(seconds).padStart(2, '0');
    simDuration.textContent = `${padMin}:${padSec}`;
  }

  function getStepsTextFormatted(val) {
    const activity = selectActivity.value;
    if (activity === 'activity_1') return `${val} tremors`;
    if (activity === 'activity_2') return `${val} reps`;
    return `${val} steps`;
  }

  // Toast notifier
  function showToast(message, type = 'success') {
    toastMessage.textContent = message;
    
    // Reset classes
    toast.className = 'toast';
    
    if (type === 'success') {
      toast.style.borderColor = 'rgba(16, 185, 129, 0.3)';
      toast.querySelector('i').className = 'fa-solid fa-circle-check text-green';
    } else if (type === 'warning') {
      toast.style.borderColor = 'rgba(245, 158, 11, 0.3)';
      toast.querySelector('i').className = 'fa-solid fa-circle-exclamation text-yellow';
      toast.querySelector('i').style.color = '#f59e0b';
    } else if (type === 'danger') {
      toast.style.borderColor = 'rgba(239, 68, 68, 0.3)';
      toast.querySelector('i').className = 'fa-solid fa-circle-xmark text-red';
      toast.querySelector('i').style.color = '#ef4444';
    } else {
      toast.style.borderColor = 'rgba(59, 130, 246, 0.3)';
      toast.querySelector('i').className = 'fa-solid fa-circle-info text-blue';
      toast.querySelector('i').style.color = '#3b82f6';
    }

    toast.classList.remove('hidden');
    
    setTimeout(() => {
      toast.classList.add('hidden');
    }, 4500);
  }
});

// =====================================================
//  CONFIGURATION — Replace both values before running
// =====================================================
const API_KEY     = 'af3dcbc7a22a91cd5ef843f7b5462b93';                       // Get free key → openweathermap.org
const WEBHOOK_URL = 'https://webhook.site/YOUR-UNIQUE-ID'; // Get free URL → webhook.site
// =====================================================

// In-memory log of all webhook events this session
const logEntries = [];

// ─────────────────────────────────────────────────────
//  UTILITY HELPERS
// ─────────────────────────────────────────────────────

/**
 * Show a DOM element by id (sets display: block)
 * @param {string} id
 */
function show(id) {
  document.getElementById(id).style.display = 'block';
}

/**
 * Hide a DOM element by id
 * @param {string} id
 */
function hide(id) {
  document.getElementById(id).style.display = 'none';
}

/**
 * Set the textContent of a DOM element
 * @param {string} id
 * @param {string|number} value
 */
function setText(id, value) {
  document.getElementById(id).textContent = value;
}

/**
 * Display an error message and hide other panels
 * @param {string} message
 */
function showError(message) {
  hide('loading');
  hide('result');
  const errorEl = document.getElementById('error');
  errorEl.textContent = message;
  errorEl.style.display = 'block';
}

// ─────────────────────────────────────────────────────
//  MAIN AJAX FUNCTION
//  Called when the user clicks Search or presses Enter
// ─────────────────────────────────────────────────────

/**
 * Fetch weather data from OpenWeatherMap using AJAX (fetch API)
 * and update the DOM without reloading the page.
 */
async function getWeather() {
  const cityInput = document.getElementById('city-input');
  const city = cityInput.value.trim();

  // Do nothing if input is empty
  if (!city) {
    cityInput.focus();
    return;
  }

  // Reset UI to loading state
  hide('error');
  hide('result');
  show('loading');

  // Build the API request URL
  const url =
    `https://api.openweathermap.org/data/2.5/weather` +
    `?q=${encodeURIComponent(city)}` +
    `&appid=${API_KEY}` +
    `&units=metric`;

  try {
    // ── AJAX CALL ──────────────────────────────────
    // fetch() sends an asynchronous HTTP GET request.
    // The page does NOT reload — this is the core of AJAX.
    const response = await fetch(url);
    // ──────────────────────────────────────────────

    // Handle HTTP error codes from the API
    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Invalid API key. Check your OpenWeatherMap key.');
      }
      if (response.status === 404) {
        throw new Error(`City "${city}" not found. Please check the spelling.`);
      }
      throw new Error(`API error: ${response.status}`);
    }

    // Parse JSON response body
    const data = await response.json();

    // ── UPDATE THE DOM ─────────────────────────────
    // Inject API data into the page without any reload

    setText('city-name',   data.name);
    setText('country',     `${data.sys.country} · ${new Date().toLocaleTimeString()}`);
    setText('temp',        Math.round(data.main.temp));
    setText('description', data.weather[0].description);
    setText('humidity',    data.main.humidity);
    setText('wind',        Math.round(data.wind.speed * 3.6)); // m/s → km/h
    setText('feels-like',  Math.round(data.main.feels_like));
    setText('pressure',    data.main.pressure);
    setText('visibility',  (data.visibility / 1000).toFixed(1)); // m → km
    setText('clouds',      data.clouds.all);

    // Set weather icon from OpenWeatherMap CDN
    const iconEl  = document.getElementById('weather-icon');
    iconEl.src    = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
    iconEl.alt    = data.weather[0].description;
    // ──────────────────────────────────────────────

    // Reveal result panel, hide loader
    hide('loading');
    show('result');

    // ── WEBHOOK POST ───────────────────────────────
    // After every successful search, fire a POST request
    // to the configured webhook URL with the weather payload.
    sendWebhook({
      event:       'weather_search',
      city:        data.name,
      country:     data.sys.country,
      temperature: Math.round(data.main.temp),
      description: data.weather[0].description,
      humidity:    data.main.humidity,
      wind_kmh:    Math.round(data.wind.speed * 3.6),
      timestamp:   new Date().toISOString()
    });
    // ──────────────────────────────────────────────

  } catch (err) {
    showError(err.message || 'Something went wrong. Please try again.');
  }
}

// ─────────────────────────────────────────────────────
//  WEBHOOK FUNCTION
//  Sends a POST request to an external endpoint
//  to demonstrate webhook-style event notification
// ─────────────────────────────────────────────────────

/**
 * POST weather search data to the configured webhook URL.
 * This demonstrates how webhooks push event data to external services.
 *
 * @param {Object} payload - The weather data to send
 */
async function sendWebhook(payload) {
  const timestamp = new Date().toLocaleTimeString();
  const logEntry  =
    `[${timestamp}] POST → ${payload.city}, ${payload.country} · ${payload.temperature}°C`;

  try {
    // ── WEBHOOK POST CALL ──────────────────────────
    // This sends an HTTP POST with a JSON body to the
    // webhook URL — simulating real-world event delivery.
    await fetch(WEBHOOK_URL, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload)
    });
    // ──────────────────────────────────────────────

    addLog(logEntry + ' ✓', 'success');

  } catch (e) {
    // Webhook failure is non-critical — the weather result
    // is already displayed. Just log a warning.
    addLog(logEntry + ' (webhook unreachable)', 'warn');
  }
}

// ─────────────────────────────────────────────────────
//  WEBHOOK LOG RENDERER
//  Appends a new entry to the on-page activity log
// ─────────────────────────────────────────────────────

/**
 * Add a new entry to the webhook event log panel.
 *
 * @param {string} message  - The log message to display
 * @param {'success'|'warn'} type - Controls the text color
 */
function addLog(message, type) {
  logEntries.push({ message, type });

  const logEl = document.getElementById('webhook-log');

  // Keep only the most recent 6 entries in view
  logEl.innerHTML = logEntries
    .slice(-6)
    .map(entry => {
      const color = entry.type === 'warn' ? '#facc15' : '#4ade80';
      return `<div class="log-entry" style="color:${color}">${entry.message}</div>`;
    })
    .join('');

  // Auto-scroll to the newest entry
  logEl.scrollTop = logEl.scrollHeight;
}
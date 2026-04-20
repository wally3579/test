'use strict';

const OAUTH_CONFIG = {
  authorizationEndpoint: 'https://claude.com/cai/oauth/authorize',
  tokenEndpoint: 'https://claude.com/cai/oauth/token',
  clientId: '9d1c250a-e61b-44d9-88ed-5944d1962f5e',
  redirectUri: window.location.origin + window.location.pathname.replace(/\/$/, ''),
  scopes: [
    'user:profile',
    'user:inference',
    'user:sessions:claude_code',
    'user:mcp_servers',
    'user:file_upload',
  ],
};

// ── PKCE helpers ──────────────────────────────────────────────────────────────

function base64UrlEncode(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function generateCodeVerifier() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return base64UrlEncode(bytes);
}

async function generateCodeChallenge(verifier) {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(digest);
}

function generateState() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return base64UrlEncode(bytes);
}

// ── Storage helpers ───────────────────────────────────────────────────────────

const oauthStore = {
  saveSession: (key, value) => sessionStorage.setItem('oauth_' + key, value),
  loadSession: (key) => sessionStorage.getItem('oauth_' + key),
  clearSession: (key) => sessionStorage.removeItem('oauth_' + key),
  saveToken: (tokenData) => localStorage.setItem('oauth_token', JSON.stringify(tokenData)),
  loadToken: () => JSON.parse(localStorage.getItem('oauth_token') || 'null'),
  clearToken: () => localStorage.removeItem('oauth_token'),
};

// ── OAuth flow ────────────────────────────────────────────────────────────────

async function oauthAuthorize() {
  const codeVerifier = await generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateState();

  oauthStore.saveSession('code_verifier', codeVerifier);
  oauthStore.saveSession('state', state);

  const params = new URLSearchParams({
    code:                 'true',
    client_id:            OAUTH_CONFIG.clientId,
    response_type:        'code',
    scope:                OAUTH_CONFIG.scopes.join(' '),
    code_challenge:       codeChallenge,
    code_challenge_method:'S256',
    state,
    redirect_uri:         OAUTH_CONFIG.redirectUri,
  });

  window.location.href = `${OAUTH_CONFIG.authorizationEndpoint}?${params}`;
}

async function oauthExchangeCode(code) {
  const codeVerifier = oauthStore.loadSession('code_verifier');
  if (!codeVerifier) throw new Error('Missing code verifier');

  const body = new URLSearchParams({
    grant_type:    'authorization_code',
    code,
    redirect_uri:  OAUTH_CONFIG.redirectUri,
    client_id:     OAUTH_CONFIG.clientId,
    code_verifier: codeVerifier,
  });

  const res = await fetch(OAUTH_CONFIG.tokenEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Token exchange failed: ${err}`);
  }

  const tokenData = await res.json();
  tokenData.obtained_at = Date.now();
  oauthStore.saveToken(tokenData);
  oauthStore.clearSession('code_verifier');
  oauthStore.clearSession('state');
  return tokenData;
}

// Returns true if the page URL contains an OAuth callback code and the state matches.
async function oauthHandleCallback() {
  const params = new URLSearchParams(window.location.search);
  const code  = params.get('code');
  const state = params.get('state');
  const error = params.get('error');

  if (error) {
    console.error('OAuth error:', error, params.get('error_description'));
    oauthStore.clearSession('code_verifier');
    oauthStore.clearSession('state');
    return false;
  }

  if (!code) return false;

  const storedState = oauthStore.loadSession('state');
  if (!storedState || state !== storedState) {
    console.error('OAuth state mismatch – possible CSRF');
    return false;
  }

  await oauthExchangeCode(code);
  // Remove OAuth params from URL without triggering a reload
  const clean = window.location.pathname;
  window.history.replaceState({}, document.title, clean);
  return true;
}

function oauthIsAuthorized() {
  const token = oauthStore.loadToken();
  if (!token) return false;
  if (token.expires_in) {
    const expiresAt = token.obtained_at + token.expires_in * 1000;
    if (Date.now() >= expiresAt) {
      oauthStore.clearToken();
      return false;
    }
  }
  return true;
}

function oauthGetAccessToken() {
  const token = oauthStore.loadToken();
  return token ? token.access_token : null;
}

function oauthLogout() {
  oauthStore.clearToken();
  oauthStore.clearSession('code_verifier');
  oauthStore.clearSession('state');
}

// ── Auth UI ───────────────────────────────────────────────────────────────────

function renderAuthButton() {
  const container = document.getElementById('auth-container');
  if (!container) return;

  if (oauthIsAuthorized()) {
    container.innerHTML = `
      <span class="auth-status auth-status--connected">接続済み</span>
      <button class="auth-btn auth-btn--logout" id="btn-oauth-logout">ログアウト</button>
    `;
    container.querySelector('#btn-oauth-logout').addEventListener('click', () => {
      oauthLogout();
      renderAuthButton();
    });
  } else {
    container.innerHTML = `
      <button class="auth-btn auth-btn--login" id="btn-oauth-login">Claude でログイン</button>
    `;
    container.querySelector('#btn-oauth-login').addEventListener('click', () => {
      oauthAuthorize();
    });
  }
}

// ── Initialise on page load ───────────────────────────────────────────────────

(async function initOAuth() {
  const callbackHandled = await oauthHandleCallback();
  if (callbackHandled) {
    renderAuthButton();
  } else {
    renderAuthButton();
  }
})();

/**
 * Client B Student Portal — Central Configuration & Shared Utilities
 * Loaded via standard <script src="config.js"></script> (non-module).
 */
(function (global) {
  'use strict';

  var API_BASE_URL = 'https://uncounted-agonize-paternal.ngrok-free.dev';

  var CONFIG = Object.freeze({
    API_BASE_URL: API_BASE_URL,
    LOGIN_URL: API_BASE_URL + '/webhook/login',
    SHEETS_URL: API_BASE_URL + '/webhook/sheets',
    RECORDINGS_URL: API_BASE_URL + '/webhook/recordings',
    FORGOT_PASSWORD_URL: API_BASE_URL + '/webhook/forgot-password',
    RESET_PASSWORD_URL: API_BASE_URL + '/webhook/reset-password',
    CHANGE_PASSWORD_URL: API_BASE_URL + '/webhook/change-password',
    ADMIN_FORM_URL: API_BASE_URL + '/form/admin-student',
    SUPPORT_EMAIL: 'support@clientb.com',
    STORAGE_KEYS: Object.freeze({
      TOKEN: 'portal_token',
      USER: 'portal_user',
      MUST_CHANGE_PASSWORD: 'portal_must_change_password',
      RESET_IDENTIFIER: 'portal_reset_identifier'
    })
  });

  function isTruthyFlag(value) {
    if (value === true) return true;
    if (typeof value === 'string') {
      return value.trim().toLowerCase() === 'true';
    }
    return false;
  }

  function getAuthToken() {
    try {
      return localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN) || '';
    } catch (_err) {
      return '';
    }
  }

  function getStoredUser() {
    try {
      var raw = localStorage.getItem(CONFIG.STORAGE_KEYS.USER);
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function setStoredUser(user) {
    try {
      localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(user || {}));
    } catch (_err) {
      // Ignore storage quota errors
    }
  }

  function clearPortalSession() {
    try {
      localStorage.removeItem(CONFIG.STORAGE_KEYS.TOKEN);
      localStorage.removeItem(CONFIG.STORAGE_KEYS.USER);
      localStorage.removeItem(CONFIG.STORAGE_KEYS.MUST_CHANGE_PASSWORD);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  /**
   * Central fetch wrapper enforcing ngrok header, JSON content-type,
   * Bearer auth, and automatic 401 session-expired handling.
   */
  async function apiFetch(url, options) {
    var opts = options || {};
    var method = (opts.method || 'GET').toUpperCase();
    var headers = Object.assign(
      {
        'ngrok-skip-browser-warning': 'true'
      },
      opts.headers || {}
    );

    if (opts.auth) {
      var token = getAuthToken();
      if (token) {
        headers['Authorization'] = 'Bearer ' + token;
      }
    }

    var body = opts.body;
    if (
      body !== undefined &&
      body !== null &&
      typeof body === 'object' &&
      (typeof FormData === 'undefined' || !(body instanceof FormData))
    ) {
      if (!headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
      body = JSON.stringify(body);
    } else if (method === 'POST' && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    var response;
    try {
      response = await fetch(url, {
        method: method,
        headers: headers,
        body: method === 'GET' || method === 'HEAD' ? undefined : body
      });
    } catch (_networkError) {
      var netErr = new Error('Unable to reach the server. Please check your internet connection and try again.');
      netErr.isNetworkError = true;
      throw netErr;
    }

    if (opts.auth && response.status === 401) {
      clearPortalSession();
      global.location.replace('index.html?session=expired');
      var authErr = new Error('Your session has expired. Please log in again.');
      authErr.status = 401;
      authErr.isAuthExpired = true;
      throw authErr;
    }

    var rawText = '';
    var data = {};
    try {
      rawText = await response.text();
      if (rawText) {
        data = JSON.parse(rawText);
      }
    } catch (_parseErr) {
      data = rawText ? { message: rawText } : {};
    }

    if (!response.ok) {
      var serverMessage =
        (data && (data.message || data.error || data.detail)) ||
        'Request failed (HTTP ' + response.status + '). Please try again.';
      var apiErr = new Error(serverMessage);
      apiErr.status = response.status;
      apiErr.data = data;
      throw apiErr;
    }

    return data;
  }

  function showAlert(element, message, variant) {
    if (!element) return;
    var textEl = element.querySelector('[data-alert-text]') || element;
    textEl.textContent = message;
    element.classList.remove('alert--error', 'alert--success', 'alert--warning', 'is-hidden');
    if (variant) {
      element.classList.add('alert--' + variant);
    }
    element.hidden = false;
  }

  function hideAlert(element) {
    if (!element) return;
    element.hidden = true;
    element.classList.add('is-hidden');
    var textEl = element.querySelector('[data-alert-text]');
    if (textEl) {
      textEl.textContent = '';
    }
  }

  function setButtonLoading(button, isLoading, loadingLabel) {
    if (!button) return;
    var textSpan = button.querySelector('[data-btn-label]');
    if (isLoading) {
      if (textSpan && !button.dataset.originalLabel) {
        button.dataset.originalLabel = textSpan.textContent;
      }
      if (textSpan && loadingLabel) {
        textSpan.textContent = loadingLabel;
      }
      button.disabled = true;
      button.classList.add('is-loading');
      button.setAttribute('aria-busy', 'true');
    } else {
      if (textSpan && button.dataset.originalLabel) {
        textSpan.textContent = button.dataset.originalLabel;
      }
      button.disabled = false;
      button.classList.remove('is-loading');
      button.removeAttribute('aria-busy');
    }
  }

  function initPasswordToggles(root) {
    var scope = root || document;
    var buttons = scope.querySelectorAll('[data-password-toggle]');
    buttons.forEach(function (btn) {
      if (btn.dataset.bound === 'true') return;
      btn.dataset.bound = 'true';

      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-password-toggle');
        var input = targetId ? document.getElementById(targetId) : null;
        if (!input) return;

        var isVisible = input.type !== 'text';
        input.type = isVisible ? 'text' : 'password';
        btn.setAttribute('aria-pressed', isVisible ? 'true' : 'false');
        btn.setAttribute('aria-label', isVisible ? 'Hide password' : 'Show password');
      });
    });
  }

  function resetPasswordToggles(root) {
    var scope = root || document;
    var buttons = scope.querySelectorAll('[data-password-toggle]');
    buttons.forEach(function (btn) {
      var targetId = btn.getAttribute('data-password-toggle');
      var input = targetId ? document.getElementById(targetId) : null;
      if (input) {
        input.type = 'password';
      }
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'Show password');
    });
  }

  function initFooterLinks() {
    var emailLinks = document.querySelectorAll('[data-support-email]');
    emailLinks.forEach(function (link) {
      link.href = 'mailto:' + CONFIG.SUPPORT_EMAIL;
      link.textContent = CONFIG.SUPPORT_EMAIL;
    });

    var adminLinks = document.querySelectorAll('[data-admin-portal]');
    adminLinks.forEach(function (link) {
      link.href = CONFIG.ADMIN_FORM_URL;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    });
  }

  function initStaggerFallback() {
    var supportsSiblingIndex =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('animation-delay: calc(sibling-index() * 0.1s)');

    if (supportsSiblingIndex) return;

    var groups = document.querySelectorAll('.stagger-group');
    groups.forEach(function (group) {
      var children = group.children;
      for (var i = 0; i < children.length; i++) {
        children[i].style.setProperty('--sibling-index', String(i + 1));
      }
    });
  }

  function linkFieldError(input, show) {
    var errorId = input.dataset ? input.dataset.error : '';
    if (!errorId) return;
    var ids = (input.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter(function (id) {
        return id && id !== errorId;
      });
    if (show) {
      ids.push(errorId);
    }
    if (ids.length) {
      input.setAttribute('aria-describedby', ids.join(' '));
    } else {
      input.removeAttribute('aria-describedby');
    }
  }

  function setFieldError(input, message) {
    if (!input) return;
    var errorId = input.dataset ? input.dataset.error : '';
    var errorEl = errorId ? document.getElementById(errorId) : null;

    if (message) {
      input.setAttribute('aria-invalid', 'true');
      input.classList.add('is-field-invalid');
      linkFieldError(input, true);
      if (errorEl) {
        var msgNode = errorEl.querySelector('[data-error-text]') || errorEl;
        msgNode.textContent = message;
        errorEl.hidden = false;
      }
    } else {
      input.setAttribute('aria-invalid', 'false');
      input.classList.remove('is-field-invalid');
      linkFieldError(input, false);
      if (errorEl) {
        errorEl.hidden = true;
      }
    }
  }

  function clearFormErrors(form) {
    if (!form) return;
    var fields = form.querySelectorAll('input, select, textarea');
    fields.forEach(function (field) {
      setFieldError(field, '');
    });
  }

  function bindAutoClearFieldErrors(form) {
    if (!form) return;
    form.addEventListener('input', function (event) {
      var target = event.target;
      if (target && target.matches && target.matches('input, select, textarea')) {
        if (target.classList.contains('is-field-invalid')) {
          setFieldError(target, '');
        }
      }
    });
  }

  function isSafeHttpUrl(urlString) {
    if (typeof urlString !== 'string') return false;
    var trimmed = urlString.trim();
    if (!trimmed) return false;
    try {
      var parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_err) {
      return false;
    }
  }

  // Feature-detect top-layer exit animation support (Chrome 117+ supports both overlay & discrete display)
  var cachedSupportsDisplayTransition;
  function canTransitionDisplay() {
    if (cachedSupportsDisplayTransition !== undefined) {
      return cachedSupportsDisplayTransition;
    }
    if (
      typeof CSS === 'undefined' ||
      typeof CSS.supports !== 'function' ||
      !CSS.supports('transition-behavior', 'allow-discrete') ||
      !document.body
    ) {
      cachedSupportsDisplayTransition = false;
      return false;
    }
    var probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return cachedSupportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return (
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      CSS.supports('overlay', 'auto') &&
      canTransitionDisplay()
    );
  }

  async function closeModalDialog(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      var animations = dialog.getAnimations ? dialog.getAnimations({ subtree: true }) : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(
            animations.map(function (anim) {
              return anim.finished;
            })
          ),
          new Promise(function (resolve) {
            setTimeout(resolve, 450);
          })
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initFooterLinks();
    initPasswordToggles(document);
    initStaggerFallback();
  });

  global.CONFIG = CONFIG;
  global.PortalUtils = {
    isTruthyFlag: isTruthyFlag,
    getAuthToken: getAuthToken,
    getStoredUser: getStoredUser,
    setStoredUser: setStoredUser,
    clearPortalSession: clearPortalSession,
    apiFetch: apiFetch,
    showAlert: showAlert,
    hideAlert: hideAlert,
    setButtonLoading: setButtonLoading,
    initPasswordToggles: initPasswordToggles,
    resetPasswordToggles: resetPasswordToggles,
    setFieldError: setFieldError,
    clearFormErrors: clearFormErrors,
    bindAutoClearFieldErrors: bindAutoClearFieldErrors,
    isSafeHttpUrl: isSafeHttpUrl,
    closeModalDialog: closeModalDialog
  };
})(window);

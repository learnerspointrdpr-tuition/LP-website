/* Learners' Point shared frontend script */
(function (window) {
  const KEY = 'lp_user';
  const ACTION_KEY = 'lp_action_submitted_once';

  function getSession() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); }
    catch { return null; }
  }
  function setSession(payload) { localStorage.setItem(KEY, JSON.stringify(payload)); }
  function clearSession() { localStorage.removeItem(KEY); }
  function isSessionValid(session) { return !!(session && session.expiresAt && Date.now() < Number(session.expiresAt)); }
  function requireElements(selectors) { return selectors.map((selector) => document.querySelector(selector)); }

  function trackEvent(event, metadata = {}) {
    fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, page: window.location.pathname, metadata })
    }).catch(() => {});
  }

  async function requestOtp({ email = '', phone = '', source = 'form' }) {
    const res = await fetch('/api/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phone, source })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Unable to request OTP');
    return data;
  }

  async function verifyOtp({ email = '', phone = '', otp = '' }) {
    const res = await fetch('/api/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, phone, otp })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'OTP verification failed');
    return data;
  }

  async function verifyFormWithOtp(details, source) {
    const email = String(details.email || details.Email || '').trim();
    const phone = String(details.phone || details.Phone || details['Phone Number'] || '').trim();
    if (!email && !phone) throw new Error('Email or phone is required for OTP verification');

    const otpRes = await requestOtp({ email, phone, source });
    const devHint = otpRes.devOtp ? `\n(Dev OTP: ${otpRes.devOtp})` : '';
    const promptMsg = `Enter the OTP sent to your ${email ? 'email' : 'phone'}.${devHint}`;
    const otp = window.prompt(promptMsg, '');
    if (!otp) throw new Error('OTP entry cancelled');

    const verified = await verifyOtp({ email, phone, otp: otp.trim() });
    return verified.otpVerificationToken || '';
  }

  async function submitLead(payload) {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Submission failed');
    }
    return res.json();
  }

  function bindSimpleForm(formSelector, messageSelector, successMsg = 'Submitted successfully.', source = 'general_form') {
    const form = document.querySelector(formSelector);
    const message = document.querySelector(messageSelector);
    if (!form || !message) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fields = [...form.querySelectorAll('input, select, textarea')];
      const details = {};
      fields.forEach((field, i) => {
        const key = field.name || field.id || field.placeholder || `field_${i + 1}`;
        details[key] = field.value.trim();
      });

      try {
        message.textContent = 'Verifying OTP...';
        const otpVerificationToken = await verifyFormWithOtp(details, source);
        message.textContent = 'OTP verified. Submitting...';
        await submitLead({ source, action: source, details, otpVerificationToken });
        trackEvent('lead_submitted', { source });
        message.textContent = successMsg;
        form.reset();
      } catch (err) {
        message.textContent = `Unable to submit: ${err.message}`;
      }
    });
  }

  function initAccordion(selector = '.faq-item') {
    document.querySelectorAll(selector).forEach((item) => {
      const btn = item.querySelector('.faq-q');
      if (!btn) return;
      btn.addEventListener('click', () => item.classList.toggle('open'));
    });
  }

  function initActionButtons() {
    const modal = document.getElementById('actionModal');
    const form = document.getElementById('actionForm');
    const title = document.getElementById('actionTitle');
    const actionInput = document.getElementById('actionType');
    const msg = document.getElementById('actionMsg');
    if (!modal || !form || !title || !actionInput || !msg) return;

    document.querySelectorAll('.action-trigger').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        trackEvent('cta_click', { action: btn.dataset.action || 'join_now' });
        if (localStorage.getItem(ACTION_KEY) === 'true') {
          alert('You have already completed one action (register/enroll/book/RSVP). It is allowed only once.');
          return;
        }
        const action = btn.dataset.action || 'join_now';
        const ok = confirm(`Do you want to ${action.replace('_', ' ')}?`);
        if (!ok) return;
        actionInput.value = action;
        title.textContent = `Complete: ${action.replaceAll('_', ' ').toUpperCase()}`;
        modal.showModal();
      });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (localStorage.getItem(ACTION_KEY) === 'true') {
        msg.textContent = 'Action already completed once from this device.';
        return;
      }

      const payload = {
        source: 'action_modal',
        action: actionInput.value,
        details: {
          name: document.getElementById('actionName').value.trim(),
          phone: document.getElementById('actionPhone').value.trim(),
          email: document.getElementById('actionEmail').value.trim(),
          class: document.getElementById('actionClass').value.trim(),
          notes: document.getElementById('actionNotes').value.trim()
        }
      };

      try {
        msg.textContent = 'Verifying OTP...';
        const otpVerificationToken = await verifyFormWithOtp(payload.details, 'action_modal');
        msg.textContent = 'OTP verified. Submitting...';
        await submitLead({ ...payload, otpVerificationToken });
        trackEvent('lead_submitted', { source: 'action_modal', action: payload.action });
        localStorage.setItem(ACTION_KEY, 'true');
        msg.textContent = 'Success! Your request has been recorded and shared with the owner.';
        form.reset();
      } catch (err) {
        msg.textContent = `Could not submit: ${err.message}`;
      }
    });

    document.querySelectorAll('[data-close-modal]').forEach((el) => {
      el.addEventListener('click', () => modal.close());
    });
  }

  async function createPaymentOrder(payload) {
    const res = await fetch('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Payment order failed');
    trackEvent('payment_order_created', { provider: data.provider || 'unknown' });
    return data;
  }

  async function loadInstagramFeed(containerSelector, limit = 6) {
    const container = document.querySelector(containerSelector);
    if (!container) return;
    try {
      const res = await fetch('/api/social/instagram-feed');
      const data = await res.json();
      const items = (data.items || []).slice(0, limit);
      if (!items.length) return;
      container.innerHTML = items.map((item) => `<a class="insta-post" href="${item.permalink || '#'}" target="_blank" rel="noopener"><span>${item.caption || 'Instagram post'}</span></a>`).join('');
    } catch {
      // fallback silently
    }
  }

  function bootAutoTracking() {
    trackEvent('page_view', { path: window.location.pathname });
  }

  window.LPApp = {
    getSession,
    setSession,
    clearSession,
    isSessionValid,
    requireElements,
    bindSimpleForm,
    initAccordion,
    initActionButtons,
    trackEvent,
    createPaymentOrder,
    loadInstagramFeed
  };

  bootAutoTracking();
})(window);

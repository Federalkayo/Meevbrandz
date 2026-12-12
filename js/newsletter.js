/*
 * Meevbrandz — public newsletter subscribe section (Phase 1)
 *
 * Injects one subscribe section directly above the site footer on any page
 * that loads this file. It talks to Supabase only through the public
 * newsletter_subscribe() database function, which can insert a pending
 * subscriber but cannot read anything back. The anon key below is public by
 * design (it is already in admin.html and index.html).
 */
(function () {
    'use strict';

    // PHASE 1 SAFETY SWITCH
    // Confirmation emails arrive in Phase 2. Until then the form only runs on
    // your own machine, so real visitors are not signed up to a list that
    // cannot confirm them yet. In Phase 2, change this line to: const ENABLED = true;
    const ENABLED = ['localhost', '127.0.0.1'].includes(window.location.hostname);
    if (!ENABLED) return;

    const SUPABASE_URL = 'https://dcwmqnonfruqgrzaqbas.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRjd21xbm9uZnJ1cWdyemFxYmFzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ1ODc0NjAsImV4cCI6MjA4MDE2MzQ2MH0.vxHW-xZpbVuhjjaK66b5sOQkIHLamEB7KDE8j5eVFN8';

    const COOLDOWN_MS = 30000;
    const COOLDOWN_KEY = 'mb_nl_last_submit';
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const SUCCESS_MSG = 'Thank you. Check your inbox for a message from us to confirm your subscription.';

    function recentlySubmitted() {
        try {
            const last = Number(window.localStorage.getItem(COOLDOWN_KEY) || 0);
            return Date.now() - last < COOLDOWN_MS;
        } catch (_) {
            return false;
        }
    }

    function markSubmitted() {
        try { window.localStorage.setItem(COOLDOWN_KEY, String(Date.now())); } catch (_) { /* storage unavailable */ }
    }

    function init() {
        const footer = document.querySelector('footer.site-footer') || document.querySelector('footer');
        if (!footer || document.getElementById('newsletter')) return;

        const section = document.createElement('section');
        section.id = 'newsletter';
        section.className = 'newsletter-section';
        section.setAttribute('aria-labelledby', 'newsletter-title');
        // Static markup only. Nothing from visitors or the network is ever written with innerHTML.
        section.innerHTML = `
            <div class="container newsletter-inner">
                <div class="newsletter-copy">
                    <p class="eyebrow-kicker">Newsletter</p>
                    <h2 id="newsletter-title">Stay Ahead of the Creative Curve.</h2>
                    <p class="newsletter-lede">Get creative insights, branding inspiration, digital trends and updates from Meevbrandz delivered straight to your inbox.</p>
                </div>
                <form class="newsletter-form" novalidate>
                    <div class="nl-row">
                        <div class="nl-field">
                            <label for="nl-email">Email address</label>
                            <input id="nl-email" name="email" type="email" inputmode="email" autocomplete="email" maxlength="254" placeholder="you@company.com" required>
                        </div>
                        <div class="nl-field">
                            <label for="nl-first-name">First name <span class="nl-optional">(optional)</span></label>
                            <input id="nl-first-name" name="first_name" type="text" autocomplete="given-name" maxlength="80" placeholder="Your first name">
                        </div>
                    </div>
                    <div class="nl-hp" aria-hidden="true">
                        <label>Leave this field empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
                    </div>
                    <label class="nl-consent">
                        <input type="checkbox" name="consent" required>
                        <span>I agree to receive marketing emails from Meevbrandz. I can unsubscribe at any time.</span>
                    </label>
                    <button type="submit" class="btn btn-solid nl-submit"><span class="nl-submit-label">Subscribe</span></button>
                    <p class="nl-message" role="status" aria-live="polite"></p>
                </form>
            </div>`;
        footer.parentNode.insertBefore(section, footer);

        const form = section.querySelector('.newsletter-form');
        const emailInput = form.elements.email;
        const nameInput = form.elements.first_name;
        const honeypot = form.elements.website;
        const consent = form.elements.consent;
        const submit = form.querySelector('.nl-submit');
        const submitLabel = form.querySelector('.nl-submit-label');
        const message = form.querySelector('.nl-message');
        let busy = false;

        function show(type, text) {
            message.textContent = text;
            message.className = 'nl-message' + (type ? ' is-' + type : '');
        }

        function setBusy(state) {
            busy = state;
            submit.disabled = state;
            submit.setAttribute('aria-busy', state ? 'true' : 'false');
            submitLabel.textContent = state ? 'Subscribing\u2026' : 'Subscribe';
        }

        form.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (busy) return;

            // Bots fill hidden fields. Pretend it worked and send nothing.
            if (honeypot.value) {
                show('success', SUCCESS_MSG);
                form.reset();
                return;
            }

            const email = emailInput.value.trim().toLowerCase();
            const firstName = nameInput.value.trim().slice(0, 80);

            if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
                show('error', 'Please enter a valid email address.');
                emailInput.focus();
                return;
            }
            if (!consent.checked) {
                show('error', 'Please tick the box to agree to receive our emails.');
                consent.focus();
                return;
            }
            if (recentlySubmitted()) {
                show('error', 'Please wait a few seconds before trying again.');
                return;
            }

            setBusy(true);
            show('', '');

            try {
                const response = await fetch(SUPABASE_URL + '/rest/v1/rpc/newsletter_subscribe', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'apikey': SUPABASE_ANON_KEY,
                        'Authorization': 'Bearer ' + SUPABASE_ANON_KEY
                    },
                    body: JSON.stringify({
                        p_email: email,
                        p_first_name: firstName || null,
                        p_consent: true
                    })
                });

                if (response.ok) {
                    markSubmitted();
                    form.reset();
                    show('success', SUCCESS_MSG);
                } else {
                    let code = '';
                    try {
                        const body = await response.json();
                        code = String(body && body.message ? body.message : '');
                    } catch (_) { /* non-JSON error body */ }

                    if (code.includes('invalid_email')) {
                        show('error', 'That email address does not look right. Please check it and try again.');
                    } else if (code.includes('consent_required')) {
                        show('error', 'Please tick the box to agree to receive our emails.');
                    } else {
                        show('error', 'We could not sign you up just now. Please try again in a moment.');
                    }
                }
            } catch (_) {
                show('error', 'Connection problem. Please check your internet and try again.');
            } finally {
                setBusy(false);
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
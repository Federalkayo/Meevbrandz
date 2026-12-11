/*
 * Meevbrandz - floating "Get in touch" badge (bottom-left, rotating text)
 * Usage: <script src="/js/contact-badge.js" defer></script>  (before </body>)
 * Hidden automatically on the contact page and on admin pages.
 */
(function () {
    'use strict';

    var path = window.location.pathname.toLowerCase();
    var hiddenOn = ['contact', 'admin', 'analytics', 'settings', 'pricing-editor'];
    if (hiddenOn.some(function (p) { return path.indexOf(p) !== -1; })) return;
    if (document.querySelector('.mb-touch')) return;

    var css = '' +
        '.mb-touch{position:fixed;left:24px;bottom:24px;z-index:900;width:112px;height:112px;border-radius:50%;' +
        'display:flex;align-items:center;justify-content:center;color:#fff!important;text-decoration:none;' +
        'background:rgba(0,0,0,.72);border:1px solid rgba(255,255,255,.28);' +
        '-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);' +
        'transition:background-color .35s ease,color .35s ease,transform .45s cubic-bezier(.19,1,.22,1),border-color .35s ease}' +
        '.mb-touch svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}' +
        '.mb-touch .mb-ring{transform-origin:50% 50%;animation:mb-spin 16s linear infinite}' +
        '.mb-touch text{fill:currentColor;font-family:"Montserrat","Inter",sans-serif;font-size:9.5px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}' +
        '.mb-touch .mb-arrow{width:26px;height:26px;position:relative;stroke:currentColor;fill:none;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;' +
        'transition:transform .4s cubic-bezier(.19,1,.22,1)}' +
        '.mb-touch:hover,.mb-touch:focus-visible{background:#fff;color:#000!important;border-color:#fff;transform:scale(1.06)}' +
        '.mb-touch:hover .mb-arrow,.mb-touch:focus-visible .mb-arrow{transform:translate(2px,-2px)}' +
        '.mb-touch:focus-visible{outline:2px solid #fff;outline-offset:4px}' +
        '@keyframes mb-spin{to{transform:rotate(360deg)}}' +
        '@media (max-width:768px){.mb-touch{width:84px;height:84px;left:14px;bottom:14px}.mb-touch .mb-arrow{width:20px;height:20px}}' +
        '@media (prefers-reduced-motion:reduce){.mb-touch .mb-ring{animation:none}.mb-touch{transition:none}}';

    var style = document.createElement('style');
    style.id = 'mb-touch-style';
    style.textContent = css;
    document.head.appendChild(style);

    var html = '' +
        '<svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">' +
        '<defs><path id="mb-touch-path" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0"/></defs>' +
        '<g class="mb-ring"><text><textPath href="#mb-touch-path" textLength="272" lengthAdjust="spacing">' +
        'Get in touch \u2022 Get in touch \u2022 </textPath></text></g></svg>' +
        '<svg class="mb-arrow" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
        '<path d="M7 17L17 7M8 7h9v9"/></svg>';

    function mount() {
        var a = document.createElement('a');
        a.className = 'mb-touch';
        a.href = '/contact.html';
        a.setAttribute('aria-label', 'Get in touch');
        a.innerHTML = html;
        document.body.appendChild(a);
    }

    if (document.body) mount();
    else document.addEventListener('DOMContentLoaded', mount);
})();

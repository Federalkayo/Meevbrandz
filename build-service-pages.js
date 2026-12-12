#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const DATA_FILE = path.join(ROOT_DIR, 'services-data.json');
const OUTPUT_DIR = path.join(ROOT_DIR, 'service');
const SITE_ORIGIN = 'https://meevbrandz.com';

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeJsonLd(data) {
    return JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
}

function buildContactUrl(serviceName, intent) {
    const params = new URLSearchParams();
    if (serviceName) params.set('service', serviceName);
    if (intent) params.set('intent', intent);
    const qs = params.toString();
    return qs ? `/contact.html?${qs}` : '/contact.html';
}

function buildServicePage(service, allServices) {
    const slug = service.slug;
    const isComingSoon = Boolean(service.comingSoon);
    const title = `${service.title} in Lagos | Meevbrandz`;
    const description = service.summary;
    const canonicalUrl = `${SITE_ORIGIN}/service/${slug}.html`;
    const robotsContent = isComingSoon ? 'noindex, follow' : 'index, follow, max-image-preview:large';
    const otherServices = allServices.filter((item) => item.slug !== slug);
    const serviceParam = service.contactServiceValue || service.title;
    const primaryContactUrl = buildContactUrl(serviceParam, service.secondaryCtaIntent === 'quote' && service.ctaButton === 'Request a Quote' ? 'quote' : '');
    const secondaryContactUrl = buildContactUrl(serviceParam, service.secondaryCtaIntent || 'consultation');

    const comingSoonHtml = isComingSoon
        ? [
              '                <div class="service-coming-soon reveal-up delay-2" role="status">',
              '                    <span class="service-coming-soon-badge">Coming Soon</span>',
              '                    <span>Full details coming soon &mdash; contact us to book or request a custom brief in the meantime.</span>',
              '                </div>'
          ].join('\n')
        : '';

    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: service.title,
        serviceType: service.title,
        description: service.summary,
        url: canonicalUrl,
        provider: {
            '@type': 'Organization',
            name: 'Meevbrandz',
            url: `${SITE_ORIGIN}/`
        },
        areaServed: {
            '@type': 'Country',
            name: 'Nigeria'
        }
    };

    const tagsHtml = (service.tags || [])
        .map((tag) => `                    <div class="service-tag">${escapeHtml(tag)}</div>`)
        .join('\n');

    const includesHtml = (service.includes || [])
        .map((item, idx) => {
            const num = String(idx + 1).padStart(2, '0');
            return [
                '                <li class="service-include-card">',
                `                    <span class="service-include-num">${num}</span>`,
                `                    <span class="service-include-text">${escapeHtml(item)}</span>`,
                '                </li>'
            ].join('\n');
        })
        .join('\n');

    const whoHtml = (service.whoItIsFor || [])
        .map((item) => `                        <li><span aria-hidden="true">&mdash;</span> <span>${escapeHtml(item)}</span></li>`)
        .join('\n');

    const approachHtml = (service.approach || [])
        .map((item, idx) => {
            const num = String(idx + 1).padStart(2, '0');
            return `                        <li><span class="service-step-num">${num}</span> <span>${escapeHtml(item)}</span></li>`;
        })
        .join('\n');

    const contextSectionHtml = (whoHtml || approachHtml)
        ? `
        <section class="section container service-context-section" aria-label="Service fit and approach">
            <div class="service-context-grid">
                ${whoHtml ? `<div class="service-context-col reveal-up">
                    <p class="eyebrow-kicker">Who It&rsquo;s For</p>
                    <h2>Built for growing &amp; ambitious teams.</h2>
                    <ul class="service-context-list">
${whoHtml}
                    </ul>
                </div>` : ''}
                ${approachHtml ? `<div class="service-context-col reveal-up delay-1">
                    <p class="eyebrow-kicker">Our Approach</p>
                    <h2>How we deliver clarity.</h2>
                    <ol class="service-context-list service-context-steps">
${approachHtml}
                    </ol>
                </div>` : ''}
            </div>
        </section>`
        : '';

    const othersHtml = otherServices
        .map((other, idx) => {
            const delayClass = `delay-${(idx % 3) + 1}`;
            return [
                `                <article class="service-other-card reveal-up ${delayClass}">`,
                `                    <span class="service-other-num">${escapeHtml(other.number)}</span>`,
                `                    <h3>${escapeHtml(other.title)}</h3>`,
                `                    <p>${escapeHtml(other.tagline)}</p>`,
                `                    <a href="/service/${escapeHtml(other.slug)}.html" class="service-other-link">Explore <span aria-hidden="true">&rarr;</span></a>`,
                '                </article>'
            ].join('\n');
        })
        .join('\n');

    const heroBgHtml = service.heroImage
        ? [
              `            <img src="${escapeHtml(service.heroImage)}" alt="" class="service-hero-bg" aria-hidden="true" onerror="this.style.display='none'">`,
              '            <div class="service-hero-overlay" aria-hidden="true"></div>'
          ].join('\n')
        : '';
    const heroSectionClass = service.heroImage
        ? 'section service-hero service-hero--has-bg'
        : 'section container service-hero';
    const heroInnerOpen = service.heroImage
        ? '            <div class="container service-hero-inner">\n'
        : '';
    const heroInnerClose = service.heroImage
        ? '            </div>\n'
        : '';

    const ctaHeading = service.ctaHeading || `Ready to start your ${service.title} project?`;
    const ctaBody = service.ctaBody || 'Tell us about your objectives and timeline. We will respond with clear next steps.';
    const ctaButton = service.ctaButton || 'Start a Project';
    const secondaryBtn = service.secondaryCtaButton || 'Book a Consultation';

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="/css/styles.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" integrity="sha512-DTOQO9RWCH3ppGqcWaEA1BIZOC6xxalwEsw9c2QQeAIftl+Vegovlnee1c9QX4TctnWMn13TZye+giMm8e2LwA==" crossorigin="anonymous" referrerpolicy="no-referrer" />
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Montserrat:wght@400;500;600;700&display=swap" rel="stylesheet">
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}">
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
    <meta name="robots" content="${robotsContent}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Meevbrandz">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(description)}">
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
    <meta property="og:image" content="${SITE_ORIGIN}/assets/images/og-image.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(description)}">
    <meta name="twitter:image" content="${SITE_ORIGIN}/assets/images/og-image.jpg">
    <link rel="icon" type="image/png" sizes="48x48" href="/assets/images/favicon-48.png">
    <link rel="icon" type="image/png" sizes="192x192" href="/assets/images/favicon-192.png">
    <link rel="apple-touch-icon" href="/assets/images/favicon-192.png">
    <script type="application/ld+json">
${escapeJsonLd(jsonLd)}
    </script>
    <style>
        .service-context-section { border-top: 1px solid var(--gray-medium); }
        .service-context-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: clamp(2rem, 5vw, 4.5rem); }
        @media (max-width: 820px) { .service-context-grid { grid-template-columns: 1fr; } }
        .service-context-col h2 { font-size: clamp(1.6rem, 2.8vw, 2.3rem); margin-bottom: 1.5rem; }
        .service-context-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1rem; }
        .service-context-list li { display: flex; align-items: baseline; gap: 0.85rem; padding-bottom: 1rem; border-bottom: 1px solid rgba(255, 255, 255, 0.1); font-size: 1rem; line-height: 1.65; color: rgba(255, 255, 255, 0.82); }
        .service-step-num { font-family: var(--font-display); font-size: 0.85rem; font-weight: 600; letter-spacing: 0.12em; color: rgba(255, 255, 255, 0.5); flex-shrink: 0; }
        .service-hero-cta { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 2rem; }
        @media (max-width: 600px) { .service-hero-cta .btn { width: 100%; text-align: center; } }
    </style>
</head>
<body>
    <a href="#main" class="skip-link">Skip to main content</a>
    <div class="noise-overlay"></div>

    <nav class="navbar" aria-label="Main">
        <div class="container nav-container">
            <a href="/" class="logo">
                <img src="/assets/images/logo.avif" alt="Meevbrandz logo" class="logo-img" width="1080" height="1080">
                <span class="logo-text">Meevbrandz</span>
            </a>
            <button type="button" class="mobile-menu-btn" aria-label="Open navigation menu" aria-expanded="false">☰</button>
            <div class="nav-links">
                <a href="/">Home</a>
                <a href="/about.html">About</a>
                <a href="/work">Work</a>
                <a href="/gallery.html">Gallery</a>
                <a href="/services.html" class="active">Services</a>
                <a href="/contact.html">Contact</a>
            </div>
        </div>
    </nav>

    <main id="main">
        <section class="${heroSectionClass}">
${heroBgHtml ? heroBgHtml + '\n' : ''}${heroInnerOpen}            <nav class="service-breadcrumb reveal-up" aria-label="Breadcrumb">
                <a href="/services.html">Services</a>
                <span aria-hidden="true">/</span>
                <span aria-current="page">${escapeHtml(service.title)}</span>
            </nav>

            <div class="service-hero-header">
                <span class="big-number" aria-hidden="true">${escapeHtml(service.number)}</span>
                <h1 class="reveal-up">${escapeHtml(service.title)}</h1>
                <p class="service-tagline reveal-up delay-1">${escapeHtml(service.tagline)}</p>
                <p class="service-intro reveal-up delay-2">${escapeHtml(service.intro)}</p>
${comingSoonHtml ? comingSoonHtml + '\n' : ''}                <div class="service-tags reveal-up delay-3">
${tagsHtml}
                </div>
                <div class="service-hero-cta reveal-up delay-3">
                    <a href="${escapeHtml(primaryContactUrl)}" class="btn btn-solid">${escapeHtml(ctaButton)}</a>
                    <a href="${escapeHtml(secondaryContactUrl)}" class="btn btn-outline">${escapeHtml(secondaryBtn)}</a>
                </div>
            </div>
${heroInnerClose}        </section>

        <section class="section container service-includes-section">
            <p class="eyebrow-kicker reveal-up">Deliverables &amp; Scope</p>
            <h2 class="reveal-up">What&rsquo;s included</h2>
            <ul class="service-includes-grid reveal-up delay-1">
${includesHtml}
            </ul>
        </section>
${contextSectionHtml}

        <section class="cta-band" aria-labelledby="service-cta-title">
            <div class="container cta-band-inner">
                <div class="cta-band-copy">
                    <p class="eyebrow-kicker reveal-up">${escapeHtml(service.title)}</p>
                    <h2 id="service-cta-title" class="reveal-up delay-1">${escapeHtml(ctaHeading)}</h2>
                    <p class="reveal-up delay-2">${escapeHtml(ctaBody)}</p>
                </div>
                <div class="cta-band-actions reveal-up delay-2">
                    <a href="${escapeHtml(primaryContactUrl)}" class="btn btn-solid">${escapeHtml(ctaButton)}</a>
                    <a href="${escapeHtml(secondaryContactUrl)}" class="btn btn-outline">${escapeHtml(secondaryBtn)}</a>
                </div>
            </div>
        </section>

        <section class="section container service-others-section">
            <h2 class="reveal-up">Other services</h2>
            <div class="service-others-grid">
${othersHtml}
            </div>
        </section>
    </main>

    <footer class="site-footer">
        <div class="container">
            <div class="footer-grid">
                <div>
                    <a href="/" class="logo" style="font-size:1.6rem;">Meevbrandz</a>
                    <p class="footer-brand-desc">
                        Beyond Creative. A Lagos creative agency building distinctive brands, digital experiences, campaigns, and visual production for growing businesses.
                    </p>
                    <div class="footer-socials">
                        <a href="https://instagram.com/meevbrandz.initiatives" target="_blank" rel="noopener" aria-label="Instagram"><i class="fab fa-instagram"></i></a>
                        <a href="https://www.facebook.com/share/1HTzjygBMX/?mibextid=wwXIfr" target="_blank" rel="noopener" aria-label="Facebook"><i class="fab fa-facebook-f"></i></a>
                        <a href="https://linkedin.com/in/chike-ibekwe-421043186" target="_blank" rel="noopener" aria-label="LinkedIn"><i class="fab fa-linkedin-in"></i></a>
                        <a href="https://pin.it/4nW8w15Vr" target="_blank" rel="noopener" aria-label="Pinterest"><i class="fab fa-pinterest-p"></i></a>
                    </div>
                </div>

                <div>
                    <h3 class="footer-col-title">Agency</h3>
                    <ul class="footer-links">
                        <li><a href="/">Home</a></li>
                        <li><a href="/about.html">About Meevbrandz</a></li>
                        <li><a href="/work">Selected Work</a></li>
                        <li><a href="/gallery.html">Visual Gallery</a></li>
                        <li><a href="/videos.html">Motion &amp; Video</a></li>
                    </ul>
                </div>

                <div>
                    <h3 class="footer-col-title">Services</h3>
                    <ul class="footer-links">
                        <li><a href="/service/brand-design-printing.html">Brand Design &amp; Printing</a></li>
                        <li><a href="/service/web-development.html">Web Development</a></li>
                        <li><a href="/service/digital-marketing.html">Digital Marketing</a></li>
                        <li><a href="/service/drone-photography-videography.html">Drone Photography &amp; Video</a></li>
                        <li><a href="/services.html">All Services</a></li>
                    </ul>
                </div>

                <div>
                    <h3 class="footer-col-title">Studio &amp; Enquiries</h3>
                    <ul class="footer-links">
                        <li class="footer-contact-item">8 Unity Avenue, Lagos, Nigeria</li>
                        <li><a href="mailto:Mevibrandz@gmail.com">Mevibrandz@gmail.com</a></li>
                        <li><a href="https://wa.me/2347063363052" target="_blank" rel="noopener">WhatsApp: +234 706 336 3052</a></li>
                    </ul>
                    <a href="/contact.html" class="footer-cta-link">Start a Project <span aria-hidden="true">&rarr;</span></a>
                </div>
            </div>

            <div class="footer-bottom">
                <p>&copy; 2026 Meevbrandz Initiatives. All Rights Reserved.</p>
                <p>Lagos, Nigeria</p>
            </div>
        </div>
    </footer>

    <script src="/js/main.js"></script>
    <script src="/js/services-menu.js" defer></script>
    <script src="/js/contact-badge.js" defer></script>
    <script src="/js/newsletter.js" defer></script>
</body>
</html>
`;
}

function main() {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const services = JSON.parse(raw);

    if (!Array.isArray(services) || services.length === 0) {
        throw new Error('services-data.json must contain a non-empty array of services.');
    }

    fs.mkdirSync(OUTPUT_DIR, { recursive: true });

    for (const service of services) {
        if (!service.slug || !service.title) {
            throw new Error(`Invalid service entry: ${JSON.stringify(service)}`);
        }
        const outPath = path.join(OUTPUT_DIR, `${service.slug}.html`);
        const html = buildServicePage(service, services);
        fs.writeFileSync(outPath, html, 'utf8');
        console.log(`Generated ${path.relative(ROOT_DIR, outPath)}`);
    }
}

main();

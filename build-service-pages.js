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

function buildServicePage(service, allServices) {
    const slug = service.slug;
    const isComingSoon = Boolean(service.comingSoon);
    const title = `${service.title} in Lagos | Meevbrandz`;
    const description = service.summary;
    const canonicalUrl = `${SITE_ORIGIN}/service/${slug}.html`;
    const robotsContent = isComingSoon ? 'noindex, follow' : 'index, follow';
    const otherServices = allServices.filter((item) => item.slug !== slug);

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

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="stylesheet" href="/css/styles.css">
    <link rel="apple-touch-icon" href="/assets/images/logo.avif">
    <link rel="icon" type="image/avif" sizes="32x32" href="/assets/images/logo.avif">
    <link rel="icon" type="image/avif" sizes="16x16" href="/assets/images/logo.avif">
    <link rel="icon" href="/assets/images/logo.avif" type="image/avif">
    <link rel="alternate icon" href="/assets/images/logo.avif" type="image/avif">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" integrity="sha512-DTOQO9RWCH3ppGqcWaEA1BIZOC6xxalwEsw9c2QQeAIftl+Vegovlnee1c9QX4TctnWMn13TZye+giMm8e2LwA==" crossorigin="anonymous" referrerpolicy="no-referrer" />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=Montserrat:wght@600;700&family=Playfair+Display:ital,wght@0,400;0,600;1,400&display=swap" rel="stylesheet">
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
    <link rel="apple-touch-icon" href="/assets/images/favicon-192.png">
    <script type="application/ld+json">
${escapeJsonLd(jsonLd)}
    </script>
</head>
<body>
    <div class="noise-overlay"></div>

    <nav class="navbar">
        <div class="container nav-container">
            <a href="/" class="logo">
                <img src="/assets/images/logo.avif" alt="Meevbrandz logo" class="logo-img" width="1080" height="1080">
                <span class="logo-text">Meevbrandz</span>
            </a>
            <div class="mobile-menu-btn">☰</div>
            <div class="nav-links">
                <a href="/">Home</a>
                <a href="/about.html">About</a>
                <a href="/work">Work</a>
                <a href="/gallery.html">Gallery</a>
                <a href="/testimonials.html">Testimonials</a>
                <a href="/videos.html">Videos</a>
                <a href="/services.html" class="active">Services</a>
                <a href="/contact.html">Contact</a>
            </div>
        </div>
    </nav>

    <main>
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
            </div>
${heroInnerClose}        </section>

        <section class="section container service-includes-section">
            <h2 class="reveal-up">What&rsquo;s included</h2>
            <ul class="service-includes-grid reveal-up delay-1">
${includesHtml}
            </ul>
            <div class="service-cta-row reveal-up delay-2">
                <a href="/contact.html" class="btn">Start a project</a>
                <a href="/pricing.html" class="btn btn-outline">View pricing</a>
            </div>
        </section>

        <section class="section container service-others-section">
            <h2 class="reveal-up">Other services</h2>
            <div class="service-others-grid">
${othersHtml}
            </div>
        </section>
    </main>

    <footer style="background:#1a1a1a;padding:60px 0 40px;">
        <div class="container" style="max-width:1200px;margin:0 auto;padding:0 20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:2rem;margin-bottom:3rem;">
                <a href="/" class="logo" style="color:white;font-size:1.8rem;font-weight:600;text-decoration:none;">Meevbrandz</a>
                <div style="display:flex;gap:2rem;">
                    <a href="https://www.facebook.com/share/1HTzjygBMX/?mibextid=wwXIfr" target="_blank" rel="noopener" aria-label="Facebook" style="color:white;font-size:1.5rem;opacity:0.8;transition:opacity .2s;">
                        <i class="fab fa-facebook-f"></i>
                    </a>
                    <a href="https://pin.it/4nW8w15Vr" target="_blank" rel="noopener" aria-label="Pinterest" style="color:white;font-size:1.5rem;opacity:0.8;">
                        <i class="fab fa-pinterest-p"></i>
                    </a>
                    <a href="https://instagram.com/meevbrandz.initiatives" target="_blank" rel="noopener" aria-label="Instagram" style="color:white;font-size:1.5rem;opacity:0.8;">
                        <i class="fab fa-instagram"></i>
                    </a>
                    <a href="https://linkedin.com/in/chike-ibekwe-421043186" target="_blank" rel="noopener" aria-label="LinkedIn" style="color:white;font-size:1.5rem;opacity:0.8;">
                        <i class="fab fa-linkedin-in"></i>
                    </a>
                </div>
            </div>
            <p style="text-align:center;opacity:0.5;font-size:0.875rem;color:white;border-top:1px solid rgba(255,255,255,0.1);padding-top:20px;">
                &copy; 2026 Meevbrandz. All Rights Reserved.
            </p>
        </div>
    </footer>

    <script src="/js/main.js"></script>
    <script src="/js/services-menu.js" defer></script>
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

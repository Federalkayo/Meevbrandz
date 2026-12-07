// js/services-menu.js — Services hover & mobile disclosure dropdown
(() => {
    'use strict';

    const DESKTOP_MQ = '(min-width: 1025px)';
    const HOVER_MQ = '(hover: hover)';

    function normalizePath(pathname) {
        if (!pathname) return '/';
        const cleaned = pathname.replace(/\/+$/, '');
        return cleaned || '/';
    }

    function isServicesPath(pathname) {
        const p = normalizePath(pathname);
        return p === '/services' || p === '/services.html';
    }

    function createChevronSvg() {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('class', 'mb-dd-chevron');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('width', '12');
        svg.setAttribute('height', '12');
        svg.setAttribute('viewBox', '0 0 12 12');
        svg.setAttribute('fill', 'none');

        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', 'M2.5 4.25L6 7.75L9.5 4.25');
        path.setAttribute('stroke', 'currentColor');
        path.setAttribute('stroke-width', '1.5');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');
        svg.appendChild(path);
        return svg;
    }

    async function initServicesMenu() {
        const navLinks = document.querySelector('.navbar .nav-links');
        if (!navLinks || navLinks.querySelector('.mb-dd')) return;

        const links = Array.from(navLinks.querySelectorAll('a[href]'));
        const servicesLink = links.find((link) => {
            try {
                const url = new URL(link.getAttribute('href'), window.location.href);
                return isServicesPath(url.pathname);
            } catch (_) {
                return false;
            }
        });

        if (!servicesLink || servicesLink.closest('.mb-dd')) return;

        let services;
        try {
            const response = await fetch('/services-data.json');
            if (!response.ok) return;
            services = await response.json();
        } catch (_) {
            return;
        }

        if (!Array.isArray(services) || services.length === 0) return;
        // Re-check idempotency after async fetch
        if (navLinks.querySelector('.mb-dd') || servicesLink.closest('.mb-dd')) return;

        const wrapper = document.createElement('span');
        wrapper.className = 'mb-dd';

        const toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'mb-dd-toggle';
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.setAttribute('aria-controls', 'mb-services-menu');
        toggleBtn.setAttribute('aria-label', 'Toggle services menu');
        toggleBtn.appendChild(createChevronSvg());

        const menu = document.createElement('div');
        menu.id = 'mb-services-menu';
        menu.className = 'mb-dd-menu';

        const panel = document.createElement('div');
        panel.className = 'mb-dd-panel';

        const currentPath = normalizePath(window.location.pathname).replace(/\.html$/, '');

        const mobileBtn = document.querySelector('.mobile-menu-btn');
        const closeMobileDrawer = () => {
            if (navLinks.classList.contains('active')) {
                navLinks.classList.remove('active');
                if (mobileBtn) {
                    mobileBtn.textContent = '☰';
                    mobileBtn.setAttribute('aria-expanded', 'false');
                }
            }
        };

        services.forEach((service) => {
            if (!service || !service.slug || !service.title) return;
            const targetPath = `/service/${service.slug}.html`;
            const item = document.createElement('a');
            item.href = targetPath;
            item.className = 'mb-dd-item';

            if (currentPath === `/service/${service.slug}`) {
                item.setAttribute('aria-current', 'page');
            }

            const num = document.createElement('span');
            num.className = 'mb-dd-num';
            num.textContent = service.number || '';

            const title = document.createElement('span');
            title.className = 'mb-dd-title';
            title.textContent = service.title;

            item.appendChild(num);
            item.appendChild(title);
            item.addEventListener('click', () => {
                setOpen(false);
                closeMobileDrawer();
            });
            panel.appendChild(item);
        });

        if (panel.children.length === 0) return;

        menu.appendChild(panel);

        // Wrap servicesLink cleanly in-place
        servicesLink.parentNode.insertBefore(wrapper, servicesLink);
        wrapper.appendChild(servicesLink);
        wrapper.appendChild(toggleBtn);
        wrapper.appendChild(menu);

        const isDesktop = () => window.matchMedia(DESKTOP_MQ).matches;
        const canHover = () => window.matchMedia(HOVER_MQ).matches;

        const updateAlignment = () => {
            if (!isDesktop()) {
                wrapper.classList.remove('mb-dd-align-left');
                return;
            }
            wrapper.classList.remove('mb-dd-align-left');
            const rect = menu.getBoundingClientRect();
            if (rect.left < 16) {
                wrapper.classList.add('mb-dd-align-left');
            }
        };

        const setOpen = (open, { dismissed = false } = {}) => {
            if (open) {
                delete wrapper.dataset.dismissed;
                wrapper.classList.add('is-open');
                toggleBtn.setAttribute('aria-expanded', 'true');
                updateAlignment();
            } else {
                if (dismissed) {
                    wrapper.dataset.dismissed = 'true';
                }
                wrapper.classList.remove('is-open');
                toggleBtn.setAttribute('aria-expanded', 'false');
            }
        };

        let pointerInteracting = false;
        wrapper.addEventListener('pointerdown', () => {
            pointerInteracting = true;
            window.setTimeout(() => {
                pointerInteracting = false;
            }, 0);
        });

        // Desktop hover open/close
        wrapper.addEventListener('mouseenter', () => {
            if (!isDesktop() || !canHover()) return;
            setOpen(true);
        });

        wrapper.addEventListener('mouseleave', () => {
            delete wrapper.dataset.dismissed;
            if (!isDesktop() || !canHover()) return;
            setOpen(false);
        });

        // Keyboard focus inside wrapper opens dropdown on desktop
        wrapper.addEventListener('focusin', () => {
            if (!isDesktop() || pointerInteracting) return;
            if (wrapper.dataset.dismissed === 'true') return;
            setOpen(true);
        });

        wrapper.addEventListener('focusout', (event) => {
            if (!isDesktop()) return;
            if (event.relatedTarget && wrapper.contains(event.relatedTarget)) return;
            delete wrapper.dataset.dismissed;
            setOpen(false);
        });

        // Chevron button toggles dropdown (desktop click or mobile tap/keyboard)
        toggleBtn.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            const isOpen = wrapper.classList.contains('is-open');
            setOpen(!isOpen, { dismissed: isOpen });
        });

        // Close on outside click
        document.addEventListener('click', (event) => {
            if (!wrapper.classList.contains('is-open')) return;
            if (!wrapper.contains(event.target)) {
                setOpen(false);
            }
        });

        // Close on Escape
        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            if (!wrapper.classList.contains('is-open')) return;
            const focusInsideMenu = menu.contains(document.activeElement);
            setOpen(false, { dismissed: true });
            if (focusInsideMenu) {
                toggleBtn.focus();
            }
        });

        // Close dropdown if mobile menu drawer closes via mobileBtn
        if (mobileBtn) {
            mobileBtn.addEventListener('click', () => {
                if (!navLinks.classList.contains('active')) {
                    setOpen(false);
                }
            });
        }

        window.addEventListener('resize', () => {
            if (wrapper.classList.contains('is-open')) {
                updateAlignment();
            }
        }, { passive: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initServicesMenu);
    } else {
        initServicesMenu();
    }
})();

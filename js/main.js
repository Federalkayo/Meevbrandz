// js/main.js — ZERO LAG VERSION
document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    // 1. SCROLL REVEAL — light + unobserve after reveal + reduced-motion safe
    const revealEls = document.querySelectorAll('.reveal-up, .reveal-left, .reveal-right, .reveal-fade');
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
        revealEls.forEach(el => el.classList.add('active'));
    } else {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('active');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });

        revealEls.forEach(el => observer.observe(el));
    }

    // 2. MOBILE MENU — accessible button, Escape key, outside click
    const mobileBtn = document.querySelector('.mobile-menu-btn');
    const navLinks = document.querySelector('.nav-links');
    if (mobileBtn && navLinks) {
        const setMenuState = (open) => {
            navLinks.classList.toggle('active', open);
            mobileBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            mobileBtn.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
            mobileBtn.textContent = open ? '×' : '☰';
        };

        mobileBtn.addEventListener('click', () => {
            const expanded = !navLinks.classList.contains('active');
            setMenuState(expanded);
        });

        mobileBtn.addEventListener('keydown', (e) => {
            if (mobileBtn.tagName !== 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                setMenuState(!navLinks.classList.contains('active'));
            }
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => setMenuState(false));
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && navLinks.classList.contains('active')) {
                setMenuState(false);
                mobileBtn.focus();
            }
        });

        document.addEventListener('click', (e) => {
            if (navLinks.classList.contains('active') && !navLinks.contains(e.target) && !mobileBtn.contains(e.target)) {
                setMenuState(false);
            }
        });
    }

    // 3. NAVBAR SHRINK — passive listener only
    const navbar = document.querySelector('.navbar');
    if (navbar) {
        const syncNavScroll = () => navbar.classList.toggle('scrolled', window.scrollY > 60);
        syncNavScroll();
        window.addEventListener('scroll', syncNavScroll, { passive: true });
    }

    // 4. SMOOTH SCROLL — native
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', e => {
            const id = anchor.getAttribute('href');
            if (!id || id === '#') return;
            const target = document.querySelector(id);
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
                history.pushState(null, '', id);
            }
        });
    });

    // 5. Fade in page
    document.body.classList.add('loaded');
});

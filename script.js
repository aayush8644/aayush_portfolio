// Run one reliable typewriter sequence: logo, name, role, then introduction.
(function initPortfolioIntroTypewriter() {
    const selectors = [
        [".logo-typewriter", 65],
        [".hero-typewriter-heading", 70],
        [".hero-typewriter-role", 75],
        [".hero-typewriter-description", 22]
    ];

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = selectors
        .map(([selector, speed]) => {
            const element = document.querySelector(selector);
            if (!element) return null;
            return {
                element,
                text: element.dataset.text || element.textContent.trim(),
                speed: reducedMotion ? 12 : speed
            };
        })
        .filter(Boolean);

    if (!items.length) return;

    // Capture every original string before clearing any element.
    items.forEach(({ element }) => {
        element.textContent = "";
        element.classList.remove("is-typing");
    });

    function typeItem(itemIndex) {
        if (itemIndex >= items.length) return;

        const item = items[itemIndex];
        let position = 0;
        item.element.classList.add("is-typing");

        function typeCharacter() {
            position += 1;
            item.element.textContent = item.text.slice(0, position);

            if (position < item.text.length) {
                window.setTimeout(typeCharacter, item.speed);
                return;
            }

            item.element.classList.remove("is-typing");
            window.setTimeout(() => typeItem(itemIndex + 1), 300);
        }

        typeCharacter();
    }

    // Start after the page has painted so the cleared text is visible as an effect.
    window.requestAnimationFrame(() => {
        window.setTimeout(() => typeItem(0), 150);
    });
})();

// Trigger the certificate heading motion specifically after clicking
// "View My Certificates" on the home page.
const viewCertificatesLink = document.getElementById("view-certificates");
if (viewCertificatesLink) {
    viewCertificatesLink.addEventListener("click", () => {
        sessionStorage.setItem("playCertificateIntro", "true");
    });
}

if (document.body.classList.contains("certificates-page") &&
    sessionStorage.getItem("playCertificateIntro") === "true") {
    sessionStorage.removeItem("playCertificateIntro");
    document.querySelector(".certificate-heading")?.classList.add("certificate-page-enter");
}

window.addEventListener("load", function () {
    if (!window.location.hash) {
        window.scrollTo(0, 0);
    }
});

// Lightweight Canvas version of the WebThreads effect for this plain HTML site.
// The original WebThreads component is React/WebGL; this keeps the same visual
// direction (six flowing threads, forest-green colors, and a white core) without
// converting the portfolio into a React application.
(function initCertificateThreads() {
    const canvas = document.getElementById("certificate-threads");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const host = canvas.parentElement;
    const colors = ["#14532D", "#4ADE80"];
    const threadCount = 6;
    const spread = 0.18;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let phase = 0;
    let animationFrame = 0;

    function resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        width = host.clientWidth;
        height = host.clientHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function drawThread(index) {
        const lane = index / Math.max(threadCount - 1, 1);
        const tint = lane < 0.5 ? colors[0] : colors[1];
        const amplitude = height * spread * (0.35 + lane * 0.65);
        const centerY = height * (0.43 + lane * 0.045);
        const phaseOffset = (index * Math.PI * 2) / threadCount;

        ctx.beginPath();
        for (let step = 0; step <= 180; step++) {
            const x = (step / 180) * width;
            const normalizedX = step / 180;
            const envelope = Math.abs(normalizedX - 0.5) * 1.7 + 0.12;
            const wave = Math.sin(normalizedX * 9 + phase + phaseOffset);
            const y = centerY + wave * amplitude * envelope;
            if (step === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }

        ctx.strokeStyle = tint;
        ctx.lineWidth = 1.25;
        ctx.globalAlpha = 0.78;
        ctx.shadowColor = tint;
        ctx.shadowBlur = 17;
        ctx.stroke();

        ctx.lineWidth = 3.5;
        ctx.globalAlpha = 0.12;
        ctx.shadowBlur = 25;
        ctx.stroke();
    }

    function render() {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < threadCount; i++) drawThread(i);

        // Bright central core glow, matching the supplied component's white core.
        const glow = ctx.createRadialGradient(width * 0.5, height * 0.46, 0, width * 0.5, height * 0.46, height * 0.24);
        glow.addColorStop(0, "rgba(255,255,255,0.18)");
        glow.addColorStop(0.35, "rgba(74,222,128,0.09)");
        glow.addColorStop(1, "rgba(74,222,128,0)");
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;

        if (!reducedMotion) {
            phase += 0.006;
            animationFrame = requestAnimationFrame(render);
        }
    }

    resize();
    render();
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener("beforeunload", () => {
        cancelAnimationFrame(animationFrame);
        observer.disconnect();
    }, { once: true });
})();

// Scroll-driven skills spiral. The cards move as the visitor scrolls
// through the tall Skills section; a static grid remains as a fallback.
(() => {
    const CONFIG = {
        radius: 260,
        verticalGap: 64,
        angleStep: 72,
        startAngle: 0,
        scrollPerSkill: 30,
        smoothing: 0.12
    };

    const section = document.querySelector('.sk-section');
    if (!section) return;
    const sticky = section.querySelector('.sk-sticky');
    const stage = section.querySelector('.sk-stage');
    const items = [...section.querySelectorAll('.sk-item')];
    if (!sticky || !stage || !items.length) return;

    const staticQuery = matchMedia('(prefers-reduced-motion: reduce), (max-height: 500px)');
    const rad = Math.PI / 180;
    let current = 0;
    let target = 0;
    let frame = null;

    function readScroll() {
        const distance = section.offsetHeight - sticky.offsetHeight;
        const progress = distance > 0
            ? Math.min(1, Math.max(0, -section.getBoundingClientRect().top / distance))
            : 0;
        target = progress * (items.length - 1);
    }

    function draw() {
        const radius = Math.max(0, Math.min(CONFIG.radius,
            (stage.clientWidth - items[0].offsetWidth) / 2));

        items.forEach((item, i) => {
            const offset = i - current;
            const angle = (offset * CONFIG.angleStep + CONFIG.startAngle) * rad;
            const depth = (Math.cos(angle) + 1) / 2;
            const x = Math.sin(angle) * radius;
            const y = offset * CONFIG.verticalGap;
            item.style.transform = `translate(${x}px, ${y}px) scale(${0.78 + 0.27 * depth})`;
            item.style.opacity = 0.7 + 0.3 * depth;
            item.style.zIndex = Math.round(depth * 100);
        });
    }

    function animate() {
        current += (target - current) * CONFIG.smoothing;
        if (Math.abs(target - current) < 0.001) current = target;
        draw();
        frame = current === target ? null : requestAnimationFrame(animate);
    }

    function onScroll() {
        if (!section.classList.contains('sk-live')) return;
        readScroll();
        if (frame === null) frame = requestAnimationFrame(animate);
    }

    function setMode() {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        const live = !staticQuery.matches;
        section.classList.toggle('sk-live', live);
        section.style.height = live
            ? `${100 + (items.length - 1) * CONFIG.scrollPerSkill}vh`
            : '';
        items.forEach(item => item.removeAttribute('style'));
        if (live) {
            readScroll();
            current = target;
            draw();
        }
    }

    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', () => {
        if (section.classList.contains('sk-live')) {
            readScroll();
            current = target;
            draw();
        }
    });
    staticQuery.addEventListener('change', setMode);
    setMode();
})();

// Animated WebThreads-style background for the standalone contact form.
// This portfolio is plain HTML/CSS/JS, so the supplied React/WebGL component
// is recreated with Canvas while preserving its six-thread palette and motion.
(function initContactThreads() {
    const canvas = document.getElementById('contact-threads');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const host = canvas.parentElement;
    const colors = ['#5227FF', '#FF9FFC'];
    const threadCount = 6;
    const spread = 0.18;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0, height = 0, phase = 0, animationFrame = 0;

    function resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        width = host.clientWidth;
        height = host.clientHeight;
        canvas.width = Math.max(1, Math.round(width * ratio));
        canvas.height = Math.max(1, Math.round(height * ratio));
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function drawThread(index) {
        const lane = index / Math.max(threadCount - 1, 1);
        const tint = lane < 0.5 ? colors[0] : colors[1];
        const amplitude = height * spread * (0.35 + lane * 0.65);
        const centerY = height * (0.42 + lane * 0.045);
        const offset = index * Math.PI * 2 / threadCount;
        ctx.beginPath();
        for (let step = 0; step <= 200; step++) {
            const x = step / 200 * width;
            const normalizedX = step / 200;
            const envelope = Math.abs(normalizedX - 0.5) * 1.7 + 0.12;
            const y = centerY + Math.sin(normalizedX * 9 + phase + offset) * amplitude * envelope;
            if (step === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = tint;
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.82;
        ctx.shadowColor = tint;
        ctx.shadowBlur = 18;
        ctx.stroke();
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.13;
        ctx.shadowBlur = 28;
        ctx.stroke();
    }

    function render() {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < threadCount; i++) drawThread(i);
        const glow = ctx.createRadialGradient(width * 0.5, height * 0.45, 0, width * 0.5, height * 0.45, height * 0.28);
        glow.addColorStop(0, 'rgba(255,255,255,0.20)');
        glow.addColorStop(0.32, 'rgba(255,159,252,0.12)');
        glow.addColorStop(1, 'rgba(82,39,255,0)');
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, width, height);
        if (!reducedMotion) {
            phase += 0.006;
            animationFrame = requestAnimationFrame(render);
        }
    }

    resize();
    render();
    const observer = new ResizeObserver(() => { resize(); if (reducedMotion) render(); });
    observer.observe(host);
    window.addEventListener('beforeunload', () => {
        cancelAnimationFrame(animationFrame);
        observer.disconnect();
    }, { once: true });
})();

// SplashCursor effect removed at the user's request.
(function initSplashCursor() {
    return;
    const root = document.createElement('div');
    root.className = 'splash-cursor';
    root.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    canvas.className = 'splash-cursor__canvas';
    root.appendChild(canvas);
    document.body.prepend(root);

    const ctx = canvas.getContext('2d');
    if (!ctx) { root.remove(); return; }

    let width = 0, height = 0, raf = 0, hue = 0;
    const points = [];
    const splashes = [];

    // Match the requested SplashCursor settings.
    const splashSettings = {
        colorSpeed: 1,
        size: 1,
        force: 1,
        swirl: 3,
        trail: 1,
        momentum: 1,
        glow: 0.35
    };

    function resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    function wake() {
        if (!raf) raf = requestAnimationFrame(render);
    }

    function addPoint(x, y) {
        points.push({ x, y, life: 1, hue });
        hue = (hue + 9 * splashSettings.colorSpeed) % 360;
        if (points.length > 34 * splashSettings.trail) points.shift();
        wake();
    }

    function addSplash(x, y) {
        splashes.push({ x, y, radius: 5, alpha: 0.9, hue });
        hue = (hue + 65) % 360;
        wake();
    }

    function render() {
        raf = 0;
        ctx.clearRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'lighter';

        for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i];
            const life = Math.min(a.life, b.life);
            if (life <= 0.02) continue;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const curve = splashSettings.swirl * 2.4;
            ctx.quadraticCurveTo(
                (a.x + b.x) / 2 - dy * 0.08 * curve,
                (a.y + b.y) / 2 + dx * 0.08 * curve,
                b.x,
                b.y
            );
            ctx.strokeStyle = `hsla(${b.hue},100%,65%,${life * 0.72})`;
            ctx.lineWidth = (2 + life * 13) * splashSettings.size;
            ctx.lineCap = 'round';
            ctx.shadowColor = `hsla(${b.hue},100%,65%,${life})`;
            ctx.shadowBlur = 18 + 18 * splashSettings.glow;
            ctx.stroke();
        }

        points.forEach(point => { point.life -= 0.018 / splashSettings.momentum; });
        while (points.length && points[0].life <= 0) points.shift();

        for (let i = splashes.length - 1; i >= 0; i--) {
            const splash = splashes[i];
            splash.radius += 3.2 * splashSettings.force;
            splash.alpha -= 0.025 / splashSettings.trail;
            ctx.beginPath();
            ctx.arc(splash.x, splash.y, splash.radius, 0, Math.PI * 2);
            ctx.strokeStyle = `hsla(${splash.hue},100%,68%,${Math.max(0, splash.alpha)})`;
            ctx.lineWidth = 3 * splashSettings.size;
            ctx.shadowColor = `hsla(${splash.hue},100%,65%,${splash.alpha})`;
            ctx.shadowBlur = 24 + 18 * splashSettings.glow;
            ctx.stroke();
            if (splash.alpha <= 0) splashes.splice(i, 1);
        }

        ctx.globalCompositeOperation = 'source-over';
        ctx.shadowBlur = 0;
        if (points.length || splashes.length) wake();
    }

    window.addEventListener('pointermove', event => {
        if (event.pointerType !== 'touch') addPoint(event.clientX, event.clientY);
    }, { passive: true });
    window.addEventListener('pointerdown', event => {
        if (event.pointerType === 'touch') return;
        addSplash(event.clientX, event.clientY);
        addPoint(event.clientX, event.clientY);
    }, { passive: true });
    window.addEventListener('touchmove', event => {
        const touch = event.touches[0];
        if (touch) addPoint(touch.clientX, touch.clientY);
    }, { passive: true });
    window.addEventListener('touchstart', event => {
        const touch = event.changedTouches[0];
        if (touch) addSplash(touch.clientX, touch.clientY);
    }, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    resize();
})();


// Antigravity-inspired particle field for the plain HTML portfolio.
// The portrait area is excluded from the effect.
(function initAntigravity() {
    const canvas = document.querySelector('#antigravity-bg canvas');
    const portrait = document.querySelector('.main-portrait');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COUNT = 1000;
    const COLORS = ['#2C64ED', '#F84240', '#FFD200'];
    const particles = [];
    const pointer = { x: 0, y: 0, active: false };
    const ripples = [];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0, height = 0, dpr = 1, last = 0, raf = 0, time = 0;

    const random = (min, max) => min + Math.random() * (max - min);
    const mixColor = (a, b, t) => {
        const parse = value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
        const A = parse(a), B = parse(b);
        return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
    };
    const palette = t => {
        const p = ((t % 1) + 1) % 1;
        return p < .5 ? mixColor(COLORS[0], COLORS[1], p * 2) : mixColor(COLORS[1], COLORS[2], (p - .5) * 2);
    };

    function resize() {
        dpr = Math.min(devicePixelRatio || 1, 1.5);
        width = innerWidth;
        height = innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!particles.length) {
            for (let i = 0; i < COUNT; i++) {
                const angle = Math.random() * Math.PI * 2;
                const radius = Math.sqrt(Math.random()) * Math.max(width, height) * .72;
                particles.push({
                    x: width / 2 + Math.cos(angle) * radius,
                    y: height / 2 + Math.sin(angle) * radius,
                    angle, radius, phase: Math.random() * Math.PI * 2,
                    size: random(.7, 1.5), speed: random(.08, .32), color: Math.random()
                });
            }
        }
    }

    function clearOnlyOpaquePortraitPixels() {
        if (!portrait || !portrait.complete || !portrait.naturalWidth || !portrait.naturalHeight) return;
        const rect = portrait.getBoundingClientRect();
        const scale = Math.min(rect.width / portrait.naturalWidth, rect.height / portrait.naturalHeight);
        const imageWidth = portrait.naturalWidth * scale;
        const imageHeight = portrait.naturalHeight * scale;
        const imageX = rect.left + (rect.width - imageWidth) / 2;
        const imageY = rect.bottom - imageHeight; // object-position: center bottom
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(portrait, imageX, imageY, imageWidth, imageHeight);
        ctx.globalCompositeOperation = 'lighter';
    }

    function draw(now) {
        raf = 0;
        const dt = Math.min((now - last) / 1000 || 0, .04);
        last = now;
        if (!reducedMotion) time += dt;
        ctx.clearRect(0, 0, width, height);

        const cx = pointer.active ? pointer.x : width * (.5 + .12 * Math.sin(time * .28));
        const cy = pointer.active ? pointer.y : height * (.5 + .12 * Math.cos(time * .24));
        const ring = Math.min(width, height) * .23;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const p of particles) {
            p.angle += reducedMotion ? 0 : dt * p.speed;
            const wave = Math.sin(time * .8 + p.phase) * 12;
            let targetX = width / 2 + Math.cos(p.angle) * (p.radius + wave);
            let targetY = height / 2 + Math.sin(p.angle) * (p.radius + wave);
            const dx = targetX - cx, dy = targetY - cy;
            const distance = Math.hypot(dx, dy);
            if (pointer.active && distance < 18 * 5) {
                const pull = (1 - distance / (18 * 5)) * .32;
                targetX += dx * pull;
                targetY += dy * pull;
            } else if (!pointer.active) {
                const angle = Math.atan2(dy, dx);
                const ringForce = Math.exp(-Math.pow((distance - ring) / (ring * .42), 2));
                targetX += Math.cos(angle) * ringForce * 15;
                targetY += Math.sin(angle) * ringForce * 15;
            }
            const ease = reducedMotion ? 1 : Math.min(1, dt * 2.6);
            p.x += (targetX - p.x) * ease;
            p.y += (targetY - p.y) * ease;

            const color = palette(p.color + time * .035);
            const alpha = .3 + .55 * (0.5 + 0.5 * Math.sin(time * 1.3 + p.phase));
            const dx2 = Math.cos(p.angle + Math.PI / 2) * (2.5 + p.size);
            const dy2 = Math.sin(p.angle + Math.PI / 2) * (2.5 + p.size);
            ctx.strokeStyle = color;
            ctx.globalAlpha = alpha;
            ctx.lineWidth = p.size;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x - dx2, p.y - dy2);
            ctx.lineTo(p.x + dx2, p.y + dy2);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;

        for (let i = ripples.length - 1; i >= 0; i--) {
            const ripple = ripples[i];
            ripple.age += dt;
            ctx.beginPath();
            ctx.arc(ripple.x, ripple.y, ripple.age * 240, 0, Math.PI * 2);
            ctx.strokeStyle = palette(ripple.age * .3);
            ctx.globalAlpha = Math.max(0, 1 - ripple.age / .9) * .65;
            ctx.lineWidth = 2;
            ctx.stroke();
            if (ripple.age > .9) ripples.splice(i, 1);
        }
        ctx.globalAlpha = 1;
        clearOnlyOpaquePortraitPixels();
        ctx.restore();

        if (!reducedMotion || ripples.length) raf = requestAnimationFrame(draw);
    }

    window.addEventListener('pointermove', e => {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = pointer.x >= 0 && pointer.x <= width && pointer.y >= 0 && pointer.y <= height;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { pointer.active = false; });
    window.addEventListener('pointerdown', e => {
        const x = e.clientX, y = e.clientY;
        if (x < 0 || x > width || y < 0 || y > height) return;
        ripples.push({ x, y, age: 0 });
        if (ripples.length > 4) ripples.shift();
        if (!raf) raf = requestAnimationFrame(draw);
    }, { passive: true });
    window.addEventListener('resize', resize, { passive: true });

    resize();
    raf = requestAnimationFrame(draw);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            cancelAnimationFrame(raf);
            raf = 0;
        } else if (!reducedMotion) {
            last = performance.now();
            if (!raf) raf = requestAnimationFrame(draw);
        }
    });
    window.addEventListener('beforeunload', () => cancelAnimationFrame(raf), { once: true });
})();

// Interactive Dot Grid background, recreated for the portfolio's plain HTML/CSS/JS setup.
(function initDotGrid() {
    const canvas = document.querySelector('#dot-grid-bg canvas');
    const portrait = document.querySelector('.main-portrait');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dotSize = 2.2;
    const gap = 18;
    const cell = dotSize * 2 + gap;
    const proximity = 140;
    const base = [113, 139, 119];
    const active = [220, 255, 225];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pointer = { x: -1000, y: -1000, active: false, strength: 0 };
    const shocks = [];
    let width = 0, height = 0, dpr = 1, dots = [], raf = 0, introStart = 0, last = 0;

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const ease = t => t * t * (3 - 2 * t);

    function clearOnlyOpaquePortraitPixels() {
        if (!portrait || !portrait.complete || !portrait.naturalWidth || !portrait.naturalHeight) return;
        const rect = portrait.getBoundingClientRect();
        const scale = Math.min(rect.width / portrait.naturalWidth, rect.height / portrait.naturalHeight);
        const imageWidth = portrait.naturalWidth * scale;
        const imageHeight = portrait.naturalHeight * scale;
        const imageX = rect.left + (rect.width - imageWidth) / 2;
        const imageY = rect.bottom - imageHeight; // object-position: center bottom
        ctx.globalCompositeOperation = 'destination-out';
        ctx.drawImage(portrait, imageX, imageY, imageWidth, imageHeight);
        ctx.globalCompositeOperation = 'source-over';
    }

    function resize() {
        dpr = Math.min(devicePixelRatio || 1, 1.5);
        width = innerWidth;
        height = innerHeight;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        dots = [];
        const cols = Math.ceil(width / cell) + 1;
        const rows = Math.ceil(height / cell) + 1;
        const startX = (width - (cols - 1) * cell) / 2;
        const startY = (height - (rows - 1) * cell) / 2;
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                dots.push({ x: startX + col * cell, y: startY + row * cell });
            }
        }
        introStart = performance.now();
        draw(performance.now(), true);
    }

    function draw(now, staticFrame = false) {
        raf = 0;
        const dt = Math.min((now - (last || now)) / 1000, 0.05);
        last = now;
        ctx.clearRect(0, 0, width, height);
        const intro = reducedMotion ? 1 : clamp((now - introStart) / 1100, 0, 1);
        const introEase = ease(intro);

        for (const dot of dots) {
            let dx = 0, dy = 0, energy = 0;
            const mx = dot.x - pointer.x;
            const my = dot.y - pointer.y;
            const distance = Math.hypot(mx, my);
            if (pointer.active && distance < proximity) {
                const influence = ease(1 - distance / proximity) * pointer.strength;
                energy = influence;
                if (distance > 0.1) {
                    dx += mx / distance * influence * 13;
                    dy += my / distance * influence * 13;
                }
            }

            for (const shock of shocks) {
                const age = (now - shock.start) / 1000;
                const front = age * 440;
                const dist = Math.hypot(dot.x - shock.x, dot.y - shock.y);
                const band = Math.exp(-Math.pow((dist - front) / 23, 2));
                energy = Math.max(energy, band * Math.max(0, 1 - age / 0.85));
                if (dist > 0.1) {
                    dx += (dot.x - shock.x) / dist * band * 9;
                    dy += (dot.y - shock.y) / dist * band * 9;
                }
            }

            const distanceFromCenter = Math.hypot(dot.x - width / 2, dot.y - height / 2);
            const appear = reducedMotion ? 1 : clamp(intro * 1.5 - distanceFromCenter / Math.hypot(width, height) * 0.8, 0, 1);
            const radius = dotSize * (0.72 + energy * 0.8) * (0.2 + 0.8 * ease(appear));
            const red = Math.round(base[0] + (active[0] - base[0]) * energy);
            const green = Math.round(base[1] + (active[1] - base[1]) * energy);
            const blue = Math.round(base[2] + (active[2] - base[2]) * energy);
            const alpha = (0.35 + energy * 0.65) * (0.2 + 0.8 * ease(appear));

            ctx.beginPath();
            ctx.arc(dot.x + dx, dot.y + dy, radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha * 0.72})`;
            ctx.shadowColor = 'rgba(190, 255, 205, 0.8)';
            ctx.shadowBlur = energy > 0.08 ? 5 + energy * 10 : 0;
            ctx.fill();
        }
        // Cut out only the non-transparent pixels of the selected main PNG.
        clearOnlyOpaquePortraitPixels();
        ctx.shadowBlur = 0;
        for (let i = shocks.length - 1; i >= 0; i--) {
            if (now - shocks[i].start > 900) shocks.splice(i, 1);
        }

        if (!staticFrame && !reducedMotion) {
            pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * Math.min(1, dt * 7);
            if (intro < 1 || pointer.strength > 0.01 || shocks.length) {
                raf = requestAnimationFrame(next => draw(next));
            }
        }
    }

    function wake() {
        if (!raf && !reducedMotion) raf = requestAnimationFrame(now => draw(now));
        else if (reducedMotion) draw(performance.now(), true);
    }

    window.addEventListener('pointermove', event => {
        pointer.x = event.clientX;
        pointer.y = event.clientY;
        pointer.active = true;
        wake();
    }, { passive: true });
    window.addEventListener('pointerleave', () => {
        pointer.active = false;
        wake();
    });
    window.addEventListener('pointerdown', event => {
        shocks.push({ x: event.clientX, y: event.clientY, start: performance.now() });
        if (shocks.length > 4) shocks.shift();
        wake();
    }, { passive: true });
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            cancelAnimationFrame(raf);
            raf = 0;
        } else {
            last = performance.now();
            wake();
        }
    });

    resize();
    if (!reducedMotion) wake();
    window.addEventListener('beforeunload', () => cancelAnimationFrame(raf), { once: true });
})();

// Type the Projects heading, card titles, and descriptions when the
// visitor reaches the Projects section (including via the top navigation).
(function initProjectTyping() {
    const section = document.querySelector('#projects');
    if (!section) return;

    const heading = section.querySelector(':scope > h2');
    const elements = [
        ...(heading ? [heading] : []),
        ...section.querySelectorAll('.project-card h3, .project-card p')
    ];
    if (!elements.length) return;

    const textItems = elements.map(element => ({
        element,
        text: element.textContent.trim().replace(/\s+/g, ' ')
    }));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reducedMotion) return;

    let active = false;
    let navigationRestart = false;
    let timers = [];

    function stopTyping() {
        active = false;
        timers.forEach(timer => {
            clearInterval(timer);
            clearTimeout(timer);
        });
        timers = [];
        textItems.forEach(item => {
            item.element.textContent = item.text;
            item.element.classList.remove('typing-text');
        });
    }

    function startTyping() {
        if (active) return;
        active = true;

        textItems.forEach(item => {
            item.element.textContent = '';
            item.element.classList.add('typing-text');
            item.element.setAttribute('aria-label', item.text);
        });

        let itemIndex = 0;
        function typeNextItem() {
            if (!active || itemIndex >= textItems.length) {
                if (active) textItems.forEach(item => item.element.classList.remove('typing-text'));
                return;
            }

            const item = textItems[itemIndex++];
            let characterIndex = 0;
            const timer = setInterval(() => {
                if (!active) {
                    clearInterval(timer);
                    return;
                }
                item.element.textContent += item.text.charAt(characterIndex++);
                if (characterIndex >= item.text.length) {
                    clearInterval(timer);
                    const nextTimer = setTimeout(typeNextItem, 250);
                    timers.push(nextTimer);
                }
            }, 38);
            timers.push(timer);
        }
        typeNextItem();
    }

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    startTyping();
                } else if (active && !navigationRestart) {
                    stopTyping();
                }
            });
        }, { threshold: 0.01 });
        observer.observe(section);
    } else {
        startTyping();
    }

    // Use document-level capture so the Projects link is caught reliably,
    // regardless of the surrounding navigation markup or other click handlers.
    document.addEventListener('click', event => {
        const link = event.target.closest('a[href="#projects"]');
        if (!link) return;

        navigationRestart = true;
        stopTyping();

        // Let the browser perform its normal anchor scroll, then restart typing.
        requestAnimationFrame(() => {
            startTyping();
        });
    }, true);
})();

// Gmail and Phone labels use CSS step animations so the typewriter effect
// starts reliably on every page load without waiting for JavaScript timers.


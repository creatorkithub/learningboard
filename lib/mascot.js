/**
 * LearningBoard Interactive 3D Mascot ("Chalky")
 * Desktop-only, lazy-loads self-hosted Three.js (/lib/three.module.min.js).
 * Reacts to cursor movement, clicks, double-clicks (board theme flip!),
 * scrolling, CTA hovers, FAQ toggles, and idle/sleepy state.
 */
(function () {
    'use strict';

    const DESKTOP_QUERY = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';
    const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
    const DISMISS_KEY = 'lb_mascot_hidden_v1';
    const MODE_KEY = 'lb_mascot_mode_v1';

    const desktopMQ = window.matchMedia(DESKTOP_QUERY);
    if (!desktopMQ.matches) return; // Mobile/tablet download 0 bytes of Three.js

    const scriptEl = document.currentScript || document.querySelector('script[src*="mascot.js"]');
    const isFloating = Boolean(scriptEl && scriptEl.dataset.lbMascot === 'floating');
    const boardKind = (scriptEl && scriptEl.dataset.board) || '';

    let slot = isFloating ? document.getElementById('lb-mascot-float') : document.getElementById('lb-mascot-slot');
    if (!slot && isFloating) {
        slot = document.createElement('div');
        slot.id = 'lb-mascot-float';
        document.body.appendChild(slot);
    }
    if (!slot) return;

    const MODES = [
        {
            name: 'Greenboard',
            slate: 0x1b2e22,
            frame: 0x8f5b2e,
            frameEdge: 0x6e431f,
            accent: 0x34d399,
            accentHex: '#34d399',
            glow: 'rgba(52, 211, 153, 0.22)',
            chalk: 0xf4f4f5,
            doodleColor: 'rgba(241, 245, 249, 0.16)',
            eyeBg: 0x0b1710,
            pupil: 0x34d399,
            mouth: 0xecfdf5,
            brow: 0xd1fae5,
            cheek: 0x34d399,
            eraserTop: 0xfbbf24,
            dust: 0xe2fcef
        },
        {
            name: 'Blackboard',
            slate: 0x15181c,
            frame: 0x9a6b3e,
            frameEdge: 0x6b4522,
            accent: 0x60a5fa,
            accentHex: '#60a5fa',
            glow: 'rgba(96, 165, 250, 0.20)',
            chalk: 0xf8fafc,
            doodleColor: 'rgba(248, 250, 252, 0.14)',
            eyeBg: 0x05070a,
            pupil: 0x60a5fa,
            mouth: 0xf1f5f9,
            brow: 0xdbeafe,
            cheek: 0x60a5fa,
            eraserTop: 0xf87171,
            dust: 0xf1f5f9
        },
        {
            name: 'Whiteboard',
            slate: 0xeef2f6,
            frame: 0x64748b,
            frameEdge: 0x475569,
            accent: 0x10b981,
            accentHex: '#10b981',
            glow: 'rgba(16, 185, 129, 0.22)',
            chalk: 0x2563eb,
            doodleColor: 'rgba(30, 41, 59, 0.13)',
            eyeBg: 0x0f172a,
            pupil: 0x34d399,
            mouth: 0x1e293b,
            brow: 0x334155,
            cheek: 0xfb7185,
            eraserTop: 0x3b82f6,
            dust: 0x93c5fd
        }
    ];

    const TIPS = [
        'Hey! Ready to teach something cool?',
        'Try double-clicking me to switch boards!',
        'Pressure-sensitive stylus works right in the app.',
        'Psst — LearningBoard works 100% offline too!',
        'Greenboard mode is easy on the eyes.',
        'Need a blank canvas for Zoom? Hit Launch!',
        'Press and drag me to give a little spin.'
    ];

    function injectStyles() {
        if (document.getElementById('lb-mascot-styles')) return;
        const style = document.createElement('style');
        style.id = 'lb-mascot-styles';
        style.textContent = `
            #lb-mascot-slot {
                display: none;
            }
            @media (min-width: 1024px) and (hover: hover) and (pointer: fine) {
                #lb-mascot-slot {
                    display: block;
                    position: relative;
                    z-index: 20;
                    margin-bottom: 24px;
                }
            }
            .lb-mascot-card {
                position: relative;
                background: radial-gradient(circle at 50% 42%, var(--lb-m-glow, rgba(52, 211, 153, 0.18)), rgba(255, 255, 255, 0.025) 68%);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                border: 1px solid rgba(255, 255, 255, 0.08);
                border-radius: 18px;
                padding: 14px 14px 12px;
                box-shadow: 0 10px 32px rgba(0, 0, 0, 0.25);
                overflow: visible;
                user-select: none;
                transition: border-color 0.35s ease, box-shadow 0.35s ease, background 0.35s ease;
            }
            .lb-mascot-card:hover {
                border-color: rgba(52, 211, 153, 0.35);
                box-shadow: 0 14px 36px rgba(16, 185, 129, 0.12);
            }
            .lb-mascot-header {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 4px;
                position: relative;
                z-index: 3;
            }
            .lb-mascot-badge {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                font-size: 0.72rem;
                font-weight: 600;
                letter-spacing: 0.04em;
                text-transform: uppercase;
                color: #94a3b8;
            }
            .lb-mascot-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: var(--lb-m-accent, #34d399);
                box-shadow: 0 0 8px var(--lb-m-accent, #34d399);
                transition: background 0.3s ease, box-shadow 0.3s ease;
            }
            .lb-mascot-actions {
                display: flex;
                align-items: center;
                gap: 4px;
            }
            .lb-mascot-icon-btn {
                appearance: none;
                border: none;
                background: rgba(255, 255, 255, 0.05);
                color: #94a3b8;
                width: 24px;
                height: 24px;
                border-radius: 6px;
                font-size: 0.85rem;
                line-height: 1;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                transition: background 0.2s ease, color 0.2s ease, transform 0.2s ease;
            }
            .lb-mascot-icon-btn:hover {
                background: rgba(255, 255, 255, 0.12);
                color: #f8fafc;
            }
            .lb-mascot-stage {
                position: relative;
                width: 100%;
                height: 230px;
                cursor: grab;
                border-radius: 12px;
                overflow: hidden;
                touch-action: none;
            }
            .lb-mascot-stage:active {
                cursor: grabbing;
            }
            .lb-mascot-stage canvas {
                display: block;
                width: 100% !important;
                height: 100% !important;
                outline: none;
            }
            .lb-mascot-bubble {
                position: absolute;
                left: 12px;
                right: 12px;
                bottom: calc(100% + 6px);
                background: rgba(15, 23, 42, 0.96);
                border: 1px solid var(--lb-m-accent, #34d399);
                color: #f0fdf4;
                font-size: 0.82rem;
                font-weight: 500;
                line-height: 1.38;
                padding: 9px 12px;
                border-radius: 12px;
                box-shadow: 0 12px 30px rgba(0, 0, 0, 0.42);
                text-align: center;
                pointer-events: none;
                opacity: 0;
                transform: translateY(8px) scale(0.95);
                transition: opacity 0.22s ease, transform 0.28s cubic-bezier(0.22, 1.35, 0.36, 1), border-color 0.3s ease;
                z-index: 25;
            }
            .lb-mascot-bubble::after {
                content: '';
                position: absolute;
                left: 50%;
                top: 100%;
                margin-left: -6px;
                border: 6px solid transparent;
                border-top-color: var(--lb-m-accent, #34d399);
            }
            .lb-mascot-bubble.flip-below {
                bottom: auto;
                top: calc(100% + 8px);
                transform: translateY(-8px) scale(0.95);
            }
            .lb-mascot-bubble.flip-below::after {
                top: auto;
                bottom: 100%;
                border-top-color: transparent;
                border-bottom-color: var(--lb-m-accent, #34d399);
            }
            .lb-mascot-bubble.show {
                opacity: 1;
                transform: translateY(0) scale(1);
            }
            .lb-mascot-footer {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-top: 6px;
                font-size: 0.78rem;
                color: #94a3b8;
            }
            .lb-mascot-hint {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .lb-mascot-mode-pill {
                appearance: none;
                border: 1px solid rgba(255, 255, 255, 0.1);
                background: rgba(255, 255, 255, 0.04);
                color: #cbd5e1;
                font-family: inherit;
                font-size: 0.72rem;
                font-weight: 600;
                padding: 3px 9px;
                border-radius: 999px;
                cursor: pointer;
                transition: border-color 0.2s ease, color 0.2s ease, background 0.2s ease;
                flex-shrink: 0;
            }
            .lb-mascot-mode-pill:hover {
                border-color: var(--lb-m-accent, #34d399);
                color: var(--lb-m-accent, #34d399);
                background: rgba(255, 255, 255, 0.07);
            }
            .lb-mascot-restore {
                display: flex;
                justify-content: flex-end;
                margin-bottom: 10px;
            }
            .lb-mascot-restore button {
                appearance: none;
                border: 1px solid rgba(255, 255, 255, 0.08);
                background: rgba(255, 255, 255, 0.03);
                color: #94a3b8;
                font-family: inherit;
                font-size: 0.78rem;
                font-weight: 500;
                padding: 6px 12px;
                border-radius: 999px;
                cursor: pointer;
                transition: color 0.2s ease, border-color 0.2s ease;
            }
            .lb-mascot-restore button:hover {
                color: #34d399;
                border-color: rgba(52, 211, 153, 0.35);
            }

            /* Floating transparent companion mode for /blackboard/ & /whiteboard/ */
            #lb-mascot-float {
                display: none;
            }
            @media (min-width: 1024px) and (hover: hover) and (pointer: fine) {
                #lb-mascot-float {
                    display: block;
                    position: fixed;
                    left: -6px;
                    bottom: -2px;
                    z-index: 85;
                    pointer-events: none;
                    transition: opacity 0.3s ease, transform 0.3s ease;
                }
                #lb-mascot-float.lb-scrolled-away {
                    opacity: 0;
                    transform: translateY(18px) scale(0.92);
                }
            }
            .lb-mascot-float-wrap {
                position: relative;
                width: 232px;
                height: 192px;
                pointer-events: auto;
                user-select: none;
                transition: opacity 0.25s ease, transform 0.25s ease;
            }
            .lb-mascot-float-wrap.lb-pass-through {
                pointer-events: none;
            }
            .lb-mascot-float-wrap.lb-drawing-near {
                opacity: 0.35;
            }
            .lb-mascot-float-stage {
                width: 100%;
                height: 100%;
                cursor: grab;
                touch-action: none;
                filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.36));
            }
            .lb-mascot-float-stage:active {
                cursor: grabbing;
            }
            .lb-mascot-float-stage canvas {
                display: block;
                width: 100% !important;
                height: 100% !important;
                outline: none;
            }
            .lb-mascot-float-hide {
                position: absolute;
                top: 22px;
                right: 30px;
                appearance: none;
                border: 1px solid rgba(255, 255, 255, 0.16);
                background: rgba(15, 23, 42, 0.72);
                color: #cbd5e1;
                width: 22px;
                height: 22px;
                border-radius: 50%;
                font-size: 0.85rem;
                line-height: 1;
                cursor: pointer;
                display: flex;
                align-items: center;
                justify-content: center;
                opacity: 0;
                transform: scale(0.85);
                transition: opacity 0.2s ease, transform 0.2s ease, background 0.2s ease, color 0.2s ease;
                z-index: 6;
                pointer-events: auto;
            }
            .lb-mascot-float-wrap:hover .lb-mascot-float-hide,
            .lb-mascot-float-hide:focus-visible {
                opacity: 1;
                transform: scale(1);
            }
            .lb-mascot-float-hide:hover {
                background: rgba(15, 23, 42, 0.95);
                color: #ffffff;
            }
            .lb-mascot-float-bubble {
                position: absolute;
                left: 24px;
                bottom: calc(100% - 30px);
                width: max-content;
                max-width: 220px;
                background: rgba(15, 23, 42, 0.94);
                border: 1px solid var(--lb-m-accent, #34d399);
                color: #f0fdf4;
                font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                font-size: 0.8rem;
                font-weight: 500;
                line-height: 1.35;
                padding: 8px 12px;
                border-radius: 12px;
                box-shadow: 0 10px 26px rgba(0, 0, 0, 0.42);
                pointer-events: none;
                opacity: 0;
                transform: translateY(8px) scale(0.95);
                transition: opacity 0.22s ease, transform 0.28s cubic-bezier(0.22, 1.35, 0.36, 1), border-color 0.3s ease;
                z-index: 12;
            }
            .lb-mascot-float-bubble::after {
                content: '';
                position: absolute;
                left: 84px;
                top: 100%;
                border: 6px solid transparent;
                border-top-color: var(--lb-m-accent, #34d399);
            }
            .lb-mascot-float-bubble.show {
                opacity: 1;
                transform: translateY(0) scale(1);
            }
            .lb-mascot-float-restore {
                appearance: none;
                pointer-events: auto;
                margin-left: 26px;
                margin-bottom: 20px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background: rgba(15, 23, 42, 0.72);
                backdrop-filter: blur(8px);
                color: #cbd5e1;
                font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                font-size: 0.74rem;
                font-weight: 600;
                padding: 6px 11px;
                border-radius: 999px;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                transition: border-color 0.2s ease, color 0.2s ease, background 0.2s ease;
            }
            .lb-mascot-float-restore:hover {
                border-color: #34d399;
                color: #34d399;
                background: rgba(15, 23, 42, 0.9);
            }
            .lb-mascot-float-restore .lb-r-dot {
                width: 6px;
                height: 6px;
                border-radius: 50%;
                background: #34d399;
                box-shadow: 0 0 6px #34d399;
            }
        `;
        document.head.appendChild(style);
    }

    function renderRestoreButton() {
        slot.innerHTML = '';
        if (isFloating) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lb-mascot-float-restore';
            btn.title = 'Show Chalky mascot';
            btn.innerHTML = '<span class="lb-r-dot"></span>Chalky';
            btn.addEventListener('click', () => {
                try { localStorage.removeItem(DISMISS_KEY); } catch (_) {}
                initMascot();
            });
            slot.appendChild(btn);
            return;
        }
        const wrap = document.createElement('div');
        wrap.className = 'lb-mascot-restore';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Show Chalky mascot';
        btn.addEventListener('click', () => {
            try { localStorage.removeItem(DISMISS_KEY); } catch (_) {}
            initMascot();
        });
        wrap.appendChild(btn);
        slot.appendChild(wrap);
    }

    injectStyles();

    let hidden = false;
    try { hidden = localStorage.getItem(DISMISS_KEY) === '1'; } catch (_) {}
    if (hidden) {
        renderRestoreButton();
        return;
    }

    let initialized = false;
    let cleanupFn = null;

    async function initMascot() {
        if (initialized) return;
        initialized = true;

        let THREE;
        try {
            THREE = await import('/lib/three.module.min.js');
        } catch (err) {
            console.warn('Chalky mascot: could not load Three.js', err);
            initialized = false;
            return;
        }

        // Abort gracefully if WebGL isn't available
        const testCanvas = document.createElement('canvas');
        const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
        if (!gl) {
            slot.innerHTML = '';
            initialized = false;
            return;
        }

        let modeIndex = 0;
        if (boardKind === 'whiteboard') {
            modeIndex = 2;
        } else if (boardKind === 'blackboard') {
            const activeBlack = document.querySelector('.board-theme-btn.black.active');
            modeIndex = activeBlack ? 1 : 0;
        } else {
            try {
                const saved = parseInt(localStorage.getItem(MODE_KEY) || '0', 10);
                if (saved >= 0 && saved < MODES.length) modeIndex = saved;
            } catch (_) {}
        }

        const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;

        // Build DOM (card mode for homepage, transparent floating buddy for boards)
        slot.innerHTML = '';
        const card = document.createElement('div');
        let stage, bubble, modePill, hideBtn;
        if (isFloating) {
            card.className = 'lb-mascot-float-wrap';
            card.setAttribute('aria-label', 'Chalky interactive 3D mascot');
            card.innerHTML = `
                <div class="lb-mascot-float-bubble" role="status" aria-live="polite"></div>
                <button type="button" class="lb-mascot-float-hide" title="Hide Chalky" aria-label="Hide Chalky">&times;</button>
                <div class="lb-mascot-float-stage" title="Chalky watches you draw! Click, double-click, or drag me."></div>
            `;
            slot.appendChild(card);
            stage = card.querySelector('.lb-mascot-float-stage');
            bubble = card.querySelector('.lb-mascot-float-bubble');
            hideBtn = card.querySelector('.lb-mascot-float-hide');
            modePill = null;
        } else {
            card.className = 'lb-mascot-card';
            card.setAttribute('aria-label', 'Chalky interactive 3D mascot');
            card.innerHTML = `
                <div class="lb-mascot-bubble" role="status" aria-live="polite"></div>
                <div class="lb-mascot-header">
                    <span class="lb-mascot-badge"><span class="lb-mascot-dot"></span>Chalky</span>
                    <div class="lb-mascot-actions">
                        <button type="button" class="lb-mascot-icon-btn lb-m-hide" title="Hide mascot" aria-label="Hide mascot">&times;</button>
                    </div>
                </div>
                <div class="lb-mascot-stage" title="Move cursor, click, double-click, or drag!"></div>
                <div class="lb-mascot-footer">
                    <span class="lb-mascot-hint">Move cursor or click me</span>
                    <button type="button" class="lb-mascot-mode-pill" title="Switch board style"></button>
                </div>
            `;
            slot.appendChild(card);
            stage = card.querySelector('.lb-mascot-stage');
            bubble = card.querySelector('.lb-mascot-bubble');
            modePill = card.querySelector('.lb-mascot-mode-pill');
            hideBtn = card.querySelector('.lb-m-hide');
        }

        function updateBubblePlacement() {
            if (isFloating) return;
            const nav = document.querySelector('.global-nav');
            const navBottom = nav ? nav.getBoundingClientRect().bottom : 0;
            const cardTop = card.getBoundingClientRect().top;
            // Flip below the card whenever there isn't enough room below the sticky navbar
            bubble.classList.toggle('flip-below', cardTop - navBottom < 68);
        }

        let tipTimer = null;
        let tipCursor = 0;
        function showBubble(text, ms = 3200) {
            bubble.textContent = text;
            updateBubblePlacement();
            bubble.classList.add('show');
            if (tipTimer) clearTimeout(tipTimer);
            tipTimer = setTimeout(() => {
                bubble.classList.remove('show');
            }, ms);
        }

        // Three.js scene setup
        const width = stage.clientWidth || (isFloating ? 232 : 292);
        const height = stage.clientHeight || (isFloating ? 192 : 230);

        const renderer = new THREE.WebGLRenderer({
            antialias: true,
            alpha: true,
            powerPreference: 'low-power'
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        stage.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
        camera.position.set(0, 0.12, isFloating ? 7.75 : 6.2);

        // Lighting
        const hemi = new THREE.HemisphereLight(0xdcfce7, 0x0f172a, 1.05);
        scene.add(hemi);

        const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
        keyLight.position.set(3.2, 4.4, 5.2);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x34d399, 1.05);
        rimLight.position.set(-4.0, 2.2, -2.5);
        scene.add(rimLight);

        const fillLight = new THREE.PointLight(0x3b82f6, 0.75, 12);
        fillLight.position.set(2.5, -1.8, 3.0);
        scene.add(fillLight);

        // Helper: rounded rectangle shape
        function roundedRectShape(w, h, r) {
            const s = new THREE.Shape();
            const x = -w / 2;
            const y = -h / 2;
            s.moveTo(x + r, y);
            s.lineTo(x + w - r, y);
            s.quadraticCurveTo(x + w, y, x + w, y + r);
            s.lineTo(x + w, y + h - r);
            s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            s.lineTo(x + r, y + h);
            s.quadraticCurveTo(x, y + h, x, y + h - r);
            s.lineTo(x, y + r);
            s.quadraticCurveTo(x, y, x + r, y);
            return s;
        }

        // Procedural chalk slate canvas texture
        function createSlateTexture(mode) {
            const c = document.createElement('canvas');
            c.width = 512;
            c.height = 384;
            const ctx = c.getContext('2d');

            const hex = '#' + mode.slate.toString(16).padStart(6, '0');
            ctx.fillStyle = hex;
            ctx.fillRect(0, 0, c.width, c.height);

            // Subtle chalk dust / smudge vignette
            const isLight = mode.name === 'Whiteboard';
            for (let i = 0; i < 6; i++) {
                const gx = Math.random() * c.width;
                const gy = Math.random() * c.height;
                const gr = 70 + Math.random() * 140;
                const grad = ctx.createRadialGradient(gx, gy, 5, gx, gy, gr);
                grad.addColorStop(0, isLight ? 'rgba(100,116,139,0.045)' : 'rgba(255,255,255,0.032)');
                grad.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, c.width, c.height);
            }

            // Tiny charming faint doodles near corners
            ctx.strokeStyle = mode.doodleColor;
            ctx.fillStyle = mode.doodleColor;
            ctx.lineWidth = 3;
            ctx.lineCap = 'round';
            ctx.font = 'italic 600 26px Georgia, serif';
            ctx.fillText('π', 34, 62);
            ctx.fillText('∑', 442, 72);
            ctx.font = 'italic 600 18px Georgia, serif';
            ctx.fillText('a²+b²', 34, 344);

            // Mini doodle star top-right
            ctx.beginPath();
            ctx.moveTo(458, 326);
            ctx.lineTo(464, 340);
            ctx.lineTo(478, 342);
            ctx.lineTo(467, 352);
            ctx.lineTo(470, 366);
            ctx.lineTo(458, 358);
            ctx.lineTo(446, 366);
            ctx.lineTo(449, 352);
            ctx.lineTo(438, 342);
            ctx.lineTo(452, 340);
            ctx.closePath();
            ctx.stroke();

            const tex = new THREE.CanvasTexture(c);
            tex.colorSpace = THREE.SRGBColorSpace;
            return tex;
        }

        // Character root hierarchy
        const root = new THREE.Group();
        scene.add(root);

        const bodyPivot = new THREE.Group();
        bodyPivot.position.y = 0.08;
        root.add(bodyPivot);

        // Materials
        const frameMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].frame,
            roughness: 0.52,
            metalness: 0.06
        });
        const frameEdgeMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].frameEdge,
            roughness: 0.62,
            metalness: 0.08
        });
        let slateTex = createSlateTexture(MODES[modeIndex]);
        const slateMat = new THREE.MeshStandardMaterial({
            map: slateTex,
            roughness: 0.88,
            metalness: 0.02
        });
        const brassMat = new THREE.MeshStandardMaterial({
            color: 0xe6b86a,
            roughness: 0.28,
            metalness: 0.72
        });
        const eyeBgMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].eyeBg,
            roughness: 0.14,
            metalness: 0.1
        });
        const pupilMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].pupil,
            emissive: MODES[modeIndex].pupil,
            emissiveIntensity: 0.65,
            roughness: 0.2
        });
        const sparkleMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const mouthMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].mouth,
            emissive: MODES[modeIndex].mouth,
            emissiveIntensity: 0.15,
            roughness: 0.35
        });
        const browMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].brow,
            roughness: 0.45
        });
        const cheekMat = new THREE.MeshBasicMaterial({
            color: MODES[modeIndex].cheek,
            transparent: true,
            opacity: 0.36
        });
        const chalkMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].chalk,
            roughness: 0.82
        });
        const handMat = new THREE.MeshStandardMaterial({
            color: 0xf8fafc,
            roughness: 0.32,
            metalness: 0.04
        });
        const cuffMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].accent,
            emissive: MODES[modeIndex].accent,
            emissiveIntensity: 0.22,
            roughness: 0.35
        });
        const eraserTopMat = new THREE.MeshStandardMaterial({
            color: MODES[modeIndex].eraserTop,
            roughness: 0.55
        });
        const feltMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            roughness: 0.95
        });

        // Outer beveled wooden frame
        const frameShape = roundedRectShape(2.42, 1.84, 0.26);
        const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
            depth: 0.26,
            bevelEnabled: true,
            bevelThickness: 0.07,
            bevelSize: 0.06,
            bevelSegments: 5,
            curveSegments: 16
        });
        frameGeo.center();
        const frameMesh = new THREE.Mesh(frameGeo, [frameMat, frameEdgeMat]);
        bodyPivot.add(frameMesh);

        // Front slate surface
        const slateShape = roundedRectShape(2.04, 1.46, 0.14);
        const slateGeo = new THREE.ExtrudeGeometry(slateShape, {
            depth: 0.04,
            bevelEnabled: false,
            curveSegments: 12
        });
        // Normalize UVs cleanly onto [0, 1]
        const pos = slateGeo.attributes.position;
        const uv = slateGeo.attributes.uv;
        for (let i = 0; i < pos.count; i++) {
            uv.setXY(i, (pos.getX(i) + 1.02) / 2.04, (pos.getY(i) + 0.73) / 1.46);
        }
        slateGeo.center();
        const slateMesh = new THREE.Mesh(slateGeo, slateMat);
        slateMesh.position.z = 0.185;
        bodyPivot.add(slateMesh);

        // Back plate so 360° spin looks complete
        const backPlate = new THREE.Mesh(slateGeo, slateMat);
        backPlate.position.z = -0.185;
        backPlate.rotation.y = Math.PI;
        bodyPivot.add(backPlate);

        // Small brass corner pins
        const pinGeo = new THREE.SphereGeometry(0.042, 12, 12);
        [
            [-1.12, 0.83],
            [1.12, 0.83],
            [-1.12, -0.83],
            [1.12, -0.83]
        ].forEach(([x, y]) => {
            const pin = new THREE.Mesh(pinGeo, brassMat);
            pin.position.set(x, y, 0.21);
            bodyPivot.add(pin);
        });

        // Cute mini antenna / easel tuft on top with glowing tip
        const tuftGroup = new THREE.Group();
        tuftGroup.position.set(0, 0.99, 0.0);
        bodyPivot.add(tuftGroup);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.24, 10), brassMat);
        stem.position.y = 0.1;
        tuftGroup.add(stem);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), cuffMat);
        bulb.position.y = 0.26;
        tuftGroup.add(bulb);

        // Front chalk tray shelf
        const tray = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.09, 0.34), frameMat);
        tray.position.set(0, -0.96, 0.22);
        bodyPivot.add(tray);

        // Tiny resting chalk stick & eraser on tray
        const trayChalk = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.38, 12), chalkMat);
        trayChalk.rotation.z = Math.PI / 2;
        trayChalk.rotation.y = 0.08;
        trayChalk.position.set(-0.56, -0.875, 0.29);
        bodyPivot.add(trayChalk);

        const eraserGroup = new THREE.Group();
        eraserGroup.position.set(0.56, -0.865, 0.28);
        eraserGroup.rotation.y = -0.14;
        const eraserTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.15), eraserTopMat);
        eraserTop.position.y = 0.03;
        const eraserBottom = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.15), feltMat);
        eraserBottom.position.y = -0.035;
        eraserGroup.add(eraserTop, eraserBottom);
        bodyPivot.add(eraserGroup);

        // Expressive Face Group
        const faceGroup = new THREE.Group();
        faceGroup.position.set(0, 0.06, 0.21);
        bodyPivot.add(faceGroup);

        function createEye(side) {
            const g = new THREE.Group();
            g.position.set(side * 0.44, 0.11, 0.01);

            const socket = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), eyeBgMat);
            socket.scale.set(1, 1.08, 0.32);
            g.add(socket);

            const irisPivot = new THREE.Group();
            irisPivot.position.z = 0.068;
            g.add(irisPivot);

            const iris = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 20), pupilMat);
            iris.scale.set(1, 1.08, 0.32);
            irisPivot.add(iris);

            const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 12), sparkleMat);
            catch1.position.set(0.045, 0.055, 0.032);
            irisPivot.add(catch1);

            const catch2 = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 10), sparkleMat);
            catch2.position.set(-0.042, -0.035, 0.03);
            irisPivot.add(catch2);

            return { group: g, irisPivot };
        }

        const leftEye = createEye(-1);
        const rightEye = createEye(1);
        faceGroup.add(leftEye.group, rightEye.group);

        // Eyebrows
        const browGeo = new THREE.CapsuleGeometry(0.026, 0.22, 6, 12);
        const leftBrow = new THREE.Mesh(browGeo, browMat);
        leftBrow.rotation.z = Math.PI / 2 - 0.12;
        leftBrow.position.set(-0.44, 0.44, 0.04);
        const rightBrow = new THREE.Mesh(browGeo, browMat);
        rightBrow.rotation.z = Math.PI / 2 + 0.12;
        rightBrow.position.set(0.44, 0.44, 0.04);
        faceGroup.add(leftBrow, rightBrow);

        // Rosy / mint cheeks
        const cheekGeo = new THREE.CircleGeometry(0.13, 20);
        const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
        leftCheek.scale.set(1.25, 0.72, 1);
        leftCheek.position.set(-0.68, -0.15, 0.015);
        const rightCheek = new THREE.Mesh(cheekGeo, cheekMat);
        rightCheek.scale.set(1.25, 0.72, 1);
        rightCheek.position.set(0.68, -0.15, 0.015);
        faceGroup.add(leftCheek, rightCheek);

        // Smile mouth
        const smileGeo = new THREE.TorusGeometry(0.19, 0.028, 12, 28, Math.PI);
        const smile = new THREE.Mesh(smileGeo, mouthMat);
        smile.rotation.z = Math.PI;
        smile.position.set(0, -0.16, 0.04);
        faceGroup.add(smile);

        // Surprised "O" mouth (toggled on click)
        const oMouth = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.026, 12, 24), mouthMat);
        oMouth.position.set(0, -0.25, 0.04);
        oMouth.visible = false;
        faceGroup.add(oMouth);

        // Floating hands
        const leftHand = new THREE.Group();
        leftHand.position.set(-1.58, -0.26, 0.24);
        const lhPalm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), handMat);
        const lhCuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.04, 12, 20), cuffMat);
        lhCuff.rotation.x = Math.PI / 2;
        lhCuff.position.y = -0.1;
        leftHand.add(lhPalm, lhCuff);
        root.add(leftHand);

        const rightHand = new THREE.Group();
        rightHand.position.set(1.62, -0.12, 0.34);
        const rhPalm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), handMat);
        const rhCuff = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.04, 12, 20), cuffMat);
        rhCuff.rotation.x = Math.PI / 2;
        rhCuff.position.y = -0.1;
        // Held glowing chalk / marker stick
        const heldChalk = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.62, 14), chalkMat);
        heldChalk.position.set(0.08, 0.22, 0.14);
        heldChalk.rotation.z = -0.45;
        heldChalk.rotation.x = 0.28;
        const chalkTip = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 12), cuffMat);
        chalkTip.position.set(0.21, 0.48, 0.22);
        rightHand.add(rhPalm, rhCuff, heldChalk, chalkTip);
        root.add(rightHand);

        // Soft floating shadow disc under Chalky
        const shadowCanvas = document.createElement('canvas');
        shadowCanvas.width = 128;
        shadowCanvas.height = 128;
        const sctx = shadowCanvas.getContext('2d');
        const sg = sctx.createRadialGradient(64, 64, 8, 64, 64, 60);
        sg.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
        sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        sctx.fillStyle = sg;
        sctx.fillRect(0, 0, 128, 128);
        const shadowTex = new THREE.CanvasTexture(shadowCanvas);
        const shadowMat = new THREE.MeshBasicMaterial({
            map: shadowTex,
            transparent: true,
            depthWrite: false,
            opacity: 0.72
        });
        const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), shadowMat);
        shadowMesh.rotation.x = -Math.PI / 2;
        shadowMesh.position.set(0, -1.26, 0);
        scene.add(shadowMesh);

        // Subtle floating ambient chalk motes
        const moteCount = 14;
        const moteGeo = new THREE.BufferGeometry();
        const motePos = new Float32Array(moteCount * 3);
        const moteSeeds = [];
        for (let i = 0; i < moteCount; i++) {
            motePos[i * 3] = (Math.random() - 0.5) * 4.4;
            motePos[i * 3 + 1] = (Math.random() - 0.5) * 3.0;
            motePos[i * 3 + 2] = -0.8 + Math.random() * 1.6;
            moteSeeds.push(Math.random() * Math.PI * 2);
        }
        moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
        const moteMat = new THREE.PointsMaterial({
            color: MODES[modeIndex].dust,
            size: 0.055,
            transparent: true,
            opacity: 0.45,
            depthWrite: false
        });
        const motes = new THREE.Points(moteGeo, moteMat);
        scene.add(motes);

        // Chalk-dust burst particles on click
        const burstPool = [];
        const burstGeo = new THREE.SphereGeometry(0.05, 8, 8);
        function spawnBurst(count = 16) {
            const color = MODES[modeIndex].dust;
            for (let i = 0; i < count; i++) {
                const mat = new THREE.MeshBasicMaterial({
                    color: i % 3 === 0 ? MODES[modeIndex].accent : color,
                    transparent: true,
                    opacity: 0.95
                });
                const m = new THREE.Mesh(burstGeo, mat);
                const angle = Math.random() * Math.PI * 2;
                const speed = 1.2 + Math.random() * 2.2;
                m.position.set((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.5, 0.55);
                scene.add(m);
                burstPool.push({
                    mesh: m,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed + 1.1,
                    vz: (Math.random() - 0.2) * 1.4,
                    life: 1.0,
                    decay: 1.2 + Math.random() * 0.7
                });
            }
        }

        // Apply board theme mode
        function applyMode(idx, save = true) {
            modeIndex = (idx + MODES.length) % MODES.length;
            const m = MODES[modeIndex];
            if (save && !boardKind) {
                try { localStorage.setItem(MODE_KEY, String(modeIndex)); } catch (_) {}
            }

            card.style.setProperty('--lb-m-accent', m.accentHex);
            card.style.setProperty('--lb-m-glow', m.glow);
            if (modePill) modePill.textContent = m.name;

            frameMat.color.setHex(m.frame);
            frameEdgeMat.color.setHex(m.frameEdge);
            rimLight.color.setHex(m.accent);
            eyeBgMat.color.setHex(m.eyeBg);
            pupilMat.color.setHex(m.pupil);
            pupilMat.emissive.setHex(m.pupil);
            mouthMat.color.setHex(m.mouth);
            mouthMat.emissive.setHex(m.mouth);
            browMat.color.setHex(m.brow);
            cheekMat.color.setHex(m.cheek);
            chalkMat.color.setHex(m.chalk);
            cuffMat.color.setHex(m.accent);
            cuffMat.emissive.setHex(m.accent);
            eraserTopMat.color.setHex(m.eraserTop);
            moteMat.color.setHex(m.dust);

            const nextTex = createSlateTexture(m);
            slateMat.map = nextTex;
            slateMat.needsUpdate = true;
            slateTex.dispose();
            slateTex = nextTex;
        }
        applyMode(modeIndex);

        // Interaction state
        const targetLook = { x: 0, y: 0 };
        const smoothLook = { x: 0, y: 0 };
        let lastActivity = performance.now();
        let blinkTimer = 2.6;
        let blinkPhase = 0; // 0 open, >0 blinking
        let bounceVel = 0;
        let bounceY = 0;
        let spinVel = 0;
        let spinY = 0;
        let squash = 0;
        let waveTimer = 1.4; // Friendly welcome wave!
        let surprisedTimer = 0;
        let ctaHovering = false;
        let scrollTiltTarget = 0;
        let scrollTilt = 0;
        let lastScrollY = window.scrollY;
        let dragActive = false;
        let dragStartX = 0;
        let dragMoved = false;
        let dragSpinTarget = 0;
        let isDrawing = false;
        let drawStartTime = 0;

        function wake() {
            lastActivity = performance.now();
        }

        function triggerReaction(type) {
            wake();
            if (type === 'hop') {
                bounceVel = 4.6;
                squash = 0.16;
                surprisedTimer = 0.45;
                waveTimer = 1.2;
                spawnBurst(14);
            } else if (type === 'spin') {
                bounceVel = 5.4;
                spinVel = Math.PI * 4.2;
                squash = 0.2;
                surprisedTimer = 0.7;
                waveTimer = 1.5;
                spawnBurst(24);
            } else if (type === 'perk') {
                bounceVel = 2.4;
                waveTimer = 1.1;
            }
        }

        // Event handlers
        function onPointerMove(e) {
            wake();
            const rect = stage.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const dx = (e.clientX - cx) / Math.max(window.innerWidth * 0.45, 280);
            const dy = (e.clientY - cy) / Math.max(window.innerHeight * 0.45, 240);
            targetLook.x = Math.max(-1, Math.min(1, dx));
            targetLook.y = Math.max(-1, Math.min(1, -dy));

            if (isFloating && isDrawing) {
                const pad = 0;
                const near =
                    e.clientX < rect.right + pad &&
                    e.clientX > rect.left - pad &&
                    e.clientY > rect.top - pad &&
                    e.clientY < rect.bottom + pad;
                card.classList.toggle('lb-drawing-near', near);
            }

            if (dragActive) {
                const moved = e.clientX - dragStartX;
                if (Math.abs(moved) > 5) dragMoved = true;
                dragSpinTarget = Math.max(-1.1, Math.min(1.1, moved * 0.012));
            }
        }

        function onPointerLeaveDoc() {
            targetLook.x = 0;
            targetLook.y = 0;
        }

        function onScroll() {
            wake();
            const dy = window.scrollY - lastScrollY;
            lastScrollY = window.scrollY;
            scrollTiltTarget = Math.max(-0.22, Math.min(0.22, dy * 0.008));
            if (isFloating) {
                slot.classList.toggle('lb-scrolled-away', window.scrollY > 180);
            } else if (bubble.classList.contains('show')) {
                updateBubblePlacement();
            }
        }

        function onStagePointerDown(e) {
            if (e.button !== 0) return;
            dragActive = true;
            dragMoved = false;
            dragStartX = e.clientX;
            wake();
        }

        function onWindowPointerUp() {
            if (!dragActive) return;
            dragActive = false;
            dragSpinTarget = 0;
        }

        let clickTimer = null;
        function onStageClick() {
            if (dragMoved) return;
            if (clickTimer) {
                clearTimeout(clickTimer);
                clickTimer = null;
                if (boardKind) {
                    // On boards, double-click gives a joyful 360° spin!
                    triggerReaction('spin');
                    showBubble('Whoa! Nice double-click!', 2400);
                } else {
                    // On homepage, double-click flips Chalky's board theme!
                    applyMode(modeIndex + 1);
                    triggerReaction('spin');
                    showBubble(`Switched to ${MODES[modeIndex].name} mode!`, 2800);
                }
                return;
            }
            clickTimer = setTimeout(() => {
                clickTimer = null;
                triggerReaction('hop');
                const pool = isFloating
                    ? [
                        'Nice stroke! Keep going!',
                        'I’ll fade aside if you draw here.',
                        'Click × anytime to hide me for Zoom!',
                        'Double-click me for a spin!',
                        'Love this board setup!'
                    ]
                    : TIPS;
                showBubble(pool[tipCursor % pool.length], 3200);
                tipCursor++;
            }, 220);
        }

        function onModePillClick() {
            applyMode(modeIndex + 1);
            triggerReaction('spin');
            showBubble(`${MODES[modeIndex].name} mode looks sharp!`, 2600);
        }

        function onHideClick() {
            dispose();
            try { localStorage.setItem(DISMISS_KEY, '1'); } catch (_) {}
            renderRestoreButton();
        }

        // Contextual page reactions
        const ctaLinks = Array.from(document.querySelectorAll('.cta-btn-large, .global-nav-btn, .widget-btn'));
        const onCtaEnter = () => {
            ctaHovering = true;
            triggerReaction('perk');
        };
        const onCtaLeave = () => {
            ctaHovering = false;
        };
        ctaLinks.forEach((el) => {
            el.addEventListener('pointerenter', onCtaEnter);
            el.addEventListener('pointerleave', onCtaLeave);
        });

        const faqItems = Array.from(document.querySelectorAll('details.faq-item'));
        const onFaqToggle = (e) => {
            if (e.target.open) {
                triggerReaction('perk');
                showBubble('Good question!', 2200);
            }
        };
        faqItems.forEach((el) => el.addEventListener('toggle', onFaqToggle));

        // Live drawing awareness on /blackboard/ and /whiteboard/
        const boardCanvas = isFloating ? document.getElementById('board-canvas') : null;
        const onBoardDown = () => {
            isDrawing = true;
            drawStartTime = performance.now();
            card.classList.add('lb-pass-through');
            wake();
        };
        const onBoardUp = () => {
            if (!isDrawing) return;
            const heldMs = performance.now() - drawStartTime;
            isDrawing = false;
            card.classList.remove('lb-pass-through', 'lb-drawing-near');
            if (heldMs > 1200) {
                bounceVel = Math.max(bounceVel, 2.2);
                waveTimer = Math.max(waveTimer, 0.7);
            }
        };
        if (boardCanvas) {
            boardCanvas.addEventListener('pointerdown', onBoardDown);
            window.addEventListener('pointerup', onBoardUp);
            window.addEventListener('pointercancel', onBoardUp);
        }

        // Sync Chalky's slate theme with Greenboard / Blackboard toggle buttons
        const themeBtns = boardKind === 'blackboard'
            ? Array.from(document.querySelectorAll('.board-theme-btn'))
            : [];
        const syncBoardTheme = () => {
            const activeBlack = document.querySelector('.board-theme-btn.black.active');
            const targetIdx = activeBlack ? 1 : 0;
            if (targetIdx !== modeIndex) {
                applyMode(targetIdx, false);
                triggerReaction('spin');
                showBubble(`${MODES[targetIdx].name} mode!`, 2000);
            }
        };
        const themeObs = themeBtns.length ? new MutationObserver(syncBoardTheme) : null;
        themeBtns.forEach((btn) => {
            themeObs.observe(btn, { attributes: true, attributeFilter: ['class'] });
        });

        // Resize observer
        const resizeObs = new ResizeObserver(() => {
            const w = stage.clientWidth;
            const h = stage.clientHeight;
            if (w > 0 && h > 0) {
                camera.aspect = w / h;
                camera.updateProjectionMatrix();
                renderer.setSize(w, h, false);
            }
        });
        resizeObs.observe(stage);

        window.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('pointerleave', onPointerLeaveDoc);
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('pointerup', onWindowPointerUp);
        stage.addEventListener('pointerdown', onStagePointerDown);
        stage.addEventListener('click', onStageClick);
        if (modePill) modePill.addEventListener('click', onModePillClick);
        hideBtn.addEventListener('click', onHideClick);

        // Welcome message briefly on first appearance
        const greetTimer = setTimeout(() => {
            if (document.body.contains(card)) {
                showBubble(
                    isFloating
                        ? 'Hey! I’m Chalky — happy teaching!'
                        : 'Hi! Move your cursor — I’m watching!',
                    3200
                );
            }
        }, 900);

        // Animation loop
        let rafId = 0;
        let lastTime = performance.now();
        let elapsed = 0;
        let disposed = false;

        function animate(now) {
            if (disposed) return;
            rafId = requestAnimationFrame(animate);
            if (document.hidden) {
                lastTime = now;
                return;
            }

            const dt = Math.min((now - lastTime) / 1000, 0.05);
            lastTime = now;
            elapsed += dt;

            const idleSec = (now - lastActivity) / 1000;
            const sleepy = idleSec > 18 && !ctaHovering && !isDrawing;

            // Smooth cursor tracking
            const trackSpeed = 1 - Math.exp(-8.5 * dt);
            smoothLook.x += (targetLook.x - smoothLook.x) * trackSpeed;
            smoothLook.y += (targetLook.y - smoothLook.y) * trackSpeed;

            // Scroll tilt decay
            scrollTiltTarget *= Math.exp(-6.0 * dt);
            scrollTilt += (scrollTiltTarget - scrollTilt) * (1 - Math.exp(-10 * dt));

            // Hop physics
            bounceVel -= 18.0 * dt;
            bounceY += bounceVel * dt;
            if (bounceY < 0) {
                if (bounceVel < -1.8) {
                    bounceVel = -bounceVel * 0.25;
                    squash = Math.max(squash, 0.12);
                } else {
                    bounceVel = 0;
                }
                bounceY = 0;
            }

            // Spin physics
            spinY += spinVel * dt;
            spinVel *= Math.exp(-4.5 * dt);
            if (Math.abs(spinVel) < 0.02) {
                // Smoothly unwind spin back toward 0 mod 2π
                const nearest = Math.round(spinY / (Math.PI * 2)) * (Math.PI * 2);
                spinY += (nearest - spinY) * (1 - Math.exp(-8 * dt));
            }

            // Squash & stretch recovery
            squash *= Math.exp(-10 * dt);
            const stretchY = 1 + squash * 0.65 - (bounceY > 0.05 ? 0 : squash * 0.45);
            const stretchX = 1 / Math.sqrt(Math.max(stretchY, 0.7));

            // Gentle idle float / breathing
            const floatAmp = reducedMotion ? 0 : (sleepy ? 0.04 : 0.09);
            const floatFreq = sleepy ? 1.0 : 2.1;
            const floatY = Math.sin(elapsed * floatFreq) * floatAmp;

            root.position.y = floatY + bounceY * 0.34;
            bodyPivot.scale.set(stretchX, stretchY, stretchX);

            // Body rotation toward cursor + subtle tilt + drag + spin
            const lookYaw = smoothLook.x * 0.46;
            const lookPitch = -smoothLook.y * 0.30 + scrollTilt + (sleepy ? 0.12 : 0);
            const lookRoll = -smoothLook.x * 0.08 + Math.sin(elapsed * 1.1) * (reducedMotion ? 0 : 0.025);
            bodyPivot.rotation.y = lookYaw + spinY + dragSpinTarget;
            bodyPivot.rotation.x = lookPitch;
            bodyPivot.rotation.z = lookRoll;

            // Shadow responds to height
            const hRatio = Math.max(0.45, 1 - (root.position.y + 0.1) * 0.48);
            shadowMesh.scale.set(hRatio, hRatio, 1);
            shadowMat.opacity = 0.7 * hRatio;

            // Tuft bobble
            tuftGroup.rotation.z = Math.sin(elapsed * 3.1) * (reducedMotion ? 0 : 0.12) - smoothLook.x * 0.22;
            tuftGroup.rotation.x = smoothLook.y * 0.16;

            // Eye iris tracking
            const irisX = smoothLook.x * 0.095;
            const irisY = smoothLook.y * 0.085;
            leftEye.irisPivot.position.x = irisX;
            leftEye.irisPivot.position.y = irisY;
            rightEye.irisPivot.position.x = irisX;
            rightEye.irisPivot.position.y = irisY;

            // Blinking & sleepy eyelids
            blinkTimer -= dt;
            if (blinkTimer <= 0 && !sleepy) {
                blinkPhase = 0.16;
                blinkTimer = 2.6 + Math.random() * 3.2;
            }
            if (blinkPhase > 0) blinkPhase = Math.max(0, blinkPhase - dt);

            let eyeScaleY = 1.0;
            if (sleepy) {
                eyeScaleY = 0.28 + Math.sin(elapsed * 1.3) * 0.04;
            } else if (blinkPhase > 0) {
                const t = blinkPhase / 0.16;
                eyeScaleY = Math.max(0.08, Math.abs(t * 2 - 1));
            } else if (ctaHovering || surprisedTimer > 0) {
                eyeScaleY = 1.18;
            }
            leftEye.group.scale.y = eyeScaleY;
            rightEye.group.scale.y = eyeScaleY;

            // Eyebrow expression
            const browLift = ctaHovering ? 0.09 : (surprisedTimer > 0 ? 0.11 : (sleepy ? -0.05 : 0));
            const browTilt = ctaHovering ? 0.18 : (smoothLook.x * 0.06);
            leftBrow.position.y = 0.44 + browLift;
            rightBrow.position.y = 0.44 + browLift;
            leftBrow.rotation.z = Math.PI / 2 - 0.10 - browTilt;
            rightBrow.rotation.z = Math.PI / 2 + 0.10 + browTilt;

            // Cheek glow when happy / hovered
            cheekMat.opacity = (ctaHovering || surprisedTimer > 0) ? 0.62 : (sleepy ? 0.16 : 0.34);

            // Mouth expression
            if (surprisedTimer > 0) {
                surprisedTimer = Math.max(0, surprisedTimer - dt);
                smile.visible = false;
                oMouth.visible = true;
            } else {
                smile.visible = true;
                oMouth.visible = false;
                smile.scale.set(ctaHovering ? 1.18 : 1.0, sleepy ? 0.45 : (ctaHovering ? 1.18 : 1.0), 1);
            }

            // Floating hands animation
            if (waveTimer > 0) waveTimer = Math.max(0, waveTimer - dt);
            const drawWave = isDrawing ? Math.sin(elapsed * 16.0) * 0.34 : 0;
            const waveAmt = waveTimer > 0 ? Math.sin(elapsed * 13.0) * 0.42 : drawWave;

            rightHand.position.x = 1.56 + smoothLook.x * 0.12 + (waveTimer > 0 ? 0.08 : 0);
            rightHand.position.y = -0.08 + Math.sin(elapsed * 2.4 + 0.7) * 0.11 + (waveTimer > 0 || isDrawing ? 0.28 : 0) + (ctaHovering ? 0.18 : 0);
            rightHand.rotation.z = -0.15 + waveAmt + Math.sin(elapsed * 2.0) * 0.06;

            leftHand.position.x = -1.56 + smoothLook.x * 0.09;
            leftHand.position.y = -0.14 + Math.sin(elapsed * 2.4 + 2.1) * 0.11 + (bounceY > 0.05 ? 0.22 : 0);
            leftHand.rotation.z = 0.18 - Math.sin(elapsed * 2.0) * 0.08;

            // Ambient chalk motes gentle drift
            if (!reducedMotion) {
                const mp = moteGeo.attributes.position;
                for (let i = 0; i < moteCount; i++) {
                    const seed = moteSeeds[i];
                    mp.setY(i, mp.getY(i) + Math.sin(elapsed * 0.7 + seed) * 0.0022);
                    mp.setX(i, mp.getX(i) + Math.cos(elapsed * 0.5 + seed) * 0.0014);
                }
                mp.needsUpdate = true;
            }

            // Update chalk-dust burst particles
            for (let i = burstPool.length - 1; i >= 0; i--) {
                const p = burstPool[i];
                p.life -= p.decay * dt;
                if (p.life <= 0) {
                    scene.remove(p.mesh);
                    p.mesh.material.dispose();
                    burstPool.splice(i, 1);
                    continue;
                }
                p.vy -= 4.2 * dt;
                p.mesh.position.x += p.vx * dt;
                p.mesh.position.y += p.vy * dt;
                p.mesh.position.z += p.vz * dt;
                p.mesh.material.opacity = p.life;
                const s = 0.5 + p.life * 0.75;
                p.mesh.scale.set(s, s, s);
            }

            renderer.render(scene, camera);
        }

        function dispose() {
            if (disposed) return;
            disposed = true;
            initialized = false;
            cancelAnimationFrame(rafId);
            clearTimeout(greetTimer);
            if (tipTimer) clearTimeout(tipTimer);
            if (clickTimer) clearTimeout(clickTimer);
            resizeObs.disconnect();
            if (themeObs) themeObs.disconnect();
            if (boardCanvas) {
                boardCanvas.removeEventListener('pointerdown', onBoardDown);
                window.removeEventListener('pointerup', onBoardUp);
                window.removeEventListener('pointercancel', onBoardUp);
            }
            window.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('pointerleave', onPointerLeaveDoc);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('pointerup', onWindowPointerUp);
            stage.removeEventListener('pointerdown', onStagePointerDown);
            stage.removeEventListener('click', onStageClick);
            if (modePill) modePill.removeEventListener('click', onModePillClick);
            hideBtn.removeEventListener('click', onHideClick);
            ctaLinks.forEach((el) => {
                el.removeEventListener('pointerenter', onCtaEnter);
                el.removeEventListener('pointerleave', onCtaLeave);
            });
            faqItems.forEach((el) => el.removeEventListener('toggle', onFaqToggle));
            burstPool.forEach((p) => {
                scene.remove(p.mesh);
                p.mesh.material.dispose();
            });
            burstPool.length = 0;
            slateTex.dispose();
            shadowTex.dispose();
            renderer.dispose();
        }

        renderer.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            dispose();
            slot.innerHTML = '';
        });

        cleanupFn = dispose;
        rafId = requestAnimationFrame(animate);
    }

    initMascot();

    // Pause/clean up if window is resized down to mobile/tablet width
    desktopMQ.addEventListener('change', (e) => {
        if (!e.matches && cleanupFn) {
            cleanupFn();
            cleanupFn = null;
        } else if (e.matches && !initialized) {
            let isHidden = false;
            try { isHidden = localStorage.getItem(DISMISS_KEY) === '1'; } catch (_) {}
            if (!isHidden) initMascot();
        }
    });
})();

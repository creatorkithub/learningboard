(function () {
    'use strict';

    const STORAGE_KEY = 'learningboard_welcome_seen';
    let savedConfig = null;

    function openModal(configOverride) {
        const config = configOverride || savedConfig || {};
        const existing = document.getElementById('lb-welcome-overlay');
        if (existing) return;

        const isWhiteboard = config && config.mode === 'whiteboard';
        const boardSurfaceClass = isWhiteboard ? 'is-whiteboard' : 'is-chalkboard';

        const features = isWhiteboard
            ? [
                {
                    icon: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/>',
                    accent: 'is-sky',
                    title: 'Smooth Dry-Erase Ink',
                    desc: 'Crisp, zero-lag marker strokes with hardware stylus pressure support.'
                },
                {
                    icon: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
                    accent: 'is-emerald',
                    title: 'Works 100% Offline',
                    desc: 'No login or internet needed. Your boards auto-save locally in your browser.'
                },
                {
                    icon: '<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
                    accent: 'is-rose',
                    title: 'Multi-Frame & Backup',
                    desc: 'Rename/reorder frames, export PNG/PDF/ZIP, or save .lboard backups.'
                },
                {
                    icon: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
                    accent: 'is-purple',
                    title: 'Read-Only Share Links',
                    desc: 'Encode drawings into a shareable URL; viewers decide when to import & edit.'
                }
            ]
            : [
                {
                    icon: '<path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/>',
                    accent: 'is-emerald',
                    title: 'Realistic Chalk & Sound',
                    desc: 'Natural chalk grain, floating dust, and subtle speed-reactive audio.'
                },
                {
                    icon: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>',
                    accent: 'is-sky',
                    title: 'Works 100% Offline',
                    desc: 'No account or internet required. Greenboard & Blackboard save separately.'
                },
                {
                    icon: '<rect x="3" y="3" width="18" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
                    accent: 'is-rose',
                    title: 'Multi-Frame & Backup',
                    desc: 'Rename/reorder slides, export PNG/PDF/ZIP, or save .lboard backups.'
                },
                {
                    icon: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>',
                    accent: 'is-purple',
                    title: 'Read-Only Share Links',
                    desc: 'Share drawings via URL; recipients view safely and import only if they choose.'
                }
            ];

        const overlay = document.createElement('div');
        overlay.id = 'lb-welcome-overlay';
        overlay.className = 'lb-welcome-overlay';

        const cardsHtml = features.map((f) => `
            <div class="lb-welcome-card">
                <span class="lb-welcome-icon ${f.accent}" aria-hidden="true">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${f.icon}</svg>
                </span>
                <div class="lb-welcome-card-body">
                    <h4>${f.title}</h4>
                    <p>${f.desc}</p>
                </div>
            </div>
        `).join('');

        overlay.innerHTML = `
            <div class="lb-welcome-modal ${boardSurfaceClass}" role="dialog" aria-modal="true" aria-labelledby="lb-welcome-heading">
                <div class="lb-welcome-board-banner">
                    <div class="lb-welcome-banner-top">
                        <span class="lb-welcome-pill">100% Free • No Sign-Up • Offline Ready</span>
                        <button id="lb-welcome-close-x" class="export-close-btn" type="button" aria-label="Close welcome guide">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                                <path d="M18 6L6 18M6 6l12 12"/>
                            </svg>
                        </button>
                    </div>
                    <h2 id="lb-welcome-heading">${isWhiteboard ? 'Your Digital Whiteboard, Ready' : 'Your Digital Chalkboard, Ready'}</h2>
                    <p class="lb-welcome-lead">${isWhiteboard
                        ? 'Sketch, teach, and brainstorm on a clean dry-erase canvas right in your browser.'
                        : 'Write, teach, and explain naturally with realistic chalk on greenboard or blackboard.'}</p>
                </div>
                <div class="lb-welcome-grid">${cardsHtml}</div>
                <div class="lb-welcome-footer">
                    <span class="lb-welcome-shortcuts">Shortcuts: <b>C</b> Draw • <b>E</b> Eraser • <b>Ctrl+Z</b> Undo • <b>X</b> Clear • <b>B</b> Border • <b>F</b> Fullscreen</span>
                    <button id="lb-welcome-start" class="lb-welcome-start-btn" type="button">Start Drawing →</button>
                </div>
            </div>
        `;

        const previousFocus = document.activeElement;
        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('active'));

        function dismiss() {
            try {
                localStorage.setItem(STORAGE_KEY, '1');
            } catch (e) {
                // Ignore storage restrictions
            }
            overlay.classList.remove('active');
            window.removeEventListener('keydown', onKeyDown, true);
            window.dispatchEvent(new CustomEvent('lb:welcome-closed'));
            if (previousFocus && typeof previousFocus.focus === 'function') {
                previousFocus.focus();
            }
            setTimeout(() => {
                if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            }, 300);
        }

        function onKeyDown(e) {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                dismiss();
            } else if (e.key === 'Enter' && (!e.target || e.target.tagName !== 'BUTTON')) {
                e.preventDefault();
                dismiss();
            }
        }

        const btnStart = document.getElementById('lb-welcome-start');
        const btnCloseX = document.getElementById('lb-welcome-close-x');
        if (btnStart) {
            btnStart.addEventListener('click', dismiss);
            setTimeout(() => btnStart.focus(), 40);
        }
        if (btnCloseX) btnCloseX.addEventListener('click', dismiss);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) dismiss();
        });
        window.addEventListener('keydown', onKeyDown, true);
    }

    function init(config) {
        savedConfig = config || {};
        const btnHelp = document.getElementById('btn-help-top');
        if (btnHelp && !btnHelp.dataset.lbBound) {
            btnHelp.dataset.lbBound = '1';
            btnHelp.addEventListener('click', () => openModal(savedConfig));
        }

        const params = new URLSearchParams(window.location.search);
        const forceShow = params.get('welcome') === '1';

        if (!forceShow) {
            if (window.location.hash && window.location.hash.startsWith('#s=')) return;
            try {
                if (localStorage.getItem(STORAGE_KEY) === '1') return;
            } catch (e) {
                // Ignore storage restrictions
            }
        }

        openModal(savedConfig);
    }

    window.LearningBoardWelcome = { init, open: openModal };
})();

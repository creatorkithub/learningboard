(function () {
    'use strict';

    function uint8ToBase64Url(bytes) {
        let binary = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
            binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
        }
        return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    function base64UrlToUint8(str) {
        let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
        while (b64.length % 4) b64 += '=';
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }

    async function compressString(str) {
        const bytes = new TextEncoder().encode(str);
        if (typeof CompressionStream === 'function') {
            try {
                const cs = new CompressionStream('deflate-raw');
                const writer = cs.writable.getWriter();
                writer.write(bytes);
                writer.close();
                const buf = await new Response(cs.readable).arrayBuffer();
                return 'z.' + uint8ToBase64Url(new Uint8Array(buf));
            } catch (e) {
                // Fallback to uncompressed UTF-8 base64url
            }
        }
        return 'j.' + uint8ToBase64Url(bytes);
    }

    async function decompressString(encoded) {
        if (encoded.startsWith('z.')) {
            if (typeof DecompressionStream !== 'function') {
                throw new Error('This browser cannot decode compressed share links.');
            }
            const bytes = base64UrlToUint8(encoded.slice(2));
            const ds = new DecompressionStream('deflate-raw');
            const writer = ds.writable.getWriter();
            writer.write(bytes);
            writer.close();
            const buf = await new Response(ds.readable).arrayBuffer();
            return new TextDecoder().decode(buf);
        }
        if (encoded.startsWith('j.')) {
            const bytes = base64UrlToUint8(encoded.slice(2));
            return new TextDecoder().decode(bytes);
        }
        throw new Error('Unsupported share link format.');
    }

    function loadImage(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });
    }

    function trimCanvasToPayload(sourceCanvas) {
        const w = sourceCanvas.width;
        const h = sourceCanvas.height;
        if (!w || !h) return null;

        const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;

        let minX = w, minY = h, maxX = -1, maxY = -1;
        for (let y = 0; y < h; y++) {
            const rowOffset = y * w * 4;
            for (let x = 0; x < w; x++) {
                if (data[rowOffset + x * 4 + 3] > 0) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        if (maxX < minX || maxY < minY) return null;

        const cropW = maxX - minX + 1;
        const cropH = maxY - minY + 1;
        const cropCanvas = document.createElement('canvas');
        cropCanvas.width = cropW;
        cropCanvas.height = cropH;
        const cropCtx = cropCanvas.getContext('2d');
        cropCtx.drawImage(sourceCanvas, minX, minY, cropW, cropH, 0, 0, cropW, cropH);

        const pngUrl = cropCanvas.toDataURL('image/png');
        const webpUrl = cropCanvas.toDataURL('image/webp', 0.88);
        const useWebp = webpUrl.startsWith('data:image/webp') && webpUrl.length < pngUrl.length;
        const chosen = useWebp ? webpUrl : pngUrl;
        const commaIdx = chosen.indexOf(',');
        const b64 = commaIdx >= 0 ? chosen.slice(commaIdx + 1) : chosen;

        return [minX, minY, cropW, cropH, useWebp ? 'w' : 'p', b64];
    }

    async function encodeFrame(board, isActive, liveCanvas) {
        if (isActive && liveCanvas) {
            return trimCanvasToPayload(liveCanvas);
        }
        if (!board || !board.dataUrl) return null;
        const img = await loadImage(board.dataUrl);
        const offscreen = document.createElement('canvas');
        offscreen.width = liveCanvas.width || img.width;
        offscreen.height = liveCanvas.height || img.height;
        offscreen.getContext('2d').drawImage(img, 0, 0);
        return trimCanvasToPayload(offscreen);
    }

    function showToast(message) {
        let toast = document.getElementById('lb-share-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'lb-share-toast';
            toast.className = 'lb-share-toast';
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add('show');
        clearTimeout(toast._timer);
        toast._timer = setTimeout(() => {
            toast.classList.remove('show');
        }, 3800);
    }

    function init(config) {
        const overlay = document.getElementById('share-overlay');
        const btnTop = document.getElementById('btn-share-top');
        const btnExportShare = document.getElementById('btn-export-share');
        const btnCloseX = document.getElementById('share-close-x');
        const btnCancel = document.getElementById('share-cancel');
        const btnCopy = document.getElementById('btn-copy-share-link');
        const btnNative = document.getElementById('btn-native-share');
        const urlInput = document.getElementById('share-url-input');
        const sizeBadge = document.getElementById('share-size-badge');
        const titleEl = document.getElementById('share-title');
        const subtitleEl = document.getElementById('share-subtitle');
        const boardPillEl = document.getElementById('share-board-pill');
        const scopeRow = document.getElementById('share-scope-row');
        const btnScopeCurrent = document.getElementById('share-scope-current');
        const btnScopeAll = document.getElementById('share-scope-all');

        let shareAllFrames = false;
        let readOnlyMode = false;
        let nudgeCooldown = 0;

        function clearShareHashFromUrl() {
            if (window.location.hash && window.location.hash.startsWith('#s=')) {
                history.replaceState(null, '', window.location.pathname + window.location.search);
            }
        }

        function removeReadOnlyBanner() {
            const banner = document.getElementById('lb-readonly-banner');
            if (banner) banner.remove();
        }

        function setReadOnly(flag) {
            readOnlyMode = Boolean(flag);
            document.body.classList.toggle('lb-readonly', readOnlyMode);
            if (!readOnlyMode) {
                removeReadOnlyBanner();
            }
        }

        function showReadOnlyBanner() {
            removeReadOnlyBanner();
            const label = config.getBoardLabel();
            const banner = document.createElement('div');
            banner.id = 'lb-readonly-banner';
            banner.className = 'lb-readonly-banner';
            banner.setAttribute('role', 'status');
            banner.innerHTML =
                '<span class="lb-ro-dot" aria-hidden="true"></span>' +
                `<span class="lb-ro-text">Read-only • Shared <strong>${label}</strong></span>` +
                '<button id="lb-ro-implement" class="lb-ro-btn-primary" type="button">Use &amp; Edit</button>' +
                '<button id="lb-ro-exit" class="lb-ro-btn-ghost" type="button">My Board</button>';
            document.body.appendChild(banner);

            const btnImplement = document.getElementById('lb-ro-implement');
            const btnExit = document.getElementById('lb-ro-exit');

            if (btnImplement) {
                btnImplement.addEventListener('click', () => {
                    setReadOnly(false);
                    clearShareHashFromUrl();
                    if (typeof config.onPersistLocal === 'function') {
                        config.onPersistLocal();
                    }
                    showToast(`${config.getBoardLabel()} imported — ready to edit`);
                });
            }

            if (btnExit) {
                btnExit.addEventListener('click', () => {
                    setReadOnly(false);
                    clearShareHashFromUrl();
                    if (typeof config.onReloadLocal === 'function') {
                        config.onReloadLocal();
                    }
                    showToast('Returned to your saved board');
                });
            }
        }

        function nudgeReadOnly() {
            if (!readOnlyMode) return false;
            const now = Date.now();
            const banner = document.getElementById('lb-readonly-banner');
            if (banner) {
                banner.classList.remove('nudge');
                void banner.offsetWidth;
                banner.classList.add('nudge');
            }
            if (now - nudgeCooldown > 1500) {
                nudgeCooldown = now;
                showToast('Read-only link — click "Use & Edit" to edit or save');
            }
            return true;
        }

        function closeModal() {
            if (overlay) overlay.classList.remove('active');
        }

        function updateScopeButtons(totalFrames) {
            if (!scopeRow) return;
            if (totalFrames <= 1) {
                scopeRow.style.display = 'none';
                shareAllFrames = false;
                return;
            }
            scopeRow.style.display = 'flex';
            if (btnScopeCurrent) {
                btnScopeCurrent.classList.toggle('active', !shareAllFrames);
                btnScopeCurrent.textContent = `Current Frame (${config.getCurrentIndex() + 1})`;
            }
            if (btnScopeAll) {
                btnScopeAll.classList.toggle('active', shareAllFrames);
                btnScopeAll.textContent = `All Frames (${totalFrames})`;
            }
        }

        async function buildShareUrl() {
            if (!urlInput) return '';
            urlInput.value = 'Generating link...';
            if (sizeBadge) {
                sizeBadge.textContent = '...';
                sizeBadge.className = 'share-size-badge';
            }

            const boardType = config.getBoardType();
            const boards = config.getBoards();
            const activeIndex = config.getCurrentIndex();
            const liveCanvas = config.getCanvas();
            const { width, height } = config.getDimensions();

            const targetIndices = shareAllFrames ? boards.map((_, idx) => idx) : [activeIndex];
            const encodedFrames = [];
            const frameNames = [];
            for (const idx of targetIndices) {
                encodedFrames.push(await encodeFrame(boards[idx], idx === activeIndex, liveCanvas));
                frameNames.push((boards[idx] && boards[idx].name) ? boards[idx].name : '');
            }

            const payload = {
                v: 1,
                b: boardType,
                cw: liveCanvas.width || width,
                ch: liveCanvas.height || height,
                i: shareAllFrames ? activeIndex : 0,
                f: encodedFrames
            };
            if (frameNames.some(Boolean)) {
                payload.n = frameNames;
            }

            const compressed = await compressString(JSON.stringify(payload));
            const basePath = boardType === 'white'
                ? '/whiteboard/'
                : `/blackboard/?theme=${encodeURIComponent(boardType)}`;
            const shareUrl = `${window.location.origin}${basePath}#s=${compressed}`;

            urlInput.value = shareUrl;
            const kb = (shareUrl.length / 1024).toFixed(1);
            if (sizeBadge) {
                const isLarge = shareUrl.length > 32000;
                sizeBadge.textContent = isLarge ? `${kb} KB • Large link` : `${kb} KB • Ready`;
                sizeBadge.className = 'share-size-badge ' + (isLarge ? 'is-warn' : 'is-ok');
            }
            return shareUrl;
        }

        async function openModal() {
            if (typeof config.onCloseExport === 'function') config.onCloseExport();
            if (!overlay) return;

            const label = config.getBoardLabel();
            const boardType = config.getBoardType();
            const boards = config.getBoards();

            if (titleEl) titleEl.textContent = `Share ${label}`;
            if (subtitleEl) subtitleEl.textContent = `Opens as read-only • recipients can import to edit`;
            if (boardPillEl) {
                boardPillEl.textContent = label;
                boardPillEl.className = `share-board-pill is-${boardType}`;
            }

            shareAllFrames = false;
            updateScopeButtons(boards.length);

            if (btnCopy) {
                btnCopy.textContent = 'Copy Link';
                btnCopy.classList.remove('is-copied');
            }
            if (btnNative) {
                btnNative.style.display = typeof navigator.share === 'function' ? 'inline-flex' : 'none';
            }

            overlay.classList.add('active');
            try {
                await buildShareUrl();
            } catch (err) {
                if (urlInput) urlInput.value = 'Unable to encode board state.';
                console.error(err);
            }
        }

        if (btnTop) btnTop.addEventListener('click', openModal);
        if (btnExportShare) btnExportShare.addEventListener('click', openModal);
        if (btnCloseX) btnCloseX.addEventListener('click', closeModal);
        if (btnCancel) btnCancel.addEventListener('click', closeModal);
        if (overlay) {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) closeModal();
            });
        }

        if (btnScopeCurrent) {
            btnScopeCurrent.addEventListener('click', async () => {
                if (!shareAllFrames) return;
                shareAllFrames = false;
                updateScopeButtons(config.getBoards().length);
                await buildShareUrl();
            });
        }

        if (btnScopeAll) {
            btnScopeAll.addEventListener('click', async () => {
                if (shareAllFrames) return;
                shareAllFrames = true;
                updateScopeButtons(config.getBoards().length);
                await buildShareUrl();
            });
        }

        if (btnCopy) {
            btnCopy.addEventListener('click', async () => {
                const text = urlInput ? urlInput.value : '';
                if (!text || text.startsWith('Generating')) return;
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(text);
                    } else {
                        urlInput.select();
                        document.execCommand('copy');
                    }
                    btnCopy.textContent = 'Copied!';
                    btnCopy.classList.add('is-copied');
                    showToast(`${config.getBoardLabel()} link copied to clipboard`);
                    setTimeout(() => {
                        btnCopy.textContent = 'Copy Link';
                        btnCopy.classList.remove('is-copied');
                    }, 2000);
                } catch (e) {
                    urlInput.select();
                    showToast('Press Ctrl+C to copy the link');
                }
            });
        }

        if (btnNative) {
            btnNative.addEventListener('click', async () => {
                const url = urlInput ? urlInput.value : '';
                if (!url || url.startsWith('Generating')) return;
                const label = config.getBoardLabel();
                try {
                    await navigator.share({
                        title: `${label} | LearningBoard`,
                        text: `View my shared ${label.toLowerCase()} on LearningBoard`,
                        url
                    });
                } catch (e) {
                    if (e && e.name !== 'AbortError') {
                        showToast('Link may be too long to share directly — use Copy Link instead');
                    }
                }
            });
        }

        window.addEventListener('keydown', (e) => {
            if (overlay && overlay.classList.contains('active') && e.key === 'Escape') {
                closeModal();
                e.preventDefault();
                e.stopPropagation();
            }
        }, true);

        async function loadFromUrl() {
            const params = new URLSearchParams(window.location.search);
            const urlTheme = params.get('theme');
            if ((urlTheme === 'black' || urlTheme === 'green') && typeof config.applyTheme === 'function') {
                config.applyTheme(urlTheme, false);
            }

            const hash = window.location.hash || '';
            if (!hash.startsWith('#s=')) return false;

            const encoded = hash.slice(3);
            if (!encoded) return false;

            try {
                const jsonStr = await decompressString(encoded);
                const payload = JSON.parse(jsonStr);
                if (!payload || payload.v !== 1 || !Array.isArray(payload.f) || payload.f.length === 0) {
                    return false;
                }

                if ((payload.b === 'black' || payload.b === 'green') && !urlTheme && typeof config.applyTheme === 'function') {
                    config.applyTheme(payload.b, false);
                }

                const liveCanvas = config.getCanvas();
                const targetW = liveCanvas.width || config.getDimensions().width;
                const targetH = liveCanvas.height || config.getDimensions().height;
                const srcW = payload.cw || targetW;
                const srcH = payload.ch || targetH;
                const scale = Math.min(targetW / srcW, targetH / srcH);
                const offsetX = (targetW - srcW * scale) / 2;
                const offsetY = (targetH - srcH * scale) / 2;

                const restoredBoards = [];
                const names = Array.isArray(payload.n) ? payload.n : [];
                for (let idx = 0; idx < payload.f.length; idx++) {
                    const item = payload.f[idx];
                    const frameName = typeof names[idx] === 'string' ? names[idx] : '';
                    if (!item) {
                        restoredBoards.push({ id: Date.now() + idx, name: frameName, dataUrl: '', history: [], redo: [] });
                        continue;
                    }

                    const [x, y, w, h, mimeCode, b64] = item;
                    const mime = mimeCode === 'w' ? 'image/webp' : 'image/png';
                    const img = await loadImage(`data:${mime};base64,${b64}`);
                    const cnv = document.createElement('canvas');
                    cnv.width = targetW;
                    cnv.height = targetH;
                    const ctx = cnv.getContext('2d');
                    ctx.drawImage(img, offsetX + x * scale, offsetY + y * scale, w * scale, h * scale);
                    const fullDataUrl = cnv.toDataURL();
                    restoredBoards.push({
                        id: Date.now() + idx,
                        name: frameName,
                        dataUrl: fullDataUrl,
                        history: [fullDataUrl],
                        redo: []
                    });
                }

                const activeIdx = Math.max(0, Math.min(payload.i || 0, restoredBoards.length - 1));
                setReadOnly(true);
                config.setBoards(restoredBoards, activeIdx);
                showReadOnlyBanner();
                return true;
            } catch (err) {
                console.error('Failed to decode shared board:', err);
                showToast('Could not load shared board link');
                return false;
            }
        }

        function syncShareButtonTitle() {
            if (btnTop) {
                btnTop.title = `Share ${config.getBoardLabel()}`;
                btnTop.setAttribute('aria-label', `Share ${config.getBoardLabel()}`);
            }
            const roBannerLabel = document.querySelector('#lb-readonly-banner strong');
            if (roBannerLabel) {
                roBannerLabel.textContent = config.getBoardLabel();
            }
        }

        syncShareButtonTitle();
        return {
            openModal,
            closeModal,
            loadFromUrl,
            syncShareButtonTitle,
            isReadOnly: () => readOnlyMode,
            exitReadOnly: () => {
                setReadOnly(false);
                clearShareHashFromUrl();
            },
            showToast,
            nudgeReadOnly
        };
    }

    window.LearningBoardShare = { init };
})();

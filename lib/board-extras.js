(function () {
    'use strict';

    function sanitizeFilename(name, fallback) {
        const clean = (name || '')
            .trim()
            .replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
            .replace(/\s+/g, '_');
        return clean || fallback;
    }

    function getUniqueFrameFilename(name, index, usedSet) {
        const base = sanitizeFilename(name, `Board_${index + 1}`);
        let candidate = base;
        let counter = 2;
        while (usedSet.has(candidate.toLowerCase())) {
            candidate = `${base}_${counter}`;
            counter++;
        }
        usedSet.add(candidate.toLowerCase());
        return candidate;
    }

    function escapeHtml(str) {
        return String(str || '').replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
    }

    function openRenameModal(currentName, defaultLabel, onSave) {
        const existing = document.getElementById('lb-rename-overlay');
        if (existing) existing.remove();
        const safeLabel = escapeHtml(defaultLabel);

        const overlay = document.createElement('div');
        overlay.id = 'lb-rename-overlay';
        overlay.className = 'lb-welcome-overlay';
        overlay.innerHTML = `
            <div class="dialog export-dialog" role="dialog" aria-modal="true" aria-labelledby="lb-rename-title" style="max-width: 390px;">
                <div class="export-header" style="margin-bottom: 14px;">
                    <div>
                        <h3 id="lb-rename-title">Rename Frame</h3>
                        <p class="export-subtitle">Give ${safeLabel} a clear name for slides &amp; exports</p>
                    </div>
                    <button id="lb-rename-close-x" class="export-close-btn" type="button" aria-label="Close rename dialog">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                            <path d="M18 6L6 18M6 6l12 12"/>
                        </svg>
                    </button>
                </div>
                <div class="share-link-box" style="margin-bottom: 14px;">
                    <input id="lb-rename-input" class="share-url-input" type="text" maxlength="60" placeholder="${safeLabel}" aria-label="Frame name" />
                </div>
                <div class="share-actions-row">
                    <button id="lb-rename-save" class="share-primary-btn" type="button">Save Name</button>
                    <button id="lb-rename-cancel" class="btn-cancel" type="button">Cancel</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);
        requestAnimationFrame(() => overlay.classList.add('active'));

        const input = document.getElementById('lb-rename-input');
        const btnSave = document.getElementById('lb-rename-save');
        const btnCancel = document.getElementById('lb-rename-cancel');
        const btnCloseX = document.getElementById('lb-rename-close-x');

        if (input) {
            input.value = currentName || '';
            setTimeout(() => {
                input.focus();
                input.select();
            }, 30);
        }

        function close() {
            window.removeEventListener('keydown', onKeyDown);
            overlay.classList.remove('active');
            setTimeout(() => {
                if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
            }, 250);
        }

        function submit() {
            const val = input ? input.value.trim() : '';
            close();
            if (typeof onSave === 'function') onSave(val);
        }

        function onKeyDown(e) {
            if (e.key === 'Escape') {
                e.preventDefault();
                close();
            } else if (e.key === 'Enter') {
                e.preventDefault();
                submit();
            }
        }

        if (btnSave) btnSave.addEventListener('click', submit);
        if (btnCancel) btnCancel.addEventListener('click', close);
        if (btnCloseX) btnCloseX.addEventListener('click', close);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) close();
        });
        window.addEventListener('keydown', onKeyDown);
    }

    function exportBackupFile({ boards, currentBoardIndex, boardType, boardLabel, liveCanvas }) {
        let liveDataUrl = '';
        if (liveCanvas && liveCanvas.width > 0 && liveCanvas.height > 0) {
            try {
                liveDataUrl = liveCanvas.toDataURL();
            } catch (err) {
                console.error('Could not serialize live canvas:', err);
            }
        }
        const snapshot = boards.map((b, idx) => ({
            id: b.id || (Date.now() + idx),
            name: b.name || '',
            dataUrl: (idx === currentBoardIndex && liveCanvas) ? liveDataUrl : (b.dataUrl || '')
        }));

        const payload = {
            format: 'learningboard-backup',
            version: 1,
            boardType,
            exportedAt: new Date().toISOString(),
            currentBoardIndex,
            boards: snapshot
        };

        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        const dateStamp = new Date().toISOString().slice(0, 10);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `LearningBoard_${sanitizeFilename(boardLabel, 'Board')}_${dateStamp}.lboard`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function triggerRestoreBackup(onRestore, onError) {
        let fileInput = document.getElementById('lb-backup-file-input');
        if (!fileInput) {
            fileInput = document.createElement('input');
            fileInput.id = 'lb-backup-file-input';
            fileInput.type = 'file';
            fileInput.accept = '.lboard,.json,application/json';
            fileInput.style.display = 'none';
            document.body.appendChild(fileInput);
        }

        fileInput.value = '';
        fileInput.onchange = async () => {
            const file = fileInput.files && fileInput.files[0];
            if (!file) return;
            try {
                const text = await file.text();
                const parsed = JSON.parse(text);
                if (!parsed || parsed.format !== 'learningboard-backup' || !Array.isArray(parsed.boards) || parsed.boards.length === 0) {
                    throw new Error('Invalid .lboard backup file.');
                }

                const restoredBoards = parsed.boards.map((b, idx) => {
                    const rawUrl = typeof b.dataUrl === 'string' ? b.dataUrl : '';
                    const dataUrl = (!rawUrl || rawUrl.startsWith('data:image/')) ? rawUrl : '';
                    return {
                        id: b.id || (Date.now() + idx),
                        name: typeof b.name === 'string' ? b.name : '',
                        dataUrl,
                        history: dataUrl ? [dataUrl] : [],
                        redo: []
                    };
                });

                const activeIdx = Math.max(0, Math.min(parseInt(parsed.currentBoardIndex, 10) || 0, restoredBoards.length - 1));
                if (typeof onRestore === 'function') {
                    onRestore({
                        boards: restoredBoards,
                        activeIndex: activeIdx,
                        boardType: parsed.boardType || ''
                    });
                }
            } catch (err) {
                console.error('Backup restore failed:', err);
                if (typeof onError === 'function') {
                    onError(err.message || 'Could not restore backup file.');
                }
            }
        };
        fileInput.click();
    }

    window.LearningBoardExtras = {
        sanitizeFilename,
        getUniqueFrameFilename,
        openRenameModal,
        exportBackupFile,
        triggerRestoreBackup
    };
})();

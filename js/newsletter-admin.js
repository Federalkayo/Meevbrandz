/*
 * Meevbrandz admin — Newsletter > Subscribers (Phase 1)
 *
 * Loaded by admin.html after its main script. It reuses the existing `sb`
 * Supabase client (already signed in as the admin) and builds its own panel
 * inside #dashboard-view. Row Level Security is the real gate: only the
 * account allowed by is_newsletter_admin() can read or change these tables.
 *
 * Subscriber data comes from the public, so it is only ever written to the
 * page with textContent, never innerHTML.
 */
(function () {
    'use strict';

    const TABLE = 'newsletter_subscribers';
    const PAGE_SIZE = 25;
    const MAX_IMPORT_ROWS = 5000;
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const state = { page: 0, total: 0, search: '', status: 'all', ready: false, loading: false };
    const ui = {};
    let searchTimer = null;
    let msgTimer = null;
    let importPlan = null;
    let detailRow = null;

    // ---------- small helpers ----------
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    const fmtDate = (v) => v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '\u2014';
    const fmtDateTime = (v) => v ? new Date(v).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '\u2014';
    const label = (s) => ({ pending: 'Pending', verified: 'Verified', unsubscribed: 'Unsubscribed', suppressed: 'Suppressed' }[s] || s);

    function showMsg(text, type, sticky) {
        clearTimeout(msgTimer);
        ui.msg.textContent = text;
        ui.msg.className = 'project-status-banner ' + type;
        if (!sticky) msgTimer = setTimeout(() => { ui.msg.textContent = ''; ui.msg.className = 'project-status-banner'; }, 7000);
    }

    // ---------- build the panel ----------
    function build() {
        const host = document.getElementById('dashboard-view');
        if (!host || document.getElementById('subscribers-section')) return;

        const sec = document.createElement('div');
        sec.id = 'subscribers-section';
        sec.className = 'admin-panel';
        sec.hidden = true;
        // Static markup only.
        sec.innerHTML = `
            <div class="projects-header-bar">
                <div class="projects-header-title">
                    <h2>Subscribers</h2>
                    <span class="count-pill" id="nl-count-pill">0 subscribers</span>
                </div>
                <div class="nl-header-actions">
                    <button type="button" class="btn-admin-secondary" id="nl-import-btn"><i class="fas fa-file-import"></i> Import CSV</button>
                    <button type="button" class="btn-admin-primary" id="nl-export-btn"><i class="fas fa-file-export"></i> Export verified</button>
                </div>
            </div>

            <div id="nl-status-msg" class="project-status-banner" role="status" aria-live="polite"></div>

            <div id="nl-content">
                <div class="nl-stats">
                    <div class="nl-stat"><div class="nl-stat-value" id="nl-stat-total">0</div><div class="nl-stat-label">Total subscribers</div></div>
                    <div class="nl-stat"><div class="nl-stat-value" id="nl-stat-verified">0</div><div class="nl-stat-label">Verified (can receive campaigns)</div></div>
                    <div class="nl-stat"><div class="nl-stat-value" id="nl-stat-pending">0</div><div class="nl-stat-label">Pending confirmation</div></div>
                    <div class="nl-stat"><div class="nl-stat-value" id="nl-stat-unsubscribed">0</div><div class="nl-stat-label">Unsubscribed</div></div>
                </div>

                <div class="nl-toolbar">
                    <div class="nl-search">
                        <i class="fas fa-search"></i>
                        <input type="text" id="nl-search" placeholder="Search by email or name..." autocomplete="off" aria-label="Search subscribers">
                    </div>
                    <select class="nl-select" id="nl-status-filter" aria-label="Filter by status">
                        <option value="all">All statuses</option>
                        <option value="verified">Verified</option>
                        <option value="pending">Pending</option>
                        <option value="unsubscribed">Unsubscribed</option>
                        <option value="suppressed">Suppressed</option>
                    </select>
                    <button type="button" class="btn-admin-secondary" id="nl-refresh"><i class="fas fa-rotate"></i> Refresh</button>
                </div>

                <div class="projects-list-card">
                    <div class="nl-table-wrap">
                        <table class="nl-table">
                            <thead>
                                <tr>
                                    <th>Email</th><th>Name</th><th>Status</th><th>Subscribed</th><th>Verified</th>
                                    <th><span class="nl-sr">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody id="nl-tbody"></tbody>
                        </table>
                    </div>
                    <div class="nl-pagination">
                        <span id="nl-range">&nbsp;</span>
                        <div class="nl-pagination-btns">
                            <button type="button" class="btn-admin-secondary" id="nl-prev">Previous</button>
                            <button type="button" class="btn-admin-secondary" id="nl-next">Next</button>
                        </div>
                    </div>
                </div>
            </div>

            <dialog id="nl-detail-dialog" class="nl-dialog" aria-labelledby="nl-detail-title">
                <div class="nl-dialog-head">
                    <h3 id="nl-detail-title">Subscriber details</h3>
                    <button type="button" class="nl-x" data-close aria-label="Close"><i class="fas fa-times"></i></button>
                </div>
                <dl class="nl-detail" id="nl-detail-body"></dl>
                <div class="nl-dialog-actions">
                    <button type="button" class="proj-row-btn delete" id="nl-detail-delete"><i class="fas fa-trash-alt"></i> Delete</button>
                    <button type="button" class="btn-admin-secondary" data-close>Close</button>
                </div>
            </dialog>

            <dialog id="nl-import-dialog" class="nl-dialog" aria-labelledby="nl-import-title">
                <div class="nl-dialog-head">
                    <h3 id="nl-import-title">Import subscribers</h3>
                    <button type="button" class="nl-x" data-close aria-label="Close"><i class="fas fa-times"></i></button>
                </div>
                <p class="nl-help">Upload a CSV with the columns <code>email</code>, <code>consent_date</code> (YYYY-MM-DD) and, optionally, <code>first_name</code>. Rows without a valid consent date are rejected.</p>
                <p class="nl-help">Imported people are added as <strong>Pending</strong>. They only become eligible for campaigns after they confirm by email, which is switched on in Phase 2. Anyone already on the list, including people who unsubscribed, is skipped.</p>
                <label class="nl-consent-check">
                    <input type="checkbox" id="nl-import-consent">
                    <span>I confirm that everyone in this file gave explicit permission to receive Meevbrandz marketing emails, and I can show when and how they did.</span>
                </label>
                <input type="file" id="nl-import-file" class="nl-file" accept=".csv,text/csv" aria-label="CSV file">
                <div id="nl-import-summary" class="nl-import-summary" hidden></div>
                <div class="nl-dialog-actions">
                    <button type="button" class="btn-admin-secondary" data-close>Cancel</button>
                    <button type="button" class="btn-admin-primary" id="nl-import-run" disabled><i class="fas fa-file-import"></i> Import</button>
                </div>
            </dialog>
        `;
        host.appendChild(sec);

        const q = (id) => document.getElementById(id);
        Object.assign(ui, {
            root: sec, msg: q('nl-status-msg'), content: q('nl-content'), pill: q('nl-count-pill'),
            tbody: q('nl-tbody'), range: q('nl-range'), prev: q('nl-prev'), next: q('nl-next'),
            search: q('nl-search'), filter: q('nl-status-filter'), refresh: q('nl-refresh'),
            exportBtn: q('nl-export-btn'), importBtn: q('nl-import-btn'),
            detail: q('nl-detail-dialog'), detailBody: q('nl-detail-body'), detailDelete: q('nl-detail-delete'),
            imp: q('nl-import-dialog'), impConsent: q('nl-import-consent'), impFile: q('nl-import-file'),
            impSummary: q('nl-import-summary'), impRun: q('nl-import-run'),
            stats: { total: q('nl-stat-total'), verified: q('nl-stat-verified'), pending: q('nl-stat-pending'), unsubscribed: q('nl-stat-unsubscribed') }
        });

        bind();
    }

    function bind() {
        ui.search.addEventListener('input', () => {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => { state.search = ui.search.value.trim(); state.page = 0; load(); }, 300);
        });
        ui.filter.addEventListener('change', () => { state.status = ui.filter.value; state.page = 0; load(); });
        ui.refresh.addEventListener('click', () => { loadStats(); load(); });
        ui.prev.addEventListener('click', () => { if (state.page > 0) { state.page--; load(); } });
        ui.next.addEventListener('click', () => { if ((state.page + 1) * PAGE_SIZE < state.total) { state.page++; load(); } });
        ui.exportBtn.addEventListener('click', exportVerified);
        ui.importBtn.addEventListener('click', openImport);
        ui.detailDelete.addEventListener('click', () => { if (detailRow) deleteSubscriber(detailRow); });
        ui.impConsent.addEventListener('change', syncImportButton);
        ui.impFile.addEventListener('change', onImportFile);
        ui.impRun.addEventListener('click', runImport);
        ui.root.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
    }

    // ---------- access + loading ----------
    async function checkAdmin() {
        const { data, error } = await sb.rpc('is_newsletter_admin');
        return !error && data === true;
    }

    async function open() {
        if (!ui.root) return;
        if (!state.ready) {
            const ok = await checkAdmin();
            if (!ok) {
                ui.content.hidden = true;
                ui.exportBtn.disabled = true;
                ui.importBtn.disabled = true;
                showMsg('This account is not authorised to manage newsletter subscribers, or your session has expired. Sign in again with the admin email set in is_newsletter_admin().', 'error', true);
                return;
            }
            state.ready = true;
            ui.content.hidden = false;
            ui.exportBtn.disabled = false;
            ui.importBtn.disabled = false;
        }
        await Promise.all([loadStats(), load()]);
    }

    async function countWhere(status) {
        let query = sb.from(TABLE).select('id', { count: 'exact', head: true });
        if (status) query = query.eq('status', status);
        const { count, error } = await query;
        return error ? null : count;
    }

    async function loadStats() {
        const [total, verified, pending, unsubscribed] = await Promise.all([
            countWhere(null), countWhere('verified'), countWhere('pending'), countWhere('unsubscribed')
        ]);
        const show = (n) => (n === null ? '\u2014' : String(n));
        ui.stats.total.textContent = show(total);
        ui.stats.verified.textContent = show(verified);
        ui.stats.pending.textContent = show(pending);
        ui.stats.unsubscribed.textContent = show(unsubscribed);
        if (total !== null) ui.pill.textContent = total + (total === 1 ? ' subscriber' : ' subscribers');
    }

    function renderSkeleton() {
        ui.tbody.textContent = '';
        for (let i = 0; i < 6; i++) {
            const tr = el('tr');
            for (let c = 0; c < 6; c++) {
                const td = el('td');
                td.appendChild(el('span', 'nl-skel'));
                tr.appendChild(td);
            }
            ui.tbody.appendChild(tr);
        }
    }

    function cleanSearch(s) {
        // Strip characters that have special meaning inside a PostgREST filter string.
        return s.replace(/[%*,()"\\]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    async function load() {
        if (state.loading) return;
        state.loading = true;
        renderSkeleton();

        let query = sb.from(TABLE)
            .select('id,email,first_name,status,consent_given,consent_date,verified_at,unsubscribed_at,created_at,source', { count: 'exact' });
        if (state.status !== 'all') query = query.eq('status', state.status);
        const term = cleanSearch(state.search);
        if (term) query = query.or('email.ilike.%' + term + '%,first_name.ilike.%' + term + '%');
        const from = state.page * PAGE_SIZE;
        query = query.order('created_at', { ascending: false }).range(from, from + PAGE_SIZE - 1);

        const { data, error, count } = await query;
        state.loading = false;

        if (error) {
            ui.tbody.textContent = '';
            const tr = el('tr'); const td = el('td', 'nl-empty', 'Could not load subscribers: ' + error.message);
            td.colSpan = 6; tr.appendChild(td); ui.tbody.appendChild(tr);
            return;
        }
        state.total = count || 0;
        if (!data.length && state.page > 0) { state.page--; return load(); }
        renderRows(data);
        renderPager(data.length);
    }

    function renderRows(rows) {
        ui.tbody.textContent = '';
        if (!rows.length) {
            const filtered = state.search || state.status !== 'all';
            const tr = el('tr');
            const td = el('td', 'nl-empty', filtered
                ? 'No subscribers match your search or filter.'
                : 'No subscribers yet. People who sign up on the website will appear here.');
            td.colSpan = 6; tr.appendChild(td); ui.tbody.appendChild(tr);
            return;
        }
        rows.forEach((r) => {
            const tr = el('tr');
            tr.appendChild(el('td', 'nl-cell-email', r.email));
            tr.appendChild(el('td', r.first_name ? '' : 'nl-cell-muted', r.first_name || '\u2014'));

            const statusCell = el('td');
            statusCell.appendChild(el('span', 'nl-badge ' + r.status, label(r.status)));
            tr.appendChild(statusCell);

            tr.appendChild(el('td', 'nl-cell-muted', fmtDate(r.created_at)));
            tr.appendChild(el('td', 'nl-cell-muted', fmtDate(r.verified_at)));

            const actions = el('td');
            const wrap = el('div', 'nl-cell-actions');
            const view = el('button', 'proj-row-btn view');
            view.type = 'button';
            view.innerHTML = '<i class="fas fa-eye"></i> View';
            view.addEventListener('click', () => openDetail(r));
            const del = el('button', 'proj-row-btn delete');
            del.type = 'button';
            del.setAttribute('aria-label', 'Delete ' + r.email);
            del.innerHTML = '<i class="fas fa-trash-alt"></i>';
            del.addEventListener('click', () => deleteSubscriber(r));
            wrap.appendChild(view); wrap.appendChild(del);
            actions.appendChild(wrap);
            tr.appendChild(actions);
            ui.tbody.appendChild(tr);
        });
    }

    function renderPager(shown) {
        const start = state.total ? state.page * PAGE_SIZE + 1 : 0;
        const end = state.page * PAGE_SIZE + shown;
        ui.range.textContent = state.total ? 'Showing ' + start + '\u2013' + end + ' of ' + state.total : 'No results';
        ui.prev.disabled = state.page === 0;
        ui.next.disabled = (state.page + 1) * PAGE_SIZE >= state.total;
    }

    // ---------- details + delete ----------
    function openDetail(r) {
        detailRow = r;
        ui.detailBody.textContent = '';
        const rows = [
            ['Email', r.email],
            ['First name', r.first_name || '\u2014'],
            ['Status', label(r.status)],
            ['Consent given', r.consent_given ? 'Yes' : 'No'],
            ['Consent date', fmtDateTime(r.consent_date)],
            ['Subscribed', fmtDateTime(r.created_at)],
            ['Verified', fmtDateTime(r.verified_at)],
            ['Unsubscribed', fmtDateTime(r.unsubscribed_at)],
            ['Source', r.source || '\u2014']
        ];
        rows.forEach(([k, v]) => { ui.detailBody.appendChild(el('dt', '', k)); ui.detailBody.appendChild(el('dd', '', v)); });
        ui.detail.showModal();
    }

    async function deleteSubscriber(r) {
        let warning = 'Delete ' + r.email + ' permanently?';
        if (r.status === 'unsubscribed' || r.status === 'suppressed') {
            warning += '\n\nThis person asked not to receive emails. Deleting the record also removes that record, so they could be added again by mistake. Keep it unless the law or the person requires erasure.';
        }
        if (!window.confirm(warning)) return;

        const { data, error } = await sb.from(TABLE).delete().eq('id', r.id).select('id');
        if (error || !data || !data.length) {
            showMsg('Could not delete ' + r.email + (error ? ': ' + error.message : '. Your account may not have permission.'), 'error');
            return;
        }
        if (ui.detail.open) ui.detail.close();
        showMsg('Deleted ' + r.email + '.', 'success');
        await Promise.all([loadStats(), load()]);
    }

    // ---------- CSV helpers ----------
    function parseCSV(text) {
        const rows = [];
        let row = [], field = '', inQuotes = false;
        if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (text[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
                } else { field += ch; }
            } else if (ch === '"') { inQuotes = true; }
            else if (ch === ',') { row.push(field); field = ''; }
            else if (ch === '\n' || ch === '\r') {
                if (ch === '\r' && text[i + 1] === '\n') i++;
                row.push(field); field = '';
                if (row.some((c) => c.trim() !== '')) rows.push(row);
                row = [];
            } else { field += ch; }
        }
        row.push(field);
        if (row.some((c) => c.trim() !== '')) rows.push(row);
        return rows;
    }

    function csvCell(value) {
        let s = value === null || value === undefined ? '' : String(value);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
        return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }

    // ---------- export ----------
    async function exportVerified() {
        ui.exportBtn.disabled = true;
        try {
            const out = [];
            let from = 0;
            for (;;) {
                const { data, error } = await sb.from(TABLE)
                    .select('email,first_name,consent_date,verified_at')
                    .eq('status', 'verified').is('unsubscribed_at', null)
                    .order('created_at', { ascending: true }).range(from, from + 999);
                if (error) throw error;
                out.push(...data);
                if (data.length < 1000) break;
                from += 1000;
            }
            if (!out.length) { showMsg('There are no verified subscribers to export yet.', 'error'); return; }

            const lines = ['email,first_name,consent_date,verified_at'];
            out.forEach((r) => lines.push([r.email, r.first_name, r.consent_date, r.verified_at].map(csvCell).join(',')));
            const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'meevbrandz-verified-subscribers-' + new Date().toISOString().slice(0, 10) + '.csv';
            document.body.appendChild(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showMsg('Exported ' + out.length + ' verified subscriber' + (out.length === 1 ? '' : 's') + '.', 'success');
        } catch (err) {
            showMsg('Export failed: ' + (err.message || 'unknown error'), 'error');
        } finally {
            ui.exportBtn.disabled = false;
        }
    }

    // ---------- import ----------
    function openImport() {
        importPlan = null;
        ui.impFile.value = '';
        ui.impConsent.checked = false;
        ui.impSummary.hidden = true;
        ui.impSummary.textContent = '';
        ui.impSummary.className = 'nl-import-summary';
        syncImportButton();
        ui.imp.showModal();
    }

    function syncImportButton() {
        ui.impRun.disabled = !(importPlan && importPlan.rows.length && ui.impConsent.checked);
    }

    function summary(lines, isError) {
        ui.impSummary.hidden = false;
        ui.impSummary.className = 'nl-import-summary' + (isError ? ' is-error' : '');
        ui.impSummary.textContent = '';
        lines.forEach((l) => {
            if (Array.isArray(l)) {
                const ul = el('ul');
                l.forEach((item) => ul.appendChild(el('li', '', item)));
                ui.impSummary.appendChild(ul);
            } else {
                ui.impSummary.appendChild(el('div', '', l));
            }
        });
    }

    async function onImportFile() {
        importPlan = null;
        syncImportButton();
        const file = ui.impFile.files[0];
        if (!file) { ui.impSummary.hidden = true; return; }
        if (file.size > 2 * 1024 * 1024) { summary(['That file is larger than 2 MB. Split it into smaller files.'], true); return; }

        summary(['Checking file\u2026']);
        const table = parseCSV(await file.text());
        if (table.length < 2) { summary(['The file has no data rows.'], true); return; }

        const header = table[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
        const iEmail = header.indexOf('email');
        const iDate = header.indexOf('consent_date');
        const iName = header.findIndex((h) => h === 'first_name' || h === 'firstname' || h === 'name');
        if (iEmail < 0 || iDate < 0) { summary(['The first row must include the columns email and consent_date.'], true); return; }
        if (table.length - 1 > MAX_IMPORT_ROWS) { summary(['That file has more than ' + MAX_IMPORT_ROWS + ' rows. Split it into smaller files.'], true); return; }

        const valid = [], problems = [];
        const seen = new Set();
        let duplicatesInFile = 0;
        const today = Date.now() + 86400000;

        table.slice(1).forEach((cells, idx) => {
            const line = idx + 2;
            const email = (cells[iEmail] || '').trim().toLowerCase();
            const dateStr = (cells[iDate] || '').trim();
            const name = iName >= 0 ? (cells[iName] || '').trim().slice(0, 80) : '';

            if (!email || email.length > 254 || !EMAIL_RE.test(email)) { problems.push('Line ' + line + ': invalid email'); return; }
            const ts = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? Date.parse(dateStr + 'T00:00:00Z') : NaN;
            if (Number.isNaN(ts) || ts > today || ts < Date.parse('2000-01-01T00:00:00Z')) { problems.push('Line ' + line + ': missing or invalid consent_date'); return; }
            if (seen.has(email)) { duplicatesInFile++; return; }
            seen.add(email);
            valid.push({ email, first_name: name || null, consent_date: new Date(ts).toISOString() });
        });

        // Skip anyone already in the table (this includes unsubscribed people).
        const existing = new Set();
        const emails = valid.map((r) => r.email);
        for (let i = 0; i < emails.length; i += 100) {
            const chunk = emails.slice(i, i + 100);
            const { data, error } = await sb.from(TABLE).select('email').in('email', chunk);
            if (error) { summary(['Could not check existing subscribers: ' + error.message], true); return; }
            data.forEach((r) => existing.add(String(r.email).toLowerCase()));
        }
        const fresh = valid.filter((r) => !existing.has(r.email));

        const lines = [fresh.length + ' ready to import as Pending.'];
        if (existing.size) lines.push(existing.size + ' already on the list (skipped).');
        if (duplicatesInFile) lines.push(duplicatesInFile + ' repeated within the file (skipped).');
        if (problems.length) {
            lines.push(problems.length + ' rejected:');
            const shown = problems.slice(0, 5);
            if (problems.length > 5) shown.push('\u2026and ' + (problems.length - 5) + ' more');
            lines.push(shown);
        }
        summary(lines, fresh.length === 0);
        importPlan = { rows: fresh };
        syncImportButton();
    }

    async function runImport() {
        if (!importPlan || !importPlan.rows.length || !ui.impConsent.checked) return;
        ui.impRun.disabled = true;
        const rows = importPlan.rows.map((r) => ({
            email: r.email, first_name: r.first_name, status: 'pending',
            consent_given: true, consent_date: r.consent_date, source: 'import'
        }));

        let inserted = 0;
        for (let i = 0; i < rows.length; i += 200) {
            const chunk = rows.slice(i, i + 200);
            const { error } = await sb.from(TABLE).insert(chunk);
            if (error) {
                showMsg('Imported ' + inserted + ' before an error stopped the import: ' + error.message, 'error');
                ui.imp.close();
                await Promise.all([loadStats(), load()]);
                return;
            }
            inserted += chunk.length;
        }
        ui.imp.close();
        showMsg('Imported ' + inserted + ' subscriber' + (inserted === 1 ? '' : 's') + ' as Pending.', 'success');
        importPlan = null;
        await Promise.all([loadStats(), load()]);
    }

    // ---------- start ----------
    build();
    window.NewsletterAdmin = { open };
})();
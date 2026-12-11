// Incident Response Management System - Frontend logic
const API = '/api';
let currentId = null; // incident currently open in details modal

const $ = (id) => document.getElementById(id);

// ---------- Helpers ----------
function toast(msg, isError = false) {
  const t = $('toast');
  t.textContent = msg;
  t.className = 'toast show' + (isError ? ' err' : '');
  setTimeout(() => (t.className = 'toast'), 2500);
}

function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

function fmt(iso) {
  return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ---------- Stats ----------
async function loadStats() {
  const s = await api('/stats');
  $('stats').innerHTML = `
    <div class="stat total"><h3>${s.total}</h3><span>Total Incidents</span></div>
    <div class="stat open"><h3>${s.open}</h3><span>Open</span></div>
    <div class="stat investigating"><h3>${s.investigating}</h3><span>Investigating</span></div>
    <div class="stat contained"><h3>${s.contained}</h3><span>Contained</span></div>
    <div class="stat resolved"><h3>${s.resolved}</h3><span>Resolved</span></div>
    <div class="stat critical"><h3>${s.critical}</h3><span>Active Critical</span></div>`;
}

// ---------- Incident list ----------
async function loadIncidents() {
  const params = new URLSearchParams();
  if ($('searchBox').value.trim()) params.set('q', $('searchBox').value.trim());
  if ($('statusFilter').value) params.set('status', $('statusFilter').value);
  if ($('severityFilter').value) params.set('severity', $('severityFilter').value);

  const list = await api('/incidents?' + params.toString());
  const body = $('incidentBody');
  body.innerHTML = '';
  $('emptyMsg').style.display = list.length ? 'none' : 'block';

  list.forEach((i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>#${i.id}</td>
      <td><strong>${escapeHtml(i.title)}</strong></td>
      <td>${escapeHtml(i.category)}</td>
      <td><span class="badge sev-${i.severity}">${i.severity}</span></td>
      <td><span class="badge st-${i.status}">${i.status}</span></td>
      <td>${escapeHtml(i.assignedTo)}</td>
      <td>${fmt(i.createdAt)}</td>
      <td><div class="actions">
        <button class="btn small" data-view="${i.id}">View</button>
        <button class="btn small danger" data-del="${i.id}">Delete</button>
      </div></td>`;
    body.appendChild(tr);
  });
}

async function refresh() {
  try {
    await Promise.all([loadStats(), loadIncidents()]);
  } catch (e) {
    toast(e.message, true);
  }
}

// ---------- Report form ----------
function openForm() {
  $('incidentForm').reset();
  $('formError').textContent = '';
  $('formModal').classList.add('show');
  $('fTitle').focus();
}
function closeForm() { $('formModal').classList.remove('show'); }

$('openFormBtn').addEventListener('click', openForm);
$('cancelFormBtn').addEventListener('click', closeForm);

$('incidentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/incidents', {
      method: 'POST',
      body: JSON.stringify({
        title: $('fTitle').value,
        description: $('fDesc').value,
        category: $('fCategory').value,
        severity: $('fSeverity').value,
        reportedBy: $('fReporter').value
      })
    });
    closeForm();
    toast('Incident reported successfully');
    refresh();
  } catch (err) {
    $('formError').textContent = err.message;
  }
});

// ---------- Table buttons (View / Delete) ----------
$('incidentBody').addEventListener('click', async (e) => {
  const viewId = e.target.getAttribute('data-view');
  const delId = e.target.getAttribute('data-del');
  if (viewId) openDetails(viewId);
  if (delId) {
    if (!confirm('Delete incident #' + delId + '?')) return;
    try {
      await api('/incidents/' + delId, { method: 'DELETE' });
      toast('Incident deleted');
      refresh();
    } catch (err) { toast(err.message, true); }
  }
});

// ---------- Details modal ----------
async function openDetails(id) {
  try {
    const i = await api('/incidents/' + id);
    currentId = i.id;
    renderDetails(i);
    $('detailModal').classList.add('show');
  } catch (err) { toast(err.message, true); }
}

function renderDetails(i) {
  $('dTitle').textContent = `#${i.id} - ${i.title}`;
  $('dBadges').innerHTML =
    `<span class="badge sev-${i.severity}">${i.severity}</span>
     <span class="badge st-${i.status}">${i.status}</span>`;
  $('dDesc').textContent = i.description;
  $('dMeta').innerHTML = `
    <span>Category: <b>${escapeHtml(i.category)}</b></span>
    <span>Reported by: <b>${escapeHtml(i.reportedBy)}</b></span>
    <span>Assigned to: <b>${escapeHtml(i.assignedTo)}</b></span>
    <span>Created: <b>${fmt(i.createdAt)}</b></span>`;
  $('dStatus').value = i.status;
  $('dAssign').value = i.assignedTo === 'Unassigned' ? '' : i.assignedTo;
  $('noteInput').value = '';
  const ul = $('dNotes');
  ul.innerHTML = '';
  if (!i.notes.length) ul.innerHTML = '<li>No response actions yet.</li>';
  i.notes.forEach((n) => {
    const li = document.createElement('li');
    li.innerHTML = `${escapeHtml(n.text)}<small>${fmt(n.at)}</small>`;
    ul.appendChild(li);
  });
}

$('closeDetailBtn').addEventListener('click', () => {
  $('detailModal').classList.remove('show');
  refresh();
});

$('dStatus').addEventListener('change', async () => {
  try {
    const i = await api('/incidents/' + currentId, {
      method: 'PUT', body: JSON.stringify({ status: $('dStatus').value })
    });
    renderDetails(i);
    toast('Status updated to ' + i.status);
    refresh();
  } catch (err) { toast(err.message, true); }
});

$('assignBtn').addEventListener('click', async () => {
  try {
    const i = await api('/incidents/' + currentId, {
      method: 'PUT', body: JSON.stringify({ assignedTo: $('dAssign').value })
    });
    renderDetails(i);
    toast('Assigned to ' + i.assignedTo);
    refresh();
  } catch (err) { toast(err.message, true); }
});

$('addNoteBtn').addEventListener('click', async () => {
  try {
    const i = await api('/incidents/' + currentId + '/notes', {
      method: 'POST', body: JSON.stringify({ text: $('noteInput').value })
    });
    renderDetails(i);
    toast('Note added');
  } catch (err) { toast(err.message, true); }
});

// ---------- Filters ----------
let searchTimer;
$('searchBox').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadIncidents, 250);
});
$('statusFilter').addEventListener('change', loadIncidents);
$('severityFilter').addEventListener('change', loadIncidents);
$('clearFilters').addEventListener('click', () => {
  $('searchBox').value = '';
  $('statusFilter').value = '';
  $('severityFilter').value = '';
  loadIncidents();
});

// Close modals on outside click
['formModal', 'detailModal'].forEach((id) => {
  $(id).addEventListener('click', (e) => {
    if (e.target.id === id) {
      $(id).classList.remove('show');
      if (id === 'detailModal') refresh();
    }
  });
});

refresh();

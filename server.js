/**
 * Incident Response Management System - Backend
 * Pure Node.js (no npm install needed). Run: node server.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'incidents.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const STATUSES = ['Open', 'Investigating', 'Contained', 'Resolved'];
const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];

// ---------- Data helpers ----------
function seedData() {
  const now = Date.now();
  const h = (n) => new Date(now - n * 3600 * 1000).toISOString();
  return [
    {
      id: 1, title: 'Phishing email reported by HR team',
      description: 'Multiple employees received a fake "salary revision" email with a malicious link.',
      category: 'Phishing', severity: 'High', status: 'Investigating',
      reportedBy: 'Priya', assignedTo: 'SOC Analyst 1', createdAt: h(30),
      notes: [
        { text: 'Email sender domain blocked at the mail gateway.', at: h(28) },
        { text: 'Checking logs to find who clicked the link.', at: h(26) }
      ]
    },
    {
      id: 2, title: 'Ransomware detected on file server',
      description: 'Files on the shared drive are being renamed with .locked extension.',
      category: 'Malware', severity: 'Critical', status: 'Contained',
      reportedBy: 'Arun', assignedTo: 'IR Team Lead', createdAt: h(52),
      notes: [
        { text: 'File server disconnected from the network.', at: h(51) },
        { text: 'Restoring files from last night backup.', at: h(48) }
      ]
    },
    {
      id: 3, title: 'Multiple failed admin logins',
      description: '200+ failed login attempts on the admin portal from a single IP.',
      category: 'Unauthorized Access', severity: 'Medium', status: 'Open',
      reportedBy: 'Karthik', assignedTo: 'Unassigned', createdAt: h(5), notes: []
    },
    {
      id: 4, title: 'Lost company laptop',
      description: 'Sales executive laptop lost at the airport. Disk encryption was enabled.',
      category: 'Data Breach', severity: 'Low', status: 'Resolved',
      reportedBy: 'Divya', assignedTo: 'SOC Analyst 2', createdAt: h(100),
      notes: [{ text: 'Remote wipe executed successfully.', at: h(98) }]
    }
  ];
}

function loadIncidents() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE, JSON.stringify(seedData(), null, 2));
    }
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    console.error('Failed to load data:', e.message);
    return [];
  }
}

function saveIncidents(list) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2));
}

// ---------- HTTP helpers ----------
function sendJSON(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (c) => {
      body += c;
      if (body.length > 1e6) { req.destroy(); reject(new Error('Body too large')); }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch (e) { reject(new Error('Invalid JSON')); }
    });
  });
}

const MIME = {
  '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

function serveStatic(req, res, pathname) {
  let file = pathname === '/' ? '/index.html' : pathname;
  const full = path.normalize(path.join(PUBLIC_DIR, file));
  if (!full.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
    res.end(data);
  });
}

// ---------- API routes ----------
async function handleApi(req, res, pathname, query) {
  const parts = pathname.split('/').filter(Boolean); // ['api','incidents',':id','notes']
  const method = req.method;
  let incidents = loadIncidents();

  try {
    // GET /api/stats
    if (parts[1] === 'stats' && method === 'GET') {
      const stats = {
        total: incidents.length,
        open: incidents.filter((i) => i.status === 'Open').length,
        investigating: incidents.filter((i) => i.status === 'Investigating').length,
        contained: incidents.filter((i) => i.status === 'Contained').length,
        resolved: incidents.filter((i) => i.status === 'Resolved').length,
        critical: incidents.filter((i) => i.severity === 'Critical' && i.status !== 'Resolved').length
      };
      return sendJSON(res, 200, stats);
    }

    if (parts[1] !== 'incidents') return sendJSON(res, 404, { error: 'Route not found' });

    const id = parts[2] ? parseInt(parts[2], 10) : null;

    // GET /api/incidents  (with filters)
    if (!id && method === 'GET') {
      let list = incidents;
      if (query.status) list = list.filter((i) => i.status === query.status);
      if (query.severity) list = list.filter((i) => i.severity === query.severity);
      if (query.q) {
        const q = query.q.toLowerCase();
        list = list.filter((i) =>
          i.title.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q));
      }
      list = [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return sendJSON(res, 200, list);
    }

    // POST /api/incidents
    if (!id && method === 'POST') {
      const b = await readBody(req);
      if (!b.title || !b.title.trim()) return sendJSON(res, 400, { error: 'Title is required' });
      if (!b.description || !b.description.trim()) return sendJSON(res, 400, { error: 'Description is required' });
      if (!SEVERITIES.includes(b.severity)) return sendJSON(res, 400, { error: 'Invalid severity' });
      const nextId = incidents.length ? Math.max(...incidents.map((i) => i.id)) + 1 : 1;
      const incident = {
        id: nextId,
        title: b.title.trim(),
        description: b.description.trim(),
        category: (b.category || 'Other').trim(),
        severity: b.severity,
        status: 'Open',
        reportedBy: (b.reportedBy || 'Anonymous').trim(),
        assignedTo: 'Unassigned',
        createdAt: new Date().toISOString(),
        notes: []
      };
      incidents.push(incident);
      saveIncidents(incidents);
      return sendJSON(res, 201, incident);
    }

    const incident = incidents.find((i) => i.id === id);
    if (!incident) return sendJSON(res, 404, { error: 'Incident not found' });

    // GET /api/incidents/:id
    if (method === 'GET' && !parts[3]) return sendJSON(res, 200, incident);

    // PUT /api/incidents/:id  (update status / assignee / severity)
    if (method === 'PUT' && !parts[3]) {
      const b = await readBody(req);
      if (b.status !== undefined) {
        if (!STATUSES.includes(b.status)) return sendJSON(res, 400, { error: 'Invalid status' });
        incident.status = b.status;
        incident.notes.push({ text: `Status changed to ${b.status}`, at: new Date().toISOString() });
      }
      if (b.severity !== undefined) {
        if (!SEVERITIES.includes(b.severity)) return sendJSON(res, 400, { error: 'Invalid severity' });
        incident.severity = b.severity;
      }
      if (b.assignedTo !== undefined) incident.assignedTo = String(b.assignedTo).trim() || 'Unassigned';
      saveIncidents(incidents);
      return sendJSON(res, 200, incident);
    }

    // POST /api/incidents/:id/notes
    if (method === 'POST' && parts[3] === 'notes') {
      const b = await readBody(req);
      if (!b.text || !b.text.trim()) return sendJSON(res, 400, { error: 'Note text is required' });
      incident.notes.push({ text: b.text.trim(), at: new Date().toISOString() });
      saveIncidents(incidents);
      return sendJSON(res, 201, incident);
    }

    // DELETE /api/incidents/:id
    if (method === 'DELETE' && !parts[3]) {
      incidents = incidents.filter((i) => i.id !== id);
      saveIncidents(incidents);
      return sendJSON(res, 200, { message: 'Incident deleted' });
    }

    return sendJSON(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    return sendJSON(res, 400, { error: e.message });
  }
}

// ---------- Server ----------
const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true);
  if (parsed.pathname.startsWith('/api/')) {
    handleApi(req, res, parsed.pathname, parsed.query);
  } else {
    serveStatic(req, res, parsed.pathname);
  }
});

server.listen(PORT, () => {
  console.log(`Incident Response System running at http://localhost:${PORT}`);
});

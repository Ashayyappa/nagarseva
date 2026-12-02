/* NagarSeva – AI Civic Assistant (front end)
   Data: Supabase (reports, status_updates, votes, officers). Map: Leaflet + OpenStreetMap.
   AI: POST /api/analyze (Vercel function). Without Supabase config the app runs in demo mode. */
{
const CFG = window.NAGARSEVA_CONFIG || {};
const CATS = [
  { k: 'Pothole / road damage', d: 'Roads', i: 'M3 18h18M6 18c1-3 3.5-4.5 6-4.5s5 1.5 6 4.5M8 8l2 2M14 6l1 3' },
  { k: 'Garbage / waste', d: 'Solid Waste Management', i: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13' },
  { k: 'Broken streetlight', d: 'Electrical', i: 'M8 21V6a3 3 0 0 1 3-3h5M16 3v3M13 6h6l-1 3h-4z' },
  { k: 'Water leak / pipeline', d: 'Water Supply', i: 'M12 3c3 5 6 8 6 11a6 6 0 0 1-12 0c0-3 3-6 6-11z' },
  { k: 'Drainage / sewage', d: 'Drainage', i: 'M4 6h16v12H4zM8 6v12M12 6v12M16 6v12' },
  { k: 'Fallen tree', d: 'Garden', i: 'M12 21v-6M6 15h12L12 3z' },
  { k: 'Encroachment', d: 'Anti-encroachment', i: 'M3 20h18M5 20V9l7-5 7 5v11M10 20v-5h4v5' },
  { k: 'Other', d: 'Ward Office', i: 'M12 9v4M12 16.5v.5M12 3l9.5 17h-19z' }];
const DEPTS = [...new Set(CATS.map(c => c.d))];
const PRI = ['Critical', 'High', 'Medium', 'Low'];
const SLA = { Critical: 24, High: 72, Medium: 168, Low: 336 };
const STAT = ['Reported', 'Verified', 'Assigned', 'In progress', 'Resolved'];
const CITY = CFG.CITY || { name: 'Pune', center: [18.5204, 73.8567], zoom: 12 };
// Approximate area centres, used to label a pin with the nearest locality.
const AREAS = CFG.AREAS || [
  ['Baner', 18.5590, 73.7868], ['Aundh', 18.5580, 73.8075], ['Shivajinagar', 18.5308, 73.8475], ['Viman Nagar', 18.5679, 73.9143],
  ['Kothrud', 18.5074, 73.8077], ['Swargate', 18.5018, 73.8636], ['Camp', 18.5158, 73.8786], ['Hadapsar', 18.5089, 73.9260],
  ['Hinjewadi', 18.5913, 73.7389], ['Wakad', 18.5994, 73.7625], ['Kharadi', 18.5515, 73.9348], ['Katraj', 18.4529, 73.8652],
  ['Bibwewadi', 18.4776, 73.8640], ['Deccan', 18.5167, 73.8414], ['Yerawada', 18.5530, 73.8890], ['Warje', 18.4820, 73.8020]];

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cat = k => CATS.find(c => c.k === k) || CATS[7];
const icon = k => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${cat(k).i}"/></svg>`;
const safeImg = u => typeof u === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : '';
const hrs = t => (Date.now() - new Date(t)) / 36e5;
const ago = t => { const h = hrs(t); return h < 1 ? Math.max(1, Math.round(h * 60)) + ' min' : h < 48 ? Math.round(h) + ' h' : Math.round(h / 24) + ' d'; };
const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const note = t => { $('#note').textContent = t; };
const areaOf = (lat, lng) => { let b = null, bd = 1e9; for (const [n, a, o] of AREAS) { const d = (a - lat) ** 2 + ((o - lng) * Math.cos(lat * Math.PI / 180)) ** 2; if (d < bd) { bd = d; b = n; } } return Math.sqrt(bd) * 111 > 6 ? 'Outside city' : b; };
const VOTER = (() => { try { let v = localStorage.getItem('ns-voter'); if (!v) { v = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); localStorage.setItem('ns-voter', v); } return v; } catch { return 'anon-' + Math.random().toString(36).slice(2); } })();
const mineLocal = () => { try { return JSON.parse(localStorage.getItem('ns-mine') || '[]'); } catch { return []; } };

/* ---------------- state ---------------- */
let sb = null, demo = true, officer = false, session = null;
let reports = [], updates = {}, votes = {}, photo = null, ai = null, pick = null, mapF = 'all', view = 'report';
try { if (CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase) { sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY); demo = false; } } catch (e) { console.error(e); }

const fromRow = r => ({ id: r.id, title: r.title, category: r.category, priority: r.priority, department: r.department, summary: r.summary, reason: r.reason, confidence: r.confidence, aiSource: r.ai_source, description: r.description, landmark: r.landmark, lat: +r.lat, lng: +r.lng, area: r.area, photo: r.photo, createdAt: r.created_at });
const st = r => { const u = updates[r.id]; return u && u.length ? u[u.length - 1].s : 'Reported'; };
const dep = r => { const u = updates[r.id]; return (u && u.length && u[u.length - 1].dept) || r.department || cat(r.category).d; };
const open = r => !['Resolved', 'Rejected'].includes(st(r));
const nv = r => (votes[r.id] || []).length;
const PCOL = { Critical: '#d62828', High: '#f26419', Medium: '#e0a500', Low: '#2a9d8f' };
const pcol = r => open(r) ? (PCOL[r.priority] || PCOL.Medium) : '#7d8b99';
const byPri = (a, b) => (open(b) - open(a)) || PRI.indexOf(a.priority) - PRI.indexOf(b.priority) || (nv(b) - nv(a)) || new Date(a.createdAt) - new Date(b.createdAt);

/* ---------------- demo data ---------------- */
function demoData() {
  const H = h => new Date(Date.now() - h * 36e5).toISOString();
  const R = [
    ['CIV-S1001', 'Open manhole on Karve Road footpath', 'Drainage / sewage', 'Critical', 'Manhole cover missing on a busy footpath, about 1 m deep.', 'Immediate fall risk for pedestrians.', 18.5049, 73.8170, 'Near Karve Road bus stop', 10, 4],
    ['CIV-S1002', 'Large pothole at Baner Road junction', 'Pothole / road damage', 'High', 'Wide pothole across one lane at a signal junction.', 'Two-wheelers swerve into traffic to avoid it.', 18.5596, 73.7799, 'Baner Road signal', 67, 2],
    ['CIV-S1003', 'Garbage pile beside Aundh market', 'Garbage / waste', 'Medium', 'Uncollected household waste spilling onto the road.', 'Health nuisance; not blocking traffic.', 18.5615, 73.8091, 'Behind Aundh vegetable market', 93, 1],
    ['CIV-S1004', 'Three streetlights out on FC Road lane', 'Broken streetlight', 'High', 'Stretch of lane completely dark after 7 pm.', 'Safety risk for pedestrians at night.', 18.5246, 73.8415, 'Lane behind FC Road', 37, 0],
    ['CIV-S1005', 'Burst water pipeline flooding road', 'Water leak / pipeline', 'Critical', 'Clean water gushing from a broken main onto the road.', 'Major water loss and road flooding.', 18.5622, 73.9167, 'Airport Road, Viman Nagar', 2, 2],
    ['CIV-S1006', 'Fallen tree branch blocking lane', 'Fallen tree', 'High', 'Large branch lying across half the lane.', 'Blocks traffic in one direction.', 18.5010, 73.8630, 'Near Swargate bus depot', 161, 0],
    ['CIV-S1007', 'Footpath blocked by stalls on MG Road', 'Encroachment', 'Low', 'Hawker stalls occupy the full footpath width.', 'Inconvenience; no immediate danger.', 18.5165, 73.8780, 'MG Road, Camp', 282, 1],
    ['CIV-S1008', 'Overflowing drain on Solapur Road', 'Drainage / sewage', 'High', 'Sewage overflowing onto the service road.', 'Health hazard and slippery surface.', 18.5030, 73.9280, 'Hadapsar Gadital', 212, 0],
    ['CIV-S1009', 'Cracked road surface near Kothrud depot', 'Pothole / road damage', 'Medium', 'Surface cracks and small potholes over 20 m.', 'Will worsen but not urgent.', 18.5000, 73.8040, 'Kothrud depot', 328, 0],
    ['CIV-S1010', 'Streetlight flickering near Pashan circle', 'Broken streetlight', 'Low', 'Single light flickering intermittently.', 'Other lights still working nearby.', 18.5390, 73.7950, 'Pashan circle', 393, 0]];
  reports = R.map(([id, title, category, priority, summary, reason, lat, lng, landmark, h]) => ({ id, title, category, priority, department: cat(category).d, summary, reason, confidence: .9, aiSource: 'sample', description: '', landmark, lat, lng, area: areaOf(lat, lng), photo: '', createdAt: H(h) }));
  votes = {}; R.forEach(([id, , , , , , , , , , v]) => { votes[id] = Array.from({ length: v }, (_, i) => 'v' + i); });
  updates = {
    'CIV-S1002': [['Verified', 63, 'Site inspected'], ['Assigned', 46, 'Assigned to Baner road crew'], ['In progress', 22, 'Patching scheduled tonight']],
    'CIV-S1003': [['Assigned', 88, 'Extra pickup assigned']],
    'CIV-S1005': [['Verified', 1, 'Emergency team alerted']],
    'CIV-S1006': [['Verified', 159, ''], ['Resolved', 139, 'Branch cleared by garden team']],
    'CIV-S1010': [['Assigned', 380, ''], ['Resolved', 347, 'Choke replaced']]};
  for (const k in updates) updates[k] = updates[k].map(([s, h, n]) => ({ s, at: H(h), note: n, dept: '' }));
}

/* ---------------- data layer ---------------- */
async function loadAll() {
  if (demo) { render(); return; }
  const t = setTimeout(() => note('Still connecting to the database…'), 10000);
  try {
    const [r, s, v] = await Promise.all([
      sb.from('reports').select('*').order('created_at', { ascending: false }).limit(1000),
      sb.from('status_updates').select('*').order('created_at', { ascending: true }).limit(5000),
      sb.from('votes').select('report_id,voter').limit(20000)]);
    if (r.error || s.error || v.error) throw (r.error || s.error || v.error);
    reports = r.data.map(fromRow);
    updates = {}; for (const u of s.data) (updates[u.report_id] ||= []).push({ s: u.status, at: u.created_at, note: u.note || '', dept: u.dept || '' });
    votes = {}; for (const x of v.data) (votes[x.report_id] ||= []).push(x.voter);
    if ($('#note').textContent.startsWith('Still') || $('#note').textContent.startsWith('Could not')) note('');
  } catch (e) { console.error(e); note('Could not load reports from the database. Check config.js and the Supabase setup.'); }
  clearTimeout(t); render();
}
let reloadT = null;
const scheduleReload = () => { clearTimeout(reloadT); reloadT = setTimeout(loadAll, 400); };
async function refreshAuth() {
  if (demo) { officer = true; return; }
  const { data } = await sb.auth.getSession(); session = data.session; officer = false;
  if (session) { const { data: o } = await sb.from('officers').select('user_id').eq('user_id', session.user.id).maybeSingle(); officer = !!o; }
}

/* ---------------- maps ---------------- */
const hasL = () => typeof window.L !== 'undefined';
let pickMap = null, pickMarker = null, bigMap = null, pinLayer = null, didFit = false;
function tiles(m) { L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(m); }
function initPickMap() {
  if (pickMap || !hasL()) { if (!hasL()) $('#pickMap').innerHTML = '<div class="maphint">Map could not load. Use “Use my current location” instead.</div>'; return; }
  pickMap = L.map('pickMap').setView(CITY.center, CITY.zoom); tiles(pickMap);
  pickMap.on('click', e => setPick(e.latlng.lat, e.latlng.lng));
}
function setPick(lat, lng, acc) {
  pick = { lat: +lat.toFixed(6), lng: +lng.toFixed(6), area: areaOf(lat, lng) };
  if (pickMap) {
    if (!pickMarker) pickMarker = L.circleMarker([lat, lng], { radius: 11, color: '#fff', weight: 3, fillColor: '#f26419', fillOpacity: 1 }).addTo(pickMap);
    else pickMarker.setLatLng([lat, lng]);
    pickMap.setView([lat, lng], Math.max(pickMap.getZoom(), 16));
  }
  $('#pickTxt').textContent = `Pinned near ${pick.area} (${pick.lat}, ${pick.lng})${acc ? `, accurate to about ${Math.round(acc)} m` : ''}. Tap the map to adjust.`;
}
$('#gps').onclick = () => {
  if (!navigator.geolocation) { $('#pickTxt').textContent = 'This browser cannot share location. Tap the map instead.'; return; }
  $('#gps').disabled = true; $('#gps').textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(p => { setPick(p.coords.latitude, p.coords.longitude, p.coords.accuracy); reset(); },
    e => { $('#pickTxt').textContent = e.code === 1 ? 'Location permission was denied. Tap the map instead.' : 'Could not get your location. Tap the map instead.'; reset(); },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  function reset() { $('#gps').disabled = false; $('#gps').textContent = 'Use my current location'; }
};
function drawBigMap(rs) {
  if (!hasL()) { $('#bigMap').innerHTML = '<div class="maphint">Map could not load (no internet connection to OpenStreetMap). The list beside it still works.</div>'; return; }
  if (!bigMap) { bigMap = L.map('bigMap').setView(CITY.center, CITY.zoom); tiles(bigMap); pinLayer = L.layerGroup().addTo(bigMap); }
  bigMap.invalidateSize(); pinLayer.clearLayers();
  rs.filter(r => isFinite(r.lat) && isFinite(r.lng)).forEach(r => {
    L.circleMarker([r.lat, r.lng], { radius: r.priority === 'Critical' && open(r) ? 11 : 9, color: '#fff', weight: 3, fillColor: pcol(r), fillOpacity: 1 })
      .bindTooltip(esc(r.title)).on('click', () => detail(r.id)).addTo(pinLayer);
  });
  if (!didFit && rs.length) { bigMap.fitBounds(L.latLngBounds(rs.map(r => [r.lat, r.lng])).pad(0.15)); didFit = true; }
}

/* ---------------- report form ---------------- */
$('#cat').innerHTML = CATS.map(c => `<option>${c.k}</option>`).join('');
$('#pri').innerHTML = PRI.map(p => `<option>${p}</option>`).join('');
$('#dep').innerHTML = DEPTS.map(d => `<option>${d}</option>`).join('');
$('#cat').onchange = () => { $('#dep').value = cat($('#cat').value).d; };
$('#pri').onchange = () => { $('#pri').className = 'pri-' + $('#pri').value; };
$('#ph').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { photo = await shrink(f); $('#dropTxt').innerHTML = `<img src="${photo.data}" alt="Your photo">`; } catch { note('That file could not be read as an image.'); } };
async function shrink(file) {
  const url = URL.createObjectURL(file), img = new Image(); img.src = url; await img.decode();
  const s = Math.min(1, 720 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
  const data = c.toDataURL('image/jpeg', .66); return { data, b64: c.toDataURL('image/jpeg', .82).split(',')[1] };
}
function heur(t) {
  t = t.toLowerCase();
  const m = [[/pothole|crater|road|tar|asphalt/, 0], [/garbage|trash|waste|dump|litter|kachra/, 1], [/light|lamp|dark|bulb/, 2], [/leak|pipe|water|burst/, 3], [/drain|sewage|gutter|overflow|smell|manhole/, 4], [/tree|branch/, 5], [/encroach|hawker|footpath block|illegal/, 6]];
  const hit = m.find(([r]) => r.test(t)), c = CATS[hit ? hit[1] : 7];
  const crit = /accident|injur|child|electric|wire|spark|open manhole|flood|collapse/.test(t), hi = /deep|large|danger|night|traffic|burst|overflow/.test(t);
  return { category: c.k, priority: crit ? 'Critical' : hi ? 'High' : 'Medium', title: c.k + (pick ? ` near ${pick.area}` : ''), summary: t ? 'Classified from your description by keyword rules.' : 'No details given.', department: c.d, confidence: hit ? .55 : .25, reason: crit ? 'Mentions an immediate safety risk.' : hi ? 'Mentions size or traffic risk.' : 'No urgent risk mentioned.' };
}
function norm(v) { v = v || {}; const c = cat(v.category); return { category: c.k, priority: PRI.includes(v.priority) ? v.priority : 'Medium', title: String(v.title || c.k).slice(0, 70), summary: String(v.summary || '').slice(0, 280), department: DEPTS.includes(v.department) ? v.department : c.d, confidence: Math.max(0, Math.min(1, +v.confidence || .5)), reason: String(v.reason || '').slice(0, 200), civic: v.is_civic_issue !== false }; }
$('#aiBtn').onclick = async () => {
  const d = $('#desc').value.trim(); if (!photo && !d) { $('#aiHint').textContent = 'Add a photo or a short description first.'; return; }
  const b = $('#aiBtn'); b.disabled = true; b.textContent = 'Analysing…'; let mode = photo ? 'AI vision' : 'AI (text only)';
  try {
    const r = await fetch(CFG.AI_ENDPOINT || '/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: photo ? photo.b64 : null, description: d, landmark: $('#lm').value.trim(), area: pick ? pick.area : '' }) });
    if (!r.ok) throw new Error('AI ' + r.status);
    ai = norm(await r.json()); ai.source = 'ai';
  } catch (e) { console.warn(e); ai = norm(heur(d)); ai.source = 'rules'; mode = 'Rule-based fallback'; }
  b.disabled = false; b.textContent = 'Analyse again';
  $('#aiMode').textContent = mode; $('#aiOut').hidden = false; $('#aiHint').hidden = true;
  $('#aiTitle').textContent = ai.title; $('#aiSum').textContent = ai.civic ? ai.summary : 'The AI could not see a civic issue here. Check the photo, or correct the type below.';
  $('#cat').value = ai.category; $('#pri').value = ai.priority; $('#dep').value = ai.department; $('#aiWhy').textContent = ai.reason;
  $('#pri').className = 'pri-' + ai.priority; $('#conf').style.width = Math.round(ai.confidence * 100) + '%'; $('#confTxt').textContent = Math.round(ai.confidence * 100) + '%';
};
$('#rf').onsubmit = async e => {
  e.preventDefault(); if (!ai) return;
  if (!pick) { $('#pickTxt').textContent = 'Please use your location or tap the map to mark where the issue is.'; $('#pickMap').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const id = 'CIV-' + Date.now().toString(36).slice(-5).toUpperCase();
  const row = { id, title: ai.title, category: $('#cat').value, priority: $('#pri').value, department: $('#dep').value, summary: ai.summary, reason: ai.reason, confidence: ai.confidence, ai_priority: ai.priority, ai_source: ai.source, description: $('#desc').value.trim().slice(0, 600), landmark: $('#lm').value.trim().slice(0, 120), lat: pick.lat, lng: pick.lng, area: pick.area, photo: photo ? photo.data : '' };
  const b = $('#sub'); b.disabled = true;
  try {
    if (demo) { reports.unshift(fromRow({ ...row, created_at: new Date().toISOString() })); render(); }
    else { const { error } = await sb.from('reports').insert(row); if (error) throw error; scheduleReload(); }
    try { localStorage.setItem('ns-mine', JSON.stringify([...mineLocal(), id])); } catch { }
    $('#doneId').textContent = id; $('#done').hidden = false; $('#aiBox').hidden = true;
  } catch (err) { console.error(err); note('Could not save the report. Please try again.'); }
  b.disabled = false;
};
$('#copyId').onclick = () => navigator.clipboard?.writeText($('#doneId').textContent).then(() => { $('#copyId').textContent = 'Copied'; }, () => { });
$('#another').onclick = () => {
  $('#rf').reset(); photo = ai = pick = null; $('#dropTxt').innerHTML = 'Tap to take or upload a photo'; $('#aiOut').hidden = true; $('#aiHint').hidden = false; $('#aiBox').hidden = false; $('#done').hidden = true;
  $('#aiBtn').textContent = 'Analyse with AI'; $('#aiMode').textContent = 'Waiting'; $('#pickTxt').textContent = 'No location picked yet.'; $('#copyId').textContent = 'Copy ID';
  if (pickMarker) { pickMarker.remove(); pickMarker = null; }
};

/* ---------------- shared views ---------------- */
const itemHTML = r => { const im = safeImg(r.photo); return `<button class="item" data-id="${esc(r.id)}"><span class="ico">${im ? `<img src="${im}" alt="">` : icon(r.category)}</span><span><b>${esc(r.title)}</b><br><span class="mute small">${esc(r.area)} · ${ago(r.createdAt)} ago · ${esc(st(r))}</span></span><span class="chip pri pri-${esc(r.priority)}">${esc(r.priority)}</span></button>`; };
function timeline(r) {
  const h = updates[r.id] || [], cur = st(r);
  if (cur === 'Rejected') { const x = h[h.length - 1] || {}; return `<ol class="steps"><li class="done"><b>Reported</b><br><span class="mute small">${when(r.createdAt)}</span></li><li class="now"><b>Closed without action</b><br><span class="mute small">${esc(x.note || '')}</span></li></ol>`; }
  const ci = STAT.indexOf(cur);
  return `<ol class="steps">${STAT.map((n, i) => { const x = n === 'Reported' ? { at: r.createdAt } : [...h].reverse().find(e => e.s === n); return `<li class="${i < ci || cur === 'Resolved' ? 'done' : i === ci ? 'now' : ''}"><b>${n}</b>${x && i <= ci ? `<br><span class="mute small">${when(x.at)}${x.note ? ' · ' + esc(x.note) : ''}</span>` : ''}</li>`; }).join('')}</ol>`;
}
function detail(id) {
  const r = reports.find(x => x.id === id); if (!r) return;
  const im = safeImg(r.photo), v = nv(r), mine = (votes[r.id] || []).includes(VOTER), sla = SLA[r.priority] || 168, left = sla - hrs(r.createdAt);
  $('#sheet').innerHTML = `<div class="row sp"><span class="mute">${esc(r.id)}</span><button class="alt" id="x" aria-label="Close">Close</button></div>
  ${im ? `<img src="${im}" alt="Reported photo" style="margin-top:12px">` : ''}
  <h3 style="font-size:24px;margin-top:14px">${esc(r.title)}</h3>
  <div class="chips" style="margin:10px 0"><span class="chip pri pri-${esc(r.priority)}">${esc(r.priority)}</span><span class="chip">${esc(r.category)}</span><span class="chip">${esc(dep(r))}</span><span class="chip">${esc(r.area)}</span></div>
  ${r.summary ? `<p><b>AI:</b> ${esc(r.summary)} ${r.reason ? `<span class="mute">${esc(r.reason)}</span>` : ''}</p>` : ''}
  ${r.description ? `<p><b>Citizen:</b> ${esc(r.description)}</p>` : ''}${r.landmark ? `<p class="mute">Landmark: ${esc(r.landmark)}</p>` : ''}
  <p class="mute small">${open(r) ? (left > 0 ? `Target fix within ${Math.ceil(left)} h (${sla} h service level for ${esc(r.priority)}).` : `Overdue by ${Math.ceil(-left)} h against the ${sla} h service level.`) : 'Closed.'}</p>
  <p class="small"><a href="https://www.openstreetmap.org/?mlat=${+r.lat}&mlon=${+r.lng}#map=18/${+r.lat}/${+r.lng}" target="_blank" rel="noopener">Open location in OpenStreetMap</a> · <a href="https://www.google.com/maps?q=${+r.lat},${+r.lng}" target="_blank" rel="noopener">Google Maps</a></p>
  <h3 style="margin:16px 0 10px">Status</h3>${timeline(r)}
  ${open(r) ? `<button id="vote" class="${mine ? 'alt' : ''}" ${mine ? 'disabled' : ''}>${mine ? 'You confirmed this' : 'I see this too'} · ${v}</button>` : ''}`;
  $('#ov').classList.add('on'); $('#x').onclick = closeD; $('#x').focus();
  const vb = $('#vote');
  if (vb && !mine) vb.onclick = async () => {
    vb.disabled = true;
    try { if (demo) (votes[r.id] ||= []).push(VOTER); else { const { error } = await sb.from('votes').insert({ report_id: r.id, voter: VOTER }); if (error && error.code !== '23505') throw error; (votes[r.id] ||= []).push(VOTER); } }
    catch (e) { console.error(e); note('Could not record your confirmation.'); }
    detail(r.id); render();
  };
}
const closeD = () => $('#ov').classList.remove('on');
$('#ov').onclick = e => { if (e.target.id === 'ov') closeD(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeD(); });
document.addEventListener('click', e => { const t = e.target.closest('.item'); if (t && t.dataset.id) detail(t.dataset.id); });

/* ---------------- map view ---------------- */
function renderMap() {
  const f = ['all', 'open', 'Critical', 'High', 'Resolved'], lab = { all: 'All', open: 'Open', Critical: 'Critical', High: 'High', Resolved: 'Resolved' };
  $('#mapFilt').innerHTML = f.map(k => `<button class="chip" aria-pressed="${mapF === k}" data-f="${k}">${lab[k]}</button>`).join('');
  const rs = reports.filter(r => mapF === 'all' || (mapF === 'open' ? open(r) : mapF === 'Resolved' ? st(r) === 'Resolved' : open(r) && r.priority === mapF)).sort(byPri);
  drawBigMap(rs); $('#mapCount').textContent = `${rs.length} shown · ${reports.filter(open).length} open citywide`;
  $('#mapList').innerHTML = rs.length ? rs.map(itemHTML).join('') : '<div class="empty">No issues here yet. Reports appear on the map as soon as they are submitted.</div>';
}
$('#mapFilt').onclick = e => { const b = e.target.closest('[data-f]'); if (b) { mapF = b.dataset.f; renderMap(); } };

/* ---------------- track view ---------------- */
function renderTrack() {
  const ids = mineLocal(), m = reports.filter(r => ids.includes(r.id)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  $('#mine').innerHTML = m.length ? m.map(itemHTML).join('') : '<div class="empty">Reports you submit from this device show up here.</div>';
}
$('#tf').onsubmit = e => {
  e.preventDefault(); const q = $('#tq').value.trim().toUpperCase(), r = reports.find(x => x.id.toUpperCase() === q);
  $('#trackOut').innerHTML = r ? `<div class="card"><span class="mute">${esc(r.id)}</span><h3 style="font-size:22px;margin:6px 0 4px">${esc(r.title)}</h3><p class="mute">${esc(r.area)} · ${esc(dep(r))} · reported ${ago(r.createdAt)} ago</p>${timeline(r)}<button class="alt" data-open="${esc(r.id)}">Full details</button></div>` : `<div class="card">No report found with ID “${esc(q)}”. Check the ID and try again.</div>`;
  const b = $('[data-open]'); if (b) b.onclick = () => detail(b.dataset.open);
};

/* ---------------- dashboard ---------------- */
$('#fd').innerHTML = '<option value="">All departments</option>' + DEPTS.map(d => `<option>${d}</option>`).join('');
$('#fs').onchange = $('#fd').onchange = () => renderDash();
function renderDash() {
  $('#role').textContent = demo ? 'Demo mode: anyone can update' : officer ? 'Signed in as officer' : 'View only';
  $('#loginForm').hidden = demo || officer; $('#logout').hidden = demo || !session;
  const op = reports.filter(open), crit = op.filter(r => r.priority === 'Critical').length, over = op.filter(r => hrs(r.createdAt) > (SLA[r.priority] || 168)).length;
  const res = reports.filter(r => st(r) === 'Resolved').map(r => { const x = [...(updates[r.id] || [])].reverse().find(e => e.s === 'Resolved'); return x ? (new Date(x.at) - new Date(r.createdAt)) / 36e5 : null; }).filter(v => v != null);
  const avg = res.length ? res.reduce((a, b) => a + b, 0) / res.length : null;
  $('#kpis').innerHTML = [['Open issues', op.length], ['Critical open', crit], ['Past service level', over], ['Resolved', reports.length - op.length], ['Avg. time to resolve', avg == null ? '—' : avg < 48 ? Math.round(avg) + ' h' : (avg / 24).toFixed(1) + ' d']].map(([l, v]) => `<div class="kpi"><span class="mute small">${l}</span><b>${v}</b></div>`).join('');
  const bars = (arr, key) => { const c = {}; arr.forEach(r => { c[key(r)] = (c[key(r)] || 0) + 1; }); const e = Object.entries(c).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...e.map(x => x[1])); return e.length ? e.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><div><b style="width:${v / mx * 100}%"></b></div><span>${v}</span></div>`).join('') : '<p class="mute">No open issues.</p>'; };
  $('#byCat').innerHTML = bars(op, r => r.category); $('#byWard').innerHTML = bars(op, r => r.area);
  const fs = $('#fs').value, fd = $('#fd').value, dis = officer ? '' : 'disabled';
  const rows = reports.filter(r => (fs === 'all' || (fs === 'open' ? open(r) : st(r) === fs)) && (!fd || dep(r) === fd)).sort(byPri);
  $('#q').innerHTML = rows.length ? rows.map(r => {
    const late = open(r) && hrs(r.createdAt) > (SLA[r.priority] || 168);
    return `<tr data-r="${esc(r.id)}"><td><button class="item" data-id="${esc(r.id)}" style="grid-template-columns:40px minmax(0,1fr);padding:6px;border:0;background:none"><span class="ico" style="width:40px;height:40px">${icon(r.category)}</span><span><b>${esc(r.title)}</b><br><span class="mute small">${esc(r.id)} · ${nv(r)} confirmations</span></span></button></td>
    <td><span class="chip pri pri-${esc(r.priority)}">${esc(r.priority)}</span></td><td>${esc(r.area)}</td><td style="white-space:nowrap;${late ? 'color:var(--crit);font-weight:600' : ''}">${ago(r.createdAt)}${late ? ' · late' : ''}</td>
    <td><select class="qd" ${dis}>${DEPTS.map(d => `<option ${d === dep(r) ? 'selected' : ''}>${d}</option>`).join('')}</select></td>
    <td><select class="qs" ${dis}>${[...STAT, 'Rejected'].map(s => `<option ${s === st(r) ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
    <td><input class="qn" placeholder="Note for citizen" maxlength="140" ${dis}></td><td><button class="qu" ${dis}>Update</button></td></tr>`;
  }).join('') : '<tr><td colspan="8" class="empty">Nothing in this queue.</td></tr>';
}
$('#q').addEventListener('click', async e => {
  const b = e.target.closest('.qu'); if (!b) return;
  const tr = b.closest('tr'), id = tr.dataset.r, r = reports.find(x => x.id === id);
  const s = tr.querySelector('.qs').value, d = tr.querySelector('.qd').value, n = tr.querySelector('.qn').value.trim();
  if (s === st(r) && d === dep(r) && !n) return;
  b.disabled = true; b.textContent = 'Saving…';
  try {
    if (demo) { (updates[id] ||= []).push({ s, at: new Date().toISOString(), note: n, dept: d }); render(); }
    else { const { error } = await sb.from('status_updates').insert({ report_id: id, status: s, dept: d, note: n }); if (error) throw error; scheduleReload(); }
  } catch (err) { console.error(err); note('Could not save the update. Only signed-in officers can change status.'); b.disabled = false; b.textContent = 'Update'; }
});
$('#loginForm').onsubmit = async e => {
  e.preventDefault(); $('#loginMsg').textContent = 'Signing in…';
  const { error } = await sb.auth.signInWithPassword({ email: $('#em').value.trim(), password: $('#pw').value });
  if (error) { $('#loginMsg').textContent = 'Sign-in failed: ' + error.message; return; }
  await refreshAuth(); $('#loginMsg').textContent = officer ? '' : 'Signed in, but this account is not registered as an officer.'; render();
};
$('#logout').onclick = async () => { await sb.auth.signOut(); await refreshAuth(); render(); };

/* ---------------- routing ---------------- */
const views = { report: 'v-report', map: 'v-map', track: 'v-track', dashboard: 'v-dash' };
function route() {
  view = views[location.hash.slice(1)] ? location.hash.slice(1) : 'report';
  for (const [k, v] of Object.entries(views)) $('#' + v).hidden = k !== view;
  document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === '#' + view));
  if (view === 'report') { initPickMap(); pickMap && setTimeout(() => pickMap.invalidateSize(), 50); }
  render();
}
function render() { if (view === 'map') renderMap(); else if (view === 'track') renderTrack(); else if (view === 'dashboard') renderDash(); }
addEventListener('hashchange', route);

(async () => {
  if (demo) { officer = true; demoData(); note('Demo mode: sample data, changes are not saved. Add your Supabase keys in config.js to go live.'); }
  route();
  if (!demo) {
    await refreshAuth(); await loadAll();
    sb.auth.onAuthStateChange(() => { setTimeout(() => refreshAuth().then(render), 0); });
    sb.channel('live').on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'status_updates' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'votes' }, scheduleReload).subscribe();
  }
})();
}

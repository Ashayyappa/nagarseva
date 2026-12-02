// Vercel serverless function: POST /api/analyze
// Sends the citizen's photo and description to a Claude vision model and returns a
// validated triage result. The API key stays on the server (ANTHROPIC_API_KEY).

const CATEGORIES = {
  'Pothole / road damage': 'Roads',
  'Garbage / waste': 'Solid Waste Management',
  'Broken streetlight': 'Electrical',
  'Water leak / pipeline': 'Water Supply',
  'Drainage / sewage': 'Drainage',
  'Fallen tree': 'Garden',
  'Encroachment': 'Anti-encroachment',
  'Other': 'Ward Office'
};
const DEPARTMENTS = [...new Set(Object.values(CATEGORIES))];
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const MAX_IMAGE_CHARS = 2_000_000; // about 1.5 MB of JPEG

export function buildPrompt({ description, landmark, area, hasImage }) {
  return `You are the triage assistant for a municipal corporation in India. A citizen reported a civic problem.${hasImage ? ' Look carefully at the attached photo.' : ''}
Citizen description: ${JSON.stringify(description || '(none)')}
Landmark: ${JSON.stringify(landmark || '(none)')}
Area: ${JSON.stringify(area || 'unknown')}

Classify it.
- category must be exactly one of: ${Object.keys(CATEGORIES).join(' | ')}
- department must be exactly one of: ${DEPARTMENTS.join(' | ')}
- priority: Critical (immediate danger to life: exposed wires, open manhole, major flooding, collapse), High (risk of accident or health hazard, blocks traffic, large leak), Medium (needs fixing within a week), Low (cosmetic or minor).
- If the photo does not show a civic problem, set is_civic_issue to false.

Return only JSON, no other text:
{"category":"","priority":"","title":"short specific title, max 60 chars","summary":"one sentence on what is visible or described","department":"","confidence":0.0,"reason":"one short sentence explaining the priority","is_civic_issue":true}`;
}

export function normalise(v) {
  v = v && typeof v === 'object' ? v : {};
  const category = CATEGORIES[v.category] ? v.category : 'Other';
  const conf = Number(v.confidence);
  return {
    category,
    priority: PRIORITIES.includes(v.priority) ? v.priority : 'Medium',
    title: String(v.title || category).slice(0, 70),
    summary: String(v.summary || '').slice(0, 280),
    department: DEPARTMENTS.includes(v.department) ? v.department : CATEGORIES[category],
    confidence: Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : 0.5,
    reason: String(v.reason || '').slice(0, 200),
    is_civic_issue: v.is_civic_issue !== false
  };
}

export function parseModelText(text) {
  const m = String(text || '').match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST' });
  }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI is not configured on the server' });

  let body = req.body || {};
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const image = body.image || null;
  const description = String(body.description || '').slice(0, 600);
  const landmark = String(body.landmark || '').slice(0, 120);
  const area = String(body.area || '').slice(0, 60);

  if (image && (typeof image !== 'string' || image.length > MAX_IMAGE_CHARS || !/^[A-Za-z0-9+/=]+$/.test(image))) {
    return res.status(400).json({ error: 'Image must be a base64 JPEG under 1.5 MB' });
  }
  if (!image && !description) return res.status(400).json({ error: 'Send a photo or a description' });

  const content = [];
  if (image) content.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } });
  content.push({ type: 'text', text: buildPrompt({ description, landmark, area, hasImage: !!image }) });

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 500,
        messages: [{ role: 'user', content }]
      })
    });
    if (!r.ok) {
      console.error('Anthropic API error', r.status, await r.text());
      return res.status(502).json({ error: 'AI request failed' });
    }
    const data = await r.json();
    const text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    const parsed = parseModelText(text);
    if (!parsed) return res.status(502).json({ error: 'AI returned an unreadable answer' });
    return res.status(200).json(normalise(parsed));
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'AI request failed' });
  }
}

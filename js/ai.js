/* ==========================================================
   AI writing assistant for the MoM Generator (Claude API)
   The API key is stored only in this browser (separate from
   portal data, so it is never included in backups).
   ========================================================== */
const AI_KEY_STORE = 'iqac_portal_ai_key';
const AI_MODEL = 'claude-opus-5-5';
const AI_SDK_URL = 'https://esm.sh/@anthropic-ai/sdk';
let AnthropicSDK = null;

const AI_OPENAI_MODEL_STORE = 'iqac_portal_ai_openai_model';
const OPENAI_DEFAULT_MODEL = 'gpt-4o-mini';
function aiKey() { return localStorage.getItem(AI_KEY_STORE) || ''; }
/* Shared ChatGPT key on the server (OPENAI_API_KEY): AI works for everyone without a personal key */
const AI_SERVER = { checked: false, available: false, model: '' };
async function aiCheckServer() {
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return false;
  try { const j = await (await fetch('/api/ai/info')).json(); AI_SERVER.available = !!j.server; AI_SERVER.model = j.model || ''; } catch { /* old server */ }
  AI_SERVER.checked = true;
  return AI_SERVER.available;
}
/* Provider is detected from the key: sk-ant-… = Anthropic (Claude), other sk-… = OpenAI (ChatGPT) */
function aiProvider() { const k = aiKey(); return !k ? (AI_SERVER.available ? 'openai' : '') : k.startsWith('sk-ant-') ? 'anthropic' : 'openai'; }
function aiOpenAIModel() { return localStorage.getItem(AI_OPENAI_MODEL_STORE) || OPENAI_DEFAULT_MODEL; }
function aiSetOpenAIModel(m) { if (m && m !== OPENAI_DEFAULT_MODEL) localStorage.setItem(AI_OPENAI_MODEL_STORE, m); else localStorage.removeItem(AI_OPENAI_MODEL_STORE); }
function aiProviderLabel() { const p = aiProvider(); return p === 'anthropic' ? `Claude (${AI_MODEL})` : p === 'openai' ? `ChatGPT (${aiKey() ? aiOpenAIModel() : AI_SERVER.model})` : ''; }
function aiEnabled() { return !!aiKey() || AI_SERVER.available; }
function aiSetKey(k) { if (k) localStorage.setItem(AI_KEY_STORE, k); else localStorage.removeItem(AI_KEY_STORE); }

async function aiClient() {
  const key = aiKey();
  if (!key) throw new Error('Add your Anthropic API key in Settings → AI Assistant first.');
  if (!AnthropicSDK) {
    try { AnthropicSDK = (await import(AI_SDK_URL)).default; }
    catch { throw new Error('Could not load the AI library — check your internet connection.'); }
  }
  // The key is entered by the user and used only from their own browser.
  return new AnthropicSDK({ apiKey: key, dangerouslyAllowBrowser: true });
}

function aiErrorMessage(e) {
  const A = AnthropicSDK;
  if (A && e instanceof A.AuthenticationError) return 'Invalid API key. Please check it in Settings → AI Assistant.';
  if (A && e instanceof A.PermissionDeniedError) return 'This API key does not have access to the model.';
  if (A && e instanceof A.RateLimitError) return 'Too many requests right now — please try again in a minute.';
  if (A && e instanceof A.BadRequestError) return 'The AI could not process this request: ' + e.message;
  if (A && e instanceof A.APIConnectionError) return 'No connection to the AI service — check your internet.';
  if (A && e instanceof A.APIError) return `AI service error (${e.status}). Please try again.`;
  return e.message || String(e);
}

/* user: a string, or parts [{ text }, { image: dataURL }] — images are sent to the vision model */
function aiParts(user, provider) {
  if (typeof user === 'string') return user;
  return user.map(p => {
    if (p.text != null) return { type: 'text', text: p.text };
    if (provider === 'openai') return { type: 'image_url', image_url: { url: p.image, detail: 'high' } };
    const [meta, data] = p.image.split(',');
    return { type: 'image', source: { type: 'base64', media_type: (meta.match(/data:([^;]+)/) || [])[1] || 'image/jpeg', data } };
  });
}
/* One structured-output request; returns the parsed JSON object */
async function aiJSON(system, user, schema) {
  if (aiProvider() === 'openai') return openaiJSON(system, aiParts(user, 'openai'), schema);
  user = aiParts(user, 'anthropic');
  const client = await aiClient();
  let res;
  try {
    res = await client.beta.messages.create({
      model: AI_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
    });
  } catch (e) { throw new Error(aiErrorMessage(e)); }
  if (res.stop_reason === 'refusal') throw new Error('The AI declined this request. Please rephrase the description.');
  if (res.stop_reason === 'max_tokens') throw new Error('The response was too long — please shorten the description.');
  const text = res.content.filter(b => b.type === 'text').map(b => b.text).join('');
  try { return JSON.parse(text); } catch { throw new Error('The AI returned an unexpected answer — please try again.'); }
}

async function aiTestKey() {
  if (aiProvider() === 'openai') { await openaiChat({ messages: [{ role: 'user', content: 'Reply with the single word OK.' }] }); return; }
  const client = await aiClient();
  try {
    await client.messages.create({ model: AI_MODEL, max_tokens: 1024, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with the single word OK.' }] });
  } catch (e) { throw new Error(aiErrorMessage(e)); }
}

function aiSystemPrompt(m) {
  const s = D().settings, dep = (m && m.department) || s.department, sch = (m && m.school) || s.school;
  return `You write official Minutes of Meeting (MoM) for the ${dep}, ${sch}, ${s.institution}, in the format used by the institution's IQAC.

The input is a rough meeting description pasted by a faculty coordinator. It may be incomplete, written as short notes, or mix Tamil and English. Write the minutes in formal, clear Indian academic English.

Rules:
- Keep every fact from the input exactly as given: dates, times, venues, names, numbers, course and company names. Do not invent new specific facts such as names, dates, numbers, amounts or organisations.
- Reading the input: numbered lines ("1.", "2.") are the agenda items. Bullet lines (*, -, •) and indented sub-numbering under an item belong to that item's discussion; they are NOT separate agenda items. Ignore headings such as "Agenda" or "Minutes".
- Give each agenda item a short title of 2 to 6 words, and 1 to 4 discussion points written as complete sentences in the tone of minutes, for example "It was decided that…", "The HOD instructed…", "Faculty members were informed that…".
- If an agenda item has no discussion in the input, write general, realistic points that fit the topic, without inventing specific facts.
- If the input gives a full sentence instead of a topic, turn it into a short title and use the sentence, rewritten formally, as the discussion.
- Keep the order of the agenda items and do not drop any. Ignore lines that are notes to you rather than meeting content.
- "actions": the Action Taken section. Write 3 to 5 action statements, each tied to a specific agenda item of THIS meeting, saying what will be done, by whom (HOD, faculty members, class advisors, coordinators, students) and by when when the input gives a date — e.g. "Faculty members to ensure all SSIP and FEP submissions are completed before 12 November." Never leave it empty and never write generic actions unrelated to the agenda.
- "nature": the kind of meeting, e.g. "Visual Communication Department Meeting".
- "date" as YYYY-MM-DD, "time" like "02.00 PM", "venue" as given. Use an empty string when the input does not give it.`;
}

const MOM_AI_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['nature', 'date', 'time', 'venue', 'agenda', 'actions'],
  properties: {
    nature: { type: 'string' }, date: { type: 'string' }, time: { type: 'string' }, venue: { type: 'string' },
    agenda: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['title', 'discussion'], properties: { title: { type: 'string' }, discussion: { type: 'array', items: { type: 'string' } } } } },
    actions: { type: 'array', items: { type: 'string' } },
  },
};
const ITEM_AI_SCHEMA = { type: 'object', additionalProperties: false, required: ['discussion'], properties: { discussion: { type: 'array', items: { type: 'string' } } } };

/* Rewrite the whole MoM from the description; members come from the parser and are kept as-is */
async function aiRewriteMoM(m, instruction, attempt = 1) {
  const draft = m.agenda.filter(a => a.title.trim()).map((a, i) => `${i + 1}. ${a.title}${a.discussion ? ' — ' + a.discussion.replace(/\n/g, ' ') : ''}`).join('\n');
  const user = (m.raw && m.raw.trim() ? `<description>\n${m.raw}\n</description>\n\n` : `Agenda drafted in the app:\n${draft || '(none)'}\n\n`) + `${instruction ? `Extra instruction from the user: ${instruction}\n\n` : ''}${attempt > 1 ? `This is attempt ${attempt}: write a fresh version with different wording from earlier attempts, keeping all facts.\n\n` : ''}Write the complete minutes.`;
  const r = await aiJSON(aiSystemPrompt(m), user, MOM_AI_SCHEMA);
  if (r.nature) m.nature = r.nature;
  if (/^\d{4}-\d{2}-\d{2}$/.test(r.date)) { m.date = r.date; if (!m.circularDate || m.circularDate >= m.date) m.circularDate = addDays(m.date, -1); }
  if (r.time) m.time = r.time;
  if (r.venue) m.venue = r.venue;
  if (Array.isArray(r.agenda) && r.agenda.length) m.agenda = r.agenda.map(a => ({ title: a.title, discussion: (a.discussion || []).join('\n') }));
  if (Array.isArray(r.actions) && r.actions.length) m.actions = r.actions;
  m.circularCustom = false;
  return m;
}

/* Write (or rewrite) the discussion for one agenda item */
async function aiRegenerateItem(m, i, instruction) {
  const a = m.agenda[i];
  const others = m.agenda.map((x, k) => `${k + 1}. ${x.title}`).join('\n');
  const user = `Meeting: ${m.nature} on ${dmy(m.date)}.\nAll agenda items:\n${others}\n\nAgenda item to write: "${a.title}"\n${a.discussion.trim() ? `Current discussion (write a fresh version with different wording, keeping its facts):\n${a.discussion}` : 'There is no discussion yet — write suitable points.'}\n\n${m.raw ? `Original meeting description for context:\n<description>\n${m.raw}\n</description>\n\n` : ''}${instruction ? `Extra instruction from the user: ${instruction}\n\n` : ''}Return 1 to 3 discussion points for this agenda item only.`;
  const r = await aiJSON(aiSystemPrompt(m), user, ITEM_AI_SCHEMA);
  if (Array.isArray(r.discussion) && r.discussion.length) a.discussion = r.discussion.join('\n');
  return a;
}

/* ---------- OpenAI (ChatGPT) provider ---------- */
/* Seconds to wait before retrying a 429, from OpenAI's headers (falls back to 4s, 10s, 20s) */
function retryWait(res, attempt) {
  const ms = +res.headers.get('retry-after-ms'), s = +res.headers.get('retry-after');
  const reset = String(res.headers.get('x-ratelimit-reset-requests') || res.headers.get('x-ratelimit-reset-tokens') || '');
  const r = reset.match(/^(?:(\d+)m)?(?:([\d.]+)s)?(?:(\d+)ms)?$/);
  const fromReset = r && reset ? ((+r[1] || 0) * 60 + (+r[2] || 0) + (+r[3] || 0) / 1000) : 0;
  const w = ms ? ms / 1000 : s || fromReset || [4, 10, 20][attempt] || 20;
  return Math.min(Math.max(w, 1), 30);
}
async function openaiChat(body) {
  for (let attempt = 0; ; attempt++) {
    try { return await openaiChatOnce(body); }
    catch (e) {
      if (!e.retryAfter || attempt >= 3) throw e;
      if (typeof toast === 'function') toast(`ChatGPT is busy — retrying in ${Math.ceil(e.retryAfter)} s (try ${attempt + 2} of 4)…`);
      await new Promise(r => setTimeout(r, e.retryAfter * 1000));
    }
  }
}
async function openaiChatOnce(body) {
  if (location.protocol === 'file:') throw new Error('OpenAI keys need the portal opened through "Start Portal.bat" (http://localhost). Close this tab and double-click Start Portal.bat in the project folder.');
  let res;
  try {
    res = await fetch('/api/openai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(aiKey() ? { Authorization: 'Bearer ' + aiKey() } : {}), ...Auth.headers() },
      body: JSON.stringify({ ...(aiKey() ? { model: aiOpenAIModel() } : {}), ...body }),
    });
  } catch { throw new Error('No connection to the AI service — check your internet.'); }
  let data = null;
  try { data = await res.json(); } catch { /* non-JSON error body */ }
  if (!res.ok) {
    const err = (data && data.error) || {};
    if (err.code === 'portal_auth' || err.code === 'no_key') throw new Error(err.message || 'Please log in again.');
    if (res.status === 401) throw new Error(aiKey() ? 'Invalid OpenAI API key. Please check it in Settings → AI Assistant.' : 'The portal\'s ChatGPT key was rejected by OpenAI. Ask the administrator to update OPENAI_API_KEY.');
    if (res.status === 429 && (/insufficient_quota|billing/i.test((err.code || '') + ' ' + (err.type || '')) || /no credits|credits remaining|exceeded your current quota|billing/i.test(err.message || ''))) {
      const e = new Error((aiKey() ? 'Your OpenAI API key has no credits left' : 'The portal\'s ChatGPT key has no credits left') + ' — OpenAI will not answer until credits are added at platform.openai.com → Settings → Billing. Until then, type the event details by hand (the report text is still written automatically), or use an Anthropic (Claude) key in Settings → AI Assistant.');
      e.noCredit = true; throw e;
    }
    if (res.status === 429) {
      const daily = /per day|RPD/i.test(err.message || '');
      const e = new Error(daily ? 'Daily ChatGPT limit reached for this API key (' + (err.message || '').replace(/\s*Visit https?:\S+.*$/i, '').trim() + '). Try again tomorrow, or add billing at platform.openai.com to raise the limit.' : 'ChatGPT is still busy after several retries — please try again in a minute.' + (err.message ? ' (' + err.message.replace(/\s*Visit https?:\S+.*$/i, '').trim() + ')' : ''));
      if (!daily) e.retryAfter = retryWait(res, 0);
      throw e;
    }
    if (res.status === 502 || !data) throw new Error('No connection to OpenAI — check your internet, and keep the Start Portal window open.');
    if (res.status === 404 || err.code === 'model_not_found') throw new Error(`The model "${aiOpenAIModel()}" is not available for this key. Change the model in Settings → AI Assistant.`);
    throw new Error(`AI service error (${res.status}): ${err.message || 'please try again'}`);
  }
  return data;
}
async function openaiJSON(system, user, schema) {
  const data = await openaiChat({
    messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    response_format: { type: 'json_schema', json_schema: { name: 'mom_output', strict: true, schema } },
  });
  const choice = data.choices && data.choices[0];
  if (!choice) throw new Error('The AI returned an empty answer — please try again.');
  if (choice.message.refusal) throw new Error('The AI declined this request. Please rephrase the description.');
  if (choice.finish_reason === 'length') throw new Error('The response was too long — please shorten the description.');
  try { return JSON.parse(choice.message.content); } catch { throw new Error('The AI returned an unexpected answer — please try again.'); }
}

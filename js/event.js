/* ==========================================================
   Event Report generator — follows the department's SOP format:
   1 Event Report (details, write-up, photos)  2 Circular  3 Event Poster
   4 Feedback responses (optional images)  5 Feedback Summary  6 Attendance sheet
   Images are shrunk on upload and stored per event (evm_<id>), apart from
   the event list, so each cloud save stays small.
   ========================================================== */
const EVENT_TYPES = ['Skill Development Programme', 'Guest Lecture', 'Workshop', 'Seminar', 'Webinar', 'Conference', 'Symposium', 'Industrial Visit',
  'Value Added Course', 'Certificate Course', 'Add-on Course', 'Faculty Development Programme', 'Orientation Programme', 'Awareness Programme',
  'Extension Activity', 'Alumni Talk', 'Cultural Event', 'Competition', 'Other'];
const EV_RATINGS = ['Excellent', 'Very Good', 'Good', 'Satisfactory', 'Poor'];
const EV_RATING_ROWS = ['Relevance of the Topic', 'Quality of the Session', "Resource Person's Subject Knowledge", 'Communication & Interaction', 'Practical Examples & Learning Experience', 'Organization & Time Management'];
const EV_MAX_PHOTOS = 6, EV_MAX_FB = 6;
const EV_SIG4 = ['Event Co-ordinator', 'Associate Dean', 'Dean', 'Director-IQAC'];

/* ---------- helpers ---------- */
function evCtx() { const s = D().settings, c = state.evCtx || {}; return { school: c.school || s.school, department: c.department || s.department }; }
function evMediaKey(id) { return 'evm_' + id; }
function eventsFor(school, dept) { return D().events.filter(e => e.school === school.name && e.department === dept.name); }
function evCircularPrefix(dept) {
  if (/visual communication/i.test(dept)) return 'RGU VISCOM';
  return 'RGU ' + dept.replace(/^Department of\s+/i, '').split(/\s+/).filter(w => !/^(of|and|&|the)$/i.test(w)).map(w => w[0]).join('').toUpperCase();
}
function evNextCircular(dept) { return `${evCircularPrefix(dept)} ${String(D().events.filter(e => e.department === dept).length + 1).padStart(3, '0')}`; }
function evWeekday(iso) { const d = new Date(iso + 'T00:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { weekday: 'long' }); }
function evClass(e) { return D().classes.find(c => c.id === e.classId) || null; }
function evStats(e) {
  const c = evClass(e); if (!c) return { total: 0, present: 0, absent: 0, od: 0 };
  let a = 0, o = 0; c.students.forEach(s => { const v = e.attendance[s.reg]; if (v === 'A') a++; else if (v === 'OD') o++; });
  return { total: c.students.length, present: c.students.length - a - o, absent: a, od: o };
}
function evParticipants(e) { return String(e.participantsOverride || '').trim() || (evClass(e) ? String(evStats(e).present) : ''); }
function evList(items) { items = items.filter(Boolean); return items.length > 1 ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] : items[0] || ''; }
function evTopics(e) { return String(e.topics || '').split(/\n|;/).map(t => t.trim().replace(/[.]$/, '')).filter(Boolean); }
function lowerTopic(t) { return t.split(' ').map(w => /^[A-Z0-9&.'’-]{2,}$/.test(w) ? w : w.toLowerCase()).join(' '); }
function schoolOf(s) { return /^school of/i.test(s) ? s : 'School of ' + s; }
function evWhen(e) { return `${dmy(e.date)} (${evWeekday(e.date)}) from ${e.timeFrom} to ${e.timeTo}${e.venue ? ' at ' + e.venue : ''}`; }

function evBlank() {
  const c = evCtx(), d = today();
  return {
    id: null, school: c.school, department: c.department, type: 'Skill Development Programme', title: '', date: d, timeFrom: '09.30 a.m.', timeTo: '12.45 p.m.', venue: '',
    coordinator: '', guest: '', convenors: '', category: 'External', participantType: 'UG Students', participantsOverride: '', press: 'NIL', topics: '',
    report: '', reportCustom: false, circularNo: evNextCircular(c.department), circularDate: addDays(d, -1), circularText: '', circularCustom: false, contacts: '',
    classId: '', attendance: {},
    fbSatisfaction: 'Excellent', fbSummary: '', fbSummaryCustom: false, overall: '4.8 / 5 (Excellent)', conclusion: '', conclusionCustom: false,
    ratings: EV_RATING_ROWS.map(r => [r, r.startsWith('Organization') ? 'Very Good' : 'Excellent']),
    poster: '', photos: [], fbImages: [],
  };
}

/* ---------- text written from the details (used until the user edits it, or the AI writes it) ---------- */
function evAutoReport(e) {
  const t = evTopics(e).map(lowerTopic), n = evParticipants(e);
  return `The ${schoolOf(e.school)} organized a ${e.type} titled “${e.title || '…'}” on ${evWhen(e)}.`
    + (e.guest ? ` The resource person for the session was ${e.guest}.` : '')
    + (t.length ? ` The resource person enlightened the students on ${evList(t)}, offering practical insights into the subject.` : '')
    + (n ? ` A total of ${n} ${e.participantType || 'students'} of the department benefited from the session.` : '')
    + (e.convenors ? ` The event was conducted under the guidance of ${e.convenors}` : ' The event was conducted successfully')
    + (e.coordinator ? `, and was coordinated by ${e.coordinator}.` : '.');
}
function evAutoCircular(e) {
  const c = evClass(e), t = evTopics(e).map(lowerTopic);
  return `The ${e.department} in ${schoolOf(e.school)} shall be organizing a ${e.type} titled “${e.title || '…'}” on ${evWhen(e)}.`
    + (e.guest ? ` The resource person for the session will be ${e.guest}.` : '')
    + (c ? ` This session is planned for the ${c.name} students, a total of ${c.students.length}.` : e.participantType ? ` This session is planned for ${e.participantType}.` : '')
    + (t.length ? ` The session will cover ${evList(t)}.` : '');
}
function evAutoSummary(e) {
  const t = evTopics(e).map(lowerTopic);
  return [
    'The programme received an excellent response from the participants, with students expressing high levels of satisfaction with the overall learning experience.',
    `Students appreciated the session on ${e.title || 'the topic'}, stating that it provided valuable insights${t.length ? ' into ' + evList(t) : ' into the subject'}.`,
    'The resource person was highly appreciated for delivering the concepts in an engaging, practical and easy-to-understand manner using real-world examples.',
    t.length ? `Participants gained a better understanding of ${evList(t)}.` : 'Participants gained practical knowledge that they can apply in their academic work and careers.',
    'The overall organization, session management and learning environment were rated highly by the participants.',
    'Most students expressed interest in attending advanced sessions on related topics in future.',
  ].join('\n');
}
function evAutoConclusion(e) {
  const n = evParticipants(e), t = evTopics(e).map(lowerTopic);
  return `The ${e.type} on “${e.title || '…'}” was highly successful, with active participation from ${n ? 'all ' + n + ' students' : 'the students'}. The programme effectively enhanced students' understanding of ${t.length ? evList(t) : 'the subject'}. The positive feedback reflects the relevance of the topic, the expertise of the resource person and the overall quality of the programme.`;
}
const EV_TXT = { report: ['report', 'reportCustom'], circular: ['circularText', 'circularCustom'], summary: ['fbSummary', 'fbSummaryCustom'], conclusion: ['conclusion', 'conclusionCustom'] };
const evT = {
  report: e => e.reportCustom ? e.report : evAutoReport(e),
  circular: e => e.circularCustom ? e.circularText : evAutoCircular(e),
  summary: e => e.fbSummaryCustom ? e.fbSummary : evAutoSummary(e),
  conclusion: e => e.conclusionCustom ? e.conclusion : evAutoConclusion(e),
};

/* ---------- the document (preview, print and Word) ---------- */
const EV_DOC_CSS = `
.ev-page{font-family:Cambria,"Times New Roman",serif;font-size:11.5pt;line-height:1.45;color:#000;border:3px double #000;padding:16px 20px 20px;box-sizing:border-box;background:#fff}
.ev-page .lh{text-align:center;margin:0 0 6px}
.ev-page .lh img{width:62%;max-width:430px;height:auto}
.ev-page .lh-text{font-weight:bold;font-size:14pt}
.ev-page h2{text-align:center;font-size:12pt;margin:1px 0;font-weight:bold}
.ev-page h3{text-align:center;font-size:12.5pt;margin:6px 0 10px;font-weight:bold}
.ev-page h3.u{text-decoration:underline}
.ev-page table{border-collapse:collapse}
.ev-page table.kv{width:100%;margin-top:6px}
.ev-page table.kv td{border:1px solid #000;padding:5px 7px;vertical-align:top}
.ev-page table.kv td.k{width:34%}
.ev-page table.kv td.c{width:3%;text-align:center}
.ev-page p.j{text-align:justify;text-indent:40px;margin:6px 0 10px}
.ev-page table.ph{width:100%;margin-top:8px}
.ev-page table.ph td{border:1px solid #000;padding:6px;text-align:center;width:50%}
.ev-page table.ph img{width:100%;height:58mm;object-fit:cover;display:block}
.ev-page table.meta{width:100%;font-weight:bold;margin:14px 0 22px}
.ev-page table.meta td{padding:3px 0}
.ev-page p.circ{text-align:justify;line-height:2;text-indent:40px;margin:0}
.ev-page table.sig{width:100%;margin-top:60px;font-weight:bold}
.ev-page .poster{text-align:center}
.ev-page .poster img{max-width:100%;max-height:205mm}
.ev-page .full{text-align:center}
.ev-page .full img{max-width:100%;max-height:225mm}
.ev-page table.grid{width:100%;font-size:10pt}
.ev-page table.grid th,.ev-page table.grid td{border:1px solid #000;padding:3px 6px;text-align:left}
.ev-page table.rt{min-width:62%}
.ev-page table.rt td,.ev-page table.rt th{border:1px solid #000;padding:4px 10px}
.ev-page ul{margin:4px 0 8px 22px;padding:0}
.ev-page li{margin:3px 0}
.ev-page p.b{font-weight:bold;margin:10px 0 4px}
`;
function evLH() {
  const src = letterheadSrc(), s = D().settings;
  return src ? `<div class="lh"><img src="${src}" width="430" alt="Letterhead"></div>` : `<div class="lh"><div class="lh-text">${esc(s.institution)}</div></div>`;
}
function evSig(labels) {
  return `<table class="sig"><tr>${labels.map((l, i) => `<td style="text-align:${i === 0 ? 'left' : i === labels.length - 1 ? 'right' : 'center'}">${esc(l)}</td>`).join('')}</tr></table>`;
}
function evDocHTML(e) {
  const pages = [];
  /* 1. Event report */
  const rows = [['Event Type', e.type], ['Event Title', e.title], ['Date, Time and Venue', `${dmy(e.date)} (${evWeekday(e.date)}) / ${e.timeFrom} to ${e.timeTo}${e.venue ? ' / ' + e.venue : ''}`],
    ['Co-ordinator Name & Designation', e.coordinator], ['Guest Name & Designation', e.guest], ['Category of Participants', e.category], ['Type of participants', e.participantType],
    ['Total Number of Participants', evParticipants(e)], ['Link for Press or social media coverage (if any)', e.press || 'NIL']];
  let grid = '';
  for (let i = 0; i < e.photos.length; i += 2) grid += `<tr>${[e.photos[i], e.photos[i + 1]].map(p => `<td>${p ? `<img src="${p}" width="300" height="215" alt="">` : ''}</td>`).join('')}</tr>`;
  pages.push(`<div class="ev-page">${evLH()}<h2>${esc(schoolOf(e.school).replace(/^school of/i, 'SCHOOL OF'))}</h2><h2>${esc(e.department.replace(/^department of/i, 'DEPARTMENT OF'))}</h2><h2>EVENT REPORT</h2>
    <table class="kv">${rows.map(([k, v]) => `<tr><td class="k">${k}</td><td class="c">:</td><td>${esc(v || '')}</td></tr>`).join('')}</table>
    <p class="j">${esc(evT.report(e))}</p>${grid ? `<table class="ph">${grid}</table>` : ''}</div>`);
  /* 2. Circular */
  const contacts = String(e.contacts || '').split('\n').map(x => x.trim()).filter(Boolean);
  pages.push(`<div class="ev-page">${evLH()}<h3>CIRCULAR</h3>
    <table class="meta"><tr><td>Department Circular Number: ${esc(e.circularNo)}</td><td style="text-align:right">Date: ${dmy(e.circularDate)}</td></tr></table>
    <p class="circ">${esc(evT.circular(e))}</p>
    ${contacts.length ? `<p style="margin:26px 0 6px">For Further Details, Contact:</p>${contacts.map(c => `<p style="margin:4px 0 4px 50px">${esc(c)}</p>`).join('')}` : ''}
    ${evSig(['HoD', 'Dean'])}</div>`);
  /* 3. Poster */
  if (e.poster) pages.push(`<div class="ev-page"><h3 class="u">Event Poster</h3><div class="poster"><img src="${e.poster}" width="520" alt="Event poster"></div>${evSig(EV_SIG4)}</div>`);
  /* 4. Feedback responses */
  e.fbImages.forEach((p, i) => pages.push(`<div class="ev-page"><h3 class="u">Feedback Responses${e.fbImages.length > 1 ? ` (${i + 1} of ${e.fbImages.length})` : ''}</h3><div class="full"><img src="${p}" width="600" alt=""></div>${i === e.fbImages.length - 1 ? evSig(EV_SIG4) : ''}</div>`));
  /* 5. Feedback summary */
  pages.push(`<div class="ev-page"><h3>${esc(e.type)} – Feedback Summary</h3>
    <ul><li><b>Total Students Attended:</b> ${esc(evParticipants(e))}</li><li><b>Feedback Considered:</b> Overall feedback collected from participants</li><li><b>Overall Satisfaction:</b> ${esc(e.fbSatisfaction)}</li></ul>
    <p class="b">Summary</p><ul>${evT.summary(e).split('\n').map(x => x.trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
    <p class="b">Overall Rating</p>
    <table class="rt"><tr><th>Parameter</th><th>Summary</th></tr>${e.ratings.filter(r => r[0].trim()).map(([p, v]) => `<tr><td>${esc(p)}</td><td style="text-align:center">${esc(v)}</td></tr>`).join('')}
      <tr><td style="text-align:center">Overall Programme Experience</td><td style="text-align:center"><b>${esc(e.overall)}</b></td></tr></table>
    <p class="b">Conclusion</p><p class="j">${esc(evT.conclusion(e))}</p>${evSig(EV_SIG4)}</div>`);
  /* 6. Attendance */
  const c = evClass(e);
  if (c) {
    const st = evStats(e);
    pages.push(`<div class="ev-page">${evLH()}
      <table class="meta" style="margin:10px 0 6px"><tr><td>Name of the Department: ${esc(e.department.replace(/^Department of\s+/i, ''))}</td><td style="text-align:right">Date: ${dmy(e.date)}</td></tr>
        <tr><td>Name of the Event: ${esc(e.title || e.type)}</td><td style="text-align:right">Venue: ${esc(e.venue)}</td></tr></table>
      <table class="grid"><tr><th style="width:7%">S.No</th><th style="width:18%">Register Number</th><th>Name of the Students</th><th style="width:20%">Department</th><th style="width:17%">Signature</th></tr>
        ${c.students.map((s, i) => { const v = e.attendance[s.reg]; return `<tr><td>${i + 1}</td><td>${esc(s.reg)}</td><td>${esc(s.name)}</td><td>${esc(s.dept)}</td><td style="font-weight:bold">${v === 'A' ? 'ABSENT' : v === 'OD' ? 'OD' : ''}</td></tr>`; }).join('')}</table>
      <p style="margin:6px 0 0;font-size:10pt">Present: ${st.present} &nbsp;·&nbsp; Absent: ${st.absent} &nbsp;·&nbsp; OD: ${st.od} &nbsp;·&nbsp; Total: ${st.total}</p>
      ${evSig(['Event Co-ordinator', 'HoD', 'Dean', 'IQAC'])}</div>`);
  }
  return pages.join('');
}
function evFileName(e) { return `Event_Report_${slug(e.title || e.type)}_${dmy(e.date).replace(/\./g, '-')}`; }
function evPrint(e) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(evFileName(e))}</title><style>@page{size:A4;margin:10mm}body{margin:0}${EV_DOC_CSS}.ev-page{min-height:275mm;page-break-after:always}.ev-page:last-child{page-break-after:auto}</style></head><body>${evDocHTML(e)}</body></html>`);
  d.close();
  const imgs = [...d.images].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })).filter(Boolean);
  Promise.all(imgs).then(() => setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 250));
}
/* Word: an MHTML .doc with every image as its own part (Word does not show data: images) */
function evWordBlob(e) {
  let html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${esc(e.title)}</title><style>@page{size:21cm 29.7cm;margin:1.5cm}${EV_DOC_CSS}.ev-page{page-break-after:always}</style></head><body>${evDocHTML(e)}</body></html>`;
  const parts = [];
  html = html.replace(/src="data:([^;"]+);base64,([^"]+)"/g, (m, mime, b64) => {
    const loc = `file:///C:/event/img${parts.length + 1}.${/png/.test(mime) ? 'png' : 'jpg'}`;
    parts.push({ mime, b64, loc }); return `src="${loc}"`;
  });
  const wrap = s => s.replace(/.{76}/g, '$&\r\n');
  const B = '----=_NextPart_Event_' + Date.now();
  const out = ['MIME-Version: 1.0', `Content-Type: multipart/related; boundary="${B}"; type="text/html"`, '',
    `--${B}`, 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: base64', 'Content-Location: file:///C:/event/report.htm', '', wrap(btoa(unescape(encodeURIComponent(html)))), ''];
  parts.forEach(p => out.push(`--${B}`, `Content-Type: ${p.mime}`, 'Content-Transfer-Encoding: base64', `Content-Location: ${p.loc}`, '', wrap(p.b64), ''));
  out.push(`--${B}--`, '');
  return new Blob([out.join('\r\n')], { type: 'application/msword' });
}
function evWord(e) { downloadBlob(evWordBlob(e), evFileName(e) + '.doc'); toast('Word document downloaded'); }

/* ---------- images: shrink before storing ---------- */
function evCompress(file, max = 1400, q = 0.72) {
  return new Promise((res, rej) => {
    if (!/^image\//.test(file.type)) return rej(new Error(`“${file.name}” is not an image — use JPG or PNG.`));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(`Could not read “${file.name}” — use a JPG or PNG image.`)); };
    img.src = url;
  });
}

/* ---------- AI: read the poster, write the report text ---------- */
const EV_AI_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['type', 'title', 'date', 'timeFrom', 'timeTo', 'venue', 'guest', 'coordinator', 'convenors', 'participantType', 'topics', 'report', 'circular', 'summary', 'conclusion'],
  properties: {
    type: { type: 'string' }, title: { type: 'string' }, date: { type: 'string' }, timeFrom: { type: 'string' }, timeTo: { type: 'string' }, venue: { type: 'string' },
    guest: { type: 'string' }, coordinator: { type: 'string' }, convenors: { type: 'string' }, participantType: { type: 'string' },
    topics: { type: 'array', items: { type: 'string' } }, report: { type: 'string' }, circular: { type: 'string' },
    summary: { type: 'array', items: { type: 'string' } }, conclusion: { type: 'string' },
  },
};
function evAISystem(e) {
  return `You prepare official event documentation — the Event Report, the Circular and the Feedback Summary — for the ${e.department}, ${schoolOf(e.school)}, ${D().settings.institution}, in the format used by the institution's IQAC. Write formal Indian academic English.

Rules:
- If a poster image is given, read it carefully. Keep every fact exactly as printed or given: names with titles (Dr., Mr., Mrs.), designations, departments, colleges, cities, dates, times and venue. Never invent names, numbers, dates or organisations. Use "" for a field that is not given.
- "type": the event type (e.g. Skill Development Programme, Guest Lecture, Workshop, Seminar). Keep the current Event Type unless the poster clearly names a different kind of event.
- "date" as YYYY-MM-DD. "timeFrom" and "timeTo" like "09.30 a.m." and "12.45 p.m.". "venue" as printed, e.g. "G11 Classroom".
- "guest": the resource person with designation and institution, e.g. "Dr. P. Panbu Selvan, Department of Visual Communication and Electronic Media, PSG College of Arts and Science, Coimbatore".
- "convenors": the event convenors with designations, joined naturally, e.g. "Dr. Rajalakshmi V, Dean, and Dr. T.J. Raju, Associate Dean, School of Fashion Design, Media & Performing Arts". "coordinator": only if printed or already given.
- "participantType": e.g. "UG Students (III Year)"; keep the current value when the poster does not say.
- "topics": what the session covers (e.g. the poster's "What you will explore"), each 2 to 6 words.
- "report": one paragraph of 110 to 170 words in the past tense, following this model: "The School of … organized a Skill Development Programme titled “…” on 11.06.2026 (Thursday) from 09.30 a.m. to 12.45 p.m. at G11 Classroom. The resource person for the lecture was Dr. … . The resource person enlightened the students on … . The session offered practical insights into … . A total of 35 III Year UG students of the department benefited from the session. The event was conducted under the guidance of …, and was coordinated by … ." Use dd.mm.yyyy dates and exactly the participant count given.
- "circular": one paragraph in the future tense announcing the event: "The Department of … in School of … shall be organizing a … titled “…” on … (day) from … to … at … . The resource person for the session will be … . This session is planned for … students, a total of N. The session will cover … ."
- "summary": 6 or 7 feedback-summary points (full sentences) on how the participants received this particular session and what they learned.
- "conclusion": 2 or 3 sentences on the programme's success, mentioning the participant count.`;
}
async function evAI(el, withPoster) {
  const e = state.ev;
  if (!aiEnabled()) return toast('AI is off. Add an API key in Settings → AI Assistant, or fill the details by hand.', 'err');
  if (withPoster && !e.poster) return toast('Upload the poster first', 'err');
  const c = evClass(e), st = evStats(e);
  const facts = { eventType: e.type, title: e.title, date: e.date, timeFrom: e.timeFrom, timeTo: e.timeTo, venue: e.venue, guest: e.guest, coordinator: e.coordinator, convenors: e.convenors,
    participantType: e.participantType, topics: evTopics(e), className: c ? c.name : '', classStrength: c ? c.students.length : '', participantsPresent: evParticipants(e) };
  const text = `${withPoster ? 'The event poster is attached. ' : ''}Current details entered in the app (empty means not known yet):\n${JSON.stringify(facts, null, 1)}\n\n${withPoster ? 'Fill every field from the poster, keeping the current details where the poster does not give them.' : 'Keep these details and write fresh report, circular, summary and conclusion text.'}`;
  await momBusy(el, withPoster ? 'Reading poster…' : 'Writing…', async () => {
    let r;
    try { r = await aiJSON(evAISystem(e), withPoster ? [{ text }, { image: e.poster }] : text, EV_AI_SCHEMA); state.aiNoCredit = false; }
    catch (err) { if (err.noCredit) { state.aiNoCredit = err.message; setTimeout(() => evRefresh(true), 0); } throw err; }
    if (withPoster) {
      for (const k of ['type', 'title', 'timeFrom', 'timeTo', 'venue', 'guest', 'coordinator', 'convenors', 'participantType']) if (r[k] && r[k].trim()) e[k] = r[k].trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(r.date)) { e.date = r.date; if (!e.circularDate || e.circularDate >= e.date) e.circularDate = addDays(e.date, -1); }
      if (r.topics && r.topics.length) e.topics = r.topics.join('\n');
    }
    if (r.report) { e.report = r.report; e.reportCustom = true; }
    if (r.circular) { e.circularText = r.circular; e.circularCustom = true; }
    if (r.summary && r.summary.length) { e.fbSummary = r.summary.join('\n'); e.fbSummaryCustom = true; }
    if (r.conclusion) { e.conclusion = r.conclusion; e.conclusionCustom = true; }
    evRefresh(true);
    toast(withPoster ? 'Details filled from the poster — please check them before saving' : 'Report text rewritten — please review');
  });
}

/* ---------- editor page ---------- */
let evTimer;
function pageEvent() {
  if (!state.ev) state.ev = evBlank();
  const e = state.ev, back = (state.evCtx && state.evCtx.back) || '#/iqac/reports';
  return `<style>${EV_DOC_CSS}</style>
  ${pageHead('Event Report Generator', `<b>${esc(e.department)}</b> · ${esc(e.school)} · <a href="${back}">← Back to event reports</a>`,
    `<button class="btn" data-action="ev-new">${icon('plus')} New</button><button class="btn" data-action="ev-word">${icon('download')} Word</button><button class="btn" data-action="ev-print">${icon('printer')} Print / PDF</button><button class="btn primary" data-action="ev-save">${icon('check')} Save Event</button>`)}
  <div class="mom-layout"><div id="evForm">${evFormHTML()}</div>
    <div class="card mom-preview-card"><div class="card-head"><h3>Preview</h3><span class="muted small">${e.id ? 'Saved event · editing' : 'Unsaved draft'}</span></div><div id="evPreview" class="ev-doc">${evDocHTML(e)}</div></div></div>`;
}
function evField(k, label, type = 'text', extra = '') {
  return `<div class="field"><label>${label}</label><input class="mom-input" data-ev="${k}" type="${type}" value="${esc(state.ev[k] ?? '')}" ${extra}></div>`;
}
function evTextArea(k, label, rows) {
  const e = state.ev, [, c] = EV_TXT[k];
  return `<div class="field"><label>${label} ${e[c] ? `<a href="#" data-action="ev-auto" data-k="${k}" class="small" style="margin-left:6px">↺ Back to auto text</a>` : '<span class="badge b-green" style="margin-left:6px">auto</span>'}</label>
    <textarea class="mom-input" rows="${rows}" data-evt="${k}">${esc(evT[k](e))}</textarea></div>`;
}
function evThumbs(list, delAction) {
  return list.map((p, i) => `<div class="ev-thumb"><img src="${p}" alt=""><button class="act del" data-action="${delAction}" data-i="${i}" title="Remove">${icon('trash')}</button></div>`).join('');
}
function evFormHTML() {
  const e = state.ev, st = evStats(e), c = evClass(e), ai = aiEnabled();
  const myClasses = D().classes.filter(x => !x.dept || x.dept === e.department), classes = myClasses.length ? myClasses : D().classes;
  return `
  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>1. Event Poster</h3><span class="muted small">Upload the poster — the details fill automatically</span></div>
    <div class="ev-poster">${e.poster ? `<img src="${e.poster}" alt="Poster">` : `<div class="ev-ph">${icon('upload')}<span>No poster yet</span></div>`}
      <div><div class="btn-group"><label class="btn ${e.poster ? '' : 'primary'}" style="cursor:pointer">${icon('upload')} ${e.poster ? 'Change Poster' : 'Upload Poster'}<input type="file" accept="image/*" hidden data-change="ev-poster"></label>
        ${e.poster ? `${ai && !state.aiNoCredit ? `<button class="btn primary" data-action="ev-ai">${icon('sparkle')} Fill details from Poster</button>` : ''}<button class="btn" data-action="ev-poster-del">${icon('trash')} Remove</button>` : ''}</div>
        ${state.aiNoCredit ? `<div class="ev-warn">${icon('info')}<div><b>AI can't read the poster right now.</b> ${esc(typeof state.aiNoCredit === 'string' ? state.aiNoCredit : 'The AI key has no credits.')} Type the details below — the report, circular and feedback text are still written automatically. ${aiProvider() === 'gemini' ? '' : 'A free <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Google Gemini key</a> in <a href="#/settings">Settings → AI Assistant</a> also works. '}<a href="#" data-action="ev-ai-retry">Try again</a></div></div>` : ''}<p class="small muted" style="margin:10px 0 0;${state.aiNoCredit ? 'display:none' : ''}">${ai ?`${esc(aiProviderLabel())} reads the poster and fills the event details, circular, report and feedback summary. Check them before saving.` : `AI is off — type the details below and the report text is written for you. <a href="#/settings">Add an API key</a> to read posters automatically.`}</p></div></div></div>

  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>2. Event Details</h3><span class="muted small">Changes update the preview instantly</span></div>
    <div class="form-grid">
      <div class="field"><label>Event Type</label><select class="mom-input" data-ev="type">${options(EVENT_TYPES.includes(e.type) ? EVENT_TYPES : [e.type, ...EVENT_TYPES], e.type)}</select></div>
      ${evField('title', 'Event Title', 'text', 'placeholder="Story, Screenplay, Direction & Aesthetics of Film Making"')}
      ${evField('date', 'Date', 'date')}
      ${evField('venue', 'Venue', 'text', 'placeholder="G11 Classroom"')}
      ${evField('timeFrom', 'From', 'text', 'placeholder="09.30 a.m."')}
      ${evField('timeTo', 'To', 'text', 'placeholder="12.45 p.m."')}
      ${evField('coordinator', 'Co-ordinator Name & Designation', 'text', 'placeholder="Mr. S. Saravanan, Assistant Professor"')}
      ${evField('guest', 'Guest Name & Designation', 'text', 'placeholder="Dr. …, Department of …, College, City"')}
      <div class="field"><label>Category of Participants</label><select class="mom-input" data-ev="category">${options(['Internal', 'External'], e.category)}</select></div>
      ${evField('participantType', 'Type of participants', 'text', 'placeholder="UG Students (III Year)"')}
      ${evField('participantsOverride', 'Total Number of Participants', 'text', `placeholder="${c ? 'Auto: ' + st.present + ' present' : 'e.g. 40'}"`)}
      ${evField('press', 'Press / social media link', 'text', 'placeholder="NIL"')}
    </div>
    ${evField('convenors', 'Event convenors (“under the guidance of”)', 'text', 'placeholder="Dr. Rajalakshmi V, Dean, and Dr. T.J. Raju, Associate Dean, School of …"')}
    <div class="field"><label>Topics covered (one per line)</label><textarea class="mom-input" rows="3" data-ev="topics" placeholder="The power of story&#10;Screenplay essentials">${esc(e.topics)}</textarea></div>
  </div>

  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>3. Event Photos</h3><span class="muted small">${e.photos.length} of ${EV_MAX_PHOTOS} · printed 2 per row</span></div>
    <div class="ev-thumbs">${evThumbs(e.photos, 'ev-photo-del')}${e.photos.length < EV_MAX_PHOTOS ? `<label class="ev-thumb ev-add">${icon('plus')}<span>Add photos</span><input type="file" accept="image/*" multiple hidden data-change="ev-photos"></label>` : ''}</div></div>

  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>4. Attendance</h3>${c ? `<span class="small"><span class="badge b-green">Present ${st.present}</span> <span class="badge b-red">Absent ${st.absent}</span> <span class="badge b-amber">OD ${st.od}</span> <span class="muted">of ${st.total}</span></span>` : ''}</div>
    <div class="form-grid" style="align-items:end"><div class="field"><label>Class</label><select class="mom-input" data-change="ev-class"><option value="">— Select class —</option>${classes.map(x => `<option value="${x.id}" ${x.id === e.classId ? 'selected' : ''}>${esc(x.name)} (${x.students.length})</option>`).join('')}</select></div>
      <div class="field">${c ? `<button class="btn" data-action="ev-all-present">${icon('check')} Mark all Present</button>` : `<a class="small" href="#/settings">Add / edit classes in Settings → Classes &amp; Students</a>`}</div></div>
    ${c ? `<div class="ev-att">${c.students.map((s, i) => { const v = e.attendance[s.reg] || 'P'; return `<div class="ev-arow ${v !== 'P' ? 'off' : ''}"><span class="mom-n">${i + 1}</span><span class="ev-reg">${esc(s.reg)}</span><span class="ev-nm">${esc(s.name)}<small>${esc(s.dept)}</small></span><span class="ev-seg">${['P', 'A', 'OD'].map(o => `<button class="${v === o ? 'on ' + o : ''}" data-action="ev-att" data-reg="${esc(s.reg)}" data-v="${o}">${o === 'P' ? 'Present' : o === 'A' ? 'Absent' : 'OD'}</button>`).join('')}</span></div>`; }).join('')}</div>`
    : '<p class="muted small" style="margin:0">Select a class to list its students. Everyone starts as Present — mark only the absentees and OD.</p>'}
  </div>

  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>5. Circular</h3></div>
    <div class="form-grid">${evField('circularNo', 'Department Circular Number')}${evField('circularDate', 'Circular Date', 'date')}</div>
    ${evTextArea('circular', 'Circular text', 5)}
    <div class="field"><label>For further details, contact (one per line)</label><textarea class="mom-input" rows="2" data-ev="contacts" placeholder="Mr. S. Saravanan, Assistant Professor, +91 …">${esc(e.contacts)}</textarea></div></div>

  <div class="card"><div class="card-head"><h3>6. Report Write-up &amp; Feedback</h3>${ai ? `<button class="btn sm" data-action="ev-ai-text">${icon('sparkle')} Rewrite text with AI</button>` : ''}</div>
    ${evTextArea('report', 'Event report paragraph', 7)}
    <div class="mom-sec"><span>Feedback Summary</span></div>
    <div class="form-grid"><div class="field"><label>Overall Satisfaction</label><select class="mom-input" data-ev="fbSatisfaction">${options(EV_RATINGS, e.fbSatisfaction)}</select></div>${evField('overall', 'Overall Programme Experience')}</div>
    ${evTextArea('summary', 'Summary points (one per line)', 7)}
    <div class="field"><label>Overall Rating</label>${e.ratings.map(([p, v], i) => `<div class="ev-rate"><input class="mom-input" data-ev-rate="${i}" data-k="0" value="${esc(p)}"><select class="mom-input" data-ev-rate="${i}" data-k="1">${options(EV_RATINGS, v)}</select></div>`).join('')}</div>
    ${evTextArea('conclusion', 'Conclusion', 4)}
    <div class="mom-sec"><span>Feedback form responses (optional)</span>${e.fbImages.length < EV_MAX_FB ? `<label class="btn sm" style="cursor:pointer">${icon('upload')} Add images<input type="file" accept="image/*" multiple hidden data-change="ev-fb"></label>` : ''}</div>
    <div class="ev-thumbs">${evThumbs(e.fbImages, 'ev-fb-del') || '<p class="muted small" style="margin:0;grid-column:1/-1">Screenshots of the feedback form responses — each one prints on its own page.</p>'}</div>
  </div>`;
}
/* form=true re-draws the editor (after clicks); otherwise only the preview and the auto texts */
function evRefresh(form = false) {
  if (form && $('#evForm')) { $('#evForm').innerHTML = evFormHTML(); }
  else $$('#evForm textarea[data-evt]').forEach(t => { if (!state.ev[EV_TXT[t.dataset.evt][1]] && t !== document.activeElement) t.value = evT[t.dataset.evt](state.ev); });
  if ($('#evPreview')) $('#evPreview').innerHTML = evDocHTML(state.ev);
}
document.addEventListener('input', ev => {
  const t = ev.target, e = state.ev;
  if (!e || !t.closest || !t.closest('#evForm')) return;
  if (t.dataset.ev) {
    e[t.dataset.ev] = t.value;
    if (t.dataset.ev === 'date' && e.date && (!e.circularDate || e.circularDate >= e.date)) { e.circularDate = addDays(e.date, -1); const cd = $('[data-ev="circularDate"]'); if (cd) cd.value = e.circularDate; }
  } else if (t.dataset.evt) { const [f, c] = EV_TXT[t.dataset.evt]; e[f] = t.value; e[c] = true; }
  else if (t.dataset.evRate !== undefined) e.ratings[+t.dataset.evRate][+t.dataset.k] = t.value;
  else return;
  clearTimeout(evTimer); evTimer = setTimeout(() => evRefresh(false), 300);
});
document.addEventListener('change', async ev => {
  const t = ev.target, k = t.dataset && t.dataset.change;
  if (!k) return;
  if (k === 'cls-pick') { state.clsId = t.value; rerender(); return; }
  const e = state.ev; if (!e) return;
  if (k === 'ev-class') {
    e.classId = t.value; e.attendance = {};
    const c = evClass(e); if (c && c.year && /^UG Students$/i.test(e.participantType.trim())) e.participantType = `UG Students (${c.year})`;
    evRefresh(true);
  } else if (k === 'ev-poster' && t.files[0]) {
    try { e.poster = await evCompress(t.files[0], 1600, 0.8); evRefresh(true); } catch (err) { toast(err.message, 'err'); }
    t.value = '';
    if (e.poster && aiEnabled() && !state.aiNoCredit) { const b = $('[data-action="ev-ai"]'); if (b) evAI(b, true); }
    else if (e.poster && !aiEnabled()) toast('Poster added — type the event details below (AI is off)');
  } else if (k === 'ev-photos' || k === 'ev-fb') {
    const list = k === 'ev-photos' ? e.photos : e.fbImages, max = k === 'ev-photos' ? EV_MAX_PHOTOS : EV_MAX_FB, files = [...t.files];
    const room = Math.max(0, max - list.length);
    for (const f of files.slice(0, room)) { try { list.push(await evCompress(f, k === 'ev-photos' ? 1280 : 1400, k === 'ev-photos' ? 0.7 : 0.75)); } catch (err) { toast(err.message, 'err'); } }
    if (files.length > room) toast(`Only ${max} images fit — ${files.length - room} extra skipped`, 'err');
    t.value = ''; evRefresh(true);
  }
});

/* ---------- save / open / list ---------- */
function evSave() {
  const e = state.ev;
  if (!e.title.trim()) return toast('Enter the event title (or fill it from the poster)', 'err');
  const { poster, photos, fbImages, ...meta } = JSON.parse(JSON.stringify(e));
  meta.updated = today();
  if (!meta.id) meta.id = Store.uid('ev');
  const i = D().events.findIndex(x => x.id === meta.id);
  if (i >= 0) D().events[i] = meta; else { D().events.unshift(meta); notify(`Event report added: ${meta.title}`, '#/iqac/reports'); }
  D()[evMediaKey(meta.id)] = { poster, photos, fbImages };
  e.id = meta.id;
  if (Store.save()) { rerender(); renderNotifs(); toast('Event report saved'); }
}
function evLoad(id) {
  const meta = D().events.find(x => x.id === id); if (!meta) return null;
  const media = D()[evMediaKey(id)] || {};
  return { ...evBlank(), ...JSON.parse(JSON.stringify(meta)), poster: media.poster || '', photos: [...(media.photos || [])], fbImages: [...(media.fbImages || [])] };
}
function evCtxFor(e) {
  const s = D().settings, sc = s.schools.find(q => q.name === e.school), dp = sc && sc.departments.find(q => q.name === e.department);
  return { school: e.school, department: e.department, back: sc && dp ? `#/iqac/reports/${sc.id}/${dp.id}/event` : '#/iqac/reports' };
}
function evListHTML(school, dept, head, can) {
  const list = eventsFor(school, dept);
  const btn = can ? `<button class="btn primary" data-action="ev-create" data-s="${school.id}" data-d="${dept.id}">${icon('plus')} New Event Report</button>` : '';
  return `${head}<div class="card"><div class="card-head"><h3>${list.length} event report${list.length === 1 ? '' : 's'}</h3>${btn}</div>
  ${list.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Event</th><th>Type</th><th>Date</th><th>Resource Person</th><th>Participants</th><th></th></tr></thead><tbody>
    ${list.map(x => `<tr><td><div class="title-cell" data-action="ev-open" data-id="${x.id}" style="cursor:pointer">${icon('calendar')} ${esc(x.title)}</div></td><td>${esc(x.type)}</td><td>${esc(dmy(x.date))}</td><td class="small">${esc((x.guest || '—').split(',')[0])}</td><td>${esc(evParticipants(x) || '—')}</td>
      <td><div class="actions"><button class="act" title="Open / edit" data-action="ev-open" data-id="${x.id}">${icon('edit')}</button><button class="act" title="Word" data-action="ev-word-saved" data-id="${x.id}">${icon('download')}</button><button class="act" title="Print / PDF" data-action="ev-print-saved" data-id="${x.id}">${icon('printer')}</button>${can ? `<button class="act del" title="Delete" data-action="ev-del" data-id="${x.id}">${icon('trash')}</button>` : ''}</div></td></tr>`).join('')}
  </tbody></table></div>` : `<div class="empty">${icon('calendar')}<h3>No event reports yet for ${esc(dept.name)}</h3><p class="muted">Upload the event poster and the report, circular, feedback summary and attendance sheet are prepared in the SOP format.</p>${btn}</div>`}</div>`;
}

/* ---------- Settings: classes & students ---------- */
function classesCard() {
  const cls = D().classes, isNew = state.clsId === 'new' || !cls.length;
  const c = isNew ? { id: '', name: '', dept: D().settings.department, year: '', students: [] } : (cls.find(x => x.id === state.clsId) || cls[0]);
  const depts = allDepartmentNames(D().settings).filter(d => d !== 'IQAC Cell');
  return `<div class="card"><div class="card-head"><h3>${icon('users')} Classes &amp; Students</h3><span class="muted small">${cls.length} class(es) · used for event attendance</span></div>
    <div class="form-grid" style="align-items:end"><div class="field"><label>Class</label><select data-change="cls-pick">${cls.map(x => `<option value="${x.id}" ${!isNew && x.id === c.id ? 'selected' : ''}>${esc(x.name)} (${x.students.length})</option>`).join('')}<option value="new" ${isNew ? 'selected' : ''}>+ New class…</option></select></div>
      <div class="field"><label>Department</label><select id="clsDept">${options(depts.includes(c.dept) ? depts : [c.dept, ...depts], c.dept)}</select></div>
      <div class="field"><label>Class name</label><input id="clsName" value="${esc(c.name)}" placeholder="III Year – Visual Communication (2024 Batch)"></div>
      <div class="field"><label>Year</label><input id="clsYear" value="${esc(c.year || '')}" placeholder="III Year"></div></div>
    <div class="field"><label>Students — one per line: Register Number, Name, Department (copy &amp; paste from Excel works)</label><textarea id="clsText" rows="10" style="font-family:inherit" placeholder="24BVC001	AKSHAYA S NAIR	Visual Communication">${esc(studentsText(c.students))}</textarea></div>
    <div class="btn-group"><button class="btn primary" data-action="cls-save" data-id="${c.id}">${icon('check')} Save Class</button>${!isNew ? `<button class="btn danger" data-action="cls-del" data-id="${c.id}">${icon('trash')} Delete Class</button>` : ''}</div></div>`;
}

const EventActions = {
  'ev-new': () => { state.ev = evBlank(); rerender(); },
  'ev-save': () => evSave(),
  'ev-print': () => evPrint(state.ev),
  'ev-word': () => evWord(state.ev),
  'ev-ai': el => evAI(el, true),
  'ev-ai-text': el => evAI(el, false),
  'ev-ai-retry': () => { state.aiNoCredit = false; evRefresh(true); const b = $('[data-action="ev-ai"]'); if (b) evAI(b, true); },
  'ev-poster-del': () => { state.ev.poster = ''; evRefresh(true); },
  'ev-photo-del': el => { state.ev.photos.splice(+el.dataset.i, 1); evRefresh(true); },
  'ev-fb-del': el => { state.ev.fbImages.splice(+el.dataset.i, 1); evRefresh(true); },
  'ev-att': el => { const a = state.ev.attendance; if (el.dataset.v === 'P') delete a[el.dataset.reg]; else a[el.dataset.reg] = el.dataset.v; evRefresh(true); },
  'ev-all-present': () => { state.ev.attendance = {}; evRefresh(true); },
  'ev-auto': el => { state.ev[EV_TXT[el.dataset.k][1]] = false; evRefresh(true); },
  'ev-create': el => {
    const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (!school || !dept) return;
    state.evCtx = { school: school.name, department: dept.name, back: `#/iqac/reports/${school.id}/${dept.id}/event` };
    state.ev = evBlank(); location.hash = '#/event';
  },
  'ev-open': el => { const e = evLoad(el.dataset.id); if (!e) return; state.evCtx = evCtxFor(e); state.ev = e; location.hash = '#/event'; },
  'ev-print-saved': el => { const e = evLoad(el.dataset.id); if (e) evPrint(e); },
  'ev-word-saved': el => { const e = evLoad(el.dataset.id); if (e) evWord(e); },
  'ev-del': el => {
    const x = D().events.find(r => r.id === el.dataset.id); if (!x) return;
    confirmDialog(`Delete the event report “${esc(x.title)}”? This cannot be undone.`, () => {
      D().events = D().events.filter(r => r.id !== x.id); D()[evMediaKey(x.id)] = null;
      if (state.ev && state.ev.id === x.id) state.ev = null;
      Store.save(); rerender(); toast('Event report deleted');
    });
  },
  'cls-save': el => {
    const name = $('#clsName').value.trim(), students = parseStudents($('#clsText').value);
    if (!name) return toast('Enter the class name', 'err');
    if (!students.length) return toast('Add the students — Register Number and Name on each line', 'err');
    const dupe = students.find((s, i) => students.findIndex(o => o.reg.toLowerCase() === s.reg.toLowerCase()) !== i);
    if (dupe) return toast(`Register number ${dupe.reg} is listed twice`, 'err');
    let c = D().classes.find(x => x.id === el.dataset.id);
    if (!c) { c = { id: Store.uid('cl') }; D().classes.push(c); }
    Object.assign(c, { name, dept: $('#clsDept').value, year: $('#clsYear').value.trim(), students });
    state.clsId = c.id; Store.save(); rerender(); toast(`${name}: ${students.length} students saved`);
  },
  'cls-del': el => {
    const c = D().classes.find(x => x.id === el.dataset.id); if (!c) return;
    confirmDialog(`Delete the class “${esc(c.name)}”? Saved event reports that use it will no longer show its attendance sheet.`, () => {
      D().classes = D().classes.filter(x => x.id !== c.id); state.clsId = null; Store.save(); rerender(); toast('Class deleted');
    });
  },
};

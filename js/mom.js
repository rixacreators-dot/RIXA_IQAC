/* ==========================================================
   Minutes of Meeting (MoM) Generator
   Paste a meeting description -> structured MoM in the
   institution's IQAC format (Circular, Attendance, Minutes,
   Signatories, Action Taken). Export to Word / Print-PDF.
   ========================================================== */
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const NAME_PREFIX = '(?:Dr|Mr|Mrs|Ms|Miss|Prof|Thiru|Tmt|Selvi)';
const MEMBER_RE = new RegExp(`^(?:\\d+[.)]?\\s*)?(${NAME_PREFIX}\\.?\\s*[A-Z].*)$`, 'i');
const DESIG_RE = /^(.+?)\s+((?:HOD|H\.O\.D\.?|Head|Dean|Principal|Registrar|Director|Vice[- ]Principal|(?:Assistant|Associate|Asst\.?|Assoc\.?)\s*Prof(?:essor)?\.?|Professor|Lecturer|Coordinator|Guest Faculty|Lab Assistant|Technician|Programmer|Office Assistant)\b.*)$/i;
const LIST_RE = /^(?:\d+[.)]|\d+\s+(?=[A-Za-z])|[•●▪◦*–-])\s*\S/;
const MOM_PLACEHOLDER = `Paste the meeting description here — the MoM is generated automatically. Example:

Department meeting will be held on 06.01.2026 at 2.00 PM in Room No: G17.
Agenda
1. Pongal Celebration
2. Internship
3. Project Review
Members
1. Dr. A. Kumar HOD
2. Ms. B. Priya Assistant Professor
Minutes
Pongal Celebration – Pongal celebration will be held on 09.01.2026.
Internship – Internship from 20.01.2026 to 05.02.2026 for III UG students.
Project Review – First review in the last week of January.`;

/* ---------- small helpers ---------- */
function dmy(isoStr) { if (!isoStr) return ''; const [y, m, d] = isoStr.split('-'); return `${d}.${m}.${y}`; }
function localISO(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function addDays(isoStr, n) { const d = new Date(isoStr + 'T00:00:00'); if (isNaN(d)) return ''; d.setDate(d.getDate() + n); return localISO(d); }
function toISO(d, m, y) { y = +y; if (y < 100) y += 2000; if (m < 1 || m > 12 || d < 1 || d > 31) return null; return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }
function boldMarks(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
/* School / department of the MoM being written (chosen in IQAC → Reports, else the portal default) */
function momCtx() { const s = D().settings, c = (typeof state !== 'undefined' && state.momCtx) || {}; return { school: c.school || s.school, department: c.department || s.department }; }
function deptMeetingName() { return `${momCtx().department.replace(/^Department of\s+/i, '')} Department Meeting`; }
function venuePhrase(v) { v = (v || '').trim(); if (!v) return ''; return /^[A-Z]{0,3}\s?-?\d{1,4}[A-Z]?$/i.test(v) ? `Room No: ${v}` : v; }
function circularAuto(m) {
  const v = venuePhrase(m.venue);
  return `${m.nature || 'Department Meeting'} will be held on **${dmy(m.date)}**${m.time ? ` at **${m.time}**` : ''}${v ? ` in ${v}` : ''}. All the faculty members are asked to attend the meeting.`;
}
function momBlank() {
  const ctx = momCtx();
  return { id: null, school: ctx.school, department: ctx.department, nature: deptMeetingName(), date: today(), time: '02.00 PM', venue: '', circularDate: addDays(today(), -1), circularText: '', circularCustom: false,
    agenda: [{ title: '', discussion: '' }], members: deptStaff(ctx.department), signatories: [...D().settings.signatories], actions: ['', '', ''], raw: '' };
}

function findDates(text) {
  const out = []; let m;
  let re = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\b/g;
  while ((m = re.exec(text))) { const v = toISO(+m[1], +m[2], m[3]); if (v) out.push({ iso: v, index: m.index }); }
  re = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,?\s+(\d{4})/gi;
  while ((m = re.exec(text))) { const v = toISO(+m[1], MONTHS[m[2].toLowerCase()], m[3]); if (v) out.push({ iso: v, index: m.index }); }
  re = /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/gi;
  while ((m = re.exec(text))) { const v = toISO(+m[2], MONTHS[m[1].toLowerCase()], m[3]); if (v) out.push({ iso: v, index: m.index }); }
  return out.sort((a, b) => a.index - b.index);
}
function findTime(text) {
  const lab = text.match(/\bTime\s*[:\-–]\s*/i);
  const scope = lab ? text.slice(lab.index) : text;
  let m = scope.match(/\b(\d{1,2})[.:](\d{2})\s*([ap])\.?\s?m\.?/i);
  if (m) return `${m[1].padStart(2, '0')}.${m[2]} ${m[3].toUpperCase()}M`;
  m = scope.match(/\b(\d{1,2})\s*([ap])\.?\s?m\b\.?/i);
  if (m) return `${m[1].padStart(2, '0')}.00 ${m[2].toUpperCase()}M`;
  return lab ? findTime(text.slice(0, lab.index)) : '';
}
function parseMember(body) {
  body = body.replace(/\s*\b(Signature|Present|Absent)\s*$/i, '').trim();
  let m = body.match(/^(.+?)\s*[(\[]\s*(.+?)\s*[)\]]$/) || body.match(/^(.+?)\s+[–—-]\s+(.+)$/) || body.match(DESIG_RE);
  return m ? { name: m[1].trim().replace(/,$/, ''), designation: m[2].trim() } : { name: body, designation: '' };
}
function splitInline(t) {
  const m = t.match(/^(.{2,80}?)\s+[–—-]\s+(.+)$/) || t.match(/^([^:]{2,80}?):\s+(.+)$/);
  return m && m[1].split(/\s+/).length <= 8 && m[2].split(/\s+/).length >= 4 ? { title: m[1].trim(), discussion: m[2].trim() } : { title: t, discussion: '' };
}
function cleanDiscussion(s) {
  s = s.replace(/\b(Agenda Details|Details of Discussion|Minutes of (?:the )?Meeting|Discussion)\b\s*[:\-]?/gi, ' ');
  s = s.replace(/^\s*[:\-–—|]+\s*/, '');
  const parts = s.split(/\s*[●•▪◦]\s*/).map(x => x.trim().replace(/^[-–—*]\s+/, '')).filter(x => x.length > 1);
  return parts.join('\n').trim();
}

/* ---------- the parser ---------- */
/* "1. Title" lines followed by "* point" bullets: numbered lines are the agenda,
   bullets are its discussion, and a numbered list after a line ending in ":" is a sub-list. */
function parseStructuredAgenda(raw) {
  const rows = raw.replace(/\r/g, '').replace(/\u00a0/g, ' ').split('\n');
  const NUM = /^(\s*)(\d+)[.)]\s+(\S.*)$/, BUL = /^\s*[•●▪◦*–-]\s+(\S.*)$/;
  let tops = 0, bullets = 0;
  rows.forEach(l => { const n = l.match(NUM); if (n && !n[1]) tops++; if (BUL.test(l)) bullets++; });
  if (tops < 2 || !bullets) return null;
  const clean = s => s.replace(/\*\*?([^*]+?)\*\*?/g, '$1').replace(/\*/g, '').replace(/\s+/g, ' ').trim();
  const items = []; let cur = null, lastTop = 0, sub = null;
  const flushSub = () => {
    if (!sub || !cur) { sub = null; return; }
    const parts = sub.items, lead = cur.points.pop() || '';
    const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
    cur.points.push(lead.replace(/:\s*$/, ': ') + list.replace(/\.$/, '') + '.');
    sub = null;
  };
  for (const line of rows) {
    if (!line.trim()) { flushSub(); continue; }
    if (/^\s*(action taken|hod\s+dean|members present)\b/i.test(line)) break;
    const n = line.match(NUM), b = line.match(BUL);
    const prev = cur && cur.points.length ? cur.points[cur.points.length - 1] : '';
    const nextTop = n && +n[2] === lastTop + 1;
    const inSub = sub && n && +n[2] === sub.items.length + 1, startSub = !sub && n && /:\s*$/.test(prev) && +n[2] === 1;
    const subItem = n && cur && (n[1] ? inSub || startSub || !nextTop : sub ? !nextTop && inSub : startSub);
    if (subItem) {                                        // sub-list item
      if (!sub) sub = { items: [] };
      sub.items.push(clean(n[3])); continue;
    }
    flushSub();
    if (n && (!n[1] || nextTop) && +n[2] !== lastTop || (n && !cur)) { cur = { title: clean(n[3]).replace(/[:.]$/, ''), points: [] }; items.push(cur); lastTop = +n[2]; continue; }
    if (!cur) continue;                                   // header lines before the first item
    const t = clean(b ? b[1] : n ? n[3] : line);
    if (t) cur.points.push(t);
  }
  flushSub();
  // Only when most items carry their own points (otherwise it is a plain agenda list)
  if (items.length < 2 || items.filter(i => i.points.length).length < Math.max(2, Math.ceil(items.length / 2))) return null;
  return items.map(it => ({ title: it.title, discussion: it.points.map(p => sentenceCase(p)).join('\n') }));
}

/* Action Taken drawn from the agenda when the description has none: the most action-like point of each item */
function deriveActions(agenda) {
  const ACT = /\b(must|should|need(?:s|ed)? to|to be|instructed|asked|requested|directed|decided|will|ensure|deadline|last date|submit|complete|finali[sz]e|prepare|initiate|conduct|organi[sz]e|maintain|update)\b/i;
  const out = [];
  agenda.filter(a => a.title.trim()).forEach(a => {
    const pts = (a.discussion || '').split('\n').map(s => s.trim()).filter(Boolean);
    let p = pts.find(s => ACT.test(s)) || pts[0];
    if (!p) return;
    p = p.replace(/\s+/g, ' ').replace(/\.$/, '');
    if (p.length > 170) p = p.slice(0, 167).replace(/\s+\S*$/, '') + '…';
    out.push(`${a.title}: ${p}.`);
  });
  return out.slice(0, 6);
}
/* Action Taken without AI: one point per agenda item (from its discussion, or a general follow-up line) */
function offlineActions(m) {
  const base = deriveActions(m.agenda), done = new Set(base.map(x => x.split(':')[0]));
  const extra = m.agenda.filter(a => a.title.trim() && !done.has(a.title)).map(a => `The HOD and faculty members to take the necessary follow-up action on “${a.title.trim()}” as discussed in the meeting.`);
  const out = [...base, ...extra].slice(0, 6); while (out.length < 3) out.push(''); return out;
}
function parseMoM(raw) {
  const text = raw.replace(/\r/g, '').replace(/\u00a0/g, ' ');
  const lines = text.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const r = momBlank();
  r.raw = raw; r.agenda = []; r.actions = [];
  const starts = []; let flat = '';
  lines.forEach(l => { starts.push(flat.length); flat += l + ' '; });

  /* nature of meeting */
  let m = flat.match(/Nature of (?:the )?Meeting\s*[:\-–]\s*(.+?)(?=\s+(?:Venue|Date|Time|Members)\b|\s*$)/i);
  if (m) r.nature = m[1].trim();
  else if ((m = flat.match(/(?:\b((?:[A-Z][A-Za-z&.]+\s+){0,2}[A-Z][A-Za-z&.]+)\s+)?\b(Department|IQAC|Staff|Faculty|BoS|Board of Studies|Committee|Advisory Board|Review|Alumni|Parent[- ]Teacher|Class Committee|Grievance)\s+[Mm]eeting\b/))) {
    const words = (m[1] || '').split(/\s+/).filter(Boolean);
    while (words.length && /^(Circular|Agenda|The|A|An|Next|This|Our|Regarding|Sub|Subject|Dear|All|Monthly|Weekly)$/i.test(words[0])) words.shift();
    const pre = words.length ? words.join(' ') + ' ' : '';
    const n = `${pre}${m[2]} Meeting`.replace(/\b\w/g, c => c.toUpperCase());
    r.nature = /^Department Meeting$/i.test(n) ? deptMeetingName() : n;
  }

  /* dates */
  const dates = findDates(flat);
  const after = (re) => { const x = re.exec(flat); if (!x) return null; const at = x.index + x[0].length; return dates.find(d => d.index >= at - 1 && d.index <= at + 3) || null; };
  const md = after(/\bDate\s*(?:of (?:the )?meeting)?\s*[:\-–]\s*/i) || after(/meeting[^.]{0,80}?(?:held|scheduled|conducted|convened)\s+on\s+/i) || after(/(?:held|scheduled|conducted|convened)\s+on\s+/i) || dates[0];
  if (md) r.date = md.iso;
  const loneIdx = lines.findIndex(l => /^(?:dated?\s*[:\-]?\s*)?\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/i.test(l));
  const lone = loneIdx >= 0 ? findDates(lines[loneIdx])[0] : null;
  r.circularDate = lone && lone.iso !== r.date && lone.iso <= r.date ? lone.iso : addDays(r.date, -1);

  /* time & venue */
  r.time = findTime(flat) || '';
  m = flat.match(/\bVenue\s*[:\-–]\s*(.+?)(?=\s+(?:Date|Time|Nature|Members)\b|[.;]\s|\s*$)/i)
    || flat.match(/\bRoom\s*No\.?\s*[:\-–]?\s*([A-Za-z]{0,3}\s?-?\d+[A-Za-z0-9-]*)/i)
    || flat.match(/\b(?:held|conducted|convened)\b[^.]*?\bin\s+(?:the\s+)?([A-Z][\w' -]{1,40}?(?:Hall|Room|Lab|Laboratory|Auditorium|Block|Studio|Theatre|Theater|Center|Centre|Cabin))\b/);
  if (!m) m = flat.match(/\bheld\s+on\s+.{0,40}?\bin\s+(?:the\s+)?([A-Z][\w'-]*(?:\s+[A-Z0-9][\w'-]*){0,3})/);
  if (m) r.venue = m[1].trim();

  /* members */
  const used = new Set();
  lines.forEach((l, i) => {
    const inl = l.match(/^(?:Members(?: Present)?|Attendees|Present|Participants)\s*[:\-–]\s*(.*[A-Za-z].*)$/i);
    if (inl && /[A-Za-z]{3}/.test(inl[1]) && !/^\d+$/.test(inl[1].trim())) {
      inl[1].split(/\s*[,;]\s*|\s+and\s+/i).filter(Boolean).forEach(x => r.members.push(parseMember(x)));
      used.add(i); return;
    }
    const mm = l.match(MEMBER_RE);
    if (mm && mm[1].split(' ').length <= 12) { r.members.push(parseMember(mm[1])); used.add(i); }
  });

  /* agenda */
  const listText = l => l.replace(/^(?:\d+[.)]?|[•●▪◦*–-])\s*/, '').trim();
  const actIdx = lines.findIndex(l => /^action taken\b/i.test(l));
  const structured = parseStructuredAgenda(raw);
  if (structured) r.agenda = structured; else {
  const ai = lines.findIndex(l => /^agenda\s*[:\-]?\s*$/i.test(l) || /^agenda\s*[:\-]\s*\S/i.test(l));
  let agendaEnd = -1;
  if (ai >= 0) {
    const inline = lines[ai].replace(/^agenda\s*[:\-]?\s*/i, '');
    if (inline) inline.split(/\s*[,;]\s*|\s+\d+[.)]\s+/).map(x => listText(x)).filter(Boolean).forEach(t => r.agenda.push(splitInline(t)));
    let j = ai + 1;
    for (; j < lines.length; j++) {
      if (used.has(j)) break;
      if (LIST_RE.test(lines[j])) { const t = listText(lines[j]); if (t) r.agenda.push(splitInline(t)); } else break;
    }
    agendaEnd = j - 1;
  } else {
    lines.forEach((l, i) => {
      if (used.has(i) || (actIdx >= 0 && i > actIdx)) return;
      if (LIST_RE.test(l)) { const t = listText(l); if (t && !/^\d+$/.test(t)) { r.agenda.push(splitInline(t)); agendaEnd = i; } }
    });
  }

  /* discussions: locate each agenda heading again after the agenda list */
  const lc = flat.toLowerCase();
  const searchFrom = agendaEnd >= 0 && agendaEnd + 1 < starts.length ? starts[agendaEnd + 1] : (agendaEnd >= 0 ? flat.length : 0);
  const tailRe = /\b(?:HOD\s+Dean\s+REGISTRAR|Action Taken\s*:?)/ig;
  tailRe.lastIndex = searchFrom;
  const tail = tailRe.exec(flat);
  const endIdx = tail ? tail.index : flat.length;
  let pos = searchFrom; const found = [];
  r.agenda.forEach((a, k) => {
    const t = a.title.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!t) return;
    const idx = lc.indexOf(t, pos);
    if (idx >= 0 && idx < endIdx) { found.push({ k, idx, end: idx + t.length }); pos = idx + t.length; }
  });
  found.forEach((f, n) => {
    const d = cleanDiscussion(flat.slice(f.end, n + 1 < found.length ? found[n + 1].idx : endIdx));
    if (d) r.agenda[f.k].discussion = r.agenda[f.k].discussion ? r.agenda[f.k].discussion + '\n' + d : d;
  });

  /* fallback: "Title: discussion" lines, or loose sentences */
  if (!r.agenda.length) {
    lines.forEach((l, i) => {
      if (used.has(i) || /^(circular|agenda|minutes|members|date|time|venue|nature)\b/i.test(l)) return;
      if (/held on|will be held|are asked to attend/i.test(l) && /meeting/i.test(l)) return;
      const s = splitInline(listText(l));
      if (s.discussion) r.agenda.push(s);
    });
    if (!r.agenda.length) {
      const pts = lines.filter((l, i) => !used.has(i) && !/meeting.*held on|are asked to attend/i.test(l)).map(listText).filter(Boolean);
      if (pts.length) r.agenda.push({ title: 'General Discussion', discussion: pts.join('\n') });
    }
  }
  }

  /* action taken */
  if (actIdx >= 0) {
    const inl = lines[actIdx].replace(/^action taken\s*[:\-]?\s*/i, '');
    if (inl && !/^\d+$/.test(inl)) r.actions.push(inl);
    for (let j = actIdx + 1; j < lines.length && LIST_RE.test(lines[j]); j++) { const t = listText(lines[j]); if (t && !/^\d+$/.test(t)) r.actions.push(t); }
  }
  r.agenda = normalizeAgenda(r.agenda);
  if (!r.actions.length) r.actions = deriveActions(r.agenda);
  while (r.actions.length < 3) r.actions.push('');
  if (!r.agenda.length) r.agenda.push({ title: '', discussion: '' });
  return r;
}

/* ---------- offline smart suggestions (used when AI is unavailable) ---------- */
const MOM_TOPICS = [
  [/\bleave\b/i, 'Leave Policy', [
    'Faculty members were informed about the leave procedure. Leave must be applied in advance and approved by the HOD.',
    'It was decided that leave requests should be submitted with proper reason and alternate class arrangements.',
    'The HOD reminded all staff to follow the university leave norms and maintain the leave register properly.']],
  [/\b(exam|examination|invigilat\w*|duty)\b/i, 'Examination Duty', [
    'Faculty members assigned to examination duty were instructed to report on time and follow the examination guidelines strictly.',
    'The examination schedule and duty allotment were discussed. All assigned staff must be available on the respective dates.',
    'It was informed that examination duties are mandatory and must be carried out without any change unless approved by the HOD.']],
  [/\binternship\b/i, 'Internship', [
    'The internship schedule and eligibility of students were discussed. Class advisors were asked to share the details with students.',
    'Students were encouraged to complete their internship and submit the internship report and certificate on time.']],
  [/\b(nptel|swayam|mooc|online course)/i, 'NPTEL / Online Courses', [
    'All students must enroll in NPTEL / online courses and appear for the examination. Faculty mentors will monitor the progress.',
    'Faculty members were requested to motivate students to complete online certification courses during the semester.']],
  [/\bproject\b/i, 'Project Review', [
    'The project review schedule was discussed. Students must present their progress before the review panel.',
    'Guides were instructed to monitor project progress regularly and ensure timely completion of each review.']],
  [/\battendance\b/i, 'Student Attendance', [
    'Class advisors were instructed to monitor student attendance regularly and inform parents of students with low attendance.',
    'It was decided that students with attendance below the required percentage will not be permitted for examinations.']],
  [/\b(placement|recruit\w*|campus drive|job fair)/i, 'Placement Activities', [
    'Upcoming placement activities were discussed. Students were advised to prepare their portfolios and resumes.',
    'Faculty members were asked to support students in placement training and portfolio preparation.']],
  [/\bmou\b/i, 'MoU Activities', [
    'The progress of MoU activities was reviewed. Joint programmes for students and staff will be planned under the MoU.',
    'It was decided to conduct activities under the signed MoUs and maintain proper documentation for NAAC.']],
  [/\b(conference|seminar|workshop|webinar|guest lecture|fdp|symposium)/i, null, [
    'The planning of the {t} was discussed. Faculty members were assigned responsibilities for its successful conduct.',
    'It was decided to finalise the dates, resource persons and budget for the {t} at the earliest.']],
  [/\b(publication|journal|article|paper|research)/i, 'Publications', [
    'Faculty members and students were encouraged to publish articles in reputed / UGC-CARE journals.',
    'The status of research publications was reviewed and staff were asked to share publication details for documentation.']],
  [/\b(syllabus|curriculum|bos|board of studies)/i, 'Curriculum / Syllabus', [
    'The syllabus coverage was reviewed. Faculty members were asked to complete the portions as per the academic schedule.',
    'Suggestions for curriculum revision were discussed for the next Board of Studies meeting.']],
  [/\b(time ?table|schedule)\b/i, 'Timetable', [
    'The timetable for the semester was discussed and faculty members were asked to follow it strictly.']],
  [/\b(pongal|diwali|onam|christmas|celebration|festival|day)\b/i, null, [
    'The {t} was discussed. Faculty members and students were requested to participate actively.',
    'Arrangements for the {t} were planned and responsibilities were assigned to faculty members.']],
  [/\b(sports|cultural|fest|event|competition)/i, null, [
    'The arrangements for the {t} were discussed and student coordinators will be identified.']],
  [/\b(naac|iqac|aqar|nirf|nba|accreditation|ssr)/i, 'NAAC / IQAC Documentation', [
    'Faculty members were instructed to update the criterion-wise data and evidence for NAAC / IQAC documentation.',
    'It was decided to submit all supporting documents to the IQAC coordinator on time.']],
  [/\b(library|newspaper|books?)\b/i, 'Library', [
    'Students were encouraged to make use of the library resources regularly.',
    'Faculty members were asked to recommend new books and journals for the department library.']],
  [/\b(fee|fees)\b/i, 'Fee Collection', [
    'Class advisors were asked to follow up with students regarding pending fee payment.']],
  [/\b(bill|salary|payment|claim)\b/i, 'Bill Submission', [
    'Faculty members were informed to submit bills and claims within the prescribed time.']],
  [/\bfeedback\b/i, 'Feedback', [
    'Student feedback was discussed and suggestions will be implemented for improvement.',
    'It was decided to collect feedback from students and analyse it for corrective action.']],
  [/\b(result|marks|internal assessment|cat|cia|test)\b/i, 'Internal Assessment', [
    'The internal assessment schedule was discussed. Marks must be entered on time and slow learners identified for support.',
    'Faculty members were asked to analyse the results and conduct remedial classes for students who need support.']],
  [/\b(assignment|record|portfolio)\b/i, 'Assignments & Records', [
    'Faculty members were asked to collect assignments and records on time and maintain proper documentation.']],
  [/\b(mentor\w*|counsel\w*)\b/i, 'Mentoring', [
    'Mentors were asked to meet their mentees regularly and maintain the mentoring records.']],
  [/\b(lab|studio|equipment|camera|computer|software)\b/i, 'Lab & Equipment', [
    'The maintenance of the lab / studio equipment was discussed. Students must follow the lab usage rules.',
    'Faculty in charge were asked to check the equipment condition and report requirements to the HOD.']],
  [/\b(industrial visit|iv|field visit|field trip)\b/i, 'Industrial Visit', [
    'The industrial visit plan was discussed. Faculty members will coordinate with the industry for permission.']],
  [/\badmission\b/i, 'Admissions', [
    'Admission promotion activities were discussed and faculty members were assigned responsibilities.']],
  [/\b(discipline|dress code|id card|mobile)\b/i, 'Student Discipline', [
    'Class advisors were instructed to ensure that students follow the dress code, ID card and discipline rules.']],
  [/\b(course file|lesson plan)\b/i, 'Course File & Lesson Plan', [
    'Faculty members were instructed to maintain updated course files and lesson plans.']],
  [/\balumni\b/i, 'Alumni Engagement', [
    'It was decided to involve alumni in guest lectures and student mentoring activities.']],
];
const GENERIC_POINTS = [
  'The matter regarding {t} was discussed in detail. The HOD instructed faculty members to take the necessary action.',
  'Faculty members were informed about {t} and asked to ensure timely completion.',
  'It was decided to follow up on {t} and report the progress in the next department meeting.',
];
const SENTENCE_RE = /\b(is|are|was|were|will|shall|must|should|has|have|be|been|instructed|assigned|requested|asked|need|needs|informed|decided|planned|scheduled|not)\b/i;
function topicFor(text) { return MOM_TOPICS.find(([re]) => re.test(text)); }
function smartTitle(text) {
  const tp = topicFor(text);
  if (tp && tp[1]) return tp[1];
  const stop = /^(the|a|an|all|to|of|for|and|in|on|is|are|be|will|must|should|not|with|by|from|that|this|their|our)$/i;
  const words = text.replace(/[^\w\s&/-]/g, ' ').split(/\s+/).filter(w => w && !stop.test(w)).slice(0, 4);
  return words.map(w => w[0].toUpperCase() + w.slice(1)).join(' ') || 'General Discussion';
}
function sentenceCase(s) { s = s.trim(); if (!s) return s; s = s[0].toUpperCase() + s.slice(1); return /[.!?]$/.test(s) ? s : s + '.'; }
/* An agenda "title" that is really a full sentence becomes title + discussion */
function normalizeAgenda(list) {
  return list.map(a => {
    const t = (a.title || '').trim();
    const wc = t.split(/\s+/).length;
    if ((wc >= 6 && (SENTENCE_RE.test(t) || /[.!]$/.test(t))) || wc >= 10) {
      return { title: smartTitle(t), discussion: [sentenceCase(t), a.discussion].filter(Boolean).join('\n') };
    }
    return a;
  });
}
function suggestDiscussion(title, variant = 0) {
  const tp = topicFor(title);
  const pool = tp ? tp[2] : GENERIC_POINTS;
  return pool[variant % pool.length].replace(/\{t\}/g, title.trim() || 'the agenda item');
}
function fillEmptyDiscussions(m) {
  let n = 0;
  m.agenda.forEach((a, i) => { if (a.title.trim() && !a.discussion.trim()) { a.discussion = suggestDiscussion(a.title, i); a.suggested = true; n++; } });
  return n;
}

/* ---------- document rendering (IQAC MoM format) ---------- */
const MOM_DOC_CSS = `
.mom-page{font-family:"Times New Roman",Times,serif;font-size:12pt;line-height:1.5;color:#000}
.mom-page .lh{text-align:center;margin:0 0 20px}
.mom-page .lh img{width:72%;max-width:520px;height:auto}
.mom-page .lh-text{font-weight:bold;font-size:14pt}
.mom-page .date-r{text-align:right;margin:0 0 4px}
.mom-page h2.c{text-align:center;font-size:15pt;margin:4px 0 10px}
.mom-page h3{font-size:14pt;margin:14px 0 6px}
.mom-page p.j{text-align:justify;margin:6px 0 12px}
.mom-page ol{margin:0 0 0 30px;padding:0}
.mom-page ol li{margin:3px 0;padding-left:4px}
.mom-page table.meta{width:100%;border-collapse:collapse;margin-top:34px}
.mom-page table.meta td{padding:5px 0;font-weight:bold;vertical-align:top}
.mom-page table.grid{width:100%;border-collapse:collapse;margin-top:16px}
.mom-page table.grid th,.mom-page table.grid td{border:1px solid #000;padding:4px 8px;text-align:left;vertical-align:top}
.mom-page table.grid td.ag{width:22%}
.mom-page ul.pts{margin:2px 0;padding-left:22px}
.mom-page ul.pts li{margin:2px 0}
.mom-page table.sign{width:100%;margin-top:80px;border-collapse:collapse}
.mom-page table.sign td{font-weight:bold;padding:0}
.mom-page .act-t{margin-top:70px;font-weight:bold}
.mom-page .act-l{margin:12px 0}
`;

function letterheadSrc() { return D().settings.letterhead || (typeof DEFAULT_LETTERHEAD !== 'undefined' ? DEFAULT_LETTERHEAD : ''); }
function letterheadHTML(mode) {
  const src = letterheadSrc();
  const s = D().settings;
  if (!src) return `<div class="lh"><div class="lh-text">${esc(s.institution)}</div><div>${esc(s.school)}</div><div>${esc(s.department)}</div></div>`;
  const ratio = s.letterheadRatio || 1882 / 378;
  const img = mode === 'word' ? `file:///C:/mom/letterhead.${/png/.test(src.slice(0, 30)) ? 'png' : 'jpg'}` : src;
  return `<div class="lh"><img src="${img}" width="520" height="${Math.round(520 / ratio)}" alt="Letterhead"></div>`;
}

function momDocHTML(m, mode = 'preview') {
  const lh = letterheadHTML(mode);
  const brk = mode === 'word' ? `<br clear="all" style="page-break-before:always">` : '';
  const agenda = m.agenda.filter(a => a.title.trim() || a.discussion.trim());
  const members = m.members.filter(x => x.name.trim());
  const rows = members.length ? members : Array.from({ length: 8 }, () => ({ name: '', designation: '' }));
  const sig = (m.signatories && m.signatories.length ? m.signatories : ['HOD', 'Dean', 'REGISTRAR']);
  const circ = m.circularCustom && m.circularText ? m.circularText : circularAuto(m);
  const tb = mode === 'word' ? ' border="1" cellspacing="0" cellpadding="6"' : '';
  return `
  <div class="mom-page">${lh}
    <p class="date-r">${dmy(m.circularDate)}</p>
    <h2 class="c">Circular</h2>
    <p class="j">${boldMarks(circ)}</p>
    <h3>Agenda</h3>
    <ol>${agenda.map(a => `<li>${esc(a.title || '—')}</li>`).join('') || '<li>&nbsp;</li>'}</ol>
  </div>${brk}
  <div class="mom-page">${lh}
    <table class="meta">
      <tr><td>Nature of the Meeting: ${esc(m.nature)}</td><td style="text-align:right">Venue: ${esc(m.venue)}</td></tr>
      <tr><td>Date: ${dmy(m.date)}</td><td style="text-align:right">Time: ${esc(m.time)}</td></tr>
      <tr><td colspan="2">Members Present: ${members.length || ''}</td></tr>
    </table>
    <table class="grid"${tb}>
      <tr><th style="width:9%">S.No</th><th style="width:40%">NAME OF THE STAFF</th><th style="width:30%">DESIGNATION</th><th>SIGNATURE</th></tr>
      ${rows.map((x, i) => `<tr><td>${i + 1}.</td><td>${esc(x.name) || '&nbsp;'}</td><td>${esc(x.designation) || '&nbsp;'}</td><td>&nbsp;</td></tr>`).join('')}
    </table>
  </div>${brk}
  <div class="mom-page">${lh}
    <h2 class="c" style="margin-bottom:0">Minutes of the Meeting</h2>
    <table class="grid" style="margin-top:4px"${tb}>
      <tr><th class="ag" style="width:22%;text-align:center">Agenda Details</th><th style="text-align:center">Details of Discussion</th></tr>
      ${agenda.map(a => `<tr><td class="ag" style="width:22%">${esc(a.title)}</td><td>${a.discussion.trim() ? `<ul class="pts">${a.discussion.split('\n').map(x => x.trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '&nbsp;'}</td></tr>`).join('') || '<tr><td>&nbsp;</td><td>&nbsp;</td></tr>'}
    </table>
    <table class="sign"><tr>${sig.map((s, i) => `<td style="width:${(100 / sig.length).toFixed(2)}%;text-align:${i === 0 ? 'left' : i === sig.length - 1 ? 'right' : 'center'}">${esc(s)}</td>`).join('')}</tr></table>
    <p class="act-t">Action Taken :</p>
    ${(m.actions.length ? m.actions : ['', '', '']).map((a, i) => `<p class="act-l"><b>${i + 1}</b>&nbsp;&nbsp;${esc(a)}</p>`).join('')}
  </div>`;
}

function momWordBlob(m) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${esc(m.nature)}</title><style>@page{size:21cm 29.7cm;margin:2cm}${MOM_DOC_CSS}</style></head><body>${momDocHTML(m, 'word')}</body></html>`;
  const src = letterheadSrc();
  if (!src) return new Blob([html], { type: 'application/msword' });
  const [meta, b64] = src.split(',');
  const mime = (meta.match(/data:([^;]+)/) || [])[1] || 'image/jpeg';
  const ext = /png/.test(mime) ? 'png' : 'jpg';
  const wrap = s => s.replace(/.{76}/g, '$&\r\n');
  const htmlB64 = btoa(unescape(encodeURIComponent(html)));
  const B = '----=_NextPart_MoM_' + Date.now();
  const mht = ['MIME-Version: 1.0', `Content-Type: multipart/related; boundary="${B}"; type="text/html"`, '',
    `--${B}`, 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: base64', 'Content-Location: file:///C:/mom/mom.htm', '', wrap(htmlB64), '',
    `--${B}`, `Content-Type: ${mime}`, 'Content-Transfer-Encoding: base64', `Content-Location: file:///C:/mom/letterhead.${ext}`, '', wrap(b64), '',
    `--${B}--`, ''].join('\r\n');
  return new Blob([mht], { type: 'application/msword' });
}
function momFileName(m) { return `MoM_${slug(m.nature || 'Meeting')}_${dmy(m.date).replace(/\./g, '-')}`; }
function momDownloadWord(m) { downloadBlob(momWordBlob(m), momFileName(m) + '.doc'); toast('Word document downloaded'); }
function momPrint(m) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(momFileName(m))}</title><style>@page{size:A4;margin:16mm 18mm}body{margin:0}${MOM_DOC_CSS}.mom-page{page-break-after:always}.mom-page:last-child{page-break-after:auto}</style></head><body>${momDocHTML(m, 'print')}</body></html>`);
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 500);
}

/* ---------- page ---------- */
let momTimer;
function pageMoM() {
  if (!state.mom) state.mom = momBlank();
  return `<style>${MOM_DOC_CSS}</style>
  ${pageHead('Minutes of Meeting (MoM) Generator', `<b>${esc(state.mom.department || momCtx().department)}</b> · ${esc(state.mom.school || momCtx().school)} · <a href="${(state.momCtx && state.momCtx.back) || '#/iqac/reports'}">${state.momCtx ? '← Back to reports' : 'Change school / department'}</a>`,
    `<button class="btn" data-action="mom-new">${icon('plus')} New</button><button class="btn" data-action="mom-word">${icon('download')} Word</button><button class="btn" data-action="mom-print">${icon('printer')} Print / PDF</button><button class="btn primary" data-action="mom-save">${icon('check')} Save MoM</button>`)}
  <div class="mom-layout">
    <div>
      <div class="card" style="margin-bottom:18px">
        <div class="card-head"><h3>1. Meeting Description</h3><span class="muted small">Auto-generates as you paste / type</span></div>
        <textarea id="momRaw" class="mom-raw" placeholder="${esc(MOM_PLACEHOLDER)}">${esc(state.mom.raw)}</textarea>
        <input id="momInstr" class="mom-input" style="margin-top:10px" placeholder="Extra instruction for AI (optional) — e.g. make the discussion more detailed" value="${esc(state.momInstr || '')}">
        <div class="btn-group" style="margin-top:10px">
          <button class="btn primary" data-action="mom-ai">${icon('sparkle')} ${!aiEnabled() ? 'AI Rewrite' : state.momAIRuns ? 'Regenerate with ' + ({ openai: 'ChatGPT', gemini: 'Gemini', anthropic: 'Claude' }[aiProvider()] || 'AI') : 'Generate with ' + ({ openai: 'ChatGPT', gemini: 'Gemini', anthropic: 'Claude' }[aiProvider()] || 'AI')}</button>
          <button class="btn" data-action="mom-generate">${icon('refresh')} Quick Generate</button>
          <label class="btn" style="cursor:pointer">${icon('upload')} Load .txt<input type="file" accept=".txt,text/plain" hidden id="momTxt"></label>
        </div>
        <p class="small muted" style="margin:10px 0 0">${aiEnabled() ? `${aiProvider() === 'openai' && location.protocol === 'file:' ? '<span class="badge b-red">Open via Start Portal.bat</span> OpenAI needs the portal running on http://localhost. ' : ''}<span class="badge b-green">${esc(aiProviderLabel())} ready</span> Paste the description and click <b>Generate</b>. Not happy? Click it again as many times as you like for a fresh version, or use <b>✨</b> on any agenda row to rewrite just that point.` : `<span class="badge b-amber">Offline mode</span> Empty discussions are filled with suggestions. ${location.protocol === 'file:' ? 'Open the portal through Start Portal.bat for ChatGPT.' : '<a href="#/settings">Add an API key</a> for ChatGPT writing.'}`}</p>
      </div>
      <div class="card"><div class="card-head"><h3>2. Review &amp; Edit</h3><span class="muted small">Changes update the preview instantly</span></div><div id="momForm">${momFormHTML()}</div></div>
    </div>
    <div class="card mom-preview-card">
      <div class="card-head"><h3>3. Preview</h3><span class="muted small">${state.mom.id ? 'Saved MoM · editing' : 'Unsaved draft'}</span></div>
      <div id="momPreview" class="mom-doc">${momDocHTML(state.mom)}</div>
    </div>
  </div>
  ${savedMomsHTML()}`;
}

function momFormHTML() {
  const m = state.mom;
  return `<div class="form-grid">
    <div class="field full"><label>Nature of the Meeting</label><input data-mom="nature" value="${esc(m.nature)}"></div>
    <div class="field"><label>Meeting Date</label><input type="date" data-mom="date" value="${esc(m.date)}"></div>
    <div class="field"><label>Time</label><input data-mom="time" value="${esc(m.time)}" placeholder="02.00 PM"></div>
    <div class="field"><label>Venue</label><input data-mom="venue" value="${esc(m.venue)}" placeholder="e.g. G17"></div>
    <div class="field"><label>Circular Date</label><input type="date" data-mom="circularDate" value="${esc(m.circularDate)}"></div>
    <div class="field full"><label>Circular Text <small class="muted">(auto-written · use **text** for bold)</small> ${m.circularCustom ? `<a href="#" data-action="mom-circ-reset">Reset to auto</a>` : ''}</label><textarea data-mom="circularText" style="min-height:64px">${esc(m.circularCustom ? m.circularText : circularAuto(m))}</textarea></div>
  </div>
  <div class="mom-sec"><span>Agenda &amp; Discussion (${m.agenda.length})</span><span class="btn-group"><button class="btn sm" data-action="mom-fill-empty" title="Write discussion for every empty box">${icon('sparkle')} Fill Empty</button><button class="btn sm" data-action="mom-agenda-add">${icon('plus')} Add</button></span></div>
  ${m.agenda.map((a, i) => `<div class="mom-row"><span class="mom-n">${i + 1}</span>
    <div class="mom-row-body"><input data-mom-agenda="${i}" data-k="title" value="${esc(a.title)}" placeholder="Agenda item"><textarea data-mom-agenda="${i}" data-k="discussion" placeholder="Details of discussion — one point per line">${esc(a.discussion)}</textarea></div>
    <div class="mom-row-act"><button class="act ai" title="Regenerate discussion" data-action="mom-ai-item" data-i="${i}">${icon('sparkle')}</button><button class="act" title="Move up" data-action="mom-agenda-move" data-i="${i}" data-d="-1">${icon('chevronDown', 'up')}</button><button class="act" title="Move down" data-action="mom-agenda-move" data-i="${i}" data-d="1">${icon('chevronDown')}</button><button class="act del" title="Remove" data-action="mom-agenda-del" data-i="${i}">${icon('trash')}</button></div></div>`).join('')}
  <div class="mom-sec"><span>Members Present (${m.members.length})</span><span class="btn-group"><button class="btn sm" data-action="mom-load-staff">${icon('users')} Load Department Staff</button><button class="btn sm" data-action="mom-member-add">${icon('plus')} Add</button></span></div>
  ${m.members.length ? m.members.map((x, i) => `<div class="mom-mrow"><span class="mom-n">${i + 1}</span><input data-mom-member="${i}" data-k="name" value="${esc(x.name)}" placeholder="Name"><input data-mom-member="${i}" data-k="designation" value="${esc(x.designation)}" placeholder="Designation"><button class="act del" data-action="mom-member-del" data-i="${i}">${icon('trash')}</button></div>`).join('')
    : `<p class="muted small" style="margin:0 0 6px">No members yet — they are read from the description, or click “Load Department Staff”. Blank rows are printed for signatures.</p>`}
  <div class="mom-sec"><span>Signatories</span></div>
  <input class="mom-input" data-mom="signatories" value="${esc(m.signatories.join(', '))}" placeholder="HOD, Dean, REGISTRAR">
  <div class="mom-sec"><span>Action Taken</span><span class="btn-group"><button class="btn sm" data-action="mom-action-ai" title="Write the Action Taken points from the agenda and discussion">${icon('sparkle')} Generate with AI</button><button class="btn sm" data-action="mom-action-add">${icon('plus')} Add</button></span></div>
  ${m.actions.map((a, i) => `<div class="mom-mrow" style="grid-template-columns:26px 1fr 32px"><span class="mom-n">${i + 1}</span><input data-mom-action="${i}" value="${esc(a)}" placeholder="Action taken (optional)"><button class="act del" data-action="mom-action-del" data-i="${i}">${icon('trash')}</button></div>`).join('')}
  <div class="btn-group" style="margin-top:14px"><button class="btn" data-action="mom-atr">${icon('clipboardCheck')} Create ATR items from agenda</button></div>`;
}

function savedMomsHTML() {
  const list = D().moms;
  return `<div class="card"><div class="card-head"><h3>Saved Minutes (${list.length})</h3></div>
    ${list.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Meeting</th><th>Date</th><th>Venue</th><th>Agenda</th><th>Members</th><th>Actions</th></tr></thead><tbody>
    ${list.map(x => `<tr><td><div class="title-cell" data-action="mom-open" data-id="${x.id}" style="cursor:pointer">${icon('message')} ${esc(x.nature)}</div></td><td>${dmy(x.date)}</td><td>${esc(x.venue || '—')}</td><td>${x.agenda.filter(a => a.title).length}</td><td>${x.members.length}</td>
      <td><div class="actions"><button class="act" title="Open / edit" data-action="mom-open" data-id="${x.id}">${icon('edit')}</button><button class="act" title="Word" data-action="mom-dl" data-id="${x.id}">${icon('download')}</button><button class="act" title="Print / PDF" data-action="mom-print-saved" data-id="${x.id}">${icon('printer')}</button><button class="act del" title="Delete" data-action="mom-del" data-id="${x.id}">${icon('trash')}</button></div></td></tr>`).join('')}
    </tbody></table></div>` : `<div class="empty">${icon('message')}<p>No minutes saved yet. Paste a meeting description above and click “Save MoM”.</p></div>`}</div>`;
}

function momRefresh(form = true) {
  if (form && $('#momForm')) $('#momForm').innerHTML = momFormHTML();
  if ($('#momPreview')) $('#momPreview').innerHTML = momDocHTML(state.mom);
}
function momGenerate(silent) {
  const raw = state.mom.raw || '';
  if (!raw.trim()) { if (!silent) toast('Paste a meeting description first', 'err'); return; }
  const parsed = parseMoM(raw);
  parsed.id = state.mom.id;
  if (!parsed.members.length && state.mom.members.length) parsed.members = state.mom.members;
  parsed.signatories = state.mom.signatories;
  const filled = fillEmptyDiscussions(parsed);
  state.mom = parsed;
  state.momVariant = {};
  momRefresh();
  if (!silent) toast(`MoM generated: ${parsed.agenda.filter(a => a.title).length} agenda items, ${parsed.members.length} members${filled ? `, ${filled} empty discussion(s) filled — please review` : ''}`);
}
function momSave() {
  const m = state.mom;
  if (!m.agenda.some(a => a.title.trim())) return toast('Add at least one agenda item', 'err');
  if (!m.school || !m.department) { const c = momCtx(); m.school = m.school || c.school; m.department = m.department || c.department; }
  const rec = JSON.parse(JSON.stringify(m));
  rec.updated = today();
  if (!rec.id) { rec.id = Store.uid('mom'); D().moms.unshift(rec); }
  else { const i = D().moms.findIndex(x => x.id === rec.id); if (i >= 0) D().moms[i] = rec; else D().moms.unshift(rec); }
  m.id = rec.id;
  const meet = D().records.meetings.find(x => x.momId === rec.id);
  const data = {
    title: rec.nature, date: rec.date, venue: rec.venue,
    agenda: rec.agenda.filter(a => a.title).map((a, i) => `${i + 1}. ${a.title}`).join('\n'),
    minutes: rec.agenda.filter(a => a.discussion).map(a => `${a.title}: ${a.discussion.replace(/\n/g, '; ')}`).join('\n'),
    status: rec.date <= today() ? 'Completed' : 'Scheduled', momId: rec.id,
  };
  if (meet) Object.assign(meet, data); else D().records.meetings.unshift({ id: Store.uid('r'), ...data });
  Store.save(); rerender(); toast('MoM saved — also listed under IQAC Meetings');
}

/* live editing */
document.addEventListener('input', e => {
  const t = e.target;
  if (!state.mom || !t.closest) return;
  if (t.id === 'momInstr') { state.momInstr = t.value; return; }
  if (t.id === 'momRaw') { state.mom.raw = t.value; clearTimeout(momTimer); momTimer = setTimeout(() => momGenerate(true), 500); return; }
  if (!t.closest('#momForm')) return;
  const m = state.mom;
  if (t.dataset.mom) {
    const k = t.dataset.mom;
    if (k === 'signatories') m.signatories = t.value.split(',').map(s => s.trim()).filter(Boolean);
    else if (k === 'circularText') { m.circularText = t.value; m.circularCustom = true; }
    else m[k] = t.value;
    if (!m.circularCustom) { const c = $('[data-mom="circularText"]'); if (c && c !== t) c.value = circularAuto(m); }
  } else if (t.dataset.momAgenda !== undefined) m.agenda[+t.dataset.momAgenda][t.dataset.k] = t.value;
  else if (t.dataset.momMember !== undefined) m.members[+t.dataset.momMember][t.dataset.k] = t.value;
  else if (t.dataset.momAction !== undefined) m.actions[+t.dataset.momAction] = t.value;
  momRefresh(false);
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'momTxt' || !e.target.files[0]) return;
  const txt = await e.target.files[0].text();
  state.mom.raw = txt; $('#momRaw').value = txt; momGenerate(false); e.target.value = '';
});

async function momBusy(el, label, fn) {
  if (state.momBusy) return toast('Please wait — the AI is still writing', 'err');
  state.momBusy = true;
  const old = el.innerHTML; el.disabled = true; el.innerHTML = `<span class="spin"></span>${label ? ' ' + label : ''}`;
  try { await fn(); }
  catch (e) { toast(e.message || String(e), 'err'); }
  finally { state.momBusy = false; if (document.body.contains(el)) { el.disabled = false; el.innerHTML = old; } }
}
function momRegenerateOffline(i) {
  const a = state.mom.agenda[i];
  if (!a.title.trim()) return toast('Type the agenda title first', 'err');
  state.momVariant = state.momVariant || {};
  state.momVariant[i] = (state.momVariant[i] ?? i) + 1;
  a.discussion = suggestDiscussion(a.title, state.momVariant[i]);
  momRefresh();
}

const MomActions = {
  'mom-ai': el => {
    state.mom.raw = $('#momRaw').value;
    if (!state.mom.raw.trim() && !state.mom.agenda.some(a => a.title.trim())) return toast('Paste a meeting description first', 'err');
    if (!aiEnabled()) { momGenerate(false); return toast('Offline mode used. Add an API key in Settings → AI Assistant for AI rewriting.', 'err'); }
    momBusy(el, 'Writing…', async () => {
      if (state.mom.raw.trim()) { const p = parseMoM(state.mom.raw); p.id = state.mom.id; if (!p.members.length) p.members = state.mom.members; p.signatories = state.mom.signatories; state.mom = p; }
      state.momAIRuns = (state.momAIRuns || 0) + 1;
      try { await aiRewriteMoM(state.mom, state.momInstr, state.momAIRuns); }
      catch (e) {
        if (state.mom.raw.trim()) { momGenerate(true); rerender(); }
        throw new Error(e.message + (state.mom.raw.trim() ? ' — Quick Generate (offline) was used instead, so the MoM is still filled in.' : ''));
      }
      if (!state.mom.actions.some(a => a.trim())) state.mom.actions = deriveActions(state.mom.agenda);
      rerender(); toast('Minutes written by ' + ({ openai: 'ChatGPT', gemini: 'Gemini', anthropic: 'Claude' }[aiProvider()] || 'AI') + ' — review, then click Save MoM');
    });
  },
  'mom-ai-item': el => {
    const i = +el.dataset.i, a = state.mom.agenda[i];
    if (!a || !a.title.trim()) return toast('Type the agenda title first', 'err');
    if (!aiEnabled()) return momRegenerateOffline(i);
    momBusy(el, '', async () => { await aiRegenerateItem(state.mom, i, state.momInstr); momRefresh(); toast(`Discussion regenerated for “${a.title}”`); });
  },
  'mom-fill-empty': el => {
    const empty = state.mom.agenda.map((a, i) => (a.title.trim() && !a.discussion.trim() ? i : -1)).filter(i => i >= 0);
    if (!empty.length) return toast('No empty discussions — use ✨ on a row to regenerate it');
    if (!aiEnabled()) { const n = fillEmptyDiscussions(state.mom); momRefresh(); return toast(`${n} discussion(s) filled with suggestions`); }
    momBusy(el, 'Writing…', async () => { for (const i of empty) { await aiRegenerateItem(state.mom, i, state.momInstr); momRefresh(false); } momRefresh(); toast(`${empty.length} discussion(s) written by AI`); });
  },
  'mom-generate': () => { state.mom.raw = $('#momRaw').value; momGenerate(false); },
  'mom-new': () => { state.mom = momBlank(); state.momAIRuns = 0; rerender(); },
  'mom-save': () => momSave(),
  'mom-word': () => momDownloadWord(state.mom),
  'mom-print': () => momPrint(state.mom),
  'mom-circ-reset': () => { state.mom.circularCustom = false; state.mom.circularText = ''; momRefresh(); },
  'mom-agenda-add': () => { state.mom.agenda.push({ title: '', discussion: '' }); momRefresh(); const ins = $$('[data-mom-agenda][data-k="title"]'); ins[ins.length - 1].focus(); },
  'mom-agenda-del': el => { state.mom.agenda.splice(+el.dataset.i, 1); if (!state.mom.agenda.length) state.mom.agenda.push({ title: '', discussion: '' }); momRefresh(); },
  'mom-agenda-move': el => { const a = state.mom.agenda, i = +el.dataset.i, j = i + +el.dataset.d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; momRefresh(); },
  'mom-member-add': () => { state.mom.members.push({ name: '', designation: '' }); momRefresh(); const ins = $$('[data-mom-member][data-k="name"]'); ins[ins.length - 1].focus(); },
  'mom-member-del': el => { state.mom.members.splice(+el.dataset.i, 1); momRefresh(); },
  'mom-action-ai': el => {
    const m = state.mom; if (!m.agenda.some(a => a.title.trim())) return toast('Add the agenda items first', 'err');
    if (!aiEnabled()) { m.actions = offlineActions(m); momRefresh(); return toast('Offline mode used. Add an API key in Settings → AI Assistant for AI-written action points.', 'err'); }
    state.momActRuns = (state.momActRuns || 0) + 1;
    momBusy(el, 'Writing…', async () => { try { await aiGenerateActions(m, state.momInstr, state.momActRuns); } catch (e) { m.actions = offlineActions(m); momRefresh(); throw new Error(e.message + ' — the Action Taken points were written from the agenda instead (offline), so the section is filled in.'); } momRefresh(); toast('Action Taken written by ' + ({ openai: 'ChatGPT', gemini: 'Gemini', anthropic: 'Claude' }[aiProvider()] || 'AI') + ' — review, then Save MoM'); });
  },
  'mom-action-add': () => { state.mom.actions.push(''); momRefresh(); },
  'mom-action-del': el => { state.mom.actions.splice(+el.dataset.i, 1); momRefresh(); },
  'mom-load-staff': () => {
    const dept = state.mom.department || momCtx().department;
    const staff = [...deptStaff(dept), ...D().users.filter(u => u.status === 'Active' && u.dept === dept).map(u => ({ name: u.name, designation: u.designation || u.role }))];
    if (!staff.length) return toast(`No staff list for ${dept}. Add it in Settings → Default MoM Staff.`, 'err');
    const same = (a, b) => a.toLowerCase().replace(/^(dr|mr|mrs|ms|prof)\.?\s*/i, '').replace(/\W/g, '') === b.toLowerCase().replace(/^(dr|mr|mrs|ms|prof)\.?\s*/i, '').replace(/\W/g, '');
    let n = 0;
    staff.forEach(u => { if (!state.mom.members.some(x => same(x.name.trim(), u.name))) { state.mom.members.push({ name: u.name, designation: u.designation }); n++; } });
    momRefresh(); toast(n ? `${n} staff member(s) added` : 'All department staff are already listed');
  },
  'mom-atr': () => {
    const m = state.mom; let n = 0;
    m.agenda.filter(a => a.title.trim()).forEach(a => {
      const title = `${a.title} (${m.nature}, ${dmy(m.date)})`;
      if (D().records.atr.some(r => r.title === title)) return;
      D().records.atr.unshift({ id: Store.uid('r'), title, owner: m.signatories[0] || 'HOD', due: '', remarks: a.discussion.replace(/\n/g, '; '), status: 'Open' }); n++;
    });
    Store.save(); toast(n ? `${n} ATR item(s) created under IQAC → ATR` : 'ATR items already exist for this meeting');
  },
  'mom-open': el => { const x = D().moms.find(r => r.id === el.dataset.id); if (!x) return; state.mom = JSON.parse(JSON.stringify(x)); state.momAIRuns = 0; if (x.school || x.department) state.momCtx = { ...(state.momCtx || {}), school: x.school || D().settings.school, department: x.department || D().settings.department }; if (location.hash !== '#/mom') location.hash = '#/mom'; else rerender(); $('#main').scrollTop = 0; },
  'mom-dl': el => momDownloadWord(D().moms.find(r => r.id === el.dataset.id)),
  'mom-print-saved': el => momPrint(D().moms.find(r => r.id === el.dataset.id)),
  'mom-del': el => confirmDialog('Delete this MoM? The linked IQAC meeting entry is kept.', () => {
    D().moms = D().moms.filter(r => r.id !== el.dataset.id);
    if (state.mom && state.mom.id === el.dataset.id) state.mom.id = null;
    Store.save(); rerender(); toast('MoM deleted');
  }),
};

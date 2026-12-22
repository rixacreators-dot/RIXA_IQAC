/* ==========================================================
   Course File — one record per subject, kept in the SOP order:
   Text Book, Lesson Plan, Assignment, Seminar, Study Material,
   Question Bank, Question Paper, CIA. Files are uploaded under the
   subject and stored apart from the list (cfm_<id>) so each cloud
   save stays small.
   ========================================================== */
/* All SOP items. Only CF_SECTIONS are shown for now; the rest are added back one by one (move an entry from CF_LATER into CF_SECTIONS). */
const CF_ALL = [
  { id: 'syllabus', name: 'Syllabus', hint: 'This subject\'s syllabus, picked out of the whole syllabus book', icon: 'book' },
  { id: 'labmanual', name: 'Lab Manual', hint: 'Practical subjects — this subject\'s lab manual, picked out of the department lab manual book', icon: 'clipboard' },
  { id: 'tbook', name: 'Text Book', hint: 'Text book — the pages you choose (1–5 by default), in the SOP format', icon: 'file' },
  { id: 'prevqp', name: 'Previous Year Question Paper', hint: 'Previous year question paper(s) — shown, printed and downloaded in the SOP format', icon: 'file' },
  { id: 'addfile', name: 'Add File', hint: 'Any document — shown, printed and downloaded in the SOP format', icon: 'upload' },
  { id: 'courseplan', name: 'Course Plan', hint: 'Checked against the SOP Course Plan format and placed in it', icon: 'clipboard' },
  { id: 'namelist', name: 'Name List', hint: 'Class name list in the department format', icon: 'users' },
  { id: 'timetable', name: 'Time Table', hint: "This subject's hours, picked out of the department time table", icon: 'calendar' },
  { id: 'markdist', name: 'Internal Mark Distribution', hint: 'Standard document from the Controller of Examinations — included automatically', icon: 'file' },
  { id: 'qppattern', name: 'ESE Question Paper Pattern', hint: 'Standard document from the Controller of Examinations — included automatically', icon: 'file' },
  { id: 'textbook', name: 'Text Book', hint: 'Text book / reference book details, with the book (PDF) or its cover & index pages', icon: 'file' },
  { id: 'lesson', name: 'Lesson Plan', hint: 'Unit-wise lesson plan for the semester', icon: 'clipboard' },
  { id: 'assignment', name: 'Assignment', hint: 'Assignment questions and student submissions / marks', icon: 'edit' },
  { id: 'seminar', name: 'Seminar', hint: 'Seminar topics, schedule and evaluation', icon: 'users' },
  { id: 'material', name: 'Study Material', hint: 'Notes, PPTs and other material given to students', icon: 'archive' },
  { id: 'qbank', name: 'Question Bank', hint: 'Unit-wise question bank', icon: 'message' },
  { id: 'qpaper', name: 'Question Paper', hint: 'Question papers with the scheme / answer key', icon: 'file' },
  { id: 'cia', name: 'CIA', hint: 'Continuous Internal Assessment — papers, marks and analysis', icon: 'check' },
];
const CF_NOW = ['syllabus', 'labmanual', 'tbook', 'addfile', 'assignment', 'seminar', 'markdist', 'qppattern', 'prevqp', 'timetable', 'namelist', 'courseplan'];
/* official documents that are the same for every subject: shown, printed and downloaded exactly as issued */
const CF_FIXED = { markdist: 'assets/cf/internal-marks.jpg', qppattern: 'assets/cf/ese-pattern.jpg' };
const CF_SECTIONS = CF_NOW.map(id => CF_ALL.find(x => x.id === id));
/* Theory / Practical: the Lab Manual is only for practical subjects */
const CF_STYPES = ['Theory', 'Practical', 'Theory / Practical'];
const cfIsPr = c => /practical/i.test((c && c.stype) || '');
const CF_PR_HIDE = ['tbook', 'addfile', 'assignment', 'seminar', 'prevqp'];   /* not needed for a purely practical subject */
const cfVis = c => CF_SECTIONS.filter(x => x.id === 'labmanual' ? (cfIsPr(c) || ((c && c.files && c.files.labmanual) || []).length) : !(c && c.stype === 'Practical' && CF_PR_HIDE.includes(x.id)));
const CF_MAX_BIG = 50 * 1024 * 1024;   /* files kept in Supabase Storage (up to 50 MB each) */
const CF_MAX_FILE = 1.5 * 1024 * 1024, CF_MAX_TOTAL = 3.2e6;   /* bytes of stored text per subject (cloud rows must stay under ~4.5 MB) */
const CF_SEMS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

/* big files: ask the server for a signed upload URL, then send the file straight to Supabase Storage */
async function cfFilesApi(body) {
  const r = await fetch('/api/files', { method: 'POST', headers: { 'Content-Type': 'application/json', ...Auth.headers() }, body: JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch { /* not JSON */ }
  if (!j || !j.ok) throw new Error((j && j.error) || 'File server did not answer (HTTP ' + r.status + ')');
  return j;
}
const cfBig = () => typeof Cloud !== 'undefined' && Cloud.status === 'ok';
async function cfUploadBig(file) {
  const j = await cfFilesApi({ op: 'sign', name: file.name });
  const fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', file);
  const r = await fetch(j.url, { method: 'PUT', body: fd });
  if (!r.ok) { let m = ''; try { m = (await r.json()).message || ''; } catch { /* ignore */ } throw new Error(m || 'Upload failed (HTTP ' + r.status + ')'); }
  return j.path;
}
function cfPaths(c) { const out = []; CF_SECTIONS.forEach(x => ((c && c.files && c.files[x.id]) || []).forEach(f => { if (f.path) out.push(f.path); })); if (c && c.cp && c.cp.path) out.push(c.cp.path); return out; }
function cfDropStored(paths) { if (paths.length && cfBig()) cfFilesApi({ op: 'del', paths }).catch(() => {}); }
function cfMediaKey(id) { return 'cfm_' + id; }
function cfFor(school, dept) { return (D().courseFiles || []).filter(c => c.school === school.name && c.department === dept.name); }
function cfAY() { const d = new Date(), y = d.getMonth() >= 5 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-${String(y + 1).slice(2)}`; }
function cfBlank() {
  const c = (state.cfCtx || {}), s = D().settings;
  return { id: null, school: c.school || s.school, department: c.department || s.department, code: '', name: '', faculty: '', className: '', semester: 'V', year: cfAY(), credits: '',
    books: [{ title: '', author: '', publisher: '', edition: '', yr: '' }], notes: '', assignments: [], seminarTopics: '', stype: 'Theory', tt: null, cp: null, syl: null, tbFrom: '1', tbTo: '5', nlClass: '', nlManual: false, nlWhy: '', files: Object.fromEntries(CF_SECTIONS.map(x => [x.id, []])) };
}
function cfCount(c, sec) { if (CF_FIXED[sec]) return 1; if (sec === 'timetable') return c.tt && c.tt.cols ? 1 : 0; if (sec === 'namelist') return c.nlClass ? 1 : 0; if (sec === 'courseplan') return c.cp ? 1 : 0; if (sec === 'syllabus' && c.syl) return 1; return (c.files[sec] || []).length + (sec === 'assignment' ? (c.assignments || []).filter(a => cfQs(a).length).length : 0) + (sec === 'seminar' && cfQs({ topics: c.seminarTopics }).length ? 1 : 0) + (sec === 'textbook' ? c.books.filter(b => b.title.trim()).length : 0); }
function cfQs(a) { return String(a.topics || '').split('\n').map(t => t.trim().replace(/^\d+[.)]\s*/, '')).filter(Boolean); }
/* ---------- Sheets in the department's SOP format, split into real A4 pages ---------- */
const MMPX = 3.7795;   /* px per mm at 96 dpi */
const CF_CSS = `.as-page,.as-page *{box-sizing:border-box}
.as-page{font-family:"Times New Roman",serif;font-size:10.5pt;line-height:1.2;color:#000;background:#fff}
.as-page.pgbox{box-sizing:border-box;width:210mm;height:296mm;padding:12mm;overflow:hidden;page-break-after:always;position:relative;display:flex;flex-direction:column}
.as-page.pgbox.WordSection2{width:297mm;height:209mm}
.as-page.pgbox:last-child{page-break-after:auto}
.as-page .lh{height:22mm;margin:0 0 3mm;text-align:center;overflow:hidden}
.as-page .lh img{height:22mm;width:auto;max-width:100%}
.as-page .lh-text{font-weight:bold;font-size:14pt;line-height:22mm}
.as-page p{margin:2px 0;font-size:11.5pt}
.as-page h4{text-align:center;margin:8px 0;font-size:12pt}
.as-page h4.u{text-decoration:underline}
.as-page table{border-collapse:collapse;width:100%}
.as-page table.t{table-layout:fixed;font-size:10pt}
.as-page table.t th,.as-page table.t td{border:1px solid #000;padding:1px 5px;text-align:left;vertical-align:middle;height:6mm;overflow-wrap:anywhere}
.as-page table.t th{text-align:center;font-weight:bold;height:auto;padding:3px 4px}
.as-page table.t td.n{text-align:center}
.as-page table.t.gr{font-size:9pt}
.as-page.pgbox.cf-fixed{padding:0}.as-page.cf-fixed img{width:100%;height:100%;object-fit:contain;display:block}
.as-page .sgw{margin-top:auto;padding-top:8mm}
.as-page table.sg{font-weight:bold}
.as-page table.t.rh1 td{height:5.6mm}.as-page table.t.rh2 td{height:5.2mm}.as-page table.t.rh3 td{height:4.8mm}
.as-page table.sh td{padding:2px 0;font-size:11.5pt;font-weight:bold}
@page WordSection2{size:29.7cm 21cm;mso-page-orientation:landscape;margin:0}
div.WordSection2{page:WordSection2}
.as-page,.as-page *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.as-page table.tt{table-layout:fixed;border-collapse:collapse;width:100%}
.as-page table.tt th,.as-page table.tt td{border:1.5px solid #000;text-align:center;vertical-align:middle;font-weight:bold;padding:2px;font-size:9.5pt}
.as-page table.tt th{background:#fff2c4}.as-page table.tt td.ttb{background:#fff2c4}
.as-page table.tt td.ttc{height:11mm}
.as-page table.tt2 td{font-weight:normal;height:7mm}
.as-page .ttt{text-align:center;font-weight:bold;font-size:10.5pt;line-height:1.35;margin:1mm 0 2mm}
.as-page .ttcl{margin:2mm 0;font-size:10.5pt}
.as-page .cpf{flex:1;min-height:0;display:flex;flex-direction:column;border:3px double #000;padding:3mm 4mm 0;position:relative;font-family:Cambria,"Times New Roman",serif}
.as-page .cpb{flex:1;min-height:0;overflow:hidden}
.as-page.cpm,.as-page .cpb{font-family:Cambria,"Times New Roman",serif}
.as-page .cpfoot{font-size:9.5pt;padding:3mm 0}
.as-page .cpf::after{content:'Controlled Copy';position:absolute;left:50%;top:48%;transform:translate(-50%,-50%) rotate(-42deg);font-size:76pt;color:rgba(0,0,0,.06);white-space:nowrap;pointer-events:none;font-family:Georgia,serif}
.as-page .cpttl{text-align:center;font-weight:bold;text-decoration:underline;font-size:11pt;line-height:1.25;margin:1mm 0 2mm}
.as-page table.cpt{table-layout:fixed;width:100%;border-collapse:collapse;font-size:10pt}
.as-page table.cpt th,.as-page table.cpt td{border:1px solid #000;padding:2px 5px;vertical-align:top;text-align:left}
.as-page table.cpt th{text-align:center;font-weight:bold;vertical-align:middle}
.as-page table.cpt .ctr{text-align:center;vertical-align:middle}
.as-page table.cpt .b{font-weight:bold}
.as-page table.cpt td.cpl{vertical-align:middle}
.as-page table.cpt td.cpv ul{margin:0;padding-left:5mm}
.as-page table.cpt.kv td{padding:3px 6px}
.as-page .cph1{font-weight:bold;text-decoration:underline;font-size:10pt;margin:2mm 0 0}
.as-page .cph1b{text-align:center;font-weight:bold;font-size:10pt;margin:2mm 0}
.as-page .cph2{text-align:center;font-weight:bold;text-decoration:underline;font-size:10pt;margin:1mm 0 2mm}
.as-page .cph3{text-align:center;font-weight:bold;text-decoration:underline;font-size:9.5pt;margin:0 0 2mm}
.as-page .cph3.b{text-decoration:none;text-align:left}
.as-page .cpnote{font-size:9.5pt;margin:1mm 0 2mm}
.as-page .cpas{font-size:10pt;margin:3mm 0 1mm}.as-page .cpds{font-size:10pt;margin:1mm 0 2mm;text-align:justify}
.as-page .cpcap{text-align:center;font-weight:bold;font-size:10pt;margin:2mm 0 1mm}
.as-page table.cpt.rb{font-size:9pt}
.as-page table.cpt.un td:first-child{font-size:9pt;overflow-wrap:anywhere}
.as-page th.diag{background:linear-gradient(to top right,transparent calc(50% - 1px),#000 50%,transparent calc(50% + 1px));position:relative;height:9mm}
.as-page th.diag .dpo{position:absolute;right:4px;top:1px}.as-page th.diag .dco{position:absolute;left:4px;bottom:1px}
.as-page .nlh{text-align:center;font-weight:bold;font-size:11pt;margin:2mm 0 3mm}
.as-page .syf{flex:1;min-height:0;display:flex;flex-direction:column;border:1px solid #1b2a5e;margin:0 4mm;padding:3mm 9mm 0;font-size:8.5pt;font-family:Cambria,"Times New Roman",serif;position:relative}
.as-page .syh{display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:3mm}
.as-page .syh img{height:12mm;width:auto}.as-page .sylg{width:15.7mm;height:13mm;overflow:hidden}.as-page .sylg img{height:20.5mm;width:auto;max-width:none;margin-left:-5.15mm;margin-top:-4.6mm;display:block}
.as-page .syt{color:#c00000;font-weight:bold;font-size:9pt;text-align:right}
.as-page .syb{flex:1;min-height:0;overflow:hidden}
.as-page .syfoot{padding:3mm 0;font-size:9pt;color:#555}.as-page .syfoot b{color:#c00000}
.as-page .sybar{background:#0b2a6b;color:#fff;font-weight:bold;padding:2px 6px;font-size:9.5pt}
.as-page .sybar.c{text-align:center;margin-bottom:2mm}
.as-page table.cpt.sy th{background:#fde3d3}.as-page table.cpt.sy th.bar{background:#0b2a6b;color:#fff;padding:2px 6px}
.as-page table.cpt.sy td.lb{background:#e1ebf7;font-weight:bold;text-align:center;vertical-align:middle}
.as-page table.cpt.sy td.syto{text-align:right;font-weight:bold}
.as-page table.cpt.sy.sm{font-size:7.5pt}.as-page table.cpt.sy{font-size:8.5pt}.as-page table.cpt.sy td,.as-page table.cpt.sy th{padding:1px 5px;line-height:1.25}.as-page .sybar{font-size:8.5pt}.as-page .syt{font-size:8.5pt}
.as-page .syuh{display:flex;justify-content:space-between}
.as-page .syit{display:flex;gap:6px}.as-page .syit span:first-child{flex:0 0 16px}
.as-page .syi{font-size:9pt;font-style:italic;margin-top:2mm}
.as-page .afi{flex:1;min-height:0;text-align:center;margin:1mm 0}
.as-page .lh.sm{height:16mm;margin:0 0 2mm}.as-page .lh.sm img{height:16mm}.as-page .lh.sm .lh-text{line-height:16mm}
.as-page.afp .sgw{padding-top:3mm}.as-page .afd1{margin:0;font-size:10.5pt}.as-page h4.afh4{margin:3px 0 4px;font-size:11.5pt}
.as-page .afi img{display:block;margin:0 auto}
.as-page table.t.afdoc>tbody>tr>td{border:0;padding:1px 2px;height:auto;text-align:left;font-size:10pt;font-weight:normal}
.as-page .afb p{margin:2px 0;font-size:10pt;text-align:justify}
.as-page table.t2{border-collapse:collapse;width:100%;font-size:9pt;margin:-1px 0 0}
.as-page table.t2 td{border:1px solid #000;padding:1px 4px;vertical-align:top}
.as-page table.nlt{border-collapse:collapse;width:100%}
.as-page table.nlt td{border:1px solid #000;text-align:center;font-weight:bold;padding:1px 4px;font-size:10.5pt;height:6mm}
.as-page table.nlt td.nlg{background:#aaa}`;
function cfLH(sm) {
  const src = letterheadSrc(), cl = sm ? 'lh sm' : 'lh';
  return src ? `<div class="${cl}"><img src="${src}" height="${sm ? 61 : 83}" alt="Letterhead"></div>` : `<div class="${cl}"><div class="lh-text">${esc(D().settings.institution)}</div></div>`;
}
const cfFixedUrl = sec => new URL(CF_FIXED[sec], location.href).href;
const cfFixedPage = sec => `<div class="as-page pgbox cf-fixed"><img src="${cfFixedUrl(sec)}" width="700" alt="${esc((CF_ALL.find(x => x.id === sec) || {}).name)}"></div>`;
const cfBox = (inner, land, cls = '') => `<div class="as-page pgbox${land ? ' WordSection2' : ''}${cls ? ' ' + cls : ''}">${inner}</div>`;
const cfDetails1 = c => '<p class="afd1"><b>Course Code:</b> ' + esc(c.code) + ' &nbsp;&nbsp; <b>Course Name:</b> ' + esc(c.name) + ' &nbsp;&nbsp; <b>Faculty:</b> ' + esc(c.faculty) + '</p>';
const cfSig = (l, r) => `<div class="sgw"><table class="sg"><tr><td style="text-align:left">${l}</td><td style="text-align:right">${r}</td></tr></table></div>`;
const CF_SIGN = cfSig('Staff In charge', 'HoD');
const cfDetails = c => `<p><b>Course Code:</b> ${esc(c.code)}</p><p><b>Course Name:</b> ${esc(c.name)}</p><p><b>Name of the Course Handling Faculty:</b> ${esc(c.faculty)}</p>`;

/* One layout pass at row-height variant v: measure the rows in a hidden copy, then fill the pages. */
function cfLayout(o, v) {
  const land = !!o.land, pw = land ? 297 : 210, ph = land ? 210 : 297;
  const W = (pw - 24) * MMPX, H = (ph - 24) * MMPX - 8, lhH = 25 * MMPX;
  const colg = `<colgroup>${o.cols.map(w => `<col style="width:${w}">`).join('')}</colgroup>`;
  const tbl = (head, rows) => `<table class="t ${o.tcls || ''} rh${v}">${colg}${head}<tbody>${rows}</tbody></table>`;
  const m = document.createElement('div');
  m.className = 'as-page'; m.style.cssText = `position:absolute;left:-99999px;top:0;width:${W}px;visibility:hidden`;
  m.innerHTML = `<style>${CF_CSS}</style><div style="display:flow-root">${o.top}${o.title}</div>${tbl(o.head, o.rows.join(''))}<div style="display:flow-root">${o.sig}</div>`;
  document.body.appendChild(m);
  const hTop = m.children[1].offsetHeight, tb = m.children[2], hHead = tb.querySelector('thead').getBoundingClientRect().height, sigH = m.children[3].offsetHeight;
  const hs = [...tb.tBodies[0].rows].map(r => r.getBoundingClientRect().height);   /* direct rows only (a row may hold a nested table) */
  m.parentNode.removeChild(m);
  const pages = []; let i = 0;
  do {
    const first = pages.length === 0, from = i;
    let avail = H - (first || o.lhEvery ? lhH : 0) - (first ? hTop + hHead : (o.repeatHead ? hHead : 0));
    while (i < hs.length && (hs[i] <= avail || i === from)) { avail -= hs[i]; i++; }
    pages.push({ from, to: i, avail });
  } while (i < hs.length);
  return { pages, tbl, hs, sigH, H, lhH, hHead, sigFits: pages[pages.length - 1].avail >= sigH };
}
/* The signature line always sits at the bottom of the LAST page of rows — never alone on an extra page.
   If it does not fit, the rows are made a little shorter (6 → 4.8 mm) until it does; only if even that fails,
   the last few rows move to a new page together with the signature. */
function cfPaged(o) {
  let L = null;
  for (let v = 0; v < 4; v++) { L = cfLayout(o, v); L.v = v; if (L.sigFits) break; }
  const { pages, tbl, hs, H, lhH, hHead } = L, land = !!o.land;
  if (!L.sigFits) {
    const last = pages[pages.length - 1], keep = Math.max(last.from + 1, last.to - 3);
    if (keep < last.to) {
      let used = 0; for (let k = keep; k < last.to; k++) used += hs[k];
      pages.push({ from: keep, to: last.to, avail: H - (o.lhEvery ? lhH : 0) - (o.repeatHead ? hHead : 0) - used }); last.to = keep;
    } else pages.push({ from: last.to, to: last.to, avail: H });
  }
  return pages.map((p, k) => {
    const first = k === 0, last = k === pages.length - 1;
    return cfBox(((first || o.lhEvery) ? cfLH() : '') + (first ? `<div class="tp">${o.top}${o.title}</div>` : '')
      + (first || p.to > p.from ? tbl(first || o.repeatHead ? o.head : '', o.rows.slice(p.from, p.to).join('')) : '') + (last ? o.sig : ''), land);
  });
}

/* the students of the chosen class (picked automatically from the time table / subject, or by hand) get a topic each */
function cfStud(c) { if (!c.nlClass) cfApplyAutoClass(c); const cl = (D().classes || []).find(x => x.id === c.nlClass); return cl && cl.students.length ? cl.students : []; }
const cfRows = (c, qs, extra) => { const st = cfStud(c); return st.length ? st.map((x, i) => ({ i, reg: x.reg, name: x.name, t: qs[i % qs.length] })) : qs.map((t, i) => ({ i, reg: '', name: '', t })); };
function cfClsPick(c) {
  const all = D().classes || [], mine = all.filter(x => !x.dept || x.dept === c.department), list = mine.length ? mine : all, cl = (all.find(x => x.id === c.nlClass));
  return '<div class="field"><label>Class — students get a topic each ' + (cl ? '<span class="muted small">· ' + cl.students.length + ' students</span>' : '') + '</label><select class="mom-input" data-change="cf-nl-class" data-keep="1"><option value="">— Select class —</option>' + list.map(x => '<option value="' + x.id + '" ' + (x.id === c.nlClass ? 'selected' : '') + '>' + esc(x.name) + ' (' + x.students.length + ')</option>').join('') + '</select><div class="small">' + cfNlHintHTML(c) + '</div></div>';
}
/* Assignment: landscape, letterhead on the first page */
function cfAssignPagesArr(c, a) {
  return cfPaged({
    land: true, lhEvery: false, cols: ['5%', '13%', '19%', '35%', '12%', '9%', '7%'],
    top: cfDetails(c), title: `<h4>Assignment No: ${esc(a.no)}</h4>`,
    head: '<thead><tr><th>S.No</th><th>Reg. No</th><th>Name of the Student</th><th>Topic of the Assignment</th><th>Submitted on</th><th>Marks Secured</th><th>Remarks</th></tr></thead>',
    rows: cfRows(c, cfQs(a)).map(r => `<tr><td class="n">${r.i + 1}</td><td style="text-align:left;white-space:nowrap">${esc(r.reg)}</td><td style="text-align:left">${esc(r.name)}</td><td>${esc(r.t)}</td><td></td><td></td><td></td></tr>`),
    sig: CF_SIGN,
  });
}
function cfAssignHTML(c, a) { return cfAssignPagesArr(c, a).join(''); }
function cfBookHTML(c) {
  const bk = c.books.filter(b => b.title.trim()), fl = c.files.textbook || [];
  return cfBox(`${cfLH()}${cfDetails(c)}<h4>Text Book / Reference Books</h4>
  <table class="t"><colgroup><col style="width:6%"><col><col style="width:20%"><col style="width:18%"><col style="width:10%"><col style="width:8%"></colgroup><thead><tr><th>S.No</th><th>Title of the Book</th><th>Author(s)</th><th>Publisher</th><th>Edition</th><th>Year</th></tr></thead>
  <tbody>${bk.map((b, i) => `<tr><td class="n">${i + 1}</td><td>${esc(b.title)}</td><td>${esc(b.author)}</td><td>${esc(b.publisher)}</td><td>${esc(b.edition)}</td><td>${esc(b.yr)}</td></tr>`).join('')}</tbody></table>
  ${fl.length ? `<p style="margin-top:12px"><b>Uploaded:</b> ${fl.map(f => esc(f.name)).join(', ')}</p>` : ''}${CF_SIGN}`);
}
/* every page of the course file, in order (flat list of A4 pages) */
function cfPages(c) {
  const pages = [];
  cfAfPages(c, 'syllabus').forEach(p => pages.push(p));
  if (cfVis(c).some(x => x.id === 'labmanual')) cfAfPages(c, 'labmanual').forEach(p => pages.push(p));
  const V = id => cfVis(c).some(x => x.id === id);
  if (V('tbook')) cfAfPages(c, 'tbook').forEach(p => pages.push(p));
  if (V('addfile')) cfAfPages(c, 'addfile').forEach(p => pages.push(p));
  if (V('assignment')) (c.assignments || []).forEach(a => { if (cfQs(a).length) cfAssignPagesArr(c, a).forEach(p => pages.push(p)); });
  if (V('seminar')) cfSemPages(c).forEach(p => pages.push(p));
  Object.keys(CF_FIXED).forEach(sec => { if (CF_NOW.includes(sec)) pages.push(cfFixedPage(sec)); });
  if (V('prevqp')) cfAfPages(c, 'prevqp').forEach(p => pages.push(p));
  cfTtPages(c).forEach(p => pages.push(p));
  cfNamePages(c).forEach(p => pages.push(p));
  cfCpPages(c).forEach(p => pages.push(p));
  return pages;
}
/* Preview shows the section that is selected: Text Book → the uploaded book itself; Assignment → the sheets in the SOP format */
const cfSel = () => { const v = state.cf ? cfVis(state.cf) : CF_SECTIONS; return v.some(x => x.id === state.cfSel) ? state.cfSel : v[0].id; };
const cfEmpty = (t, p) => '<div class="empty" style="padding:30px 10px">' + icon('file') + '<h3>' + t + '</h3><p class="muted">' + p + '</p>' + (/^Loading/.test(t) ? '<div class="cf-shim"></div>' : '') + '</div>';
function cfPvTabs() { const c = state.cf; return `<div class="cf-rail-w"><div class="cf-rail" id="cfRail">${cfVis(c).map(x => `<button class="cf-tab ${cfSel() === x.id ? 'on' : ''}" data-action="cf-sel" data-sec="${x.id}"><span class="cf-ti">${icon(x.icon || 'file')}</span><span>${x.name}</span><i class="cf-dot ${cfCount(c, x.id) > 0 ? 'ok' : ''}"></i></button>`).join('')}</div></div>`; }
function cfSecFile(c) { const fl = c.files[cfSel()] || []; return fl[Math.min(state.cfFile || 0, fl.length - 1)] || null; }
function cfPvTop(c) {
  const sec = cfSel(), bk = sec === 'textbook' ? c.books.filter(b => b.title.trim()) : [], fl = c.files[sec] || [], cur = cfSecFile(c);
  return (bk.length ? `<div class="cf-bk">${bk.map(b => `<div><b>${esc(b.title)}</b>${b.author ? ' — ' + esc(b.author) : ''}<span class="muted small">${[b.publisher, b.edition && b.edition + ' ed.', b.yr].filter(Boolean).map(esc).join(' · ')}</span></div>`).join('')}</div>` : '')
    + (fl.length > 1 ? `<div class="cf-chips">${fl.map((f, i) => `<button class="cf-chip ${f === cur ? 'on' : ''}" data-action="cf-pvfile" data-i="${i}">${esc(f.name)}</button>`).join('')}</div>` : '');
}
function cfSheets(c) {
  if (AF_SECS.includes(cfSel())) return cfAfPages(c, cfSel()).join('');
  if (cfSel() === 'courseplan') return cfCpPages(c).join('');
  if (cfSel() === 'namelist') return cfNamePages(c).join('');
  if (cfSel() === 'timetable') return cfTtPages(c).join('');
  if (CF_FIXED[cfSel()]) return cfFixedPage(cfSel());
  if (cfSel() === 'seminar') return cfSemPages(c).join('');
  return (c.assignments || []).filter(a => cfQs(a).length).map(a => cfAssignHTML(c, a)).join('');
}
function cfPvBody(c) {
  const sec = cfSel(), hasFile = (c.files[sec] || []).length;
  if (AF_SECS.includes(sec)) { const p = cfAfPages(c, sec); return p.length ? `<div id="cfPvSheets">${p.join('')}</div><div id="cfPvTop"></div>` : (sec === 'labmanual' ? cfEmpty('No lab manual yet', 'For a practical subject: click “Add Lab Manual” and choose the whole lab manual PDF — this subject\'s manual is picked out by the Subject Name and shown here, ready to print.') : sec === 'syllabus' ? cfEmpty('No syllabus yet', 'Click “Add Syllabus” and choose the whole syllabus PDF — this subject\'s pages are picked out by the Subject Name / Code and shown here in the SOP format.') : sec === 'tbook' ? cfEmpty('No text book yet', 'Choose the page range (1–5 by default), then click “Add Text Book” and select the text book PDF — those pages show here in the SOP format.') : sec === 'prevqp' ? cfEmpty('No question paper yet', 'Click “Add Question Paper” and choose the previous year question paper (PDF, image or Word) — it shows here in the SOP format.') : cfEmpty('No file yet', 'Click “Add File” and choose a PDF, image or Word file — it shows here in the SOP format.')); }
  if (sec === 'courseplan' && c.cp && c.cp.path && !cpImgCache[c.cp.path]) {
    if (!cpLoading[c.cp.path]) { cpLoading[c.cp.path] = 'loading'; cfCpEnsure(c).then(() => { delete cpLoading[c.cp.path]; cfPrev(true); }).catch(e => { cpLoading[c.cp.path] = 'Could not load the PDF: ' + e.message; cfPrev(true); }); }
    const msg = cpLoading[c.cp.path]; return cfEmpty(msg === 'loading' ? 'Loading the course plan…' : 'Course plan not available', msg === 'loading' ? 'Fetching the PDF from the cloud and drawing its pages.' : esc(msg));
  }
  if (sec === 'courseplan') { const p = cfCpPages(c); return p.length ? `<div id="cfPvSheets">${p.join('')}</div><div id="cfPvTop"></div>` : cfEmpty('No course plan yet', 'Upload the course plan (Word or PDF) — it is checked and shown here in the SOP format.'); }
  if (sec === 'namelist') { const p = cfNamePages(c); return p.length ? `<div id="cfPvSheets">${p.join('')}</div><div id="cfPvTop"></div>` : cfEmpty('No name list yet', 'Select the class (or upload the name list) — the Name List shows here in the SOP format.'); }
  if (sec === 'timetable') { const p = cfTtPages(c); return p.length ? `<div id="cfPvSheets">${p.join('')}</div><div id="cfPvTop"></div>` : cfEmpty('No time table yet', 'Upload the department time table (PDF) — this subject\'s hours are picked out and shown here in the SOP format.'); }
  if (CF_FIXED[sec]) return `<div id="cfPvSheets">${cfFixedPage(sec)}</div><div id="cfPvTop"></div>`;
  if (sec === 'assignment' || sec === 'seminar') {
    const sheets = cfSheets(c);
    if (!sheets && !hasFile && sec === 'seminar') return cfEmpty('No seminar topics yet', 'Upload the topics file or type the topics — the Topics List and Grade Sheet show here in the SOP format.');
    if (!sheets && !hasFile) return cfEmpty('No assignment yet', 'Click “Add Assignment Sheet” and type the questions — the sheet shows here in the SOP format. Uploaded assignment files show here too.');
    return `<div id="cfPvSheets">${sheets}</div><div id="cfPvTop">${cfPvTop(c)}</div>${hasFile ? '<div id="cfViewer" class="cf-viewer"></div>' : ''}`;
  }
  if (!c.books.some(b => b.title.trim()) && !hasFile) return cfEmpty('No Text Book yet', 'Type the book details or upload the Text Book — it shows here.');
  return `<div id="cfPvTop">${cfPvTop(c)}</div>${hasFile ? '<div id="cfViewer" class="cf-viewer"></div>' : '<p class="muted small">No file uploaded yet — only the book details are saved.</p>'}`;
}
function cfPreviewHTML(c) { return cfPvTabs() + cfPvBar() + `<div class="cf-view${state.cfThumbs !== false ? ' th' : ''}${state.cfView === 'flip' ? ' flip' : ''}"><div id="cfThumbs" class="cf-thumbs"></div><div id="cfPvBody" class="cf-pvbody">${cfPvBody(c)}</div></div>`; }
let cfUrl = null;
async function cfLoadViewer() {
  const v = $('#cfViewer'); if (!v) { state.cfShown = null; return; }
  const c = state.cf, f = cfSecFile(c), key = cfSel() + ':' + (f ? f.id : 'none');
  state.cfShown = key;
  if (cfUrl) { URL.revokeObjectURL(cfUrl); cfUrl = null; }
  if (!f) { v.style.display = 'none'; return; }
  v.innerHTML = '<p class="muted small" style="padding:14px">Loading preview…</p>';
  let url = '';
  try {
    if (f.path) url = (await cfFilesApi({ op: 'get', path: f.path })).url;
    else if (f.data) { cfUrl = URL.createObjectURL(await (await fetch(f.data)).blob()); url = cfUrl; }
  } catch (err) { if (state.cfShown === key && $('#cfViewer')) $('#cfViewer').innerHTML = `<p class="muted small" style="padding:14px">Could not load the preview: ${esc(err.message)}</p>`; return; }
  if (state.cfShown !== key || !$('#cfViewer')) return;
  if (/^image\//.test(f.type)) v.innerHTML = `<img src="${url}" alt="" style="max-width:100%;display:block;margin:0 auto">`;
  else if (/pdf/.test(f.type) || /\.pdf$/i.test(f.name)) v.innerHTML = `<iframe src="${url}" title="${esc(f.name)}"></iframe>`;
  else v.innerHTML = `<div class="empty" style="padding:30px 10px">${icon('file')}<h3>${esc(f.name)}</h3><p class="muted">This file type can't be previewed in the browser. Use the download button on the file.</p></div>`;
}
function cfMhtml(html, title) {
  html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:21cm 29.7cm;margin:1.2cm}${CF_CSS}.as-page.pgbox{padding:0;width:auto;height:auto;overflow:visible;display:block}.as-page.cf-fixed img{width:17.6cm;height:auto}@page WordSection2{size:29.7cm 21cm;mso-page-orientation:landscape;margin:1.2cm}</style></head><body>${html}</body></html>`;
  const parts = [];
  html = html.replace(/src="data:([^;"]+);base64,([^"]+)"/g, (m, mime, b64) => { const loc = `file:///C:/cf/img${parts.length + 1}.${/png/.test(mime) ? 'png' : 'jpg'}`; parts.push({ mime, b64, loc }); return `src="${loc}"`; });
  const wrap = x => x.replace(/.{76}/g, '$&\r\n'), B = '----=_NextPart_CF_' + Date.now();
  const out = ['MIME-Version: 1.0', `Content-Type: multipart/related; boundary="${B}"; type="text/html"`, '', `--${B}`, 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: base64', 'Content-Location: file:///C:/cf/a.htm', '', wrap(btoa(unescape(encodeURIComponent(html)))), ''];
  parts.forEach(p => out.push(`--${B}`, `Content-Type: ${p.mime}`, 'Content-Transfer-Encoding: base64', `Content-Location: ${p.loc}`, '', wrap(p.b64), ''));
  out.push(`--${B}--`, '');
  return new Blob([out.join('\r\n')], { type: 'application/msword' });
}
function cfPrintHTML(html, title) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4;margin:0}body{margin:0}${CF_CSS}</style></head><body>${html}</body></html>`);
  d.close();
  const imgs = [...d.images].map(m => m.complete ? null : new Promise(r => { m.onload = m.onerror = r; })).filter(Boolean);
  Promise.all(imgs).then(() => setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 250));
}
/* ---------- Seminar: Topics List (portrait) + Grade Sheet (landscape), in the department's SOP format ---------- */
const cfSemQs = c => cfQs({ topics: c.seminarTopics });
function cfSemPages(c) {
  const q = cfSemQs(c); if (!q.length) return [];
  const dep = String(c.department).replace(/^Department of\s+/i, '');
  const topList = `<table class="sh"><colgroup><col><col></colgroup><tr><td>Course Name: ${esc(c.name)}</td><td style="text-align:right">Course Code: ${esc(c.code)}</td></tr><tr><td colspan="2">Department: ${esc(dep)}</td></tr><tr><td colspan="2">Name of the Faculty: ${esc(c.faculty)}</td></tr></table>`;
  const topGrade = `<table class="sh"><colgroup><col><col></colgroup><tr><td>Course Name: ${esc(c.name)}</td><td style="text-align:right">Course Code: ${esc(c.code)}</td></tr><tr><td>Department: ${esc(dep)}</td><td style="text-align:right">Name of the faculty: ${esc(c.faculty)}</td></tr></table>`;
  const list = cfPaged({
    land: false, lhEvery: true, cols: ['6%', '21%', '17%', '41%', '15%'],
    top: topList, title: '<h4 class="u">LIST OF TOPICS FOR STUDENT CLASS SEMINAR</h4>',
    head: '<thead><tr><th>S. No</th><th>Name</th><th>Reg. No</th><th>Topic</th><th>Signature of Student</th></tr></thead>',
    rows: cfRows(c, q).map(r => `<tr><td class="n">${r.i + 1}</td><td style="text-align:left">${esc(r.name)}</td><td style="text-align:left;white-space:nowrap">${esc(r.reg)}</td><td>${esc(r.t)}</td><td></td></tr>`),
    sig: cfSig('Signature of Course Handling Faculty', 'Signature of HoD'),
  });
  const grade = cfPaged({
    land: true, lhEvery: true, tcls: 'gr', cols: ['4%', '14%', '11%', '21%', '8%', '8%', '8%', '8%', '7%', '11%'],
    top: topGrade, title: '<h4 class="u">STUDENT CLASS SEMINAR GRADE SHEET</h4>',
    head: '<thead><tr><th>S. No</th><th>Name</th><th>Reg. No</th><th>Topic</th><th>Criteria 1 (5)</th><th>Criteria 2 (5)</th><th>Criteria 3 (5)</th><th>Criteria 4 (5)</th><th>Total (20)</th><th>Feedback*</th></tr></thead>',
    rows: cfRows(c, q).map(r => `<tr><td class="n">${r.i + 1}</td><td style="text-align:left">${esc(r.name)}</td><td style="text-align:left;white-space:nowrap">${esc(r.reg)}</td><td>${esc(r.t)}</td>${'<td></td>'.repeat(6)}</tr>`),
    sig: cfSig('Subject Handling Faculty', 'HoD'),
  });
  return [...list, ...grade];
}
function cfSemCheck() {
  const c = state.cf;
  if (!c.code.trim() || !c.name.trim() || !c.faculty.trim()) { toast('Fill the Subject Code, Subject Name and Faculty first', 'err'); return null; }
  if (!cfSemQs(c).length) { toast('Add the seminar topics first (upload the file or type one per line)', 'err'); return null; }
  return c;
}
function cfSemPrint() { const c = cfSemCheck(); if (c) cfPrintHTML(cfSemPages(c).join(''), cfFileName(c) + '_Seminar'); }
function cfSemWord() { const c = cfSemCheck(); if (!c) return; downloadBlob(cfMhtml(cfSemPages(c).join(''), 'Seminar'), cfFileName(c) + '_Seminar.doc'); toast('Word document downloaded'); }

function cfAssignCheck(i) {
  const c = state.cf, a = c.assignments[i];
  if (!c.code.trim() || !c.name.trim() || !c.faculty.trim()) { toast('Fill the Subject Code, Subject Name and Faculty first', 'err'); return null; }
  if (!cfQs(a).length) { toast('Type the assignment questions first (one per line)', 'err'); return null; }
  return a;
}
function cfAssignPrint(i) { const a = cfAssignCheck(i); if (a) cfPrintHTML(cfAssignHTML(state.cf, a), cfFileName(state.cf) + '_Assignment_' + a.no); }
function cfAssignWord(i) { const a = cfAssignCheck(i); if (!a) return; downloadBlob(cfMhtml(cfAssignHTML(state.cf, a), 'Assignment ' + a.no), `${cfFileName(state.cf)}_Assignment_${slug(a.no)}.doc`); toast('Word document downloaded'); }
function cfDone(c) { return cfVis(c).filter(x => cfCount(c, x.id)).length; }
function cfTotalSize(c) { let n = 0; CF_SECTIONS.forEach(x => (c.files[x.id] || []).forEach(f => { n += (f.data || '').length + (f.kind ? cfAfSize(f) : 0); })); return n; }
function cfFileName(c) { return `Course_File_${slug(c.code || c.name)}`; }
function cfIcon(f) { return /^image\//.test(f.type) ? 'file' : /pdf/.test(f.type) ? 'file' : 'archive'; }

function cfNeed(c) {
  if (!c.code.trim() || !c.name.trim() || !c.faculty.trim()) { toast('Fill the Subject Code, Subject Name and Faculty first', 'err'); return false; }
  return true;
}
async function cfPrint(c) { if (!cfNeed(c)) return; try { await cfCpEnsure(c); } catch (e) { toast('Could not load the course plan PDF: ' + e.message, 'err'); } cfPrintHTML(cfPages(c).join(''), cfFileName(c)); }
async function cfEmbed(html) {
  const urls = [...new Set([...html.matchAll(/src="([^"]*assets\/cf\/[^"]+)"/g)].map(m => m[1]))];
  for (const u of urls) { const blob = await (await fetch(u)).blob(), data = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }); html = html.split(u).join(data); }
  return html;
}
async function cfWord(c) { if (!cfNeed(c)) return; try { await cfCpEnsure(c); downloadBlob(cfMhtml(await cfEmbed(cfPages(c).join('')), c.name), cfFileName(c) + '.doc'); toast('Word document downloaded'); } catch (e) { toast('Could not build the Word file: ' + e.message, 'err'); } }

/* ---------- editor ---------- */
function pageCourseFile() {
  if (!state.cf) state.cf = cfBlank();
  setTimeout(() => { cfFitPages(); cfLoadViewer(); cfPvEnhance(); setTimeout(() => { const e = $('#cfPreview'); if (e) e.classList.remove('cf-anim'); }, 1500); }, 0);
  const c = state.cf, back = (state.cfCtx && state.cfCtx.back) || '#/iqac/reports';
  return `<style>${EV_DOC_CSS}${CF_CSS}</style>
  ${pageHead('Course File', `<b>${esc(c.department)}</b> · ${esc(c.school)} · <a href="${back}">← Back to course files</a>`,
    `<button class="btn" data-action="cf-new">${icon('plus')} New Subject</button><button class="btn" data-action="cf-word" title="All the files and sheets together, in the SOP format">${icon('download')} Word (all)</button><button class="btn" data-action="cf-print" title="All the files and sheets together, in the SOP format">${icon('printer')} Print / PDF (all)</button><button class="btn primary" data-action="cf-save">${icon('check')} Save Course File</button>`)}
  <div class="mom-layout"><div id="cfForm">${cfFormHTML()}</div>
    <div class="card mom-preview-card"><div class="cf-pvh"><div><h3>Preview</h3><div class="muted small" id="cfPvSub">${esc(c.name || 'New subject')}</div></div><div class="cf-ringw" title="Items ready"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="15"/><circle id="cfRingC" class="fg" cx="18" cy="18" r="15" stroke-dasharray="94.25" stroke-dashoffset="94.25"/></svg><b id="cfRingT">0/${cfVis(c).length}</b></div></div><div id="cfPreview" class="cf-prev cf-anim">${cfPreviewHTML(state.cf)}</div></div></div>`;
}
function cfField(k, label, ph = '', type = 'text') { return `<div class="field"><label>${label}</label><input class="mom-input" data-cf="${k}" type="${type}" value="${esc(state.cf[k] ?? '')}" placeholder="${esc(ph)}"></div>`; }
function cfFormHTML() {
  const c = state.cf, staff = deptStaff(c.department).map(s => s.name), used = Math.round(cfTotalSize(c) / CF_MAX_TOTAL * 100);
  return `
  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>1. Subject Details</h3><span class="muted small">Everything below is kept under this subject</span></div>
    <div class="form-grid">
      ${cfField('code', 'Subject Code', 'e.g. 24VCC501')}
      ${cfField('name', 'Subject Name', 'e.g. Screenplay Writing')}
      <div class="field"><label>Faculty</label><input class="mom-input" data-cf="faculty" list="cfStaff" value="${esc(c.faculty)}" placeholder="Faculty name"><datalist id="cfStaff">${staff.map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
      ${cfField('className', 'Class', 'e.g. III Year BSc Visual Communication')}
      <div class="field"><label>Subject type</label><select class="mom-input" data-cf="stype">${options(CF_STYPES, c.stype || 'Theory')}</select></div>
      <div class="field"><label>Semester</label><select class="mom-input" data-cf="semester">${options(CF_SEMS, c.semester)}</select></div>
      ${cfField('year', 'Academic Year', '2025-26')}
      ${cfField('credits', 'Credits', 'e.g. 4')}
    </div></div>

  <div class="card" style="margin-bottom:18px"><div class="card-head"><h3>2. Course File Contents</h3><span class="muted small">${cfDone(c)} of ${cfVis(c).length} items ready · storage used ${used}%</span></div>
    <div class="cf-grid">${cfVis(c).map(x => cfSecHTML(x)).join('')}</div></div>

  <div class="card"><div class="card-head"><h3>3. Remarks</h3></div>
    <textarea class="mom-input" rows="3" data-cf="notes" placeholder="Anything to record about this course file (optional)">${esc(c.notes)}</textarea></div>`;
}
function cfSecHTML(x) {
  const c = state.cf, fl = c.files[x.id] || [], n = cfCount(c, x.id);
  const books = x.id === 'textbook' ? `<div class="cf-books">${c.books.map((b, i) => `<div class="cf-book"><input class="mom-input" data-cf-book="${i}" data-k="title" value="${esc(b.title)}" placeholder="Book title"><input class="mom-input" data-cf-book="${i}" data-k="author" value="${esc(b.author)}" placeholder="Author(s)"><input class="mom-input" data-cf-book="${i}" data-k="publisher" value="${esc(b.publisher)}" placeholder="Publisher"><input class="mom-input" data-cf-book="${i}" data-k="edition" value="${esc(b.edition)}" placeholder="Edition"><input class="mom-input" data-cf-book="${i}" data-k="yr" value="${esc(b.yr)}" placeholder="Year"><button class="act del" data-action="cf-book-del" data-i="${i}" title="Remove book">${icon('trash')}</button></div>`).join('')}
    <button class="btn sm" data-action="cf-book-add">${icon('plus')} Add another book</button></div>` : '';
  const sem = x.id === 'seminar' ? `<div class="cf-books"><div class="muted small">Upload the topics file (or type the topics) — the Topics List and the Grade Sheet are made in the department's Seminar format with the subject details above. Every student of the class gets a topic with the name and register number filled in.</div>${cfClsPick(c)}<textarea class="mom-input" rows="6" data-cf="seminarTopics" placeholder="One topic per line">${esc(c.seminarTopics || '')}</textarea><div class="btn-group"><label class="btn sm primary" style="cursor:pointer">${icon('upload')} Upload Topics (PDF / Word) → SOP sheets<input type="file" accept=".pdf,.docx,.txt,application/pdf" hidden data-change="cf-semq"></label><button class="btn sm" data-action="cf-sem-word">${icon('download')} Word</button><button class="btn sm" data-action="cf-sem-print">${icon('printer')} Print / PDF</button></div></div>` : '';
  const tt = x.id === 'timetable' ? cfTtHTML(c) : x.id === 'namelist' ? cfNlHTML(c) : x.id === 'courseplan' ? cfCpHTML(c) : AF_SECS.includes(x.id) ? cfAfHTML(c, x.id) : '';
  const asg = x.id === 'assignment' ? `<div class="cf-books"><div class="muted small">Upload the questions file (or type them) — the sheet is made in the department's Assignment format with the subject details above. Every student of the class gets a question with the name and register number filled in.</div>${cfClsPick(c)}${(c.assignments || []).map((a, i) => `<div class="cf-asg"><div class="cf-asg-h"><label class="small"><b>Assignment No</b> <input class="mom-input" style="width:70px;display:inline-block" data-cf-as="${i}" data-k="no" value="${esc(a.no)}"></label><span class="muted small cf-qn" data-qn="${i}">${cfQs(a).length} questions</span><span style="flex:1"></span><button class="btn sm" data-action="cf-as-word" data-i="${i}">${icon('download')} Word</button><button class="btn sm" data-action="cf-as-print" data-i="${i}">${icon('printer')} Print / PDF</button><button class="act del" data-action="cf-as-del" data-i="${i}" title="Remove">${icon('trash')}</button></div><textarea class="mom-input" rows="6" data-cf-as="${i}" data-k="topics" placeholder="One question / topic per line&#10;Define research methodology and its features&#10;Utilities of research">${esc(a.topics)}</textarea></div>`).join('')}<div class="btn-group"><label class="btn sm primary" style="cursor:pointer">${icon('upload')} Upload Questions (PDF / Word) → SOP sheet<input type="file" accept=".pdf,.docx,.txt,application/pdf" hidden data-change="cf-asq"></label><button class="btn sm" data-action="cf-as-add">${icon('plus')} Type questions</button></div></div>` : '';
  return `<div class="cf-sec ${n ? 'ok' : ''} ${cfSel() === x.id ? 'sel' : ''}" data-sec="${x.id}"><div class="cf-sec-h" data-action="cf-sel" data-sec="${x.id}" style="cursor:pointer" title="Click to preview"><div><b>${x.name}</b><div class="muted small">${x.hint}</div></div>
      <span class="badge ${n ? 'b-green' : 'b-amber'}">${CF_FIXED[x.id] ? 'Included' : n ? n + (n === 1 ? ' item' : ' items') : 'Pending'}</span></div>
    ${books}${asg}${sem}${tt}
    ${fl.length && !AF_SECS.includes(x.id) ? `<div class="cf-files">${fl.map((f, i) => `<div class="cf-file">${icon(cfIcon(f))}<span class="cf-fn" title="${esc(f.name)}">${esc(f.name)}</span><span class="muted small">${fmtSize(f.size)}</span><button class="act" data-action="cf-dl" data-sec="${x.id}" data-i="${i}" title="Download">${icon('download')}</button><button class="act del" data-action="cf-file-del" data-sec="${x.id}" data-i="${i}" title="Remove">${icon('trash')}</button></div>`).join('')}</div>` : ''}
    ${CF_FIXED[x.id] ? `<div class="btn-group"><span class="badge b-green">${icon('check')} Included in print &amp; download</span><button class="btn sm" data-action="cf-fixed-print" data-sec="${x.id}">${icon('printer')} Print / PDF</button></div>` : ''}
    <label class="btn sm" style="cursor:pointer;display:none">${icon('upload')} ${x.id === 'textbook' ? 'Upload Text Book' : x.id === 'assignment' || x.id === 'seminar' ? 'Attach a file (optional)' : 'Upload ' + x.name}<input type="file" multiple hidden data-change="cf-up" data-sec="${x.id}"></label></div>`;
}
function cfPrev(full) {
  const el = $('#cfPreview'); if (!el) return;
  const c = state.cf, f = cfSecFile(c), key = cfSel() + ':' + (f ? f.id : 'none'), on = el.querySelector('.cf-tab.on');
  const same = !full && on && on.dataset.sec === cfSel() && $('#cfPvBody') && !$('#cfPvBody .empty') && (!f || state.cfShown === key) && (!!f === !!$('#cfViewer'));
  if (same) {
    const t = $('#cfPvTop'); if (t) t.innerHTML = cfPvTop(c);
    const s = $('#cfPvSheets'); if (s) s.innerHTML = cfSheets(c);
  } else { el.innerHTML = cfPreviewHTML(c); el.classList.add('cf-anim'); clearTimeout(el._an); el._an = setTimeout(() => el.classList.remove('cf-anim'), 1500); cfLoadViewer(); }
  cfFitPages(); cfPvEnhance();
  { const on = $('#cfRail .cf-tab.on'); if (on && !same) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
  $$('.cf-sec').forEach(s => s.classList.toggle('sel', s.dataset.sec === cfSel()));
  $$('.cf-qn').forEach(s => { const a = c.assignments[+s.dataset.qn]; if (a) s.textContent = cfQs(a).length + ' questions'; });
}
function cfFitPages() { const b = $('#cfPvBody'); if (!b) return; const w = b.clientWidth - 32, k = state.cfZoom || 1; $$('#cfPvBody .pgbox').forEach(p => { p.style.zoom = Math.min(1, w / (p.classList.contains('WordSection2') ? 1123 : 794)) * k; }); }
window.addEventListener('resize', () => cfFitPages());
function cfPrevAfter() { /* form was re-drawn: re-mark the selected card */ setTimeout(() => $$('.cf-sec').forEach(s => s.classList.toggle('sel', s.dataset.sec === cfSel())), 0); }
let cfTimer;
function cfRefresh() { cfPrev(); cfPrevAfter(); if ($('#cfForm')) { const y = $('#main') ? $('#main').scrollTop : 0; $('#cfForm').innerHTML = cfFormHTML(); if ($('#main')) $('#main').scrollTop = y; } }

document.addEventListener('input', ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.closest || !t.closest('#cfForm')) return;
  if (t.dataset.cf === 'stype') { c.stype = t.value; c.stManual = true; cfRefresh(); cfPrev(true); return; }
  if (t.dataset.cf) { c[t.dataset.cf] = t.value; if (['className', 'semester', 'year', 'department'].includes(t.dataset.cf)) { cfApplyAutoClass(c); cfNlSync(); } }
  else if (t.dataset.cfAs !== undefined) c.assignments[+t.dataset.cfAs][t.dataset.k] = t.value;
  else if (t.dataset.cfBook !== undefined) c.books[+t.dataset.cfBook][t.dataset.k] = t.value;
  else if (t.dataset.afTitle !== undefined) { const [s, i] = t.dataset.afTitle.split('|'); if (c.files[s] && c.files[s][+i]) c.files[s][+i].title = t.value; }
  else if (c.syl && t.dataset.sy !== undefined) cfSylSet(c, t.dataset.sy, t.value);
  else if (c.cp && c.cp.mode === 'docx' && t.dataset.cp !== undefined) c.cp.kv[t.dataset.cp] = t.value;
  else if (c.tt && t.dataset.tt !== undefined) c.tt[t.dataset.tt] = t.value;
  else if (c.tt && t.dataset.ttC !== undefined) c.tt.course[t.dataset.ttC] = t.value;
  else if (c.tt && t.dataset.ttCell !== undefined) c.tt.cells[t.dataset.ttCell] = t.value;
  else return;
  clearTimeout(cfTimer); cfTimer = setTimeout(cfPrev, 250);
});
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.dataset || t.dataset.change !== 'cf-up') return;
  const sec = t.dataset.sec, files = [...t.files]; t.value = '';
  for (const f of files) {
    try {
      let data, type = f.type || 'application/octet-stream', size = f.size;
      if (cfBig()) {
        if (f.size > CF_MAX_BIG) { toast(`“${f.name}” is ${fmtSize(f.size)} — the limit is 50 MB per file.`, 'err'); continue; }
        toast(`Uploading “${f.name}” (${fmtSize(f.size)})…`);
        const path = await cfUploadBig(f);
        c.files[sec].push({ id: Store.uid('f'), name: f.name, type, size, path }); cfRefresh(); continue;
      }
      if (/^image\//.test(type) && f.size > 250 * 1024) { data = await evCompress(f, 1800, 0.8); type = 'image/jpeg'; size = Math.round(data.length * .75); }
      else data = await readFile(f);
      if (data.length > CF_MAX_FILE * 1.34) { toast(`“${f.name}” is ${fmtSize(f.size)} — files above 1.5 MB need the cloud database to be connected (Settings). Compress it or connect Supabase.`, 'err'); continue; }
      if (cfTotalSize(c) + data.length > CF_MAX_TOTAL) { toast(`This subject's storage is full — remove a file before adding “${f.name}”.`, 'err'); break; }
      c.files[sec].push({ id: Store.uid('f'), name: f.name, type, size, data });
    } catch (err) { toast(`Could not upload “${f.name}”: ${err.message || 'read error'}`, 'err'); }
  }
  cfRefresh();
});

/* ---------- read the questions out of an uploaded file (PDF, Word .docx or text) ---------- */
const CF_PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
function cfLoadPdfJs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = CF_PDFJS + 'pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = CF_PDFJS + 'pdf.worker.min.js'; res(window.pdfjsLib); };
    s.onerror = () => rej(new Error('Could not load the PDF reader (check the internet connection)'));
    document.head.appendChild(s);
  });
}
async function cfPdfText(file) {
  const lib = await cfLoadPdfJs(), pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise, lines = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const items = (await (await pdf.getPage(n)).getTextContent()).items.filter(i => i.str.trim());
    /* A numbered table: the S.No column gives the rows, and every text line goes to the nearest number (a number sits in the middle of a wrapped, 2-line topic) */
    const nums = items.filter(i => /^\d{1,3}$/.test(i.str.trim()));
    if (nums.length >= 3) {
      const xs = nums.map(i => i.transform[4]).sort((a, b) => a - b), mx = xs[xs.length >> 1];
      const col = nums.filter(i => Math.abs(i.transform[4] - mx) < 12).sort((a, b) => b.transform[5] - a.transform[5]);
      if (col.length >= 3) {
        const gaps = col.slice(1).map((r, k) => col[k].transform[5] - r.transform[5]).sort((a, b) => a - b), pitch = gaps[gaps.length >> 1] || 20;
        const top = col[0].transform[5] + pitch * 0.62, bot = col[col.length - 1].transform[5] - pitch * 0.62, rows = col.map(q => ({ n: q.str.trim(), t: [] }));
        items.filter(i => !col.includes(i) && i.transform[4] > mx + 20 && i.transform[5] <= top && i.transform[5] >= bot).forEach(i => {
          let best = 0, bd = 1e9; col.forEach((q, k) => { const d = Math.abs(q.transform[5] - i.transform[5]); if (d < bd) { bd = d; best = k; } });
          rows[best].t.push(i);
        });
        rows.forEach(r => {
          const lns = []; r.t.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]).forEach(i => { const g = lns.find(q => Math.abs(q.y - i.transform[5]) < 3); if (g) g.t.push(i); else lns.push({ y: i.transform[5], t: [i] }); });
          lines.push(r.n + ' ' + lns.map(g => g.t.sort((a, b) => a.transform[4] - b.transform[4]).map(i => i.str.trim()).join(' ')).join(' '));
        });
        continue;
      }
    }
    const rows = [];
    items.sort((a, b) => b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4]);
    items.forEach(i => { const y = i.transform[5], r = rows.find(q => Math.abs(q.y - y) < 3); if (r) r.t.push(i); else rows.push({ y, t: [i] }); });
    rows.sort((a, b) => b.y - a.y).forEach(r => lines.push(r.t.sort((a, b) => a.transform[4] - b.transform[4]).map(i => i.str.trim()).join(' ')));
  }
  return lines.join('\n');
}
async function cfDocxText(file) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let e = buf.length - 22; while (e > 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e <= 0) throw new Error('This is not a Word (.docx) file');
  let p = dv.getUint32(e + 16, true);
  for (let n = dv.getUint16(e + 10, true); n > 0; n--) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl));
    if (name === 'word/document.xml') {
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = buf.subarray(start, start + csize);
      const xml = method === 0 ? new TextDecoder().decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      return xml.split('</w:p>').map(par => (par.match(/<w:t[^>]*>[^<]*<\/w:t>|<w:tab\/>/g) || []).map(t => t === '<w:tab/>' ? ' ' : t.replace(/<[^>]+>/g, '')).join('')).join('\n')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('Could not read this Word file');
}
async function cfFileText(file) {
  const n = file.name.toLowerCase();
  if (/\.pdf$/.test(n) || file.type === 'application/pdf') return cfPdfText(file);
  if (/\.docx$/.test(n)) return cfDocxText(file);
  if (/\.(txt|csv|md)$/.test(n) || /^text\//.test(file.type)) return file.text();
  throw new Error('Use a PDF, Word (.docx) or text file');
}
/* the questions, without numbers, column headings, course details and signatures */
const CF_SKIP = /^(course\s*code|course\s*name|name of the course|assignment\s*no|s\.?\s*no\b|reg\.?\s*no|name of the student|topic of the assignment|submitted on|marks\s*secured|remarks|staff\s*in\s*charge|hod\b|head of|rathinam|page\s*\d+|signature of|subject handling|department\b|name of the faculty|list of topics|student class seminar)/i;
function cfParseQs(text) {
  const CLOSE = '\u0000';   /* a signature line ends the list: whatever follows (e.g. the next sheet's headings) is not part of the last question */
  const lines = [];
  String(text).split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).forEach(l => {
    if (/^(signature of|staff\s*in\s*charge|hod\b|subject handling)/i.test(l)) lines.push(CLOSE);
    else if (!CF_SKIP.test(l) && !/^(marks|secured)$/i.test(l)) lines.push(l);
  });
  const num = /^(?:q(?:uestion)?\.?\s*)?(\d{1,3})\s*[.):\-]?\s+(?=\S)/i, lone = /^\d{1,3}$/;   /* "12 text", or a number alone on its line (its text is on the line before or after) */
  const items = [];
  let done = false;   /* the same list repeated further down (e.g. a grade sheet) starts again at 1 — ignore it */
  if (lines.filter(l => num.test(l) || lone.test(l)).length >= 2) lines.forEach(l => {
    if (done) return;
    const last = items[items.length - 1];
    if (l === CLOSE) { if (last) last.closed = true; return; }
    const nn = lone.test(l) ? +l : num.test(l) ? +l.match(num)[1] : 0;
    if (nn === 1 && items.length > 1) { done = true; return; }
    if (lone.test(l)) {
      if (last && last.cont && last.n + 1 === +l) { items.push({ n: +l, t: last.cont }); last.t = last.t.slice(0, last.t.length - last.cont.length - 1); last.cont = ''; }   /* the text came before its number */
      else items.push({ n: +l, t: '' });
    } else if (num.test(l)) items.push({ n: +l.match(num)[1], t: l.replace(num, '') });
    else if (last && !last.closed) { last.t = (last.t + ' ' + l).trim(); if (!last.cont) last.cont = l; else last.cont = ''; }
  });
  else lines.filter(l => l !== CLOSE && !/^[\d\s.]+$/.test(l)).forEach(l => items.push({ n: 0, t: l }));
  return items.map(i => i.t.trim()).filter(q => q.length > 2);
}
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.dataset || !['cf-asq', 'cf-semq'].includes(t.dataset.change) || !t.files[0]) return;
  const isSem = t.dataset.change === 'cf-semq';
  const f = t.files[0]; t.value = '';
  try {
    toast(`Reading questions from “${f.name}”…`);
    const qs = cfParseQs(await cfFileText(f));
    if (!qs.length) return toast('No questions found in this file — type them in the box instead', 'err');
    if (isSem) { c.seminarTopics = qs.join('\n'); state.cfSel = 'seminar'; }
    else { const a = c.assignments; a.push({ id: Store.uid('as'), no: String(a.length + 1), topics: qs.join('\n') }); state.cfSel = 'assignment'; }
    state.cfFile = 0;
    cfRefresh(); cfPrev(true);
    toast(`${qs.length} questions read — check them, then print or download the sheet`);
  } catch (err) { toast(err.message || 'Could not read the file', 'err'); }
});

/* ---------- Time Table: read the department time table (PDF), keep only this subject's hours, show it in the SOP format ---------- */
const CF_TT_HOURS = ['I 09:30 AM to 10:25 AM', 'II 10:25 AM to 11:20 AM', '11:20 AM to 11:40 AM', 'III 11:40 AM to 12:30 PM', '12:30 PM to 01:30 PM', 'IV 01:30 PM to 02:20 PM', 'V 02:20 PM to 03:10 PM', '03:10 PM to 03:30 PM', 'VI 03:30 PM to 04:20 PM'];
const CF_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const cfNorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
function cfBreakName(label) {
  const m = String(label).match(/(\d{1,2}):(\d{2})\s*(AM|PM)\s*to\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i); if (!m) return 'Break';
  const mins = (h, mi, ap) => ((+h % 12) + (/pm/i.test(ap) ? 12 : 0)) * 60 + +mi;
  return mins(m[4], m[5], m[6]) - mins(m[1], m[2], m[3]) < 30 ? 'Tea Break' : 'Lunch Break';
}
function cfTtCols(labels) { return labels.map(l => /^(I{1,3}|IV|VI{0,3}|IX|X)\s+\d/.test(l) ? { t: 'h', label: l } : { t: 'b', label: l, name: cfBreakName(l) }); }
function cfTtBlank(c) {
  const ini = String(c.name || '').split(/\s+/).filter(w => /^[A-Za-z]/.test(w) && !/^(of|and|the|in)$/i.test(w)).map(w => w[0].toUpperCase()).join('') || 'SUB';
  return { deptLine: 'Department of ' + String(c.department).replace(/^Department of\s+/i, ''), ayLine: '', classLine: 'Class : ', cols: cfTtCols(CF_TT_HOURS), days: [...CF_DAYS], raw: {}, cells: {}, courses: [], course: { abbr: ini, code: c.code || '', title: c.name || '', L: '', T: '', P: '', C: '', TH: '', faculty: c.faculty || '', venue: '' } };
}
/* every page of the PDF (a department time table has one page per class) */
async function cfPdfPages(file) {
  const lib = await cfLoadPdfJs(), pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise, pages = [];
  for (let n = 1; n <= pdf.numPages; n++) { const pg = await pdf.getPage(n); pages.push((await pg.getTextContent()).items.filter(i => i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width }))); }
  return pages;
}
function cfTtLines(items) {
  const rows = []; items.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach(i => { const r = rows.find(q => Math.abs(q.y - i.y) < 3); if (r) r.t.push(i); else rows.push({ y: i.y, t: [i] }); });
  return rows.map(r => ({ y: r.y, items: r.t.sort((a, b) => a.x - b.x), text: r.t.sort((a, b) => a.x - b.x).map(i => i.s).join(' ') }));
}
const cfTitleCase = s => s !== s.toUpperCase() ? s : s.toLowerCase().split(' ').map((w, i) => i && /^(of|and|the|in|for|with)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
/* one page = one class: its grid, its course table and its heading lines */
function cfParseTT(items) {
  const dayRe = /^(mon|tues|wednes|thurs|fri|satur|sun)day$/i;
  const dayItems = items.filter(i => dayRe.test(i.s)).sort((a, b) => b.y - a.y);
  if (dayItems.length < 3) throw new Error('Could not find the days (Monday…Friday) of a time table on this page');
  const topDay = dayItems[0].y, lastDay = dayItems[dayItems.length - 1].y, dayRight = Math.max(...dayItems.map(i => i.x + i.w));
  const hd = items.find(i => /^Day\b/.test(i.s)), y0 = hd ? hd.y : topDay + 40;
  /* hour / break columns from the heading row */
  const hdr = items.filter(i => i.y > topDay + 10 && i.y <= y0 + 30 && i.x + i.w / 2 > dayRight + 8 && !/^(Day|↓)/.test(i.s)).sort((a, b) => (a.x + a.w / 2) - (b.x + b.w / 2));
  const groups = []; hdr.forEach(i => { const ct = i.x + i.w / 2, g = groups[groups.length - 1]; if (g && ct - g.c < 30) { g.items.push(i); g.c = g.items.reduce((s, q) => s + q.x + q.w / 2, 0) / g.items.length; } else groups.push({ c: ct, items: [i] }); });
  if (groups.length < 3) throw new Error('Could not read the hours (I, II, III …) of the time table');
  const labels = groups.map(g => g.items.sort((a, b) => b.y - a.y).map(i => i.s).join(' ').replace(/\s+/g, ' '));
  const cols = cfTtCols(labels).map((x, i) => ({ ...x, c: groups[i].c }));
  const days = dayItems.map(i => i.s[0].toUpperCase() + i.s.slice(1).toLowerCase());
  /* cells */
  const raw = {};
  items.filter(i => i.y <= topDay + 12 && i.y >= lastDay - 16 && !dayRe.test(i.s)).forEach(i => {
    const ct = i.x + i.w / 2; let ci = -1, bd = 40; cols.forEach((x, k) => { const d = Math.abs(x.c - ct); if (d < bd) { bd = d; ci = k; } });
    if (ci < 0 || cols[ci].t === 'b') return;
    let di = -1, dd = 16; dayItems.forEach((q, k) => { const d = Math.abs(q.y - i.y); if (d < dd) { dd = d; di = k; } });
    if (di < 0) return;
    const key = days[di] + '|' + ci; raw[key] = ((raw[key] || '') + ' ' + i.s).trim();
  });
  /* the course table under the grid (wrapped titles / faculty names continue on the next line) */
  const ab = items.find(i => /^Abbreviation$/i.test(i.s)), sig = items.find(i => /^(Subject Handling|Timetable Coordinator|With effect)/i.test(i.s));
  const courses = [];
  if (ab) {
    const sub = items.filter(i => /^[LTPC]$/.test(i.s) && i.y < ab.y && i.y > ab.y - 25), subY = sub.length ? sub[0].y : ab.y - 12;
    const anchors = {}; sub.forEach(i => { anchors[i.s] = i.x + i.w / 2; }); const th = items.find(i => /^TH/.test(i.s) && i.y < ab.y + 15 && i.y > ab.y - 15); if (th) anchors.TH = th.x + th.w / 2;
    /* Rows are found from the L / T / P / C numbers (they sit in the middle of each row); every other cell goes to the nearest row
       and to its column by the position of the column heading — so wrapped titles and abbreviations like "DOC - TP" stay in their row. */
    const hdrX = re => { const h = items.find(i => i.y < ab.y + 16 && i.y > ab.y - 16 && re.test(i.s)); return h ? h.x : null; };
    const fX = hdrX(/^Faculty/i), vX = hdrX(/^Venue/i), cX = hdrX(/^(Course Code|Course)$/i), lA = anchors.L;
    const body = items.filter(i => i.y < subY - 4 && (!sig || i.y > sig.y + 6));
    const rowYs = []; { const nums = body.filter(i => /^\d+$/.test(i.s) && ((lA != null && Math.abs(i.x + i.w / 2 - lA) < 10) || (anchors.TH != null && Math.abs(i.x + i.w / 2 - anchors.TH) < 10))).map(i => i.y).sort((a, b) => b - a); nums.forEach(y => { if (!rowYs.length || rowYs[rowYs.length - 1] - y > 6) rowYs.push(y); }); }
    let done = false;
    if (rowYs.length && fX != null && vX != null && cX != null) {
      const gap = rowYs.length > 1 ? Math.min(...rowYs.slice(1).map((y, k) => rowYs[k] - y)) : 20, maxd = Math.max(8, gap * 0.62), rows = rowYs.map(y => ({ y, items: [] }));
      body.forEach(i => { let best = null, bd = 1e9; rows.forEach(r => { const d = Math.abs(r.y - i.y); if (d < bd) { bd = d; best = r; } }); if (best && bd <= maxd) best.items.push(i); });
      const byPos = a => a.sort((p, q) => q.y - p.y || p.x - q.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
      rows.forEach(r => {
        const cr = { abbr: '', code: '', title: '', L: '', T: '', P: '', C: '', TH: '', faculty: '', venue: '' }, ti = [], ai = [], fa = [], ve = [];
        r.items.forEach(i => {
          const ct = i.x + i.w / 2;
          if (/^\d+$/.test(i.s) && Object.keys(anchors).some(a => Math.abs(anchors[a] - ct) < 14)) { let k = null, bd = 1e9; Object.keys(anchors).forEach(a => { const d = Math.abs(anchors[a] - ct); if (d < bd) { bd = d; k = a; } }); cr[k] = i.s; }
          else if (i.x >= vX - 6) ve.push(i);
          else if (i.x >= fX - 6) fa.push(i);
          else if (i.x < cX - 4) ai.push(i);
          else if (i.x < cX + 60 && /\d/.test(i.s) && !cr.code) cr.code = i.s;
          else ti.push(i);
        });
        cr.abbr = byPos(ai.sort((p, q) => p.x - q.x)); cr.title = byPos(ti); cr.faculty = byPos(fa); cr.venue = byPos(ve);
        if (cr.abbr && (cr.code || cr.title)) courses.push(cr);
      });
      done = courses.length > 0;
    }
    let prev = null, prevY = 0;
    if (!done) cfTtLines(items.filter(i => i.y < subY - 4 && (!sig || i.y > sig.y + 6))).forEach(ln => {
      const num = ln.items.filter(i => /^\d+$/.test(i.s)), txt = ln.items.filter(i => !/^\d+$/.test(i.s));
      if (txt.length >= 3 && /\d/.test(txt[1].s)) {
        const cr = { abbr: txt[0].s, code: txt[1].s, L: '', T: '', P: '', C: '', TH: '', title: '', faculty: '', venue: '' };
        if (txt.length >= 5) { cr.title = txt.slice(2, txt.length - 2).map(i => i.s).join(' '); cr.faculty = txt[txt.length - 2].s; cr.venue = txt[txt.length - 1].s; cr._fx = txt[txt.length - 2].x; }
        else if (txt.length === 4) { cr.title = txt[2].s; cr.faculty = txt[3].s; cr._fx = txt[3].x; }
        else cr.title = txt[2].s;
        num.forEach(i => { let k = null, bd = 1e9; Object.keys(anchors).forEach(a => { const d = Math.abs(anchors[a] - (i.x + i.w / 2)); if (d < bd) { bd = d; k = a; } }); if (k) cr[k] = i.s; });
        courses.push(cr); prev = cr; prevY = ln.y;
      } else if (prev && prevY - ln.y < 18) {   /* a wrapped line of the row above */
        txt.forEach(i => { if (prev._fx != null && i.x >= prev._fx - 6) prev.faculty = (prev.faculty + ' ' + i.s).trim(); else prev.title = (prev.title + ' ' + i.s).trim(); });
        prevY = ln.y;
      }
    });
    courses.forEach(x => { delete x._fx; x.title = x.title.replace(/(\s*[-–]\s*)+$/, '').trim(); });
  }
  /* the heading lines, written the way the SOP time table has them */
  const top = cfTtLines(items.filter(i => i.y > y0 + 30)).map(l => l.text);
  const dep = top.find(l => /^department\b/i.test(l)) || top.find(l => /department|school|faculty of/i.test(l)) || top[0] || '';
  const ayRaw = top.find(l => /AY\b|20\d\d\s*[–-]\s*20\d\d|semester/i.test(l)) || '';
  const yrs = ayRaw.match(/(20\d\d)\s*[–-]\s*(20\d\d)/), sem = ayRaw.match(/20\d\d\s*\/\s*(Even|Odd)\b/i) || ayRaw.match(/\b(Even|Odd)\b(?!\s*\))/i);
  const clsRaw = top.find(l => /^class\s*[(:]/i.test(l)) || top.find(l => /^class\b/i.test(l)) || '';
  const cm = clsRaw.match(/^Class\s*\([^)]*\)\s*:\s*(.*?)(?:\s*Class Tutor.*)?$/i);
  return {
    deptLine: cfTitleCase(dep), ayLine: /^AY\b/.test(ayRaw) || !yrs ? ayRaw : `AY ${yrs[1]} – ${yrs[2]}${sem ? ' – ' + sem[1][0].toUpperCase() + sem[1].slice(1).toLowerCase() + ' Semester' : ''}`,
    classLine: cm ? 'Class : ' + cm[1].replace(/[\s\/–-]+$/, '') : (clsRaw || 'Class : '), cols: cols.map(({ c, ...x }) => x), days, raw, courses,
  };
}
async function cfParseTTFile(file) {
  const pages = [], courses = []; let firstErr = '';
  (await cfPdfPages(file)).forEach(items => {
    try { const pg = cfParseTT(items); pg.courses.forEach(x => courses.push({ ...x, pg: pages.length })); const { courses: _c, ...rest } = pg; pages.push(rest); }
    catch (e) { firstErr = firstErr || e.message; }
  });
  if (!pages.length) throw new Error(firstErr || 'No time table found in this PDF');
  return { pages, courses };
}
const cfWordsOf = s => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^(and|the|for|with|core|elective|practical|theory|course|lab)$/.test(w));
/* which abbreviations does a cell hold? ("DIR / AR - P" → DIR, AR - P; the longest abbreviation is taken first) */
function cfCellAbbrs(text, abbrs) {
  let t = ' ' + String(text).replace(/\s+/g, ' ') + ' '; const out = [];
  [...new Set(abbrs)].sort((a, b) => b.length - a.length).forEach(a => {
    const re = new RegExp('(^|[\\s,/&+])' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '(?=$|[\\s,/&+])');
    if (re.test(t)) { out.push(a); t = t.replace(re, ' '); }
  });
  return out;
}
/* the course of the file that matches this subject's name / code (best match over ALL pages); -1 if none */
function cfTtMatch(tt, c) {
  const nm = cfNorm(c.name), cd = String(c.code || '').toUpperCase(), cw = cfWordsOf(c.name); let best = -1, score = 0, ties = 0;
  tt.courses.forEach((x, i) => {
    const xt = cfNorm(x.title), xc = String(x.code || '').toUpperCase(); let s = 0;
    if (cd && xc === cd) s = 10;
    else if (nm && xt === nm) s = 9;
    else if (nm && xt && (xt.includes(nm) || nm.includes(xt))) s = 7;
    else if (cd && xc && xc.slice(2) === cd.slice(2)) s = 6;
    else { const tw = cfWordsOf(x.title), common = cw.filter(w => tw.includes(w)).length; if (cw.length && common) s = 4 * common / Math.max(cw.length, tw.length); }
    if (s > score) { score = s; best = i; ties = 1; } else if (s === score && s > 0) ties++;
  });
  tt.ties = ties;
  return score >= 2 ? best : -1;
}
/* take the heading lines, grid and course row of the chosen course, keep only its hours */
function cfTtApply(tt, c, idx) {
  if (idx == null) idx = cfTtMatch(tt, c);
  tt.matched = idx >= 0; if (idx < 0) idx = 0;
  const cr = tt.courses[idx];
  if (!cr) { tt.course = { abbr: '', code: c.code || '', title: c.name || '', L: '', T: '', P: '', C: '', TH: '', faculty: c.faculty || '', venue: '' }; tt.cells = {}; return tt; }
  const pg = tt.pages[cr.pg];
  tt.sel = idx; tt.deptLine = pg.deptLine; tt.ayLine = pg.ayLine; tt.classLine = pg.classLine; tt.cols = pg.cols; tt.days = pg.days;
  const abbrs = tt.courses.filter(x => x.pg === cr.pg).map(x => x.abbr); tt.cells = {};
  const twin = abbrs.filter(x => x === cr.abbr).length > 1, fac = String(cr.faculty || '').replace(/\b(Mr|Ms|Mrs|Dr|Prof)\.?\s+/gi, '').replace(/\s+/g, ' ').trim().toLowerCase();   /* the same abbreviation taught by two faculty: take the hours of this one */
  Object.keys(pg.raw).forEach(k => { if (cfCellAbbrs(pg.raw[k], abbrs).includes(cr.abbr) && (!twin || !fac || pg.raw[k].replace(/\s+/g, ' ').toLowerCase().includes(fac))) tt.cells[k] = cr.abbr; });
  const { pg: _p, ...course } = cr; tt.course = course;
  if (!c.stManual) { const L = +cr.L || 0, P = +cr.P || 0; c.stype = P > 0 && L === 0 ? 'Practical' : P > 0 ? 'Theory / Practical' : 'Theory'; }   /* from the L / T / P hours of the time table, until chosen by hand */
  c.tt = tt; cfApplyAutoClass(c);
  return tt;
}
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.dataset) return;
  if (t.dataset.change === 'cf-tt-master') { if (t.value !== '' && cfTtUseMaster(c, +t.value)) { state.cfSel = 'timetable'; cfRefresh(); cfPrev(true); } return; }
  if (t.dataset.change === 'cf-mtt' && t.files[0]) {
    const f = t.files[0], mode = t.dataset.mode; t.value = '';
    if (!cfIsMaster()) return toast('Only ' + CF_MASTER_EMAIL + ' can upload the master time table', 'err');
    try {
      toast('Reading the master time table “' + f.name + '”…');
      const tt = await cfParseTTFile(f), old = cfMaster();
      const m = mode === 'add' && old ? { pages: [...old.pages, ...tt.pages], courses: [...old.courses, ...tt.courses.map(x => ({ ...x, pg: x.pg + old.pages.length }))], files: [...(old.files || []), f.name] } : { pages: tt.pages, courses: tt.courses, files: [f.name] };
      m.updated = new Date().toISOString(); m.by = CF_MASTER_EMAIL; D().masterTT = m; Store.save(); cfRefresh();
      toast('Master time table saved: ' + m.courses.length + ' courses on ' + m.pages.length + ' page' + (m.pages.length === 1 ? '' : 's') + ' — everyone can now select from it');
    } catch (err) { toast(err.message || 'Could not read the time table', 'err'); }
    return;
  }
  if (t.dataset.change === 'cf-tt-course' && c.tt) { cfTtApply(c.tt, c, +t.value); cfRefresh(); return; }
  if (t.dataset.change !== 'cf-ttq' || !t.files[0]) return;
  const f = t.files[0]; t.value = '';
  try {
    toast(`Reading the time table “${f.name}”…`);
    const tt = await cfParseTTFile(f); cfTtApply(tt, c);
    const hits = Object.keys(tt.cells || {}).length;
    c.tt = tt; state.cfSel = 'timetable'; state.cfFile = 0; cfRefresh(); cfPrev(true);
    const n = tt.courses.length, pgs = tt.pages.length;
    if (!n) toast('Time table read, but no course table was found — fill the subject row below', 'err');
    else if (!tt.matched) toast(`“${c.name || c.code || 'This subject'}” was not found among the ${n} courses on ${pgs} page${pgs === 1 ? '' : 's'} — pick the subject from the list`, 'err');
    else toast(`${tt.course.abbr}: ${hits} hour${hits === 1 ? '' : 's'} found (${n} courses read from ${pgs} page${pgs === 1 ? '' : 's'})${tt.ties > 1 ? ' — several courses match, check the list' : ''}`);
  } catch (err) { toast(err.message || 'Could not read the time table', 'err'); }
});
const CF_TT_BG = '#fff2c4';
function cfTtPages(c) { return c.tt && c.tt.cols && c.tt.cols.length ? [cfTtPage(c)] : []; }
function cfTtPage(c) {
  const t = c.tt, cr = t.course || {}, nb = t.cols.filter(x => x.t === 'b').length, nh = t.cols.length - nb;
  const hw = ((90 - 7 * nb) / Math.max(1, nh)).toFixed(2), lab = s => esc(s).replace(/\s+to\s+/, '<br>to ');
  const colg = `<colgroup><col style="width:10%">${t.cols.map(x => `<col style="width:${x.t === 'b' ? 7 : hw}%">`).join('')}</colgroup>`;
  const rows = t.days.map((d, di) => `<tr><th bgcolor="${CF_TT_BG}">${esc(d)}</th>${t.cols.map((x, ci) => x.t === 'b' ? (di === 0 ? `<td class="ttb" bgcolor="${CF_TT_BG}" rowspan="${t.days.length}">${esc(x.name)}</td>` : '') : `<td class="ttc">${esc((t.cells || {})[d + '|' + ci] || '')}</td>`).join('')}</tr>`).join('');
  const v = k => esc(cr[k] || '');
  return cfBox(`${cfLH()}<div class="ttt">${[t.deptLine, 'Timetable', c.name || cr.title, t.ayLine].filter(Boolean).map(esc).join('<br>')}</div>
  <p class="ttcl"><b>${esc(t.classLine)}</b></p>
  <table class="tt">${colg}<thead><tr><th bgcolor="${CF_TT_BG}">Day ↓ / Hour →</th>${t.cols.map(x => `<th bgcolor="${CF_TT_BG}">${lab(x.label)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
  <table class="tt tt2" style="margin-top:7mm"><colgroup><col style="width:9%"><col style="width:10%"><col style="width:22%"><col style="width:3.5%"><col style="width:3.5%"><col style="width:3.5%"><col style="width:3.5%"><col style="width:5%"><col style="width:29%"><col style="width:11.5%"></colgroup>
    <thead><tr><th rowspan="2" bgcolor="${CF_TT_BG}">Abbreviation</th><th rowspan="2" bgcolor="${CF_TT_BG}">Course Code</th><th rowspan="2" bgcolor="${CF_TT_BG}">Course Title</th><th colspan="4" bgcolor="${CF_TT_BG}">No of Hours with Credits</th><th rowspan="2" bgcolor="${CF_TT_BG}">TH</th><th rowspan="2" bgcolor="${CF_TT_BG}">Faculty Handling the Course</th><th rowspan="2" bgcolor="${CF_TT_BG}">Venue / Room No</th></tr>
    <tr><th bgcolor="${CF_TT_BG}">L</th><th bgcolor="${CF_TT_BG}">T</th><th bgcolor="${CF_TT_BG}">P</th><th bgcolor="${CF_TT_BG}">C</th></tr></thead>
    <tbody><tr><td>${v('abbr')}</td><td>${v('code')}</td><td style="text-align:left">${v('title')}</td><td>${v('L')}</td><td>${v('T')}</td><td>${v('P')}</td><td>${v('C')}</td><td>${v('TH')}</td><td style="text-align:left">${v('faculty')}</td><td>${v('venue')}</td></tr></tbody></table>
  ${cfSig('Subject Handling Faculty', 'HOD')}`, true);
}
/* ---------- the department's MASTER time table: uploaded once by the master account, everybody else selects from it ---------- */
const CF_MASTER_EMAIL = 'rixa@rathinam.in';
const cfIsMaster = () => { const s = typeof Session !== 'undefined' && Session.get(); return !!s && String(s.email || '').trim().toLowerCase() === CF_MASTER_EMAIL; };
/* the department time tables that ship with the app (1 UG, 1 PG) are used until the master time table is uploaded */
let CF_DEF_MASTER = null;
fetch(new URL('assets/cf/master-tt.json', location.href).href).then(r => r.ok ? r.json() : null).then(j => { if (j && j.courses) { CF_DEF_MASTER = j; if (typeof state !== 'undefined' && state.cf && typeof cfRefresh === 'function') try { cfRefresh(); } catch (e) { /* page not open */ } } }).catch(() => {});
const cfMaster = () => (D().masterTT && D().masterTT.courses && D().masterTT.courses.length) ? D().masterTT : CF_DEF_MASTER;
const cfMKey = x => x.pg + '|' + x.code + '|' + x.abbr;
function cfTtUseMaster(c, idx) {
  const m = cfMaster(); if (!m || !m.courses[idx]) return false;
  const tt = { pages: m.pages, courses: m.courses }; cfTtApply(tt, c, idx);
  const { pages, courses, ...rest } = tt, x = m.courses[idx];
  c.tt = { ...rest, courses: [], master: true, mkey: cfMKey(x) };     /* only this subject's hours are kept with the course file */
  cfApplyAutoClass(c); return true;
}
const cfMasterOptions = (m, key) => m.courses.map((x, i) => { const cls = String((m.pages[x.pg] || {}).classLine || '').replace(/^Class\s*:\s*/i, '').split('/')[0].trim(); return '<option value="' + i + '" ' + (key === cfMKey(x) ? 'selected' : '') + '>' + esc(x.abbr) + ' — ' + esc(x.title) + (cls ? ' · ' + esc(cls) : '') + (x.faculty ? ' · ' + esc(x.faculty) : '') + '</option>'; }).join('');
function cfMasterOwnerHTML() {
  const m = cfMaster(), upl = (mode, label, pri) => '<label class="btn sm ' + (pri ? 'primary' : '') + '" style="cursor:pointer">' + icon('upload') + ' ' + label + '<input type="file" accept=".pdf,application/pdf" hidden data-change="cf-mtt" data-mode="' + mode + '"></label>';
  return '<div class="cf-mst"><div><b>Master Time Table</b> <span class="badge b-blue">only ' + CF_MASTER_EMAIL + '</span></div><div class="muted small">' + (m ? m.courses.length + ' courses on ' + m.pages.length + ' page' + (m.pages.length === 1 ? '' : 's') + ' · ' + esc((m.files || []).join(', ')) + ' · updated ' + esc(String(m.updated || '').slice(0, 10)) + '. Everyone selects their class and subject from it.' : 'Upload the whole department time table (PDF) once. Everyone else then only selects their class and subject.') + '</div>'
    + '<div class="btn-group">' + upl('replace', m ? 'Replace master time table (PDF)' : 'Upload master time table (PDF)', !m) + (m ? upl('add', 'Add more pages (PDF)', false) + '<button class="btn sm danger" data-action="cf-mtt-del">' + icon('trash') + ' Remove master</button>' : '') + '</div></div>';
}
function cfTtHTML(c) {
  const t = c.tt;
  const m = cfMaster(), owner = cfIsMaster(), ownerBox = owner ? cfMasterOwnerHTML() : '';
  if (!t) {
    if (m) {
      const sug = cfTtMatch({ courses: m.courses }, c);
      return '<div class="cf-books">' + ownerBox + '<div class="muted small">Select your class and subject from the department time table. Only your subject\'s hours are taken, in the SOP format.</div>'
        + (sug >= 0 ? '<button class="btn sm primary" data-action="cf-tt-use" data-i="' + sug + '">' + icon('check') + ' Use: ' + esc(m.courses[sug].abbr) + ' — ' + esc(m.courses[sug].title) + ' (matches your subject)</button>' : '')
        + '<div class="field"><label>Class / subject (' + m.courses.length + ' courses)</label><select class="mom-input" data-change="cf-tt-master"><option value="">— Select —</option>' + cfMasterOptions(m, '') + '</select></div>'
        + '<div class="btn-group"><button class="btn sm" data-action="cf-tt-blank">' + icon('plus') + ' Blank time table</button></div></div>';
    }
    return '<div class="cf-books">' + ownerBox + '<div class="muted small">' + (owner ? '' : 'The master time table has not been uploaded yet — ' + CF_MASTER_EMAIL + ' uploads it once, then you only select your class and subject here. ') + 'You can also make a blank time table and fill the hours yourself.</div><div class="btn-group"><button class="btn sm" data-action="cf-tt-blank">' + icon('plus') + ' Blank time table</button></div></div>';
  }
  const cr = t.course || {}, hours = t.cols.map((x, i) => [x, i]).filter(([x]) => x.t === 'h');
  const tag = x => (t.pages && t.pages.length > 1 && t.pages[x.pg]) ? ' · ' + String(t.pages[x.pg].classLine || '').replace(/^Class\s*:\s*/i, '').split('/')[0].trim() : '';
  const selMaster = t.master && m ? `<div class="field"><label>Class / subject (${m.courses.length} courses in the master time table)</label><select class="mom-input" data-change="cf-tt-master">${cfMasterOptions(m, t.mkey)}</select></div>` : '';
  const emptyTT = m && !t.master && !Object.keys(t.cells || {}).length && !(t.courses || []).length, sug2 = emptyTT ? cfTtMatch({ courses: m.courses }, c) : -1;
  const pickMaster = emptyTT ? `<div class="field"><label>Pick your class / subject from the department time table (${m.courses.length} courses)</label>${sug2 >= 0 ? `<button class="btn sm primary" data-action="cf-tt-use" data-i="${sug2}">${icon('check')} Use: ${esc(m.courses[sug2].abbr)} — ${esc(m.courses[sug2].title)}</button>` : ''}<select class="mom-input" data-change="cf-tt-master"><option value="">— Select —</option>${cfMasterOptions(m, '')}</select></div>` : '';
  const sel = pickMaster || selMaster || ((t.courses || []).length > 1 ? `<div class="field"><label>Subject in this time table (${t.courses.length} courses read)</label><select class="mom-input" data-change="cf-tt-course">${t.courses.map((x, i) => `<option value="${i}" ${i === t.sel ? 'selected' : ''}>${esc(x.abbr)} — ${esc(x.title)}${esc(tag(x))}</option>`).join('')}</select></div>` : '');
  const f = (k, l) => `<div class="field"><label>${l}</label><input class="mom-input" data-tt="${k}" value="${esc(t[k] || '')}"></div>`;
  const g = (k, l) => `<div class="field"><label>${l}</label><input class="mom-input" data-tt-c="${k}" value="${esc(cr[k] || '')}"></div>`;
  const grid = `<div class="cf-ttg"><table><thead><tr><th></th>${hours.map(([x]) => `<th>${esc(x.label.match(/^\S+/)[0])}</th>`).join('')}</tr></thead><tbody>${t.days.map(d => `<tr><th>${esc(d.slice(0, 3))}</th>${hours.map(([x, i]) => `<td><input data-tt-cell="${esc(d)}|${i}" value="${esc((t.cells || {})[d + '|' + i] || '')}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return `<div class="cf-books">${ownerBox}${sel}${f('deptLine', 'Department line')}${f('ayLine', 'Academic year / semester line')}${f('classLine', 'Class line')}
    <div class="muted small" style="margin-top:4px"><b>Hours of this subject</b> — type the subject abbreviation in the hour it is taught</div>${grid}
    <div class="muted small" style="margin-top:4px"><b>Course row</b></div><div class="cf-ttc">${g('abbr', 'Abbreviation')}${g('code', 'Course Code')}${g('title', 'Course Title')}${g('L', 'L')}${g('T', 'T')}${g('P', 'P')}${g('C', 'C')}${g('TH', 'TH')}${g('faculty', 'Faculty')}${g('venue', 'Venue / Room No')}</div>
    <div class="btn-group"><button class="btn sm" data-action="cf-tt-word">${icon('download')} Word</button><button class="btn sm" data-action="cf-tt-print">${icon('printer')} Print / PDF</button><button class="btn sm" data-action="cf-tt-del">${icon('trash')} Remove</button></div></div>`;
}
function cfTtCheck() { const c = state.cf; if (!cfTtPages(c).length) { toast('Select your class and subject in the Time Table (or add a blank one) first', 'err'); return null; } return c; }

/* ---------- pick the Name List class by itself: from the time table's class line (else the Class / Semester typed above) ---------- */
const CF_ROM = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };
const CF_STOP = /^(com|dept|department|of|and|the|class|year|sem|semester|with|for|batch|section|programme|school|iii|iv|vii|viii)$/;
function cfClassYear(c) {
  const line = String((c.tt && c.tt.classLine) || '').replace(/^Class\s*:\s*/i, ''), own = String(c.className || '');
  let m = own.match(/\b(IV|III|II|I)\s*Year\b/i); if (m) return CF_ROM[m[1].toUpperCase()];
  m = (line + ' ' + own).match(/\b(VIII|VII|VI|IV|V|III|II|I)\s*Sem(?:ester)?\b/i); if (m) return Math.ceil(CF_ROM[m[1].toUpperCase()] / 2);
  m = line.match(/\b(IV|III|II|I)\b(?=\s*\/)/i); if (m) return CF_ROM[m[1].toUpperCase()];
  m = line.match(/\b(IV|III|II|I)\s*Year\b/i); if (m) return CF_ROM[m[1].toUpperCase()];
  return (c.tt || own.trim()) && CF_ROM[c.semester] ? Math.ceil(CF_ROM[c.semester] / 2) : 0;
}
function cfClassWords(s) {
  const w = String(s).toLowerCase().replace(/viscom/g, 'visual communication').split(/[^a-z0-9]+/).filter(x => x.length > 2 && !CF_STOP.test(x));
  return [...new Set(w)];
}
function cfAutoClass(c) {
  const line = String((c.tt && c.tt.classLine) || '').replace(/^Class\s*:\s*/i, ''), own = String(c.className || '').trim();
  if (!c.tt && !own) return null;
  const year = cfClassYear(c), words = cfClassWords(line + ' ' + own), ay = String(c.year || '').match(/(\d{4})/), batch = ay && year ? String(+ay[1] - year + 1) : '';
  let best = null;
  (D().classes || []).forEach(cl => {
    const cy = (String(cl.year || cl.name).match(/\b(IV|III|II|I)\s*Year\b/i) || [])[1], cyr = cy ? CF_ROM[cy.toUpperCase()] : 0, cw = cfClassWords(cl.name);
    const common = words.filter(w => cw.includes(w));
    if (words.length && !common.length) return;                      /* another programme */
    if (year && cyr && year !== cyr) return;                          /* another year */
    const s = (year && cyr ? 6 : 0) + common.length + (cl.dept === c.department ? 1 : 0) + (batch && cl.name.includes(batch) ? 2 : 0);
    if (s >= 6 && (!best || s > best.s)) best = { s, id: cl.id, why: (c.tt ? 'time table' : 'subject details') + ': ' + (year ? ['', 'I', 'II', 'III', 'IV'][year] + ' Year' : '') + (common.length ? ' · ' + common.join(', ') : '') };
  });
  return best;
}
function cfApplyAutoClass(c) {
  if (c.nlManual) return;
  const r = cfAutoClass(c);
  if (r) { c.nlClass = r.id; c.nlWhy = r.why; } else c.nlWhy = '';
}
const cfNlHintHTML = c => c.nlWhy && !c.nlManual && c.nlClass ? '<span class="badge b-green">' + icon('check') + ' Class picked automatically from the ' + esc(c.nlWhy) + '</span>' : (c.tt && !c.nlClass && c.tt.classLine && !c.nlManual) ? '<span class="badge b-amber">No class in the app matches “' + esc(String(c.tt.classLine).replace(/^Class\s*:\s*/i, '')) + '” — upload its name list below</span>' : '<span class="muted small">Class is picked automatically from the time table / class details. Choose another here if needed.</span>';
function cfNlSync() {
  const c = state.cf; if (!c) return;
  const s = $('[data-change="cf-nl-class"]'); if (s) s.value = c.nlClass || '';
  const h = $('#cfNlHint'); if (h) h.innerHTML = cfNlHintHTML(c);
  cfPrev();
}
/* ---------- Name List: the class list of the chosen class, in the department's SOP format ---------- */
const cfNameClass = c => (D().classes || []).find(x => x.id === c.nlClass) || null;
function cfNamePages(c) {
  const cls = cfNameClass(c); if (!cls || !cls.students.length) return [];
  const y = String(c.year || '').match(/(\d{4})\D+(\d{2,4})/), y1 = y ? y[1] : '', y2 = y ? (y[2].length === 2 ? y1.slice(0, 2) + y[2] : y[2]) : '';
  const tp = c.tt && String(c.tt.ayLine || '').match(/\b(Even|Odd)\b/i), par = tp ? tp[1][0].toUpperCase() + tp[1].slice(1).toLowerCase() : (['II', 'IV', 'VI', 'VIII'].includes(c.semester) ? 'Even' : 'Odd'), ay = y ? `AY ${y1} -${y2} _ ${par} Semester` : `${par} Semester`;
  const top = `<div class="nlh">${esc(c.department)}</div><table class="nlt"><tr><td>Name of the Subject: ${esc(c.name)}</td></tr><tr><td>Subject Code: ${esc(c.code)}</td></tr><tr><td>Class: ${esc(c.className || cls.name)}</td></tr><tr><td>${esc(ay)}</td></tr><tr><td class="nlg">Name List</td></tr></table>`;
  return cfPaged({
    land: false, lhEvery: true, repeatHead: true, cols: ['7%', '25%', '46%', '22%'], top, title: '',
    head: '<thead><tr><th>S.No</th><th>Register Number</th><th>Name of the Student</th><th>Remarks</th></tr></thead>',
    rows: cls.students.map((s, i) => `<tr><td class="n">${i + 1}</td><td style="text-align:left">${esc(s.reg)}</td><td style="text-align:left">${esc(s.name)}</td><td></td></tr>`),
    sig: cfSig('Staff Incharge', 'HoD'),
  });
}
/* read a class list from a PDF / Word / text file: "1 NAME REG" or "1 REG NAME" rows */
async function cfParseNameList(file) {
  let lines, head = [];
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    lines = (await cfPdfText(file)).split(/\r?\n/);   /* table-aware: a row whose cells sit at slightly different heights stays together */
    head = cfTtLines((await cfPdfPages(file))[0] || []).map(l => l.text);
  } else lines = (await cfFileText(file)).split(/\r?\n/);
  lines = lines.map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean); head = head.map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const students = [], seen = new Set();
  lines.forEach(l => {
    const m = l.match(/^(?:(\d{1,3})[.)]?\s+)?(.+)$/); if (!m) return;
    const tk = m[2].split(' ').filter(t => !/^(Enrolled|Active|Regular|Present)$/i.test(t)), ri = tk.findIndex(t => /^(?=.*\d{2,})(?=.*[A-Za-z])[A-Za-z0-9]{6,}$/.test(t));
    if (ri < 0 || (!m[1] && ri !== 0)) return;   /* without a serial number the register number must start the row */
    const reg = tk[ri], name = tk.filter((_, i) => i !== ri).join(' ').trim();
    if (name && !seen.has(reg)) { seen.add(reg); students.push({ reg, name, dept: '' }); }
  });
  const src = head.length ? head : lines, cl = src.find(l => /^class\s*:/i.test(l)), stop = src.findIndex(l => /^(\d|s\.?\s*no\b|register|reg\b)/i.test(l)), pre = stop < 0 ? src : src.slice(0, stop), ttl = pre.find(l => l.length > 5 && !/^(name list|name\b|student)/i.test(l));
  return { students, name: (cl ? cl.replace(/^class\s*:\s*/i, '') : ttl || file.name.replace(/\.[^.]+$/, '')).trim() };
}
function cfNlHTML(c) {
  const all = D().classes || [], mine = all.filter(x => !x.dept || x.dept === c.department), list = mine.length ? mine : all, cls = cfNameClass(c);
  return `<div class="cf-books"><div class="muted small">Pick the class — the Name List is made in the department's SOP format with the subject details above. Classes are kept in <a href="#/settings">Settings → Classes &amp; Students</a>.</div>
    <div id="cfNlHint">${cfNlHintHTML(c)}</div>
    <div class="field"><label>Class ${cls ? `<span class="muted small">· ${cls.students.length} students</span>` : ''}</label><select class="mom-input" data-change="cf-nl-class"><option value="">— Select class —</option>${list.map(x => `<option value="${x.id}" ${x.id === c.nlClass ? 'selected' : ''}>${esc(x.name)} (${x.students.length})</option>`).join('')}</select></div>
    <div class="btn-group"><label class="btn sm primary" style="cursor:pointer">${icon('upload')} Upload name list (PDF / Word) → class<input type="file" accept=".pdf,.docx,.txt,application/pdf" hidden data-change="cf-nlq"></label><button class="btn sm" data-action="cf-nl-word">${icon('download')} Word</button><button class="btn sm" data-action="cf-nl-print">${icon('printer')} Print / PDF</button></div></div>`;
}
function cfNlCheck() {
  const c = state.cf;
  if (!c.code.trim() || !c.name.trim()) { toast('Fill the Subject Code and Subject Name first', 'err'); return null; }
  if (!cfNamePages(c).length) { toast('Select the class for the Name List first', 'err'); return null; }
  return c;
}
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.dataset) return;
  if (t.dataset.change === 'cf-nl-class') { c.nlManual = !!t.value; c.nlClass = t.value; if (!t.value) cfApplyAutoClass(c); if (!t.dataset.keep) state.cfSel = 'namelist'; cfRefresh(); cfPrev(true); return; }
  if (t.dataset.change !== 'cf-nlq' || !t.files[0]) return;
  const f = t.files[0]; t.value = '';
  try {
    toast(`Reading the name list “${f.name}”…`);
    const r = await cfParseNameList(f);
    if (!r.students.length) return toast('No students found — each row needs a serial number, a register number and a name', 'err');
    const cl = { id: Store.uid('cl'), name: r.name, dept: c.department, year: '', students: r.students };
    D().classes.push(cl); Store.save(); c.nlClass = cl.id; c.nlManual = true; state.cfSel = 'namelist'; cfRefresh(); cfPrev(true);
    toast(`${r.students.length} students added as the class “${r.name}”`);
  } catch (err) { toast(err.message || 'Could not read the name list', 'err'); }
});

/* ---------- Course Plan: checked against the SOP Course Plan format, then placed in it ---------- */
const CP_FOOT = 'RGU/IQAC/Course Plan Template /AY2026-27/V1.0/Dt.7.12.2026';
const CP_ROWS = [
  { k: 'prog', l: 'Programme', re: /^programme/i, c: 1 },
  { k: 'ay', l: 'Academic Year', re: /^academic year/i, c: 1 },
  { k: 'code', l: 'Course Code &amp; Name', re: /course code|course name|course title|^course$/i, c: 1 },
  { k: 'type', l: 'Course Type', re: /course type|^type/i, c: 1 },
  { k: 'sem', l: 'Semester', re: /^semester/i, c: 1 },
  { k: 'cred', l: 'Hours &amp; Credits<br>(1 Credit = 15 hours)', re: /hours|credit/i, c: 1 },
  { k: 'fac', l: 'Course - Faculty Contact Information', re: /faculty|contact/i, c: 2 },
  { k: 'guide', l: 'Class Guidelines', re: /guideline/i },
  { k: 'desc', l: 'Course Description', re: /course description|^description/i },
  { k: 'obj', l: 'Course Objectives / Overview', re: /objective|overview/i },
  { k: 'co', l: 'Course Outcomes (CO)', re: /outcome/i },
  { k: 'skill', l: 'Domain/Industry  Skills', re: /skill/i },
  { k: 'needs', l: 'Needs Met', re: /needs/i },
  { k: 'sdg', l: 'Sustainability Integration', re: /sustainab|sdg/i },
];
const cfX = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
async function cfDocxXml(file) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let e = buf.length - 22; while (e > 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e <= 0) throw new Error('This is not a Word (.docx) file');
  let p = dv.getUint32(e + 16, true);
  for (let n = dv.getUint16(e + 10, true); n > 0; n--) {
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    if (new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nl)) === 'word/document.xml') {
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = buf.subarray(start, start + csize);
      return method === 0 ? new TextDecoder().decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    p += 46 + nl + xl + cl;
  }
  throw new Error('Could not read this Word file');
}
function cfParaText(p) {
  p = p.replace(/<w:sym[^>]*w:char="F0(?:FC|FE)"[^>]*\/>/g, '<w:t>✓</w:t>').replace(/<w:r>(?:(?!<\/w:r>)[\s\S])*?Wingdings(?:(?!<\/w:r>)[\s\S])*?<w:t[^>]*>ü<\/w:t>(?:(?!<\/w:r>)[\s\S])*?<\/w:r>/g, '<w:t>✓</w:t>');
  let t = ''; for (const m of p.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>|<w:tab\/>|<w:br[^>]*\/>/g)) t += m[1] !== undefined ? m[1] : m[0].startsWith('<w:br') ? '\n' : ' ';
  t = cfX(t).replace(/[ \t]+/g, ' ').trim();
  return t && /<w:numPr>/.test(p) ? '• ' + t : t;
}
function cfDocxBlocks(xml) {
  const body = xml.slice(Math.max(0, xml.indexOf('<w:body>'))), blocks = [];
  for (const m of body.matchAll(/<w:tbl>[\s\S]*?<\/w:tbl>|<w:p[ >][\s\S]*?<\/w:p>/g)) {
    if (m[0].startsWith('<w:tbl>')) blocks.push({ t: 'tbl', rows: [...m[0].matchAll(/<w:tr[ >][\s\S]*?<\/w:tr>/g)].map(r => [...r[0].matchAll(/<w:tc>[\s\S]*?<\/w:tc>/g)].map(c => [...c[0].matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)].map(q => cfParaText(q[0])).filter(Boolean).join('\n'))) });
    else { const t = cfParaText(m[0]); if (t) blocks.push({ t: 'p', text: t }); }
  }
  return blocks;
}
const cpLabelKey = l => { const r = CP_ROWS.find(x => x.re.test(String(l).replace(/\s+/g, ' ').trim())); return r ? r.k : null; };
const cpIsKv = b => b.t === 'tbl' && b.rows.length >= 5 && b.rows.every(r => r.length === 2) && b.rows.filter(r => cpLabelKey(r[0])).length >= 4;
/* split the document into course plans (one per details table) and read each one's tables */
function cfCpPlans(blocks) {
  const starts = blocks.map((b, i) => cpIsKv(b) ? i : -1).filter(i => i >= 0), plans = [];
  const segs = starts.length ? starts.map((s, i) => [s, starts[i + 1] ?? blocks.length]) : [[0, blocks.length]];
  segs.forEach(([a, z], si) => {
    const bl = blocks.slice(a, z), head = si === 0 ? blocks.slice(0, a) : blocks.slice(Math.max(0, a - 6), a);
    const m = { kv: {}, units: [], poHead: [], matrix: [], note: '', assess: null, rubrics: [], proposed: '', ayHead: '', title: '' };
    const ah = head.find(b => b.t === 'p' && /^academic year/i.test(b.text)); if (ah) m.ayHead = ah.text;
    let pend = [];
    const isHeading = t => /^(section\s*[–-]|syllabus coverage|co\s*:\s*po|mapping course|assessment description|\(breakup|assessment rubric|evaluation rubric)/i.test(t);
    bl.forEach((b, i) => {
      if (b.t === 'tbl') {
        const h = b.rows[0] || [], h0 = (h[0] || '').toLowerCase(), htxt = h.join(' ').toLowerCase();
        if (i === 0 && cpIsKv(b)) { b.rows.forEach(r => { const k = cpLabelKey(r[0]); if (k && !m.kv[k]) m.kv[k] = r[1]; }); }
        else if (/unit/.test(h0) && /topic/.test(htxt)) m.units = b.rows.slice(1).filter(r => r.some(Boolean)).map(r => ({ unit: r[0] || '', topic: r[1] || '', week: r[2] || '', co: r[3] || '', methods: r[4] || '', refs: r[5] || '' }));
        else if (h.filter(x => /^(PO|PSO)\s*\d+$/i.test(x.trim())).length >= 3) { m.poHead = h.slice(1); m.matrix = b.rows.slice(1).filter(r => /^CO\s*\d+/i.test(r[0] || '')).map(r => ({ co: r[0], v: m.poHead.map((_, k) => r[k + 1] || '') })); }
        else if (/description of assessment/.test(htxt)) {
          const rows = b.rows.filter(r => /^\d+$/.test((r[0] || '').trim()) && r.length >= 6), n = rows.length ? rows[0].length - 5 : 0;
          m.assess = { n, rows: rows.map(r => ({ no: r[0], desc: r[1], marks: r[2], weight: r[3], cos: r.slice(4, 4 + n).map(x => /[✓✔√]/.test(x) || /^(x|yes)$/i.test(x.trim())), sub: r[4 + n] || '' })) };
        } else if (/criteria/.test(h0) && /excellent/.test(htxt)) {
          const pt = pend.filter(t => !isHeading(t)), ti = pt.findIndex(t => /^(assignment|project|quiz|case|seminar|mini|assessment\s*[-–]|cia|test|lab|practical)/i.test(t)), title = ti >= 0 ? pt[ti] : (pt[0] || '');
          const desc = pt.filter((t, k) => k !== (ti >= 0 ? ti : 0) && !/^[A-Za-z&].*[–-].*\b(semester|year)\b/i.test(t)).join('\n');
          let outcome = ''; const nx = bl[i + 1]; if (nx && nx.t === 'p' && /outcome/i.test(nx.text)) outcome = nx.text;
          m.rubrics.push({ title, desc, head: h, rows: b.rows.slice(1).filter(r => r.some(Boolean)), outcome }); pend = [];
        }
      } else {
        const t = b.text;
        if (/^\*?\s*proposed activity/i.test(t)) m.proposed = t.replace(/^\*\s*/, '');
        else if (/^note\s*:/i.test(t)) m.note = t;
        else if (/outcome/i.test(t) && /^(assignment|project|quiz)?[\s\S]{0,25}outcome\s*:/i.test(t)) { /* belongs to the rubric above */ }
        else if (/^[^•].*[–-].*\b(semester|year)\b/i.test(t) && !m.title && i < 6) m.title = t;
        else if (!/^section\s*[–-]/i.test(t) && !isHeading(t)) pend.push(t);
        else if (/^section\s*[–-]\s*iv|^assessment description/i.test(t)) pend = [];
      }
    });
    plans.push(m);
  });
  return plans;
}
function cfCpCheck(m) {
  const kvN = Object.keys(m.kv).filter(k => m.kv[k]).length;
  return [['Course details', kvN >= 8, kvN + ' of ' + CP_ROWS.length + ' rows'], ['Course Outcomes', !!m.kv.co, ''], ['Section I – Syllabus Coverage', m.units.length > 0, m.units.length + ' units'], ['Section II – CO:PO:PSO Mapping', m.matrix.length > 0, m.matrix.length + ' COs'],
    ['Section III – Assessment Components', !!(m.assess && m.assess.rows.length), m.assess ? m.assess.rows.length + ' items' : ''], ['Section IV – Rubrics', m.rubrics.length > 0, m.rubrics.length + ' assignment' + (m.rubrics.length === 1 ? '' : 's')]];
}
function cfCpMatch(plans, c) {
  const nm = cfNorm(c.name), cd = String(c.code || '').toUpperCase(); let best = -1, score = 0;
  plans.forEach((m, i) => {
    const t = (m.kv.code || '') + ' ' + (m.title || ''), tn = cfNorm(t); let s = 0;
    if (cd && t.toUpperCase().includes(cd)) s = 10; else if (nm && tn.includes(nm)) s = 8;
    else { const cw = cfWordsOf(c.name), tw = cfWordsOf(t), common = cw.filter(w => tw.includes(w)).length; if (cw.length && common) s = 6 * common / cw.length; }
    if (s > score) { score = s; best = i; }
  });
  return score >= 3 ? best : -1;
}
/* values the app already knows fill the blanks of the details table */
function cfCpValues(c) {
  const m = c.cp.m, kv = { ...m.kv }, ed = c.cp.kv || {}, ROMY = ['', 'I', 'II', 'III', 'IV'];
  const stf = deptStaff(c.department).find(s => { const a = cfNorm(s.name), b = cfNorm(String(c.faculty).replace(/^(mr|ms|mrs|dr|prof)\.?\s*/i, '')); return b && (a.includes(b) || b.includes(a.replace(/^(mr|ms|mrs|dr|prof)/, ''))); });
  const fill = {
    prog: c.tt && c.tt.classLine ? String(c.tt.classLine).replace(/^Class\s*:\s*/i, '').split('/')[0].trim() : '',
    ay: c.year || '', code: [c.code, c.name].filter(Boolean).join(' - '), sem: CF_ROM[c.semester] ? `Semester ${c.semester}, ${ROMY[Math.ceil(CF_ROM[c.semester] / 2)]} Year` : '',
    cred: c.credits ? `${c.credits} Credits` : '', fac: c.faculty ? [c.faculty, stf && stf.designation, c.department, 'Rathinam Global (Deemed to be University), Coimbatore-21'].filter(Boolean).join('\n') : '',
  };
  CP_ROWS.forEach(r => { if (ed[r.k] !== undefined) kv[r.k] = ed[r.k]; else if (!kv[r.k] && fill[r.k]) kv[r.k] = fill[r.k]; });
  return kv;
}
function cpFmt(t, key) {
  const lines = String(t || '').split('\n').map(x => x.trim()).filter(Boolean); let out = '', ul = [];
  const flush = () => { if (ul.length) { out += '<ul>' + ul.map(x => '<li>' + x + '</li>').join('') + '</ul>'; ul = []; } };
  lines.forEach((l, i) => { const b = l.startsWith('• '), body = esc(b ? l.slice(2) : l).replace(/^(CO\s*\d+|Local|Regional|National|International|SDG\s*\d+)\b/, '<b>$1</b>'); if (b) ul.push(body); else { flush(); out += '<div>' + (key === 'fac' && i === 0 ? '<b>' + body + '</b>' : body) + '</div>'; } });
  flush(); return out;
}
const cpBr = t => esc(t).replace(/\n/g, '<br>');

/* ---------- a generic page flow: html blocks and tables are measured, then placed page by page ---------- */
function cpFrame(inner) { return cfBox(`<div class="cpf"><div class="cpb">${inner}</div><div class="cpfoot">${CP_FOOT}</div></div>`); }
function cfFlow(segs, frameFn = cpFrame) {
  const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden'; probe.innerHTML = `<style>${CF_CSS}</style>${frameFn('', 0)}`; document.body.appendChild(probe);
  const cpb = probe.querySelector('.cpb, .syb'), W = cpb.clientWidth, CAP = cpb.clientHeight - 4; probe.parentNode.removeChild(probe);
  const tblHtml = (s, a, z, head) => `<table class="cpt ${s.cls || ''}">${s.colg || ''}${head ? s.head : ''}<tbody>${s.rows.slice(a, z).join('')}</tbody></table>`;
  const m = document.createElement('div'); m.className = 'as-page cpm'; m.style.cssText = `position:absolute;left:-99999px;top:0;width:${W}px;visibility:hidden`;
  m.innerHTML = `<style>${CF_CSS}</style>` + segs.map(s => s.h !== undefined ? `<div class="mseg" style="display:flow-root">${s.h}</div>` : `<div class="mseg">${tblHtml(s, 0, s.rows.length, true)}</div>`).join('');
  document.body.appendChild(m);
  [...m.querySelectorAll('.mseg')].forEach((el, i) => { const s = segs[i]; if (s.h !== undefined) s.hh = el.offsetHeight; else { s.hh = el.querySelector('thead') ? el.querySelector('thead').getBoundingClientRect().height : 0; s.rh = [...el.querySelector('table').tBodies[0].rows].map(r => r.getBoundingClientRect().height); } });
  m.parentNode.removeChild(m);
  const pages = []; let cur = [], R = CAP;
  const next = () => { if (cur.length) pages.push(cur.join('')); cur = []; R = CAP; };
  segs.forEach((s, si) => {
    if (s.brk) next();
    if (s.h !== undefined) {
      let need = s.hh; if (s.keep && segs[si + 1]) { const n = segs[si + 1]; need += n.h !== undefined ? n.hh : n.hh + (n.rh[0] || 0); }
      if (need > R && cur.length) next();
      cur.push(s.h); R -= s.hh;
    } else {
      let i = 0;
      while (i < s.rows.length) {
        const first = i === 0, withHead = first || s.repeatHead, hd = withHead ? s.hh : 0;
        if (hd + s.rh[i] > R && cur.length) { next(); continue; }
        const from = i; let used = hd; while (i < s.rows.length && (used + s.rh[i] <= R || i === from)) { used += s.rh[i]; i++; }
        cur.push(tblHtml(s, from, i, withHead)); R -= used;
        if (i < s.rows.length) next();
      }
    }
  });
  next(); return pages.map((p, i) => frameFn(p, i));
}
/* a PDF course plan of any size is kept in Supabase Storage; its pages are drawn here when the preview / print / Word needs them */
const cpImgCache = {}, cpLoading = {};
async function cfCpEnsure(c) {
  const cp = c && c.cp; if (!cp || cp.mode !== 'pdf' || !cp.path || cpImgCache[cp.path]) return;
  const j = await cfFilesApi({ op: 'get', path: cp.path }), r = await fetch(j.url);
  if (!r.ok) throw new Error('could not fetch the PDF (HTTP ' + r.status + ')');
  cpImgCache[cp.path] = await cfPdfPagesToImages(await r.arrayBuffer());
}
function cfCpPages(c) {
  const cp = c.cp; if (!cp) return [];
  if (cp.mode === 'pdf') return (cp.path ? (cpImgCache[cp.path] || []) : (c.files.courseplan || []).map(f => f.data)).map(d => `<div class="as-page pgbox cf-fixed"><img src="${d}" width="700" alt="Course Plan"></div>`);
  const m = cp.m, kv = cfCpValues(c), seg = [];
  const par = (c.tt && String(c.tt.ayLine || '').match(/\b(Even|Odd)\b/i)) || null;
  const ayHead = m.ayHead || (par ? `Academic Year ${String(c.year || '2026-27')} (${par[1].toUpperCase()} Semester)` : 'Academic Year 2026-27 (ODD / EVEN Semester)');
  seg.push({ h: `${cfLH()}<div class="cpttl">COURSE PLAN<br>${esc(ayHead)}</div>` });
  seg.push({ cls: 'kv', colg: '<colgroup><col style="width:30%"><col style="width:70%"></colgroup>', head: '', rows: CP_ROWS.map(r => `<tr><td class="cpl${r.c ? ' ctr' : ''}"><b>${r.l}</b></td><td class="cpv${r.c === 1 ? ' ctr' : ''}">${cpFmt(kv[r.k], r.k)}</td></tr>`) });
  if (m.units.length) {
    seg.push({ brk: true, keep: true, h: '<div class="cph1">SECTION – I</div><div class="cph2">Syllabus Coverage</div>' });
    seg.push({ cls: 'un', repeatHead: true, colg: '<colgroup><col style="width:13%"><col style="width:26%"><col style="width:12%"><col style="width:11%"><col style="width:23%"><col style="width:15%"></colgroup>',
      head: '<thead><tr><th>Unit No – Title</th><th>Topic detail</th><th>Week/Hrs</th><th>Course Outcomes</th><th>Teaching Learning methods used/Activities/dates for assessment</th><th>Resource and Reference details</th></tr></thead>',
      rows: m.units.map(u => `<tr><td class="ctr b">${cpBr(u.unit)}</td><td>${cpBr(u.topic)}</td><td class="ctr">${cpBr(u.week)}</td><td class="ctr b">${cpBr(u.co)}</td><td>${cpBr(u.methods)}</td><td>${cpBr(u.refs)}</td></tr>`) });
    seg.push({ h: `<div class="cpnote">* ${esc((m.proposed || 'Proposed activity: Industry Visit/Guest Lectures/Technical Talks/Workshops/NPTEL etc').replace(/^\*\s*/, ''))}</div>` });
  }
  if (m.matrix.length) {
    seg.push({ brk: true, keep: true, h: '<div class="cph1">SECTION – II</div><div class="cph2">CO: PO: PSO Mapping</div>' });
    const w = (86 / Math.max(1, m.poHead.length)).toFixed(2);
    seg.push({ cls: 'mx', colg: `<colgroup><col style="width:14%">${m.poHead.map(() => `<col style="width:${w}%">`).join('')}</colgroup>`, head: `<thead><tr><th class="diag"><span class="dpo">PO</span><span class="dco">CO</span></th>${m.poHead.map(p => `<th>${esc(p)}</th>`).join('')}</tr></thead>`,
      rows: m.matrix.map(r => `<tr><td class="ctr b">${esc(r.co)}</td>${r.v.map(v => `<td class="ctr">${esc(v)}</td>`).join('')}</tr>`) });
    seg.push({ h: `<div class="cpnote">${esc(m.note || 'Note: Increase PO and PSO columns as finalized in the curriculum')}</div>` });
  }
  if (m.assess && m.assess.rows.length) {
    const a = m.assess, nco = a.n || 5, rows = a.rows;
    seg.push({ keep: true, h: '<div class="cph1" style="margin-top:6mm">SECTION – III</div><div class="cph2">Mapping Course with Assessment Components</div><div class="cph3">(Breakup of Theory and Lab Component needs to be mentioned. Lab Component should also be assessed)</div>' });
    const span = i => { if (!rows[i].weight) return 0; let n = 1; while (rows[i + n] && !rows[i + n].weight) n++; return n; };
    seg.push({ cls: 'as', colg: `<colgroup><col style="width:6%"><col style="width:24%"><col style="width:8%"><col style="width:10%">${'<col style="width:5%">'.repeat(nco)}<col></colgroup>`,
      head: `<thead><tr><th rowspan="2">S. No</th><th rowspan="2">Description of Assessment Method</th><th rowspan="2">Marks</th><th rowspan="2">Weightage (%)</th><th colspan="${nco}">Course Outcomes Assessed</th><th rowspan="2">Submission day/week (assignments) or length(exam)</th></tr><tr>${Array.from({ length: nco }, (_, i) => `<th>${i + 1}</th>`).join('')}</tr></thead>`,
      rows: rows.map((r, i) => `<tr><td class="ctr">${esc(r.no)}</td><td>${cpBr(r.desc)}</td><td class="ctr">${esc(r.marks)}</td>${r.weight ? `<td class="ctr b" rowspan="${span(i)}">${esc(r.weight)}</td>` : ''}${r.cos.map(x => `<td class="ctr">${x ? '✓' : ''}</td>`).join('')}<td>${cpBr(r.sub)}</td></tr>`) });
  }
  if (m.rubrics.length) {
    m.rubrics.forEach((rb, k) => {
      if (k === 0) seg.push({ brk: true, h: '<div class="cph1b">SECTION – IV</div><div class="cph3 b">Assessment Description with Evaluation Rubrics with Blooms level</div>' });
      seg.push({ keep: true, h: `<div class="cpas"><b>${esc(rb.title)}</b></div>${rb.desc ? `<div class="cpds">${cpBr(rb.desc)}</div>` : ''}<div class="cpcap">${k === 0 ? 'Assessment Rubric' : 'Evaluation Rubrics'}</div>` });
      seg.push({ cls: 'rb', repeatHead: true, colg: '<colgroup><col style="width:18%"><col style="width:23%"><col style="width:20%"><col style="width:20%"><col style="width:12%"><col style="width:7%"></colgroup>',
        head: `<thead><tr>${rb.head.map(x => `<th>${cpBr(x)}</th>`).join('')}</tr></thead>`, rows: rb.rows.map(r => `<tr>${rb.head.map((_, i) => `<td${i === 5 ? ' class="ctr"' : ''}>${cpBr(r[i] || '')}</td>`).join('')}</tr>`) });
      if (rb.outcome) seg.push({ h: `<div class="cpds">${cpBr(rb.outcome)}</div>` });
    });
  }
  return cfFlow(seg);
}
function cfCpHTML(c) {
  const cp = c.cp, up = `<label class="btn sm primary" style="cursor:pointer">${icon('upload')} Upload Course Plan (Word / PDF) → SOP format<input type="file" accept=".docx,.pdf,application/pdf" hidden data-change="cf-cpq"></label>`;
  if (!cp) return `<div class="cf-books"><div class="muted small">Upload the Course Plan (Word .docx or PDF). It is checked against the SOP Course Plan format and its content is placed in the SOP format. A Word file in another layout is read table by table; a PDF already in the SOP format is added as it is.</div><div class="btn-group">${up}</div></div>`;
  const chk = (cp.check || []).map(([n, ok, d]) => `<span class="badge ${ok ? 'b-green' : 'b-amber'}" title="${esc(d)}">${ok ? '✓' : '✗'} ${esc(n)}${d ? ' · ' + esc(d) : ''}</span>`).join(' ');
  const plans = state.cpPlans && state.cpPlans.plans.length > 1 ? `<div class="field"><label>Course in this file (${state.cpPlans.plans.length} course plans read)</label><select class="mom-input" data-change="cf-cp-plan">${state.cpPlans.plans.map((m, i) => `<option value="${i}" ${i === state.cpPlans.sel ? 'selected' : ''}>${esc(m.kv.code || m.title || 'Course ' + (i + 1))}</option>`).join('')}</select></div>` : '';
  const ed = cp.mode === 'pdf' ? '' : `<details class="cf-cpd"><summary>Edit the course details</summary>${CP_ROWS.map(r => { const v = cfCpValues(c)[r.k] || ''; return `<div class="field"><label>${r.l.replace(/<br>.*/, '')}</label>${v.includes('\n') || v.length > 60 ? `<textarea class="mom-input" rows="${Math.min(8, Math.max(2, v.split('\n').length))}" data-cp="${r.k}">${esc(v)}</textarea>` : `<input class="mom-input" data-cp="${r.k}" value="${esc(v)}">`}</div>`; }).join('')}</details>`;
  return `<div class="cf-books"><div class="muted small"><b>${esc(cp.name || 'Course Plan')}</b> — ${cp.mode === 'pdf' ? 'PDF in the SOP format, added as it is (' + (cp.path ? fmtSize(cp.size || 0) + ', kept in the cloud' : (c.files.courseplan || []).length + ' pages') + ')' : 'placed in the SOP format'}</div><div class="cf-chk">${chk}</div>${plans}${ed}
    <div class="btn-group">${up}<button class="btn sm" data-action="cf-cp-word">${icon('download')} Word</button><button class="btn sm" data-action="cf-cp-print">${icon('printer')} Print / PDF</button><button class="btn sm" data-action="cf-cp-del">${icon('trash')} Remove</button></div></div>`;
}
async function cfCpCheckUi() { const c = state.cf; if (!c.cp) { toast('Upload the Course Plan first', 'err'); return null; } try { await cfCpEnsure(c); } catch (e) { toast('Could not load the course plan PDF: ' + e.message, 'err'); return null; } return cfCpPages(c).length ? c : null; }
async function cfPdfPagesToImages(src) {
  const lib = await cfLoadPdfJs(), pdf = await lib.getDocument({ data: src.arrayBuffer ? await src.arrayBuffer() : src }).promise, out = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const pg = await pdf.getPage(n), vp = pg.getViewport({ scale: 1.5 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: x, viewport: vp }).promise;
    out.push(cv.toDataURL('image/jpeg', 0.72));
  }
  return out;
}
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.dataset) return;
  if (t.dataset.change === 'cf-cp-plan' && state.cpPlans) { const m = state.cpPlans.plans[+t.value]; state.cpPlans.sel = +t.value; c.cp = { mode: 'docx', name: c.cp.name, m, kv: {}, check: cfCpCheck(m) }; cfRefresh(); cfPrev(true); return; }
  if (t.dataset.change !== 'cf-cpq' || !t.files[0]) return;
  const f = t.files[0]; t.value = '';
  try {
    toast(`Checking the course plan “${f.name}”…`);
    if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
      const txt = (await cfPdfPages(f)).map(items => cfTtLines(items).map(l => l.text).join('\n')).join('\n'), has = re => re.test(txt);
      const check = [['COURSE PLAN heading', has(/COURSE PLAN/)], ['Course details (Programme, Course Code & Name)', has(/Programme/i) && has(/Course Code\s*&\s*Name/i)], ['Course Outcomes', has(/Course Outcomes/i)], ['Section I – Syllabus Coverage', has(/Syllabus Coverage/i)], ['Section II – CO:PO:PSO Mapping', has(/CO\s*:\s*PO\s*:\s*PSO/i)], ['Section III – Assessment Components', has(/Mapping Course with Assessment/i)], ['Section IV – Rubrics', has(/Evaluation Rubrics?|Assessment Rubric/i)]].map(([n, ok]) => [n, ok, '']);
      if (!(check[0][1] && check[1][1]) && check.filter(x => x[1]).length < 4) { c.cp = null; cfRefresh(); cfPrev(true); return toast('This PDF is not in the SOP Course Plan format (' + check.filter(x => !x[1]).map(x => x[0]).join(', ') + ' not found). Upload the Word (.docx) file so its content can be placed in the SOP format.', 'err'); }
      if (cfBig()) {
        if (f.size > CF_MAX_BIG) return toast('This PDF is ' + fmtSize(f.size) + ' — the limit is 50 MB. Compress it, or upload the Word (.docx) file.', 'err');
        toast('Uploading the course plan (' + fmtSize(f.size) + ')…');
        const old = c.cp && c.cp.path, path = await cfUploadBig(f); if (old) cfDropStored([old]);
        c.files.courseplan = []; c.cp = { mode: 'pdf', name: f.name, check, path, size: f.size }; delete cpImgCache[path]; state.cpPlans = null;
        const imgs = await cfPdfPagesToImages(f); cpImgCache[path] = imgs; check.push(['Pages', true, imgs.length + ' pages']);
      } else {
        const imgs = await cfPdfPagesToImages(f), tot = imgs.reduce((s, d) => s + d.length, 0);
        if (cfTotalSize(c) - (c.files.courseplan || []).reduce((s, x) => s + (x.data || '').length, 0) + tot > CF_MAX_TOTAL) return toast('This PDF is too large to keep without the cloud. Open the portal on the live site (connected to Supabase), or upload the Word (.docx) file.', 'err');
        c.files.courseplan = imgs.map((d, i) => ({ id: Store.uid('f'), name: `${f.name} – page ${i + 1}`, type: 'image/jpeg', size: Math.round(d.length * .75), data: d }));
        c.cp = { mode: 'pdf', name: f.name, check }; state.cpPlans = null;
      }
    } else {
      const plans = cfCpPlans(cfDocxBlocks(await cfDocxXml(f))).filter(m => Object.keys(m.kv).length || m.units.length || m.rubrics.length);
      if (!plans.length) return toast('No course plan found in this file — expected the Course Plan tables (details, Syllabus Coverage, CO:PO:PSO, Assessment, Rubrics)', 'err');
      const idx = cfCpMatch(plans, c), sel = idx >= 0 ? idx : 0, m = plans[sel];
      c.files.courseplan = []; c.cp = { mode: 'docx', name: f.name, m, kv: {}, check: cfCpCheck(m) }; state.cpPlans = { plans, sel };
      if (plans.length > 1 && idx < 0) toast(`“${c.name || c.code || 'This subject'}” was not found among the ${plans.length} course plans — pick it from the list`, 'err');
    }
    state.cfSel = 'courseplan'; state.cfFile = 0; cfRefresh(); cfPrev(true);
    const miss = c.cp.check.filter(x => !x[1]).map(x => x[0]);
    toast(miss.length ? `Course plan added. Not found in the file: ${miss.join('; ')}` : 'Course plan checked — all SOP sections found and added', miss.length ? 'err' : undefined);
  } catch (err) { toast(err.message || 'Could not read the course plan', 'err'); }
});

/* click a page of the preview to see it large (the whole page at a readable size, scrollable) */
document.addEventListener('click', ev => {
  const pg = ev.target.closest && ev.target.closest('#cfPreview .pgbox'); if (!pg || ev.target.closest('button,a,input,select,label,textarea')) return;
  const land = pg.classList.contains('WordSection2');
  const bg = openModal({ title: 'Page preview — scroll to read, click outside to close', body: '<div class="cf-zoom"></div>', size: 'cfz' });
  const box = bg.querySelector('.cf-zoom'); box.innerHTML = pg.outerHTML;
  const b = box.firstElementChild; b.style.zoom = Math.min(1.7, (Math.min(window.innerWidth, 1500) * 0.86) / (land ? 1123 : 794)); b.style.margin = '0 auto'; b.style.boxShadow = '0 2px 14px rgba(10,30,70,.25)';
});
/* ---------- Add File: any document (PDF, image, Word, text) placed in the SOP format ----------
   letterhead + course details + the document + signature line — in the preview, in Print and in Word */
const AF_SECS = ['syllabus', 'labmanual', 'tbook', 'addfile', 'prevqp'];
const cfImgDim = src => new Promise(res => { const i = new Image(); i.onload = () => res({ w: i.naturalWidth, h: i.naturalHeight }); i.onerror = () => res({ w: 1, h: 1 }); i.src = src; });
/* cut the empty white border of a page image (keeps a small margin); a page that is full already is left as it is */
function cfTrimCanvas(cv) {
  const w = cv.width, h = cv.height, d = cv.getContext('2d').getImageData(0, 0, w, h).data, col = new Float64Array(w), row = new Float64Array(h); let total = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 600) { col[x]++; row[y]++; total++; } }
  if (total < 200) return cv;
  /* the box that holds 99.8 % of the ink: a few specks of scan noise far from the text do not stretch it */
  const span = (a, n) => { const lo = total * 0.001; let s = 0, i0 = 0, i1 = n - 1; for (let i = 0; i < n; i++) { s += a[i]; if (s >= lo) { i0 = i; break; } } s = 0; for (let i = n - 1; i >= 0; i--) { s += a[i]; if (s >= lo) { i1 = i; break; } } return [i0, i1]; };
  const [l, r] = span(col, w), [t, bt] = span(row, h), m = 18, x0 = Math.max(0, l - m), y0 = Math.max(0, t - m), x1 = Math.min(w, r + m), y1 = Math.min(h, bt + m), area = (x1 - x0) * (y1 - y0);
  if (area > w * h * 0.93 || area < w * h * 0.12) return cv;   /* already full, or too little to trust (never cut a page down to a speck) */
  const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0; o.getContext('2d').drawImage(cv, x0, y0, o.width, o.height, 0, 0, o.width, o.height); return o;
}
/* a landscape scan that holds two portrait pages side by side (2-up): split it at the white gutter so each page is shown large */
function cfSplit2Up(cv) {
  const w = cv.width, h = cv.height; if (w < h * 1.25) return [cv];
  const d = cv.getContext('2d').getImageData(0, 0, w, h).data, col = new Float64Array(w); let total = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 600) { col[x]++; total++; } }
  if (total < 400) return [cv];
  let best = null;
  for (let x = Math.floor(w * 0.38); x < Math.floor(w * 0.62);) { if (col[x] <= 1) { let s = x, e = x; while (s > 0 && col[s - 1] <= 1) s--; while (e < w && col[e] <= 1) e++; if (!best || e - s > best[1] - best[0]) best = [s, e]; x = e; } else x++; }
  if (!best || best[1] - best[0] < 8) return [cv];
  const mid = Math.round((best[0] + best[1]) / 2); let li = 0; for (let x = 0; x < mid; x++) li += col[x];
  const ri = total - li, part = (x0, x1) => { const o = document.createElement('canvas'); o.width = x1 - x0; o.height = h; o.getContext('2d').drawImage(cv, x0, 0, x1 - x0, h, 0, 0, x1 - x0, h); return o; };
  if (li < total * 0.02) return [part(mid, w)];
  if (ri < total * 0.02) return [part(0, mid)];
  if (li > total * 0.2 && ri > total * 0.2) return [part(0, mid), part(mid, w)];
  return [cv];
}
const cfTrimDataURL = src => new Promise(res => { const i = new Image(); i.onload = () => { const cv = document.createElement('canvas'); cv.width = i.naturalWidth; cv.height = i.naturalHeight; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.drawImage(i, 0, 0); res(cfTrimCanvas(cv).toDataURL('image/jpeg', 0.75)); }; i.onerror = () => res(src); i.src = src; });
async function cfPdfPageImgs(file, from = 1, to = 1e9) {
  const lib = await cfLoadPdfJs(), pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
  const a = Math.max(1, Math.min(pdf.numPages, Math.floor(from) || 1)), z = Math.max(a, Math.min(pdf.numPages, Math.floor(to) || pdf.numPages));
  if (z - a + 1 > 30) throw new Error('That is ' + (z - a + 1) + ' pages — up to 30 pages can be kept with a course file. Choose a smaller page range.');
  for (let n = a; n <= z; n++) {
    const pg = await pdf.getPage(n), vp = pg.getViewport({ scale: 1.7 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: x, viewport: vp }).promise;
    const parts = cfSplit2Up(cv);
    parts.forEach((pc, k) => { const t = cfTrimCanvas(pc); out.push({ data: t.toDataURL('image/jpeg', 0.72), w: t.width, h: t.height, n: parts.length > 1 ? n + 'ab'[k] : n }); });
  }
  return out;
}
function cfAfSize(e) { return (e.pages || []).reduce((s, p) => s + p.data.length, 0) + (e.blocks ? JSON.stringify(e.blocks).length : 0); }
/* a Word table goes into the page flow one row at a time (so a long table can continue on the next page); every row uses the same column widths */
function cfAfTableRows(rows) {
  const n = Math.max(1, ...rows.map(r => r.length)), len = i => rows.reduce((s, r) => s + Math.min(60, String(r[i] || '').length), 0) / rows.length;
  const w = Array.from({ length: n }, (_, i) => Math.max(6, len(i))), tot = w.reduce((a, b) => a + b, 0), colg = '<colgroup>' + w.map(x => '<col style="width:' + (x / tot * 100).toFixed(1) + '%">').join('') + '</colgroup>';
  return rows.map(r => '<tr><td class="afb"><table class="t2" style="table-layout:fixed">' + colg + '<tr>' + Array.from({ length: n }, (_, i) => '<td>' + cpBr(r[i] || '') + '</td>').join('') + '</tr></table></td></tr>');
}
function cfAfPages(c, sec = 'addfile') {
  if (sec === 'syllabus' && c.syl) return cfSylPages(c);
  if (sec === 'labmanual') {       /* the manual's own pages (they carry the department letterhead already) — nothing is added around them */
    const out = []; (c.files.labmanual || []).forEach(e => (e.pages || []).forEach(pg => { const k = Math.min(703 / pg.w, 1015 / pg.h), W = Math.round(pg.w * k), H = Math.round(pg.h * k); out.push(cfBox('<div class="afi" style="display:flex;align-items:center;justify-content:center"><img src="' + pg.data + '" width="' + W + '" height="' + H + '" style="width:' + W + 'px;height:' + H + 'px" alt=""></div>')); })); return out;
  }
  const out = [];
  (c.files[sec] || []).forEach(e => {
    const title = e.title || String(e.name || '').replace(/\.[^.]+$/, '');
    if (e.kind === 'docx') {
      const rows = (e.blocks || []).flatMap(b => b.t === 'tbl' ? cfAfTableRows(b.rows) : ['<tr><td class="afb"><p>' + cpBr(b.text) + '</p></td></tr>']);
      if (rows.length) cfPaged({ land: false, lhEvery: false, tcls: 'afdoc', cols: ['100%'], top: cfDetails(c), title: '<h4>' + esc(title) + '</h4>', head: '<thead></thead>', rows, sig: cfSig('Staff In charge', 'HoD') }).forEach(p => out.push(p));
    } else (e.pages || []).forEach((pg, i, a) => {
      const k = Math.min(703 / pg.w, 850 / pg.h), W = Math.round(pg.w * k), H = Math.round(pg.h * k);
      out.push(cfBox(cfLH(true) + cfDetails1(c) + '<h4 class="afh4">' + esc(title) + (a.length > 1 || sec === 'tbook' || sec === 'syllabus' ? (pg.n && (sec === 'tbook' || sec === 'syllabus') ? ' (Page ' + pg.n + ')' : ' (Page ' + (i + 1) + ' of ' + a.length + ')') : '') + '</h4><div class="afi"><img src="' + pg.data + '" width="' + W + '" height="' + H + '" style="width:' + W + 'px;height:' + H + 'px" alt=""></div>' + cfSig('Staff In charge', 'HoD'), false, 'afp'));
    });
  });
  return out;
}
function cfAfHTML(c, sec = 'addfile') {
  if (sec === 'syllabus') return cfSylHTML(c);
  if (sec === 'labmanual') return cfLmHTML(c);
  const fl = c.files[sec] || [], qp = sec === 'prevqp', tb = sec === 'tbook';
  const up = '<label class="btn sm primary" style="cursor:pointer">' + icon('upload') + (qp ? ' Add Question Paper (PDF / Image / Word) → SOP format' : tb ? ' Add Text Book (PDF) → pages ' + (parseInt(c.tbFrom, 10) || 1) + '–' + (parseInt(c.tbTo, 10) || 5) + ' in SOP format' : ' Add File (PDF / Image / Word) → SOP format') + '<input type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.txt,image/*,application/pdf" hidden data-change="cf-afq" data-sec="' + sec + '"></label>';
  return '<div class="cf-books"><div class="muted small">' + (qp ? 'Add the previous year question paper(s).' : tb ? 'Add the text book (a PDF of any size). Only the pages you choose below are taken.' : 'Add any document.') + ' It is placed in the SOP format — letterhead, course details, the document and the signature line — in the preview, in Print and in Word.</div>' + (tb ? '<div class="cf-pgrange"><div class="field"><label>From page</label><input class="mom-input" type="number" min="1" data-cf="tbFrom" value="' + esc(c.tbFrom || '1') + '"></div><div class="field"><label>To page</label><input class="mom-input" type="number" min="1" data-cf="tbTo" value="' + esc(c.tbTo || '5') + '"></div></div>' : '')
    + fl.map((e, i) => '<div class="cf-file">' + icon('file') + '<input class="mom-input" style="flex:1;min-width:0;padding:5px 8px" data-af-title="' + sec + '|' + i + '" value="' + esc(e.title || '') + '" title="Heading shown above the document"><span class="muted small">' + (e.kind === 'docx' ? 'Word / text' : (e.pages || []).length + ' page' + ((e.pages || []).length === 1 ? '' : 's')) + '</span><button class="act del" data-action="cf-af-del" data-sec="' + sec + '" data-i="' + i + '" title="Remove">' + icon('trash') + '</button></div>').join('')
    + '<div class="btn-group">' + up + '<button class="btn sm" data-action="cf-af-word" data-sec="' + sec + '">' + icon('download') + ' Word</button><button class="btn sm" data-action="cf-af-print" data-sec="' + sec + '">' + icon('printer') + ' Print / PDF</button></div></div>';
}
/* ---------- Lab Manual: add the whole lab manual book, only this subject's manual is picked out by its name ---------- */
async function cfLmIndex(file) {
  const src = await cfSylSource(file), secs = [];
  src.lines.forEach(l => { const m = l.t.match(/^Lab Manual\s*[–-]\s*(.+?)\s*\|\s*Page\s*\d+/i); if (!m) return; const nm = m[1].trim(), last = secs[secs.length - 1]; if (last && last.name === nm) { if (!last.pages.includes(l.pg)) last.pages.push(l.pg); } else if (!secs.some(x => x.name === nm)) secs.push({ name: nm, pages: [l.pg] }); else { const o = secs.find(x => x.name === nm); if (!o.pages.includes(l.pg)) o.pages.push(l.pg); } });
  secs.forEach(x => x.pages.sort((a, b) => a - b));
  return { secs, total: src.total };
}
const cfLmScore = (x, c) => cfSylScore({ key: x.name, title: x.name, code: '', prog: '', sem: '' }, c);
async function cfLmApply(c, i) {
  const s = state.lm, x = s && s.secs[i]; if (!x) return;
  const pages = await cfPdfPickImgs(s.file, x.pages);
  c.files.labmanual = [{ id: Store.uid('f'), name: s.file.name, kind: 'img', size: s.file.size, pages, title: 'Lab Manual – ' + x.name }];
  s.sel = i; state.cfSel = 'labmanual'; state.cfFile = 0; state.cfPg = 0; cfRefresh(); cfPrev(true);
  toast('Lab manual “' + x.name + '” added — ' + pages.length + ' page' + (pages.length === 1 ? '' : 's'));
}
function cfLmHTML(c) {
  const s = state.lm, fl = c.files.labmanual || [];
  const up = '<label class="btn sm primary" style="cursor:pointer">' + icon('upload') + ' ' + (fl.length ? 'Add another lab manual file' : 'Add Lab Manual (PDF — the whole book)') + '<input type="file" accept=".pdf,application/pdf" hidden data-change="cf-lm"></label>';
  let pick = '';
  if (s) {
    const sc = s.secs.map((x, i) => [i, cfLmScore(x, c)]), good = sc.filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).map(([i]) => i), rest = s.secs.map((_, i) => i).filter(i => !good.includes(i));
    const opt = i => '<option value="' + i + '" ' + (i === s.sel ? 'selected' : '') + '>' + esc(s.secs[i].name) + ' · p.' + s.secs[i].pages[0] + (s.secs[i].pages.length > 1 ? '–' + s.secs[i].pages[s.secs[i].pages.length - 1] : '') + '</option>';
    pick = '<div class="field"><label>Lab manual in this file (' + s.secs.length + ' subjects in ' + s.total + ' pages)</label><select class="mom-input" data-change="cf-lm-pick"><option value="">— Select —</option>' + (good.length ? '<optgroup label="Matching your subject">' + good.map(opt).join('') + '</optgroup>' : '') + '<optgroup label="All subjects">' + rest.map(opt).join('') + '</optgroup></select></div>';
  }
  return '<div class="cf-books"><div class="muted small">For practical subjects. Add the department lab manual (the whole book is fine) — only this subject\'s manual is picked out by the Subject Name and shown here as it is issued, ready to print.</div>' + pick
    + fl.map((e, i) => '<div class="cf-file">' + icon('file') + '<span class="cf-fn" style="flex:1">' + esc(e.title || e.name) + '</span><span class="muted small">' + (e.pages || []).length + ' pages</span><button class="act del" data-action="cf-af-del" data-sec="labmanual" data-i="' + i + '" title="Remove">' + icon('trash') + '</button></div>').join('')
    + '<div class="btn-group">' + up + '<button class="btn sm" data-action="cf-af-word" data-sec="labmanual">' + icon('download') + ' Word</button><button class="btn sm" data-action="cf-af-print" data-sec="labmanual">' + icon('printer') + ' Print / PDF</button></div></div>';
}
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf; if (!c || !t.dataset) return;
  if (t.dataset.change === 'cf-lm-pick') { if (t.value !== '') { try { await cfLmApply(c, +t.value); } catch (e) { toast(e.message, 'err'); } } return; }
  if (t.dataset.change !== 'cf-lm' || !t.files[0]) return;
  const f = t.files[0]; t.value = '';
  try {
    toast('Reading the lab manual “' + f.name + '” (' + fmtSize(f.size) + ')…');
    const idx = await cfLmIndex(f);
    if (!idx.secs.length) throw new Error('no “Lab Manual – <subject>” pages found in this file');
    state.lm = { file: f, secs: idx.secs, total: idx.total, sel: -1 };
    let k = idx.secs.length === 1 ? 0 : -1, best = 0; if (k < 0) idx.secs.forEach((x, i) => { const v = cfLmScore(x, c); if (v > best) { best = v; k = i; } }); if (best < 5 && idx.secs.length > 1) k = -1;
    if (k < 0) { state.cfSel = 'labmanual'; cfRefresh(); cfPrev(true); return toast('“' + (c.name || 'This subject') + '” was not found among the ' + idx.secs.length + ' lab manuals — pick it from the list', 'err'); }
    await cfLmApply(c, k);
  } catch (err) { toast('Lab manual: ' + (err.message || 'could not read the file'), 'err'); }
});
function cfAfCheck(sec = 'addfile') { const c = state.cf; if (!cfNeed(c)) return null; if (!cfAfPages(c, sec).length) { toast('Add a file first', 'err'); return null; } return c; }
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.dataset || t.dataset.change !== 'cf-afq' || !t.files.length) return;
  const files = [...t.files], sec = t.dataset.sec || 'addfile'; t.value = '';
  for (const f of files) {
    try {
      toast('Preparing “' + f.name + '” in the SOP format…');
      const n = f.name.toLowerCase(), e = { id: Store.uid('f'), name: f.name, title: (sec === 'prevqp' ? 'Previous Year Question Paper – ' : sec === 'tbook' ? 'Text Book – ' : '') + f.name.replace(/\.[^.]+$/, ''), size: f.size };
      if (/^image\//.test(f.type) || /\.(png|jpe?g|webp|gif)$/.test(n)) { const d = await cfTrimDataURL(await evCompress(f, 2000, 0.8)); e.kind = 'img'; e.pages = [{ data: d, ...(await cfImgDim(d)) }]; }
      else if (/\.pdf$/.test(n) || f.type === 'application/pdf') { e.kind = 'img'; e.pages = sec === 'tbook' ? await cfPdfPageImgs(f, parseInt(c.tbFrom, 10) || 1, parseInt(c.tbTo, 10) || 5) : await cfPdfPageImgs(f); if (sec === 'tbook' && e.pages.length) e.title = 'Text Book – ' + f.name.replace(/\.[^.]+$/, '') + ' (Pages ' + e.pages[0].n + (e.pages.length > 1 ? '–' + e.pages[e.pages.length - 1].n : '') + ')'; }
      else if (/\.docx$/.test(n)) { e.kind = 'docx'; e.blocks = cfDocxBlocks(await cfDocxXml(f)); if (!e.blocks.length) throw new Error('nothing readable in this Word file'); }
      else if (/\.(txt|md|csv)$/.test(n) || /^text\//.test(f.type)) { e.kind = 'docx'; e.blocks = (await f.text()).split(/\r?\n/).filter(l => l.trim()).map(l => ({ t: 'p', text: l })); }
      else throw new Error('use a PDF, image, Word (.docx) or text file');
      if (cfTotalSize(c) + cfAfSize(e) > CF_MAX_TOTAL) throw new Error('the course file is full — remove a file first (the limit is about 3 MB of pages per subject)');
      c.files[sec].push(e);
    } catch (err) { toast('“' + f.name + '”: ' + (err.message || 'could not read it'), 'err'); }
  }
  state.cfSel = sec; state.cfFile = 0; cfRefresh(); cfPrev(true);
});

/* ---------- Preview studio: page navigator, zoom, flip / scroll view, thumbnails, progress ring ---------- */
let cfThT = null, cfScT = 0;
function cfPvBar() {
  const th = state.cfThumbs !== false, fl = state.cfView === 'flip';
  return `<div class="cf-bar" id="cfBar">
    <div class="cf-bg"><button data-action="cf-pg" data-d="-1" title="Previous page (←)">${icon('chevronLeft')}</button><span id="cfPgNo">— / —</span><button data-action="cf-pg" data-d="1" title="Next page (→)">${icon('chevronRight')}</button></div>
    <div class="cf-bg"><button data-action="cf-zoom" data-d="-" title="Zoom out (−)">−</button><span id="cfZoomNo">100%</span><button data-action="cf-zoom" data-d="+" title="Zoom in (+)">+</button><button data-action="cf-zoom" data-d="fit" title="Fit to width">Width</button><button data-action="cf-zoom" data-d="page" title="Show the whole page">Page</button></div>
    <div class="cf-bg"><button data-action="cf-view" id="cfBtnView" class="${fl ? 'on' : ''}" title="Show one page at a time with a flip">${icon('book')} Flip</button><button data-action="cf-thumbs" id="cfBtnTh" class="${th ? 'on' : ''}" title="Page thumbnails">${icon('grid')} Pages</button></div>
    <div class="cf-bg"><button data-action="cf-full" id="cfBtnFull" title="Full screen preview (F · Esc to close)">⤢ Full screen</button><button data-action="cf-pg-print" title="Print / save as PDF — this item only">${icon('printer')} Print</button></div></div>`;
}
function cfPvEnhance() {
  const body = $('#cfPvBody'); if (!body) return;
  const c = state.cf, pgs = [...body.querySelectorAll('.pgbox')];
  pgs.forEach((p, i) => { p.style.setProperty('--i', i); });
  { const fb = $('#cfBtnFull'); if (fb) fb.innerHTML = document.body.classList.contains('cf-fs') ? '✕ Exit full screen' : '⤢ Full screen'; }
  state.cfPg = Math.min(state.cfPg || 0, Math.max(0, pgs.length - 1));
  const view = $('.cf-view'); if (view) { view.classList.toggle('flip', state.cfView === 'flip'); view.classList.toggle('th', state.cfThumbs !== false); }
  const tot = cfVis(c).length, done = cfDone(c), ring = $('#cfRingC'); if (ring) ring.style.strokeDashoffset = (94.25 * (1 - done / tot)).toFixed(2);
  const rt = $('#cfRingT'); if (rt) rt.textContent = done + '/' + tot;
  const sub = $('#cfPvSub'); if (sub) sub.textContent = (c.name || 'New subject') + (c.code ? ' · ' + c.code : '');
  $$('#cfRail .cf-tab').forEach(t => { const d = t.querySelector('.cf-dot'); if (d) d.classList.toggle('ok', cfCount(c, t.dataset.sec) > 0); });
  clearTimeout(cfThT); cfThT = setTimeout(cfBuildThumbs, 140);
  cfPvMark();
}
function cfBuildThumbs() {
  const th = $('#cfThumbs'), body = $('#cfPvBody'), view = $('.cf-view'); if (!th || !body || !view) return;
  const pgs = [...body.querySelectorAll('.pgbox')], show = state.cfThumbs !== false && pgs.length > 1 && pgs.length <= 40;
  th.classList.toggle('has', show);
  if (!show) { th.innerHTML = ''; cfFitPages(); return; }
  th.innerHTML = pgs.map((p, i) => { const land = p.classList.contains('WordSection2'), pw = land ? 1123 : 794, ph = land ? 794 : 1123, k = 80 / pw; return '<button class="cf-th" data-action="cf-pg" data-i="' + i + '" title="Page ' + (i + 1) + '"><div class="cf-thp" style="height:' + Math.round(ph * k) + 'px"><div class="cf-thc" style="width:' + pw + 'px;height:' + ph + 'px;transform:scale(' + k.toFixed(4) + ')"></div></div><small>' + (i + 1) + '</small></button>'; }).join('');
  const fit = () => cfFitPages();
  th.querySelectorAll('.cf-thc').forEach((box, i) => { const q = pgs[i].cloneNode(true); q.style.zoom = ''; q.style.margin = '0'; q.style.animation = 'none'; q.style.boxShadow = 'none'; q.style.transform = 'none'; q.classList.remove('cur'); box.appendChild(q); });
  cfPvMark(); fit();   /* the strip takes width: fit the pages again */
}
function cfPvMark() {
  const body = $('#cfPvBody'); if (!body) return;
  const pgs = [...body.querySelectorAll('.pgbox')], n = pgs.length, i = Math.min(state.cfPg || 0, Math.max(0, n - 1));
  const no = $('#cfPgNo'); if (no) no.textContent = n ? (i + 1) + ' / ' + n : '— / —';
  $$('#cfThumbs .cf-th').forEach((b, k) => b.classList.toggle('on', k === i));
  const on = $('#cfThumbs .cf-th.on'), box = $('#cfThumbs'); if (on && box) box.scrollTop = on.offsetTop - box.clientHeight / 2 + on.offsetHeight / 2;
  if (state.cfView === 'flip') pgs.forEach((p, k) => p.classList.toggle('cur', k === i));
  const z = $('#cfZoomNo'); if (z) z.textContent = Math.round((state.cfZoom || 1) * 100) + '%';
}
function cfGoPage(i, d) {
  const body = $('#cfPvBody'); if (!body) return; const pgs = [...body.querySelectorAll('.pgbox')]; if (!pgs.length) return;
  const cur = state.cfPg || 0, to = Math.max(0, Math.min(pgs.length - 1, i !== null && i !== undefined ? i : cur + d));
  const view = $('.cf-view'); if (view) view.classList.toggle('dir-prev', to < cur);
  state.cfPg = to;
  if (state.cfView === 'flip') { pgs.forEach(p => p.classList.remove('cur')); void body.offsetWidth; pgs[to].classList.add('cur'); body.scrollTop = 0; }
  else body.scrollTo({ top: pgs[to].getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 14, behavior: 'smooth' });
  cfPvMark();
}
document.addEventListener('scroll', ev => {
  const b = ev.target; if (!b || b.id !== 'cfPvBody' || state.cfView === 'flip' || cfScT) return;
  cfScT = requestAnimationFrame(() => { cfScT = 0; const top = b.getBoundingClientRect().top + b.clientHeight / 3; let k = 0; [...b.querySelectorAll('.pgbox')].forEach((p, i) => { if (p.getBoundingClientRect().top <= top) k = i; }); if (k !== state.cfPg) { state.cfPg = k; cfPvMark(); } });
}, true);
window.addEventListener('hashchange', () => document.body.classList.remove('cf-fs'));
function cfFull(on) {
  const card = $('#cfPreview') && $('#cfPreview').closest('.mom-preview-card'); if (!card) return;
  const to = on === undefined ? !card.classList.contains('cf-full') : on;
  card.classList.toggle('cf-full', to); document.body.classList.toggle('cf-fs', to);
  const b = $('#cfBtnFull'); if (b) b.innerHTML = to ? '✕ Exit full screen' : '⤢ Full screen';
  state.cfZoom = 1; setTimeout(() => { cfFitPages(); cfPvMark(); }, 60);
}
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && document.body.classList.contains('cf-fs') && !$('#modal')) { cfFull(false); return; }
  const pv = $('#cfPreview'); if (!pv || $('#modal') || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') || !pv.matches(':hover')) return;
  if ((ev.key === 'f' || ev.key === 'F') && !ev.ctrlKey && !ev.metaKey) { cfFull(); }
  else if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); cfGoPage(null, 1); }
  else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); cfGoPage(null, -1); }
  else if (ev.key === '+' || ev.key === '=') { state.cfZoom = Math.min(2.5, (state.cfZoom || 1) * 1.2); cfFitPages(); cfPvMark(); }
  else if (ev.key === '-') { state.cfZoom = Math.max(0.4, (state.cfZoom || 1) / 1.2); cfFitPages(); cfPvMark(); }
});

document.addEventListener('change', ev => {
  const t = ev.target; if (!t || t.type !== 'file' || !t.dataset || !/^cf-/.test(t.dataset.change || '') || !t.files) return;
  const bad = [...t.files].filter(f => f.size === 0); if (!bad.length) return;
  ev.stopImmediatePropagation(); t.value = '';
  toast('“' + bad[0].name + '” is empty (0 bytes) — the download or copy did not finish. Download / copy it again to a normal folder (not an online-only cloud folder) and select it again.', 'err');
}, true);
/* ---------- Syllabus: whatever syllabus the staff upload (PDF or Word, any layout) is read and written again in the SOP syllabus format ---------- */
const SY_HDR = /Subject\s+(Subject\s+)?Title|Course\s*Code\s+Course\s*Title|Credit\s+(Lecture|L\b)/i;
const SY_HEAD = /^[A-Z0-9][A-Z0-9 ()&.,'\/–-]{3,80}$/;
const SY_BAD = /^(SEMESTER|UNIT|REFERENCES?|OBJECTIVE|GOAL|COURSE OUTCOME|LIST OF|MAPPING|TEXT ?BOOK|VISION|MISSION|PEO|PROGRAM|SYLLABUS)|\bPAGE\b|REGULATION|COLLEGE/i;
const SY_FURN = /Regulation\s*\d{4}\s*$|^\d+\s*Page\s*\||^\d{1,3}$/i;
const SY_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
const SY_ROW = /^(?:([A-Z0-9][A-Z0-9-]{4,})\s+)?(.+?)\s+(\d+)\s+(\d+|–|-)\s+(\d+|–|-)\s+(\d+|–|-)\s+(Theory|Practical|Theor|Project|[A-Za-z]+)$/;
/* the lines of the file (a PDF page by page; a Word file with its tables flattened to one line per row) */
async function cfSylSource(file) {
  const n = file.name.toLowerCase();
  if (/\.docx$/.test(n)) {
    const lines = []; cfDocxBlocks(await cfDocxXml(file)).forEach(b => { if (b.t === 'p') b.text.split('\n').forEach(t => lines.push({ t, pg: 0 })); else b.rows.forEach(r => lines.push({ t: r.map(x => String(x).replace(/\n/g, ' ')).join(' '), pg: 0 })); });
    return { lines, total: 0, kind: 'docx' };
  }
  const pages = await cfPdfPages(file), lines = []; pages.forEach((items, i) => cfTtLines(items).forEach(l => lines.push({ t: l.text, pg: i + 1 })));
  return { lines, total: pages.length, kind: 'pdf' };
}
/* a course starts at its table heading ("Course Code | Course Title …" / "Subject | Subject Title | Credit …") that is followed by COURSE OUTCOMES */
function cfSyllabusIndex(src) {
  const L = src.lines, N = L.length, starts = [];
  const hasCO = j => { for (let k = j; k < Math.min(N, j + 90); k++) if (/Course Outcomes?|Learning Outcomes?|\bCOs?\s?1\b/i.test(L[k].t)) return true; return false; };
  for (let j = 0; j < N; j++) {
    if (!SY_HDR.test(L[j].t) || !hasCO(j)) continue;
    const last = starts[starts.length - 1]; if (last && j - last.hl < 8) continue;
    const before = (L[j - 1] ? L[j - 1].t : '').trim(); let title = '', code = '', s0 = j, isHead = false;
    if (j >= 1 && SY_HEAD.test(before) && before === before.toUpperCase() && !SY_BAD.test(before)) { title = before; s0 = j - 1; isHead = true; }
    else for (let k = j + 1; k < Math.min(N, j + 7); k++) { const r = L[k].t.match(SY_ROW); if (r && !/^(Code|Subject)/i.test(L[k].t)) { code = r[1] && /\d/.test(r[1]) ? r[1] : ''; title = ((r[1] && !code ? r[1] + ' ' : '') + r[2]).trim(); break; } }
    if (!title) continue;
    for (let k = Math.max(0, s0 - 5); k < s0; k++) if (/^SEMESTER\s*[–-]/i.test(L[k].t) || /\bPage\s*\|/.test(L[k].t) || /Regulation\s*\d{4}\s*$/i.test(L[k].t)) { s0 = k; break; }
    const sem = (L.slice(s0, j + 1).find(x => /^SEMESTER\s*[–-]/i.test(x.t)) || { t: '' }).t.trim(), prog = ((L.slice(s0, j + 1).find(x => /\bPage\s*\|/.test(x.t)) || { t: '' }).t.replace(/^.*Page\s*\|\s*/, '')).trim();
    const key = title.replace(/\s*[–-]\s*(CORE|ELECTIVE|ALLIED|SKILL ENHANCEMENT|VALUE ADDED)(\s+(PRACTICAL|THEORY))?\s*$/i, '').replace(/\s+CORE\s+PRACTICAL\s*$/i, ' PRACTICAL').replace(/\s*\(THEORY\)\s*/i, ' ').trim();
    starts.push({ title, key, code, sem, prog, s0, hl: j, isHead, start: L[s0].pg, end: L[s0].pg, e0: N - 1 });
  }
  /* Every "Course Outcome(s)" block (followed by CO 1) is one course — catches the layouts whose table heading is not the usual one */
  const anchors = []; for (let j = 0; j < N; j++) { if (/^Course Outcomes?\b/i.test(L[j].t) && !/mapping/i.test(L[j].t) && (L.slice(j, j + 5).some(x => /^CO\s?(1\b|:)/i.test(x.t)) || L.slice(Math.max(0, j - 8), j).some(x => /^CO\s?[1-5]\b/i.test(x.t))) && (!anchors.length || j - anchors[anchors.length - 1] > 8)) anchors.push(j); }
  let list = starts;
  if (anchors.length > starts.length) {
    const HDR2 = /^(Subject|Course)\b.*\b(Title|Credit|Code)\b|^Subject\s+Code/i, STOP = /^(Goal|Objectives?|Course Outcomes?|Prerequisites?|Unit\s+I\b|Course Introduction|Mapping|BATCH)\b|^CO\s?\d/i;
    list = anchors.map((aj, k) => {
      const prevA = k ? anchors[k - 1] : -1, old = starts.filter(o => o.hl < aj && aj - o.hl < 90 && o.hl > prevA).pop();
      if (old && (old.code || old.sem)) return { ...old };
      let h = -1; for (let q = aj - 1; q >= Math.max(prevA + 1, aj - 32); q--) if (HDR2.test(L[q].t)) { h = q; break; }
      let title = '', tag = '', s0 = h >= 0 ? h : Math.max(prevA + 1, aj - 3);
      if (h >= 0) {
        const parts = []; for (let q = h + 1; q < aj && parts.length < 5; q++) { const t = L[q].t.trim(); if (!t || /^Code$/i.test(t)) continue; if (STOP.test(t)) break; parts.push(t); }
        let t = parts.join(' '); if (/\bPractical\b/i.test(t)) tag = 'Practical';
        t = /[-–]\s*(Theory|Practical)\b/i.test(t) ? t.replace(/[-–]\s*(Theory|Practical)\b/i, ' ') : t.replace(/\b(Theory|Practical)\b/i, ' ');
        title = t.replace(/\b(Subject|Code|Credit|Lecture|Tutorial|Type|Title|Core|Elective|Allied)\b/gi, ' ').replace(/(^|\s)[-–]+(?=\s|$)/g, ' ').replace(/\b\d+\b/g, ' ').replace(/^(\s*[a-z]{1,2}\b)+/, ' ').replace(/\s+/g, ' ').trim();
      }
      if (!title) { for (let q = aj - 1; q >= Math.max(prevA + 1, aj - 12); q--) { const t = L[q].t.trim(); if (SY_HEAD.test(t) && t === t.toUpperCase() && !SY_BAD.test(t) && !STOP.test(t)) { title = t; s0 = q; break; } } }
      if (!title) { if (prevA >= 0 && aj - prevA < 150) return null; title = 'Course on page ' + (L[aj].pg || Math.round(aj / 40) + 1); }
      if (tag && !/practical/i.test(title)) title += ' (Practical)';
      for (let q = Math.max(0, s0 - 3); q < s0; q++) if (/^BATCH\s*:/i.test(L[q].t)) { s0 = q; break; }
      const bt = L.slice(Math.max(0, s0 - 1), aj).find(x => /^BATCH\s*:/i.test(x.t));
      return { title, key: title.replace(/\s*\(Practical\)$/i, ' PRACTICAL').trim(), code: '', sem: '', prog: bt ? bt.t.replace(/^BATCH\s*:\s*/i, '').trim() : '', s0, hl: aj, isHead: true, start: L[s0].pg, end: L[s0].pg, e0: N - 1 };
    }).filter(Boolean);
  }
  list.forEach((x, k) => { const nx = list[k + 1]; x.e0 = Math.min(nx ? nx.s0 - 1 : N - 1, x.s0 + 500); x.end = L[x.e0].pg || x.start; });
  return { courses: list, total: src.total };
}
function cfSylScore(x, c) {
  const nm = cfNorm(c.name), cd = String(c.code || '').toUpperCase(), cw = cfWordsOf(c.name), xt = cfNorm(x.key || x.title); let s = 0;
  if (cd && x.code && x.code.toUpperCase() === cd) s = 10;
  else if (nm && xt === nm) s = 9;
  else if (nm && xt && (xt.includes(nm) || nm.includes(xt))) s = 7;
  else { const tw = cfWordsOf(x.key || x.title), common = cw.filter(w => tw.includes(w)).length; if (cw.length && common) s = 6 * common / Math.max(cw.length, tw.length); }
  if (s >= 5) { const wantP = /\(P\)|practical|\blab\b/i.test(c.name) || /P$/i.test(c.code || ''); s += wantP === /PRACTICAL/i.test(x.title) ? 0.5 : -0.5; }
  if (s >= 2) { const hint = cfClassWords((c.tt ? c.tt.classLine : '') + ' ' + (c.className || '')), pw = cfClassWords(x.prog + ' ' + x.sem); s += 0.1 * hint.filter(w => pw.includes(w)).length; }
  return s;
}
function cfSylMatch(list, c) { let best = -1, score = 0; list.forEach((x, i) => { const s = cfSylScore(x, c); if (s > score) { score = s; best = i; } }); return score >= 5 ? best : -1; }
/* the lines of one course → the fields of the SOP syllabus page */
function cfSylParse(seg, ctx) {
  const m = { sem: '', tag: '', code: '', title: '', credit: '', L: '', T: '', P: '', ctype: '', prereq: '', intro: '', focus: '', outcomes: [], units: [], total: '', textbooks: [], references: [], web: [], poHead: [], matrix: [], prog: '', reg: '2024', pg0: ctx.pg0 || 1 };
  let L = seg.map(s => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
  L.forEach(l => { const pm = l.match(/\bPage\s*\|\s*(.+)$/); if (pm && !m.prog) m.prog = pm[1].trim(); const rm = l.match(/Regulation\s*(\d{4})/i); if (rm) m.reg = rm[1]; if (/^SEMESTER\s*[–-]/i.test(l) && !m.sem) m.sem = l; });
  L = L.filter(l => !SY_FURN.test(l));
  const bullet = /^([●○•▪]|-)\s+/, itemStart = /^(\d+[.)]|[●○•▪]|-)\s+/;
  const items = lines => { const out = []; lines.forEach(l => { if (itemStart.test(l) || !out.length) out.push(l.replace(itemStart, '')); else out[out.length - 1] += ' ' + l; }); return out; };
  /* course table */
  const h = L.findIndex(l => SY_HDR.test(l)); let rowTitle = '';
  if (h >= 0) for (let k = h + 1; k < Math.min(L.length, h + 7); k++) { const r = L[k].match(SY_ROW); if (r && !/^(Code|Subject)/i.test(L[k])) { m.code = r[1] && /\d/.test(r[1]) ? r[1] : ''; rowTitle = ((r[1] && !m.code ? r[1] + ' ' : '') + r[2]).trim(); m.credit = r[3]; m.L = r[4]; m.T = r[5]; m.P = r[6]; m.ctype = r[7]; break; } }
  const head = ctx.heading || '';
  m.title = head ? cfTitleCase((ctx.key || head).replace(/\s+PRACTICAL$/i, '')) + (/PRACTICAL/i.test(head) ? ' (Practical)' : '') : rowTitle;
  const tg = head.match(/[–-]\s*(CORE|ELECTIVE|ALLIED)\b|\b(CORE|ELECTIVE|ALLIED)\s+PRACTICAL\s*$/i); if (tg) m.tag = (tg[1] || tg[2]).toUpperCase();
  /* introduction */
  const take = (re, stop) => { const i = L.findIndex(l => re.test(l)); if (i < 0) return ''; const out = [L[i].replace(re, '').trim()]; for (let k = i + 1; k < L.length && !stop.test(L[k]); k++) out.push(L[k]); return out.join(' ').replace(/\s+/g, ' ').trim(); };
  const pre = take(/^Prerequisites?\s*[:\-–]?\s*/i, /^(Course Introduction|Course Focus|COURSE OUTCOMES|Goal)/i);
  const pi = L.findIndex(l => /^Prerequisites?\b/i.test(l)), pOwn = pi >= 0 ? L[pi].replace(/^Prerequisites?\s*:?\s*/i, '').trim() : '';
  let introPre = '';
  if (pOwn) { m.prereq = pOwn; introPre = (pre.startsWith(pOwn) ? pre.slice(pOwn.length) : pre).trim(); } else m.prereq = pre;
  m.intro = take(/^Course Introduction\s*/i, /^(Course Focus|COURSE OUTCOMES|Prerequisites)/i) || take(/^Goal\s*:\s*/i, /^(Objectives?|Course Outcome)/i);
  if (introPre && /^Course Introduction/i.test(L[L.findIndex(l => /^Course Introduction/i.test(l))] || '')) m.intro = (introPre + ' ' + m.intro).trim();
  else if (introPre) m.prereq = pre;
  m.focus = take(/^Course Focus on\s*/i, /^(COURSE OUTCOMES|On completion)/i);
  const oj = L.findIndex(l => /^Objectives?\s*:?/i.test(l));
  if (oj >= 0) { const ob = []; const first = L[oj].replace(/^Objectives?\s*:?\s*/i, ''); if (first) ob.push(first); for (let k = oj + 1; k < L.length && !/^Course Outcome/i.test(L[k]); k++) ob.push(L[k]); const it = items(ob).filter(Boolean); if (it.length) m.intro = (m.intro ? m.intro + '\n' : '') + 'Objectives:\n' + it.map((x, i) => (i + 1) + '. ' + x).join('\n'); }
  /* course outcomes */
  const UNIT = /^Unit\s+([IVX]+)\b\s*[:.\-–]?\s*(.*)$/i, oi = L.findIndex(l => /^COURSE OUTCOMES?\b|^Course Outcomes?\s*:?$|^Course Outcomes?\s*:/i.test(l));
  const u0 = L.findIndex((l, i) => i > Math.max(oi, 0) && UNIT.test(l)), cc = L.findIndex(l => /^COURSE CONTENT/i.test(l));
  const oEnd = [u0, cc].filter(x => x >= 0).sort((a, b) => a - b)[0] ?? L.length;
  if (oi >= 0) for (let k = oi + 1; k < oEnd; k++) { const l = L[k], mm = l.match(/^CO\s*(\d+)\s*[:.\-–]?\s*(.*)$/i); if (mm) m.outcomes.push(mm[2]); else if (m.outcomes.length && !/^On completion/i.test(l)) m.outcomes[m.outcomes.length - 1] += ' ' + l; }
  /* units (and the list of practicals) */
  const STOP = /^(Total\s*:|Text\s*Books?\b|Textbook\b|Reference\s*Books?|REFERENCES?\b|Web\s*Resources?|MAPPING OF|Mapping of Course)/i;
  let k = u0 >= 0 ? u0 : L.length, cur = null; const units = [];
  for (; k < L.length; k++) {
    const l = L[k]; if (STOP.test(l)) break;
    const um = l.match(UNIT);
    if (um) { cur = { t: '', p: '', x: [] }; units.push(cur); const rest = um[2], pm = rest.match(/^(.*?)\s+(\d+)\s+Periods?\s*(.*)$/i); if (pm) { cur.t = pm[1].trim(); cur.p = pm[2]; if (pm[3]) cur.x.push(pm[3]); } else if (rest) cur.x.push(rest); }
    else if (/^LIST OF PRACTICALS/i.test(l)) { cur = { t: 'List of Practicals', p: '', x: [], lab: 'Practicals', list: true }; units.push(cur); const rest = l.replace(/^LIST OF PRACTICALS\s*:?\s*/i, ''); if (rest) cur.x.push(rest); }
    else if (cur) cur.x.push(l);
  }
  m.units = units.map(u => {
    let text = u.list ? items(u.x).map((x, i) => (i + 1) + '. ' + x).join('\n') : items2(u.x), t = u.t;
    if (!t) { const mm = text.match(/^([^:\n]{3,70}):\s*([\s\S]*)$/); if (mm) { t = mm[1].trim(); text = mm[2].trim(); } }
    return { t, p: u.p, x: text, lab: u.lab || '' };
  });
  function items2(lines) { const out = []; lines.forEach(l => { if (!out.length) out.push(l); else if (itemStart.test(l)) out.push(l); else out[out.length - 1] += ' ' + l; }); return out.map(x => x.replace(bullet, '• ')).join('\n'); }
  const tl = L.find(l => /^Total\s*:/i.test(l)); m.total = tl ? tl.replace(/^Total\s*:\s*/i, '') : '';
  if (!m.total && m.units.some(u => u.p)) m.total = m.units.reduce((s, u) => s + (+u.p || 0), 0) + ' Periods';
  /* books and web resources */
  const bi = L.findIndex((l, i) => i >= Math.max(u0, 0) && /^(Text\s*Books?|Textbook|Reference\s*Books?|REFERENCES?|Web\s*Resources?)\b/i.test(l)); let mode = '';
  const add = (arr, s) => { const mm = s.match(/^(\d+)[.)]\s*(.*)$/); if (mm || !arr.length) arr.push(mm ? mm[2] : s); else arr[arr.length - 1] += ' ' + s; };
  if (bi >= 0) for (const l of L.slice(bi)) {
    if (/^(MAPPING OF|Mapping of Course)/i.test(l)) break;
    let mm;
    if ((mm = l.match(/^Text\s*Books?\s*:?\s*(.*)$/i)) || (mm = l.match(/^Textbook\s*:?\s*(.*)$/i))) { mode = 'textbooks'; if (mm[1]) add(m.textbooks, mm[1]); continue; }
    if ((mm = l.match(/^Reference\s*Books?\s*:?\s*(.*)$/i)) || (mm = l.match(/^REFERENCES?\s*:?\s*(.*)$/i))) { mode = 'references'; if (mm[1]) add(m.references, mm[1]); continue; }
    if ((mm = l.match(/^Web\s*Resources?\s*:?\s*(.*)$/i))) { mode = 'web'; if (mm[1]) add(m.web, mm[1]); continue; }
    if (/^Total\s*:/i.test(l)) continue;
    if (mode) add(m[mode], l);
  }
  /* CO – PO – PSO mapping */
  const mi = L.findIndex(l => /^(MAPPING OF|Mapping of Course)/i.test(l));
  if (mi >= 0) {
    const reg = L.slice(mi), hl = reg.find(l => (l.match(/\b(PSO|PO)\s?\d+\b/gi) || []).length >= 3);
    if (hl) m.poHead = (hl.match(/\b(PSO|PO)\s?\d+\b/gi) || []).map(x => x.replace(/\s/g, '').toUpperCase());
    const seen = new Set();
    reg.forEach((l, i) => {
      const mm = l.match(/^CO\s*(\d+)\s+(.+)$/i); if (!mm || seen.has(+mm[1])) return; seen.add(+mm[1]);
      let tk = mm[2].split(' ').map(x => /^[–-]$/.test(x) ? '–' : x), q = i + 1;
      while (m.poHead.length && tk.length < m.poHead.length && reg[q] && !/^CO\s*\d/i.test(reg[q]) && reg[q].length < 40 && /^[\w–-]+( [\w–-]+)*$/.test(reg[q])) { tk = tk.concat(reg[q].split(' ').map(x => /^[–-]$/.test(x) ? '–' : x)); q++; }
      m.matrix.push({ co: +mm[1], v: tk });
    });
    if (!m.poHead.length && m.matrix.length) { const n = Math.max(...m.matrix.map(r => r.v.length)); m.poHead = n === 15 ? [...Array.from({ length: 12 }, (_, i) => 'PO' + (i + 1)), 'PSO1', 'PSO2', 'PSO3'] : Array.from({ length: n }, (_, i) => 'PO' + (i + 1)); }
    m.matrix.forEach(r => { r.v = r.v.slice(0, m.poHead.length); while (r.v.length < m.poHead.length) r.v.push('–'); });
  }
  return m;
}
/* the SOP syllabus page(s) */
function cfSylPages(c) {
  const m = c.syl; if (!m) return [];
  const prog = m.prog || c.className || (c.tt && String(c.tt.classLine || '').replace(/^Class\s*:\s*/i, '').split('/')[0].trim()) || c.department;
  const frame = (inner, i) => { const src = letterheadSrc(); return cfBox('<div class="syf"><div class="syh">' + (src ? (typeof DEFAULT_LETTERHEAD !== 'undefined' && src === DEFAULT_LETTERHEAD ? '<div class="sylg"><img src="' + src + '" alt=""></div>' : '<img src="' + src + '" height="46" alt="">') : '<span></span>') + '<div class="syt">Rathinam College of Arts and Science (Autonomous) | Regulation ' + esc(m.reg || '2024') + '</div></div><div class="syb">' + inner + '</div><div class="syfoot"><b>' + ((+m.pg0 || 1) + i) + '</b> Page | <b>' + esc(prog) + '</b></div></div>'); };
  const semLine = m.sem || ('SEMESTER – ' + (c.semester || '') + (m.tag ? ' | ' + m.tag : '')), segs = [];
  const td = (v, cls = 'ctr') => '<td class="' + cls + '">' + cpBr(v || '') + '</td>';
  segs.push({ h: '<div style="margin-bottom:5mm"><div class="sybar">' + esc(semLine) + '</div><table class="cpt sy"><colgroup><col style="width:17%"><col style="width:36%"><col style="width:9%"><col style="width:6%"><col style="width:6%"><col style="width:6%"><col style="width:20%"></colgroup><thead><tr><th>Course Code</th><th>Course Title</th><th>Credit</th><th>L</th><th>T</th><th>P</th><th>Type</th></tr></thead><tbody><tr>' + td(m.code) + td(m.title, 'ctr b') + td(m.credit, 'ctr b') + td(m.L) + td(m.T) + td(m.P) + td(m.ctype, 'ctr b') + '</tr></tbody></table></div>' });
  const lbl = (a, b) => '<tr><td class="lb">' + a + '</td><td>' + cpBr(b || '–') + '</td></tr>';
  segs.push({ h: '<div style="margin-bottom:5mm"><table class="cpt sy"><colgroup><col style="width:17%"><col></colgroup><tbody>' + lbl('Prerequisites', m.prereq) + lbl('Course Introduction', m.intro) + lbl('Course Focus on', m.focus) + '</tbody></table></div>' });
  if (m.outcomes.length) segs.push({ h: '<div style="margin-bottom:5mm"><table class="cpt sy"><colgroup><col style="width:12%"><col></colgroup><thead><tr><th colspan="2" class="bar">COURSE OUTCOMES</th></tr></thead><tbody><tr><td colspan="2" class="b">On completion of this course, the students will be able to:</td></tr>' + m.outcomes.map((x, i) => '<tr><td class="lb">CO ' + (i + 1) + '</td><td>' + cpBr(x) + '</td></tr>').join('') + '</tbody></table></div>' });
  if (m.units.length) segs.push({ cls: 'sy', repeatHead: true, colg: '<colgroup><col style="width:12%"><col></colgroup>', head: '<thead><tr><th colspan="2" class="bar">COURSE CONTENT</th></tr></thead>',
    rows: m.units.map((u, i) => '<tr><td class="lb">' + esc(u.lab || 'Unit ' + (SY_ROMAN[i + 1] || i + 1)) + '</td><td><div class="syuh"><b>' + esc(u.t) + '</b><b>' + (u.p ? esc(u.p) + ' Periods' : '') + '</b></div><div>' + cpBr(u.x) + '</div></td></tr>').concat(m.total ? ['<tr><td colspan="2" class="syto">Total: ' + esc(m.total) + '</td></tr>'] : []) });
  const books = [['Text Books', m.textbooks], ['Reference Books', m.references], ['Web Resources', m.web]].filter(x => x[1].length);
  if (books.length) segs.push({ h: '<div style="margin-top:5mm"><table class="cpt sy"><colgroup><col style="width:17%"><col></colgroup><tbody>' + books.map(([a, arr]) => '<tr><td class="lb">' + a + '</td><td>' + arr.map((x, i) => '<div class="syit"><span>' + (i + 1) + '.</span><span>' + esc(x) + '</span></div>').join('') + '</td></tr>').join('') + '</tbody></table></div>' });
  if (m.matrix.length) {
    const po = m.poHead.filter(x => /^PO/i.test(x) && !/^PSO/i.test(x)), pso = m.poHead.filter(x => /^PSO/i.test(x)), letters = m.matrix.some(r => r.v.some(v => /^[HML]$/i.test(v)));
    segs.push({ brk: true, h: '<div class="sybar c">MAPPING OF COURSE OUTCOMES WITH PROGRAMME OUTCOMES AND PROGRAMME SPECIFIC OUTCOMES</div>' });
    segs.push({ cls: 'sy sm', repeatHead: true, colg: '<colgroup><col style="width:13%">' + m.poHead.map(() => '<col>').join('') + '</colgroup>',
      head: '<thead><tr><th rowspan="2">Course Outcome</th><th colspan="' + (po.length || m.poHead.length) + '">Programme Outcomes</th>' + (pso.length ? '<th colspan="' + pso.length + '">PSOs</th>' : '') + '</tr><tr>' + m.poHead.map(x => '<th>' + esc(x) + '</th>').join('') + '</tr></thead>',
      rows: m.matrix.map(r => '<tr><td class="ctr b">CO ' + r.co + '</td>' + r.v.map(v => '<td class="ctr">' + esc(v) + '</td>').join('') + '</tr>').concat(['<tr><td colspan="' + (m.poHead.length + 1) + '" class="ctr"><i>' + (letters ? 'H – High, M – Medium, L – Low correlation' : '3 – Strong correlation, 2 – Moderate correlation, 1 – Less correlation, ‘–’ – No correlation') + '</i></td></tr>']) });
    segs.push({ h: '<div class="syi">L – Lecture | T – Tutorial | P – Practical | C – Credit</div>' });
  }
  return cfFlow(segs, frame);
}
const cfSylList = (a, n) => (Array.isArray(a) ? a : []).join('\n');
function cfSylSet(c, k, v) {
  const m = c.syl; if (!m) return;
  const lines = v.split('\n').map(x => x.trim()).filter(Boolean);
  if (k === 'outcomes') m.outcomes = lines.map(x => x.replace(/^CO\s*\d+\s*[:.\-–]?\s*/i, ''));
  else if (k === 'units') m.units = lines.map(l => { const p = l.split('|').map(x => x.trim()); return { t: p[0] || '', p: (p[1] || '').replace(/\D/g, ''), x: (p.slice(2).join(' | ') || '').replace(/ ⏎ /g, '\n'), lab: '' }; });
  else if (k === 'textbooks' || k === 'references' || k === 'web') m[k] = lines;
  else m[k] = v;
}
async function cfSylApply(c, k) {
  const s = state.syl, x = s && s.courses[k]; if (!x) return false;
  const seg = s.src.lines.slice(x.s0, x.e0 + 1).map(l => l.t);
  const m = cfSylParse(seg, { heading: x.isHead ? x.title : '', key: x.key, pg0: x.start || 1 });
  if (!m.title) m.title = x.key || x.title;
  if (m.units.length + m.outcomes.length >= 2) {
    c.syl = m; c.files.syllabus = []; s.sel = k; state.cfSel = 'syllabus'; state.cfFile = 0; state.cfPg = 0; cfRefresh(); cfPrev(true);
    toast('Syllabus of “' + m.title + '” written in the SOP format — ' + m.outcomes.length + ' outcomes, ' + m.units.length + ' units' + (m.matrix.length ? ', CO–PO mapping' : '') + '. Check it below.'); return true;
  }
  if (s.src.kind === 'pdf' && s.file && x.start) {                    /* the content could not be read: keep the original pages, in the SOP page */
    const nums = []; for (let n = x.start; n <= Math.min(x.end || x.start, x.start + 5); n++) nums.push(n);
    const pages = await cfPdfPickImgs(s.file, nums), e = { id: Store.uid('f'), name: s.file.name, kind: 'img', size: s.file.size, pages, title: 'Syllabus – ' + x.title };
    c.syl = null; c.files.syllabus = [e]; s.sel = k; state.cfSel = 'syllabus'; cfRefresh(); cfPrev(true);
    toast('The content of “' + x.title + '” could not be read, so its original pages were added instead', 'err'); return true;
  }
  toast('Could not read the content of “' + x.title + '” — fill it in below', 'err'); return false;
}
async function cfPdfPickImgs(file, nums) {
  const lib = await cfLoadPdfJs(), pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
  for (const n of nums) {
    if (n < 1 || n > pdf.numPages) continue;
    const pg = await pdf.getPage(n), vp = pg.getViewport({ scale: 1.7 }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height;
    const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: x, viewport: vp }).promise;
    const t = cfTrimCanvas(cv); out.push({ data: t.toDataURL('image/jpeg', 0.72), w: t.width, h: t.height, n });
  }
  return out;
}
function cfSylHTML(c) {
  const s = state.syl, m = c.syl, e = (c.files.syllabus || [])[0];
  const up = '<label class="btn sm primary" style="cursor:pointer">' + icon('upload') + ' ' + (m || e ? 'Add another syllabus file' : 'Add Syllabus (PDF / Word — the whole book) → SOP format') + '<input type="file" accept=".pdf,.docx,application/pdf" hidden data-change="cf-syl"></label>';
  let pick = '';
  if (s) {
    const sc = s.courses.map((x, i) => [i, cfSylScore(x, c)]), good = sc.filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).map(([i]) => i), rest = s.courses.map((_, i) => i).filter(i => !good.includes(i));
    const opt = i => { const x = s.courses[i]; return '<option value="' + i + '" ' + (i === s.sel ? 'selected' : '') + '>' + esc(x.title) + (x.prog ? ' · ' + esc(x.prog.slice(0, 40)) : '') + (x.sem ? ' · ' + esc(x.sem.replace(/\s*\|.*$/, '')) : '') + (x.start ? ' · p.' + x.start + (x.end > x.start ? '–' + x.end : '') : '') + '</option>'; };
    pick = '<div class="field"><label>Course in this syllabus (' + s.courses.length + ' courses' + (s.total ? ' in ' + s.total + ' pages' : '') + ')</label><select class="mom-input" data-change="cf-syl-pick"><option value="">— Select —</option>' + (good.length ? '<optgroup label="Matching your subject">' + good.map(opt).join('') + '</optgroup>' : '') + '<optgroup label="All courses">' + rest.map(opt).join('') + '</optgroup></select></div>';
  }
  const f = (k, l, w) => '<div class="field"' + (w ? ' style="grid-column:span ' + w + '"' : '') + '><label>' + l + '</label><input class="mom-input" data-sy="' + k + '" value="' + esc(m[k] || '') + '"></div>';
  const ta = (k, l, rows, v) => '<div class="field"><label>' + l + '</label><textarea class="mom-input" rows="' + rows + '" data-sy="' + k + '">' + esc(v) + '</textarea></div>';
  const edit = m ? '<details class="cf-cpd"><summary>Check / correct the syllabus content</summary><div class="cf-ttc">' + f('sem', 'Semester line', 2) + f('code', 'Course Code') + f('title', 'Course Title', 2) + f('credit', 'Credit') + f('L', 'L') + f('T', 'T') + f('P', 'P') + f('ctype', 'Type') + f('prog', 'Programme (page footer)', 2) + '</div>'
    + ta('prereq', 'Prerequisites', 1, m.prereq) + ta('intro', 'Course Introduction', 3, m.intro) + ta('focus', 'Course Focus on', 1, m.focus)
    + ta('outcomes', 'Course Outcomes (one per line)', 5, cfSylList(m.outcomes)) + ta('units', 'Course Content — one unit per line: Title | Periods | Topics', 8, m.units.map(u => [u.t, u.p, String(u.x || '').replace(/\n/g, ' ⏎ ')].join(' | ')).join('\n')) + f('total', 'Total periods')
    + ta('textbooks', 'Text Books (one per line)', 2, cfSylList(m.textbooks)) + ta('references', 'Reference Books (one per line)', 3, cfSylList(m.references)) + ta('web', 'Web Resources (one per line)', 2, cfSylList(m.web))
    + '<div class="muted small">The CO–PO mapping table is taken as read from the file.</div></details>' : '';
  return '<div class="cf-books"><div class="muted small">Add the syllabus file (a PDF or Word file, any layout, the whole book is fine). This subject\'s course is picked out by the Subject Name / Code above and written again in the SOP syllabus format.</div>'
    + (m ? '<div class="cf-chk"><span class="badge b-green">' + icon('check') + ' ' + esc(m.title) + '</span><span class="badge b-blue">' + m.outcomes.length + ' outcomes · ' + m.units.length + ' units' + (m.matrix.length ? ' · CO–PO mapping' : '') + '</span></div>' : '')
    + (e ? '<div class="cf-file">' + icon('file') + '<input class="mom-input" style="flex:1;min-width:0;padding:5px 8px" data-af-title="syllabus|0" value="' + esc(e.title || '') + '"><span class="muted small">' + (e.pages || []).length + ' page(s) · original pages</span><button class="act del" data-action="cf-af-del" data-sec="syllabus" data-i="0" title="Remove">' + icon('trash') + '</button></div>' : '')
    + pick + edit + '<div class="btn-group">' + up + (m ? '<button class="btn sm danger" data-action="cf-syl-del">' + icon('trash') + ' Remove</button>' : '') + '<button class="btn sm" data-action="cf-af-word" data-sec="syllabus">' + icon('download') + ' Word</button><button class="btn sm" data-action="cf-af-print" data-sec="syllabus">' + icon('printer') + ' Print / PDF</button></div></div>';
}
document.addEventListener('change', async ev => {
  const t = ev.target, c = state.cf;
  if (!c || !t.dataset) return;
  if (t.dataset.change === 'cf-syl-pick') { if (t.value !== '') { try { await cfSylApply(c, +t.value); } catch (e) { toast(e.message, 'err'); } } return; }
  if (t.dataset.change !== 'cf-syl' || !t.files[0]) return;
  const f = t.files[0]; t.value = '';
  try {
    toast('Reading the syllabus “' + f.name + '” (' + fmtSize(f.size) + ')…');
    const src = await cfSylSource(f), idx = cfSyllabusIndex(src);
    if (!idx.courses.length) {
      if (!src.lines.length) throw new Error('this file has no readable text (a scanned copy?) — add it with “Add File” instead, or upload the Word / text-based PDF');
      const nm = c.name || f.name.replace(/\.[^.]+$/, '');                    /* no course table found: read the whole file as this one subject's syllabus */
      idx.courses.push({ title: nm, key: nm, code: '', sem: '', prog: '', s0: 0, hl: 0, isHead: false, start: 1, end: src.total || 1, e0: src.lines.length - 1 });
    }
    state.syl = { src, file: f, courses: idx.courses, total: idx.total, sel: -1 };
    const k = idx.courses.length === 1 ? 0 : cfSylMatch(idx.courses, c);   /* a file with one course is that subject's syllabus */
    if (k < 0) { state.cfSel = 'syllabus'; cfRefresh(); cfPrev(true); return toast('“' + (c.name || c.code || 'This subject') + '” was not found among the ' + idx.courses.length + ' courses — pick it from the list', 'err'); }
    await cfSylApply(c, k);
  } catch (err) { toast('Syllabus: ' + (err.message || 'could not read the file'), 'err'); }
});

/* ---------- save / open / list ---------- */
function cfSave() {
  const c = state.cf;
  if (!c.name.trim()) return toast('Enter the subject name', 'err');
  const files = {}, meta = JSON.parse(JSON.stringify(c));
  CF_SECTIONS.forEach(x => { files[x.id] = {}; meta.files[x.id] = (c.files[x.id] || []).map(({ data, pages, blocks, ...m }) => { const dd = pages ? JSON.stringify({ pages }) : blocks ? JSON.stringify({ blocks }) : data; if (dd) files[x.id][m.id] = dd; return m; }); });
  meta.books = meta.books.filter(b => b.title.trim() || b.author.trim());
  if (!meta.books.length) meta.books = [{ title: '', author: '', publisher: '', edition: '', yr: '' }];
  meta.updated = today();
  const prev = (D().courseFiles || []).find(x => x.id === meta.id);
  if (prev) { const keep = new Set(cfPaths(c)); cfDropStored(cfPaths(prev).filter(p => !keep.has(p))); }
  if (!meta.id) meta.id = Store.uid('cf');
  const list = D().courseFiles, i = list.findIndex(x => x.id === meta.id);
  if (i >= 0) list[i] = meta; else { list.unshift(meta); notify(`Course file added: ${meta.name}`, '#/iqac/reports'); }
  D()[cfMediaKey(meta.id)] = files;
  c.id = meta.id;
  if (Store.save()) { rerender(); renderNotifs(); toast('Course file saved'); }
}
function cfLoad(id) {
  const meta = (D().courseFiles || []).find(x => x.id === id); if (!meta) return null;
  const media = D()[cfMediaKey(id)] || {}, c = { ...cfBlank(), ...JSON.parse(JSON.stringify(meta)) };
  CF_SECTIONS.forEach(x => { c.files[x.id] = ((meta.files || {})[x.id] || []).map(m => { const raw = (media[x.id] || {})[m.id] || ''; if (m.kind) { let o = {}; try { o = JSON.parse(raw); } catch { /* empty */ } return { ...m, pages: o.pages, blocks: o.blocks }; } return { ...m, data: raw }; }); });
  return c;
}
function cfCtxFor(c) {
  const sc = D().settings.schools.find(q => q.name === c.school), dp = sc && sc.departments.find(q => q.name === c.department);
  return { school: c.school, department: c.department, back: sc && dp ? `#/iqac/reports/${sc.id}/${dp.id}/coursefile` : '#/iqac/reports' };
}
let cfListSync = 0;
function cfListHTML(school, dept, head, can) {
  const list = cfFor(school, dept);
  if (Date.now() - cfListSync > 15000 && typeof Cloud !== 'undefined') { cfListSync = Date.now(); setTimeout(() => Cloud.refresh().then(ch => { if (ch && typeof rerender === 'function' && /coursefile\s*$/.test(location.hash)) rerender(); }), 30); }   /* always show what the other users have saved */
  const btn = can ? `<button class="btn primary" data-action="cf-create" data-s="${school.id}" data-d="${dept.id}">${icon('plus')} New Subject</button>` : '';
  const refresh = `<button class="btn" data-action="cloud-refresh" title="Load what other users saved">↻ Refresh</button>`;
  return `${head}<div class="card"><div class="card-head"><h3>${list.length} subject${list.length === 1 ? '' : 's'}</h3><div class="btn-group">${refresh}${btn}</div></div>
  ${list.length ? `<div class="table-wrap"><table class="tbl"><thead><tr><th>Subject</th><th>Code</th><th>Faculty</th><th>Class · Sem</th><th>Course file</th><th></th></tr></thead><tbody>
    ${list.map(x => { const tot = cfVis(x).length, n = cfVis(x).filter(s => ((x.files || {})[s.id] || []).length || (s.id === 'textbook' && (x.books || []).some(b => b.title && b.title.trim())) || (s.id === 'assignment' && (x.assignments || []).some(a => cfQs(a).length)) || (s.id === 'seminar' && cfQs({ topics: x.seminarTopics }).length) || CF_FIXED[s.id] || (s.id === 'timetable' && x.tt) || (s.id === 'namelist' && x.nlClass) || (s.id === 'courseplan' && x.cp)).length;
      return `<tr><td><div class="title-cell" data-action="cf-open" data-id="${x.id}" style="cursor:pointer">${icon('file')} ${esc(x.name)}</div></td><td>${esc(x.code || '—')}</td><td class="small">${esc(x.faculty || '—')}</td><td class="small">${esc(x.className || '—')} · ${esc(x.semester)}</td>
      <td><span class="badge ${n === tot ? 'b-green' : n ? 'b-blue' : 'b-amber'}">${n} / ${tot} items</span></td>
      <td><div class="actions"><button class="act" title="Open / upload" data-action="cf-open" data-id="${x.id}">${icon('edit')}</button><button class="act" title="Word" data-action="cf-word-saved" data-id="${x.id}">${icon('download')}</button><button class="act" title="Print / PDF" data-action="cf-print-saved" data-id="${x.id}">${icon('printer')}</button>${can ? `<button class="act del" title="Delete" data-action="cf-del" data-id="${x.id}">${icon('trash')}</button>` : ''}</div></td></tr>`; }).join('')}
  </tbody></table></div>` : `<div class="empty">${icon('file')}<h3>No course files yet for ${esc(dept.name)}</h3><p class="muted">Add a subject, then add its files and sheets.</p>${btn}</div>`}</div>`;
}

const CourseFileActions = {
  'cf-sel': el => { state.cfSel = el.dataset.sec; state.cfFile = 0; state.cfPg = 0; cfPrev(true); },
  'cf-pg': el => cfGoPage(el.dataset.i !== undefined ? +el.dataset.i : null, el.dataset.d ? +el.dataset.d : 0),
  'cf-full': () => cfFull(), 'cf-zoom': el => { const d = el.dataset.d; if (d === 'page') { const b = $('#cfPvBody'), p = b && b.querySelector('.pgbox'); if (p) { const land = p.classList.contains('WordSection2'), pw = land ? 1123 : 794, ph = land ? 794 : 1123, base = Math.min(1, (b.clientWidth - 32) / pw); state.cfZoom = Math.max(0.4, Math.min(2.5, ((b.clientHeight - 44) / ph) / base)); cfFitPages(); cfPvMark(); const pg = b.querySelectorAll('.pgbox')[state.cfPg || 0]; if (pg) b.scrollTop = pg.offsetTop - 12; } return; } state.cfZoom = d === 'fit' ? 1 : Math.max(0.4, Math.min(2.5, (state.cfZoom || 1) * (d === '+' ? 1.2 : 1 / 1.2))); cfFitPages(); cfPvMark(); },
  'cf-view': () => { state.cfView = state.cfView === 'flip' ? 'scroll' : 'flip'; const b = $('#cfBtnView'); if (b) b.classList.toggle('on', state.cfView === 'flip'); const v = $('.cf-view'); if (v) v.classList.toggle('flip', state.cfView === 'flip'); $$('#cfPvBody .pgbox').forEach(p => p.classList.remove('cur')); cfPvMark(); },
  'cf-thumbs': () => { state.cfThumbs = state.cfThumbs === false; const b = $('#cfBtnTh'); if (b) b.classList.toggle('on', state.cfThumbs !== false); const v = $('.cf-view'); if (v) v.classList.toggle('th', state.cfThumbs !== false); cfBuildThumbs(); setTimeout(cfFitPages, 30); },
  'cf-pg-print': async () => { const c = state.cf; if (!cfNeed(c)) return; try { if (cfSel() === 'courseplan') await cfCpEnsure(c); } catch (e) { return toast('Could not load the course plan: ' + e.message, 'err'); } const h = cfSheets(c); if (!h) return toast('Nothing to print in this item yet', 'err'); cfPrintHTML(h, cfFileName(c) + '_' + cfSel()); },
  'cf-pvfile': el => { state.cfFile = +el.dataset.i; cfPrev(true); },
  'cf-new': () => { state.cf = cfBlank(); state.cfSel = CF_SECTIONS[0].id; state.cfFile = 0; rerender(); },
  'cf-save': () => cfSave(),
  'cf-print': () => cfPrint(state.cf),
  'cf-word': () => cfWord(state.cf),
  'cf-fixed-print': el => cfPrintHTML(cfFixedPage(el.dataset.sec), (CF_ALL.find(x => x.id === el.dataset.sec) || {}).name),
  'cf-tt-blank': () => { state.cf.tt = cfTtBlank(state.cf); state.cfSel = 'timetable'; cfRefresh(); cfPrev(true); },
  'cf-tt-use': el => { if (cfTtUseMaster(state.cf, +el.dataset.i)) { state.cfSel = 'timetable'; cfRefresh(); cfPrev(true); } },
  'cf-mtt-del': () => { if (!cfIsMaster()) return; confirmDialog('Remove the master time table? Course files keep the hours they already took from it.', () => { D().masterTT = null; Store.save(); cfRefresh(); toast('Master time table removed'); }, 'Remove'); },
  'cf-tt-del': () => { state.cf.tt = null; cfRefresh(); cfPrev(true); },
  'cf-tt-print': () => { const c = cfTtCheck(); if (c) cfPrintHTML(cfTtPages(c).join(''), cfFileName(c) + '_TimeTable'); },
  'cf-tt-word': () => { const c = cfTtCheck(); if (c) { downloadBlob(cfMhtml(cfTtPages(c).join(''), 'Time Table'), cfFileName(c) + '_TimeTable.doc'); toast('Word document downloaded'); } },
  'cf-nl-print': () => { const c = cfNlCheck(); if (c) cfPrintHTML(cfNamePages(c).join(''), cfFileName(c) + '_NameList'); },
  'cf-nl-word': () => { const c = cfNlCheck(); if (c) { downloadBlob(cfMhtml(cfNamePages(c).join(''), 'Name List'), cfFileName(c) + '_NameList.doc'); toast('Word document downloaded'); } },
  'cf-cp-print': async () => { const c = await cfCpCheckUi(); if (c) cfPrintHTML(cfCpPages(c).join(''), cfFileName(c) + '_CoursePlan'); },
  'cf-cp-word': async () => { const c = await cfCpCheckUi(); if (c) { downloadBlob(cfMhtml(cfCpPages(c).join(''), 'Course Plan'), cfFileName(c) + '_CoursePlan.doc'); toast('Word document downloaded'); } },
  'cf-cp-del': () => { const c = state.cf; c.cp = null; /* the stored PDF is removed when the course file is saved */ c.files.courseplan = []; state.cpPlans = null; cfRefresh(); cfPrev(true); },
  'cf-syl-del': () => { const c = state.cf; c.syl = null; c.files.syllabus = []; cfRefresh(); cfPrev(true); },
  'cf-af-del': el => { state.cf.files[el.dataset.sec || 'addfile'].splice(+el.dataset.i, 1); cfRefresh(); cfPrev(true); },
  'cf-af-print': el => { const s = el.dataset.sec || 'addfile', c = cfAfCheck(s); if (c) cfPrintHTML(cfAfPages(c, s).join(''), cfFileName(c) + (s === 'prevqp' ? '_PreviousYearQP' : s === 'tbook' ? '_TextBook' : s === 'syllabus' ? '_Syllabus' : '_Files')); },
  'cf-af-word': el => { const s = el.dataset.sec || 'addfile', c = cfAfCheck(s); if (c) { downloadBlob(cfMhtml(cfAfPages(c, s).join(''), 'Files'), cfFileName(c) + (s === 'prevqp' ? '_PreviousYearQP' : s === 'tbook' ? '_TextBook' : s === 'syllabus' ? '_Syllabus' : '_Files') + '.doc'); toast('Word document downloaded'); } },
  'cf-sem-print': () => cfSemPrint(),
  'cf-sem-word': () => cfSemWord(),
  'cf-as-add': () => { const a = state.cf.assignments; a.push({ id: Store.uid('as'), no: String(a.length + 1), topics: '' }); cfRefresh(); },
  'cf-as-del': el => { state.cf.assignments.splice(+el.dataset.i, 1); cfRefresh(); },
  'cf-as-print': el => cfAssignPrint(+el.dataset.i),
  'cf-as-word': el => cfAssignWord(+el.dataset.i),
  'cf-book-add': () => { state.cf.books.push({ title: '', author: '', publisher: '', edition: '', yr: '' }); cfRefresh(); },
  'cf-book-del': el => { const b = state.cf.books; b.splice(+el.dataset.i, 1); if (!b.length) b.push({ title: '', author: '', publisher: '', edition: '', yr: '' }); cfRefresh(); },
  'cf-file-del': el => { state.cf.files[el.dataset.sec].splice(+el.dataset.i, 1); cfRefresh(); },
  'cf-dl': async el => { const f = state.cf.files[el.dataset.sec][+el.dataset.i]; if (f && f.path) { try { const j = await cfFilesApi({ op: 'get', path: f.path }); downloadDataURL(j.url + (j.url.includes('?') ? '&' : '?') + 'download=' + encodeURIComponent(f.name), f.name); } catch (err) { toast(err.message, 'err'); } } else if (f && f.data) downloadDataURL(f.data, f.name); else toast('File not available', 'err'); },
  'cf-create': el => {
    const { school, dept } = orgFind(el.dataset.s, el.dataset.d); if (!school || !dept) return;
    state.cfCtx = { school: school.name, department: dept.name, back: `#/iqac/reports/${school.id}/${dept.id}/coursefile` };
    state.cf = cfBlank(); location.hash = '#/coursefile';
  },
  'cf-open': el => { const c = cfLoad(el.dataset.id); if (!c) return; state.cfCtx = cfCtxFor(c); state.cf = c; location.hash = '#/coursefile'; },
  'cf-print-saved': el => { const c = cfLoad(el.dataset.id); if (c) cfPrint(c); },
  'cf-word-saved': el => { const c = cfLoad(el.dataset.id); if (c) cfWord(c); },
  'cf-del': el => {
    const x = D().courseFiles.find(r => r.id === el.dataset.id); if (!x) return;
    confirmDialog(`Delete the course file “${esc(x.name)}” with all its uploaded files? This cannot be undone.`, () => {
      cfDropStored(cfPaths(x)); D().courseFiles = D().courseFiles.filter(r => r.id !== x.id); D()[cfMediaKey(x.id)] = null;
      if (state.cf && state.cf.id === x.id) state.cf = null;
      Store.save(); rerender(); toast('Course file deleted');
    });
  },
};

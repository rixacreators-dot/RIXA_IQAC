/* ==========================================================
   Data layer — empty initial data + localStorage persistence
   ========================================================== */
const STORE_KEY = 'iqac_portal_v2';
const SESSION_KEY = 'iqac_portal_session_v2';

const INSTITUTION = {
  name: 'RATHINAM GLOBAL',
  sub: '(DEEMED TO BE UNIVERSITY)',
  portal: 'IQAC & NAAC Accreditation Portal',
};

const DEFAULTS = {
  institution: 'Rathinam Global (Deemed to be University)',
  school: 'Design, Media and Communication',
  department: 'Department of Visual Communication',
  departments: ['Department of Visual Communication', 'IQAC Cell'],
  signatories: ['HOD', 'Dean', 'REGISTRAR'],
  admin: { name: 'Vignesh M', email: 'vignesh.viscom@rathinam.in', role: 'Administrator', designation: 'IQAC Coordinator' },
};

const ACADEMIC_YEARS = ['AY 2026 – 2027', 'AY 2025 – 2026', 'AY 2024 – 2025', 'AY 2023 – 2024'];

/* Departments list is editable in Settings; populated from the store on load */
let DEPARTMENTS = [...DEFAULTS.departments];

const SOP_CATEGORIES = [
  { id: 'iqac', name: 'IQAC – SOPs' },
  { id: 'naac', name: 'NAAC – SOPs' },
  { id: 'nba', name: 'NBA – SOPs' },
  { id: 'academic', name: 'Academic Processes' },
  { id: 'admin', name: 'Administrative Processes' },
  { id: 'dept', name: 'Departmental SOPs' },
  { id: 'other', name: 'Other SOPs' },
];

const SOP_STATUSES = ['Draft', 'Under Review', 'Active', 'Archived'];
const APPROVAL_STAGES = ['Prepared', 'HoD Review', 'IQAC Review', 'Approved'];

const CRITERIA = [
  { id: 1, roman: 'I', name: 'Curricular Aspects', icon: 'book' },
  { id: 2, roman: 'II', name: 'Teaching-Learning & Evaluation', icon: 'graduation' },
  { id: 3, roman: 'III', name: 'Research, Innovations & Extension', icon: 'flask' },
  { id: 4, roman: 'IV', name: 'Infrastructure & Learning Resources', icon: 'landmark' },
  { id: 5, roman: 'V', name: 'Student Support & Progression', icon: 'users' },
  { id: 6, roman: 'VI', name: 'Governance, Leadership & Management', icon: 'settings' },
  { id: 7, roman: 'VII', name: 'Institutional Values & Best Practices', icon: 'leaf' },
];

/* NAAC metric framework (definitions only — progress starts at 0) */
const METRIC_DEFS = {
  1: [['1.1.1', 'Curriculum design & relevance to local, national, global needs'], ['1.2.1', 'Programmes with CBCS / elective course system'], ['1.2.2', 'Add-on / certificate programmes offered'], ['1.3.1', 'Integration of cross-cutting issues in curriculum'], ['1.3.2', 'Experiential learning through projects / internships'], ['1.4.1', 'Structured feedback on curriculum from stakeholders']],
  2: [['2.1.1', 'Enrolment percentage'], ['2.1.2', 'Seats filled against reserved categories'], ['2.2.1', 'Assessment of learning levels; programmes for slow & advanced learners'], ['2.3.1', 'Student-centric methods & experiential learning'], ['2.4.1', 'Full-time teachers against sanctioned posts'], ['2.5.1', 'Transparent & robust internal assessment'], ['2.6.1', 'Programme & course outcomes stated and communicated']],
  3: [['3.1.1', 'Grants received for research projects'], ['3.2.1', 'Ecosystem for innovation & incubation'], ['3.3.1', 'Research papers in UGC-CARE journals'], ['3.3.2', 'Books & chapters in edited volumes'], ['3.4.1', 'Extension activities in neighbourhood community'], ['3.5.1', 'Collaborations / MoUs for faculty & student exchange']],
  4: [['4.1.1', 'Adequate infrastructure for teaching-learning'], ['4.1.2', 'Expenditure on infrastructure augmentation'], ['4.2.1', 'Library automated with ILMS'], ['4.3.1', 'IT facilities including Wi-Fi updated'], ['4.4.1', 'Expenditure on maintenance of physical facilities']],
  5: [['5.1.1', 'Scholarships & freeships provided'], ['5.1.3', 'Capacity building & skills enhancement initiatives'], ['5.2.1', 'Placement of outgoing students'], ['5.2.2', 'Students progressing to higher education'], ['5.3.1', 'Awards / medals for sports & cultural activities'], ['5.4.1', 'Alumni association contribution']],
  6: [['6.1.1', 'Governance reflective of vision & mission'], ['6.2.1', 'Institutional perspective plan deployed'], ['6.3.1', 'Welfare measures for teaching & non-teaching staff'], ['6.3.3', 'Professional development programmes for staff'], ['6.4.1', 'Strategies for mobilisation & optimal use of funds'], ['6.5.1', 'IQAC contribution to institutionalising quality assurance']],
  7: [['7.1.1', 'Measures for promotion of gender equity'], ['7.1.2', 'Facilities for alternate sources of energy'], ['7.1.3', 'Waste management facilities'], ['7.1.4', 'Water conservation facilities'], ['7.2.1', 'Two best practices successfully implemented'], ['7.3.1', 'Institutional distinctiveness']],
};

/* IQAC modules — a generic record engine drives all of them */
const IQAC_MODULES = [
  { id: 'meetings', name: 'IQAC Meetings', icon: 'users', color: 'var(--blue)', desc: 'Schedule meetings, agenda & minutes',
    fields: [['title', 'Meeting Title', 'text'], ['date', 'Date', 'date'], ['venue', 'Venue', 'text'], ['agenda', 'Agenda', 'textarea'], ['minutes', 'Minutes / Resolutions', 'textarea'], ['status', 'Status', 'select:Scheduled,Completed,Postponed']],
    columns: ['title', 'date', 'venue', 'status'] },
  { id: 'atr', name: 'Action Taken Report (ATR)', icon: 'clipboardCheck', color: 'var(--green)', desc: 'Track resolutions and actions taken',
    fields: [['title', 'Action Item', 'text'], ['owner', 'Responsible', 'text'], ['due', 'Due Date', 'date'], ['remarks', 'Action Taken / Remarks', 'textarea'], ['status', 'Status', 'select:Open,In Progress,Completed']],
    columns: ['title', 'owner', 'due', 'status'] },
  { id: 'initiatives', name: 'Quality Initiatives', icon: 'lightbulb', color: 'var(--amber)', desc: 'Quality improvement initiatives',
    fields: [['title', 'Initiative', 'text'], ['dept', 'Department', 'dept'], ['date', 'Start Date', 'date'], ['outcome', 'Expected Outcome', 'textarea'], ['status', 'Status', 'select:Planned,In Progress,Completed']],
    columns: ['title', 'dept', 'date', 'status'] },
  { id: 'audit', name: 'Academic Audit', icon: 'barChart', color: 'var(--blue)', desc: 'Internal & external academic audits',
    fields: [['title', 'Audit', 'text'], ['dept', 'Department', 'dept'], ['date', 'Audit Date', 'date'], ['score', 'Score (%)', 'number'], ['findings', 'Key Findings', 'textarea'], ['status', 'Status', 'select:Scheduled,Completed,Report Pending']],
    columns: ['title', 'dept', 'date', 'score', 'status'] },
  { id: 'feedback', name: 'Feedback & Analysis', icon: 'message', color: 'var(--blue)', desc: 'Stakeholder feedback & ATR',
    fields: [['title', 'Feedback Survey', 'text'], ['stakeholder', 'Stakeholder', 'select:Students,Teachers,Alumni,Employers,Parents'], ['date', 'Collected On', 'date'], ['responses', 'Responses', 'number'], ['analysis', 'Analysis Summary', 'textarea'], ['status', 'Status', 'select:Collecting,Analysed,ATR Published']],
    columns: ['title', 'stakeholder', 'responses', 'status'] },
  { id: 'practices', name: 'Best Practices', icon: 'star', color: 'var(--amber)', desc: 'Document institutional best practices',
    fields: [['title', 'Practice Title', 'text'], ['objective', 'Objectives', 'textarea'], ['evidence', 'Evidence of Success', 'textarea'], ['year', 'Year', 'text'], ['status', 'Status', 'select:Draft,Documented,Published']],
    columns: ['title', 'year', 'status'] },
  { id: 'distinct', name: 'Institutional Distinctiveness', icon: 'trophy', color: 'var(--text-2)', desc: 'Area distinctive to institution',
    fields: [['title', 'Area of Distinctiveness', 'text'], ['description', 'Description', 'textarea'], ['year', 'Year', 'text'], ['status', 'Status', 'select:Draft,Final']],
    columns: ['title', 'year', 'status'] },
  { id: 'annual', name: 'Annual Report', icon: 'file', color: 'var(--blue)', desc: 'IQAC annual reports',
    fields: [['title', 'Report Title', 'text'], ['year', 'Academic Year', 'text'], ['date', 'Submitted On', 'date'], ['summary', 'Summary', 'textarea'], ['status', 'Status', 'select:Draft,Submitted,Approved']],
    columns: ['title', 'year', 'date', 'status'] },
];

function sopContent(title) {
  const subject = title.replace(/\s*–\s*SOP$/i, '');
  return {
    purpose: `To establish a standard, documented procedure for ${subject.toLowerCase()} ensuring consistency, transparency and continuous quality improvement in line with IQAC / NAAC guidelines.`,
    scope: `Applicable to all departments, teaching and non-teaching staff, and stakeholders involved in ${subject.toLowerCase()} across the university.`,
    responsibilities: 'IQAC Coordinator – overall monitoring\nHeads of Department – implementation at department level\nCriterion Coordinators – data & evidence collection\nFaculty Members – execution and reporting',
    procedure: `Initiate the process and circulate the plan to all stakeholders\nCollect required inputs / data in prescribed formats\nReview inputs at department level and consolidate\nSubmit consolidated report to IQAC for verification\nIQAC reviews, records observations and recommends actions\nDocument outcomes and upload evidence to the Data Repository\nReview effectiveness annually and update this SOP`,
    records: 'Minutes, attendance sheets, reports, evidence files, and approval records.',
  };
}

/* ---------- NAAC File Allotment: files kept by each department and the faculty in charge ---------- */
/* [name of the file, remarks (one line per point), faculty] — file number = prefix + S.No */
const VISCOM_NAAC_FILES = [
  ['Department Profile & Sanctioned Order List', 'Department Profile should be updated every year mentioning the achievement of the department (staff and students – summary), results, admission, placement, events organized etc. (within two pages).\nSanctioned Order List: University approval copy for the course (from CPA to PA); if there is an increase in intake, the same to be added to the file.\nAlso, NIRF ranking, NAAC and Autonomous certificate should be maintained in the file.', 'G GAYATHRI'],
  ['Board of Studies & Academic Advisory Committee, Syllabus & Curriculum, Panel of Examiners, Revision Made, Summary of Feedback from Alumni, Students, Staff, Employers regarding Curriculum change', 'BoS file should contain the following:\n1. List of BoS members\n2. List of Academic Advisory Committee\n3. Revision Summary\n4. Feedback summary (Alumni, Employer, Students, Staff)\n5. Inviting letter copy – Academic Advisory, BoS\n6. Minutes of Meeting – Academic Advisory, BoS\n7. Thanks Letter – Members of Academic Advisory, BoS', 'ATHREYA'],
  ['MoU', 'List of MoU Signed\nCopy of MoU\nFollow-up action regarding MoU, outcome of the MoU\nRenewal of MoU', 'G GAYATHRI'],
  ['Visitors Book & Guest Profile', 'Visitors Book – Receive the comments, particulars of each and every guest visiting the department.\nProfile of Guest visiting the Department for Guest Lecture, Seminar, Workshop, Conference, BoS, Academic Advisory etc.\nList of Guest Visited – Semester Wise Consolidation signed by Principal', 'ATHREYA'],
  ['Stock Register & Equipment List – Invoices', 'Stock Register: all the equipment should be entered in the stock register (Recurring / Non-recurring).\nList of equipment in each lab to be maintained with invoices.\nEquipment status is to be maintained.\nEquipment service particulars to be maintained.', 'JOMON CJ'],
  ['Department Publications', 'Department publications:\n1. Proceedings with ISBN\n2. Proceedings without ISBN\n3. Newsletter / Magazine by department\n4. Souvenir released during Technical Symposium\n5. Books published by Department Staff\nYearly Consolidated List needs to be maintained', 'KAILASH'],
  ['Proctorial Record / Green Card', 'Tutor has to maintain the Proctorial card and update the details as and when.\nOnce the batch finishes, the HoD has to collect the Proctorial card and keep it in safe custody.\nWhenever there is a tutor change, the HoD has to receive the Proctorial Card and hand over the same to the corresponding tutor.', 'KRUBA'],
  ['Admission – Nominal Roll, Drop out, Community Wise Count, Re-Admission / Transfer / Discontinued List / Degree Completion / Fee Concession / Scholarship / Other State / Students Categorization', '1. Nominal Roll: List of students admitted\n2. Discontinued / Drop out – Students discontinued list – semester wise needs to be maintained\n3. Community Wise Count – Community Wise Count of the students for each batch\n4. Re-Admission – List of Students Re-admitted\n5. Transfer – University Communication, Subject Exception, List of Transferred students\n6. Degree Completion – List of students who completed the Degree & year of completion\n7. Fee Concession – Students with Management Fee concession, Merit Scholarship, SC / ST Scholarship / other Scholarship\n8. Student Categorization – Students with Tamil / English Medium, Other Language, Other State', 'KRUBA'],
  ['Time Table & Workload', 'Timetable & Workload:\n1. Faculty requirement particulars\n2. Workload & Time Table – Format 1 to 8\n3. Lab Timetable\n4. Allied Department request proforma\n5. Elective suggestion obtained from students', 'KRUBA'],
  ['Staff Meeting Record (Department)', 'Circular for Department Staff Meeting\nMinutes of Meeting of Department Staff Meeting\nAction Taken Report – Staff Meeting – Follow-up', 'VIGNESH'],
  ['Department Calendar & Activities Conducted & Press Coverage', 'Department Calendar: In the beginning of every semester, Head of the Department in consultation with department staff members has to prepare the Department Calendar creating the provision for conducting Guest Lecture, Seminar, Workshop, Conference, Add-on Course, Value-Added Course, Certificate Course etc.\nActivities Conducted: At the end of every semester, the summary of events organized by the department needs to be placed in the file.\nPress Coverage: If any press coverage or social media coverage happened, the same to be kept in the file.', 'SARAVANAN'],
  ['Department Accounts & Budget', 'Department Accounts & Budget: utilization of budgeted amount for GL, Seminar, Workshop, Conference, Certificate course should be kept in file.', 'KAILASH'],
  ['Research & Consultancy (List of Ph.D. Guides, List of Faculty doing Ph.D., List of Projects Applied, List of Consultancy Applied)', 'List of Ph.D. Guides (Guide Recognition copy to be maintained)\nList of Faculty doing Ph.D. (University registration copy to be maintained)\nList of Projects Applied / On-going / Completed (Communication from Agency to be maintained)\nList of Consultancy Applied / On-going / Completed (Communication from Agency to be maintained)\nStatement of Submission of Bills, Report need to be maintained.', 'G GAYATHRI'],
  ['Books, Journals, Magazines in Library', 'List of Books in the Library for the Department\nNewly added Books in the library for the department\nJournals / Magazines subscribed in the library', 'JOMON CJ'],
  ['Result Analysis, Galley, Internal Marks, Exam Timetable, Arrear List', 'ESE Result Analysis, ESE Galley, Internal Marks, ESE Timetable, Arrears List should be kept in this file.\nFor each semester the above details need to be kept.\nCIA Test related particulars should be kept in the Class Advisor file.', 'VIGNESH'],
  ['Staff Profile', 'Each and every staff who joins the department should place their profile in the staff profile.\nIn the beginning of the year the updated profile should be kept and the old profile needs to be replaced.', 'KAILASH'],
  ['Staff Conferences / Workshop / FDP / Symposium Attended / Presented', 'Certificate Copy to be kept in file.\nPaper Presented – Copy of Proceeding page to be kept in the file.\nSemester wise – Consolidated list needs to be maintained.', 'SARAVANAN'],
  ['Class Advisor File – Monthly Attendance, CIA Test Consolidated, Lack of Attendance, Student Leave / OD Request, Medical Certificate', 'Nominal Roll\nCIA Marks Consolidated\nModel Marks Consolidated\nLack of Attendance, Monthly Attendance, Student Leave / OD / Medical Certificate', 'CLASS ADVISOR (to be maintained in a single file) – RISWAN'],
  ['Co-curricular & Extracurricular List & Other Language', 'List of students enrolled in Clubs, NSS, other associations (to be prepared by Class Advisor).\nGrade / Score awarded to the Extra-Curricular / Extension Activity needs to be maintained.', 'UDAYKUMAR'],
  ['Tutor Ward – Student Representative List', 'List of Wards assigned to Tutor – whenever a staff changes, the update to be made with the approval of HoD & Principal.\nList of Class Representatives – to be updated every semester.', 'VISHAL MITHRAN'],
  ['Student Participation in Other College / External Events', 'Certificates of the students who participate in the external events need to be maintained.\nConsolidated list – semester wise participation & winners need to be maintained.', 'UDAYKUMAR'],
  ['Attendance – Semester Attendance Proforma', 'Class Advisor has to maintain the Proforma of Attendance as per the format recommended by the Controller of Examinations.\nProforma I to V needs to be maintained for all the classes.\nEvery month, lack of attendance list to be generated from ERP and the same to be notified to parents.', 'RISWAN'],
  ['Bridge Course – Remedial Course – Post Admission Test', 'List of students attended and the Post Admission Test – Marks and the Analysis\nBridge Course time table\nPPT material of the Bridge Course\nRemedial Course timetable, attendance for the remedial class for CIA Test failed, ESE failed students', 'SARAVANAN'],
  ['Placement Details (No. placed / Order copy) – Higher Studies, Job Goers – Training', 'List of students registered for placement, higher studies and other.\nList of students attended interview in companies and got offer.\nList of Part-time job goers.\nPlacement Training Assessment Score, Training Attendance particulars.\nFeedback by students for the Placement Training & Placement Drive.\nList of Companies Visited for the department.', 'VISHAL MITHRAN – 3rd year Class Advisor'],
  ['Prominent Alumni List', 'List of alumni and their current details – Working, Position.', 'KRUBA'],
  ['Tour & IV – Internship', 'Tour & Industrial Visit – Permission letter issued by the Industry, Report by the Students, Report by the Staff and Feedback by the Industry.\nInternship – List of Students attended the Internship, Company Particulars, Internship Report, Feedback by the Industry, Company List contacted by the HoD and the Response.', 'RISHWAN'],
  ['Feedback', 'Feedback received from the students through ERP / Form.\nAnalysis of the Feedback.\nCurriculum Feedback and the Analysis, Employers Feedback and the Analysis, Alumni Feedback and the Analysis, Parents Feedback and the Analysis.', 'VIGNESH'],
  ['Discipline Action Taken (Students List)', 'List of students suspended, action taken with suspension order.', 'UDAYKUMAR'],
  ['Class Alteration Register', 'ERP Generated Report is accepted. HoD Sign is required.\nMonthly Class Alteration report should be kept in file.\nSoft Copy of class alteration should be kept forever.', 'RISHWAN'],
  ['Leave / Permission / On-Duty', 'Leave, Permission, On-Duty availed particulars entered in the register.\nFor On-Duty – Attendance certificate should be maintained in the file.\nConsolidated Leave availed, permission utilized, on-duty particulars to be maintained for each semester.', 'VIGNESH'],
  ['Course File – Lesson Plan, Assignment, Seminar, Study Material, Question Bank, Question Paper – CIA', 'As per SOP – Course file of the staff to be maintained (as a whole) for a minimum of 1 year in the department. No need to split the content.\nSoft copy of Lesson Plan with topics covered to be maintained.\nSession Wise Outline needs to be maintained.', 'RISHWAN – SUBJECT STAFF'],
  ['Letters Sent to Parents / Phone Message / PT Interaction', 'A copy of the letter sent to parents – lack of attendance, marks sent and other communications.\nPhone call information regarding absence in a day / hour.\nParents Interaction via PTA Meeting.', 'VISHAL MITHRAN'],
  ['Value Added Course', 'Time Table & Schedule', 'ATHREYA'],
  ['Audit File', 'Internal Audit, Peer Learning & External Audit', 'ATHREYA'],
];
/* Default staff list per department — pre-filled as "Members Present" in a new MoM */
const VISCOM_STAFF = [
  ['Dr. Raju T J', 'Associate Dean / HoD'], ['Mrs. Gayathiri G', 'Assistant Professor'], ['Mrs. Divya A', 'Assistant Professor'],
  ['Mr. Athreya K', 'Assistant Professor'], ['Mr. Kailash Tharayil', 'Assistant Professor'], ['Mr. Saravanan S', 'Assistant Professor'],
  ['Mr. Vignesh M', 'Assistant Professor'], ['Mr. Vishal Mithran', 'Assistant Professor'], ['Mr. Krupa R P', 'Assistant Professor'],
  ['Mr. Jomon C J', 'Assistant Professor'], ['Mr. Udhaya Kumar S V', 'Lab Assistant'], ['Mr. Risvan ul jamal K', 'Lab Assistant'],
];
/* School of Liberal Arts → Department of English */
const ENGLISH_DEPT = 'Department of English';
const ENGLISH_STAFF = [['Dr. K. Sankar', 'Head of the Department (HoD) – English'], ['Dr. R. Kavitha', 'Assistant Professor'], ['Dr. A. Kabilath Begum', 'Assistant Professor'], ['Dr. A. Saleth Vensus Kumar', 'Assistant Professor'], ['Mrs. S. Varsha Varthini', 'Assistant Professor'], ['Mrs. S. Pankayar Chelvi', 'Assistant Professor'], ['Mrs. S. Sherin Fathma', 'Assistant Professor'], ['Ms. V. Chandrika', 'Assistant Professor'], ['Mr. D. Sinthu', 'Assistant Professor'], ['Ms. K. N. Pooja', 'Assistant Professor'], ['Mrs. M. Kowser', 'Assistant Professor']];
function seedDeptStaff() { return { [DEFAULTS.department]: VISCOM_STAFF.map(([name, designation]) => ({ name, designation })), [ENGLISH_DEPT]: ENGLISH_STAFF.map(([name, designation]) => ({ name, designation })) }; }
function deptStaff(dept) { return ((D().settings.deptStaff || {})[dept] || []).map(x => ({ ...x })); }
function staffText(list) { return list.map(x => x.designation ? x.name + ' - ' + x.designation : x.name).join('\n'); }
function parseStaffText(t) { return t.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^(.*?)\s+[-–\t]\s*(.+)$/) || l.match(/^(.*?)\t+(.+)$/); return m ? { name: m[1].trim(), designation: m[2].trim() } : { name: l, designation: '' }; }); }
/* ---------- Classes & students (for event attendance) ---------- */
const VISCOM_2024 = `24BVC001	AKSHAYA S NAIR	Visual Communication
24BVC002	SHREEJITH R	Visual Communication
24BVC004	R RAHUL	Visual Communication
24BVC005	KAVINKUMAR A	Visual Communication
24BVC006	SARGUNA PANDI P	Visual Communication
24BVC007	AAKASH P	Visual Communication
24BVC008	MOHANA VIKRAMAN S	Visual Communication
24BVC009	RISHOTH KUMAR P	Visual Communication
24BVC010	BARATH P K	Visual Communication
24BVC011	HARIPRASATH M	Visual Communication
24BVC012	THANGAPANDI T	Visual Communication
24BVC013	PAVITHRAN M	Visual Communication
24BVC016	VASANTH M	Visual Communication
24BVC018	TAMILARASI S	Visual Communication
24BVC019	MUTHALVA C	Visual Communication
24BVC020	KAMALI KRISHNA G	Visual Communication
24BVC021	ARUN NATARAJ A R	Visual Communication
24BVC901	KADMIEL HANLEY C	Visual Communication
24BVC101	AKILAN N	VFX
24BVC102	SARANRAJ R	VFX
24BVC103	RAGUL P	VFX
24BVC105	PALANIAPPAN S	VFX
24BVC106	VASUKI V	VFX
24BVC107	ARULKUMAR A	VFX
24BVC109	SANJAY KUMAR R	VFX
24BVC110	LAVANYA S	VFX
24BVC111	HANUK A	VFX
24BVC112	ASHIK R	VFX
24BVC113	ASHWIN B	VFX
24BVC114	MOHAMED FAHATH FAKRUDEEN	VFX
24BVC115	SRIHARINI I	VFX
24BVC116	SANJAYBALA B	VFX
24BVC117	SUPRIYA ASHOK	VFX
24BVC119	KEERTHANA	VFX
24BVC120	ASWIN K	VFX
24BVC121	AJAI KUMAR M	VFX
24BVC122	BALA GURU MOORTHY R	VFX
24BVC123	SREELAKSHMI S	VFX
24BVC124	SAIKAT MONDAL D	VFX
24BVC125	DINESH R	VFX
24BVC126	TAMILVALAVAN R P	VFX
24BVC127	SREESHA V S R	VFX
24BVC129	MEHAVARTHINI N	VFX
24BVC132	GOWTHAM S	VFX
24BVC133	GANESH PRABHU	VFX`;
/* "RegNo <tab or comma> Name <tab or comma> Department" per line (pasted from Excel works) */
function parseStudents(text) {
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    let p = l.split(/\t+/); if (p.length < 2) p = l.split(/\s*,\s*/); if (p.length < 2) p = l.match(/^(\S+)\s+(.+)$/) ? [RegExp.$1, RegExp.$2] : [l];
    if (p.length >= 2 && /^\d{1,3}$/.test(p[0].trim()) && p.length >= 3) p = p.slice(1);   // drop a leading S.No
    return { reg: (p[0] || '').trim(), name: (p[1] || '').trim(), dept: (p[2] || '').trim() };
  }).filter(s => s.reg && !/^reg/i.test(s.reg));
}
function studentsText(list) { return list.map(s => [s.reg, s.name, s.dept].filter((x, i) => x || i < 2).join('\t')).join('\n'); }
const PG_MCJ_2026 = `26MJC015	MANIKANDA PERUMAL
26MJC016	AKASH R
26MJC017	RAVIN PRAKASH T
26PG07MJC001	SAKTHI DHIVYA R
26PG07MJC002	THANMEEM ANSARI SNI
26PG07MJC003	DAYANAD K
26PG07MJC004	GURU SABARISH K
26PG07MJC007	PRAVEEN P
26PG07MJC009	KARTHICK S
26PG07MJC010	VARSHA N
26PG07MJC011	LEELA P
26PG07MJC013	MAHADEV V
26PG07MJC014	PRANESH C D`;
const VISCOM_Y1_2026 = `26BVC001	SRIVATSHAN J
26BVC002	JEBA ASIR T
26BVC003	MANO BALA S
26BVC004	SUMESH N
26BVC005	SURYA T
26BVC006	MANOJ S
26BVC007	JOY KAVEN
26BVC008	ABHINAYA V
26BVC009	SARAVANAVEL
26BVC010	HASINI N
26BVC011	HARINITHA S
26BVC012	NADHIYAA A
26BVC201	G J BLESSED SAMUEL
26BVC203	V.HARISH
26BVC204	DHARSHAN MS
26BVC205	S P GOKUL
26BVC206	AKILESHWARAN K
26BVC207	MOHES M
26BVC209	SABARISH K
26BVC212	KAVIN KUMAR B
26BVC213	GOBALA KRISHNAN
26BVC214	VENKATESH . S
26BVC215	DHARANYA
26BVC216	MOHAMMED ASATHKHAN F
26BVC218	MARI SHANKAR M
26BVC219	NANDHAKISHORE D N
26BVC220	MANOJ N.S
26BVC221	JASMITHASRI.V
26BVC222	NITHISH S
26BVC223	KISHORE V
26BVC224	HARINI R
26BVC225	PRANESH R
26BVC226	M. ROSHAN KARTHIK
26BVC228	RAGUNANTHAN P
26BVC229	JAI SRI RAM.M
26BVC230	AM LOKESH KRISHNA
26BVC231	SHARATH S
26BVC232	ROSHAN RAGLAN J
26BVC233	RISHI L
26BVC234	SRI RAM S
26BVC235	JEEVADHARSHAN M
26BVC236	R.MATHAVAN
26BVC237	SREERAG SREEDHAR
26BVC238	MOHAMMED FAZIL S
26BVC239	DHARUN HARSHANTH M
26BVC240	KAVI BHARATHI
26BVC241	AJAY KRISHNAA U S
26BVC242	PRANESH M`;
const VISCOM_Y2_2025 = `RCAS2025BVC101	AJAY
RCAS2025BVC103	PRIYADARSINI
RCAS2025BVC106	BARATH
RCAS2025BVC107	DHANUSRI
RCAS2025BVC108	DHANUSH
RCAS2025BVC109	VISHNURAJ
RCAS2025BVC112	RITHUN KUMAR
RCAS2025BVC113	AKASH
RCAS2025BVC115	KRISHNAMOORTHY
RCAS2025BVC116	HAMSAVARDHINI
RCAS2025BVC117	SABARISHWARAN
RCAS2025BVC118	AATHITHYA
RCAS2025BVC120	KANISHKA
RCAS2025BVC122	JITHEESH
RCAS2025BVC123	ABHINAV
RCAS2025BVC124	THARANESH
RCAS2025BVC125	BOOPATHI
RCAS2025BVC126	ARAVIND KUMAR
RCAS2025BVC127	VAIDISWARAN
RCAS2025BVC129	SRI HARINI
RCAS2025BVC130	NAVISH KUMAR
RCAS2025BVC132	ARAVIND SIDDARTH
RCAS2025BVC133	YADHIRAJ
RCAS2025BVC134	ATHULYA
RCAS2025BVC135	MOHAMMAD ARSHATH
RCAS2025BVC136	THAMIZHA
RCAS2025BVC140	VETRIVEL
RCAS2025BVC142	RAMACHANDRAN
RCAS2025BVC143	RAGUL
RCAS2025BVC146	VIVIN
RCAS2025BVC147	ABI SHERLIN
RCAS2025BVC148	PARTHIBAN
RCAS2025BVC149	NIVETHA
RCAS2025BVC150	RITHICK
RCAS2025BVC151	ANNADURAISELVAM
RCAS2025BVC152	VISHAL RAM
RCAS2025BVC002	E VISHNU
RCAS2025BVC003	MOHAMED FAIYAS F
RCAS2025BVC004	KAVIYA N R
RCAS2025BVC006	ABISHEIK DEVENDRAN
RCAS2025BVC007	UDHAYADHARSHINI T
RCAS2025BVC008	IKRAH FATHIMA M
RCAS2025BVC009	M S PRATHAP
RCAS2025BVC011	AMARNATH M
RCAS2025BVC012	SIRANGEEVI S
RCAS2025BVC014	SIDDHARTHAN V
RCAS2025BVC015	K POOJA
RCAS2025BVC016	MOOVENDHAN V
RCAS2025BVC017	M RASHMI
RCAS2025BVC018	AJAY E
RCAS2025BVC019	SREE RAM R
RCAS2025BVC021	AKILRAJ S
RCAS2025BVC022	AKASH G`;
const viscomClass = (id, name, year, text) => ({ id, name, dept: DEFAULTS.department, year, students: parseStudents(text).map(s => ({ ...s, dept: 'Visual Communication' })) });
const pgClass = () => ({ id: 'cl_pg26', name: 'I Year – M.A. Mass Communication and Journalism (PG 2026 Batch)', dept: DEFAULTS.department, year: 'I Year', students: parseStudents(PG_MCJ_2026).map(s => ({ ...s, dept: 'Mass Communication and Journalism' })) });
const PG_MCJ_2025 = `25MJC002	SHAFANA
25MJC003	RAKSHITAA
25MJC006	AISHWARYA LAKSHMI
25MJC008	SAKTHIVEL
25MJC009	SIVAGANESH
25MJC013	AKILESH
25MJC014	PRABHAKARAN
25MJC016	RAM KUMAR`;
const pg25Class = () => ({ id: 'cl_pg25', name: 'II Year – M.A. Mass Communication and Journalism (PG 2025 Batch)', dept: DEFAULTS.department, year: 'II Year', students: parseStudents(PG_MCJ_2025).map(s => ({ ...s, dept: 'Mass Communication and Journalism' })) });
const extraClasses = () => [pgClass(), pg25Class(), viscomClass('cl_v1_2026', 'I Year – Visual Communication (2026 Batch)', 'I Year', VISCOM_Y1_2026), viscomClass('cl_v2_2025', 'II Year – Visual Communication (2025 Batch)', 'II Year', VISCOM_Y2_2025)];
function seedClasses() {
  return [{ id: 'cl1', name: 'III Year – Visual Communication & VFX (2024 Batch)', dept: DEFAULTS.department, year: 'III Year', students: parseStudents(VISCOM_2024) }, ...extraClasses()];
}
function naacKey(school, dept) { return school + ' | ' + dept; }
function naacFileSet(prefix, list = [], coordinator = '') {
  return { prefix, coordinator, signatories: ['ASSOCIATE DEAN', 'DEAN'],
    items: list.map(([name, remarks, faculty], i) => ({ id: 'nf' + (i + 1), no: i + 1, name, code: prefix + String(i + 1).padStart(3, '0'), remarks, faculty })) };
}
function seedNaacFiles() { return { [naacKey(DEFAULTS.school, DEFAULTS.department)]: naacFileSet('RCAS/BVC/STU/', VISCOM_NAAC_FILES, 'G. GAYATHRI') }; }

/* Fresh, empty data set — only the administrator account exists */
function buildSeed() {
  const metrics = {};
  for (const c of CRITERIA) metrics[c.id] = METRIC_DEFS[c.id].map(([code, name]) => ({ code, name, progress: 0, owner: '', evidence: [] }));
  const records = {};
  IQAC_MODULES.forEach(m => { records[m.id] = []; });
  return {
    sops: [], metrics, records, moms: [], naacFiles: seedNaacFiles(), events: [], courseFiles: [], masterTT: null, classes: seedClasses(),
    users: [{ id: 'u1', ...DEFAULTS.admin, dept: DEFAULTS.department, status: 'Active' }],
    repo: [], nba: [], aqar: [], notifications: [],
    settings: {
      ay: 'AY 2025 – 2026', institution: DEFAULTS.institution, school: DEFAULTS.school, department: DEFAULTS.department,
      departments: [...DEFAULTS.departments], signatories: [...DEFAULTS.signatories], letterhead: null,
      schools: seedSchools(), deptStaff: seedDeptStaff(), reportTypes: DEFAULT_REPORT_TYPES.map(r => ({ ...r })),
    },
  };
}

/* ---------- Schools → Departments, and report types with their assignee ---------- */
const DEFAULT_REPORT_TYPES = [
  { id: 'mom', name: 'MoM Report', desc: 'Minutes of department meetings in the IQAC format', icon: 'message', assignee: 'u1' },
  { id: 'event', name: 'Event Report', desc: 'Event report, circular, poster, photos, feedback summary and attendance', icon: 'calendar', assignee: 'u1' },
  { id: 'coursefile', name: 'Course File', desc: 'Subject-wise course file: Syllabus, Text Book, files, Assignment, Seminar, exam documents, Previous Year Question Paper, Time Table, Name List and Course Plan', icon: 'file', assignee: 'u1' },
  { id: 'naacfiles', name: 'NAAC File Allotment', desc: 'NAAC files, file numbers and the faculty in charge of each', icon: 'archive', assignee: 'u1' },
];
/* The university's schools (in website order); icon + tint for the Select School cards */
const OLD_SCHOOL_NAMES = ['School of Fashion Design, Media and Performing Arts'];
const SCHOOL_LIST = [
  { name: 'Computer Science and Engineering', icon: 'laptop', color: '#6d4fd8', bg: '#f1edfd' },
  { name: 'Artificial Intelligence and Computing Engineering', icon: 'settings', color: '#2563eb', bg: '#eaf1fe' },
  { name: 'Applied Engineering and Technology', icon: 'barChart', color: '#16a34a', bg: '#e8f7ee' },
  { name: 'School of Law', icon: 'scale', color: '#d97706', bg: '#fdf3e3' },
  { name: 'School of Business Administration', icon: 'briefcase', color: '#db2777', bg: '#fdecf3' },
  { name: 'School of Commerce', icon: 'cart', color: '#0284c7', bg: '#e6f4fb' },
  { name: 'Basic and Applied Sciences', icon: 'book', color: '#7c3aed', bg: '#f1edfd' },
  { name: 'School of Liberal Arts', icon: 'globe', color: '#0d9488', bg: '#e5f6f4' },
  { name: 'Design, Media and Communication', icon: 'palette', color: '#c026d3', bg: '#fbeafd' },
  { name: 'Psychology and Behavioural Sciences', icon: 'brain', color: '#0f9f8f', bg: '#e4f7f4' },
];
function schoolStyle(name) { return SCHOOL_LIST.find(x => x.name.toLowerCase() === String(name).toLowerCase()) || { icon: 'building', color: '#1f5fd6', bg: '#eef4fe' }; }
function seedSchools() {
  return SCHOOL_LIST.map((x, i) => x.name === DEFAULTS.school
    ? { id: 's1', name: x.name, departments: [{ id: 'd1', name: DEFAULTS.department }] }
    : { id: 'sc' + (i + 1), name: x.name, departments: x.name === 'School of Liberal Arts' ? [{ id: 'd_eng', name: ENGLISH_DEPT }] : [] });
}
/* One-time move to the 10-school list: rename the old Viscom school (and the MoMs / NAAC files filed under it), add missing schools */
function migrateSchools(data) {
  const s = data.settings, NEW = DEFAULTS.school;
  OLD_SCHOOL_NAMES.forEach(OLD => {
    const old = s.schools.find(x => x.name === OLD);
    if (old) {
      const clash = s.schools.find(x => x !== old && x.name.toLowerCase() === NEW.toLowerCase());
      if (clash) { clash.departments.forEach(d => { if (!old.departments.some(o => o.name === d.name)) old.departments.push(d); }); s.schools = s.schools.filter(x => x !== clash); }
      old.name = NEW;
    }
    (data.moms || []).forEach(m => { if (m.school === OLD) m.school = NEW; });
    if (s.school === OLD) s.school = NEW;
    const nf = data.naacFiles || {};
    Object.keys(nf).forEach(k => { if (k.startsWith(OLD + ' | ')) { const nk = NEW + k.slice(OLD.length); if (!nf[nk]) nf[nk] = nf[k]; delete nf[k]; } });
  });
  SCHOOL_LIST.forEach((x, i) => { if (!s.schools.some(y => y.name.toLowerCase() === x.name.toLowerCase())) s.schools.push({ id: 'sc' + (i + 1), name: x.name, departments: [] }); });
  const pos = n => { const i = SCHOOL_LIST.findIndex(x => x.name.toLowerCase() === n.toLowerCase()); return i < 0 ? 99 : i; };
  s.schools.sort((a, b) => pos(a.name) - pos(b.name));
}
/* "School" lines with "- Department" lines under them → schools[], keeping ids of names that already exist */
function parseSchoolsText(text, old = []) {
  const out = []; let cur = null; let n = 0;
  const uid = p => p + Date.now().toString(36) + (n++).toString(36);
  for (const raw of text.split('\n')) {
    const line = raw.trim(); if (!line) continue;
    const isDept = /^[-•*–]\s*/.test(line) || /^\s+/.test(raw);
    const name = line.replace(/^[-•*–]\s*/, '').trim(); if (!name) continue;
    if (!isDept || !cur) {
      const prev = old.find(s => s.name.toLowerCase() === name.toLowerCase());
      cur = { id: prev ? prev.id : uid('s'), name, departments: [] }; out.push(cur);
      if (isDept) { cur.name = 'General'; cur.departments.push({ id: uid('d'), name }); }
      continue;
    }
    const prevS = old.find(s => s.id === cur.id), prevD = prevS && prevS.departments.find(d => d.name.toLowerCase() === name.toLowerCase());
    cur.departments.push({ id: prevD ? prevD.id : uid('d'), name });
  }
  return out;
}
function schoolsText(schools) { return schools.map(s => [s.name, ...s.departments.map(d => '- ' + d.name)].join('\n')).join('\n\n'); }
function allDepartmentNames(s) {
  const names = []; (s.schools || []).forEach(x => x.departments.forEach(d => { if (!names.includes(d.name)) names.push(d.name); }));
  (s.departments || []).forEach(d => { if (!names.includes(d)) names.push(d); });
  return names;
}

function iso(d) { return d.toISOString().slice(0, 10); }

const Store = {
  data: null,
  load() {
    try { this.data = JSON.parse(localStorage.getItem(STORE_KEY)); } catch { this.data = null; }
    if (!this.data || !this.data.sops) { this.data = buildSeed(); this.save(); }
    return this.normalize();
  },
  normalize() {
    // forward-compatible defaults
    const seed = buildSeed();
    for (const k of Object.keys(seed)) if (this.data[k] == null) this.data[k] = seed[k];
    const s = this.data.settings;
    for (const k of ['school', 'department', 'institution']) if (!s[k]) s[k] = DEFAULTS[k];
    if (!s.departments || !s.departments.length) s.departments = [...DEFAULTS.departments];
    if (!s.signatories) s.signatories = [...DEFAULTS.signatories];
    if (!Array.isArray(s.schools) || !s.schools.length) s.schools = [{ id: 's1', name: s.school, departments: [{ id: 'd1', name: s.department }] }];
    if (!Array.isArray(s.reportTypes)) s.reportTypes = [];
    DEFAULT_REPORT_TYPES.forEach(r => { if (!s.reportTypes.some(x => x.id === r.id)) s.reportTypes.push({ ...r }); });
    { const cf = s.reportTypes.find(x => x.id === 'coursefile'), df = DEFAULT_REPORT_TYPES.find(x => x.id === 'coursefile'); if (cf && df) cf.desc = df.desc; }
    if (!this.data.moms) this.data.moms = [];
    if (!s.deptStaff) s.deptStaff = seedDeptStaff();
    /* ready-made class lists: added once each (a class you delete is not brought back) */
    s.seededClasses = s.seededClasses || (s.pgClass26 ? ['cl_pg26'] : []);
    extraClasses().forEach(x => { if (!s.seededClasses.includes(x.id)) { if (!this.data.classes.some(q => q.id === x.id)) this.data.classes.push(x); s.seededClasses.push(x.id); } });
    if (s.schoolsV !== 2) { migrateSchools(this.data); s.schoolsV = 2; }
    if (!s.englishV) {      /* Department of English under the School of Liberal Arts, with its staff (for the MoM members) */
      const sc = s.schools.find(x => x.name === 'School of Liberal Arts');
      if (sc && !sc.departments.some(d => d.name === ENGLISH_DEPT)) sc.departments.push({ id: 'd_eng', name: ENGLISH_DEPT });
      s.deptStaff = s.deptStaff || {}; if (!(s.deptStaff[ENGLISH_DEPT] || []).length) s.deptStaff[ENGLISH_DEPT] = ENGLISH_STAFF.map(([name, designation]) => ({ name, designation }));
      s.englishV = 1;
    }
    DEPARTMENTS = s.departments;
    return this.data;
  },
  save(local = false) {
    if (!local) Cloud.schedule();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); return true; }
    catch (e) { console.error(e); if (Cloud.status === 'ok') return true; toast('Storage is full — large files could not be saved', 'err'); return false; }
  },
  reset() { this.data = buildSeed(); this.save(); DEPARTMENTS = this.data.settings.departments; },
  uid(prefix = 'x') { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
};

/* ---------- Portal password (checked by the server when PORTAL_PASSWORD is set) ---------- */
const TOKEN_KEY = 'iqac_portal_token';
const Auth = {
  required: false,
  token() { return localStorage.getItem(TOKEN_KEY) || ''; },
  headers() { const t = this.token(); return t ? { 'X-Portal-Token': t } : {}; },
  /* Ask the server whether a password is needed (false when opened as file://) */
  async check() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return (this.required = false);
    try { const j = await (await fetch('/api/auth/info')).json(); this.required = !!j.required; } catch { this.required = false; }
    return this.required;
  },
  async login(email, password) {
    let r, j = null;
    try { r = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }); j = await r.json(); }
    catch { return { ok: false, error: 'Cannot reach the server. Check your internet and try again.' }; }
    if (!j || !j.ok) return { ok: false, error: (j && j.error) || 'Login failed.' };
    if (j.token) localStorage.setItem(TOKEN_KEY, j.token);
    return { ok: true };
  },
  clear() { localStorage.removeItem(TOKEN_KEY); },
};

/* ---------- Cloud sync (Supabase, through the server's /api/db) ----------
   Every top-level section (sops, moms, courseFiles, settings, cfm_<id> …) is one row. Many people use the portal at the same time, so:
   - each browser remembers what the cloud looked like when it last synced (BASE) and when each row last changed (SEEN)
   - lists of records (course files, events, MoMs, classes) are merged record by record — one person's save never wipes another's
   - the cloud is checked every 30 s (and when the tab is opened again); only the rows that changed are downloaded
   Works only when the portal is opened through the server (npm start / Start Portal.bat / the Vercel site), not file://. */
const DIRTY_KEY = 'iqac_portal_dirty', BASE_KEY = 'iqac_sync_base_v1', SEEN_KEY = 'iqac_sync_seen_v1';
const COLL_KEYS = ['courseFiles', 'events', 'moms', 'classes'];
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, key) => (o[key] = x[key], o), {}) : x);   // same text whatever the key order
const hash32 = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + s.length.toString(36); };
const isColl = (k, v) => COLL_KEYS.includes(k) && Array.isArray(v) && v.every(x => x && typeof x === 'object' && x.id != null);
const baseOf = (k, v) => ({ h: hash32(canon(v)), r: isColl(k, v) ? Object.fromEntries(v.map(r => [r.id, hash32(canon(r))])) : undefined });
/* three-way merge of a list of records: base = hash of each record when this browser last synced */
function mergeColl(local, cloud, base, dirty) {
  const L = new Set(local.map(r => r.id)), C = new Map(cloud.map(r => [r.id, r])), out = [];
  local.forEach(l => {
    const c = C.get(l.id), b = base ? base[l.id] : undefined, hl = hash32(canon(l));
    if (!c) { if (b === undefined || hl !== b) out.push(l); }                         /* new here, or edited here after it was deleted there → keep */
    else { const hc = hash32(canon(c)); out.push(hl === hc ? l : b === undefined ? (dirty ? l : c) : hl === b ? c : l); }   /* changed there only → theirs; changed here → mine */
  });
  cloud.forEach(c => { if (L.has(c.id)) return; const b = base ? base[c.id] : undefined; if (b === undefined || hash32(canon(c)) !== b) out.push(c); });   /* new there → keep; deleted here → stays deleted */
  return out;
}
const Cloud = {
  status: 'off',            // off | connecting | ok | error
  error: '', lastSync: null, synced: {}, timer: null, busy: false, again: false, refreshing: false, poller: null, onRemote: null,
  base: (() => { try { return JSON.parse(localStorage.getItem(BASE_KEY)) || {}; } catch { return {}; } })(),
  seen: (() => { try { return JSON.parse(localStorage.getItem(SEEN_KEY)) || {}; } catch { return {}; } })(),
  saveMeta() { try { localStorage.setItem(BASE_KEY, JSON.stringify(this.base)); localStorage.setItem(SEEN_KEY, JSON.stringify(this.seen)); } catch { /* storage full */ } },
  available() { return location.protocol === 'http:' || location.protocol === 'https:'; },
  label() {
    return { off: 'Not connected', connecting: 'Connecting…', ok: 'Connected', error: 'Error' }[this.status];
  },
  async api(method, body, query = '') {
    const r = await fetch('/api/db/data' + query, { method, headers: { 'Content-Type': 'application/json', ...Auth.headers() }, body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch { /* not JSON */ }
    if (!j) throw new Error('Server did not answer (HTTP ' + r.status + '). Start the portal with npm start.');
    if (j.auth && r.status === 401) { Auth.clear(); Session.clear(); if (typeof route === 'function') { location.hash = '#/login'; route(); } }
    return j;
  },
  setStatus(st, err = '') {
    this.status = st; this.error = err;
    document.querySelectorAll('[data-cloud-status]').forEach(el => { el.textContent = this.label() + (err ? ' — ' + err : ''); el.className = 'badge ' + (st === 'ok' ? 'b-green' : st === 'error' ? 'b-red' : 'b-amber'); });
  },
  snapshot() { const o = {}; for (const k of Object.keys(Store.data)) o[k] = canon(Store.data[k]); return o; },
  /* rows by name; big rows (media) one at a time so no single answer gets near the 4.5 MB limit */
  async fetchKeys(keys) {
    const out = {}, big = keys.filter(k => /^(cfm_|evm_)/.test(k)), small = keys.filter(k => !big.includes(k)), groups = [...(small.length ? [small] : []), ...big.map(k => [k])];
    for (const g of groups) { const j = await this.api('GET', null, '?keys=' + g.join(',')); if (!j.ok) throw new Error(j.error); Object.assign(out, j.data || {}); }
    return out;
  },
  /* Check the cloud: download only the rows that changed, merge them into this browser. Returns true if this browser's data changed. */
  async refresh(first = false) {
    if (!this.available() || !Store.data || this.refreshing) return false;
    if (this.busy) { this.again = true; return false; }
    this.refreshing = true; let needPush = false, pushAll = false;
    try {
      if (first || this.status !== 'ok') this.setStatus('connecting');
      const m = await this.api('GET', null, '?meta=1');
      if (!m.configured) { this.setStatus('off'); return false; }
      if (!m.ok) throw new Error(m.error);
      const meta = m.meta || {}, keys = Object.keys(meta);
      if (!keys.length) { this.setStatus('ok'); needPush = true; pushAll = true; return false; }          /* empty cloud: upload this browser's data (below) */
      const dirty = localStorage.getItem(DIRTY_KEY) === '1';
      const want = keys.filter(k => Date.parse(meta[k]) !== this.seen[k] || Store.data[k] === undefined);
      let changed = false;
      if (want.length) {
        const got = await this.fetchKeys(want);
        want.forEach(k => {
          const c = got[k], l = Store.data[k], b = this.base[k]; let val;
          if (c === undefined) return;
          if (k === 'masterTT' && typeof cfIsMaster === 'function' && !cfIsMaster()) val = c;                             /* everyone else just follows the master copy */
          else if (isColl(k, c) && (l === undefined || isColl(k, l))) val = mergeColl(l || [], c, b && b.r, dirty);
          else if (l === undefined) val = c;
          else if (!b) val = dirty ? l : c;                                                   /* first time this browser sees the row */
          else val = hash32(canon(l)) === b.h ? c : l;                                        /* I did not touch it → theirs; I changed it → mine */
          if (canon(val) !== canon(l)) { Store.data[k] = val; changed = true; }
          if (canon(val) !== canon(c)) needPush = true;                                       /* I have something the cloud lacks */
          this.base[k] = baseOf(k, c); this.seen[k] = Date.parse(meta[k]); this.synced[k] = canon(c);
        });
        if (changed) { Store.normalize(); Store.save(true); }
      }
      keys.forEach(k => { if (this.synced[k] === undefined && this.base[k] && Store.data[k] !== undefined && hash32(canon(Store.data[k])) === this.base[k].h) this.synced[k] = canon(Store.data[k]); });
      this.lastSync = new Date().toISOString(); this.saveMeta(); this.setStatus('ok');
      if (dirty) needPush = true;
      return changed;
    } catch (e) { this.setStatus('error', e.message); return false; }
    finally { this.refreshing = false; if (needPush) this.push(pushAll); }
  },
  startPolling() {
    if (this.poller) return;
    const tick = () => { if (document.visibilityState === 'visible' && typeof Session !== 'undefined' && Session.get()) this.refresh().then(ch => { if (ch && this.onRemote) this.onRemote(); }); };
    this.poller = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick); window.addEventListener('focus', tick);
  },
  /* Load from Supabase. Returns true if local data changed. force = replace everything in this browser. */
  async pull({ force = false } = {}) {
    if (!this.available()) return false;
    if (!force) { const ch = await this.refresh(true); this.startPolling(); return ch; }
    this.setStatus('connecting');
    try {
      const m = await this.api('GET', null, '?meta=1');
      if (!m.configured) { this.setStatus('off'); return false; }
      if (!m.ok) throw new Error(m.error);
      const meta = m.meta || {}, keys = Object.keys(meta);
      if (!keys.length) { this.setStatus('ok'); await this.push(true); return false; }
      Store.data = await this.fetchKeys(keys); Store.normalize(); Store.save(true);
      this.base = {}; this.seen = {}; this.synced = {};
      keys.forEach(k => { this.base[k] = baseOf(k, Store.data[k]); this.seen[k] = Date.parse(meta[k]); });
      this.synced = this.snapshot(); this.lastSync = new Date().toISOString(); this.saveMeta(); localStorage.removeItem(DIRTY_KEY);
      this.setStatus('ok'); return true;
    } catch (e) { this.setStatus('error', e.message); return false; }
  },
  schedule() {
    if (!this.available() || this.status === 'off') return;
    localStorage.setItem(DIRTY_KEY, '1');
    clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 700);
  },
  async push(all = false) {
    if (!this.available() || !Store.data) return false;
    if (this.busy || this.refreshing) { this.again = true; return false; }
    clearTimeout(this.timer); this.timer = null;
    this.busy = true; let merged = false;
    try {
      let snap = this.snapshot(); const parts = {};
      for (const k of Object.keys(snap)) if (all || snap[k] !== this.synced[k]) parts[k] = true;
      if (typeof cfIsMaster === 'function' && !cfIsMaster()) delete parts.masterTT;   /* only the master account writes it */
      if (!Object.keys(parts).length) { localStorage.removeItem(DIRTY_KEY); return true; }
      /* lists of records: first merge in whatever other people saved since this browser last looked */
      const colls = Object.keys(parts).filter(k => isColl(k, Store.data[k]));
      if (colls.length) {
        const j0 = await this.api('GET', null, '?keys=' + colls.join(','));
        if (j0.configured && j0.ok) colls.forEach(k => { const c = (j0.data || {})[k]; if (isColl(k, c)) { const mg = mergeColl(Store.data[k], c, this.base[k] && this.base[k].r, true); if (canon(mg) !== canon(Store.data[k])) { Store.data[k] = mg; merged = true; } } });
        snap = this.snapshot();
      }
      /* Vercel accepts about 4.5 MB per request: send the sections in batches of up to ~3 MB */
      const batches = []; let cur = {}, size = 0;
      for (const k of Object.keys(parts)) {
        const n = snap[k].length;
        if (size && size + n > 3e6) { batches.push(cur); cur = {}; size = 0; }
        cur[k] = Store.data[k]; size += n;
      }
      batches.push(cur);
      let j = null;
      for (const b of batches) {
        j = await this.api('PUT', b);
        if (!j.configured) { this.setStatus('off'); return false; }
        if (!j.ok) throw new Error(j.error);
        for (const k of Object.keys(b)) { this.synced[k] = snap[k]; this.base[k] = baseOf(k, b[k]); this.seen[k] = Date.parse(j.updated); }
      }
      if (merged) Store.save(true);
      this.lastSync = j.updated; this.saveMeta(); localStorage.removeItem(DIRTY_KEY); this.setStatus('ok');
      return true;
    } catch (e) {
      const first = this.status !== 'error'; this.setStatus('error', e.message);
      if (first && typeof toast === 'function') toast('Cloud save failed: ' + e.message, 'err');
      return false;
    } finally {
      this.busy = false;
      if (merged && this.onRemote) this.onRemote();
      if (this.again) { this.again = false; this.push(); }
    }
  },
};
window.addEventListener('beforeunload', e => { if (Cloud.timer || Cloud.busy) { Cloud.push(); e.preventDefault(); e.returnValue = ''; } });

const Session = {
  get() { try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch { return null; } },
  set(user, remember) {
    const s = JSON.stringify(user);
    if (remember) localStorage.setItem(SESSION_KEY, s); else sessionStorage.setItem(SESSION_KEY, s);
  },
  clear() { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); Auth.clear(); },
};

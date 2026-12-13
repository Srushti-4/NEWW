/* ─────────────────────────────────────────────
   CONTENT — edit everything about the site here.
   No React/layout code below: just data.
   ───────────────────────────────────────────── */

export const CONFIG = {
  email:     'srushtimohire04@gmail.com',
  github:    'https://github.com/Srushti-4',
  kaggle:    'https://www.kaggle.com/srushtikmohire',
  linkedin:  'https://www.linkedin.com/in/srushti-mohire-781528227/',
  resumeUrl: '/resume.pdf',
  calendly:  '', // Add your Calendly link here, e.g. 'https://calendly.com/srushtimohire04/15min'
  // FormSubmit's AJAX endpoint (returns JSON). The plain endpoint returns HTML and breaks fetch().
  // NOTE: the very first submission triggers an activation email to the address below — click it once.
  formEndpoint: 'https://formsubmit.co/ajax/srushtimohire04@gmail.com',
  // Web3Forms (preferred — no per-site activation). Get a free key at https://web3forms.com
  // by entering your email; paste it here and the form uses Web3Forms instead of FormSubmit.
  web3formsKey: 'c37511ef-d531-41cb-b93a-d4ae02f4a645',
};

export const NAV_LINKS = ['Home', 'About', 'Projects', 'Skills', 'Resume', 'Contact'];
export const NAV_ICONS = { Home: '🏠', About: '👩', Projects: '💻', Skills: '⚡', Resume: '📄', Contact: '✉️' };

export const SKILLS = {
  'Data Engineering': [
    { name: 'Databricks', icon: '', color: '#fce7f3', img: 'https://cdn.jsdelivr.net/gh/simple-icons/simple-icons/icons/databricks.svg' },
    { name: 'Snowflake', icon: '❄️', color: '#dbeafe' },
    { name: 'SQL', icon: '🗄️', color: '#dbeafe' },
    { name: 'ETL / ELT Pipelines', icon: '🔧', color: '#ede9fe' },
    { name: 'Databricks SQL', icon: '🧮', color: '#fce7f3' },
    { name: 'Report Migration', icon: '🔀', color: '#dbeafe' },
    { name: 'Data Validation & Testing', icon: '✅', color: '#d1fae5' },
    { name: 'Power BI', icon: '📊', color: '#fef3c7' },
    { name: 'AWS', icon: '☁️', color: '#fff7ed' },
  ],
  'Languages': [
    { name: 'Python', icon: '🐍', color: '#fef3c7' },
    { name: 'Java', icon: '☕', color: '#fee2e2' },
    { name: 'Unix / Shell', icon: '💻', color: '#f3f4f6' },
    { name: 'C / C#', icon: '⚙️', color: '#f3f4f6' },
  ],
  'Databases': [
    { name: 'MySQL', icon: '🗄️', color: '#dbeafe' },
    { name: 'PostgreSQL', icon: '🐘', color: '#d1fae5' },
    { name: 'Oracle DB', icon: '🟠', color: '#fff7ed' },
    { name: 'JDBC', icon: '🔌', color: '#f3f4f6' },
  ],
  'AI / ML': [
    { name: 'Machine Learning', icon: '🤖', color: '#d1fae5' },
    { name: 'Generative AI / LLMs', icon: '🧠', color: '#fce7f3' },
    { name: 'RAG', icon: '📚', color: '#ede9fe' },
  ],
  'Web & Backend': [
    { name: 'Spring Boot', icon: '', color: '#d1fae5', img: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/spring/spring-original.svg' },
    { name: 'REST APIs', icon: '🔗', color: '#ede9fe' },
    { name: 'React.js', icon: '⚛️', color: '#dbeafe' },
    { name: 'HTML / CSS / JS', icon: '🌐', color: '#fee2e2' },
  ],
  'Practices & Tools': [
    { name: 'Git', icon: '', color: '#d1fae5', img: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/git/git-original.svg' },
    { name: 'Agile', icon: '🔄', color: '#dbeafe' },
    { name: 'Software Testing', icon: '✅', color: '#d1fae5' },
  ],
};

export const PROJECTS = [
  {
    icon: '✅',
    title: 'AI Report Migration Validator',
    resume: 'Checks Databricks report migrations row by row, explains each difference and tests row-level entitlements; live demo.',
    desc: 'Validates reports migrated to Databricks against the legacy version: checks every row, explains each difference (missing slices, tax/FX multipliers, rounding, formatting) and tests row-level entitlements per role, including real Unity Catalog row filters. Deploys as a Databricks Job (Asset Bundle). Optional Claude review of root causes; live demo runs in the browser.',
    stack: ['Python', 'PySpark', 'Databricks SQL', 'pandas', 'Claude API', 'Streamlit', 'GitHub Actions'],
    color: '#d1fae5',
    code: 'https://github.com/Srushti-4/report-migration-validator',
    live: '/projects/report-migration-validator/',
  },
  {
    icon: '🧠',
    title: 'Calibration-free Brain-Computer Interface',
    resume: 'EEG decoding for new users with no calibration: alignment lifts accuracy 64.5% to 75.0% (61.7% to 68.9% on 109 people).',
    desc: 'A step towards plug-and-play brain-computer interfaces for stroke rehabilitation and assistive devices: decodes imagined left/right hand movement from EEG for a brand-new person, with no calibration session. Euclidean alignment lifts accuracy from 64.5% to 75.0%, and from 61.7% to 68.9% on all 109 people of a second dataset (p = 5e-12); an online version needs no warm-up at all, decoding from the first trial (74.8%). Also tests a new hemisphere-mirror augmentation, EEGNet and cross-lab transfer.',
    stack: ['Python', 'MNE', 'MOABB', 'pyRiemann', 'scikit-learn', 'PyTorch', 'SciPy'],
    color: '#ede9fe',
    code: 'https://github.com/Srushti-4/eeg-mi-cross-subject',
    live: '/projects/eeg-bci/',
  },
  {
    icon: '🏗️',
    title: 'Retail Orders Lakehouse on Databricks',
    resumeHide: true, // add to the résumé once it has been run on Databricks
    resume: 'Medallion lakehouse: Auto Loader bronze, MERGE / SCD Type 2 silver, reconciled gold; Lakeflow (DLT) version; Asset Bundle.',
    desc: 'End-to-end medallion lakehouse for e-commerce orders: Auto Loader ingestion, a quarantine for bad rows, idempotent Delta MERGE, SCD Type 2 customer history, GDPR erasure across every layer, a mid-stream schema change, and incremental gold tables built from the change data feed. Every run logs metrics and fails on a quality gate; failures email the owner and a freshness check catches a silent source. Unity Catalog masks customer names and filters rows by region. Built twice - notebooks and a Lakeflow (DLT) pipeline - and checked against each other; tested end to end on Spark + Delta in CI and benchmarked at 3 million orders.',
    stack: ['PySpark', 'Delta Lake', 'Auto Loader', 'Lakeflow / DLT', 'Change data feed', 'Unity Catalog', 'Asset Bundles', 'pytest'],
    color: '#dbeafe',
    code: 'https://github.com/Srushti-4/lakehouse-orders-pipeline',
    live: '/projects/lakehouse/',
    liveLabel: 'Project page',
  },
  {
    icon: '🤖',
    title: 'IncidentIQ — AI Agent',
    resume: 'GDG Hackathon: classifies, prioritizes and routes production incidents using LLMs and RAG.',
    desc: 'AI-powered incident management system built at GDG Hackathon. Auto-classifies, prioritizes, and routes production incidents using LLMs and RAG-based knowledge retrieval.',
    stack: ['Python', 'FastAPI', 'LLM', 'RAG', 'React'],
    color: '#fef3c7',
    code: '',
    live: '',
  },
  {
    icon: '🛡️',
    title: 'Cybersecurity Threat Detection',
    resume: 'ML pipeline classifying network threats from raw traffic logs with 94% accuracy.',
    desc: 'ML pipeline achieving 94% accuracy in classifying network threats. Processes raw traffic logs through feature engineering and anomaly detection to flag malicious patterns.',
    stack: ['Python', 'Machine Learning', 'Scikit-learn', 'Pandas'],
    color: '#d1fae5',
    code: '',
    live: '',
  },
  {
    icon: '🏦',
    title: 'Bank Management System',
    resume: 'Accounts, deposits, withdrawals, transfers and statements with role-based access control (internship).',
    desc: 'Banking application supporting account creation, deposits, withdrawals, transfers, and statement generation with role-based access control. Built during the Workflow Softwares internship.',
    stack: ['Java', 'SQL', 'JDBC', 'OOP'],
    color: '#dbeafe',
    code: '',
    live: '',
  },
  {
    icon: '📝',
    title: 'Question Paper Generation System',
    resume: 'Web app that builds randomized exam papers from a categorized question bank by difficulty and subject.',
    desc: 'Full-stack web application for automated question paper generation. Faculty can create, manage, and randomize exam papers from a categorized question bank with difficulty levels and subject filtering.',
    stack: ['PHP', 'MySQL', 'Bootstrap'],
    color: '#ede9fe',
    code: '',
    live: '',
  },
];

export const CERTS = [
  { name: 'Databricks Certified Machine Learning Professional', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/e2047535-fbd1-4e4d-a20c-935e818287a4#acc.aXVQlJLT' },
  { name: 'Databricks Certified Machine Learning Associate', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/8e53dc60-aeab-4190-b19e-b89e88cfa457#acc.VB1LPCG9' },
  { name: 'SnowPro Advanced: Data Engineer', issuer: 'Snowflake', date: '2025', link: 'https://achieve.snowflake.com/1a05bf76-5d08-49fc-9fea-601494067f59#acc.fQAnhpsS' },
  { name: 'SnowPro Core', issuer: 'Snowflake', date: '2025', link: 'https://achieve.snowflake.com/940167df-f2e7-4cc5-a6d2-4f3e835e02f7#acc.ADFvayUR' },
  { name: 'Partner Training — Generative AI & LLMs on Databricks', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/55697333-71e4-4f13-8dbb-f08eb48d292f#acc.nRNLoywI' },
  { name: 'Databricks Certified Data Engineer Professional', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/f016ac9f-75f6-4a22-86d2-e63b6c65eb6c#acc.v3ZdWOV5' },
  { name: 'Databricks Certified Generative AI Engineer Associate', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/444935c1-f83a-45b2-8722-f435083dc46d#acc.2LCfquSl' },
  { name: 'Databricks Certified Data Engineer Associate', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/ff542b9e-b5bf-4f22-9717-6188dc47656e#acc.w1Pzv37J' },
  { name: 'Databricks Certified Data Analyst Associate', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/71cd1a07-9654-45a9-b061-1c3e30f3fe2a#acc.1yJ3fM7z' },
  { name: 'Academy Accreditation — AI Agent Fundamentals', issuer: 'Databricks', date: '2025', link: 'https://credentials.databricks.com/5f80af0e-831f-4618-9486-f19926e25633#acc.uTdUbF1y' },
];

export const EXPERIENCE = [
  {
    company: 'Infosys',
    role: 'System Associate',
    date: 'Jul 2025 – Present · Bengaluru, India',
    tags: ['Databricks', 'SQL', 'Python', 'Report Migration', 'Testing'],
    current: true,
    points: [
      'Databricks Engineer on the RRP MYSS Reports Migration to Databricks process',
      'Created and tested the migrated reports, validating that results are accurate, complete, and consistent with the originals before going into production',
      'Enabled data-level entitlements for RRP reports, including their creation and testing',
      'Work in an Agile team alongside other developers and testers',
    ],
  },
  {
    company: 'Infosys',
    role: 'System Associate Trainee',
    date: 'Dec 2024 – Jun 2025 · Mysore, India',
    tags: ['Software Dev', 'Agile', 'Databricks', 'SQL'],
    current: false,
    points: [
      'Trained in software development, Agile methodologies, and Databricks',
      'Built proficiency in Python, SQL, and cloud-based data engineering tools',
    ],
  },
  {
    company: 'Workflow Softwares',
    role: 'Java Intern',
    date: 'Jun 2024 – Sep 2024 · Online',
    tags: ['Core Java', 'JDBC', 'OOP'],
    current: false,
    points: [
      'Developed a Bank Management System using Core Java, JDBC, and OOP',
      'Implemented CRUD operations and transaction handling',
    ],
  },
];

export const EDUCATION = [
  { degree: 'Master of Computer Applications (MCA)', institute: 'KLE Technological University – Hubballi', date: 'Feb 2023 – Sep 2024', grade: '8.9 CGPA' },
  { degree: 'Bachelor of Computer Application (BCA)', institute: 'Rani Channamma University, Belagavi', date: 'Jul 2019 – Sep 2022', grade: '85%' },
  { degree: 'PUC (Science)', institute: "SJPN Trust's PU Science College", date: 'Jun 2017 – May 2019', grade: '70%' },
  { degree: 'SSLC', institute: 'Swami Vivekananda School', date: 'Mar 2017', grade: '93.4%' },
];

// Certification counts are derived from CERTS so they can never drift out of sync.
export const CERT_COUNT = CERTS.length;
export const PRO_CERT_COUNT = CERTS.filter((c) => /professional|advanced/i.test(c.name)).length;

// Flat list used by the scrolling tech marquee.
export const RESUME_SKILLS = Object.values(SKILLS).flat().map((s) => s.name);

export const RESUME_SKILL_GROUPS = [
  ['Data Engineering', 'Databricks, PySpark, Delta Lake, Databricks SQL, Snowflake, SQL, ETL/ELT pipelines, Power BI, AWS'],
  ['Reporting & Governance', 'Report migration, data validation & testing'],
  ['Languages', 'Python, Java, Unix/Shell, C, C#'],
  ['Databases', 'MySQL, PostgreSQL, Oracle DB, JDBC'],
  ['AI / ML', 'Machine Learning, scikit-learn, PyTorch, Generative AI / LLMs, RAG'],
  ['Web & Backend', 'Spring Boot, REST APIs, React.js, Next.js, Streamlit, HTML, CSS, JavaScript'],
  ['Practices & Tools', 'Git, Agile, Software Testing, VS Code, IntelliJ, Eclipse'],
];

export const RESUME_SUMMARY =
  'Databricks Engineer and System Associate at Infosys, working on the RRP MYSS Reports Migration to Databricks — creating and testing the migrated reports so they are accurate, complete, and consistent with the originals before production, and enabling data-level entitlements for RRP reports. Holds Databricks Professional certifications in Data Engineering and Machine Learning, plus SnowPro Advanced: Data Engineer. MCA from KLE Technological University (8.9 CGPA). Motivated to deliver dependable Databricks and reporting solutions in collaborative Agile teams.';

export const PROFESSIONAL_SUMMARY = 'I work on the RRP MYSS Reports Migration to Databricks — creating and testing reports, and enabling data-level entitlements.';

export const ACHIEVEMENTS = [
  {
    icon: '🏆',
    title: 'GDG Hackathon — IncidentIQ',
    desc: 'Built an AI-powered incident management agent that auto-classifies and routes production incidents using LLMs and RAG.',
    date: '2025',
    tag: 'Hackathon',
  },
  {
    icon: '🎓',
    title: `${CERT_COUNT} Databricks & Snowflake Certifications`,
    desc: 'Including Databricks Certified Data Engineer Professional, Databricks Machine Learning Professional, and SnowPro Advanced: Data Engineer.',
    date: '2025',
    tag: 'Certifications',
  },
  {
    icon: '🥇',
    title: '8.9 CGPA — MCA',
    desc: 'Master of Computer Applications from KLE Technological University, Hubballi, with a strong grounding in data structures, algorithms, and software engineering.',
    date: '2024',
    tag: 'Academic',
  },
  {
    icon: '⚡',
    title: 'RRP MYSS Reports Migration to Databricks — Infosys',
    desc: 'Created and tested migrated reports so they are accurate, complete, and consistent with the originals before production, and enabled data-level entitlements for RRP reports.',
    date: '2025',
    tag: 'Professional',
  },
];

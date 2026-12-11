import { stages } from '../../utils/recruitment.js';

const id = (n) => Number(n).toString(16).padStart(24, '0');
const ago = (days, hours = 0) => new Date(Date.now() - (days * 24 + hours) * 3600000).toISOString();

export const demoAccounts = [
  { id: id(1), name: 'Jordan Lee', email: 'recruiter@hireflow.test', role: 'recruiter' },
  { id: id(2), name: 'Alex Morgan', email: 'viewer@hireflow.test', role: 'viewer' },
];
export const demoPassword = 'hireflow-demo';

const openings = [
  ['AI Engineer', 'Engineering', 'Bengaluru, IN', 'full-time', 'open', ['python', 'llms', 'fastapi']],
  ['Full Stack Developer', 'Engineering', 'Remote', 'full-time', 'open', ['react', 'node.js', 'mongodb']],
  ['Python Backend Developer', 'Engineering', 'Pune, IN', 'full-time', 'open', ['python', 'postgresql', 'docker']],
  ['Business Analyst', 'Operations', 'Mumbai, IN', 'contract', 'closed', ['sql', 'excel', 'reporting']],
  ['React Developer Intern', 'Engineering', 'Remote', 'internship', 'draft', ['react', 'javascript', 'css']],
];
const names = ['Mira Vale', 'Arun Pine', 'Nina Lake', 'Ishan Finch', 'Riya Ames', 'Leo Frost', 'Zoya Ash',
  'Devin Reed', 'Ira Glen', 'Neel Stone', 'Tara Vale', 'Avi Moss', 'Kavi Birch', 'Sara Snow', 'Pia Lark',
  'Omar Lake', 'Lina Brook', 'Milan Hill', 'Maya Rivers', 'Rohan Gale', 'Amira Moss', 'Evan Shah', 'Priya Noor', 'Mira Holt'];
const policies = [
  ['Recruitment policy.txt', [
    'Joining and availability. Candidates should be available to join within 30 calendar days unless a hiring manager approves an exception. Confirm any unknown notice period before shortlisting against an availability requirement.',
    'Eligibility. Evaluate candidates against the published role requirements and the same structured rubric. Record evidence from interviews and skills assessments.',
  ]],
  ['Interview guidelines.txt', [
    'Interview process. Recruiters start with a screening call, schedule a technical or portfolio interview, and arrange a final hiring manager review. Interviewers record evidence before the debrief.',
    'Feedback. Submit structured feedback within two business days. Ask consistent role-relevant questions and document the reasoning for each rubric score.',
  ]],
  ['Offer approvals.txt', [
    'Offer approval. The hiring manager and People Operations lead must approve a written offer before it is sent. Compensation and the start date require written confirmation.',
    'The recruiter records the candidate’s response and confirms onboarding ownership before moving an application to hired.',
  ]],
];

export function makeFixtures() {
  const createdBy = demoAccounts[0].id;
  const jobs = openings.map(([title, department, location, employmentType, status, skills], i) => ({
    _id: id(10 + i), title, department, location, employmentType, status, skills, createdBy,
    createdAt: ago(i + 9), updatedAt: ago(i + 3),
    description: 'Join the ' + department.toLowerCase() + ' team as a ' + title.toLowerCase() +
      '. Work with cross-functional partners, document key decisions, and deliver dependable work. Practical experience with ' +
      skills.join(', ') + ' is welcome.',
  }));
  const candidateStages = [2, 1, 2, 0, 3, 0, 4, 5, 0, 1, 2, 0, 3, 0, 1, 4, 1, 5, 0, 2, 3, 0, 1, 0];
  const candidates = names.map((name, i) => {
    const job = jobs[(i + 1) % jobs.length];
    return {
      _id: id(100 + i), _version: 0, name, email: name.toLowerCase().replace(' ', '.') + '@example.com',
      phone: '', jobId: job._id, skills: job.skills.slice(0, i % 3 + 1),
      experienceYears: [3, 2.5, 5, 0, 4, null, 1][i % 7], noticePeriodDays: [15, null, 30, 0, 60, 30][i % 6],
      currentCompany: ['Northline Studio', 'Meridian Systems', 'Oakwell Labs', ''][i % 4],
      location: ['Bengaluru', 'Pune', 'Mumbai', 'Remote'][i % 4],
      stage: stages[candidateStages[i]], notes: i % 3 === 0 ? 'Confirm availability and review the examples shared during screening.' : '',
      createdBy, createdAt: ago(Math.floor(i / 3), (i % 3) + 1), updatedAt: ago(0, i + 1),
    };
  });
  const documents = policies.map(([filename, texts], i) => ({
    _id: id(250 + i), filename, mimeType: 'text/plain',
    size: new TextEncoder().encode(texts.join('\n\n')).length,
    chunkCount: texts.length, uploadedBy: createdBy, uploadedByName: demoAccounts[0].name,
    createdAt: ago(i + 3), updatedAt: ago(i + 3),
    chunks: texts.map((text, index) => ({ text, chunkIndex: index, chunkId: 'chunk-' + (index + 1) })),
  }));
  const audit = [0, 4, 1, 2, 6, 7].map((index, i) => {
    const candidate = candidates[index];
    const source = i === 1 ? 'ai' : 'manual';
    return {
      _id: id(300 + i), userId: createdBy, userName: demoAccounts[0].name, candidateId: candidate._id,
      candidateName: candidate.name, actionType: 'update_candidate_stage', source,
      ...(source === 'ai' && { actionId: id(400 + i) }),
      before: { stage: ['screening', 'interview', 'applied', 'screening', 'offer', 'interview'][i] },
      after: { stage: candidate.stage }, timestamp: ago(0, i + 1),
    };
  });
  const actions = audit.filter(({ actionId }) => actionId).map((event) => ({
    id: event.actionId, type: event.actionType, userId: event.userId,
    candidateId: event.candidateId, candidateName: event.candidateName,
    jobTitle: jobs.find(({ _id }) => _id === candidates.find(({ _id }) => _id === event.candidateId)?.jobId)?.title,
    currentStage: event.before.stage, proposedStage: event.after.stage, status: 'approved',
    createdAt: ago(0, 4), updatedAt: event.timestamp, executedAt: event.timestamp, expiresAt: event.timestamp,
  }));
  return { jobs, candidates, documents, audit, actions };
}

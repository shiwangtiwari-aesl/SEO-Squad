// Hierarchy: manager > assistant > senior > exec
// Manager (Shubham): full access, assigns to anyone, approves everything
// Assistant Manager (Kuldeep): same rights as manager, but needs manager approval to assign TO the manager
// Senior (Shiwang, Indrajeet): assigns to execs directly, needs manager/assistant approval for senior-to-senior
// Exec (Anuj, Jatin, Tiaa): needs senior/assistant/manager approval for all assignments

const TEAM = [
  { id: 'shubham', name: 'Shubham Kumar', short: 'SK', color: '#0071e3', email: 'shubham.kumar@aesl.in', level: 'manager', nickname: '' },
  { id: 'kuldeep', name: 'Kuldeep Sharma', short: 'KS', color: '#34c759', email: 'kuldeepsharma@aesl.in', level: 'assistant', nickname: '' },
  { id: 'shiwang', name: 'Shiwang Tiwari', short: 'ST', color: '#5856d6', email: 'shiwangtiwari@aesl.in', level: 'senior', nickname: '' },
  { id: 'indrajeet', name: 'Indrajeet Sharma', short: 'IS', color: '#ff3b30', email: 'indrajeetsharma@aesl.in', level: 'senior', nickname: '' },
  { id: 'anuj', name: 'Anuj Singhal', short: 'AS', color: '#ff9500', email: 'anuj.apr957@aesl.in', level: 'exec', nickname: '' },
  { id: 'jatin', name: 'Jatin Bhola', short: 'JB', color: '#af52de', email: 'jatin.bhola@aesl.in', level: 'exec', nickname: '' },
  { id: 'tiaa', name: 'Tiaa Verma', short: 'TV', color: '#30b0c7', email: 'tiaaverma@aesl.in', level: 'exec', nickname: '' },
];

export const HOLIDAYS = { '2026-12-25': 'Christmas Day', '2027-01-01': "New Year's Day" };

export default TEAM;

export const getMember = (id) => {
  if (!id) return null;
  const l = id.toLowerCase();
  return TEAM.find(m => m.id === l) || TEAM.find(m => m.email.toLowerCase() === l) || null;
};
export const getMemberByEmail = (email) => {
  if (!email) return null;
  return TEAM.find(m => m.email.toLowerCase() === email.toLowerCase()) || null;
};
export const getManager = () => TEAM.find(m => m.level === 'manager');
export const getMembers = () => TEAM.filter(m => m.level !== 'manager');
export const getSeniors = () => TEAM.filter(m => m.level === 'senior');
export const getExecs = () => TEAM.filter(m => m.level === 'exec');

export const getDisplayName = (member, nicknames) => {
  if (!member) return 'Unknown';
  return nicknames?.[member.id] || member.name.split(' ')[0];
};

// Can this person manage (approve, see all, etc.)?
export function canManage(member) {
  return member?.level === 'manager' || member?.level === 'assistant';
}

// Does this assignment need approval?
export function needsApproval(assignerId, targetId) {
  const a = getMember(assignerId), t = getMember(targetId);
  if (!a || !t) return false;
  if (a.id === t.id) return false;

  // Manager never needs approval
  if (a.level === 'manager') return false;

  // Assistant (Kuldeep) → manager needs approval from manager
  // Assistant (Kuldeep) → senior: arrives as a "request" (senior has equal say)
  // Assistant (Kuldeep) → exec: no approval needed
  if (a.level === 'assistant') {
    if (t.level === 'manager') return true;
    return false; // but seniors get negotiate option (handled in UI)
  }

  // Senior → exec: no approval
  // Senior → senior: needs Shubham approval only
  // Senior → assistant or manager: needs Shubham approval only
  if (a.level === 'senior') {
    if (t.level === 'exec') return false;
    return true; // senior→senior, senior→assistant, senior→manager
  }

  // Exec → anyone: needs approval from senior/assistant/manager
  if (a.level === 'exec') return true;

  return false;
}

// Is this a "request" where the target has negotiate power?
// When Kuldeep assigns to a senior, senior can accept/negotiate (not a direct order)
export function isNegotiable(assignerId, targetId) {
  const a = getMember(assignerId), t = getMember(targetId);
  if (!a || !t) return false;
  // Assistant assigning to senior = negotiable
  if (a.level === 'assistant' && t.level === 'senior') return true;
  return false;
}

// Can this person override the ETA set by the assigner?
export function canOverrideETA(memberId, assignerId) {
  const m = getMember(memberId), a = getMember(assignerId);
  if (!m || !a) return false;
  // Manager can always override
  if (m.level === 'manager') return true;
  // Senior can override if assigner is assistant or another senior (not manager)
  if (m.level === 'senior' && a.level !== 'manager') return true;
  // Assistant can override if assigner is senior or exec
  if (m.level === 'assistant' && (a.level === 'senior' || a.level === 'exec')) return true;
  // Exec cannot override anyone's ETA
  return false;
}

export function getApprovers(assignerId, targetId) {
  const a = getMember(assignerId);
  if (!a) return [];

  // Senior assigning to anyone needing approval → Shubham only (not Kuldeep)
  if (a.level === 'senior') return TEAM.filter(m => m.level === 'manager').map(m => m.id);

  // Assistant → manager: manager approves
  if (a.level === 'assistant') return TEAM.filter(m => m.level === 'manager').map(m => m.id);

  // Exec → needs senior, assistant, or manager approval
  if (a.level === 'exec') return TEAM.filter(m => m.level === 'senior' || m.level === 'assistant' || m.level === 'manager').map(m => m.id);

  return [];
}

export function generateTaskId() {
  return 'SEO-' + String(Date.now()).slice(-6);
}

export function isSunday(ds) { return new Date(ds + 'T12:00:00').getDay() === 0; }
export function isSaturday(ds) { return new Date(ds + 'T12:00:00').getDay() === 6; }
export function isHoliday(ds) { return HOLIDAYS[ds] || null; }
export function getAutoStatus(ds) {
  if (isSunday(ds)) return { status: 'holiday', label: 'Holiday' };
  if (isSaturday(ds)) return { status: 'wfh', label: 'WFH (Sat)' };
  const h = isHoliday(ds);
  if (h) return { status: 'holiday', label: h };
  return null;
}
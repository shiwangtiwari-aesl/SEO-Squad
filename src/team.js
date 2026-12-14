// Team members — access levels: manager > senior > exec
// Manager: full access, assigns to anyone, approves senior-to-senior
// Senior: assigns to execs directly, needs manager approval for senior-to-senior
// Exec: needs senior/manager approval for all assignments

const TEAM = [
  { id: 'shubham', name: 'Shubham Kumar', short: 'SK', color: '#0071e3', email: 'shubham.kumar@aesl.in', level: 'manager', nickname: '' },
  { id: 'shiwang', name: 'Shiwang Tiwari', short: 'ST', color: '#5856d6', email: 'shiwangtiwari@aesl.in', level: 'senior', nickname: '' },
  { id: 'indrajeet', name: 'Indrajeet Sharma', short: 'IS', color: '#ff3b30', email: 'indrajeetsharma@aesl.in', level: 'senior', nickname: '' },
  { id: 'kuldeep', name: 'Kuldeep Sharma', short: 'KS', color: '#34c759', email: 'kuldeepsharma@aesl.in', level: 'senior', nickname: '' },
  { id: 'anuj', name: 'Anuj Singhal', short: 'AS', color: '#ff9500', email: 'anujsinghal@aesl.in', level: 'exec', nickname: '' },
  { id: 'jatin', name: 'Jatin Bola', short: 'JB', color: '#af52de', email: 'jatinbola@aesl.in', level: 'exec', nickname: '' },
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

export function needsApproval(assignerId, targetId) {
  const a = getMember(assignerId), t = getMember(targetId);
  if (!a || !t) return false;
  if (a.level === 'manager') return false;
  if (a.level === 'senior' && t.level === 'exec') return false;
  if (a.level === 'senior') return true; // senior→senior or senior→manager
  if (a.level === 'exec') return true; // exec→anyone
  return false;
}

export function getApprovers(assignerId) {
  const a = getMember(assignerId);
  if (!a) return [];
  if (a.level === 'senior') return TEAM.filter(m => m.level === 'manager').map(m => m.id);
  if (a.level === 'exec') return TEAM.filter(m => m.level === 'senior' || m.level === 'manager').map(m => m.id);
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
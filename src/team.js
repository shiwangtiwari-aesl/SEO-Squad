// Team members data
// UPDATE THE EMAILS BELOW to match each person's real @aesl.in address.
// The email must match exactly what they use to sign in with Google.
const TEAM = [
  { id: 'shubham', name: 'Shubham Kumar', short: 'SK', color: '#0071e3', email: 'shubhamkumar@aesl.in', isManager: true },
  { id: 'shiwang', name: 'Shiwang Tiwari', short: 'ST', color: '#5856d6', email: 'shiwangtiwari@aesl.in' },
  { id: 'tiaa', name: 'Tiaa Verma', short: 'TV', color: '#30b0c7', email: 'tiaaverma@aesl.in' },
  { id: 'indrajeet', name: 'Indrajeet Sharma', short: 'IS', color: '#ff3b30', email: 'indrajeetsharma@aesl.in' },
  { id: 'kuldeep', name: 'Kuldeep Sharma', short: 'KS', color: '#34c759', email: 'kuldeepsharma@aesl.in' },
  { id: 'anuj', name: 'Anuj Singhal', short: 'AS', color: '#ff9500', email: 'anujsinghal@aesl.in' },
  { id: 'jatin', name: 'Jatin Bola', short: 'JB', color: '#af52de', email: 'jatinbola@aesl.in' },
];

export default TEAM;

// Find member by team ID, email, or Firebase UID — all case-insensitive
export const getMember = (identifier) => {
  if (!identifier) return null;
  const lower = identifier.toLowerCase();
  return TEAM.find(m => m.id === lower) ||
         TEAM.find(m => m.email.toLowerCase() === lower) ||
         null;
};

// Find member by email specifically — case-insensitive
export const getMemberByEmail = (email) => {
  if (!email) return null;
  const lower = email.toLowerCase();
  return TEAM.find(m => m.email.toLowerCase() === lower) || null;
};

export const getManager = () => TEAM.find(m => m.isManager);
export const getMembers = () => TEAM.filter(m => !m.isManager);
// Team members data
// UPDATE THE EMAILS BELOW to match each person's real @aesl.in address.
// The email must match exactly what they use to sign in with Google.
// For example, if Shubham's real email is shubham.kumar@aesl.in, use that.
const TEAM = [
  { id: 'shubham', name: 'Shubham Kumar', short: 'SK', color: '#0071e3', email: 'shubham.kumar@aesl.in', isManager: true },
  { id: 'shiwang', name: 'Shiwang Tiwari', short: 'ST', color: '#5856d6', email: 'shiwangtiwari@aesl.in' },
  { id: 'tiaa', name: 'Tiaa Verma', short: 'TV', color: '#30b0c7', email: 'tiaaverma@aesl.in' },
  { id: 'indrajeet', name: 'Indrajeet Sharma', short: 'IS', color: '#ff3b30', email: 'indrajeetsharma@aesl.in' },
  { id: 'kuldeep', name: 'Kuldeep Sharma', short: 'KS', color: '#34c759', email: 'kuldeepsharma@aesl.in' },
  { id: 'anuj', name: 'Anuj Singhal', short: 'AS', color: '#ff9500', email: 'anuj.apr957@aesl.in' },
  { id: 'jatin', name: 'Jatin Bhola', short: 'JB', color: '#af52de', email: 'jatin.bhola@aesl.in' },
];

export default TEAM;
export const getMember = (id) => TEAM.find(m => m.id === id) || TEAM.find(m => m.email === id);
export const getManager = () => TEAM.find(m => m.isManager);
export const getMembers = () => TEAM.filter(m => !m.isManager);
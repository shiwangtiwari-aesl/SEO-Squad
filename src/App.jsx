import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { initNotifications, setBadge, requestNotifPermission, showBrowserNotif, playNotifSound } from './notifications';
import TEAM, { getMember, getMemberByEmail, getManager, getMembers, getDisplayName, needsApproval, isNegotiable, canOverrideETA, getApprovers, generateTaskId, getAutoStatus, isSunday, isSaturday, isHoliday, HOLIDAYS, canManage } from './team';
import {
  subscribeTasks, addTask, updateTask, deleteTask, addTaskHistory, subscribeTaskHistory, addTaskComment, subscribeTaskComments,
  subscribeMeetings, addMeeting, deleteMeeting,
  subscribeAttendance, setAttendance,
  subscribeNotifications, addNotification, markNotifsRead,
  subscribeSettings, updateSettings, subscribeNicknames, setNickname,
  subscribeApprovals, createApproval, resolveApproval,
  subscribeChat, sendChatMessage,
} from './db';
import {
  IconDashboard, IconTasks, IconCalendar, IconUsers, IconBell, IconPlus,
  IconSearch, IconX, IconCheck, IconClock, IconLink, IconMail, IconPaperclip,
  IconEdit, IconTrash, IconAlert, IconChevronLeft, IconChevronRight,
  IconList, IconGrid, IconLogout, IconVideo, IconActivity, IconHome,
  IconBuilding, IconSun, IconExternal, IconKey, IconTarget, IconWhatsApp,
} from './Icons';

const S_LABEL = { todo: 'To Do', 'in-progress': 'In Progress', review: 'In Review', done: 'Done', 'pending-approval': 'Pending Approval' };
const STATUSES = ['todo', 'in-progress', 'review', 'done'];
const ALL_STATUSES = ['pending-approval', ...STATUSES];

// ETA options in hours with human-readable labels
const ETA_OPTIONS = [
  { value: 1, label: '1 Hour' },
  { value: 2, label: '2 Hours' },
  { value: 4, label: '4 Hours' },
  { value: 8, label: '8 Hours' },
  { value: 12, label: '12 Hours' },
  { value: 24, label: '24 Hours (1 Day)' },
  { value: 48, label: '48 Hours (2 Days)' },
  { value: 72, label: '72 Hours (3 Days)' },
  { value: 120, label: '120 Hours (5 Days)' },
  { value: 168, label: '168 Hours (1 Week)' },
  { value: 336, label: '336 Hours (2 Weeks)' },
];

function formatETA(hours) {
  if (!hours) return '-';
  const h = Number(hours);
  if (h < 24) return `${h}h`;
  const days = Math.floor(h / 24);
  const rem = h % 24;
  if (rem === 0) return days === 1 ? '1 Day' : `${days} Days`;
  return `${days}d ${rem}h`;
}

// Get the max ETA allowed for an assignee on a task (capped by owner/creator's ETA)
function getMaxETA(task, memberId) {
  const etas = task.assigneeETAs || {};
  const owner = task.owner || task.createdBy;
  const ownerETA = etas[owner];
  if (ownerETA && memberId !== owner) return ownerETA;
  return null; // no cap
}

// Compute overall task status from per-assignee statuses
function computeOverallStatus(task) {
  const statuses = task.assigneeStatuses;
  if (!statuses || Object.keys(statuses).length === 0) return task.status;
  const vals = Object.values(statuses);
  if (vals.every(v => v === 'done')) return 'review'; // all done → owner reviews
  if (vals.some(v => v === 'in-progress' || v === 'done')) return 'in-progress';
  return 'todo';
}

// Get the effective owner of a task
function getTaskOwner(task) {
  if (task.owner) return task.owner;
  return task.createdBy; // default owner is creator
}

function statusChip(s) {
  if (s === 'pending-approval') return 'chip-orange';
  return s === 'done' ? 'chip-green' : s === 'in-progress' ? 'chip-orange' : s === 'review' ? 'chip-blue' : 'chip-blue';
}
function timeAgo(ts) {
  if (!ts) return '';
  let d = ts.toDate ? ts.toDate() : typeof ts === 'string' ? new Date(ts) : ts;
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart); yesterdayStart.setDate(yesterdayStart.getDate() - 1);
  if (d >= todayStart) return 'Today · ' + time;
  if (d >= yesterdayStart) return 'Yesterday · ' + time;
  const diff = Math.floor((now - d) / 864e5);
  if (diff < 7) return diff + 'd ago · ' + time;
  return d.toLocaleDateString() + ' · ' + time;
}
function todayStr() { return new Date().toISOString().split('T')[0]; }

// Download icon
const IconDownload = (p) => <svg viewBox="0 0 24 24" {...p}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><polyline points="7 10 12 15 17 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="15" x2="12" y2="3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const IconCopy = (p) => <svg viewBox="0 0 24 24" {...p}><rect x="9" y="9" width="13" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const IconShare = (p) => <svg viewBox="0 0 24 24" {...p}><circle cx="18" cy="5" r="3" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="6" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="18" cy="19" r="3" fill="none" stroke="currentColor" strokeWidth="1.8"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" fill="none" stroke="currentColor" strokeWidth="1.8"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>;
const IconHistory = (p) => <svg viewBox="0 0 24 24" {...p}><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/><polyline points="12 6 12 12 16 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const IconMessage = (p) => <svg viewBox="0 0 24 24" {...p}><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const IconClipboard = (p) => <svg viewBox="0 0 24 24" {...p}><path d="M16 4h2a2 2 0 012 2v14a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><rect x="8" y="2" width="8" height="4" rx="1" fill="none" stroke="currentColor" strokeWidth="1.8"/></svg>;

// ===== TOAST =====
let toastId = 0;
function ToastContainer({ toasts }) {
  return <div className="toast-wrap">{toasts.map(t => <div className="toast" key={t.id}><span className="icon icon-sm" style={{ color: 'var(--green)' }}><IconCheck /></span>{t.msg}</div>)}</div>;
}

// ===== CLIPBOARD for copy/paste task =====
let copiedTask = null;

export default function App() {
  const { teamMember, logout } = useAuth();
  const validPages = ['dash', 'tasks', 'cal', 'chat', 'team'];
  const getPageFromHash = () => { const h = window.location.hash.replace('#', ''); return validPages.includes(h) ? h : 'dash'; };
  const [page, setPageState] = useState(getPageFromHash);
  const setPage = (p) => { setPageState(p); window.location.hash = p; };
  useEffect(() => {
    const handler = () => setPageState(getPageFromHash());
    window.addEventListener('hashchange', handler);
    return () => window.removeEventListener('hashchange', handler);
  }, []);
  const [tasks, setTasks] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [attendance, setAtt] = useState({});
  const [notifications, setNotifs] = useState([]);
  const [settings, setSettings] = useState({});
  const [nicknames, setNicknames] = useState({});
  const [approvals, setApprovals] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [taskModal, setTaskModal] = useState(null);
  const [detailModal, setDetailModal] = useState(null);
  const [meetModal, setMeetModal] = useState(false);
  const [attModal, setAttModal] = useState(false);
  const [pwModal, setPwModal] = useState(false);
  const [waModal, setWaModal] = useState(false);
  const [exportModal, setExportModal] = useState(false);
  const [nnModal, setNnModal] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);

  const me = teamMember;
  const isManager = canManage(me); // manager or assistant manager
  const isSenior = me?.level === 'senior';

  const toast = useCallback((msg) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, msg }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  // Init service worker + ask for notification permission
  useEffect(() => {
    initNotifications();
    requestNotifPermission();
  }, []);

  // Subscribe to Firestore
  const prevNotifCount = useRef(0);
  useEffect(() => {
    const unsubs = [
      subscribeTasks(setTasks),
      subscribeMeetings(setMeetings),
      subscribeAttendance(setAtt),
      subscribeNotifications((newNotifs) => {
        setNotifs(newNotifs);
        // Check for new notifications since last render
        const myNew = newNotifs.filter(n => !n.read && (!n.forUsers || n.forUsers.length === 0 || n.forUsers.includes(me?.id)));
        const count = myNew.length;
        setBadge(count);
        // If count increased, alert the user
        if (count > prevNotifCount.current && prevNotifCount.current >= 0) {
          const latest = myNew[0];
          if (latest) {
            playNotifSound();
            showBrowserNotif('SEO Squad', latest.text);
          }
        }
        prevNotifCount.current = count;
      }),
      subscribeSettings(setSettings),
      subscribeNicknames(setNicknames),
      subscribeApprovals(setApprovals),
      subscribeChat(setChatMessages),
    ];
    return () => unsubs.forEach(u => u());
  }, [me?.id]);

  const notifRef = useRef();
  const userMenuRef = useRef();
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifs(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setShowUserMenu(false);
    };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  if (!me) return <div className="loading"><div className="spinner" /></div>;

  // Filter notifications for current user
  const myNotifs = notifications.filter(n => !n.forUsers || n.forUsers.length === 0 || n.forUsers.includes(me.id));
  const unreadCount = myNotifs.filter(n => !n.read).length;

  const navItems = [
    { id: 'dash', icon: <IconDashboard />, label: 'Dashboard' },
    { id: 'tasks', icon: <IconTasks />, label: 'Tasks' },
    { id: 'cal', icon: <IconCalendar />, label: 'Calendar' },
    { id: 'chat', icon: <IconMessage />, label: 'Chat' },
    { id: 'team', icon: <IconUsers />, label: 'Team' },
  ];

  const copyTask = (t) => {
    copiedTask = { ...t };
    delete copiedTask.id;
    delete copiedTask.created;
    delete copiedTask.updatedAt;
    delete copiedTask.taskId;
    delete copiedTask.status;
    delete copiedTask.approvalStatus;
    delete copiedTask.owner;
    delete copiedTask.assigneeStatuses;
    delete copiedTask.assigneeETAs;
    setHasCopied(true);
    toast('Task copied');
  };

  const shareTask = (t) => {
    const assignees = (t.assignees || [t.assignee]).map(id => getMember(id)).filter(Boolean);
    const creator = getMember(t.createdBy);
    const text = [
      `📋 *${t.taskId || 'Task'}*`,
      `*${t.title}*`,
      t.desc ? `\n${t.desc}` : '',
      `\n👤 Assigned to: ${assignees.map(a => a.name).join(', ')}`,
      `📝 Created by: ${creator?.name || 'Unknown'}`,
      t.owner && (t.assignees || []).length > 1 ? `👑 Owner: ${getMember(t.owner)?.name || getMember(t.createdBy)?.name || 'Creator'}` : '',
      `📊 Status: ${S_LABEL[t.status] || t.status}`,
      `⚡ Priority: ${t.priority}`,
      t.deadline ? `📅 Deadline: ${t.deadline}` : '',
      t.assigneeETAs && Object.keys(t.assigneeETAs).length > 0 ? `⏱ ETAs: ${Object.entries(t.assigneeETAs).map(([id, h]) => `${getMember(id)?.name?.split(' ')[0] || id}: ${formatETA(h)}`).join(', ')}` : (t.expectedTime ? `⏱ Expected: ${t.expectedTime}` : ''),
      t.link ? `🔗 Link: ${t.link}` : '',
    ].filter(Boolean).join('\n');
    navigator.clipboard.writeText(text).then(() => toast('Task copied to clipboard — paste in WhatsApp')).catch(() => toast('Could not copy'));
  };

  return (
    <div className="app-layout">
      {/* Sidebar for mobile */}
      <div className={`sidebar-overlay${sidebarOpen ? ' open' : ''}`} onClick={() => setSidebarOpen(false)} />
      <div className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-header"><span className="icon"><IconTarget /></span> SEO Squad</div>
        {navItems.map(n => (
          <button key={n.id} className={`sidebar-item${page === n.id ? ' active' : ''}`} onClick={() => { setPage(n.id); setSidebarOpen(false); }}>
            <span className="icon">{n.icon}</span>{n.label}
          </button>
        ))}
      </div>

      <div className="top-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="hamburger-btn" onClick={() => setSidebarOpen(true)} aria-label="Menu">
            <svg viewBox="0 0 24 24"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <div className="brand"><span className="icon" style={{ color: 'var(--accent)' }}><IconTarget /></span>SEO Squad</div>
        </div>
        <div className="top-right">
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button className="icon-btn" onClick={(e) => { e.stopPropagation(); setShowNotifs(!showNotifs); if (!showNotifs) { markNotifsRead(); setBadge(0); prevNotifCount.current = 0; } }}>
              <span className="icon icon-sm"><IconBell /></span>
              {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
            </button>
            {showNotifs && (
              <div className="notif-panel">
                <div style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="icon icon-sm"><IconBell /></span> Notifications
                </div>
                {myNotifs.length === 0
                  ? <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 20, fontSize: '0.85rem' }}>No notifications</div>
                  : myNotifs.slice(0, 20).map(n => (
                    <div className="notif-item" key={n.id} style={{ fontWeight: n.read ? 400 : 600 }}>{n.text}<div className="notif-time">{timeAgo(n.createdAt)}</div></div>
                  ))
                }
              </div>
            )}
          </div>
          <div ref={userMenuRef} style={{ position: 'relative' }}>
            <div className="user-pill" onClick={(e) => { e.stopPropagation(); setShowUserMenu(!showUserMenu); }}>
              <span className="avatar" style={{ background: me.color }}>{me.short}</span>
              <span>{me.name.split(' ')[0]}</span>
            </div>
            {showUserMenu && (
              <div className="user-menu">
                <div className="user-menu-header">{me.name}<div style={{ fontWeight: 400, color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{me.email}</div></div>
                <button className="user-menu-item" onClick={() => { setShowUserMenu(false); setNnModal(true); }}><span className="icon icon-sm"><IconEdit /></span> Set Nickname</button>
                <button className="user-menu-item" onClick={() => { setShowUserMenu(false); setPwModal(true); }}><span className="icon icon-sm"><IconKey /></span> Change Password</button>
                <button className="user-menu-item danger" onClick={() => { logout(); }}><span className="icon icon-sm"><IconLogout /></span> Sign Out</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="main-content">
        {page === 'dash' && <DashboardPage tasks={tasks} attendance={attendance} settings={settings} nicknames={nicknames} approvals={approvals} me={me} isManager={isManager} isSenior={isSenior} onOpenDetail={setDetailModal} toast={toast} onWaModal={() => setWaModal(true)} />}
        {page === 'tasks' && <TasksPage tasks={tasks} me={me} isManager={isManager} nicknames={nicknames} onOpenDetail={setDetailModal} onNewTask={() => setTaskModal({})} onExport={() => setExportModal(true)} hasCopied={hasCopied} onPaste={() => { if (copiedTask) setTaskModal({ ...copiedTask }); }} toast={toast} />}
        {page === 'chat' && <ChatPage messages={chatMessages} me={me} nicknames={nicknames} toast={toast} />}
        {page === 'cal' && <CalendarPage attendance={attendance} meetings={meetings} nicknames={nicknames} me={me} isManager={isManager} onAttModal={() => setAttModal(true)} onMeetModal={() => setMeetModal(true)} toast={toast} />}
        {page === 'team' && <TeamPage tasks={tasks} attendance={attendance} nicknames={nicknames} approvals={approvals} me={me} isManager={isManager} isSenior={isSenior} onOpenDetail={setDetailModal} toast={toast} />}
      </div>

      <nav className="bottom-nav">
        {navItems.map(n => (
          <button key={n.id} className={`nav-item${page === n.id ? ' active' : ''}`} onClick={() => setPage(n.id)}>
            <span className="icon">{n.icon}</span>{n.label}
          </button>
        ))}
      </nav>

      {/* Modals */}
      {taskModal !== null && <TaskModal task={taskModal} onClose={() => setTaskModal(null)} toast={toast} me={me} nicknames={nicknames} />}
      {detailModal && <DetailModal task={detailModal} tasks={tasks} onClose={() => setDetailModal(null)} onEdit={(t) => { setDetailModal(null); setTaskModal(t); }} onCopy={copyTask} onShare={shareTask} me={me} isManager={isManager} isSenior={isSenior} nicknames={nicknames} toast={toast} />}
      {meetModal && <MeetingModal onClose={() => setMeetModal(false)} toast={toast} />}
      {attModal && <AttendanceModal me={me} onClose={() => setAttModal(false)} toast={toast} />}
      {pwModal && <PasswordModal onClose={() => setPwModal(false)} toast={toast} />}
      {waModal && <WhatsAppModal settings={settings} onClose={() => setWaModal(false)} toast={toast} />}
      {exportModal && <ExportModal tasks={tasks} me={me} isManager={isManager} nicknames={nicknames} onClose={() => setExportModal(false)} toast={toast} />}
      {nnModal && <NicknameModal me={me} isManager={isManager} nicknames={nicknames} onClose={() => setNnModal(false)} toast={toast} />}
      <ToastContainer toasts={toasts} />
    </div>
  );
}

// ===== DASHBOARD =====
function DashboardPage({ tasks, attendance, settings, nicknames, approvals, me, isManager, isSenior, onOpenDetail, toast, onWaModal }) {
  const myTasks = isManager ? tasks : tasks.filter(t => (t.assignees || [t.assignee]).includes(me.id) || t.createdBy === me.id);
  const counts = { todo: 0, 'in-progress': 0, review: 0, done: 0, 'pending-approval': 0 };
  myTasks.forEach(t => { if (counts[t.status] !== undefined) counts[t.status]++; });
  const today = todayStr();
  const overdue = myTasks.filter(t => t.deadline && t.deadline < today && t.status !== 'done');

  // Pending approvals for this user
  const myApprovals = approvals.filter(a => a.status === 'pending' && getApprovers(a.requestedBy).includes(me.id));


  const recent = [...tasks].sort((a, b) => (b.updatedAt?.toDate?.() || new Date(0)) - (a.updatedAt?.toDate?.() || new Date(0))).slice(0, 6);
  const waLink = settings.whatsappLink;

  // Group people by attendance status
  const attGroups = { wfo: [], wfh: [], leave: [] };
  TEAM.forEach(m => {
    const auto = getAutoStatus(today);
    const manual = attendance[`${m.id}_${today}`];
    const s = auto ? auto.status : manual;
    if (s === 'wfo') attGroups.wfo.push(m);
    else if (s === 'wfh') attGroups.wfh.push(m);
    else if (s === 'leave' || s === 'off' || s === 'holiday') attGroups.leave.push(m);
  });

  return (
    <div>
      {/* Welcome message */}
      <div style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 16 }}>
        Welcome, {me.name.split(' ')[0]}
      </div>

      <div className="wa-bar" onClick={waLink ? () => window.open(waLink, '_blank') : onWaModal}>
        <span className="icon" style={{ color: 'var(--green)' }}><IconWhatsApp /></span>
        <span>{waLink ? 'Open Team WhatsApp Group' : 'Set WhatsApp Group Link'}</span>
        {waLink && <span className="icon icon-sm"><IconExternal /></span>}
      </div>

      {/* Attendance section — first */}
      <div className="section-head"><span className="section-title">Attendance</span></div>
      <div className="stat-grid" style={{ marginBottom: 20 }}>
        <div className="stat">
          <div className="stat-num" style={{ color: 'var(--green)' }}>{attGroups.wfo.length}</div>
          <div className="stat-label">In Office</div>
          {attGroups.wfo.length > 0 && <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
            {attGroups.wfo.map(m => <span key={m.id} className="avatar" title={m.name} style={{ background: m.color, width: 26, height: 26, fontSize: '0.6rem', cursor: 'default' }}>{m.short}</span>)}
          </div>}
        </div>
        <div className="stat">
          <div className="stat-num" style={{ color: 'var(--accent)' }}>{attGroups.wfh.length}</div>
          <div className="stat-label">Work From Home</div>
          {attGroups.wfh.length > 0 && <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
            {attGroups.wfh.map(m => <span key={m.id} className="avatar" title={m.name} style={{ background: m.color, width: 26, height: 26, fontSize: '0.6rem', cursor: 'default' }}>{m.short}</span>)}
          </div>}
        </div>
        <div className="stat">
          <div className="stat-num" style={{ color: 'var(--red)' }}>{attGroups.leave.length}</div>
          <div className="stat-label">Leave / Off</div>
          {attGroups.leave.length > 0 && <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 8, flexWrap: 'wrap' }}>
            {attGroups.leave.map(m => <span key={m.id} className="avatar" title={m.name} style={{ background: m.color, width: 26, height: 26, fontSize: '0.6rem', cursor: 'default' }}>{m.short}</span>)}
          </div>}
        </div>
      </div>

      {/* Dashboard section — task counts */}
      <div className="section-head"><span className="section-title">Dashboard</span></div>
      <div className="stat-grid">
        <div className="stat"><div className="stat-num" style={{ color: 'var(--accent)' }}>{counts.todo}</div><div className="stat-label">To Do</div></div>
        <div className="stat"><div className="stat-num" style={{ color: 'var(--orange)' }}>{counts['in-progress']}</div><div className="stat-label">In Progress</div></div>
        <div className="stat"><div className="stat-num" style={{ color: 'var(--purple)' }}>{counts.review}</div><div className="stat-label">In Review</div></div>
        <div className="stat"><div className="stat-num" style={{ color: 'var(--green)' }}>{counts.done}</div><div className="stat-label">Done</div></div>
      </div>

      {/* Pending approvals */}
      {myApprovals.length > 0 && (
        <>
          <div className="section-title-sm" style={{ color: 'var(--orange)' }}><span className="icon icon-sm"><IconAlert /></span> Pending Approvals ({myApprovals.length})</div>
          {myApprovals.map(a => {
            const task = tasks.find(t => t.id === a.taskFirebaseId);
            const requester = getMember(a.requestedBy);
            return (
              <div className="card" key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{task?.title || 'Task'}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{requester?.name?.split(' ')[0] || 'Someone'} wants to assign this task</div>
                </div>
                <button className="btn btn-sm btn-primary" onClick={async () => {
                  await resolveApproval(a.id, 'approved', me.id);
                  if (task) await updateTask(task.id, { status: 'todo', approvalStatus: 'approved' });
                  await addNotification(`Task "${task?.title}" approved by ${me.name.split(' ')[0]}`, [a.requestedBy, ...(task?.assignees || [])]);
                  toast('Approved');
                }}><span className="icon icon-sm"><IconCheck /></span> Approve</button>
                <button className="btn btn-sm btn-danger" onClick={async () => {
                  await resolveApproval(a.id, 'rejected', me.id);
                  if (task) await updateTask(task.id, { status: 'rejected', approvalStatus: 'rejected' });
                  await addNotification(`Task "${task?.title}" rejected by ${me.name.split(' ')[0]}`, [a.requestedBy]);
                  toast('Rejected');
                }}><span className="icon icon-sm"><IconX /></span> Reject</button>
              </div>
            );
          })}
        </>
      )}

      {/* Attention required — overdue, no ETA set, ETA exceeded */}
      {(() => {
        const needsETA = myTasks.filter(t => t.status !== 'done' && t.status !== 'pending-approval' && (t.assignees || [t.assignee]).includes(me.id) && !(t.assigneeETAs || {})[me.id]);
        const allAttention = [...overdue, ...needsETA.filter(t => !overdue.some(o => o.id === t.id))];
        if (allAttention.length === 0) return null;
        return <>
          <div className="section-title-sm" style={{ color: 'var(--red)' }}><span className="icon icon-sm"><IconAlert /></span> Attention Required ({allAttention.length})</div>
          {overdue.map(t => (
            <div className="card" key={`od-${t.id}`} style={{ padding: '10px 14px', cursor: 'pointer', borderLeft: '3px solid var(--red)' }} onClick={() => onOpenDetail(t)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="chip chip-red" style={{ fontSize: '0.62rem' }}>OVERDUE</span>
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.title}</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>Deadline was {t.deadline} — update ETA or add a comment</div>
            </div>
          ))}
          {needsETA.filter(t => !overdue.some(o => o.id === t.id)).map(t => (
            <div className="card" key={`eta-${t.id}`} style={{ padding: '10px 14px', cursor: 'pointer', borderLeft: '3px solid var(--orange)' }} onClick={() => onOpenDetail(t)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="chip chip-orange" style={{ fontSize: '0.62rem' }}>NO ETA</span>
                <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.title}</span>
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 2 }}>Set your ETA to start working on this task</div>
            </div>
          ))}
        </>;
      })()}

      <div className="section-title-sm" style={{ marginTop: 18 }}><span className="icon icon-sm" style={{ color: 'var(--accent)' }}><IconActivity /></span> Recent Activity</div>
      {recent.map(t => {
        const assignees = (t.assignees || [t.assignee]).map(id => getMember(id)).filter(Boolean);
        return (
          <div className="card" key={t.id} style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }} onClick={() => onOpenDetail(t)}>
            <span className="avatar" style={{ background: assignees[0]?.color || '#999' }}>{assignees[0]?.short || '?'}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {assignees.map(a => a.name.split(' ')[0]).join(', ')} · Updated {timeAgo(t.updatedAt)}
              </div>
            </div>
            <span className={`chip ${statusChip(t.status)}`}>{S_LABEL[t.status]}</span>
          </div>
        );
      })}
    </div>
  );
}

// ===== TASK CARD =====
function TaskCard({ task: t, nicknames, onClick }) {
  const assignees = (t.assignees || [t.assignee]).map(id => getMember(id)).filter(Boolean);
  const today = todayStr();
  const over = t.deadline && t.deadline < today && t.status !== 'done';
  return (
    <div className="task-card" onClick={onClick}>
      <div className="task-top">
        <span className={`priority-dot p-${t.priority}`} />
        <span className={`chip ${statusChip(t.status)}`}>{S_LABEL[t.status] || t.status}</span>
        {over && <span className="chip chip-red">Overdue</span>}
        {t.taskId && <span style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{t.taskId}</span>}
      </div>
      <div className="task-title">{t.title}</div>
      {t.desc && <div className="task-desc">{t.desc}</div>}
      <div className="task-meta">
        <span className="task-meta-item">
          {assignees.slice(0, 3).map(a => {
            const aStatus = t.assigneeStatuses?.[a.id];
            const isOwn = t.owner && t.owner === a.id && assignees.length > 1;
            return <span key={a.id} className="avatar" style={{ background: a.color, width: 18, height: 18, fontSize: '0.5rem', marginRight: -4, border: isOwn ? '2px solid var(--accent)' : aStatus === 'done' ? '2px solid var(--green, #4caf50)' : 'none' }}>{a.short}</span>;
          })}
          <span style={{ marginLeft: 6 }}>{assignees.map(a => a.name.split(' ')[0]).join(', ')}</span>
        </span>
        {/* Per-assignee progress indicator */}
        {t.assigneeStatuses && assignees.length > 1 && (
          <span className="task-meta-item" style={{ fontSize: '0.7rem', color: 'var(--text-tertiary)' }}>
            {Object.values(t.assigneeStatuses).filter(v => v === 'done').length}/{assignees.length} done
          </span>
        )}
        {t.deadline && <span className="task-meta-item"><span className="icon icon-sm"><IconCalendar /></span>{t.deadline}</span>}
        {t.assigneeETAs && Object.keys(t.assigneeETAs).length > 0 && (
          <span className="task-meta-item"><span className="icon icon-sm"><IconClock /></span>
            {Object.entries(t.assigneeETAs).map(([id, h]) => `${getMember(id)?.name?.split(' ')[0] || '?'}: ${formatETA(h)}`).join(', ')}
          </span>
        )}
        {!t.assigneeETAs && (t.eta || t.expectedTime) && <span className="task-meta-item"><span className="icon icon-sm"><IconClock /></span>{t.eta || t.expectedTime}</span>}
      </div>
    </div>
  );
}

// ===== TASKS PAGE =====
function TasksPage({ tasks, me, isManager, nicknames, onOpenDetail, onNewTask, onExport, hasCopied, onPaste, toast }) {
  const [viewMode, setViewMode] = useState('list');
  const [fAssignee, setFAssignee] = useState(me?.id || '');
  const [fStatus, setFStatus] = useState('');
  const [fPriority, setFPriority] = useState('');
  const [fSearch, setFSearch] = useState('');

  // All team members can see all tasks — use filters to narrow down
  let list = [...tasks];
  if (fAssignee) list = list.filter(t => (t.assignees || [t.assignee]).includes(fAssignee));
  if (fStatus) list = list.filter(t => t.status === fStatus);
  if (fPriority) list = list.filter(t => t.priority === fPriority);
  if (fSearch) list = list.filter(t => t.title.toLowerCase().includes(fSearch.toLowerCase()) || (t.desc || '').toLowerCase().includes(fSearch.toLowerCase()));

  const sorted = [...list].sort((a, b) => ({ high: 0, medium: 1, low: 2 }[a.priority] || 1) - ({ high: 0, medium: 1, low: 2 }[b.priority] || 1));

  return (
    <div>
      <div className="section-head">
        <span className="section-title">Tasks</span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button className="btn btn-sm btn-secondary" onClick={() => setViewMode(viewMode === 'list' ? 'board' : 'list')}>
            <span className="icon icon-sm">{viewMode === 'list' ? <IconGrid /> : <IconList />}</span>{viewMode === 'list' ? 'Board' : 'List'}
          </button>
          <button className="btn btn-sm btn-secondary" onClick={onExport}><span className="icon icon-sm"><IconDownload /></span>Export</button>
          {hasCopied && <button className="btn btn-sm btn-secondary" onClick={onPaste}><span className="icon icon-sm"><IconClipboard /></span>Paste Task</button>}
          <button className="btn btn-sm btn-primary" onClick={onNewTask}><span className="icon icon-sm"><IconPlus /></span>New Task</button>
        </div>
      </div>
      <div className="filters">
        <select value={fAssignee} onChange={e => setFAssignee(e.target.value)}><option value="">All Members</option>{TEAM.map(u => <option key={u.id} value={u.id}>{u.id === me?.id ? `${u.name} (Me)` : u.name}</option>)}</select>
        <select value={fStatus} onChange={e => setFStatus(e.target.value)}><option value="">All Status</option>{ALL_STATUSES.map(s => <option key={s} value={s}>{S_LABEL[s]}</option>)}</select>
        <select value={fPriority} onChange={e => setFPriority(e.target.value)}><option value="">All Priority</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>
        <div style={{ position: 'relative', flex: 1, minWidth: 140 }}>
          <span className="icon icon-sm" style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}><IconSearch /></span>
          <input type="text" value={fSearch} onChange={e => setFSearch(e.target.value)} placeholder="Search..." style={{ paddingLeft: 30, width: '100%', padding: '7px 10px 7px 30px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)', color: 'var(--text)', fontFamily: 'var(--font)', fontSize: '0.82rem' }} />
        </div>
      </div>
      {viewMode === 'list' ? (
        sorted.length === 0 ? <div className="empty"><span className="icon icon-xl" style={{ color: 'var(--text-tertiary)' }}><IconTasks /></span><p>No tasks found</p></div>
          : sorted.map(t => <TaskCard key={t.id} task={t} nicknames={nicknames} onClick={() => onOpenDetail(t)} />)
      ) : (
        <div className="kanban">{ALL_STATUSES.map(s => {
          const col = sorted.filter(t => t.status === s);
          return <div className="kanban-col" key={s}><div className="kanban-head">{S_LABEL[s]} <span className="kanban-count">{col.length}</span></div>{col.length ? col.map(t => <TaskCard key={t.id} task={t} nicknames={nicknames} onClick={() => onOpenDetail(t)} />) : <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.8rem', padding: 20 }}>Empty</div>}</div>;
        })}</div>
      )}
    </div>
  );
}

// ===== TASK MODAL =====
function TaskModal({ task, onClose, toast, me, nicknames }) {
  const isEdit = task?.id;
  const [title, setTitle] = useState(task?.title || '');
  const [desc, setDesc] = useState(task?.desc || '');
  const [assignees, setAssignees] = useState(task?.assignees || (task?.assignee ? [task.assignee] : [TEAM[0].id]));
  const [owner, setOwner] = useState(task?.owner || '');
  const [priority, setPriority] = useState(task?.priority || 'medium');
  const [deadline, setDeadline] = useState(task?.deadline || '');
  const [expectedTime, setExpectedTime] = useState(task?.expectedTime || '');
  const [link, setLink] = useState(task?.link || '');
  const [emailLink, setEmailLink] = useState(task?.emailLink || '');
  const [files, setFiles] = useState(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fileNames = [];
      if (files) for (let i = 0; i < files.length; i++) fileNames.push(files[i].name);

      if (isEdit) {
        const changes = [];
        if (task.title !== title) changes.push(`Title: "${task.title}" → "${title}"`);
        if (task.desc !== desc) changes.push('Description updated');
        if (JSON.stringify(task.assignees || [task.assignee]) !== JSON.stringify(assignees)) changes.push(`Assignees changed`);
        if (task.priority !== priority) changes.push(`Priority: ${task.priority} → ${priority}`);
        if (task.deadline !== deadline) changes.push(`Deadline: ${task.deadline || 'none'} → ${deadline || 'none'}`);

        const updateData = { title, desc, assignees, priority, deadline, expectedTime, link, emailLink, attachments: [...(task.attachments || []), ...fileNames] };
        if (assignees.length > 1) updateData.owner = owner || me.id;
        else { updateData.owner = ''; }
        const existingStatuses = task.assigneeStatuses || {};
        const newStatuses = { ...existingStatuses };
        assignees.forEach(aid => { if (!newStatuses[aid]) newStatuses[aid] = 'todo'; });
        Object.keys(newStatuses).forEach(k => { if (!assignees.includes(k)) delete newStatuses[k]; });
        if (Object.keys(newStatuses).length > 0) updateData.assigneeStatuses = newStatuses;
        await updateTask(task.id, updateData);
        if (changes.length > 0) {
          await addTaskHistory(task.id, { editedBy: me.id, changes });
        }
        await addNotification(`Task "${title}" updated by ${me.name.split(' ')[0]}`, [...assignees, task.createdBy]);
        toast('Task updated');
      } else {
        const taskId = generateTaskId();
        const requiresApproval = assignees.some(aid => needsApproval(me.id, aid));
        const status = requiresApproval ? 'pending-approval' : 'todo';

        const taskData = { title, desc, assignees, createdBy: me.id, status, priority, deadline, expectedTime, link, emailLink, attachments: fileNames, taskId, approvalStatus: requiresApproval ? 'pending' : 'approved' };
        if (assignees.length > 1) {
          taskData.owner = owner || me.id;
          const initStatuses = {};
          assignees.forEach(aid => { initStatuses[aid] = 'todo'; });
          taskData.assigneeStatuses = initStatuses;
        }
        const newTaskId = await addTask(taskData);

        if (requiresApproval) {
          await createApproval({ taskFirebaseId: newTaskId, taskId, requestedBy: me.id, assignees });
          const approverNames = getApprovers(me.id).map(id => getMember(id)?.name.split(' ')[0]).join(', ');
          await addNotification(`Task "${title}" needs approval from ${approverNames}`, getApprovers(me.id));
          toast('Task created — waiting for approval');
        } else {
          const names = assignees.map(id => getMember(id)?.name.split(' ')[0]).join(', ');
          await addNotification(`New task "${title}" assigned to ${names}`, assignees);
          toast(`Task assigned to ${names}`);
        }
      }
      onClose();
    } catch (err) { console.error(err); toast('Error saving'); }
    setSaving(false);
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">{isEdit ? 'Edit Task' : 'New Task'}</div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>Title</label><input className="form-input" value={title} onChange={e => setTitle(e.target.value)} required maxLength={120} /></div>
          <div className="form-group"><label>Description</label><MentionInput value={desc} onChange={setDesc} placeholder="What needs to be done... type @ to tag someone" /></div>
          <div className="form-group">
            <label>Assign To (hold Ctrl/Cmd to select multiple)</label>
            <select className="form-input" multiple value={assignees} onChange={e => setAssignees(Array.from(e.target.selectedOptions, o => o.value))} style={{ minHeight: 90 }}>
              {TEAM.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          {assignees.length > 1 && (!isEdit || me.id === task?.createdBy || me.id === task?.owner) && (
            <div className="form-group">
              <label>Task Owner <span style={{ fontWeight: 400, color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>(optional — who finalizes this task)</span></label>
              <select className="form-input" value={owner} onChange={e => setOwner(e.target.value)}>
                <option value="">Creator ({(isEdit ? getMember(task?.createdBy)?.name?.split(' ')[0] : me.name.split(' ')[0]) || 'Me'})</option>
                {assignees.map(aid => { const m = getMember(aid); return m ? <option key={aid} value={aid}>{m.name}</option> : null; })}
              </select>
            </div>
          )}
          <div className="modal-row">
            <div className="form-group"><label>Priority</label><select className="form-input" value={priority} onChange={e => setPriority(e.target.value)}><option value="medium">Medium</option><option value="high">High</option><option value="low">Low</option></select></div>
            <div className="form-group"><label>Deadline</label><input className="form-input" type="date" value={deadline} onChange={e => setDeadline(e.target.value)} /></div>
          </div>
          <div className="form-group"><label>Link</label><input className="form-input" type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://..." /></div>
          <div className="form-group"><label>Email Thread</label><input className="form-input" type="url" value={emailLink} onChange={e => setEmailLink(e.target.value)} placeholder="https://mail.google.com/..." /></div>
          <div className="form-group"><label>Attachments</label><input className="form-input" type="file" multiple accept="image/*,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.pdf,.gif,.webp" onChange={e => setFiles(e.target.files)} /></div>
          <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
        </form>
      </div>
    </div>
  );
}

// ===== @MENTION INPUT =====
// inputStyle: 'default' = textarea, 'chat' = rounded single-line input
function MentionInput({ value, onChange, placeholder, inputStyle }) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filter, setFilter] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const inputRef = useRef(null);

  const handleChange = (e) => {
    const val = e.target.value;
    const pos = e.target.selectionStart;
    onChange(val);
    setCursorPos(pos);
    const beforeCursor = val.substring(0, pos);
    const atMatch = beforeCursor.match(/@(\w*)$/);
    if (atMatch) {
      setFilter(atMatch[1].toLowerCase());
      setShowSuggestions(true);
    } else {
      setShowSuggestions(false);
    }
  };

  const insertMention = (member) => {
    const beforeCursor = value.substring(0, cursorPos);
    const atMatch = beforeCursor.match(/@(\w*)$/);
    if (atMatch) {
      const start = cursorPos - atMatch[0].length;
      const newVal = value.substring(0, start) + '@' + member.name.split(' ')[0] + ' ' + value.substring(cursorPos);
      onChange(newVal);
    }
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  const filtered = TEAM.filter(m => m.name.toLowerCase().includes(filter) || m.id.includes(filter));

  const isChat = inputStyle === 'chat';

  return (
    <div style={{ position: 'relative' }}>
      {isChat ? (
        <input ref={inputRef} value={value} onChange={handleChange} placeholder={placeholder}
          style={{ width: '100%', padding: '10px 14px', border: '1px solid var(--border)', borderRadius: 20, background: 'var(--bg-card)', color: 'var(--text)', fontFamily: 'var(--font)', fontSize: '0.88rem', outline: 'none' }}
          onFocus={e => e.target.style.borderColor = 'var(--accent)'}
          onBlur={e => setTimeout(() => { e.target.style.borderColor = 'var(--border)'; }, 150)}
        />
      ) : (
        <textarea ref={inputRef} className="form-input" value={value} onChange={handleChange} placeholder={placeholder}
          style={{ minHeight: 50, resize: 'vertical' }}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
        />
      )}
      {showSuggestions && filtered.length > 0 && (
        <div style={{
          position: 'absolute', [isChat ? 'bottom' : 'top']: isChat ? '100%' : undefined, [isChat ? 'top' : 'bottom']: isChat ? undefined : '100%',
          left: 0, right: 0, background: 'var(--bg-card)',
          border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', boxShadow: 'var(--shadow-lg)',
          maxHeight: 200, overflowY: 'auto', zIndex: 20, marginBottom: isChat ? 0 : 4, marginTop: isChat ? 4 : 0,
        }}>
          {filtered.map(m => (
            <button key={m.id} type="button" onMouseDown={(e) => { e.preventDefault(); insertMention(m); }} style={{
              width: '100%', padding: '8px 12px', border: 'none', background: 'none', textAlign: 'left',
              display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontFamily: 'var(--font)',
              fontSize: '0.85rem', color: 'var(--text)',
            }} onMouseOver={e => e.currentTarget.style.background = 'var(--bg-hover)'} onMouseOut={e => e.currentTarget.style.background = 'none'}>
              <span className="avatar" style={{ background: m.color, width: 24, height: 24, fontSize: '0.6rem' }}>{m.short}</span>
              {m.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ===== DETAIL MODAL =====
function DetailModal({ task: initialTask, tasks, onClose, onEdit, onCopy, onShare, me, isManager, isSenior, nicknames, toast }) {
  // Use LIVE task from tasks array so updates (ETA, status) reflect immediately
  const t = tasks.find(tk => tk.id === initialTask.id) || initialTask;
  const assignees = (t.assignees || [t.assignee]).map(id => getMember(id)).filter(Boolean);
  const cr = getMember(t.createdBy);
  const today = todayStr();
  const over = t.deadline && t.deadline < today && t.status !== 'done';
  const canEdit = isManager || (t.assignees || [t.assignee]).includes(me.id) || t.createdBy === me.id;
  const hasMultiAssignees = (t.assignees || []).length > 1 && t.assigneeStatuses;
  const currentStatus = hasMultiAssignees && t.assigneeStatuses?.[me?.id] ? t.assigneeStatuses[me.id] : t.status;
  const [status, setStatus] = useState(currentStatus);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  // Sync status when live task data changes (e.g., after ETA auto-sets in-progress)
  useEffect(() => { setStatus(currentStatus); }, [currentStatus]);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState([]);
  const [comments, setComments] = useState([]);

  useEffect(() => {
    if (!t.id) return;
    const unsub1 = subscribeTaskHistory(t.id, setHistory);
    const unsub2 = subscribeTaskComments(t.id, setComments);
    return () => { unsub1(); unsub2(); };
  }, [t.id]);

  const isMultiAssignee = (t.assignees || []).length > 1 && t.assigneeStatuses;
  const taskOwner = getTaskOwner(t);
  const amOwner = me.id === taskOwner;
  const amAssignee = (t.assignees || [t.assignee]).includes(me.id);
  const myAssigneeStatus = t.assigneeStatuses?.[me.id] || t.status;
  const allAssigneesDone = isMultiAssignee && Object.values(t.assigneeStatuses).every(v => v === 'done');

  const handleUpdate = async () => {
    // ETA required before moving to in-progress or done
    const myETA = (t.assigneeETAs || {})[me.id];
    const hasOldETA = t.eta || t.expectedTime; // backward compat with old tasks
    if (amAssignee && !myETA && !hasOldETA && (status === 'in-progress' || status === 'done')) {
      toast('Set your ETA first before changing status');
      return;
    }

    // Confirmation prompt when owner/creator/manager tries to mark multi-assignee task as Done
    // while not all assignees have completed their part
    if (isMultiAssignee && status === 'done') {
      const notDone = Object.entries(t.assigneeStatuses)
        .filter(([id, s]) => s !== 'done')
        .map(([id]) => getMember(id)?.name?.split(' ')[0] || id);
      // If owner marks done and others haven't finished
      if (amOwner && !allAssigneesDone) {
        const confirmed = window.confirm(
          `${notDone.join(', ')} ${notDone.length === 1 ? 'has' : 'have'} not completed their part yet.\n\nAre you sure you want to mark this task as Done?`
        );
        if (!confirmed) return;
      }
      // If creator/manager (non-assignee) marks done and others haven't finished
      if (!amAssignee && (isManager || me.id === t.createdBy) && !allAssigneesDone) {
        const confirmed = window.confirm(
          `${notDone.join(', ')} ${notDone.length === 1 ? 'has' : 'have'} not completed their part yet.\n\nAre you sure you want to override and mark this task as Done?`
        );
        if (!confirmed) return;
      }
    }

    setSaving(true);
    try {
      const updateData = {};
      const notifUsers = [...(t.assignees || []), t.createdBy, taskOwner].filter(Boolean);

      if (isMultiAssignee && amAssignee) {
        // Per-assignee status update
        const newStatuses = { ...t.assigneeStatuses, [me.id]: status };
        updateData.assigneeStatuses = newStatuses;
        // If owner selects "Done" via dropdown — finalize (already confirmed above)
        if (status === 'done' && amOwner) {
          Object.keys(newStatuses).forEach(k => { newStatuses[k] = 'done'; });
          updateData.assigneeStatuses = newStatuses;
          updateData.status = 'done';
        } else {
          // Compute overall status
          const vals = Object.values(newStatuses);
          if (status === 'done' && !amOwner) {
            if (vals.every(v => v === 'done')) {
              updateData.status = 'review';
            } else {
              updateData.status = 'in-progress';
            }
          } else if (vals.some(v => v === 'in-progress' || v === 'done')) {
            updateData.status = 'in-progress';
          } else {
            updateData.status = 'todo';
          }
        }
      } else if (isMultiAssignee && !amAssignee) {
        // Non-assignee (creator/manager viewing) — already confirmed above if marking done
        if (isManager || me.id === t.createdBy) {
          updateData.status = status;
          if (status === 'done') {
            const finalStatuses = { ...t.assigneeStatuses };
            Object.keys(finalStatuses).forEach(k => { finalStatuses[k] = 'done'; });
            updateData.assigneeStatuses = finalStatuses;
          }
        }
      } else {
        // Single assignee — set overall status directly
        updateData.status = status;
      }

      await updateTask(t.id, updateData);

      if (comment.trim()) {
        const mentioned = [];
        const mentionRegex = /@(\w+)/g;
        let match;
        while ((match = mentionRegex.exec(comment)) !== null) {
          const member = TEAM.find(m => m.name.toLowerCase().includes(match[1].toLowerCase()) || m.id === match[1].toLowerCase());
          if (member) mentioned.push(member.id);
        }
        await addTaskComment(t.id, { text: comment, by: me.id, status, mentions: mentioned });
        notifUsers.push(...mentioned);
      }

      const statusLabel = isMultiAssignee && amAssignee && !amOwner && status === 'done'
        ? `Done (${me.name.split(' ')[0]}'s part)` : S_LABEL[status];
      await addTaskHistory(t.id, { editedBy: me.id, changes: [`Status: ${S_LABEL[myAssigneeStatus]} → ${statusLabel}`] });

      const unique = [...new Set(notifUsers)];
      if (status === 'done' && (!isMultiAssignee || amOwner)) {
        await addNotification(`"${t.title}" marked Done by ${me.name.split(' ')[0]}`, unique);
        toast(`"${t.title}" completed!`);
      } else if (status === 'done' && isMultiAssignee && !amOwner) {
        await addNotification(`${me.name.split(' ')[0]} completed their part of "${t.title}"`, unique);
        toast('Marked done from your end');
      } else {
        await addNotification(`"${t.title}" → ${S_LABEL[status]} by ${me.name.split(' ')[0]}`, unique);
        toast('Status updated');
      }
      setComment('');
      onClose();
    } catch (err) { console.error(err); toast('Error updating'); }
    setSaving(false);
  };

  // Owner finalize handler — only owner can mark task fully done
  const handleFinalize = async () => {
    // Check if everyone is actually done before finalizing
    if (isMultiAssignee && !allAssigneesDone) {
      const notDone = Object.entries(t.assigneeStatuses)
        .filter(([id, s]) => s !== 'done')
        .map(([id]) => getMember(id)?.name?.split(' ')[0] || id);
      const confirmed = window.confirm(
        `${notDone.join(', ')} ${notDone.length === 1 ? 'has' : 'have'} not completed their part yet.\n\nAre you sure you want to finalize this task as Done?`
      );
      if (!confirmed) return;
    }
    setSaving(true);
    try {
      const finalStatuses = { ...t.assigneeStatuses };
      // Owner's own status becomes done too
      if (finalStatuses[me.id]) finalStatuses[me.id] = 'done';
      await updateTask(t.id, { status: 'done', assigneeStatuses: finalStatuses });
      await addTaskHistory(t.id, { editedBy: me.id, changes: ['Task finalized by owner — marked Done'] });
      const notifUsers = [...new Set([...(t.assignees || []), t.createdBy, taskOwner].filter(Boolean))];
      await addNotification(`"${t.title}" finalized as Done by ${me.name.split(' ')[0]} (owner)`, notifUsers);
      toast(`"${t.title}" completed!`);
      onClose();
    } catch (err) { toast('Error finalizing'); }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete this task?')) return;
    await deleteTask(t.id);
    onClose();
    toast('Task deleted');
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
              <span className={`priority-dot p-${t.priority}`} style={{ marginTop: 5 }} />
              <span className={`chip ${statusChip(t.status)}`}>{S_LABEL[t.status] || t.status}</span>
              {over && <span className="chip chip-red">Overdue</span>}
              {t.taskId && <span style={{ fontSize: '0.72rem', color: 'var(--text-tertiary)', fontWeight: 600 }}>{t.taskId}</span>}
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, letterSpacing: '-0.02em' }}>{t.title}</div>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn-icon" title="Copy task" onClick={() => { onCopy(t); }}><span className="icon icon-sm"><IconCopy /></span></button>
            <button className="btn-icon" title="Share to WhatsApp" onClick={() => onShare(t)}><span className="icon icon-sm"><IconShare /></span></button>
            <button className="btn-icon" onClick={onClose}><span className="icon icon-sm"><IconX /></span></button>
          </div>
        </div>

        {t.desc && <div style={{ marginTop: 14 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>Description</div><p style={{ fontSize: '0.88rem' }}>{t.desc}</p></div>}

        <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ flex: 1, minWidth: 110 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Assigned To</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {assignees.map(a => {
                const myStatus = t.assigneeStatuses?.[a.id];
                const isOwnerPerson = getTaskOwner(t) === a.id;
                return <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                  <span className="avatar" style={{ background: a.color, width: 20, height: 20, fontSize: '0.5rem' }}>{a.short}</span>
                  <span>{a.name}</span>
                  {isOwnerPerson && assignees.length > 1 && <span style={{ fontSize: '0.62rem', fontWeight: 700, color: 'var(--accent)', background: 'var(--accent-light)', padding: '1px 5px', borderRadius: 4 }}>OWNER</span>}
                  {myStatus && <span className={`chip ${statusChip(myStatus)}`} style={{ fontSize: '0.6rem' }}>{S_LABEL[myStatus] || myStatus}</span>}
                </div>;
              })}
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 110 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Created By</div><div style={{ fontSize: '0.88rem' }}>{cr?.name || 'Unknown'}</div></div>
        </div>

        <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ flex: 1 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Deadline</div><div style={{ fontSize: '0.88rem', color: over ? 'var(--red)' : undefined, fontWeight: over ? 600 : undefined }}>{t.deadline || 'Not set'}</div></div>
          <div style={{ flex: 1 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>ETA</div><div style={{ fontSize: '0.88rem' }}>{(t.assigneeETAs && t.assigneeETAs[me?.id]) ? formatETA(t.assigneeETAs[me.id]) : (t.eta || t.expectedTime || 'Not set')}</div></div>
          <div style={{ flex: 1 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Priority</div><div style={{ fontSize: '0.88rem', textTransform: 'capitalize' }}>{t.priority}</div></div>
        </div>

        {t.link && <div style={{ marginTop: 14 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Link</div><a href={t.link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontSize: '0.85rem', wordBreak: 'break-all' }}>{t.link}</a></div>}
        {t.emailLink && <div style={{ marginTop: 14 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Email Thread</div><a href={t.emailLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontSize: '0.85rem', wordBreak: 'break-all' }}>{t.emailLink}</a></div>}

        {/* Comments */}
        {comments.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 6 }}>Comments</div>
            {comments.map(c => {
              const author = getMember(c.by);
              return <div key={c.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--border-light)', fontSize: '0.85rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                  <span className="avatar" style={{ background: author?.color || '#999', width: 18, height: 18, fontSize: '0.5rem' }}>{author?.short || '?'}</span>
                  <span style={{ fontWeight: 600, fontSize: '0.78rem' }}>{author?.name?.split(' ')[0] || 'Unknown'}</span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-tertiary)' }}>{timeAgo(c.timestamp)}</span>
                  {c.status && <span className={`chip ${statusChip(c.status)}`} style={{ fontSize: '0.6rem' }}>{S_LABEL[c.status]}</span>}
                </div>
                <div>{c.text}</div>
              </div>;
            })}
          </div>
        )}

        {/* Edit History */}
        <div style={{ marginTop: 14 }}>
          <button style={{ background: 'none', border: 'none', color: 'var(--accent)', fontSize: '0.78rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--font)' }} onClick={() => setShowHistory(!showHistory)}>
            <span className="icon icon-sm"><IconHistory /></span> {showHistory ? 'Hide history' : 'Show edit history'}
          </button>
          {showHistory && history.length > 0 && (
            <div style={{ marginTop: 8 }}>
              {history.map(h => {
                const editor = getMember(h.editedBy);
                return <div key={h.id} style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', padding: '4px 0', borderBottom: '1px solid var(--border-light)' }}>
                  <span style={{ fontWeight: 600 }}>{editor?.name?.split(' ')[0] || 'Unknown'}</span> · {timeAgo(h.timestamp)}
                  {(h.changes || []).map((c, i) => <div key={i} style={{ fontSize: '0.72rem', marginLeft: 8 }}>{c}</div>)}
                </div>;
              })}
            </div>
          )}
          {showHistory && history.length === 0 && <div style={{ fontSize: '0.78rem', color: 'var(--text-tertiary)', marginTop: 4 }}>No edit history</div>}
        </div>

        {/* Per-assignee ETA in hours */}
        {((t.assignees || [t.assignee]).includes(me.id) || canOverrideETA(me.id, t.createdBy)) && t.status !== 'done' && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>My ETA</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {(() => {
                const myETA = (t.assigneeETAs || {})[me.id];
                const maxETA = getMaxETA(t, me.id);
                const options = maxETA ? ETA_OPTIONS.filter(o => o.value <= maxETA) : ETA_OPTIONS;
                return <select className="form-input" style={{ width: 'auto', fontSize: '0.82rem' }} value={myETA || ''} onChange={async (e) => {
                  const hours = Number(e.target.value);
                  if (!hours) return;
                  const newETAs = { ...(t.assigneeETAs || {}), [me.id]: hours };
                  const updateData = { assigneeETAs: newETAs };
                  // Auto in-progress when setting ETA
                  if (isMultiAssignee && amAssignee && myAssigneeStatus === 'todo') {
                    updateData.assigneeStatuses = { ...t.assigneeStatuses, [me.id]: 'in-progress' };
                    updateData.status = 'in-progress';
                  } else if (!isMultiAssignee && t.status === 'todo') {
                    updateData.status = 'in-progress';
                  }
                  await updateTask(t.id, updateData);
                  await addTaskHistory(t.id, { editedBy: me.id, changes: [`ETA set to ${formatETA(hours)}`] });
                  toast('ETA updated — task In Progress');
                }}>
                  <option value="">Set ETA...</option>
                  {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>;
              })()}
              {(t.assigneeETAs || {})[me.id] && <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Current: {formatETA((t.assigneeETAs || {})[me.id])}</span>}
              {getMaxETA(t, me.id) && <span style={{ fontSize: '0.7rem', color: 'var(--orange)', fontWeight: 600 }}>Max: {formatETA(getMaxETA(t, me.id))}</span>}
            </div>
          </div>
        )}

        {/* Show all assignees' ETAs for visibility */}
        {isMultiAssignee && Object.keys(t.assigneeETAs || {}).length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Team ETAs</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {Object.entries(t.assigneeETAs || {}).map(([id, h]) => {
                const m = getMember(id);
                return m ? <span key={id} style={{ fontSize: '0.78rem', background: 'var(--bg-secondary)', padding: '2px 8px', borderRadius: 4 }}>{m.name.split(' ')[0]}: {formatETA(h)}</span> : null;
              })}
            </div>
          </div>
        )}

        {/* Reassign to additional people */}
        {canEdit && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Add Assignee</div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <select className="form-input" style={{ width: 'auto', fontSize: '0.82rem' }} defaultValue="" onChange={async (e) => {
                const newId = e.target.value;
                if (!newId) return;
                const current = t.assignees || [t.assignee];
                if (current.includes(newId)) { toast('Already assigned'); e.target.value = ''; return; }
                const updated = [...current, newId];
                const approval = needsApproval(me.id, newId);
                // Initialize or update assigneeStatuses when adding assignee
                const updateData = { assignees: updated };
                if (updated.length > 1) {
                  const existingStatuses = t.assigneeStatuses || {};
                  const newStatuses = { ...existingStatuses };
                  updated.forEach(aid => { if (!newStatuses[aid]) newStatuses[aid] = 'todo'; });
                  updateData.assigneeStatuses = newStatuses;
                  if (!t.owner) updateData.owner = t.createdBy;
                }
                if (approval) {
                  await updateTask(t.id, updateData);
                  await createApproval({ taskFirebaseId: t.id, taskId: t.taskId, requestedBy: me.id, assignees: [newId] });
                  toast('Added — waiting for approval');
                } else {
                  await updateTask(t.id, updateData);
                  toast(`${getMember(newId)?.name.split(' ')[0]} added to task`);
                }
                await addTaskHistory(t.id, { editedBy: me.id, changes: [`Added ${getMember(newId)?.name} to assignees`] });
                await addNotification(`${me.name.split(' ')[0]} added ${getMember(newId)?.name.split(' ')[0]} to "${t.title}"`, [newId, ...current, t.createdBy]);
                e.target.value = '';
              }}>
                <option value="">Add person...</option>
                {TEAM.filter(m => !(t.assignees || [t.assignee]).includes(m.id)).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* Status update + comment */}
        {canEdit && t.status !== 'pending-approval' && (
          <div style={{ marginTop: 18, borderTop: '1px solid var(--border-light)', paddingTop: 14 }}>
            <div className="form-group">
              <label>Add comment</label>
              <MentionInput value={comment} onChange={setComment} placeholder="Optional comment... type @ to tag someone" />
            </div>

            {/* Multi-assignee: show per-assignee controls */}
            {isMultiAssignee && amAssignee && t.status !== 'done' && (
              <div style={{ marginBottom: 10, padding: '8px 12px', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-sm)', fontSize: '0.82rem' }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Your status: <span className={`chip ${statusChip(myAssigneeStatus)}`} style={{ fontSize: '0.65rem' }}>{S_LABEL[myAssigneeStatus]}</span></div>
                {myAssigneeStatus !== 'done' && <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                  {amOwner ? 'As the owner, you finalize this task after all assignees are done.' : 'Mark "Done" when your part is complete. The owner will finalize.'}
                </div>}
              </div>
            )}

            {/* Owner finalize banner — when all assignees done */}
            {isMultiAssignee && amOwner && allAssigneesDone && t.status !== 'done' && (
              <div style={{ marginBottom: 10, padding: '10px 14px', background: 'var(--green-bg, #e8f5e9)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--green, #4caf50)' }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--green, #388e3c)', marginBottom: 4 }}>All assignees have completed their part</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 8 }}>As the owner, review and finalize this task.</div>
                <button className="btn btn-sm btn-primary" onClick={handleFinalize} disabled={saving} style={{ background: 'var(--green, #4caf50)' }}>
                  <span className="icon icon-sm"><IconCheck /></span> Mark Task Complete
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {isMultiAssignee && amAssignee ? (
                <select className="form-input" style={{ width: 'auto' }} value={status} onChange={e => setStatus(e.target.value)}>
                  <option value="todo">To Do</option>
                  <option value="in-progress">In Progress</option>
                  <option value="done">{amOwner ? 'Done' : 'Done (my part)'}</option>
                </select>
              ) : (
                <select className="form-input" style={{ width: 'auto' }} value={status} onChange={e => setStatus(e.target.value)}>
                  {STATUSES.map(s => <option key={s} value={s}>{S_LABEL[s]}</option>)}
                </select>
              )}
              <button className="btn btn-sm btn-primary" onClick={handleUpdate} disabled={saving}>
                {isMultiAssignee && amAssignee && status === 'done' && !amOwner ? 'Done from my end' : 'Update'}
              </button>
              {(isManager || t.createdBy === me.id) && <button className="btn btn-sm btn-secondary" onClick={() => { onClose(); onEdit(t); }}><span className="icon icon-sm"><IconEdit /></span>Edit</button>}
              {isManager && <button className="btn btn-sm btn-danger" onClick={handleDelete}><span className="icon icon-sm"><IconTrash /></span>Delete</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ===== CALENDAR =====
function CalendarPage({ attendance, meetings, nicknames, me, isManager, onAttModal, onMeetModal, toast }) {
  const [tab, setTab] = useState('att');
  const now = new Date();
  const [calY, setCalY] = useState(now.getFullYear());
  const [calM, setCalM] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(null);
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const daysH = ['S','M','T','W','T','F','S'];
  const firstDay = new Date(calY, calM, 1).getDay();
  const daysInMonth = new Date(calY, calM + 1, 0).getDate();
  const today = todayStr();

  // Get attendance for a specific date
  const getDateAttendance = (ds) => {
    const auto = getAutoStatus(ds);
    if (auto) return TEAM.map(m => ({ m, status: auto.status, label: auto.label }));
    return TEAM.map(m => {
      const s = attendance[`${m.id}_${ds}`];
      return { m, status: s || null, label: s === 'wfo' ? 'Office' : s === 'wfh' ? 'WFH' : s === 'leave' ? 'Leave' : 'Not updated' };
    });
  };

  return (
    <div>
      <div className="section-head"><span className="section-title">Calendar</span></div>
      <div className="tabs">
        <button className={`tab${tab === 'att' ? ' active' : ''}`} onClick={() => setTab('att')}>Attendance</button>
        <button className={`tab${tab === 'meet' ? ' active' : ''}`} onClick={() => setTab('meet')}>Meetings</button>
      </div>
      {tab === 'att' && (
        <>
          <div className="cal-nav">
            <button className="btn-icon" onClick={() => { if (calM === 0) { setCalM(11); setCalY(calY - 1); } else setCalM(calM - 1); setSelectedDate(null); }}><span className="icon icon-sm"><IconChevronLeft /></span></button>
            <span className="cal-month-label">{months[calM]} {calY}</span>
            <button className="btn-icon" onClick={() => { if (calM === 11) { setCalM(0); setCalY(calY + 1); } else setCalM(calM + 1); setSelectedDate(null); }}><span className="icon icon-sm"><IconChevronRight /></span></button>
          </div>

          {/* Date detail panel — shows when a date is clicked */}
          {selectedDate && (() => {
            const dateAtt = getDateAttendance(selectedDate);
            const auto = getAutoStatus(selectedDate);
            const wfo = dateAtt.filter(d => d.status === 'wfo');
            const wfh = dateAtt.filter(d => d.status === 'wfh');
            const leave = dateAtt.filter(d => d.status === 'leave' || d.status === 'holiday' || d.status === 'off');
            const notUpdated = dateAtt.filter(d => !d.status);
            const dateLabel = new Date(selectedDate + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
            return (
              <div className="card" style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{dateLabel}</div>
                  <button className="btn-icon" onClick={() => setSelectedDate(null)}><span className="icon icon-sm"><IconX /></span></button>
                </div>
                {auto && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 8 }}>{auto.label} — all team</div>}
                {!auto && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {wfo.length > 0 && <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--green)', textTransform: 'uppercase', marginBottom: 4 }}>In Office ({wfo.length})</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{wfo.map(({ m }) => (
                        <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.82rem' }}>
                          <span className="avatar" style={{ background: m.color, width: 22, height: 22, fontSize: '0.55rem' }}>{m.short}</span>{m.name.split(' ')[0]}
                        </div>
                      ))}</div>
                    </div>}
                    {wfh.length > 0 && <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--accent)', textTransform: 'uppercase', marginBottom: 4 }}>Work From Home ({wfh.length})</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{wfh.map(({ m }) => (
                        <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.82rem' }}>
                          <span className="avatar" style={{ background: m.color, width: 22, height: 22, fontSize: '0.55rem' }}>{m.short}</span>{m.name.split(' ')[0]}
                        </div>
                      ))}</div>
                    </div>}
                    {leave.length > 0 && <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--red)', textTransform: 'uppercase', marginBottom: 4 }}>On Leave ({leave.length})</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{leave.map(({ m }) => (
                        <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.82rem' }}>
                          <span className="avatar" style={{ background: m.color, width: 22, height: 22, fontSize: '0.55rem' }}>{m.short}</span>{m.name.split(' ')[0]}
                        </div>
                      ))}</div>
                    </div>}
                    {notUpdated.length > 0 && <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 4 }}>Not Updated ({notUpdated.length})</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{notUpdated.map(({ m }) => (
                        <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.82rem', color: 'var(--text-tertiary)' }}>
                          <span className="avatar" style={{ background: m.color, width: 22, height: 22, fontSize: '0.55rem', opacity: 0.5 }}>{m.short}</span>{m.name.split(' ')[0]}
                        </div>
                      ))}</div>
                    </div>}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Today summary */}
          {!selectedDate && <>
            <div className="section-title-sm" style={{ marginBottom: 8 }}>Today</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {TEAM.map(m => {
                const auto = getAutoStatus(today);
                const manual = attendance[`${m.id}_${today}`];
                const s = auto ? auto.status : manual;
                const lbl = auto ? auto.label : (s === 'wfo' ? 'Office' : s === 'wfh' ? 'WFH' : s === 'leave' ? 'Leave' : '-');
                const cls = s === 'wfo' ? 'chip-green' : (s === 'wfh' ? 'chip-blue' : (s === 'leave' || s === 'off' || s === 'holiday') ? 'chip-red' : 'chip-blue');
                return (
                  <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: 16, fontSize: '0.78rem' }}>
                    <span className="avatar" style={{ background: m.color, width: 20, height: 20, fontSize: '0.5rem' }}>{m.short}</span>
                    {m.name.split(' ')[0]} <span className={`chip ${cls}`} style={{ fontSize: '0.65rem' }}>{lbl}</span>
                  </div>
                );
              })}
            </div>
          </>}

          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius)', padding: 8, overflowX: 'auto' }}>
            <div className="cal-grid">
              {daysH.map((d, i) => <div className="cal-hdr" key={i}>{d}</div>)}
              {Array.from({ length: firstDay }).map((_, i) => <div className="cal-cell empty" key={`e${i}`} />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const d = i + 1;
                const ds = `${calY}-${String(calM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                const isT = ds === today;
                const isSel = ds === selectedDate;
                const auto = getAutoStatus(ds);
                return (
                  <div className={`cal-cell${isT ? ' today' : ''}${auto?.status === 'holiday' ? ' cal-holiday' : ''}${isSel ? ' cal-selected' : ''}`} key={d}
                    onClick={() => setSelectedDate(ds === selectedDate ? null : ds)} style={{ cursor: 'pointer' }}>
                    <div className="cal-num">{d}</div>
                    {auto?.status === 'holiday' && <span className="cal-tag leave" style={{ fontSize: '0.48rem' }}>{auto.label}</span>}
                    {auto?.status === 'wfh' && <span className="cal-tag wfh" style={{ fontSize: '0.48rem' }}>WFH</span>}
                    {!auto && (() => {
                      const people = TEAM.map(m => ({ m, s: attendance[`${m.id}_${ds}`] })).filter(p => p.s);
                      return people.length > 0 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 1, marginTop: 1 }}>
                        {people.map(({ m, s }) => (
                          <span key={m.id} title={`${m.name} - ${s === 'wfo' ? 'Office' : s === 'wfh' ? 'WFH' : 'Leave'}`} style={{
                            width: 16, height: 16, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '0.38rem', fontWeight: 700, color: '#fff', cursor: 'pointer',
                            background: s === 'wfo' ? 'var(--green)' : s === 'wfh' ? 'var(--accent)' : 'var(--red)',
                          }}>{m.short}</span>
                        ))}
                      </div>;
                    })()}
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button className="btn btn-sm btn-primary" onClick={onAttModal}><span className="icon icon-sm"><IconCalendar /></span> Update My Status</button>
          </div>
        </>
      )}
      {tab === 'meet' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}><button className="btn btn-sm btn-primary" onClick={onMeetModal}><span className="icon icon-sm"><IconPlus /></span> Add Meeting</button></div>
          {meetings.length === 0 ? <div className="empty"><span className="icon icon-xl" style={{ color: 'var(--text-tertiary)' }}><IconVideo /></span><p>No meetings scheduled</p></div>
            : meetings.map(m => {
              const atts = (m.attendees || []).map(id => getMember(id)).filter(Boolean);
              const dt = new Date(m.date);
              return (
                <div className="meeting-card" key={m.id}>
                  <div className="meeting-title">{m.title}</div>
                  <div className="meeting-meta"><span className="icon icon-sm"><IconClock /></span>{dt.toLocaleDateString()} at {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                  {m.link && <div style={{ marginTop: 6 }}><a href={m.link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontSize: '0.82rem', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}><span className="icon icon-sm"><IconVideo /></span> Join</a></div>}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>{atts.map(u => <span className="chip chip-blue" key={u.id} style={{ fontSize: '0.68rem' }}>{u.short}</span>)}</div>
                  {isManager && <button className="btn btn-sm btn-danger" style={{ marginTop: 8 }} onClick={() => { deleteMeeting(m.id); toast('Deleted'); }}>Delete</button>}
                </div>
              );
            })}
        </>
      )}
    </div>
  );
}

// ===== ORG CHART =====
function OrgChart({ manager, members, attendance, today, selected, onSelect, nicknames }) {
  const n = members.length;
  return (
    <div className="org-chart">
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div className={`org-card mgr-card${selected === manager.id ? ' active' : ''}`} onClick={() => onSelect(manager.id)}>
          <span className="avatar avatar-lg" style={{ background: manager.color }}>{manager.short}</span>
          <div className="node-name">{manager.name.split(' ')[0]}</div>
        </div>
      </div>
      <svg className="org-chart-svg" viewBox={`0 0 ${n * 100} 60`} preserveAspectRatio="none" style={{ height: 48 }}>
        <line x1={n * 50} y1="0" x2={n * 50} y2="25" stroke="var(--border)" strokeWidth="2" />
        <line x1="50" y1="25" x2={n * 100 - 50} y2="25" stroke="var(--border)" strokeWidth="2" />
        {members.map((_, i) => <line key={i} x1={i * 100 + 50} y1="25" x2={i * 100 + 50} y2="60" stroke="var(--border)" strokeWidth="2" />)}
      </svg>
      <div className="org-members-grid">
        {members.map(m => {
          const auto = getAutoStatus(today);
          const manual = attendance[`${m.id}_${today}`];
          const s = auto ? auto.label : (manual === 'wfo' ? 'Office' : manual === 'wfh' ? 'WFH' : manual === 'leave' ? 'Leave' : '-');
          return (
            <div className={`org-card${selected === m.id ? ' active' : ''}`} key={m.id} onClick={() => onSelect(m.id)}>
              <span className="avatar" style={{ background: m.color }}>{m.short}</span>
              <div className="node-name">{m.name.split(' ')[0]}</div>
              <div className="node-status">{s}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===== TEAM PAGE =====
function TeamPage({ tasks, attendance, nicknames, approvals, me, isManager, isSenior, onOpenDetail, toast }) {
  const [selected, setSelected] = useState(null);
  const manager = getManager();
  const members = getMembers();
  const today = todayStr();

  return (
    <div>
      <div className="section-head"><span className="section-title">Team</span></div>
      <OrgChart manager={manager} members={members} attendance={attendance} today={today} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} nicknames={nicknames} />
      {selected && (() => {
        const m = TEAM.find(t => t.id === selected);
        if (!m) return null;
        const myTasks = tasks.filter(t => (t.assignees || [t.assignee]).includes(m.id));
        const done = myTasks.filter(t => t.status === 'done').length;
        const active = myTasks.filter(t => t.status !== 'done').length;
        const overdue = myTasks.filter(t => t.deadline && t.deadline < today && t.status !== 'done').length;
        const att = attendance[`${m.id}_${today}`];
        const auto = getAutoStatus(today);
        return (
          <div className="card" style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14, flexWrap: 'wrap' }}>
              <span className="avatar avatar-xl" style={{ background: m.color }}>{m.short}</span>
              <div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700 }}>{m.name}{nicknames[m.id] ? <span style={{ fontSize: '0.82rem', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: 6 }}>"{nicknames[m.id]}"</span> : ''}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{m.email}</div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                  Today: {auto ? auto.label : (att === 'wfo' ? <><span className="icon icon-sm"><IconBuilding /></span> Office</> : att === 'wfh' ? <><span className="icon icon-sm"><IconHome /></span> WFH</> : att === 'leave' ? <><span className="icon icon-sm"><IconSun /></span> Leave</> : 'Not updated')}
                </div>
              </div>
            </div>
            <div className="stat-grid" style={{ marginBottom: 14 }}>
              <div className="stat"><div className="stat-num" style={{ color: 'var(--accent)' }}>{active}</div><div className="stat-label">Active</div></div>
              <div className="stat"><div className="stat-num" style={{ color: 'var(--green)' }}>{done}</div><div className="stat-label">Done</div></div>
              <div className="stat"><div className="stat-num" style={{ color: 'var(--red)' }}>{overdue}</div><div className="stat-label">Overdue</div></div>
            </div>
            <div className="section-title-sm" style={{ marginBottom: 8 }}>Current Tasks</div>
            {myTasks.filter(t => t.status !== 'done').length > 0
              ? myTasks.filter(t => t.status !== 'done').map(t => <TaskCard key={t.id} task={t} nicknames={nicknames} onClick={() => onOpenDetail(t)} />)
              : <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 16, fontSize: '0.85rem' }}>No active tasks</div>}
          </div>
        );
      })()}
    </div>
  );
}

// ===== EMOJI PICKER =====
const EMOJI_LIST = ['😀','😂','😍','🤔','👍','👏','🎉','🔥','💯','✅','❌','⚡','🚀','💪','❤️','😎','🤝','📌','🎯','👀','⏰','📝','🙏','😅','🫡','💀','🥳','😤','🤷','👋'];
function EmojiButton({ onSelect }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button type="button" onClick={(e) => { e.stopPropagation(); setOpen(!open); }} style={{
        width: 36, height: 36, borderRadius: '50%', border: '1px solid var(--border)', background: 'var(--bg-card)',
        cursor: 'pointer', fontSize: '1.1rem', display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>😀</button>
      {open && (
        <div style={{
          position: 'absolute', bottom: '100%', left: 0, background: 'var(--bg-card)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', boxShadow: 'var(--shadow-lg)', padding: 8, display: 'grid',
          gridTemplateColumns: 'repeat(6, 1fr)', gap: 4, width: 220, zIndex: 10, marginBottom: 4,
        }}>
          {EMOJI_LIST.map(e => (
            <button key={e} type="button" onClick={() => { onSelect(e); setOpen(false); }} style={{
              border: 'none', background: 'none', fontSize: '1.2rem', cursor: 'pointer', padding: 4,
              borderRadius: 6, transition: 'background 0.1s',
            }} onMouseOver={ev => ev.currentTarget.style.background = 'var(--bg-hover)'} onMouseOut={ev => ev.currentTarget.style.background = 'none'}>{e}</button>
          ))}
        </div>
      )}
    </div>
  );
}

// ===== CHAT PAGE =====
function ChatPage({ messages, me, nicknames, toast }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    await sendChatMessage({ text: text.trim(), userId: me.id, userName: me.name });
    setText('');
    setSending(false);
  };

  // Show messages oldest first
  const sorted = [...messages].reverse();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)' }}>
      <div className="section-head"><span className="section-title">Team Chat</span></div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 0 8px', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {sorted.length === 0 && <div className="empty" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div><span className="icon icon-xl" style={{ color: 'var(--text-tertiary)' }}><IconMessage /></span><p>No messages yet. Say hi!</p></div></div>}
        {sorted.map(msg => {
          const isMe = msg.userId === me.id;
          const author = getMember(msg.userId);
          return (
            <div key={msg.id} style={{ display: 'flex', gap: 8, flexDirection: isMe ? 'row-reverse' : 'row', alignItems: 'flex-end' }}>
              {!isMe && <span className="avatar" title={author?.name} style={{ background: author?.color || '#999', width: 28, height: 28, fontSize: '0.65rem', flexShrink: 0 }}>{author?.short || '?'}</span>}
              <div style={{
                maxWidth: '70%', padding: '8px 12px', borderRadius: isMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                background: isMe ? 'var(--accent)' : 'var(--bg-card)', color: isMe ? '#fff' : 'var(--text)',
                border: isMe ? 'none' : '1px solid var(--border-light)', boxShadow: 'var(--shadow-sm)',
              }}>
                {!isMe && <div style={{ fontSize: '0.7rem', fontWeight: 600, marginBottom: 2, color: isMe ? 'rgba(255,255,255,0.8)' : author?.color }}>{getDisplayName(author, nicknames)}</div>}
                <div style={{ fontSize: '0.88rem', wordBreak: 'break-word' }}>{msg.text}</div>
                <div style={{ fontSize: '0.62rem', marginTop: 3, opacity: 0.6, textAlign: 'right' }}>{timeAgo(msg.timestamp)}</div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <form onSubmit={handleSend} style={{ display: 'flex', gap: 6, padding: '8px 0', borderTop: '1px solid var(--border-light)', background: 'var(--bg)', alignItems: 'flex-end' }}>
        <EmojiButton onSelect={(emoji) => setText(prev => prev + emoji)} />
        <div style={{ flex: 1 }}>
          <MentionInput value={text} onChange={setText} placeholder="Type a message... @ to tag" inputStyle="chat" />
        </div>
        <button type="submit" disabled={sending || !text.trim()} className="btn btn-primary" style={{ borderRadius: 20, padding: '10px 16px' }}>
          Send
        </button>
      </form>
    </div>
  );
}

// ===== MODALS =====
function MeetingModal({ onClose, toast }) {
  const [title, setTitle] = useState(''); const [date, setDate] = useState(''); const [link, setLink] = useState(''); const [attendees, setAttendees] = useState([]); const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => { e.preventDefault(); setSaving(true); await addMeeting({ title, date, link, attendees }); await addNotification(`New meeting: "${title}"`, attendees); toast('Meeting added'); setSaving(false); onClose(); };
  return <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}><div className="modal"><div className="modal-title">Add Meeting</div><form onSubmit={handleSubmit}><div className="form-group"><label>Title</label><input className="form-input" value={title} onChange={e => setTitle(e.target.value)} required /></div><div className="form-group"><label>Date & Time</label><input className="form-input" type="datetime-local" value={date} onChange={e => setDate(e.target.value)} required /></div><div className="form-group"><label>Meeting Link</label><input className="form-input" type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://meet.google.com/..." /></div><div className="form-group"><label>Attendees</label><select className="form-input" multiple style={{ minHeight: 90 }} value={attendees} onChange={e => setAttendees(Array.from(e.target.selectedOptions, o => o.value))}>{TEAM.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div><div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div></form></div></div>;
}

function AttendanceModal({ me, onClose, toast }) {
  const [date, setDate] = useState(todayStr()); const [status, setStatus] = useState('wfo'); const [saving, setSaving] = useState(false);
  const labels = { wfo: 'Work From Office', wfh: 'Work From Home', leave: 'On Leave' };
  const auto = getAutoStatus(date);
  const handleSubmit = async (e) => { e.preventDefault(); if (auto) { toast(`${date} is automatically ${auto.label}`); onClose(); return; } setSaving(true); await setAttendance(me.id, date, status); await addNotification(`${me.name.split(' ')[0]} → ${labels[status]} (${date})`, []); toast(`Status: ${labels[status]}`); setSaving(false); onClose(); };
  return <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}><div className="modal"><div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span className="icon"><IconCalendar /></span> Update Status</div>{auto && <div style={{ padding: '8px 12px', background: 'var(--accent-bg)', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', marginBottom: 12 }}>{date} is {auto.label} — no update needed</div>}<form onSubmit={handleSubmit}><div className="form-group"><label>Date</label><input className="form-input" type="date" value={date} onChange={e => setDate(e.target.value)} required /></div>{!auto && <div className="form-group"><label>Status</label><select className="form-input" value={status} onChange={e => setStatus(e.target.value)}><option value="wfo">Work From Office</option><option value="wfh">Work From Home</option><option value="leave">On Leave</option></select></div>}<div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Updating...' : 'Update'}</button></div></form></div></div>;
}

function PasswordModal({ onClose, toast }) {
  const { changePassword } = useAuth(); const [newPw, setNewPw] = useState(''); const [confirmPw, setConfirmPw] = useState(''); const [error, setError] = useState(''); const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => { e.preventDefault(); if (newPw !== confirmPw) { setError('Passwords do not match'); return; } if (newPw.length < 6) { setError('Min 6 characters'); return; } setSaving(true); try { await changePassword(newPw); toast('Password changed'); onClose(); } catch (err) { setError(err.message || 'Error'); } setSaving(false); };
  return <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}><div className="modal"><div className="modal-title">Change Password</div><form onSubmit={handleSubmit}><div className="form-group"><label>New Password</label><input className="form-input" type="password" value={newPw} onChange={e => setNewPw(e.target.value)} required minLength={6} /></div><div className="form-group"><label>Confirm</label><input className="form-input" type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} required /></div>{error && <div className="login-error">{error}</div>}<div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Changing...' : 'Change'}</button></div></form></div></div>;
}

function WhatsAppModal({ settings, onClose, toast }) {
  const [link, setLink] = useState(settings.whatsappLink || ''); const [saving, setSaving] = useState(false);
  const handleSubmit = async (e) => { e.preventDefault(); setSaving(true); await updateSettings({ whatsappLink: link }); toast('WhatsApp link saved'); setSaving(false); onClose(); };
  return <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}><div className="modal"><div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span className="icon" style={{ color: 'var(--green)' }}><IconWhatsApp /></span> WhatsApp Group</div><form onSubmit={handleSubmit}><div className="form-group"><label>Group Link</label><input className="form-input" type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://chat.whatsapp.com/..." required /></div><div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div></form></div></div>;
}

function NicknameModal({ me, isManager, nicknames, onClose, toast }) {
  const [target, setTarget] = useState(me.id);
  const [nn, setNn] = useState(nicknames[me.id] || '');
  const [saving, setSaving] = useState(false);
  useEffect(() => { setNn(nicknames[target] || ''); }, [target, nicknames]);
  const handleSubmit = async (e) => { e.preventDefault(); setSaving(true); await setNickname(target, nn); toast('Nickname saved'); setSaving(false); onClose(); };
  return <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}><div className="modal"><div className="modal-title">Set Nickname</div><form onSubmit={handleSubmit}>{isManager && <div className="form-group"><label>For</label><select className="form-input" value={target} onChange={e => setTarget(e.target.value)}>{TEAM.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>}{!isManager && <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 12 }}>Set your own nickname</div>}<div className="form-group"><label>Nickname</label><input className="form-input" value={nn} onChange={e => setNn(e.target.value)} placeholder="e.g. Indra the Tiger" maxLength={30} /></div><div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div></form></div></div>;
}

function ExportModal({ tasks, me, isManager, nicknames, onClose, toast }) {
  const now = new Date(); const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`); const [forMember, setForMember] = useState(isManager ? '' : me.id);
  const handleExport = () => {
    const [y, m] = month.split('-').map(Number); const start = new Date(y, m - 1, 1); const end = new Date(y, m, 0, 23, 59, 59);
    let filtered = tasks.filter(t => { const c = t.created?.toDate ? t.created.toDate() : new Date(t.created || 0); const u = t.updatedAt?.toDate ? t.updatedAt.toDate() : new Date(t.updatedAt || 0); return c <= end && (u >= start || c >= start); });
    if (forMember) filtered = filtered.filter(t => (t.assignees || [t.assignee]).includes(forMember) || t.createdBy === forMember);
    if (!filtered.length) { toast('No tasks found'); return; }
    const headers = ['Task ID','Title','Description','Assigned To','Owner','Created By','Status','Priority','Deadline','ETAs','Created','Updated','Link'];
    const rows = filtered.map(t => {
      const a = (t.assignees || [t.assignee]).map(id => getMember(id)).filter(Boolean).map(m => m.name).join('; ');
      const cr = getMember(t.createdBy)?.name || '';
      const ow = t.owner ? (getMember(t.owner)?.name || '') : cr;
      const etas = t.assigneeETAs ? Object.entries(t.assigneeETAs).map(([id, h]) => `${getMember(id)?.name?.split(' ')[0] || id}: ${formatETA(h)}`).join('; ') : (t.eta || t.expectedTime || '');
      return [t.taskId||'',t.title||'',(t.desc||'').replace(/[\n,]/g,' '),a,ow,cr,S_LABEL[t.status]||'',t.priority||'',t.deadline||'',etas,t.created?.toDate?t.created.toDate().toLocaleDateString():'',t.updatedAt?.toDate?t.updatedAt.toDate().toLocaleDateString():'',t.link||''].map(v=>`"${String(v).replace(/"/g,'""')}"`).join(',');
    });
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    const mn = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1] + '-' + y;
    a.download = `SEO-Squad-${forMember ? getMember(forMember)?.name.split(' ')[0] : 'All'}-${mn}.csv`; a.click();
    toast('Report exported'); onClose();
  };
  return <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}><div className="modal"><div className="modal-title"><span className="icon" style={{ marginRight: 6 }}><IconDownload /></span>Export Report</div><div className="form-group"><label>Month</label><input className="form-input" type="month" value={month} onChange={e => setMonth(e.target.value)} /></div><div className="form-group"><label>For</label><select className="form-input" value={forMember} onChange={e => setForMember(e.target.value)} disabled={!isManager}>{isManager && <option value="">All Team</option>}{(isManager ? TEAM : [me]).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select>{!isManager && <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: 4 }}>You can export your own tasks</div>}</div><div className="modal-actions"><button className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" onClick={handleExport}><span className="icon icon-sm"><IconDownload /></span>Download CSV</button></div></div></div>;
}
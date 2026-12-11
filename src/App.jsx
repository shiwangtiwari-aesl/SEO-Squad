import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import TEAM, { getMember, getMemberByEmail, getManager, getMembers } from './team';
import {
  subscribeTasks, addTask, updateTask, deleteTask,
  subscribeMeetings, addMeeting, deleteMeeting,
  subscribeAttendance, setAttendance,
  subscribeNotifications, addNotification, markNotifsRead,
  subscribeSettings, updateSettings,
} from './db';
import {
  IconDashboard, IconTasks, IconCalendar, IconUsers, IconBell, IconPlus,
  IconSearch, IconX, IconCheck, IconClock, IconLink, IconMail, IconPaperclip,
  IconEdit, IconTrash, IconAlert, IconChevronLeft, IconChevronRight,
  IconList, IconGrid, IconLogout, IconVideo, IconActivity, IconHome,
  IconBuilding, IconSun, IconExternal, IconKey, IconTarget, IconWhatsApp,
} from './Icons';

// Download icon
const IconDownload = (p) => <svg viewBox="0 0 24 24" {...p}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><polyline points="7 10 12 15 17 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><line x1="12" y1="15" x2="12" y2="3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>;

const S_LABEL = { todo: 'To Do', 'in-progress': 'In Progress', review: 'In Review', done: 'Done' };
const STATUSES = ['todo', 'in-progress', 'review', 'done'];

function statusChip(s) {
  return s === 'done' ? 'chip-green' : s === 'in-progress' ? 'chip-orange' : s === 'review' ? 'chip-blue' : 'chip-blue';
}

function timeAgo(ts) {
  if (!ts) return '';
  let d;
  if (ts.toDate) d = ts.toDate();
  else if (typeof ts === 'string') d = new Date(ts);
  else d = ts;
  const now = new Date();
  const diff = Math.floor((now - d) / 864e5);
  if (diff === 0) return 'today';
  if (diff === 1) return 'yesterday';
  if (diff < 7) return diff + 'd ago';
  if (diff < 30) return Math.floor(diff / 7) + 'w ago';
  return d.toLocaleDateString();
}

function todayStr() { return new Date().toISOString().split('T')[0]; }

function toDateStr(ts) {
  if (!ts) return '';
  if (ts.toDate) return ts.toDate().toISOString().split('T')[0];
  if (typeof ts === 'string') return ts;
  return '';
}

// ===== TOAST =====
let toastId = 0;
function ToastContainer({ toasts, setToasts }) {
  return (
    <div className="toast-wrap">
      {toasts.map(t => (
        <div className="toast" key={t.id}>
          <span className="icon icon-sm" style={{ color: 'var(--green)' }}><IconCheck /></span>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const { teamMember, logout } = useAuth();
  const [page, setPage] = useState('dash');
  const [tasks, setTasks] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [attendance, setAtt] = useState({});
  const [notifications, setNotifs] = useState([]);
  const [settings, setSettings] = useState({});
  const [toasts, setToasts] = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Modals
  const [taskModal, setTaskModal] = useState(null); // null | {} | task
  const [detailModal, setDetailModal] = useState(null);
  const [meetModal, setMeetModal] = useState(false);
  const [attModal, setAttModal] = useState(false);
  const [pwModal, setPwModal] = useState(false);
  const [waModal, setWaModal] = useState(false);
  const [exportModal, setExportModal] = useState(false);

  const me = teamMember;
  const isManager = me?.isManager;

  const toast = useCallback((msg) => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, msg }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  // Subscribe to Firestore
  useEffect(() => {
    const unsubs = [
      subscribeTasks(setTasks),
      subscribeMeetings(setMeetings),
      subscribeAttendance(setAtt),
      subscribeNotifications(setNotifs),
      subscribeSettings(setSettings),
    ];
    return () => unsubs.forEach(u => u());
  }, []);

  // Close menus on outside click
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

  const unreadCount = notifications.filter(n => !n.read).length;

  const navItems = [
    { id: 'dash', icon: <IconDashboard />, label: 'Dashboard' },
    { id: 'tasks', icon: <IconTasks />, label: 'Tasks' },
    { id: 'cal', icon: <IconCalendar />, label: 'Calendar' },
    { id: 'team', icon: <IconUsers />, label: 'Team' },
  ];

  return (
    <div className="app-layout">
      {/* Sidebar for mobile */}
      <div className={`sidebar-overlay${sidebarOpen ? ' open' : ''}`} onClick={() => setSidebarOpen(false)} />
      <div className={`sidebar${sidebarOpen ? ' open' : ''}`}>
        <div className="sidebar-header">
          <span className="icon"><IconTarget /></span> SEO Squad
        </div>
        {navItems.map(n => (
          <button key={n.id} className={`sidebar-item${page === n.id ? ' active' : ''}`} onClick={() => { setPage(n.id); setSidebarOpen(false); }}>
            <span className="icon">{n.icon}</span>{n.label}
          </button>
        ))}
      </div>

      {/* Top bar */}
      <div className="top-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="hamburger-btn" onClick={() => setSidebarOpen(true)} aria-label="Menu">
            <svg viewBox="0 0 24 24"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <div className="brand">
            <span className="icon" style={{ color: 'var(--accent)' }}><IconTarget /></span>
            SEO Squad
          </div>
        </div>
        <div className="top-right">
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button className="icon-btn" onClick={(e) => { e.stopPropagation(); setShowNotifs(!showNotifs); if (!showNotifs) markNotifsRead(); }}>
              <span className="icon icon-sm"><IconBell /></span>
              {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
            </button>
            {showNotifs && (
              <div className="notif-panel">
                <div style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span className="icon icon-sm"><IconBell /></span> Notifications
                </div>
                {notifications.length === 0
                  ? <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 20, fontSize: '0.85rem' }}>No notifications</div>
                  : notifications.slice(0, 20).map(n => (
                    <div className="notif-item" key={n.id} style={{ fontWeight: n.read ? 400 : 600 }}>
                      {n.text}
                      <div className="notif-time">{timeAgo(n.createdAt)}</div>
                    </div>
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
                <div className="user-menu-header">
                  {me.name}
                  <div style={{ fontWeight: 400, color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{me.email}</div>
                </div>
                <button className="user-menu-item" onClick={() => { setShowUserMenu(false); setPwModal(true); }}>
                  <span className="icon icon-sm"><IconKey /></span> Change Password
                </button>
                <button className="user-menu-item danger" onClick={() => { logout(); }}>
                  <span className="icon icon-sm"><IconLogout /></span> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className="main-content">
        {page === 'dash' && <DashboardPage tasks={tasks} meetings={meetings} attendance={attendance} settings={settings} me={me} isManager={isManager} onOpenDetail={setDetailModal} toast={toast} onWaModal={() => setWaModal(true)} />}
        {page === 'tasks' && <TasksPage tasks={tasks} me={me} isManager={isManager} onOpenDetail={setDetailModal} onNewTask={() => setTaskModal({})} onExport={() => setExportModal(true)} toast={toast} />}
        {page === 'cal' && <CalendarPage attendance={attendance} meetings={meetings} me={me} isManager={isManager} onAttModal={() => setAttModal(true)} onMeetModal={() => setMeetModal(true)} toast={toast} />}
        {page === 'team' && <TeamPage tasks={tasks} attendance={attendance} me={me} isManager={isManager} onOpenDetail={setDetailModal} />}
      </div>

      {/* Bottom nav */}
      <nav className="bottom-nav">
        {navItems.map(n => (
          <button key={n.id} className={`nav-item${page === n.id ? ' active' : ''}`} onClick={() => setPage(n.id)}>
            <span className="icon">{n.icon}</span>{n.label}
          </button>
        ))}
      </nav>

      {/* Modals */}
      {taskModal !== null && <TaskModal task={taskModal} onClose={() => setTaskModal(null)} toast={toast} me={me} />}
      {detailModal && <DetailModal task={detailModal} onClose={() => setDetailModal(null)} onEdit={(t) => { setDetailModal(null); setTaskModal(t); }} me={me} isManager={isManager} toast={toast} />}
      {meetModal && <MeetingModal onClose={() => setMeetModal(false)} toast={toast} />}
      {attModal && <AttendanceModal me={me} onClose={() => setAttModal(false)} toast={toast} />}
      {pwModal && <PasswordModal onClose={() => setPwModal(false)} toast={toast} />}
      {waModal && <WhatsAppModal settings={settings} onClose={() => setWaModal(false)} toast={toast} />}
      {exportModal && <ExportModal tasks={tasks} me={me} isManager={isManager} onClose={() => setExportModal(false)} toast={toast} />}

      <ToastContainer toasts={toasts} />
    </div>
  );
}

// ===== DASHBOARD =====
function DashboardPage({ tasks, attendance, settings, me, isManager, onOpenDetail, toast, onWaModal }) {
  const myTasks = isManager ? tasks : tasks.filter(t => t.assignee === me.id || t.createdBy === me.id);
  const counts = { todo: 0, 'in-progress': 0, review: 0, done: 0 };
  myTasks.forEach(t => { if (counts[t.status] !== undefined) counts[t.status]++; });
  const today = todayStr();
  const overdue = myTasks.filter(t => t.deadline && t.deadline < today && t.status !== 'done');
  const recent = [...tasks].sort((a, b) => {
    const aT = a.updatedAt?.toDate?.() || new Date(0);
    const bT = b.updatedAt?.toDate?.() || new Date(0);
    return bT - aT;
  }).slice(0, 6);
  const waLink = settings.whatsappLink;

  return (
    <div>
      <div className="wa-bar" onClick={waLink ? () => window.open(waLink, '_blank') : onWaModal}>
        <span className="icon" style={{ color: 'var(--green)' }}><IconWhatsApp /></span>
        <span>{waLink ? 'Open Team WhatsApp Group' : 'Set WhatsApp Group Link'}</span>
        {waLink && <span className="icon icon-sm"><IconExternal /></span>}
      </div>

      <div className="section-head"><span className="section-title">Dashboard</span></div>
      <div className="stat-grid">
        <div className="stat"><div className="stat-num" style={{ color: 'var(--accent)' }}>{counts.todo}</div><div className="stat-label">To Do</div></div>
        <div className="stat"><div className="stat-num" style={{ color: 'var(--orange)' }}>{counts['in-progress']}</div><div className="stat-label">In Progress</div></div>
        <div className="stat"><div className="stat-num" style={{ color: 'var(--purple)' }}>{counts.review}</div><div className="stat-label">In Review</div></div>
        <div className="stat"><div className="stat-num" style={{ color: 'var(--green)' }}>{counts.done}</div><div className="stat-label">Done</div></div>
      </div>

      {overdue.length > 0 && (
        <>
          <div className="section-title-sm" style={{ color: 'var(--red)' }}>
            <span className="icon icon-sm"><IconAlert /></span> Overdue
          </div>
          {overdue.map(t => <TaskCard key={t.id} task={t} onClick={() => onOpenDetail(t)} />)}
        </>
      )}

      <div className="section-title-sm" style={{ marginTop: overdue.length ? 18 : 0 }}>
        <span className="icon icon-sm" style={{ color: 'var(--accent)' }}><IconActivity /></span> Recent Activity
      </div>
      {recent.map(t => {
        const u = getMember(t.assignee);
        return (
          <div className="card" key={t.id} style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }} onClick={() => onOpenDetail(t)}>
            <span className="avatar" style={{ background: u?.color || '#999' }}>{u?.short || '?'}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.title}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                {u?.name.split(' ')[0] || 'Unknown'} &middot; Updated {timeAgo(t.updatedAt)}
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
function TaskCard({ task: t, onClick }) {
  const u = getMember(t.assignee);
  const today = todayStr();
  const over = t.deadline && t.deadline < today && t.status !== 'done';
  return (
    <div className="task-card" onClick={onClick}>
      <div className="task-top">
        <span className={`priority-dot p-${t.priority}`} />
        <span className={`chip ${statusChip(t.status)}`}>{S_LABEL[t.status]}</span>
        {over && <span className="chip chip-red">Overdue</span>}
        {t.isExternal && <span className="chip chip-orange">External</span>}
      </div>
      <div className="task-title">{t.title}</div>
      {t.desc && <div className="task-desc">{t.desc}</div>}
      <div className="task-meta">
        <span className="task-meta-item">
          <span className="avatar" style={{ background: u?.color || '#999', width: 18, height: 18, fontSize: '0.5rem' }}>{u?.short || '?'}</span>
          {u?.name.split(' ')[0] || 'Unknown'}
        </span>
        {t.deadline && <span className="task-meta-item"><span className="icon icon-sm"><IconCalendar /></span>{t.deadline}</span>}
        {t.expectedTime && <span className="task-meta-item"><span className="icon icon-sm"><IconClock /></span>{t.expectedTime}</span>}
        {(t.attachments || []).length > 0 && <span className="task-meta-item"><span className="icon icon-sm"><IconPaperclip /></span>{t.attachments.length}</span>}
        {(t.link || t.emailLink) && <span className="task-meta-item"><span className="icon icon-sm"><IconLink /></span></span>}
      </div>
    </div>
  );
}

// ===== TASKS PAGE =====
function TasksPage({ tasks, me, isManager, onOpenDetail, onNewTask, onExport, toast }) {
  const [viewMode, setViewMode] = useState('list');
  const [fAssignee, setFAssignee] = useState('');
  const [fStatus, setFStatus] = useState('');
  const [fPriority, setFPriority] = useState('');
  const [fSearch, setFSearch] = useState('');

  let list = isManager ? tasks : tasks.filter(t => t.assignee === me.id || t.createdBy === me.id);
  if (fAssignee) list = list.filter(t => t.assignee === fAssignee);
  if (fStatus) list = list.filter(t => t.status === fStatus);
  if (fPriority) list = list.filter(t => t.priority === fPriority);
  if (fSearch) list = list.filter(t => t.title.toLowerCase().includes(fSearch.toLowerCase()) || (t.desc || '').toLowerCase().includes(fSearch.toLowerCase()));

  const sorted = [...list].sort((a, b) => {
    const o = { high: 0, medium: 1, low: 2 };
    return (o[a.priority] || 1) - (o[b.priority] || 1);
  });

  return (
    <div>
      <div className="section-head">
        <span className="section-title">Tasks</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-sm btn-secondary" onClick={() => setViewMode(viewMode === 'list' ? 'board' : 'list')}>
            <span className="icon icon-sm">{viewMode === 'list' ? <IconGrid /> : <IconList />}</span>
            {viewMode === 'list' ? 'Board' : 'List'}
          </button>
          <button className="btn btn-sm btn-secondary" onClick={onExport}>
            <span className="icon icon-sm"><IconDownload /></span> Export
          </button>
          <button className="btn btn-sm btn-primary" onClick={onNewTask}>
            <span className="icon icon-sm"><IconPlus /></span> New Task
          </button>
        </div>
      </div>

      <div className="filters">
        <select value={fAssignee} onChange={e => setFAssignee(e.target.value)}>
          <option value="">All Members</option>
          {TEAM.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <select value={fStatus} onChange={e => setFStatus(e.target.value)}>
          <option value="">All Status</option>
          {STATUSES.map(s => <option key={s} value={s}>{S_LABEL[s]}</option>)}
        </select>
        <select value={fPriority} onChange={e => setFPriority(e.target.value)}>
          <option value="">All Priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <div style={{ position: 'relative', flex: 1, minWidth: 140 }}>
          <span className="icon icon-sm" style={{ position: 'absolute', left: 8, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }}><IconSearch /></span>
          <input type="text" value={fSearch} onChange={e => setFSearch(e.target.value)} placeholder="Search..." style={{ paddingLeft: 30, width: '100%', padding: '7px 10px 7px 30px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)', color: 'var(--text)', fontFamily: 'var(--font)', fontSize: '0.82rem' }} />
        </div>
      </div>

      {viewMode === 'list' ? (
        sorted.length === 0
          ? <div className="empty"><span className="icon icon-xl" style={{ color: 'var(--text-tertiary)' }}><IconTasks /></span><p>No tasks match your filters</p></div>
          : sorted.map(t => <TaskCard key={t.id} task={t} onClick={() => onOpenDetail(t)} />)
      ) : (
        <div className="kanban">
          {STATUSES.map(s => {
            const col = sorted.filter(t => t.status === s);
            return (
              <div className="kanban-col" key={s}>
                <div className="kanban-head">{S_LABEL[s]} <span className="kanban-count">{col.length}</span></div>
                {col.length ? col.map(t => <TaskCard key={t.id} task={t} onClick={() => onOpenDetail(t)} />) : <div style={{ textAlign: 'center', color: 'var(--text-tertiary)', fontSize: '0.8rem', padding: 20 }}>No tasks</div>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ===== TASK MODAL =====
function TaskModal({ task, onClose, toast, me }) {
  const isEdit = task && task.id;
  const [title, setTitle] = useState(task?.title || '');
  const [desc, setDesc] = useState(task?.desc || '');
  const [assignee, setAssignee] = useState(task?.assignee || TEAM[0].id);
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
        await updateTask(task.id, { title, desc, assignee, priority, deadline, expectedTime, link, emailLink, attachments: [...(task.attachments || []), ...fileNames] });
        await addNotification(`Task "${title}" updated`);
        toast('Task updated');
      } else {
        await addTask({ title, desc, assignee, createdBy: me.id, status: 'todo', priority, deadline, expectedTime, link, emailLink, attachments: fileNames, isExternal: false });
        const a = getMember(assignee);
        await addNotification(`New task "${title}" assigned to ${a?.name.split(' ')[0] || 'someone'}`);
        toast(`Task assigned to ${a?.name.split(' ')[0] || 'someone'}`);
      }
      onClose();
    } catch (err) {
      console.error(err);
      toast('Error saving task');
    }
    setSaving(false);
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">{isEdit ? 'Edit Task' : 'New Task'}</div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>Title</label><input className="form-input" value={title} onChange={e => setTitle(e.target.value)} required maxLength={120} /></div>
          <div className="form-group"><label>Description</label><textarea className="form-input" value={desc} onChange={e => setDesc(e.target.value)} placeholder="What needs to be done..." style={{ minHeight: 70, resize: 'vertical' }} /></div>
          <div className="modal-row">
            <div className="form-group"><label>Assign To</label><select className="form-input" value={assignee} onChange={e => setAssignee(e.target.value)}>{TEAM.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
            <div className="form-group"><label>Priority</label><select className="form-input" value={priority} onChange={e => setPriority(e.target.value)}><option value="medium">Medium</option><option value="high">High</option><option value="low">Low</option></select></div>
          </div>
          <div className="modal-row">
            <div className="form-group"><label>Deadline</label><input className="form-input" type="date" value={deadline} onChange={e => setDeadline(e.target.value)} /></div>
            <div className="form-group"><label>Expected Time</label><select className="form-input" value={expectedTime} onChange={e => setExpectedTime(e.target.value)}><option value="">-</option><option value="1h">1 Hour</option><option value="3h">3 Hours</option><option value="1d">1 Day</option><option value="3d">3 Days</option><option value="1w">1 Week</option><option value="2w">2 Weeks</option></select></div>
          </div>
          <div className="form-group"><label>Link</label><input className="form-input" type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://..." /></div>
          <div className="form-group"><label>Email Thread</label><input className="form-input" type="url" value={emailLink} onChange={e => setEmailLink(e.target.value)} placeholder="https://mail.google.com/..." /></div>
          <div className="form-group"><label>Attachments</label><input className="form-input" type="file" multiple accept="image/*,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.pdf,.gif,.webp" onChange={e => setFiles(e.target.files)} /></div>
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ===== DETAIL MODAL =====
function DetailModal({ task: t, onClose, onEdit, me, isManager, toast }) {
  const u = getMember(t.assignee);
  const cr = getMember(t.createdBy);
  const today = todayStr();
  const over = t.deadline && t.deadline < today && t.status !== 'done';
  const canEdit = isManager || t.assignee === me.id;
  const [status, setStatus] = useState(t.status);
  const [saving, setSaving] = useState(false);

  const handleUpdate = async () => {
    setSaving(true);
    try {
      await updateTask(t.id, { status });
      if (t.status !== 'done' && status === 'done') {
        await addNotification(`"${t.title}" marked Done by ${me.name.split(' ')[0]}`);
        toast(`"${t.title}" completed!`);
      } else {
        await addNotification(`"${t.title}" moved to ${S_LABEL[status]}`);
      }
      onClose();
    } catch (err) { toast('Error updating'); }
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
              <span className={`chip ${statusChip(t.status)}`}>{S_LABEL[t.status]}</span>
              {over && <span className="chip chip-red">Overdue</span>}
              {t.isExternal && <span className="chip chip-orange">Ext: {t.externalNote || ''}</span>}
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: 700, letterSpacing: '-0.02em' }}>{t.title}</div>
          </div>
          <button className="btn-icon" onClick={onClose}><span className="icon icon-sm"><IconX /></span></button>
        </div>

        {t.desc && <div style={{ marginTop: 14 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>Description</div><p style={{ fontSize: '0.88rem' }}>{t.desc}</p></div>}

        <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ flex: 1, minWidth: 110 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>Assigned To</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.88rem' }}>
              <span className="avatar" style={{ background: u?.color || '#999', width: 22, height: 22, fontSize: '0.55rem' }}>{u?.short || '?'}</span>
              {u?.name || 'Unknown'}
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 110 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 3 }}>Created By</div>
            <div style={{ fontSize: '0.88rem' }}>{cr?.name || 'Unknown'}</div>
          </div>
        </div>

        <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 14 }}>
          <div style={{ flex: 1, minWidth: 110 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Deadline</div>
            <div style={{ fontSize: '0.88rem', color: over ? 'var(--red)' : undefined, fontWeight: over ? 600 : undefined }}>{t.deadline || 'Not set'}</div>
          </div>
          <div style={{ flex: 1, minWidth: 110 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Expected Time</div>
            <div style={{ fontSize: '0.88rem' }}>{t.expectedTime || 'Not set'}</div>
          </div>
          <div style={{ flex: 1, minWidth: 110 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Priority</div>
            <div style={{ fontSize: '0.88rem', textTransform: 'capitalize' }}>{t.priority}</div>
          </div>
        </div>

        {t.link && <div style={{ marginTop: 14 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Link</div><a href={t.link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontSize: '0.85rem', wordBreak: 'break-all' }}>{t.link}</a></div>}
        {t.emailLink && <div style={{ marginTop: 14 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Email Thread</div><a href={t.emailLink} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontSize: '0.85rem', wordBreak: 'break-all' }}>{t.emailLink}</a></div>}
        {(t.attachments || []).length > 0 && <div style={{ marginTop: 14 }}><div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Attachments</div><div className="attach-list">{t.attachments.map((a, i) => <span className="attach-chip" key={i}><span className="icon icon-sm"><IconPaperclip /></span>{a}</span>)}</div></div>}

        <div style={{ marginTop: 14 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-tertiary)', textTransform: 'uppercase', marginBottom: 3 }}>Timeline</div>
          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Created {timeAgo(t.created)} &middot; Updated {timeAgo(t.updatedAt)}</div>
        </div>

        {canEdit && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 18 }}>
            <select className="form-input" style={{ width: 'auto' }} value={status} onChange={e => setStatus(e.target.value)}>
              {STATUSES.map(s => <option key={s} value={s}>{S_LABEL[s]}</option>)}
            </select>
            <button className="btn btn-sm btn-primary" onClick={handleUpdate} disabled={saving}>Update</button>
            {isManager && <button className="btn btn-sm btn-secondary" onClick={() => onEdit(t)}><span className="icon icon-sm"><IconEdit /></span>Edit</button>}
            {isManager && <button className="btn btn-sm btn-danger" onClick={handleDelete}><span className="icon icon-sm"><IconTrash /></span>Delete</button>}
          </div>
        )}
      </div>
    </div>
  );
}

// ===== CALENDAR PAGE =====
function CalendarPage({ attendance, meetings, me, isManager, onAttModal, onMeetModal, toast }) {
  const [tab, setTab] = useState('att');
  const now = new Date();
  const [calY, setCalY] = useState(now.getFullYear());
  const [calM, setCalM] = useState(now.getMonth());
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const days = ['S','M','T','W','T','F','S'];
  const firstDay = new Date(calY, calM, 1).getDay();
  const daysInMonth = new Date(calY, calM + 1, 0).getDate();
  const today = todayStr();

  const prevMonth = () => { if (calM === 0) { setCalM(11); setCalY(calY - 1); } else setCalM(calM - 1); };
  const nextMonth = () => { if (calM === 11) { setCalM(0); setCalY(calY + 1); } else setCalM(calM + 1); };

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
            <button className="btn-icon" onClick={prevMonth}><span className="icon icon-sm"><IconChevronLeft /></span></button>
            <span className="cal-month-label">{months[calM]} {calY}</span>
            <button className="btn-icon" onClick={nextMonth}><span className="icon icon-sm"><IconChevronRight /></span></button>
          </div>

          <div className="section-title-sm" style={{ marginBottom: 8 }}>Today</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
            {TEAM.map(m => {
              const key = `${m.id}_${today}`;
              const s = attendance[key];
              const lbl = s === 'wfo' ? 'Office' : s === 'wfh' ? 'WFH' : s === 'leave' ? 'Leave' : '-';
              const cls = s === 'wfo' ? 'chip-green' : s === 'wfh' ? 'chip-blue' : s === 'leave' ? 'chip-red' : 'chip-blue';
              return (
                <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '5px 10px', background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: 16, fontSize: '0.78rem' }}>
                  <span className="avatar" style={{ background: m.color, width: 20, height: 20, fontSize: '0.5rem' }}>{m.short}</span>
                  {m.name.split(' ')[0]} <span className={`chip ${cls}`} style={{ fontSize: '0.65rem' }}>{lbl}</span>
                </div>
              );
            })}
          </div>

          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-light)', borderRadius: 'var(--radius)', padding: 8, overflowX: 'auto' }}>
            <div className="cal-grid">
              {days.map((d, i) => <div className="cal-hdr" key={i}>{d}</div>)}
              {Array.from({ length: firstDay }).map((_, i) => <div className="cal-cell empty" key={`e${i}`} />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const d = i + 1;
                const ds = `${calY}-${String(calM + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                const isToday = ds === today;
                return (
                  <div className={`cal-cell${isToday ? ' today' : ''}`} key={d}>
                    <div className="cal-num">{d}</div>
                    {TEAM.map(m => {
                      const key = `${m.id}_${ds}`;
                      const s = attendance[key];
                      if (!s) return null;
                      return <span className={`cal-tag ${s}`} key={m.id}>{m.short}</span>;
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <button className="btn btn-sm btn-primary" onClick={onAttModal}>
              <span className="icon icon-sm"><IconCalendar /></span> Update My Status
            </button>
          </div>
        </>
      )}

      {tab === 'meet' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
            <button className="btn btn-sm btn-primary" onClick={onMeetModal}>
              <span className="icon icon-sm"><IconPlus /></span> Add Meeting
            </button>
          </div>
          {meetings.length === 0
            ? <div className="empty"><span className="icon icon-xl" style={{ color: 'var(--text-tertiary)' }}><IconVideo /></span><p>No meetings scheduled</p></div>
            : meetings.map(m => {
              const atts = (m.attendees || []).map(id => getMember(id)).filter(Boolean);
              const dt = new Date(m.date);
              return (
                <div className="meeting-card" key={m.id}>
                  <div className="meeting-title">{m.title}</div>
                  <div className="meeting-meta"><span className="icon icon-sm"><IconClock /></span>{dt.toLocaleDateString()} at {dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                  {m.link && <div style={{ marginTop: 6 }}><a href={m.link} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)', fontSize: '0.82rem', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}><span className="icon icon-sm"><IconVideo /></span> Join Meeting</a></div>}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>{atts.map(u => <span className="chip chip-blue" key={u.id} style={{ fontSize: '0.68rem' }}>{u.short}</span>)}</div>
                  {isManager && <button className="btn btn-sm btn-danger" style={{ marginTop: 8 }} onClick={() => { deleteMeeting(m.id); toast('Meeting deleted'); }}>Delete</button>}
                </div>
              );
            })
          }
        </>
      )}
    </div>
  );
}

// ===== ORG CHART (SVG lines) =====
function OrgChart({ manager, members, attendance, today, selected, onSelect }) {
  const n = members.length; // 6 members
  // The SVG draws: one vertical line from center top down, then a horizontal bar, then vertical drops to each column
  // Grid has n columns; each column center is at (col + 0.5) / n * 100 %
  // We'll use a viewBox-based SVG so it scales with the container

  return (
    <div className="org-chart">
      {/* Manager card */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div className={`org-card mgr-card${selected === manager.id ? ' active' : ''}`} onClick={() => onSelect(manager.id)}>
          <span className="avatar avatar-lg" style={{ background: manager.color }}>{manager.short}</span>
          <div className="node-name">{manager.name.split(' ')[0]}</div>
          <div className="node-status" style={{ fontWeight: 600, color: 'var(--accent)' }}>Manager</div>
        </div>
      </div>

      {/* SVG connector lines */}
      <svg className="org-chart-svg" viewBox={`0 0 ${n * 100} 60`} preserveAspectRatio="none" style={{ height: 48 }}>
        {/* Vertical line from manager (center) down to horizontal bar */}
        <line x1={n * 50} y1="0" x2={n * 50} y2="25" />
        {/* Horizontal bar from first member center to last member center */}
        <line x1="50" y1="25" x2={n * 100 - 50} y2="25" />
        {/* Vertical drops to each member */}
        {members.map((_, i) => (
          <line key={i} x1={i * 100 + 50} y1="25" x2={i * 100 + 50} y2="60" />
        ))}
      </svg>

      {/* Member cards in a grid */}
      <div className="org-members-grid">
        {members.map(m => {
          const att = attendance[`${m.id}_${today}`];
          const attLbl = att === 'wfo' ? 'Office' : att === 'wfh' ? 'WFH' : att === 'leave' ? 'Leave' : '-';
          return (
            <div className={`org-card${selected === m.id ? ' active' : ''}`} key={m.id} onClick={() => onSelect(m.id)}>
              <span className="avatar" style={{ background: m.color }}>{m.short}</span>
              <div className="node-name">{m.name.split(' ')[0]}</div>
              <div className="node-status">{attLbl}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===== TEAM PAGE =====
function TeamPage({ tasks, attendance, me, isManager, onOpenDetail }) {
  const [selected, setSelected] = useState(null);
  const manager = getManager();
  const members = getMembers();
  const today = todayStr();

  const renderMemberDetail = (m) => {
    const myTasks = tasks.filter(t => t.assignee === m.id);
    const done = myTasks.filter(t => t.status === 'done').length;
    const active = myTasks.filter(t => t.status !== 'done').length;
    const overdue = myTasks.filter(t => t.deadline && t.deadline < today && t.status !== 'done').length;
    const att = attendance[`${m.id}_${today}`];

    return (
      <div className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14, flexWrap: 'wrap' }}>
          <span className="avatar avatar-xl" style={{ background: m.color }}>{m.short}</span>
          <div>
            <div style={{ fontSize: '1.05rem', fontWeight: 700 }}>
              {m.name}
              {m.isManager && <span style={{ display: 'inline-block', fontSize: '0.65rem', background: 'var(--accent)', color: '#fff', padding: '1px 7px', borderRadius: 4, marginLeft: 6, verticalAlign: 'middle', fontWeight: 600 }}>Manager</span>}
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{m.email}</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
              Today: {att === 'wfo' ? <><span className="icon icon-sm"><IconBuilding /></span> Office</> : att === 'wfh' ? <><span className="icon icon-sm"><IconHome /></span> WFH</> : att === 'leave' ? <><span className="icon icon-sm"><IconSun /></span> Leave</> : 'Not updated'}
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
          ? myTasks.filter(t => t.status !== 'done').map(t => <TaskCard key={t.id} task={t} onClick={() => onOpenDetail(t)} />)
          : <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 16, fontSize: '0.85rem' }}>No active tasks</div>
        }
      </div>
    );
  };

  return (
    <div>
      <div className="section-head"><span className="section-title">Team</span></div>
      <OrgChart manager={manager} members={members} attendance={attendance} today={today} selected={selected} onSelect={(id) => setSelected(selected === id ? null : id)} />
      {selected && renderMemberDetail(TEAM.find(t => t.id === selected))}
    </div>
  );
}

// ===== MEETING MODAL =====
function MeetingModal({ onClose, toast }) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [link, setLink] = useState('');
  const [attendees, setAttendees] = useState([]);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await addMeeting({ title, date, link, attendees });
    await addNotification(`New meeting: "${title}"`);
    toast('Meeting added');
    setSaving(false);
    onClose();
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">Add Meeting</div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>Title</label><input className="form-input" value={title} onChange={e => setTitle(e.target.value)} required /></div>
          <div className="form-group"><label>Date & Time</label><input className="form-input" type="datetime-local" value={date} onChange={e => setDate(e.target.value)} required /></div>
          <div className="form-group"><label>Meeting Link</label><input className="form-input" type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://meet.google.com/..." /></div>
          <div className="form-group"><label>Attendees</label><select className="form-input" multiple style={{ minHeight: 90 }} value={attendees} onChange={e => setAttendees(Array.from(e.target.selectedOptions, o => o.value))}>{TEAM.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></div>
          <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
        </form>
      </div>
    </div>
  );
}

// ===== ATTENDANCE MODAL =====
function AttendanceModal({ me, onClose, toast }) {
  const [date, setDate] = useState(todayStr());
  const [status, setStatus] = useState('wfo');
  const [saving, setSaving] = useState(false);
  const labels = { wfo: 'Work From Office', wfh: 'Work From Home', leave: 'On Leave' };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await setAttendance(me.id, date, status);
    await addNotification(`${me.name.split(' ')[0]} status: ${labels[status]} (${date})`);
    toast(`Status updated: ${labels[status]}`);
    setSaving(false);
    onClose();
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="icon"><IconCalendar /></span> Update Status
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>Date</label><input className="form-input" type="date" value={date} onChange={e => setDate(e.target.value)} required /></div>
          <div className="form-group"><label>Status</label>
            <select className="form-input" value={status} onChange={e => setStatus(e.target.value)}>
              <option value="wfo">Work From Office</option>
              <option value="wfh">Work From Home</option>
              <option value="leave">On Leave</option>
            </select>
          </div>
          <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Updating...' : 'Update'}</button></div>
        </form>
      </div>
    </div>
  );
}

// ===== PASSWORD MODAL =====
function PasswordModal({ onClose, toast }) {
  const { changePassword } = useAuth();
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPw !== confirmPw) { setError('Passwords do not match'); return; }
    if (newPw.length < 6) { setError('Password must be at least 6 characters'); return; }
    setSaving(true);
    try {
      await changePassword(newPw);
      toast('Password changed successfully');
      onClose();
    } catch (err) {
      setError(err.message || 'Error changing password. You may need to sign in again.');
    }
    setSaving(false);
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title">Change Password</div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>New Password</label><input className="form-input" type="password" value={newPw} onChange={e => setNewPw(e.target.value)} required minLength={6} placeholder="At least 6 characters" /></div>
          <div className="form-group"><label>Confirm Password</label><input className="form-input" type="password" value={confirmPw} onChange={e => setConfirmPw(e.target.value)} required minLength={6} /></div>
          {error && <div className="login-error">{error}</div>}
          <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Changing...' : 'Change Password'}</button></div>
        </form>
      </div>
    </div>
  );
}

// ===== WHATSAPP MODAL =====
// ===== EXPORT MODAL =====
function ExportModal({ tasks, me, isManager, onClose, toast }) {
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const [forMember, setForMember] = useState(isManager ? '' : me.id);

  const handleExport = () => {
    const [y, m] = month.split('-').map(Number);
    const startDate = new Date(y, m - 1, 1);
    const endDate = new Date(y, m, 0, 23, 59, 59);

    let filtered = tasks.filter(t => {
      const created = t.created?.toDate ? t.created.toDate() : new Date(t.created || 0);
      const updated = t.updatedAt?.toDate ? t.updatedAt.toDate() : new Date(t.updatedAt || 0);
      return created <= endDate && (updated >= startDate || created >= startDate);
    });

    if (forMember) {
      filtered = filtered.filter(t => t.assignee === forMember || t.createdBy === forMember);
    }

    if (filtered.length === 0) {
      toast('No tasks found for this period');
      return;
    }

    const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const monthName = months[m - 1] + ' ' + y;

    // Build CSV
    const headers = ['Title', 'Description', 'Assigned To', 'Created By', 'Status', 'Priority', 'Deadline', 'Expected Time', 'Created Date', 'Last Updated', 'Link', 'Email Thread'];
    const rows = filtered.map(t => {
      const assignee = getMember(t.assignee);
      const creator = getMember(t.createdBy);
      const created = t.created?.toDate ? t.created.toDate().toLocaleDateString() : t.created || '';
      const updated = t.updatedAt?.toDate ? t.updatedAt.toDate().toLocaleDateString() : '';
      return [
        t.title || '',
        (t.desc || '').replace(/[\n\r,]/g, ' '),
        assignee?.name || t.assignee || '',
        creator?.name || t.createdBy || '',
        S_LABEL[t.status] || t.status || '',
        t.priority || '',
        t.deadline || '',
        t.expectedTime || '',
        created,
        updated,
        t.link || '',
        t.emailLink || '',
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const memberName = forMember ? (getMember(forMember)?.name.split(' ')[0] || 'member') : 'All';
    a.href = url;
    a.download = `SEO-Squad-Report-${memberName}-${monthName.replace(' ', '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast(`Report exported for ${monthName}`);
    onClose();
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="icon"><IconDownload /></span> Export Monthly Report
        </div>
        <div className="form-group">
          <label>Month</label>
          <input className="form-input" type="month" value={month} onChange={e => setMonth(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Export for</label>
          <select className="form-input" value={forMember} onChange={e => setForMember(e.target.value)} disabled={!isManager}>
            {isManager && <option value="">All Team Members</option>}
            {isManager
              ? TEAM.map(u => <option key={u.id} value={u.id}>{u.name}</option>)
              : <option value={me.id}>{me.name}</option>
            }
          </select>
          {!isManager && <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary)', marginTop: 4 }}>You can export your own tasks only</div>}
        </div>
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={handleExport}>
            <span className="icon icon-sm"><IconDownload /></span> Download CSV
          </button>
        </div>
      </div>
    </div>
  );
}

function WhatsAppModal({ settings, onClose, toast }) {
  const [link, setLink] = useState(settings.whatsappLink || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateSettings({ whatsappLink: link });
    toast('WhatsApp link saved');
    setSaving(false);
    onClose();
  };

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="icon" style={{ color: 'var(--green)' }}><IconWhatsApp /></span> WhatsApp Group
        </div>
        <form onSubmit={handleSubmit}>
          <div className="form-group"><label>Group Invite Link</label><input className="form-input" type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://chat.whatsapp.com/..." required /></div>
          <div className="modal-actions"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button></div>
        </form>
      </div>
    </div>
  );
}
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  LayoutDashboard,
  Network,
  CheckSquare,
  MessageSquare,
  LogOut,
  User,
  Lock,
  Shield,
  Plus,
  Trash2,
  Calendar,
  Send,
  UploadCloud,
  FileText,
  Download,
  Code,
  Clock,
  ArrowRight,
  Database,
  Server,
  Globe,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Info,
  Loader2,
  ShieldAlert,
  Terminal,
  GitBranch,
  XCircle,
  RefreshCw,
  Share2,
  ZoomIn,
  ZoomOut,
  X,
  ChevronRight,
  Zap,
  AlertOctagon,
  Bell,
  Search,
  Sparkles,
  FileCode2,
  GitPullRequest,
  BookOpen,
  Eye,
  TrendingDown,
  CheckCheck,
  Cpu,
} from 'lucide-react';
import {
  authAPI,
  nodesAPI,
  connectionsAPI,
  tasksAPI,
  messagesAPI,
  filesAPI,
  activitiesAPI,
  deadlinesAPI,
  envDriftAPI,
  docSyncAPI,
  graphAPI,
} from './api';

// =============================================================================
// CORE APP WRAPPER
// =============================================================================
export default function App() {
  const [userSession, setUserSession]   = useState(null);   // { id, role, name, username }
  const [activeTab,   setActiveTab]     = useState('overview');
  const [appLoading,  setAppLoading]    = useState(true);    // initial token restore

  // Shared data state (fetched from API)
  const [activities,   setActivities]   = useState([]);
  const [nodes,        setNodes]        = useState([]);
  const [connections,  setConnections]  = useState([]);
  const [tasks,        setTasks]        = useState([]);
  const [messages,     setMessages]     = useState([]);
  const [files,        setFiles]        = useState([]);
  const [deadlines,    setDeadlines]    = useState({});
  const [envConfig,    setEnvConfig]    = useState(null);
  const [envChecks,    setEnvChecks]    = useState([]);

  // ── Token restore on app boot ─────────────────────────────────────────────
  useEffect(() => {
    const token = localStorage.getItem('devex_token');
    if (!token) { setAppLoading(false); return; }

    authAPI.me()
      .then((user) => setUserSession(user))
      .catch(() => localStorage.removeItem('devex_token'))
      .finally(() => setAppLoading(false));
  }, []);

  // ── Load all data once session is established ─────────────────────────────
  useEffect(() => {
    if (!userSession) return;
    Promise.all([
      activitiesAPI.getAll().then(setActivities).catch(() => {}),
      nodesAPI.getAll().then(setNodes).catch(() => {}),
      connectionsAPI.getAll().then(setConnections).catch(() => {}),
      tasksAPI.getAll().then(setTasks).catch(() => {}),
      messagesAPI.getAll().then(setMessages).catch(() => {}),
      filesAPI.getAll().then(setFiles).catch(() => {}),
      deadlinesAPI.getAll().then(setDeadlines).catch(() => {}),
      envDriftAPI.getConfig().then(setEnvConfig).catch(() => {}),
      envDriftAPI.getChecks().then(setEnvChecks).catch(() => {}),
    ]);
  }, [userSession]);

  // ── Global activity logger ────────────────────────────────────────────────
  const logEvent = useCallback(async (user, action, tag) => {
    try {
      const newAct = await activitiesAPI.log(user, action, tag);
      setActivities(prev => [newAct, ...prev]);
    } catch (_) { /* non-critical – silently ignore */ }
  }, []);

  // ── Login handler ─────────────────────────────────────────────────────────
  const handleLoginSuccess = (session) => {
    setUserSession(session);
    setActiveTab('overview');
  };

  // ── Logout handler ────────────────────────────────────────────────────────
  const handleLogout = () => {
    localStorage.removeItem('devex_token');
    setUserSession(null);
    setActiveTab('overview');
    setActivities([]); setNodes([]); setConnections([]);
    setTasks([]); setMessages([]); setFiles([]); setDeadlines({});
    setEnvConfig(null); setEnvChecks([]);
  };

  // ── Splash screen while restoring token ───────────────────────────────────
  if (appLoading) {
    return (
      <div className="w-screen h-screen bg-slate-900 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
          <Network className="w-6 h-6 text-white" />
        </div>
        <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
        <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Restoring session…</span>
      </div>
    );
  }

  // ── Login screen ─────────────────────────────────────────────────────────
  if (!userSession) {
    return <LoginScreen onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="flex w-screen h-screen overflow-hidden bg-slate-50">

      {/* ── PERSISTENT SIDEBAR ───────────────────────────────────────────── */}
      <aside className="w-72 bg-slate-900 text-white flex flex-col justify-between flex-shrink-0 border-r border-slate-800 z-10">
        <div>
          {/* Brand */}
          <div className="p-6 border-b border-slate-800 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Network className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg tracking-tight leading-none text-white">DevEx Hub</h1>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Enterprise Suite</span>
            </div>
          </div>

          {/* Nav links */}
          <nav className="p-4 flex flex-col gap-1">
            {[
              { id: 'overview',   label: 'Dashboard Overview',  icon: <LayoutDashboard className="w-4 h-4" /> },
              { id: 'blueprint',  label: 'Project Blueprint',   icon: <Network className="w-4 h-4" />, badge: userSession.role === 'admin' ? 'Canvas' : null, lock: userSession.role !== 'admin' },
              { id: 'matrix',     label: 'Tasks Matrix',        icon: <CheckSquare className="w-4 h-4" /> },
              { id: 'chat',       label: 'Team Chat & Files',   icon: <MessageSquare className="w-4 h-4" /> },
              { id: 'drift',      label: 'Environment Drift',   icon: <ShieldAlert className="w-4 h-4" />, badge: envChecks.some(c => c.status === 'drift') ? 'ALERT' : 'NEW', badgeColor: envChecks.some(c => c.status === 'drift') ? 'bg-red-500/20 text-red-400' : null },
              { id: 'depgraph',   label: 'Impact Analyzer',     icon: <Share2 className="w-4 h-4" />, badge: 'NEW', badgeColor: 'bg-violet-500/20 text-violet-400' },
              { id: 'docsync',    label: 'Doc Sync Sentinel',    icon: <Sparkles className="w-4 h-4" />, badge: 'AI', badgeColor: 'bg-amber-500/20 text-amber-400' },
            ].map(({ id, label, icon, badge, badgeColor, lock }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center justify-between w-full px-4 py-3 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === id
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10'
                    : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">{icon}<span>{label}</span></div>
                {lock  && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                {badge && <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ${badgeColor || 'bg-blue-500/20 text-blue-400'}`}>{badge}</span>}
              </button>
            ))}
          </nav>
        </div>

        {/* Sidebar footer */}
        <div className="p-4 border-t border-slate-800 flex flex-col gap-3 bg-slate-950/40">
          <div className="flex items-center gap-3 p-1.5 bg-slate-800/40 rounded-lg">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shadow-sm ${
              userSession.role === 'admin'
                ? 'bg-gradient-to-tr from-blue-600 to-indigo-600'
                : 'bg-gradient-to-tr from-emerald-500 to-teal-500'
            }`}>
              {userSession.name.split(' ').map(n => n[0]).join('').toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <h4 className="text-xs font-bold text-white truncate">{userSession.name}</h4>
              <span className={`inline-block mt-0.5 text-[9px] px-1.5 py-0.5 font-extrabold uppercase tracking-wide rounded ${
                userSession.role === 'admin' ? 'bg-blue-500/10 text-blue-400' : 'bg-emerald-500/10 text-emerald-400'
              }`}>
                {userSession.role === 'admin' ? 'Tech Lead' : 'Engineer'}
              </span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 w-full py-2.5 bg-slate-800 hover:bg-red-500/10 border border-slate-700 hover:border-red-500/30 text-slate-300 hover:text-red-400 rounded-lg text-xs font-bold transition-all"
          >
            <LogOut className="w-3.5 h-3.5" /><span>Sign Out Session</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN VIEWPORT ────────────────────────────────────────────────── */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Header bar */}
        <header className="h-[70px] bg-white border-b border-slate-200 px-8 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-extrabold text-slate-800 uppercase tracking-tight">
              {activeTab === 'overview'  && 'Dashboard Overview'}
              {activeTab === 'blueprint' && 'Project Blueprint Designer'}
              {activeTab === 'matrix'    && 'Auto-Generated Task Matrix'}
              {activeTab === 'chat'      && 'Team Collaboration Hub'}
              {activeTab === 'drift'     && 'Environment Drift Monitor'}
              {activeTab === 'depgraph'  && 'Microservice Dependency Graph & Impact Analyzer'}
              {activeTab === 'docsync'   && 'AI Doc-to-Code Sync Checker — Knowledge Rot Sentinel'}
            </h2>
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 border border-slate-200 rounded text-xs font-bold text-slate-600">
              <Code className="w-3.5 h-3.5 text-slate-500" /><span>main branch</span>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Workspace Active</span>
          </div>
        </header>

        {/* Tab views */}
        <div className="flex-1 overflow-hidden relative">
          {activeTab === 'overview' && (
            <DashboardOverviewView
              activities={activities}
              nodesCount={nodes.length}
              tasks={tasks}
              onLogClean={async () => {
                try { await activitiesAPI.clear(); setActivities([]); } catch (_) {}
              }}
            />
          )}
          {activeTab === 'blueprint' && (
            <ProjectBlueprintView
              user={userSession}
              nodes={nodes}         setNodes={setNodes}
              connections={connections} setConnections={setConnections}
              tasks={tasks}         setTasks={setTasks}
              deadlines={deadlines}
              onEventLog={logEvent}
            />
          )}
          {activeTab === 'matrix' && (
            <TaskMatrixView
              user={userSession}
              tasks={tasks}         setTasks={setTasks}
              deadlines={deadlines} setDeadlines={setDeadlines}
              onEventLog={logEvent}
            />
          )}
          {activeTab === 'chat' && (
            <CollaborationHubView
              user={userSession}
              messages={messages} setMessages={setMessages}
              files={files}       setFiles={setFiles}
              onEventLog={logEvent}
            />
          )}
          {activeTab === 'drift' && (
            <EnvDriftView
              user={userSession}
              envConfig={envConfig}   setEnvConfig={setEnvConfig}
              envChecks={envChecks}   setEnvChecks={setEnvChecks}
              onEventLog={logEvent}
            />
          )}
          {activeTab === 'depgraph' && (
            <DependencyGraphView user={userSession} onEventLog={logEvent} />
          )}
          {activeTab === 'docsync' && (
            <DocSyncSentinelView user={userSession} onEventLog={logEvent} />
          )}
        </div>
      </main>
    </div>
  );
}

// =============================================================================
// AUTH SCREEN  –  Sign In / Sign Up
// =============================================================================
function LoginScreen({ onLoginSuccess }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'

  const switchMode = (m) => setMode(m);

  return (
    <div className="flex items-center justify-center w-screen h-screen bg-slate-900 overflow-hidden relative">
      {/* Background glows */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-[450px] h-[450px] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-[1080px] max-w-[96vw] max-h-[96vh] bg-slate-950 rounded-2xl shadow-2xl border border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-2 z-10">

        {/* ── LEFT BRANDING PANEL ─────────────────────────────────── */}
        <div className="p-12 bg-gradient-to-br from-blue-900 via-blue-950 to-slate-900 text-white flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[220px] h-[220px] bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-[160px] h-[160px] bg-indigo-600/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10">
            <div className="w-13 h-13 bg-blue-600 rounded-xl flex items-center justify-center mb-10 shadow-lg shadow-blue-500/30 w-12 h-12">
              <Network className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-3xl font-black tracking-tight leading-tight">Orchestrate.<br />Observe.<br />Collaborate.</h1>
            <p className="text-slate-400 mt-5 text-sm leading-relaxed">
              DevEx Hub gives your engineering team a dynamic project canvas, real-time task matrix, threaded developer chat, and live pipeline metrics — all in one workspace.
            </p>

            {/* Feature pills */}
            <div className="mt-8 flex flex-col gap-2.5">
              {[
                { icon: <Network className="w-3.5 h-3.5" />,      label: 'Interactive Blueprint Canvas' },
                { icon: <CheckSquare className="w-3.5 h-3.5" />,  label: 'Phase Task Matrix Tracking' },
                { icon: <MessageSquare className="w-3.5 h-3.5" />,label: 'Real-Time Team Chat & Files' },
                { icon: <Activity className="w-3.5 h-3.5" />,     label: 'DevEx Metrics & SLA Monitoring' },
              ].map(({ icon, label }) => (
                <div key={label} className="flex items-center gap-2.5 text-xs font-semibold text-slate-300">
                  <div className="w-6 h-6 rounded-md bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-300 flex-shrink-0">{icon}</div>
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div className="text-[10px] text-slate-600 font-semibold mt-10 relative z-10">DevEx Systems Enterprise Suite &copy; 2026</div>
        </div>

        {/* ── RIGHT FORM PANEL ────────────────────────────────────── */}
        <div className="bg-white flex flex-col overflow-y-auto">
          {/* Mode switcher tabs */}
          <div className="flex border-b border-slate-100 flex-shrink-0">
            {[
              { id: 'signin', label: 'Sign In' },
              { id: 'signup', label: 'Create Account' },
            ].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => switchMode(id)}
                className={`flex-1 py-4 text-xs font-extrabold uppercase tracking-widest transition-all border-b-2 ${
                  mode === id
                    ? 'border-blue-600 text-blue-600 bg-blue-50/30'
                    : 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="p-10 flex-1">
            {mode === 'signin'
              ? <SignInForm onLoginSuccess={onLoginSuccess} onSwitchToSignup={() => switchMode('signup')} />
              : <SignUpForm onLoginSuccess={onLoginSuccess} onSwitchToSignin={() => switchMode('signin')} />
            }
          </div>
        </div>

      </div>
    </div>
  );
}

// ── SIGN IN FORM ──────────────────────────────────────────────────────────────
function SignInForm({ onLoginSuccess, onSwitchToSignup }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { token, user } = await authAPI.login(username.trim(), password);
      localStorage.setItem('devex_token', token);
      onLoginSuccess(user);
    } catch (err) {
      setError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-0">
      <div className="mb-7">
        <h2 className="text-2xl font-black text-slate-800 tracking-tight">Welcome back</h2>
        <p className="text-xs text-slate-400 font-semibold mt-1">Enter your credentials to access your workspace.</p>
      </div>

      {error && (
        <div className="mb-5 flex items-center gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-600">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />{error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            autoFocus
            placeholder="e.g. admin"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all bg-slate-50 focus:bg-white"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            placeholder="Enter your password"
            className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all bg-slate-50 focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 w-full py-3.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-sm uppercase tracking-wider rounded-xl shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 transition-all"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {loading ? 'Authenticating…' : 'Sign In to Workspace'}
        </button>
      </form>

      <div className="mt-6 pt-6 border-t border-slate-100">
        <p className="text-[11px] text-slate-400 font-semibold text-center">
          Don't have an account?{' '}
          <button onClick={onSwitchToSignup} className="text-blue-600 font-bold hover:underline">Create one here</button>
        </p>
        <div className="mt-4">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Default credentials (first run):</span>
          <div className="flex flex-col gap-1 text-[11px] font-semibold text-slate-500">
            <span>🔵 Admin: <code className="text-slate-700 bg-slate-100 px-1 rounded">admin</code> / <code className="text-slate-700 bg-slate-100 px-1 rounded">admin123</code></span>
            <span>🟢 Engineer: <code className="text-slate-700 bg-slate-100 px-1 rounded">engineer</code> / <code className="text-slate-700 bg-slate-100 px-1 rounded">engineer123</code></span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SIGN UP FORM ──────────────────────────────────────────────────────────────
function SignUpForm({ onLoginSuccess, onSwitchToSignin }) {
  const [role,            setRole]            = useState('employee');
  const [fullName,        setFullName]        = useState('');
  const [username,        setUsername]        = useState('');
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading,         setLoading]         = useState(false);
  const [error,           setError]           = useState('');
  const [success,         setSuccess]         = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');

    // Client-side validation
    if (fullName.trim().length < 2) { setError('Please enter your full name (at least 2 characters).'); return; }
    if (username.trim().length < 3) { setError('Username must be at least 3 characters.'); return; }
    if (password.length < 6)        { setError('Password must be at least 6 characters.'); return; }
    if (password !== confirmPassword){ setError('Passwords do not match. Please re-enter.'); return; }

    setLoading(true);
    try {
      const { token, user } = await authAPI.register(username.trim(), password, confirmPassword, fullName.trim(), role);
      setSuccess(`Account created! Welcome, ${user.name}. Redirecting…`);
      localStorage.setItem('devex_token', token);
      setTimeout(() => onLoginSuccess(user), 900);
    } catch (err) {
      setError(err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full px-4 py-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all bg-slate-50 focus:bg-white";
  const labelClass = "text-[10px] font-bold text-slate-500 uppercase tracking-wider";

  return (
    <div className="flex flex-col gap-0">
      <div className="mb-6">
        <h2 className="text-2xl font-black text-slate-800 tracking-tight">Create your account</h2>
        <p className="text-xs text-slate-400 font-semibold mt-1">Fill in your details to join the DevEx Hub workspace.</p>
      </div>

      {/* Role selector */}
      <div className="mb-5">
        <label className={`${labelClass} block mb-2`}>Account Type</label>
        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl border border-slate-200">
          {[
            { id: 'admin',    label: 'Tech Lead / Admin',  icon: <Shield className="w-3.5 h-3.5" />, desc: 'Full workspace control' },
            { id: 'employee', label: 'Engineer / Staff',   icon: <User   className="w-3.5 h-3.5" />, desc: 'Collaborative access' },
          ].map(({ id, label, icon, desc }) => (
            <button
              key={id}
              type="button"
              onClick={() => setRole(id)}
              className={`flex flex-col items-center gap-1 py-3 px-2 rounded-lg text-xs font-extrabold tracking-wide uppercase transition-all ${
                role === id
                  ? id === 'admin'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                    : 'bg-emerald-600 text-white shadow-md shadow-emerald-500/20'
                  : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/60'
              }`}
            >
              <div className="flex items-center gap-1.5">{icon}<span>{label}</span></div>
              <span className={`text-[9px] font-semibold normal-case tracking-normal ${role === id ? 'opacity-80' : 'text-slate-400'}`}>{desc}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Alert banners */}
      {error && (
        <div className="mb-4 flex items-center gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-600">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />{error}
        </div>
      )}
      {success && (
        <div className="mb-4 flex items-center gap-2.5 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-700">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />{success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Full Name */}
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>Full Name</label>
          <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoFocus placeholder="e.g. Alice Smith" className={inputClass} />
        </div>

        {/* Username */}
        <div className="flex flex-col gap-1.5">
          <label className={labelClass}>Username</label>
          <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} required placeholder="min. 3 characters, lowercase" className={inputClass} />
        </div>

        {/* Password row */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className={labelClass}>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="min. 6 chars" className={inputClass} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className={labelClass}>Confirm Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              placeholder="re-enter password"
              className={`${inputClass} ${confirmPassword && confirmPassword !== password ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : confirmPassword && confirmPassword === password ? 'border-emerald-300 focus:border-emerald-400 focus:ring-emerald-100' : ''}`}
            />
          </div>
        </div>

        {/* Password match indicator */}
        {confirmPassword.length > 0 && (
          <div className={`flex items-center gap-1.5 text-[10px] font-bold -mt-2 ${password === confirmPassword ? 'text-emerald-600' : 'text-red-500'}`}>
            {password === confirmPassword
              ? <><CheckCircle2 className="w-3.5 h-3.5" /> Passwords match</>
              : <><AlertTriangle className="w-3.5 h-3.5" /> Passwords do not match</>
            }
          </div>
        )}

        <button
          type="submit"
          disabled={loading || !!success}
          className={`mt-1 w-full py-3.5 disabled:opacity-60 text-white font-extrabold text-sm uppercase tracking-wider rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all ${
            role === 'admin'
              ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20'
              : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
          }`}
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {loading ? 'Creating Account…' : `Create ${role === 'admin' ? 'Admin' : 'Engineer'} Account`}
        </button>
      </form>

      <div className="mt-6 pt-5 border-t border-slate-100 text-center">
        <p className="text-[11px] text-slate-400 font-semibold">
          Already have an account?{' '}
          <button onClick={onSwitchToSignin} className="text-blue-600 font-bold hover:underline">Sign in here</button>
        </p>
      </div>
    </div>
  );
}

// =============================================================================
// VIEW 1: DASHBOARD OVERVIEW
// =============================================================================
function DashboardOverviewView({ activities, nodesCount, tasks, onLogClean }) {
  const completedCount  = tasks.filter(t => t.completed).length;
  const totalCount      = tasks.length;
  const targetPercent   = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <div className="p-8 h-full overflow-y-auto flex flex-col gap-6">
      {/* Stats row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Sprint Velocity Target</h3>
              <span className="text-2xl font-black text-slate-800 tracking-tight mt-1 inline-block">{completedCount} / {totalCount} Tasks</span>
            </div>
            <span className="bg-blue-50 text-blue-600 text-xs font-extrabold px-2.5 py-1 rounded-full">{targetPercent}% Target</span>
          </div>
          <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
            <div className="bg-blue-600 h-full rounded-full transition-all duration-500" style={{ width: `${targetPercent}%` }} />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Topology Blueprint Nodes</h3>
            <span className="text-2xl font-black text-slate-800 tracking-tight mt-1 inline-block">{nodesCount} Active Node Modules</span>
            <span className="block text-[10px] text-slate-400 font-bold uppercase mt-1">Configured on architectural canvas</span>
          </div>
          <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 border border-blue-100">
            <Network className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <h3 className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">Team Collaboration</h3>
            <span className="text-2xl font-black text-slate-800 tracking-tight mt-1 inline-block">Live Channel Active</span>
            <span className="block text-[10px] text-slate-400 font-bold uppercase mt-1">Real-time message sync enabled</span>
          </div>
          <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 border border-emerald-100">
            <Activity className="w-6 h-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activity feed */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm lg:col-span-2 flex flex-col">
          <div className="p-5 border-b border-slate-200 flex justify-between items-center bg-slate-50/50">
            <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase">Recent Workspace Events</h3>
            <button
              onClick={onLogClean}
              className="text-[11px] font-bold text-slate-500 hover:text-slate-800 px-3 py-1.5 border border-slate-200 rounded bg-white hover:bg-slate-50 transition-all"
            >Clear Log</button>
          </div>
          <div className="p-5 flex-1 min-h-[300px] max-h-[400px] overflow-y-auto flex flex-col gap-4">
            {activities.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center p-12 text-slate-400">
                <Info className="w-10 h-10 mb-2 stroke-1" />
                <span className="text-xs font-bold uppercase">No recent events logged.</span>
              </div>
            ) : (
              activities.map((act) => (
                <div key={act.id} className="flex gap-4 items-start text-sm">
                  <div className="w-2.5 h-2.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0 ring-4 ring-blue-50" />
                  <div className="flex-1">
                    <p className="text-slate-700 leading-normal">
                      <strong className="text-slate-800 font-bold">{act.user}</strong> {act.action}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="bg-slate-100 text-slate-500 text-[9px] px-1.5 py-0.5 rounded font-extrabold uppercase">{act.tag}</span>
                      <span className="text-[10px] text-slate-400 font-semibold">{act.time}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* DevEx sentiment panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase mb-4">Workspace DevEx Sentiment</h3>
            <div className="flex flex-col gap-6">
              {[
                { label: 'DEPLOYMENT FREQUENCY',        value: '14.2',  unit: 'deploys / day',             badge: 'Elite Class',      color: 'text-blue-600' },
                { label: 'MEAN TIME TO RECOVER (MTTR)', value: '32m',   unit: 'avg pipeline resolution',   badge: 'Highly Agile',     color: 'text-emerald-600' },
                { label: 'PR CYCLE VELOCITY',           value: '4.8h',  unit: 'lead hours to merge',       badge: 'Safe SLA Bound',   color: 'text-blue-600' },
              ].map(({ label, value, unit, badge, color }) => (
                <div key={label}>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-500 mb-1.5">
                    <span>{label}</span>
                    <span className={`${color} uppercase font-extrabold`}>{badge}</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-slate-800 tracking-tight">{value}</span>
                    <span className="text-xs text-slate-400 font-semibold">{unit}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="pt-4 border-t border-slate-100 flex items-center gap-2 text-[10px] text-slate-400 font-bold uppercase mt-6">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /><span>SLA parameters verified</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// VIEW 2: PROJECT BLUEPRINT CANVAS
// =============================================================================
function ProjectBlueprintView({ user, nodes, setNodes, connections, setConnections, tasks, setTasks, deadlines, onEventLog }) {
  const containerRef = useRef(null);
  const [activeDragId,  setActiveDragId]  = useState(null);
  const [dragOffset,    setDragOffset]    = useState({ x: 0, y: 0 });
  const [linkStartNode, setLinkStartNode] = useState(null);
  const [mousePos,      setMousePos]      = useState({ x: 0, y: 0 });
  const [isDrawingLink, setIsDrawingLink] = useState(false);
  const [saving,        setSaving]        = useState(false);

  const handleAddNode = async (type) => {
    if (user.role !== 'admin') return;
    const names = { frontend: 'Frontend Portal Client', gateway: 'Express API Gateway', worker: 'Java Microservice', database: 'MongoDB Database Cluster' };
    const newData = { type, name: names[type] || 'Unnamed Module', x: 100 + Math.random() * 150, y: 100 + Math.random() * 150 };
    try {
      const created = await nodesAPI.create(newData);
      setNodes(prev => [...prev, created]);
      onEventLog(user.name, `created topology node: "${created.name}"`, 'Canvas');
    } catch (err) { alert(err.message); }
  };

  const handleDeleteNode = async (id, name, e) => {
    e.stopPropagation();
    if (user.role !== 'admin') return;
    try {
      await nodesAPI.remove(id);
      setNodes(prev => prev.filter(n => n.id !== id));
      setConnections(prev => prev.filter(c => c.from !== id && c.to !== id));
      onEventLog(user.name, `removed topology node: "${name}"`, 'Canvas');
    } catch (err) { alert(err.message); }
  };

  // Debounce rename to avoid hammering the API on every keystroke
  const renameTimerRef = useRef(null);
  const handleRenameNode = (id, newName) => {
    if (user.role !== 'admin') return;
    setNodes(prev => prev.map(n => n.id === id ? { ...n, name: newName } : n));
    clearTimeout(renameTimerRef.current);
    renameTimerRef.current = setTimeout(() => { nodesAPI.update(id, { name: newName }).catch(() => {}); }, 600);
  };

  const handleMouseDown = (nodeId, e) => {
    if (user.role !== 'admin') return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'BUTTON') return;
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;
    const rect = containerRef.current.getBoundingClientRect();
    if (e.shiftKey) {
      setLinkStartNode(node);
      setIsDrawingLink(true);
      setMousePos({ x: node.x + 95, y: node.y + 35 });
      return;
    }
    setDragOffset({ x: e.clientX - (rect.left + node.x), y: e.clientY - (rect.top + node.y) });
    setActiveDragId(nodeId);
  };

  const handleMouseMove = (e) => {
    if (user.role !== 'admin') return;
    const rect = containerRef.current.getBoundingClientRect();
    if (activeDragId) {
      const x = Math.max(10, Math.min(e.clientX - rect.left - dragOffset.x, rect.width  - 210));
      const y = Math.max(10, Math.min(e.clientY - rect.top  - dragOffset.y, rect.height - 90));
      setNodes(prev => prev.map(n => n.id === activeDragId ? { ...n, x, y } : n));
    }
    if (isDrawingLink && linkStartNode) setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleMouseUp = async (e) => {
    if (user.role !== 'admin') return;
    if (activeDragId) {
      // Persist final position
      const node = nodes.find(n => n.id === activeDragId);
      if (node) nodesAPI.update(activeDragId, { x: node.x, y: node.y }).catch(() => {});
      setActiveDragId(null);
    }
    if (isDrawingLink && linkStartNode) {
      const targetDomNode = e.target.closest('.canvas-node-box');
      if (targetDomNode) {
        const targetId = targetDomNode.getAttribute('data-id');
        if (targetId && targetId !== linkStartNode.id) {
          const exists = connections.some(c => (c.from === linkStartNode.id && c.to === targetId) || (c.from === targetId && c.to === linkStartNode.id));
          if (!exists) {
            try {
              await connectionsAPI.create(linkStartNode.id, targetId);
              setConnections(prev => [...prev, { from: linkStartNode.id, to: targetId }]);
              onEventLog(user.name, `linked modules: "${linkStartNode.name}" → "${nodes.find(n => n.id === targetId)?.name}"`, 'Canvas');
            } catch (_) {}
          }
        }
      }
      setIsDrawingLink(false); setLinkStartNode(null);
    }
  };

  const handleSyncToMatrix = async () => {
    if (user.role !== 'admin') return;
    setSaving(true);
    let addedCount = 0;
    const newTasks = [];
    for (const node of nodes) {
      let taskTitle = '';
      let phase = 'phase-3';
      if (node.type === 'frontend') { taskTitle = `Implement Frontend Portal Client integration (${node.name})`; }
      else if (node.type === 'gateway')  { taskTitle = `Set up route middleware for ${node.name}`; phase = 'phase-2'; }
      else if (node.type === 'worker')   { taskTitle = `Configure processor hooks inside microservice (${node.name})`; }
      else if (node.type === 'database') { taskTitle = `Establish storage collections schemas (${node.name})`; }
      const exists = tasks.some(t => t.title.toLowerCase() === taskTitle.toLowerCase());
      if (!exists && taskTitle) {
        try {
          const created = await tasksAPI.create({ title: taskTitle, phase, deadline: deadlines[phase] || '' });
          newTasks.push(created);
          addedCount++;
        } catch (_) {}
      }
    }
    if (addedCount > 0) {
      setTasks(prev => [...prev, ...newTasks]);
      onEventLog(user.name, `synced canvas to Task Matrix: generated ${addedCount} tasks`, 'Tasks');
      alert(`Success: Generated ${addedCount} phase tasks from blueprint.`);
    } else {
      alert('Blueprint already matches current task matrix.');
    }
    setSaving(false);
  };

  const handleResetCanvas = async () => {
    if (user.role !== 'admin') return;
    if (!window.confirm('Reset canvas? All nodes and connections will be permanently deleted.')) return;
    try {
      // Delete all nodes one by one (server also cascades connections)
      await Promise.all(nodes.map(n => nodesAPI.remove(n.id)));
      setNodes([]); setConnections([]);
      onEventLog(user.name, 'cleared design canvas', 'Canvas');
    } catch (err) { alert(err.message); }
  };

  const nodeColors = { frontend: { header: 'bg-blue-600',   icon: <Globe    className="w-4 h-4" /> }, gateway: { header: 'bg-purple-600', icon: <Server   className="w-4 h-4" /> }, worker: { header: 'bg-indigo-600', icon: <Code     className="w-4 h-4" /> }, database: { header: 'bg-emerald-600', icon: <Database className="w-4 h-4" /> } };

  return (
    <div className="flex h-full overflow-hidden">
      {/* Toolbox */}
      {user.role === 'admin' && (
        <aside className="w-80 bg-white border-r border-slate-200 p-6 flex flex-col justify-between flex-shrink-0">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase mb-1">Canvas Toolbox</h3>
            <p className="text-xs text-slate-400 font-bold mb-6">Click components to inject them into the workspace.</p>
            <div className="flex flex-col gap-3">
              {[
                { type: 'frontend', label: 'Frontend App',              sub: 'SPA Client Layer',       icon: <Globe className="w-5 h-5" />,    bg: 'bg-blue-50 text-blue-600 border-blue-100',     hover: 'group-hover:bg-blue-600'    },
                { type: 'gateway',  label: 'Express API Gateway',       sub: 'Route Proxy Ingress',    icon: <Server className="w-5 h-5" />,   bg: 'bg-purple-50 text-purple-600 border-purple-100', hover: 'group-hover:bg-purple-600' },
                { type: 'worker',   label: 'Java Microservice',         sub: 'Core System Logic',      icon: <Code className="w-5 h-5" />,     bg: 'bg-indigo-50 text-indigo-600 border-indigo-100', hover: 'group-hover:bg-indigo-600'  },
                { type: 'database', label: 'MongoDB Database Cluster',  sub: 'Storage Collection Node',icon: <Database className="w-5 h-5" />, bg: 'bg-emerald-50 text-emerald-600 border-emerald-100', hover: 'group-hover:bg-emerald-600' },
              ].map(({ type, label, sub, icon, bg, hover }) => (
                <button
                  key={type}
                  onClick={() => handleAddNode(type)}
                  className="flex items-center gap-4 p-3 border border-slate-200 hover:border-blue-600 rounded-xl hover:bg-blue-50/20 text-left transition-all group"
                >
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all flex-shrink-0 border ${bg} ${hover} group-hover:text-white`}>{icon}</div>
                  <div>
                    <span className="text-xs font-extrabold text-slate-800 block">{label}</span>
                    <span className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">{sub}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-6 border-t border-slate-100">
            <button
              onClick={handleSyncToMatrix}
              disabled={saving}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-lg shadow-blue-500/10 flex items-center justify-center gap-2 transition-all"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>Sync to Task Matrix</span>
            </button>
            <button
              onClick={handleResetCanvas}
              className="w-full py-3 border border-slate-200 hover:border-red-500/20 hover:text-red-500 text-slate-600 font-extrabold text-xs uppercase tracking-wider rounded-lg flex items-center justify-center gap-2 transition-all"
            >
              <Trash2 className="w-4 h-4" /><span>Reset Blueprint</span>
            </button>
          </div>
        </aside>
      )}

      {/* Canvas viewport */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50">
        <div className="px-8 py-3 border-b border-slate-200 bg-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-500" />
            <span className="text-xs text-slate-600 font-bold">
              {user.role === 'admin'
                ? 'Admin Portal Active: Drag nodes, hold SHIFT + drag to draw connections.'
                : 'Blueprint is read-only. Configuration restricted to Tech Lead Admins.'}
            </span>
          </div>
          {user.role !== 'admin' && (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded font-extrabold text-[10px] uppercase">
              <Lock className="w-3 h-3" /><span>Read-Only</span>
            </div>
          )}
        </div>

        <div
          ref={containerRef}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          className="flex-1 w-full h-full relative grid-pattern overflow-hidden select-none"
        >
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
            {connections.map((conn, idx) => {
              const from = nodes.find(n => n.id === conn.from);
              const to   = nodes.find(n => n.id === conn.to);
              if (!from || !to) return null;
              return (
                <g key={`link-${idx}`}>
                  <line x1={from.x+95} y1={from.y+35} x2={to.x+95} y2={to.y+35} stroke="#fff"    strokeWidth="7" strokeLinecap="round" />
                  <line x1={from.x+95} y1={from.y+35} x2={to.x+95} y2={to.y+35} stroke="#3b82f6" strokeWidth="3.5" strokeLinecap="round" className="opacity-90" />
                </g>
              );
            })}
            {isDrawingLink && linkStartNode && (
              <line x1={linkStartNode.x+95} y1={linkStartNode.y+35} x2={mousePos.x} y2={mousePos.y} stroke="#2563eb" strokeWidth="3" strokeDasharray="6 6" />
            )}
          </svg>

          {nodes.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-slate-400 p-12 pointer-events-none">
              <Network className="w-12 h-12 mb-2 stroke-1" />
              <span className="text-xs font-bold uppercase">Canvas is empty.</span>
              {user.role === 'admin' && <span className="text-[10px] font-bold text-slate-400 uppercase mt-1">Add components from the toolbox to begin.</span>}
            </div>
          ) : (
            nodes.map((node) => {
              const nc = nodeColors[node.type] || nodeColors.frontend;
              return (
                <div
                  key={node.id}
                  data-id={node.id}
                  onMouseDown={(e) => handleMouseDown(node.id, e)}
                  style={{ left: node.x, top: node.y }}
                  className={`canvas-node-box absolute w-[190px] bg-white border rounded-xl shadow-md overflow-hidden z-10 transition-shadow ${user.role === 'admin' ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'} ${activeDragId === node.id ? 'shadow-xl ring-2 ring-blue-500/55 border-blue-500' : 'border-slate-200'}`}
                >
                  <div className={`h-1.5 w-full ${nc.header}`} />
                  <div className="p-3.5 flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-[9px] font-extrabold uppercase text-slate-400">{nc.icon}<span>{node.type}</span></div>
                    {user.role === 'admin' ? (
                      <input type="text" value={node.name} onChange={(e) => handleRenameNode(node.id, e.target.value)} className="text-xs font-bold text-slate-800 border-none bg-transparent hover:bg-slate-50 focus:bg-slate-100 rounded p-1 outline-none w-full" />
                    ) : (
                      <span className="text-xs font-bold text-slate-800 p-1 block truncate" title={node.name}>{node.name}</span>
                    )}
                    {user.role === 'admin' && (
                      <div className="flex justify-end pt-2 border-t border-slate-100 mt-1">
                        <button onClick={(e) => handleDeleteNode(node.id, node.name, e)} className="text-[9px] font-bold text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 px-2 py-1 rounded transition-all">Delete Node</button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// VIEW 3: TASK MATRIX
// =============================================================================
function TaskMatrixView({ user, tasks, setTasks, deadlines, setDeadlines, onEventLog }) {
  const PHASES = [
    { id: 'phase-1', title: 'Requirement Gathering',    desc: 'SLA parameters & boundary constraints check' },
    { id: 'phase-2', title: 'Project Blueprint',        desc: 'Design topology node schema models' },
    { id: 'phase-3', title: 'Core Implementation',      desc: 'Develop gateway middleware & auth handlers' },
    { id: 'phase-4', title: 'Integration / Testing',    desc: 'Testing suites, automations, load audit' },
  ];

  const handleDeadlineChange = async (phaseId, val) => {
    if (user.role !== 'admin') return;
    try {
      await deadlinesAPI.update({ [phaseId]: val });
      setDeadlines(prev => ({ ...prev, [phaseId]: val }));
      onEventLog(user.name, `updated deadline for ${phaseId} to ${val}`, 'Milestone');
    } catch (err) { alert(err.message); }
  };

  const handleToggleTask = async (taskId, isChecked) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;
    const today = new Date();
    const completedOn = isChecked
      ? `${String(today.getDate()).padStart(2,'0')}/${String(today.getMonth()+1).padStart(2,'0')}/${today.getFullYear()}`
      : '';
    try {
      await tasksAPI.update(taskId, { completed: isChecked, completedOn });
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, completed: isChecked, completedOn } : t));
      onEventLog(user.name, `${isChecked ? 'completed' : 'reopened'} task: "${task.title}"`, 'Tasks');
    } catch (err) { alert(err.message); }
  };

  const [modalOpen,     setModalOpen]     = useState(false);
  const [newTaskTitle,  setNewTaskTitle]  = useState('');
  const [newTaskPhase,  setNewTaskPhase]  = useState('phase-1');
  const [saving,        setSaving]        = useState(false);

  const handleAddTaskSubmit = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setSaving(true);
    try {
      const created = await tasksAPI.create({ title: newTaskTitle.trim(), phase: newTaskPhase, deadline: deadlines[newTaskPhase] || '' });
      setTasks(prev => [...prev, created]);
      onEventLog(user.name, `added task: "${created.title}"`, 'Tasks');
      setNewTaskTitle(''); setModalOpen(false);
    } catch (err) { alert(err.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="p-8 h-full overflow-y-auto flex flex-col gap-6">
      <div className="flex justify-between items-center flex-shrink-0">
        <div>
          <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase">System Checklist Phases</h3>
          <p className="text-xs text-slate-400 font-bold">Trace completion checkpoints across integration sprints.</p>
        </div>
        {user.role === 'admin' && (
          <button
            onClick={() => setModalOpen(true)}
            className="py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-lg shadow-blue-500/10 flex items-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4" /><span>Add Task Card</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 md:grid-cols-2 gap-6 items-start">
        {PHASES.map((phase) => {
          const phaseTasks     = tasks.filter(t => t.phase === phase.id);
          const completedCount = phaseTasks.filter(t => t.completed).length;
          const totalCount     = phaseTasks.length;
          const progress       = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
          return (
            <div key={phase.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex flex-col gap-4">
              <div className="border-b border-slate-100 pb-3 flex flex-col gap-1.5">
                <div className="flex justify-between items-start">
                  <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">{phase.id.replace('-',' ')}</span>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {user.role === 'admin' ? (
                      <input type="date" value={deadlines[phase.id] || ''} onChange={(e) => handleDeadlineChange(phase.id, e.target.value)} className="text-[11px] font-bold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5 outline-none focus:border-blue-500" />
                    ) : (
                      <span className="text-[11px] font-bold text-slate-500 bg-slate-50 px-2 py-0.5 border border-slate-200 rounded">
                        {deadlines[phase.id] ? deadlines[phase.id].split('-').reverse().slice(0,2).join('/') : 'TBD'}
                      </span>
                    )}
                  </div>
                </div>
                <h4 className="font-extrabold text-sm text-slate-800 tracking-tight">{phase.title}</h4>
                <p className="text-[10px] text-slate-400 font-semibold">{phase.desc}</p>
              </div>

              <div className="flex items-center gap-3 text-xs font-bold text-slate-400">
                <div className="flex-1 bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                </div>
                <span className="text-[10px] font-extrabold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">{progress}%</span>
              </div>

              <div className="flex flex-col gap-3 min-h-[180px]">
                {phaseTasks.length === 0 ? (
                  <span className="text-[11px] text-slate-400 font-bold py-6 text-center">No tasks in this phase.</span>
                ) : (
                  phaseTasks.map((task) => (
                    <div key={task.id} className={`p-3 border rounded-lg transition-all flex flex-col gap-2 ${task.completed ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-200 hover:border-slate-300'}`}>
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={task.completed}
                          onChange={(e) => handleToggleTask(task.id, e.target.checked)}
                          className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 border-slate-300 mt-0.5 cursor-pointer accent-blue-600"
                        />
                        <span className={`text-xs font-bold leading-normal text-slate-700 ${task.completed ? 'line-through text-slate-400' : ''}`}>{task.title}</span>
                      </div>
                      {task.completed && task.completedOn && (
                        <div className="inline-flex items-center gap-1 self-start ml-6 text-[9px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded uppercase">
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-500" /><span>Completed: {task.completedOn}</span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Task Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center">
          <div className="w-[450px] bg-white border border-slate-200 rounded-xl p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase">Create Custom Phase Task</h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-700 text-lg font-bold">&times;</button>
            </div>
            <form onSubmit={handleAddTaskSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Task Title</label>
                <input type="text" required placeholder="e.g. Map route endpoint definitions" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-blue-600" />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Target Phase</label>
                <select value={newTaskPhase} onChange={(e) => setNewTaskPhase(e.target.value)} className="w-full px-4 py-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 bg-white outline-none focus:border-blue-600">
                  <option value="phase-1">Phase 1: Requirement Gathering</option>
                  <option value="phase-2">Phase 2: Project Blueprint</option>
                  <option value="phase-3">Phase 3: Core Implementation</option>
                  <option value="phase-4">Phase 4: Integration / Testing</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 mt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="py-2 px-4 border border-slate-200 text-slate-600 font-extrabold text-xs uppercase tracking-wider rounded-lg">Cancel</button>
                <button type="submit" disabled={saving} className="py-2 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-md shadow-blue-500/10 flex items-center gap-2">
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Add Task Card
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// VIEW 4: TEAM COLLABORATION (CHAT + FILES)
// =============================================================================
function CollaborationHubView({ user, messages, setMessages, files, setFiles, onEventLog }) {
  const [typedMessage, setTypedMessage] = useState('');
  const [sending,      setSending]      = useState(false);
  const chatBottomRef = useRef(null);
  const fileInputRef  = useRef(null);
  const [isDragOver,   setIsDragOver]   = useState(false);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!typedMessage.trim() || sending) return;
    setSending(true);
    try {
      const msg = await messagesAPI.send(typedMessage.trim());
      setMessages(prev => [...prev, msg]);
      onEventLog(user.name, 'posted message in developer channel', 'Chat');
      setTypedMessage('');
    } catch (err) { alert(err.message); }
    finally { setSending(false); }
  };

  const injectCodeTemplate = (type) => {
    const templates = {
      js:     '\n```javascript\n// Ingress Gateway endpoint dispatcher\nconst dispatch = async (req, res) => {\n  const token = req.headers.authorization;\n  const response = await fetch("/api/v1/auth/verify", {\n    headers: { "Token": token }\n  });\n  return await response.json();\n};\n```\n',
      sql:    '\n```sql\n-- Establish indices catalog migrations\nCREATE TABLE app_nodes (\n  id VARCHAR(50) PRIMARY KEY,\n  type VARCHAR(20),\n  x_coord INT,\n  y_coord INT\n);\n```\n',
      docker: '\n```dockerfile\n# Production server microservice executor\nFROM node:18-alpine\nWORKDIR /srv\nCOPY package*.json ./\nRUN npm ci --production\nCOPY . .\nCMD ["node", "index.js"]\n```\n',
    };
    setTypedMessage(prev => prev + (templates[type] || ''));
  };

  const processFilesImport = async (fileList) => {
    if (!fileList || fileList.length === 0) return;
    const uploaded = [];
    for (const f of fileList) {
      try {
        const meta = await filesAPI.upload(f);
        uploaded.push(meta);
      } catch (err) { console.error('Upload error:', err.message); }
    }
    if (uploaded.length > 0) {
      setFiles(prev => [...uploaded, ...prev]);
      onEventLog(user.name, `uploaded ${uploaded.length} workspace file asset(s)`, 'Files');
    }
  };

  const handleDrop = (e) => { e.preventDefault(); setIsDragOver(false); processFilesImport(e.dataTransfer.files); };

  const handleDownload = (file) => {
    // Use a hidden anchor to trigger file download with auth header via a blob fetch
    const token = localStorage.getItem('devex_token');
    fetch(filesAPI.downloadUrl(file.id), { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(blob => {
        const url = URL.createObjectURL(blob);
        const a   = document.createElement('a');
        a.href = url; a.download = file.name; a.click();
        URL.revokeObjectURL(url);
      })
      .catch(() => alert('Download failed.'));
  };

  const renderMessageContent = (content) => {
    const parts = content.split(/(```[\s\S]*?```)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const lines = part.split('\n');
        const lang  = lines[0].replace('```', '').trim() || 'code';
        const code  = lines.slice(1, -1).join('\n');
        return (
          <div key={idx} className="mt-2.5 bg-slate-950 border border-slate-800 rounded-lg overflow-hidden font-mono text-xs">
            <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex justify-between items-center text-[10px] font-bold text-slate-500 uppercase">
              <span>{lang} block</span><span className="text-[9px] bg-slate-800 px-1.5 py-0.5 rounded font-extrabold">syntax</span>
            </div>
            <pre className="p-4 overflow-x-auto text-slate-300"><code>{code}</code></pre>
          </div>
        );
      }
      const inlineParts = part.split(/`([^`]+)`/g);
      return (
        <span key={idx} className="whitespace-pre-wrap">
          {inlineParts.map((sub, si) =>
            si % 2 === 1
              ? <code key={si} className="bg-slate-100 text-blue-600 border border-slate-200 px-1.5 py-0.5 rounded font-mono text-xs font-semibold mx-0.5">{sub}</code>
              : sub
          )}
        </span>
      );
    });
  };

  return (
    <div className="flex h-full overflow-hidden bg-slate-50">
      {/* Chat */}
      <section className="flex-1 bg-white border-r border-slate-200 flex flex-col h-full overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex justify-between items-center flex-shrink-0 bg-slate-50/50">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase">Developer Chat Channel</h3>
            <span className="text-[10px] text-slate-500 font-bold uppercase">Topic: System Architecture & Phase SLA</span>
          </div>
          <div className="flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-1 rounded text-xs font-bold text-slate-600">
            <Clock className="w-3.5 h-3.5 text-slate-500" /><span>Live Channel</span>
          </div>
        </div>

        <div className="flex-1 p-6 overflow-y-auto flex flex-col gap-6">
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center flex-1 text-slate-400">
              <MessageSquare className="w-10 h-10 mb-2 stroke-1" />
              <span className="text-xs font-bold uppercase">No messages yet. Start the conversation!</span>
            </div>
          )}
          {messages.map((msg) => (
            <div key={msg.id} className="flex gap-4 items-start max-w-4xl">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-sm flex-shrink-0 ${msg.color || 'bg-slate-500'}`}>{msg.avatar}</div>
              <div className="flex-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xs font-extrabold text-slate-800">{msg.user}</span>
                  <span className="bg-slate-100 text-slate-500 text-[9px] px-1.5 rounded font-extrabold uppercase">{msg.role}</span>
                  <span className="text-[10px] text-slate-400 font-semibold">{msg.time}</span>
                </div>
                <div className="mt-1 bg-slate-50 border border-slate-200/60 rounded-xl rounded-tl-none p-3.5 text-xs font-bold text-slate-600 leading-relaxed shadow-sm">
                  {renderMessageContent(msg.content)}
                </div>
              </div>
            </div>
          ))}
          <div ref={chatBottomRef} />
        </div>

        <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-200 flex flex-col gap-3 flex-shrink-0">
          <div className="flex gap-1.5 items-center">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider mr-2 flex items-center gap-1">
              <Code className="w-3 h-3" /><span>Quick Code:</span>
            </span>
            {[['js','Express Middleware','blue'],['sql','SQL Table Script','purple'],['docker','Dockerfile','indigo']].map(([t,l,c]) => (
              <button key={t} type="button" onClick={() => injectCodeTemplate(t)}
                className={`text-[10px] font-bold text-${c}-600 hover:text-${c}-700 bg-${c}-50 border border-${c}-200 px-2 py-1 rounded`}
              >{l}</button>
            ))}
          </div>
          <div className="flex gap-3">
            <input
              type="text"
              value={typedMessage}
              onChange={(e) => setTypedMessage(e.target.value)}
              placeholder="Type message (Markdown `code` or ```js codeblocks supported)..."
              className="flex-1 px-4 py-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 transition-all"
            />
            <button type="submit" disabled={sending}
              className="px-5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-blue-500/10 flex items-center gap-2 transition-all flex-shrink-0"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}<span>Send</span>
            </button>
          </div>
        </form>
      </section>

      {/* Files */}
      <section className="w-[450px] bg-slate-50 flex flex-col h-full overflow-hidden flex-shrink-0">
        <div className="p-5 border-b border-slate-200 bg-white flex justify-between items-center flex-shrink-0">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase">Asset Repository</h3>
            <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Shared file depot</p>
          </div>
        </div>

        <div className="p-6 border-b border-slate-200 bg-white flex-shrink-0">
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center flex flex-col items-center gap-2 cursor-pointer transition-all ${isDragOver ? 'border-blue-600 bg-blue-50/20' : 'border-slate-300 hover:border-blue-600 bg-slate-50 hover:bg-white'}`}
          >
            <UploadCloud className={`w-8 h-8 ${isDragOver ? 'text-blue-600' : 'text-slate-400'}`} />
            <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-tight mt-1">Drag & drop files here</h4>
            <span className="text-[10px] text-slate-400 font-bold uppercase">or click to browse</span>
            <input type="file" multiple ref={fileInputRef} onChange={(e) => processFilesImport(e.target.files)} className="hidden" />
          </div>
        </div>

        <div className="flex-1 p-6 overflow-y-auto flex flex-col gap-4">
          <div className="flex justify-between items-center text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-200 pb-2">
            <span>Uploaded Assets</span>
            <span className="bg-slate-200/60 px-2 py-0.5 rounded text-slate-600">{files.length} files</span>
          </div>
          {files.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <FileText className="w-8 h-8 mb-2 stroke-1" />
              <span className="text-[11px] font-bold uppercase">No files uploaded yet.</span>
            </div>
          )}
          <div className="flex flex-col gap-2.5">
            {files.map((file) => (
              <div key={file.id} className="p-3 bg-white border border-slate-200 rounded-xl hover:border-slate-300 shadow-sm flex items-center justify-between transition-all group">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center border border-blue-100 flex-shrink-0 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-slate-800 block truncate" title={file.name}>{file.name}</span>
                    <span className="text-[9px] text-slate-400 font-bold uppercase block mt-0.5">{file.size} &bull; {file.time}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleDownload(file)}
                  className="w-8 h-8 rounded-full border border-slate-200 text-slate-500 hover:text-blue-600 bg-white hover:bg-blue-50 flex items-center justify-center flex-shrink-0 transition-all shadow-sm"
                  title="Download Asset"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

// =============================================================================
// YAML SYNTAX HIGHLIGHTER  (regex-based, zero dependencies)
// =============================================================================
function SyntaxHighlight({ code }) {
  if (!code) return null;
  return (
    <>
      {code.split('\n').map((line, idx) => {
        // Comments
        if (line.trim().startsWith('#')) {
          return <span key={idx} className="block text-slate-500 italic">{line}\n</span>;
        }
        // Key : value lines
        const kv = line.match(/^(\s*)([\w-]+)(\s*:\s*)(.*)$/);
        if (kv) {
          const [, indent, key, colon, value] = kv;
          let valEl;
          if (!value.trim()) {
            valEl = null; // parent key, no value
          } else if (/^["'].*["']$/.test(value.trim())) {
            valEl = <span className="text-emerald-400">{value}</span>;
          } else if (value.trim() === 'true' || value.trim() === 'false') {
            valEl = <span className="text-purple-400">{value}</span>;
          } else if (/^\d/.test(value.trim())) {
            valEl = <span className="text-yellow-300">{value}</span>;
          } else {
            valEl = <span className="text-slate-300">{value}</span>;
          }
          return (
            <span key={idx} className="block">
              <span className="text-slate-600">{indent}</span>
              <span className="text-blue-400 font-semibold">{key}</span>
              <span className="text-slate-500">{colon}</span>
              {valEl}
              {'\n'}
            </span>
          );
        }
        // List items
        if (line.trim().startsWith('- ')) {
          const indent = line.match(/^(\s*)/)[1];
          const content = line.slice(indent.length + 2);
          return (
            <span key={idx} className="block">
              <span className="text-slate-600">{indent}</span>
              <span className="text-slate-500">{'- '}</span>
              <span className="text-amber-300">{content}</span>
              {'\n'}
            </span>
          );
        }
        return <span key={idx} className="block text-slate-300">{line}{'\n'}</span>;
      })}
    </>
  );
}

// =============================================================================
// VIEW 5: ENVIRONMENT DRIFT MONITOR  (3-section compliance dashboard)
// =============================================================================

// ── Client-side semver helpers (mirrors backend logic) ──────────────────────
function cmpVer(a, b) {
  const ap = a.replace(/^v/, '').split('.').map(Number);
  const bp = b.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < Math.max(ap.length, bp.length); i++) {
    const d = (ap[i] || 0) - (bp[i] || 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}
function satisfies(version, requirement) {
  if (!version || !requirement) return null; // unknown
  const constraints = requirement.trim().split(/\s+/);
  for (const c of constraints) {
    const m = c.match(/^(>=|<=|>|<|!=|=?)(.+)$/);
    if (!m) continue;
    const [, op, ver] = m;
    const cmp = cmpVer(version, ver);
    if (op === '>='  && cmp <  0) return false;
    if (op === '<='  && cmp >  0) return false;
    if (op === '>'   && cmp <= 0) return false;
    if (op === '<'   && cmp >= 0) return false;
    if (op === '!='  && cmp === 0)return false;
  }
  return true;
}
function extractReq(yamlText, key) {
  const re = new RegExp(`${key}:[\\s\\S]*?required:\\s*["']?([^"'\\n]+)["']?`, 'm');
  const m = yamlText.match(re);
  return m ? m[1].trim() : null;
}

function EnvDriftView({ user, envConfig, setEnvConfig, envChecks, setEnvChecks, onEventLog }) {
  // ── Section 1 state: Admin config editor ──────────────────────────────────
  const [configContent, setConfigContent] = useState('');
  const [configSaving,  setConfigSaving]  = useState(false);
  const [configError,   setConfigError]   = useState('');
  const [toast,         setToast]         = useState('');   // blue toast text

  // ── Section 2 state: Sandbox live validator ────────────────────────────────
  const [sbNode,   setSbNode]   = useState('');
  const [sbJava,   setSbJava]   = useState('');
  const [sbPython, setSbPython] = useState('');

  // ── Section 2 state: Backend submit form ──────────────────────────────────
  const [targetProject, setTargetProject] = useState('DevEx Hub Platform');
  const [localNode,     setLocalNode]     = useState('');
  const [localJava,     setLocalJava]     = useState('');
  const [localPython,   setLocalPython]   = useState('');
  const [deviceName,    setDeviceName]    = useState('');
  const [checkLoading,  setCheckLoading]  = useState(false);
  const [checkResult,   setCheckResult]   = useState(null);

  // ── Section 3 state: Git enforcement stream ───────────────────────────────
  const [streamFilter,   setStreamFilter]   = useState('all'); // 'all' | 'drift' | 'pass'
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  // Sync textarea with config loaded from DB
  useEffect(() => {
    if (envConfig?.content) setConfigContent(envConfig.content);
  }, [envConfig]);

  // Auto-dismiss toast after 4 s
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  // Auto-refresh enforcement stream every 15 s so real git hook events appear
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const fresh = await envDriftAPI.getChecks();
        setEnvChecks(fresh);
      } catch (_) {}
    }, 15000);
    return () => clearInterval(id);
  }, []);

  // ── Derived values ─────────────────────────────────────────────────────────
  const anyDrift    = envChecks.some(c => c.status === 'drift');
  const driftChecks = envChecks.filter(c => c.status === 'drift');

  const fmtTs = (ts) => ts
    ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'N/A';
  const runtimeLabel = (k) => k === 'node' ? 'Node.js' : k.charAt(0).toUpperCase() + k.slice(1);
  const lineCount = configContent.split('\n').length;

  // ── Sandbox real-time validation ──────────────────────────────────────────
  const cfgText = envConfig?.content || configContent;
  const reqNode   = extractReq(cfgText, 'node');
  const reqJava   = extractReq(cfgText, 'java');
  const reqPython = extractReq(cfgText, 'python');

  const sbResults = {
    node:   sbNode   ? satisfies(sbNode,   reqNode)   : null,
    java:   sbJava   ? satisfies(sbJava,   reqJava)   : null,
    python: sbPython ? satisfies(sbPython, reqPython) : null,
  };

  // ── Filtered stream items ─────────────────────────────────────────────────
  const streamItems = streamFilter === 'all'   ? envChecks
    : streamFilter === 'drift' ? envChecks.filter(c => c.status === 'drift')
    : envChecks.filter(c => c.status === 'pass');

  // ── Terminal output generator for drift items ─────────────────────────────
  const buildTerminalOutput = (check) => {
    const lines = [
      `$ git commit -m "feat: update component logic"`,
      ``,
      `⛔  DevEx Environment Guardian — Pre-flight Check Failed`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      `Developer  : ${check.developerName} (@${check.developerUsername})`,
      `Machine    : ${check.deviceName || check.developerUsername + '-machine.local'}`,
      `Project    : ${check.targetProject}`,
      `Timestamp  : ${new Date(check.timestamp).toISOString()}`,
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      ``,
      ...(check.driftDetails || []).map(d => [
        `✗  ${runtimeLabel(d.runtime).toUpperCase()} VERSION MISMATCH`,
        `   Local    →  ${d.local}`,
        `   Required →  ${d.required}`,
        ``,
      ]).flat(),
      `Commit aborted. Update your runtime to meet policy requirements.`,
      ``,
      `hint: Run 'nvm use 20' or check your .nvmrc to resolve Node.js drift.`,
      `error: pre-commit hook exited with code 1`,
    ];
    return lines.join('\n');
  };

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handlePublish = async () => {
    setConfigError(''); setConfigSaving(true);
    try {
      const res = await envDriftAPI.publishConfig(configContent);
      setEnvConfig(res);
      setToast('✓ Config successfully compiled and saved to central MongoDB database.');
      onEventLog(user.name, 'published System Outline environment configuration', 'EnvDrift');
    } catch (err) { setConfigError(err.message); }
    finally { setConfigSaving(false); }
  };

  const handleRunCheck = async (e) => {
    e.preventDefault();
    setCheckLoading(true); setCheckResult(null);
    try {
      const result = await envDriftAPI.submitCheck({
        targetProject,
        deviceName: deviceName || undefined,
        localEnv: {
          node:   localNode   || undefined,
          java:   localJava   || undefined,
          python: localPython || undefined,
        },
      });
      setEnvChecks(prev => [result, ...prev]);
      setCheckResult(result);
      onEventLog(user.name, `pre-flight check ${result.status.toUpperCase()} — ${targetProject}`, 'EnvDrift');
    } catch (err) { alert(err.message); }
    finally { setCheckLoading(false); }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all pre-flight check records?')) return;
    try { await envDriftAPI.clearAllChecks(); setEnvChecks([]); setCheckResult(null); }
    catch (err) { alert(err.message); }
  };

  // ── Sandbox indicator helpers ─────────────────────────────────────────────
  const SandboxIndicator = ({ result, req, version }) => {
    if (!version)         return <span className="text-[10px] font-bold text-slate-400 uppercase">Awaiting input…</span>;
    if (result === true)  return <span className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 uppercase"><CheckCircle2 className="w-3.5 h-3.5" />Compliant — {req}</span>;
    if (result === false) return <span className="flex items-center gap-1 text-[10px] font-extrabold text-orange-600 uppercase"><AlertTriangle className="w-3.5 h-3.5" />Drift — requires {req}</span>;
    return <span className="text-[10px] font-bold text-slate-400 uppercase">No rule defined</span>;
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 relative">

      {/* ━━━━ BLUE TOAST NOTIFICATION ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className={`fixed top-6 right-6 z-50 transition-all duration-500 ${toast ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4 pointer-events-none'}`}>
        <div className="flex items-center gap-3 px-5 py-3.5 bg-blue-600 text-white rounded-xl shadow-2xl shadow-blue-500/30 max-w-sm border border-blue-500">
          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 text-white" />
          </div>
          <p className="text-xs font-bold leading-snug">{toast}</p>
          <button onClick={() => setToast('')} className="ml-auto text-white/60 hover:text-white transition-colors">
            <XCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ━━━━ SECTION HEADER ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="mx-6 mt-6 mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-slate-800 tracking-tight uppercase">Developer Compliance Dashboard</h2>
          <p className="text-xs text-slate-500 font-semibold mt-0.5">Environment drift detection · Pre-flight enforcement · Git stream monitoring</p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`flex items-center gap-1.5 text-[10px] font-extrabold uppercase px-3 py-1.5 rounded-full border ${anyDrift ? 'bg-red-50 text-red-600 border-red-200' : 'bg-emerald-50 text-emerald-600 border-emerald-200'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${anyDrift ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`} />
            {anyDrift ? `${driftChecks.length} Drift${driftChecks.length !== 1 ? 's' : ''} Active` : 'All Systems Compliant'}
          </span>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION 1 · ADMIN SOURCE OF TRUTH — System Outline Configuration
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="mx-6 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-6 h-6 rounded-md bg-blue-600 flex items-center justify-center text-white text-[9px] font-black">01</span>
          <span className="text-[11px] font-extrabold text-blue-600 uppercase tracking-widest">Admin Source of Truth</span>
          <span className="h-px flex-1 bg-blue-100" />
          {user.role !== 'admin' && (
            <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase"><Lock className="w-3 h-3" />View Only</span>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          {/* Card header */}
          <div className="px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-blue-600 to-blue-700 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center backdrop-blur-sm">
                <FileText className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="font-extrabold text-white text-sm tracking-tight uppercase leading-none">Deploy Repository Environment Rules</h3>
                <p className="text-[10px] text-blue-200 font-bold uppercase mt-0.5">Persistent System Outline · Stored in MongoDB</p>
              </div>
            </div>
            {envConfig?.publishedBy && (
              <div className="text-right flex-shrink-0 bg-white/10 rounded-lg px-3 py-1.5">
                <span className="text-[9px] font-bold text-blue-200 block uppercase tracking-wider">Last Published By</span>
                <span className="text-[12px] font-extrabold text-white block">{envConfig.publishedBy}</span>
                {envConfig.publishedAt && (
                  <span className="text-[9px] text-blue-300 font-semibold">{fmtTs(envConfig.publishedAt)}</span>
                )}
              </div>
            )}
          </div>

          {/* Editor / viewer */}
          {user.role === 'admin' ? (
            <>
              <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-500" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500" />
                </div>
                <span className="text-[10px] font-bold text-slate-400 font-mono">system-outline.yaml</span>
                <div className="ml-auto flex items-center gap-1.5">
                  <span className="text-[9px] font-bold text-blue-400 bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 rounded uppercase">YAML</span>
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-800 px-2 py-0.5 rounded">{lineCount} lines</span>
                </div>
              </div>
              <div className="flex bg-slate-950">
                <div className="py-4 pr-3 pl-4 border-r border-slate-800 select-none flex-shrink-0 bg-slate-900/50">
                  {Array.from({ length: lineCount }, (_, i) => (
                    <div key={i} className="text-[11px] font-mono text-slate-600 leading-6 text-right">{i + 1}</div>
                  ))}
                </div>
                <textarea
                  value={configContent}
                  onChange={(e) => setConfigContent(e.target.value)}
                  spellCheck={false}
                  className="flex-1 bg-slate-950 text-slate-200 font-mono text-[12px] leading-6 p-4 outline-none resize-none min-h-[280px]"
                  style={{ caretColor: '#60a5fa', tabSize: 2 }}
                />
              </div>
              {configError && (
                <div className="px-5 py-2.5 bg-red-50 border-t border-red-200 text-xs font-bold text-red-600 flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5" />{configError}
                </div>
              )}
              <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Live rule — applies instantly to all developers on next commit</span>
                </div>
                <button
                  onClick={handlePublish}
                  disabled={configSaving}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 disabled:opacity-60 text-white font-extrabold text-xs uppercase tracking-wider rounded-lg shadow-lg shadow-blue-500/25 transition-all"
                >
                  {configSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  {configSaving ? 'Publishing…' : 'Publish System Rules'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center gap-3">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-slate-700" />
                  <div className="w-3 h-3 rounded-full bg-slate-700" />
                  <div className="w-3 h-3 rounded-full bg-slate-700" />
                </div>
                <span className="text-[10px] font-bold text-slate-400 font-mono">system-outline.yaml</span>
                <div className="ml-auto flex items-center gap-1.5 px-2 py-0.5 bg-yellow-500/10 border border-yellow-500/20 rounded">
                  <Lock className="w-2.5 h-2.5 text-yellow-400" />
                  <span className="text-[9px] font-bold text-yellow-400 uppercase">Read-Only</span>
                </div>
              </div>
              <pre className="bg-slate-950 text-slate-200 font-mono text-[12px] leading-6 p-4 overflow-auto max-h-[280px]">
                <SyntaxHighlight code={envConfig?.content || ''} />
              </pre>
            </>
          )}
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION 2 · SANDBOX TESTING ZONE — Interactive Validator + Submit
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="mx-6 mb-6">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center text-white text-[9px] font-black">02</span>
          <span className="text-[11px] font-extrabold text-indigo-600 uppercase tracking-widest">Sandbox Testing Zone</span>
          <span className="h-px flex-1 bg-indigo-100" />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

          {/* Live Sandbox Validator (client-side, no DB) */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-indigo-500 flex items-center justify-center shadow-md shadow-indigo-500/20">
                <Activity className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase leading-none">Live Sandbox Validator</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Instant client-side check · No database submission</p>
              </div>
              <div className="ml-auto flex items-center gap-1.5 px-2 py-1 bg-indigo-50 border border-indigo-100 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                <span className="text-[9px] font-extrabold text-indigo-600 uppercase">Live</span>
              </div>
            </div>
            <div className="p-6 flex flex-col gap-5">
              {[
                { key: 'node',   label: 'Node.js Version', placeholder: 'e.g. 20.11.0', value: sbNode,   set: setSbNode,   req: reqNode,   res: sbResults.node,   accent: 'text-emerald-600', border: 'focus:border-emerald-500 focus:ring-emerald-100' },
                { key: 'java',   label: 'Java Version',    placeholder: 'e.g. 17.0.9',  value: sbJava,   set: setSbJava,   req: reqJava,   res: sbResults.java,   accent: 'text-orange-500', border: 'focus:border-orange-500 focus:ring-orange-100'  },
                { key: 'python', label: 'Python Version',  placeholder: 'e.g. 3.11.0',  value: sbPython, set: setSbPython, req: reqPython, res: sbResults.python, accent: 'text-blue-600',  border: 'focus:border-blue-500 focus:ring-blue-100'     },
              ].map(({ key, label, placeholder, value, set, req, res, accent, border }) => (
                <div key={key} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className={`text-[10px] font-extrabold uppercase tracking-wide ${accent}`}>{label}</label>
                    {req && <span className="text-[9px] font-bold text-slate-400 font-mono bg-slate-100 px-1.5 py-0.5 rounded">Required: {req}</span>}
                  </div>
                  <div className="relative">
                    <input
                      type="text" value={value}
                      onChange={(e) => set(e.target.value)}
                      placeholder={placeholder}
                      className={`w-full px-4 py-3 pr-10 rounded-lg border text-sm font-bold font-mono text-slate-800 outline-none focus:ring-2 transition-all bg-slate-50 focus:bg-white ${
                        !value ? 'border-slate-200'
                        : res === true  ? 'border-emerald-400 bg-emerald-50/30'
                        : res === false ? 'border-orange-400 bg-orange-50/30'
                        : 'border-slate-200'
                      } ${border}`}
                    />
                    {value && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {res === true  && <CheckCircle2  className="w-4 h-4 text-emerald-500" />}
                        {res === false && <AlertTriangle className="w-4 h-4 text-orange-500" />}
                        {res === null  && <Info          className="w-4 h-4 text-slate-400"   />}
                      </div>
                    )}
                  </div>
                  <SandboxIndicator result={res} req={req} version={value} />
                </div>
              ))}

              {/* Summary strip */}
              {(sbNode || sbJava || sbPython) && (
                <div className={`flex items-center gap-3 p-3.5 rounded-xl border-2 ${
                  Object.values(sbResults).some(r => r === false)
                    ? 'bg-orange-50 border-orange-300'
                    : Object.values(sbResults).some(r => r === true)
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-slate-50 border-slate-200'
                }`}>
                  {Object.values(sbResults).some(r => r === false)
                    ? <><AlertTriangle className="w-4 h-4 text-orange-500 flex-shrink-0" /><span className="text-xs font-extrabold text-orange-700">⚠ Version mismatch detected — commit would be blocked</span></>
                    : Object.values(sbResults).some(r => r === true)
                    ? <><CheckCircle2  className="w-4 h-4 text-emerald-500 flex-shrink-0" /><span className="text-xs font-extrabold text-emerald-700">✓ Environment looks compliant — safe to commit</span></>
                    : <><Info className="w-4 h-4 text-slate-400 flex-shrink-0" /><span className="text-xs font-bold text-slate-500">No policy rules found for these runtimes</span></>
                  }
                </div>
              )}
            </div>
          </div>

          {/* Backend Submit Form */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-slate-700 flex items-center justify-center">
                <Terminal className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="font-extrabold text-slate-800 text-sm tracking-tight uppercase leading-none">Manual Submit to Enforcement Log</h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-0.5">Simulate a git commit check · Records to MongoDB</p>
              </div>
              <span className="text-[9px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-1 rounded-full uppercase">Manual</span>
            </div>
            <form onSubmit={handleRunCheck} className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Target Project</label>
                  <input type="text" value={targetProject} onChange={(e) => setTargetProject(e.target.value)} required
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-slate-400 transition-all bg-slate-50 focus:bg-white"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Device / Machine Name</label>
                  <input type="text" value={deviceName} onChange={(e) => setDeviceName(e.target.value)}
                    placeholder="e.g. MacBook-Pro-Alice"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold font-mono text-slate-800 outline-none focus:border-slate-400 transition-all bg-slate-50 focus:bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Local Runtime Versions</label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { label: 'Node.js', ph: 'e.g. 20.11.0', val: localNode,   set: setLocalNode,   req: true,  color: 'text-emerald-600' },
                    { label: 'Java',    ph: 'e.g. 17.0.9',  val: localJava,   set: setLocalJava,   req: false, color: 'text-orange-500' },
                    { label: 'Python',  ph: 'e.g. 3.11.0',  val: localPython, set: setLocalPython, req: false, color: 'text-blue-600'   },
                  ].map(({ label, ph, val, set, req, color }) => (
                    <div key={label} className="flex flex-col gap-1">
                      <div className={`text-[9px] font-extrabold uppercase ${color}`}>{label}{req && <span className="text-red-400 ml-0.5">*</span>}</div>
                      <input type="text" value={val} onChange={(e) => set(e.target.value)} required={req} placeholder={ph}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 text-[11px] font-bold font-mono text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-50 transition-all bg-slate-50 focus:bg-white"
                      />
                    </div>
                  ))}
                </div>
                <p className="text-[9px] text-slate-400 font-semibold mt-1.5">* Node.js required. Java and Python optional.</p>
              </div>
              <button type="submit" disabled={checkLoading}
                className="w-full py-3 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white font-extrabold text-xs uppercase tracking-wider rounded-lg flex items-center justify-center gap-2 transition-all"
              >
                {checkLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
                {checkLoading ? 'Running Enforcement Check…' : 'Submit & Log to Database'}
              </button>
            </form>

            {/* Inline result */}
            {checkResult && (
              <div className={`mx-6 mb-5 p-4 rounded-xl border-2 ${checkResult.status === 'pass' ? 'bg-emerald-50 border-emerald-300' : 'bg-red-50 border-red-400'}`}>
                <div className="flex items-center gap-2 mb-1">
                  {checkResult.status === 'pass' ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <XCircle className="w-5 h-5 text-red-500" />}
                  <span className={`text-sm font-extrabold uppercase ${checkResult.status === 'pass' ? 'text-emerald-700' : 'text-red-700'}`}>
                    {checkResult.status === 'pass' ? '✅ Compliant — Commit Allowed' : '⛔ Drift Detected — Commit Blocked'}
                  </span>
                </div>
                {checkResult.driftDetails?.length > 0 && (
                  <div className="mt-2 flex flex-col gap-1.5">
                    {checkResult.driftDetails.map((d, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs font-bold text-red-700">
                        <span className="bg-red-200 text-red-800 px-2 py-0.5 rounded text-[9px] font-extrabold uppercase flex-shrink-0">{runtimeLabel(d.runtime)}</span>
                        <span>Local <code className="font-mono">{d.local}</code> → Required <code className="font-mono">{d.required}</code></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
          SECTION 3 · LOCAL GIT ENFORCEMENT STREAM — Live Alert Feed
          ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
      <div className="mx-6 mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="w-6 h-6 rounded-md bg-red-600 flex items-center justify-center text-white text-[9px] font-black">03</span>
          <span className="text-[11px] font-extrabold text-red-600 uppercase tracking-widest">Backend Terminal Monitor</span>
          <span className="h-px flex-1 bg-red-100" />
          {anyDrift && (
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-red-600 uppercase">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-ping absolute inline-flex opacity-75" />
              <span className="w-2 h-2 rounded-full bg-red-500 relative inline-flex" />
              Live Blocked Alerts
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          {/* Stream header */}
          <div className="px-6 py-4 border-b border-slate-200 bg-slate-900 flex items-center gap-4 flex-wrap">
            <div className="w-9 h-9 rounded-lg bg-red-600/20 border border-red-500/30 flex items-center justify-center flex-shrink-0">
              <Terminal className="w-4 h-4 text-red-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-extrabold text-white text-sm tracking-tight">Local Git Enforcement Stream</h3>
                {anyDrift && (
                  <span className="text-[9px] font-black text-red-300 bg-red-600/20 border border-red-500/30 px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                    ● LIVE
                  </span>
                )}
                <span className="flex items-center gap-1 text-[9px] font-bold text-slate-500 ml-1">
                  <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
                  Auto-refreshes every 15s
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-semibold mt-0.5">
                Real git pre-commit hook events from developer machines · manual submissions below
              </p>
            </div>
            {/* Setup Guide button */}
            <button
              onClick={() => setShowSetupGuide(g => !g)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide border transition-all ${
                showSetupGuide
                  ? 'bg-blue-600 text-white border-blue-500'
                  : 'bg-slate-800 text-blue-400 border-blue-500/30 hover:bg-blue-600/20'
              }`}
            >
              <GitBranch className="w-3 h-3" />
              {showSetupGuide ? 'Hide' : 'Install Hook'}
            </button>
            {/* Filter tabs */}
            <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1">
              {[
                { id: 'all',   label: 'All',    count: envChecks.length },
                { id: 'drift', label: 'Blocked', count: driftChecks.length },
                { id: 'pass',  label: 'Passed',  count: envChecks.filter(c => c.status === 'pass').length },
              ].map(({ id, label, count }) => (
                <button key={id} onClick={() => setStreamFilter(id)}
                  className={`px-3 py-1.5 rounded text-[10px] font-extrabold uppercase transition-all ${
                    streamFilter === id ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label} <span className="ml-1 opacity-60">{count}</span>
                </button>
              ))}
            </div>
            {user.role === 'admin' && envChecks.length > 0 && (
              <button onClick={handleClearAll}
                className="text-[10px] font-bold text-red-400 hover:text-red-300 px-3 py-1.5 border border-red-500/30 hover:border-red-400/50 rounded-lg bg-red-600/10 hover:bg-red-600/20 transition-all flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" />Clear Log
              </button>
            )}
          </div>

          {/* ── SETUP GUIDE ACCORDION ──────────────────────────────────────── */}
          {showSetupGuide && (
            <div className="border-b border-slate-800 bg-slate-900 px-6 py-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-md bg-blue-600/30 border border-blue-500/30 flex items-center justify-center">
                  <GitBranch className="w-3.5 h-3.5 text-blue-400" />
                </div>
                <span className="text-xs font-extrabold text-blue-300 uppercase tracking-wider">Git Pre-commit Hook — Developer Setup Guide</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Step 1 */}
                <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center flex-shrink-0">1</span>
                    <span className="text-[11px] font-extrabold text-white uppercase">One-time Auth</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mb-3">Run setup once per machine to save your credentials</p>
                  <div className="bg-slate-950 rounded-lg p-3 border border-slate-700">
                    <pre className="text-[11px] font-mono text-emerald-400 whitespace-pre-wrap">{`node devex-hook/devex-setup.js`}</pre>
                  </div>
                  <p className="text-[9px] text-slate-500 mt-2">Saves token to ~/.devex-config.json</p>
                </div>

                {/* Step 2 */}
                <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center flex-shrink-0">2</span>
                    <span className="text-[11px] font-extrabold text-white uppercase">Install Hook</span>
                  </div>
                  <p className="text-[10px] text-slate-400 mb-3">Copy hook into your repo (once per repo)</p>
                  <div className="bg-slate-950 rounded-lg p-3 border border-slate-700 mb-2">
                    <div className="text-[9px] font-bold text-blue-400 uppercase mb-1">Mac / Linux</div>
                    <pre className="text-[10px] font-mono text-emerald-400 whitespace-pre-wrap">{`cp devex-hook/devex-preflight.js .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit`}</pre>
                  </div>
                  <div className="bg-slate-950 rounded-lg p-3 border border-slate-700">
                    <div className="text-[9px] font-bold text-yellow-400 uppercase mb-1">Windows (PowerShell)</div>
                    <pre className="text-[10px] font-mono text-emerald-400 whitespace-pre-wrap">{`Copy-Item devex-hook\devex-preflight.js .git\hooks\pre-commit`}</pre>
                  </div>
                </div>

                {/* Step 3 — what happens */}
                <div className="bg-slate-800 rounded-xl p-4 border border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[9px] font-black flex items-center justify-center flex-shrink-0">3</span>
                    <span className="text-[11px] font-extrabold text-white uppercase">How it works</span>
                  </div>
                  <div className="flex flex-col gap-2 text-[10px]">
                    {[
                      { icon: '1.', text: 'You run git commit in any IDE terminal', color: 'text-slate-300' },
                      { icon: '2.', text: 'Hook auto-detects Node, Java, Python versions', color: 'text-slate-300' },
                      { icon: '3.', text: 'Sends check to DevEx API → compared with System Outline in MongoDB', color: 'text-slate-300' },
                      { icon: '✓', text: 'PASS: commit proceeds normally', color: 'text-emerald-400' },
                      { icon: '⛔', text: 'DRIFT: commit is blocked + alert appears here', color: 'text-red-400' },
                    ].map((item, i) => (
                      <div key={i} className="flex gap-2">
                        <span className={`font-extrabold flex-shrink-0 ${item.color}`}>{item.icon}</span>
                        <span className={item.color}>{item.text}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 bg-slate-950 rounded-lg p-2.5 border border-slate-700">
                    <pre className="text-[10px] font-mono text-blue-400">{`git commit -m "feat: my update"
→ DevEx pre-flight check…
⛔ BLOCKED — node v21 ≠ required &lt;21`}</pre>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Stream body */}
          {streamItems.length === 0 ? (
            <div className="bg-slate-950 py-20 flex flex-col items-center">
              <Terminal className="w-10 h-10 text-slate-700 mb-3 stroke-1" />
              <p className="text-xs font-bold text-slate-600 uppercase tracking-wide">No enforcement events recorded yet</p>
              <p className="text-[10px] text-slate-700 font-semibold mt-1">Events appear here when developers run git commit with the hook installed</p>
              <button onClick={() => setShowSetupGuide(true)} className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-blue-600/20 border border-blue-500/30 text-blue-400 text-[10px] font-extrabold uppercase rounded-lg hover:bg-blue-600/30 transition-all">
                <GitBranch className="w-3 h-3" />View Hook Setup Guide
              </button>
            </div>
          ) : (
            <div className="bg-slate-950 divide-y divide-slate-800/50">
              {streamItems.map((check, idx) => {
                const isDrift = check.status === 'drift';
                const terminalOutput = isDrift ? buildTerminalOutput(check) : null;
                return (
                  <div key={check.id || idx} className={`relative overflow-hidden ${isDrift ? '' : 'opacity-60'}`}>
                    {/* CRIMSON top accent bar for blocked alerts */}
                    {isDrift && (
                      <div className="h-1 w-full bg-gradient-to-r from-red-600 via-rose-500 to-red-600" />
                    )}
                    {!isDrift && (
                      <div className="h-0.5 w-full bg-emerald-600/30" />
                    )}

                    <div className={`px-6 py-5 ${isDrift ? 'bg-red-950/20' : 'bg-emerald-950/10'}`}>
                      {/* Alert row header */}
                      <div className="flex items-start gap-4">
                        {/* Icon */}
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg ${
                          isDrift
                            ? 'bg-gradient-to-br from-red-600 to-rose-700 shadow-red-900/50'
                            : 'bg-gradient-to-br from-emerald-600 to-teal-700 shadow-emerald-900/50'
                        }`}>
                          {isDrift
                            ? <ShieldAlert className="w-5 h-5 text-white" />
                            : <CheckCircle2 className="w-5 h-5 text-white" />
                          }
                        </div>

                        {/* Alert content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                            {isDrift ? (
                              <span className="text-[10px] font-black text-white bg-red-600 px-2.5 py-1 rounded shadow-sm uppercase tracking-widest">
                                ⛔ LIVE BLOCKED STATUS ALERT
                              </span>
                            ) : (
                              <span className="text-[10px] font-black text-emerald-300 bg-emerald-700/30 border border-emerald-600/30 px-2.5 py-1 rounded uppercase tracking-wider">
                                ✓ COMMIT AUTHORIZED
                              </span>
                            )}
                            <span className="text-[9px] font-bold text-slate-500 uppercase">{fmtTs(check.timestamp)}</span>
                          </div>

                          {isDrift ? (
                            <p className="text-sm font-bold text-red-200 leading-relaxed mb-2">
                              <span className="text-red-400 font-extrabold">{check.developerName}</span>
                              {' '}attempted a git commit on{' '}
                              <code className="bg-red-900/40 border border-red-700/50 px-1.5 py-0.5 rounded text-red-300 font-mono text-[11px]">
                                {check.deviceName || `${check.developerUsername}-machine.local`}
                              </code>
                              {check.driftDetails?.[0] && (
                                <>
                                  {' — '}local{' '}
                                  <span className="text-white font-extrabold">{runtimeLabel(check.driftDetails[0].runtime)}</span>
                                  {' '}
                                  <code className="bg-red-900/40 border border-red-700/50 px-1.5 py-0.5 rounded text-orange-300 font-mono text-[11px]">{check.driftDetails[0].local}</code>
                                  {' does not satisfy policy '}
                                  <code className="bg-red-900/40 border border-red-700/50 px-1.5 py-0.5 rounded text-yellow-300 font-mono text-[11px]">{check.driftDetails[0].required}</code>
                                </>
                              )}
                            </p>
                          ) : (
                            <p className="text-xs font-bold text-emerald-400 mb-2">
                              <span className="text-emerald-300 font-extrabold">{check.developerName}</span> — environment validated on{' '}
                              <code className="bg-emerald-900/30 px-1.5 py-0.5 rounded text-emerald-400 font-mono text-[11px]">
                                {check.deviceName || `${check.developerUsername}-machine.local`}
                              </code>
                              . Commit authorized.
                            </p>
                          )}

                          {/* Meta badges */}
                          <div className="flex flex-wrap items-center gap-2 mb-3">
                            <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase">
                              <span className="text-slate-600">📁</span>{check.targetProject}
                            </span>
                            <span className="text-slate-700">·</span>
                            <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase">
                              <span className="text-slate-600">💻</span>{check.deviceName || `${check.developerUsername}-machine`}
                            </span>
                            <span className="text-slate-700">·</span>
                            <span className="flex items-center gap-1 text-[9px] font-bold text-slate-400 uppercase">
                              <span className="text-slate-600">👤</span>@{check.developerUsername}
                            </span>
                            {/* Version pills */}
                            {check.localEnv?.node && (
                              <span className={`text-[9px] font-extrabold font-mono px-2 py-0.5 rounded border ${
                                check.driftDetails?.some(d => d.runtime === 'node')
                                  ? 'text-red-400 bg-red-900/30 border-red-700/40'
                                  : 'text-emerald-400 bg-emerald-900/30 border-emerald-700/40'
                              }`}>node v{check.localEnv.node.replace(/^v/, '')}</span>
                            )}
                            {check.localEnv?.java && (
                              <span className="text-[9px] font-extrabold font-mono px-2 py-0.5 rounded border text-slate-400 bg-slate-800 border-slate-700">java {check.localEnv.java}</span>
                            )}
                            {check.localEnv?.python && (
                              <span className="text-[9px] font-extrabold font-mono px-2 py-0.5 rounded border text-slate-400 bg-slate-800 border-slate-700">python {check.localEnv.python}</span>
                            )}
                          </div>

                          {/* Terminal error output (drift only) */}
                          {isDrift && terminalOutput && (
                            <div className="mt-3 rounded-lg overflow-hidden border border-slate-700/60">
                              {/* Terminal title bar */}
                              <div className="px-4 py-2 bg-slate-800 flex items-center gap-2 border-b border-slate-700">
                                <div className="flex gap-1.5">
                                  <div className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
                                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
                                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" />
                                </div>
                                <span className="text-[9px] font-bold text-slate-400 font-mono ml-1">
                                  {check.deviceName || `${check.developerUsername}-machine`} — bash — git commit
                                </span>
                                <span className="ml-auto text-[9px] font-bold text-red-400 uppercase bg-red-900/30 border border-red-700/30 px-2 py-0.5 rounded">
                                  EXIT CODE 1
                                </span>
                              </div>
                              {/* Terminal output */}
                              <pre className="bg-slate-950 text-slate-300 font-mono text-[10px] leading-5 p-4 overflow-x-auto whitespace-pre">
                                {terminalOutput.split('\n').map((line, li) => {
                                  let cls = 'text-slate-400';
                                  if (line.startsWith('$'))                         cls = 'text-blue-400 font-bold';
                                  else if (line.startsWith('⛔'))                   cls = 'text-red-400 font-extrabold';
                                  else if (line.startsWith('━'))                    cls = 'text-slate-700';
                                  else if (line.startsWith('✗'))                    cls = 'text-orange-400 font-bold';
                                  else if (line.startsWith('   Local'))             cls = 'text-yellow-400';
                                  else if (line.startsWith('   Required'))          cls = 'text-emerald-400';
                                  else if (line.startsWith('Commit aborted'))       cls = 'text-red-300 font-bold';
                                  else if (line.startsWith('hint:'))                cls = 'text-blue-400';
                                  else if (line.startsWith('error:'))               cls = 'text-red-500 font-extrabold';
                                  else if (line.startsWith('Developer') || line.startsWith('Machine') || line.startsWith('Project') || line.startsWith('Timestamp')) cls = 'text-slate-300';
                                  return <span key={li} className={`block ${cls}`}>{line}</span>;
                                })}
                              </pre>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </div>

    </div>
  );
}



// =============================================================================
// VIEW 6 · LIVE CODEBASE PARSER & BREAKING CHANGE MONITOR
// =============================================================================

// ─── Graph constants ──────────────────────────────────────────────────────────
const NODE_W = 210;
const NODE_H = 134;
const CANVAS_W = 1560;
const CANVAS_H = 840;

// ─── BFS downstream impact ────────────────────────────────────────────────────
function bfsImpact(targetId, edges) {
  const affectedNodes = new Set();
  const affectedEdges = new Set();
  const queue = [targetId];
  const visited = new Set([targetId]);
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const e of edges) {
      if (e.from === cur) {
        affectedEdges.add(e.id);
        if (!visited.has(e.to)) {
          visited.add(e.to);
          affectedNodes.add(e.to);
          queue.push(e.to);
        }
      }
    }
  }
  return { affectedNodes, affectedEdges };
}

// ─── SVG cubic-bezier edge path ───────────────────────────────────────────────
function liveEdgePath(fn, tn) {
  const x1 = fn.x + NODE_W, y1 = fn.y + NODE_H / 2;
  const x2 = tn.x,          y2 = tn.y + NODE_H / 2;
  const t = Math.min(Math.abs(x2 - x1) * 0.44, 170);
  return `M${x1},${y1} C${x1+t},${y1} ${x2-t},${y2} ${x2},${y2}`;
}



// =============================================================================
// COMPONENT: DependencyGraphView
// =============================================================================
function DependencyGraphView({ user, onEventLog }) {
  // ── Graph state (populated from real API) ──────────────────────────────────
  const [gNodes,       setGNodes]       = useState([]);
  const [gEdges,       setGEdges]       = useState([]);
  const [commitFeed,   setCommitFeed]   = useState([]);
  const [currentDiff,  setCurrentDiff]  = useState('');
  const [graphLoading, setGraphLoading] = useState(true);
  const [graphError,   setGraphError]   = useState('');

  // ── UI state ──────────────────────────────────────────────────────────────
  const [scanning,      setScanning]     = useState(false);
  const [scanCount,     setScanCount]    = useState(0);
  const [lastScan,      setLastScan]     = useState('never');
  const [activeAlert,   setActiveAlert]  = useState(null);
  const [activeCommit,  setActiveCommit] = useState(null);
  const [showDiff,      setShowDiff]     = useState(false);
  const [analysis,      setAnalysis]     = useState(null);
  const [alertDismissed,setAlertDismissed] = useState(false);
  const [notifSent,     setNotifSent]    = useState(false);
  const [scale,         setScale]        = useState(0.72);
  const [pan,           setPan]          = useState({ x: 10, y: 10 });
  const [dragNode,      setDragNode]     = useState(null);
  const [panning,       setPanning]      = useState(false);
  const [panStart,      setPanStart]     = useState(null);
  const containerRef = useRef(null);

  // ── Load topology + commits on mount ──────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setGraphLoading(true);
      setGraphError('');
      try {
        const [topo, commits] = await Promise.all([
          graphAPI.getTopology(),
          graphAPI.getCommits(),
        ]);
        if (cancelled) return;
        setGNodes(topo.nodes || []);
        setGEdges(topo.edges || []);
        setCommitFeed(commits || []);
        setLastScan(topo.builtAt ? new Date(topo.builtAt).toLocaleTimeString() : 'just now');
        // Auto-select first breaking commit if any
        const breaking = (commits || []).find(c => c.status === 'breaking' || c.status === 'warning');
        if (breaking) selectCommitData(breaking, topo.edges || []);
      } catch (e) {
        if (!cancelled) setGraphError(e.message);
      } finally {
        if (!cancelled) setGraphLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Select a commit: highlight impact + load real diff ────────────────────
  const selectCommitData = (commit, edges) => {
    setActiveCommit(commit.id);
    setNotifSent(false);
    setAlertDismissed(false);
    setCurrentDiff('');
    if (commit.alert) {
      setActiveAlert(commit);
      setAnalysis({
        affectedNodes: new Set(commit.alert.affectedNodeIds),
        affectedEdges: new Set(commit.alert.affectedEdgeIds),
        targetNodeId:  commit.alert.targetNodeId,
      });
      // Load real git diff asynchronously for diff panel
      const rawHash = commit.hash.replace(/^#/, '');
      graphAPI.getDiff(rawHash)
        .then(r => setCurrentDiff(r.diff || '(no diff)'))
        .catch(() => setCurrentDiff('(could not load diff)'));
    } else {
      setActiveAlert(null);
      setAnalysis(null);
    }
  };

  // ── Force full re-scan (real API call) ───────────────────────────────────
  const handleRescan = async () => {
    setScanning(true);
    setScanCount(0);
    setGraphError('');
    const tick = setInterval(() => setScanCount(c => c < 4 ? c + 1 : 4), 600);
    try {
      const result = await graphAPI.triggerScan();
      clearInterval(tick);
      setScanning(false);
      setLastScan('just now');
      if (result.topology) {
        setGNodes(result.topology.nodes || []);
        setGEdges(result.topology.edges || []);
      }
      if (result.commits) {
        setCommitFeed(result.commits);
        const breaking = result.commits.find(c => c.status === 'breaking' || c.status === 'warning');
        if (breaking) selectCommitData(breaking, result.topology?.edges || gEdges);
      }
      if (onEventLog) onEventLog(
        user.name,
        `triggered graph re-scan (${result.newlyAnalyzed || 0} new commits analyzed)`,
        'ImpactAnalyzer'
      );
    } catch (e) {
      clearInterval(tick);
      setScanning(false);
      setGraphError('Scan failed: ' + e.message);
    }
  };

  // Alias for backward-compat with click handler
  const selectCommit = (commit) => selectCommitData(commit, gEdges);

  // ── Canvas drag / pan / zoom ─────────────────────────────────────────────
  const onNodeMouseDown = (e, nodeId) => {
    e.stopPropagation();
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left - pan.x) / scale;
    const ny = (e.clientY - rect.top  - pan.y) / scale;
    const node = gNodes.find(n => n.id === nodeId);
    setDragNode({ nodeId, ox: nx - node.x, oy: ny - node.y });
  };
  const onCanvasMouseDown = (e) => {
    if (dragNode) return;
    setPanning(true);
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };
  const onMouseMove = (e) => {
    if (dragNode) {
      const rect = containerRef.current.getBoundingClientRect();
      const nx = (e.clientX - rect.left - pan.x) / scale - dragNode.ox;
      const ny = (e.clientY - rect.top  - pan.y) / scale - dragNode.oy;
      setGNodes(prev => prev.map(n => n.id === dragNode.nodeId ? { ...n, x: nx, y: ny } : n));
    } else if (panning && panStart) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
    }
  };
  const onMouseUp = () => { setDragNode(null); setPanning(false); setPanStart(null); };
  const onWheel   = (e) => {
    e.preventDefault();
    setScale(s => Math.min(2, Math.max(0.3, s * (e.deltaY > 0 ? 0.9 : 1.1))));
  };
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // ── Helpers ─────────────────────────────────────────────────────────────
  const isTarget   = (id) => analysis?.targetNodeId === id;
  const isAffected = (id) => analysis?.affectedNodes?.has(id);
  const isEdgeHot  = (id) => analysis?.affectedEdges?.has(id);

  const bindingClr = (binding) =>
    binding === 'http'         ? '#3b82f6' :
    binding === 'field-import' ? '#8b5cf6' : '#10b981';

  const affectedOwners = activeAlert?.alert
    ? [...new Set(
        (activeAlert.alert.affectedNodeIds || []).slice(0, 3)
          .map(id => gNodes.find(n => n.id === id)?.owner)
          .filter(Boolean)
      )]
    : [];

  return (
    <div className="h-full flex flex-col overflow-hidden relative" style={{ userSelect:'none', background:'#020617' }}>

      {/* ── CSS Animations ── */}
      <style>{`
        @keyframes liveRipple{0%{box-shadow:0 0 0 0 rgba(239,68,68,.8),0 0 0 0 rgba(239,68,68,.4)}55%{box-shadow:0 0 0 10px rgba(239,68,68,.15),0 0 0 20px rgba(239,68,68,.05)}100%{box-shadow:0 0 0 14px rgba(239,68,68,0),0 0 0 28px rgba(239,68,68,0)}}
        .live-ripple{animation:liveRipple 1.3s ease-out infinite;border:2px solid #ef4444!important;}
        @keyframes liveRisk{0%,100%{border-color:rgba(239,68,68,.45)}50%{border-color:#ef4444;box-shadow:0 0 16px rgba(239,68,68,.35)}}
        .live-atrisk{animation:liveRisk 1.15s ease-in-out infinite;border:2px solid #ef4444!important;}
        @keyframes liveEdge{0%,100%{stroke-opacity:1}50%{stroke-opacity:.4}}
        .live-edge-hot{animation:liveEdge 1.05s ease-in-out infinite;}
        @keyframes scanPulse{0%,100%{opacity:1}50%{opacity:.4}}
        .scan-pulse{animation:scanPulse .8s ease-in-out infinite;}
        @keyframes slideDown{from{transform:translateY(-20px);opacity:0}to{transform:translateY(0);opacity:1}}
        .slide-down{animation:slideDown .35s ease-out;}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
        .shimmer{background:linear-gradient(90deg,#1e293b 25%,#334155 50%,#1e293b 75%);background-size:200% 100%;animation:shimmer 1.5s infinite;}
      `}</style>

      {/* ══════════════════════════════════════════════════════════════════════
          AST ENGINE STATUS HEADER
          ══════════════════════════════════════════════════════════════════ */}
      <div className="flex-shrink-0 bg-slate-900 border-b border-slate-800 px-5 py-3 z-10">
        <div className="flex items-center gap-4 flex-wrap">

          {/* Engine status badge */}
          <div className="flex items-center gap-2.5 bg-slate-800/70 border border-slate-700 rounded-xl px-4 py-2">
            <div className="relative flex-shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 block" />
              <span className="w-2 h-2 rounded-full bg-emerald-400 block absolute inset-0 animate-ping opacity-60" />
            </div>
            <div>
              <div className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-widest leading-none">Scanner Engine: Active</div>
              <div className="text-[9px] text-slate-500 font-semibold mt-0.5">Babel / JavaParser AST Stream</div>
            </div>
          </div>

          {/* Repos scanned */}
          <div className="flex items-center gap-2 bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-2">
            <Database className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
            <div>
              <div className="text-[10px] font-extrabold text-white uppercase tracking-wider leading-none">
                Repositories Scanned: {scanning ? `${scanCount} / 4` : '4 / 4'}
              </div>
              <div className="text-[9px] text-slate-500 font-semibold mt-0.5">
                {scanning ? <span className="scan-pulse text-yellow-400">Scanning in progress…</span> : 'All repos indexed'}
              </div>
            </div>
          </div>

          {/* Last commit */}
          <div className="flex items-center gap-2 bg-slate-800/50 border border-slate-700 rounded-xl px-4 py-2">
            <GitBranch className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
            <div>
              <div className="text-[10px] font-extrabold text-white uppercase tracking-wider leading-none">
                Last Commit Analyzed: {lastScan}
              </div>
              <div className="text-[9px] text-slate-500 font-semibold mt-0.5">
                by Piyush Shelar &nbsp;·&nbsp; Commit #8f32a1
              </div>
            </div>
          </div>

          {/* Scan progress bar (during active scan) */}
          {scanning && (
            <div className="flex items-center gap-2">
              <div className="w-32 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-blue-500 to-violet-500 rounded-full transition-all duration-500"
                  style={{ width: `${(scanCount / 4) * 100}%` }} />
              </div>
              <span className="text-[10px] text-blue-400 font-bold">{Math.round((scanCount/4)*100)}%</span>
            </div>
          )}

          {/* Re-scan button */}
          <div className="ml-auto flex items-center gap-2">
            <button onClick={() => setScale(s => Math.min(2, s+0.1))} className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 rounded-lg transition-all"><ZoomIn className="w-3.5 h-3.5"/></button>
            <button onClick={() => setScale(s => Math.max(0.3,s-0.1))} className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 rounded-lg transition-all"><ZoomOut className="w-3.5 h-3.5"/></button>
            <span className="text-[10px] font-bold text-slate-500 bg-slate-800 px-2 py-1 rounded border border-slate-700">{Math.round(scale*100)}%</span>
            <button
              onClick={handleRescan}
              disabled={scanning}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-[10px] uppercase tracking-widest rounded-xl shadow-lg shadow-blue-500/20 transition-all"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'Scanning…' : 'Force Full Re-Scan'}
            </button>
          </div>
        </div>

        {/* Legend strip */}
        <div className="flex items-center gap-4 mt-2.5 pt-2.5 border-t border-slate-800/60">
          <span className="text-[9px] font-extrabold text-slate-600 uppercase tracking-widest">Edge Types:</span>
          {[['HTTP Binding','#3b82f6'],['Field Import','#8b5cf6'],['DB Read/Write','#10b981']].map(([lbl,clr]) => (
            <div key={lbl} className="flex items-center gap-1.5">
              <span className="w-6 h-0.5 rounded-full flex-shrink-0" style={{background:clr}}/>
              <span className="text-[9px] font-bold text-slate-600">{lbl}</span>
            </div>
          ))}
          <span className="ml-auto text-[9px] font-extrabold text-slate-600 uppercase tracking-widest">Node Types:</span>
          {[['MongoDB','#10b981'],['Node.js','#3b82f6'],['Java Spring','#f97316'],['Express GW','#8b5cf6'],['Client App','#06b6d4']].map(([lbl,clr]) => (
            <div key={lbl} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{background:clr+'33',border:`1px solid ${clr}66`}}/>
              <span className="text-[9px] font-bold text-slate-600">{lbl}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          BREAKING CHANGE ALERT BANNER
          ══════════════════════════════════════════════════════════════════ */}
      {activeAlert?.alert && !alertDismissed && (
        <div className="flex-shrink-0 slide-down z-20 mx-4 mt-3 rounded-xl border-2 border-red-500/60 bg-red-950/30 shadow-xl shadow-red-500/15 overflow-hidden">
          {/* Alert header */}
          <div className="flex items-center gap-3 px-4 py-2.5 bg-red-900/30 border-b border-red-500/30">
            <div className="flex items-center gap-2 flex-1">
              <span className="text-[9px] font-black text-white bg-red-600 px-2 py-0.5 rounded uppercase tracking-widest flex-shrink-0 animate-pulse">
                ⛔ BREAKING SCHEMA CHANGE DETECTED
              </span>
              <span className="text-[10px] font-extrabold text-red-300 uppercase tracking-widest">
                {activeAlert.alert.severity} SEVERITY
              </span>
              <span className="text-[10px] text-slate-500 font-semibold">·</span>
              <code className="text-[10px] font-mono text-red-200">{activeAlert.alert.file}</code>
              <span className="text-[10px] text-slate-500 font-semibold">&nbsp;·&nbsp; Commit</span>
              <code className="text-[10px] font-mono text-orange-300">{activeAlert.hash}</code>
              <span className="text-[10px] text-slate-500">&nbsp;by <strong className="text-slate-300">{activeAlert.author}</strong></span>
            </div>
            <button onClick={() => setAlertDismissed(true)} className="p-1 hover:bg-red-800/40 rounded text-red-400 hover:text-white transition-all flex-shrink-0"><X className="w-3.5 h-3.5"/></button>
          </div>
          {/* Alert details row */}
          <div className="flex items-start gap-4 px-4 py-3 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Change Detail</div>
              <p className="text-xs font-semibold text-red-200 leading-relaxed">
                <code className="text-red-300 bg-red-900/40 px-1 rounded">{activeAlert.alert.changeType.replace('_',' ')}</code>
                {' '}— Field <code className="text-orange-300 bg-orange-900/20 px-1 rounded">{activeAlert.alert.field}</code> removed from{' '}
                <code className="text-red-200">{activeAlert.alert.file}</code>.
                {' '}{activeAlert.alert.description}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 px-4 py-3 bg-red-900/30 rounded-xl border border-red-500/30">
              <AlertOctagon className="w-5 h-5 text-red-400 flex-shrink-0" />
              <div>
                <div className="text-xl font-black text-red-300 leading-none">{activeAlert.alert.atRiskCount}</div>
                <div className="text-[9px] font-extrabold text-red-500 uppercase">Services At Risk</div>
              </div>
            </div>
          </div>
          {/* Impact mitigation bar */}
          <div className="flex items-center gap-3 px-4 py-3 bg-slate-900/60 border-t border-slate-800/60 flex-wrap">
            <div className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest flex-shrink-0">Affected Engineers:</div>
            {affectedOwners.map(owner => (
              <div key={owner} className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-full px-2.5 py-1">
                <div className="w-4 h-4 rounded-full bg-blue-600 text-[8px] font-black text-white flex items-center justify-center flex-shrink-0">
                  {owner.split(' ').map(n=>n[0]).join('')}
                </div>
                <span className="text-[10px] font-bold text-slate-300">{owner}</span>
              </div>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => {
                  setShowDiff(true);
                  if (onEventLog) onEventLog(user.name, 'viewed AST diff for commit ' + activeAlert.hash, 'ImpactAnalyzer');
                }}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 font-extrabold text-[10px] uppercase tracking-wider rounded-lg transition-all"
              >
                <Code className="w-3 h-3" />View Code Diff & AST Trace
              </button>
              <button
                onClick={() => {
                  setNotifSent(true);
                  if (onEventLog) onEventLog(user.name, 'triggered team intimation alert for commit ' + activeAlert.hash, 'ImpactAnalyzer');
                }}
                disabled={notifSent}
                className={`flex items-center gap-1.5 px-4 py-2 font-extrabold text-[10px] uppercase tracking-wider rounded-lg transition-all shadow-lg ${
                  notifSent
                    ? 'bg-emerald-600/20 border border-emerald-500/30 text-emerald-400 cursor-default'
                    : 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-500/20'
                }`}
              >
                <Bell className="w-3 h-3" />
                {notifSent ? '✓ Alert Sent to Team' : 'Trigger Intimation Alert to Team'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          MAIN BODY: GRAPH + COMMIT FEED
          ══════════════════════════════════════════════════════════════════ */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">

        {/* ─── Live Dependency Graph Canvas ─── */}
        <div
          ref={containerRef}
          className="flex-1 relative overflow-hidden"
          style={{ cursor: panning||dragNode?'grabbing':'grab', background:'radial-gradient(ellipse at 25% 35%,rgba(139,92,246,.05) 0%,transparent 55%),#020617' }}
          onMouseDown={onCanvasMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp}
        >
          {/* Dot grid */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{opacity:.14}}>
            <defs><pattern id="lg" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#475569"/></pattern></defs>
            <rect width="100%" height="100%" fill="url(#lg)"/>
          </svg>

          <div style={{ transform:`translate(${pan.x}px,${pan.y}px) scale(${scale})`, transformOrigin:'0 0', width:CANVAS_W, height:CANVAS_H, position:'relative' }}>
            {/* SVG edges */}
            <svg style={{ position:'absolute',top:0,left:0,width:CANVAS_W,height:CANVAS_H,overflow:'visible',pointerEvents:'none' }}>
              <defs>
                <marker id="larr"     markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3z" fill="#1e293b"/></marker>
                <marker id="larr-hot" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3z" fill="#dc2626"/></marker>
                <filter id="lg-red"><feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
              </defs>
              {gEdges.map(edge => {
                const fn = gNodes.find(n => n.id === edge.from);
                const tn = gNodes.find(n => n.id === edge.to);
                if (!fn || !tn) return null;
                const hot  = isEdgeHot(edge.id);
                const clr  = hot ? '#dc2626' : bindingClr(edge.binding);
                const path = liveEdgePath(fn, tn);
                const mx   = (fn.x + NODE_W + tn.x) / 2;
                const my   = (fn.y + NODE_H / 2 + tn.y + NODE_H / 2) / 2;
                return (
                  <g key={edge.id}>
                    {hot && <path d={path} stroke="#dc2626" strokeWidth="6" fill="none" strokeOpacity=".16" filter="url(#lg-red)"/>}
                    <path d={path} stroke={clr} strokeWidth={hot?2.5:1.5} fill="none" strokeOpacity={hot?1:.6}
                      strokeDasharray={edge.binding==='field-import'?'5,3':'none'}
                      markerEnd={hot?'url(#larr-hot)':'url(#larr)'} className={hot?'live-edge-hot':''}/>
                    {/* Edge label */}
                    <rect x={mx-46} y={my-8} width="92" height="14" rx="4" fill={hot?'rgba(220,38,38,.12)':'rgba(15,23,42,.85)'} stroke={clr} strokeOpacity=".35" strokeWidth="0.8"/>
                    <text x={mx} y={my+2.5} textAnchor="middle" fontSize="8" fontFamily="'JetBrains Mono',monospace" fontWeight="700" fill={hot?'#fca5a5':clr} fillOpacity={hot?1:.8}>{edge.label}</text>
                  </g>
                );
              })}
            </svg>

            {/* Node cards */}
            {gNodes.map(node => {
              const isT = isTarget(node.id);
              const isA = isAffected(node.id);
              return (
                <div key={node.id}
                  onMouseDown={e => onNodeMouseDown(e, node.id)}
                  className={`absolute rounded-xl overflow-hidden cursor-grab active:cursor-grabbing transition-all duration-200 ${
                    isT ? 'live-ripple shadow-2xl shadow-red-500/40 z-20' :
                    isA ? 'live-atrisk shadow-xl shadow-red-500/25 z-10'  :
                    'border border-slate-800 shadow-lg shadow-black/50 hover:border-slate-600 z-0'
                  }`}
                  style={{ left:node.x, top:node.y, width:NODE_W, height:NODE_H, background:'#0f172a' }}
                >
                  {/* Top accent line */}
                  <div className="h-0.5 w-full" style={{background:isT||isA?'#dc2626':node.typeClr}}/>

                  {/* Card header */}
                  <div className="px-2.5 py-1.5 flex items-center gap-1.5 border-b" style={{background:`${isT||isA?'#dc2626':''+node.typeClr}12`,borderColor:`${isT||isA?'#dc2626':node.typeClr}22`}}>
                    <span className="text-[8px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded flex-shrink-0 truncate"
                      style={{background:`${node.typeClr}20`,color:node.typeClr,maxWidth:'120px'}}>{node.techBadge}</span>
                    {isT && <span className="text-[8px] font-black text-red-300 bg-red-600/20 border border-red-500/30 px-1.5 py-0.5 rounded ml-auto flex-shrink-0">ORIGIN</span>}
                    {isA && <span className="text-[8px] font-black text-red-300 bg-red-600/20 border border-red-500/30 px-1.5 py-0.5 rounded ml-auto animate-pulse flex-shrink-0">AT RISK</span>}
                    {!isT && !isA && analysis && <span className="text-[8px] font-extrabold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded ml-auto flex-shrink-0">SAFE</span>}
                  </div>

                  {/* Card body */}
                  <div className="px-2.5 pt-1.5 pb-1">
                    <div className="text-[11px] font-extrabold text-white leading-tight mb-1.5">{node.label}</div>
                    <div className="flex flex-col gap-0.5">
                      {node.items.slice(0,4).map((item,i) => (
                        <div key={i} className="flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full flex-shrink-0" style={{background: isT && item.includes('paymentToken') ? '#ef4444' : node.typeClr+'99'}}/>
                          <code className={`text-[8px] font-mono truncate ${isT && item.includes('paymentToken') ? 'text-red-400 line-through' : 'text-slate-500'}`}>{item}</code>
                          {isT && item.includes('paymentToken') && <span className="text-[7px] text-red-500 font-black ml-auto flex-shrink-0">REMOVED</span>}
                        </div>
                      ))}
                      {node.items.length > 4 && <span className="text-[8px] text-slate-700 font-bold pl-2">+{node.items.length-4} more</span>}
                    </div>
                    <div className="mt-1.5 pt-1 border-t border-slate-800/60 flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-slate-700 text-[6px] font-bold text-slate-400 flex items-center justify-center flex-shrink-0">{node.owner.split(' ').map(n=>n[0]).join('')}</div>
                      <span className="text-[8px] text-slate-600 truncate">{node.owner}</span>
                      <code className="text-[7px] text-slate-700 font-mono ml-auto truncate">{node.file.split('/').pop()}</code>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ─── Live Commit Feed Panel ─── */}
        <div className="w-80 bg-slate-900 border-l border-slate-800 flex flex-col flex-shrink-0 z-10">
          <div className="px-4 py-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="relative flex-shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 block"/>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 block absolute inset-0 animate-ping opacity-50"/>
              </div>
              <span className="text-[10px] font-extrabold text-white uppercase tracking-widest">Live Code Drift Feed</span>
            </div>
            <p className="text-[9px] text-slate-500 font-semibold mt-0.5">Real-time commit & AST parse results</p>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
            {commitFeed.map(commit => (
              <div
                key={commit.id}
                onClick={() => selectCommitData(commit, gEdges)}
                className={`px-4 py-3 cursor-pointer transition-all ${
                  activeCommit === commit.id
                    ? commit.status === 'breaking' ? 'bg-red-950/40 border-l-2 border-red-500' :
                      commit.status === 'warning'  ? 'bg-orange-950/20 border-l-2 border-orange-500' :
                      'bg-slate-800/60 border-l-2 border-blue-500'
                    : 'hover:bg-slate-800/30 border-l-2 border-transparent'
                }`}
              >
                {/* Commit header */}
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-[8px] font-black text-white flex items-center justify-center flex-shrink-0">{commit.avatar}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <code className="text-[9px] font-mono text-violet-400">{commit.hash}</code>
                      {commit.status === 'breaking' && (
                        <span className="text-[7px] font-black text-white bg-red-600 px-1.5 py-0.5 rounded uppercase tracking-wide animate-pulse">BREAKING</span>
                      )}
                      {commit.status === 'warning' && (
                        <span className="text-[7px] font-black text-white bg-orange-500 px-1.5 py-0.5 rounded uppercase tracking-wide">WARNING</span>
                      )}
                      {commit.status === 'clean' && (
                        <span className="text-[7px] font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded uppercase">CLEAN</span>
                      )}
                    </div>
                    <div className="text-[9px] text-slate-500">{commit.author} · {commit.time}</div>
                  </div>
                </div>
                <p className="text-[10px] text-slate-300 font-semibold leading-relaxed mb-1.5 pl-7">{commit.message}</p>
                <div className="flex flex-wrap gap-1 pl-7">
                  {commit.files.map(f => (
                    <code key={f} className={`text-[8px] font-mono px-1.5 py-0.5 rounded border ${
                      commit.status === 'breaking' ? 'text-red-300 bg-red-900/20 border-red-800/30' :
                      commit.status === 'warning'  ? 'text-orange-300 bg-orange-900/20 border-orange-800/30' :
                      'text-slate-500 bg-slate-800/60 border-slate-700/50'
                    }`}>{f}</code>
                  ))}
                </div>

                {/* Alert mini-summary for breaking commits */}
                {commit.alert && (
                  <div className={`mt-2 ml-7 p-2 rounded-lg border text-[9px] ${
                    commit.status === 'breaking' ? 'bg-red-950/40 border-red-800/40 text-red-300' : 'bg-orange-950/30 border-orange-800/30 text-orange-300'
                  }`}>
                    <div className="font-extrabold uppercase tracking-wide mb-0.5">{commit.alert.changeType.replace(/_/g,' ')}</div>
                    <div className="text-slate-400 leading-relaxed">{commit.alert.atRiskCount} services at risk of crash</div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Feed footer stats */}
          <div className="px-4 py-3 border-t border-slate-800 grid grid-cols-3 gap-2">
            {[
              { label: 'Commits', value: commitFeed.length, clr: 'text-blue-400' },
              { label: 'Breaking', value: commitFeed.filter(c=>c.status==='breaking').length, clr: 'text-red-400' },
              { label: 'Clean', value: commitFeed.filter(c=>c.status==='clean').length, clr: 'text-emerald-400' },
            ].map(({label,value,clr}) => (
              <div key={label} className="bg-slate-800/50 rounded-lg p-2 text-center border border-slate-700/50">
                <div className={`text-lg font-black ${clr}`}>{value}</div>
                <div className="text-[8px] font-bold text-slate-600 uppercase">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          CODE DIFF & AST TRACE MODAL
          ══════════════════════════════════════════════════════════════════ */}
      {showDiff && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
          <div className="w-[720px] max-h-[80vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl shadow-black/60 flex flex-col overflow-hidden">
            {/* Modal header */}
            <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-red-600/20 border border-red-500/30 flex items-center justify-center flex-shrink-0">
                <Code className="w-4 h-4 text-red-400"/>
              </div>
              <div className="flex-1">
                <div className="text-xs font-extrabold text-white">Code Diff & AST Parse Trace</div>
                <div className="text-[10px] text-slate-500 font-semibold">
                  {activeAlert?.alert?.file} &nbsp;·&nbsp; Commit {activeAlert?.hash} by {activeAlert?.author}
                </div>
              </div>
              <button onClick={() => setShowDiff(false)} className="p-1.5 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white transition-all"><X className="w-4 h-4"/></button>
            </div>

            {/* macOS traffic lights + file tab */}
            <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center gap-3">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500"/>
                <div className="w-3 h-3 rounded-full bg-yellow-500"/>
                <div className="w-3 h-3 rounded-full bg-emerald-500"/>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded px-2 py-0.5">
                <span className="text-[9px] font-black text-red-400">DIFF</span>
                <span className="text-[9px] font-mono text-slate-400">{activeAlert?.alert?.file}</span>
              </div>
              <div className="ml-auto flex items-center gap-1.5 bg-violet-500/10 border border-violet-500/20 rounded px-2 py-0.5">
                <span className="text-[9px] font-black text-violet-400">AST</span>
                <span className="text-[9px] font-mono text-slate-400">Babel v7.23 · JavaParser</span>
              </div>
            </div>

            {/* Diff content */}
            <div className="flex-1 overflow-y-auto bg-slate-950">
              {/* Git diff section */}
              <div className="px-0 py-0">
                <div className="flex items-center gap-2 px-4 py-2 bg-slate-900 border-b border-slate-800">
                  <span className="text-[9px] font-extrabold text-slate-500 uppercase tracking-widest">Git Diff</span>
                </div>
                {[
                  { type:'meta',  text:`--- a/${activeAlert?.alert?.file}` },
                  { type:'meta',  text:`+++ b/${activeAlert?.alert?.file}` },
                  { type:'hunk',  text:`@@ -38,8 +38,5 @@ const UserSchema = new mongoose.Schema({` },
                  { type:'ctx',   text:`  email:         { type: String, required: true,  unique: true },` },
                  { type:'ctx',   text:`  name:          { type: String, required: true },` },
                  { type:'ctx',   text:`  role:          { type: String, enum: ['admin','employee'], default: 'employee' },` },
                  { type:'del',   text:`- paymentToken:  { type: String, required: false, index: true },` },
                  { type:'ctx',   text:`  passwordHash:  { type: String, required: true },` },
                  { type:'ctx',   text:`  createdAt:     { type: Date, default: Date.now },` },
                ].map((line, i) => (
                  <div key={i} className={`px-4 py-0.5 font-mono text-[11px] leading-relaxed flex ${
                    line.type==='del'  ? 'bg-red-950/50 text-red-300'     :
                    line.type==='add'  ? 'bg-emerald-950/40 text-emerald-300' :
                    line.type==='hunk' ? 'bg-blue-950/40 text-blue-400'   :
                    line.type==='meta' ? 'text-slate-600' : 'text-slate-500'
                  }`}>
                    <span className="w-4 flex-shrink-0 text-slate-700 select-none mr-3">{i+1}</span>
                    {line.text}
                  </div>
                ))}
              </div>

              {/* AST trace section */}
              <div className="border-t border-slate-800">
                <div className="flex items-center gap-2 px-4 py-2 bg-slate-900 border-b border-slate-800">
                  <span className="text-[9px] font-extrabold text-violet-400 uppercase tracking-widest">AST Parse Trace</span>
                </div>
                <pre className="px-5 py-4 text-[11px] font-mono text-slate-400 leading-relaxed whitespace-pre-wrap">{currentDiff || '// Loading real git diff…'}</pre>
              </div>
            </div>

            {/* Modal footer */}
            <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <div className="text-[10px] text-slate-600 font-semibold">Real git diff · Groq AI Analysis · MongoDB Atlas</div>
              <button onClick={() => setShowDiff(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-bold text-xs rounded-lg transition-all">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// =============================================================================
// VIEW 7 · AI DOC-TO-CODE SYNC CHECKER — KNOWLEDGE ROT SENTINEL (LIVE)
// Fully wired to real backend: Groq gpt-oss-20b + MongoDB via Mongoose.
// =============================================================================

const PROJECT_ID = 'devex-hub';

// ── Diff-line coloriser ───────────────────────────────────────────────────────
function DiffViewer({ diffText }) {
  if (!diffText) return (
    <div className="flex-1 flex items-center justify-center text-slate-600 text-sm font-mono">
      No diff available
    </div>
  );
  const lines = diffText.split('\n');
  return (
    <div className="flex-1 overflow-y-auto text-[11.5px] font-mono leading-relaxed">
      {lines.map((line, i) => {
        const cls =
          line.startsWith('+') && !line.startsWith('+++') ? 'bg-emerald-950/50 text-emerald-300' :
          line.startsWith('-') && !line.startsWith('---') ? 'bg-red-950/50 text-red-300' :
          line.startsWith('@@')                           ? 'bg-blue-950/40 text-blue-400' :
          line.startsWith('---') || line.startsWith('+++')? 'text-slate-600' : 'text-slate-400';
        return (
          <div key={i} className={`flex gap-3 px-4 py-[2px] ${cls}`}>
            <span className="select-none text-slate-700 w-5 text-right flex-shrink-0">{i + 1}</span>
            <span className="flex-1 whitespace-pre-wrap break-all">{line || '\u00a0'}</span>
          </div>
        );
      })}
    </div>
  );
}

// =============================================================================
function DocSyncSentinelView({ user, onEventLog }) {
  const [log,        setLog]        = useState(null);    // latest DocDriftLog from DB
  const [readme,     setReadme]     = useState('');      // editable README content
  const [loading,    setLoading]    = useState(true);    // initial fetch
  const [scanning,   setScanning]   = useState(false);   // AI scan in progress
  const [saving,     setSaving]     = useState(false);   // README save in progress
  const [saved,      setSaved]      = useState(false);
  const [patched,    setPatched]    = useState(false);
  const [error,      setError]      = useState('');

  // ── Load latest drift log on mount ─────────────────────────────────────────
  useEffect(() => {
    fetchLatest();
  }, []);

  const fetchLatest = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await docSyncAPI.getLatest(PROJECT_ID);
      setLog(data);
      setReadme(data.currentReadme || '');
    } catch (err) {
      if (!err.message.includes('404')) setError(err.message);
      setLog(null);
      setReadme('');
    } finally {
      setLoading(false);
    }
  };

  // ── Manual AI scan trigger ──────────────────────────────────────────────────
  const handleScan = async () => {
    setScanning(true);
    setError('');
    setPatched(false);
    setSaved(false);
    try {
      const data = await docSyncAPI.triggerCheck(PROJECT_ID, user.name);
      setLog(data);
      setReadme(data.currentReadme || '');
      if (onEventLog) onEventLog(user.name, `ran AI Doc Sync Check (${data.hasDrift ? 'DRIFT DETECTED' : 'in sync'})`, 'DocSyncSentinel');
    } catch (err) {
      setError('Scan failed: ' + err.message);
    } finally {
      setScanning(false);
    }
  };

  // ── Save updated README ─────────────────────────────────────────────────────
  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await docSyncAPI.updateReadme(PROJECT_ID, readme, log?._id);
      setSaved(true);
      if (onEventLog) onEventLog(user.name, 'saved updated README.md via Doc Sync Sentinel', 'DocSyncSentinel');
      await fetchLatest();
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError('Save failed: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Insert AI patch into editor ─────────────────────────────────────────────
  const handlePatch = () => {
    if (!log?.suggestedDocPatch) return;
    setReadme(prev => prev + '\n\n' + log.suggestedDocPatch);
    setPatched(true);
    setTimeout(() => setPatched(false), 3000);
  };

  // ── Dismiss log ─────────────────────────────────────────────────────────────
  const handleDismiss = async () => {
    if (!log?._id) return;
    try {
      await docSyncAPI.dismiss(log._id);
      if (onEventLog) onEventLog(user.name, 'dismissed drift log ' + log.commitHash, 'DocSyncSentinel');
      await fetchLatest();
    } catch (err) {
      setError(err.message);
    }
  };

  // ── Status badge ─────────────────────────────────────────────────────────────
  const statusBadge = () => {
    if (loading || scanning) return { label: 'Checking…', cls: 'bg-slate-100 border-slate-200 text-slate-500' };
    if (!log)     return { label: 'No scan yet — click Run AI Sync Check', cls: 'bg-slate-100 border-slate-200 text-slate-500' };
    if (log.status === 'Resolved')  return { label: 'Documentation in Sync ✓', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' };
    if (log.status === 'Dismissed') return { label: 'Last scan dismissed', cls: 'bg-slate-100 border-slate-200 text-slate-500' };
    if (!log.hasDrift) return { label: 'Documentation in Sync ✓', cls: 'bg-emerald-50 border-emerald-200 text-emerald-700' };
    return { label: '⚠  Documentation Drift Detected', cls: 'bg-amber-50 border-amber-200 text-amber-700' };
  };

  const badge = statusBadge();

  return (
    <div className="h-full flex flex-col bg-slate-50 overflow-hidden">

      {/* ══ TOP HEADER & ACTION BAR ══════════════════════════════════════════ */}
      <div className="flex-shrink-0 bg-white border-b border-slate-200 px-8 py-5">
        <div className="flex items-center justify-between gap-4 flex-wrap">

          {/* Title */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-sm shadow-blue-500/20 flex-shrink-0">
              <Sparkles className="w-[18px] h-[18px] text-white" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-800 leading-tight">AI Doc-to-Code Sync Checker</h2>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Groq · gpt-oss-20b · Real git diffs · MongoDB — {log ? `Last scan: ${new Date(log.timestamp).toLocaleString()}` : 'No previous scan found'}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            {/* Status badge */}
            <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-[11px] font-bold ${badge.cls}`}>
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${log?.hasDrift && log.status === 'Pending' ? 'bg-amber-400 animate-pulse' : 'bg-current opacity-50'}`} />
              {badge.label}
            </div>

            {/* Refresh */}
            <button onClick={fetchLatest} disabled={loading || scanning}
              className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-slate-400 hover:text-slate-600 transition-all disabled:opacity-40">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            {/* Run AI Sync Check */}
            <button onClick={handleScan} disabled={scanning || loading}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-xs uppercase tracking-widest rounded-xl shadow-sm shadow-blue-500/20 transition-all">
              <Sparkles className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
              {scanning ? 'AI Scanning…' : 'Run AI Sync Check'}
            </button>
          </div>
        </div>

        {/* Scan progress bar */}
        {scanning && (
          <div className="mt-4 h-1 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full"
              style={{ animation: 'scanBar 2.5s ease-in-out infinite alternate' }} />
            <style>{`@keyframes scanBar{from{width:5%}to{width:95%}}`}</style>
          </div>
        )}

        {/* Error banner */}
        {error && (
          <div className="mt-3 flex items-start gap-2 px-4 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 font-semibold">
            <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* ══ MAIN WORKSPACE ═══════════════════════════════════════════════════ */}
      <div className="flex-1 flex flex-col overflow-hidden p-6 gap-5 min-h-0">

        {/* Loading state */}
        {loading && (
          <div className="flex-1 flex items-center justify-center flex-col gap-3">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
            <p className="text-sm text-slate-500 font-medium">Loading latest drift log…</p>
          </div>
        )}

        {!loading && (
          <>
            {/* ─── 50/50 Dual Card ─── */}
            <div className="flex gap-5 flex-1 min-h-0">

              {/* Left card — Real commit diff */}
              <div className="flex-1 flex flex-col bg-slate-950 rounded-2xl border border-slate-800 shadow-lg overflow-hidden min-w-0">
                <div className="flex items-center gap-2.5 px-5 py-3.5 bg-slate-900 border-b border-slate-800 flex-shrink-0">
                  <FileCode2 className="w-4 h-4 text-blue-400 flex-shrink-0" />
                  <span className="text-xs font-extrabold text-white">Incoming Code Diff</span>
                  {log && (
                    <>
                      <code className="text-[10px] font-mono text-violet-400 ml-1">
                        {log.commitHash}
                      </code>
                      <span className="text-[10px] text-slate-500">· {log.author}</span>
                    </>
                  )}
                  {log?.hasDrift && log.status === 'Pending' && (
                    <span className="ml-auto text-[8px] font-black text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded uppercase animate-pulse">Drift Detected</span>
                  )}
                  {(!log?.hasDrift || log?.status !== 'Pending') && log && (
                    <span className="ml-auto text-[8px] font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded uppercase">In Sync</span>
                  )}
                </div>
                {/* macOS dots */}
                <div className="flex items-center gap-1.5 px-5 py-2 bg-slate-900/60 border-b border-slate-800/50 flex-shrink-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="ml-3 text-[9px] font-mono text-slate-600">
                    {log?.commitMessage || 'Run a scan to see the latest commit diff'}
                  </span>
                </div>
                {log ? (
                  <DiffViewer diffText={log.commitDiff} />
                ) : (
                  <div className="flex-1 flex items-center justify-center flex-col gap-2 text-slate-700">
                    <GitBranch className="w-8 h-8 text-slate-800" />
                    <p className="text-sm font-mono">No commit diff yet</p>
                    <p className="text-[11px] text-slate-700">Click &ldquo;Run AI Sync Check&rdquo; to fetch real git diff</p>
                  </div>
                )}
              </div>

              {/* Right card — Editable README */}
              <div className="flex-1 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                <div className="flex items-center gap-2.5 px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex-shrink-0">
                  <BookOpen className="w-4 h-4 text-slate-400 flex-shrink-0" />
                  <span className="text-xs font-extrabold text-slate-700">README.md</span>
                  <span className="text-[10px] text-slate-400 font-mono">Editable</span>
                  {log?.status === 'Resolved' && (
                    <span className="ml-auto text-[9px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded uppercase">Resolved</span>
                  )}
                  {log?.hasDrift && log.status === 'Pending' && (
                    <span className="ml-auto text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded uppercase animate-pulse">⚠ Update Needed</span>
                  )}
                </div>
                <textarea
                  value={readme}
                  onChange={e => { setReadme(e.target.value); setSaved(false); }}
                  spellCheck={false}
                  placeholder="README.md content will load here after a scan…"
                  className="flex-1 w-full resize-none font-mono text-[12px] text-slate-700 leading-relaxed px-5 py-4 outline-none bg-white placeholder-slate-300"
                />
                <div className="flex items-center justify-between gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200 flex-shrink-0">
                  <span className="text-[10px] text-slate-400 font-medium">
                    {readme.split('\n').length} lines · {readme.length} chars
                  </span>
                  <button onClick={handleSave} disabled={saving || !readme}
                    className={`flex items-center gap-2 px-4 py-2 font-extrabold text-[10px] uppercase tracking-widest rounded-lg transition-all ${
                      saved
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                        : 'bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white shadow-sm shadow-blue-500/10'
                    }`}>
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : saved ? <CheckCheck className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                    {saving ? 'Saving…' : saved ? 'Saved!' : 'Save & Update README.md'}
                  </button>
                </div>
              </div>
            </div>

            {/* ─── Bottom AI Analysis Card ─── */}
            <div className={`flex-shrink-0 bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${
              log?.hasDrift && log.status === 'Pending' ? 'border-amber-200 shadow-amber-50' : 'border-slate-200'
            }`}>
              {!log && (
                <div className="flex items-center gap-3 px-6 py-5 text-slate-400">
                  <Sparkles className="w-4 h-4 text-slate-300 flex-shrink-0" />
                  <p className="text-sm font-medium">Click &ldquo;Run AI Sync Check&rdquo; to generate a real Gemini analysis comparing your latest commit against README.md.</p>
                </div>
              )}
              {log && (
                <>
                  {/* Analysis header */}
                  <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-blue-50/60 to-slate-50">
                    <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-[14px] h-[14px] text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-extrabold text-slate-800">AI Analysis: What&rsquo;s Missing in Documentation</h3>
                      <p className="text-[10px] text-blue-500 font-semibold mt-0.5">
                        Groq · gpt-oss-20b · Commit {log.commitHash} · {log.author}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {log.hasDrift && log.status === 'Pending' ? (
                        <span className="text-[9px] font-black text-amber-600 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg uppercase">Documentation Gap Found</span>
                      ) : (
                        <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg uppercase">✓ Docs In Sync</span>
                      )}
                      {log.status === 'Pending' && (
                        <button onClick={handleDismiss} className="text-[9px] font-bold text-slate-400 hover:text-slate-600 px-2 py-1 rounded transition-all">
                          Dismiss
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Explanation + patch */}
                  <div className="px-6 py-5 flex items-start gap-6 flex-wrap">
                    <div className="flex-1 min-w-[280px]">
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {log.explanation || 'No explanation returned from Gemini.'}
                      </p>
                      {log.hasDrift && log.suggestedDocPatch && (
                        <div className="mt-4 flex items-start gap-2 p-3.5 bg-blue-50 border border-blue-100 rounded-xl">
                          <ArrowRight className="w-3.5 h-3.5 text-blue-500 mt-0.5 flex-shrink-0" />
                          <p className="text-[11px] text-slate-600 leading-relaxed font-medium">
                            Use the <strong className="text-slate-800">Insert AI Patch</strong> button to append the suggested markdown block directly into the README editor, then click <strong className="text-slate-800">Save</strong>.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Patch preview + action */}
                    {log.hasDrift && log.suggestedDocPatch && (
                      <div className="flex-shrink-0 w-64">
                        <div className="text-[9px] font-extrabold text-slate-500 uppercase tracking-widest mb-2">Gemini Suggested Patch</div>
                        <div className="bg-slate-900 rounded-xl p-3 font-mono text-[9px] text-emerald-300 leading-relaxed overflow-hidden" style={{ maxHeight: '96px' }}>
                          {log.suggestedDocPatch.slice(0, 280)}
                          {log.suggestedDocPatch.length > 280 && <span className="text-slate-600">…</span>}
                        </div>
                        <button onClick={handlePatch}
                          className={`mt-2.5 w-full flex items-center justify-center gap-2 px-3 py-2.5 font-extrabold text-[10px] uppercase tracking-widest rounded-xl transition-all ${
                            patched
                              ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                              : 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-500/15'
                          }`}>
                          {patched ? <CheckCheck className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                          {patched ? 'Inserted into Editor!' : 'Insert AI Patch to Editor'}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

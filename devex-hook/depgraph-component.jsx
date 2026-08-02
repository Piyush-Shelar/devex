
// =============================================================================
// VIEW 6 · LIVE CODEBASE PARSER & BREAKING CHANGE MONITOR
// =============================================================================

// ─── Graph constants ──────────────────────────────────────────────────────────
const NODE_W = 210;
const NODE_H = 134;
const CANVAS_W = 1560;
const CANVAS_H = 840;

// ─── Live node data (enriched with endpoints / schema fields) ─────────────────
const LIVE_NODES = [
  {
    id: 'user-schema', label: 'User Schema', techBadge: 'MongoDB Atlas',
    typeClr: '#10b981', x: 40, y: 100, owner: 'Piyush Shelar', kind: 'schema',
    file: 'models/User.js',
    items: ['_id: ObjectId', 'email: String', 'name: String', 'role: Enum', 'passwordHash: String', 'paymentToken: String'],
  },
  {
    id: 'order-schema', label: 'Order Schema', techBadge: 'MongoDB Atlas',
    typeClr: '#10b981', x: 40, y: 380, owner: 'Bob Johnson', kind: 'schema',
    file: 'models/Order.js',
    items: ['_id: ObjectId', 'userId: Ref<User>', 'items: Array', 'totalAmount: Number', 'status: Enum'],
  },
  {
    id: 'product-schema', label: 'Product Schema', techBadge: 'MongoDB Atlas',
    typeClr: '#10b981', x: 40, y: 640, owner: 'Carlos Dev', kind: 'schema',
    file: 'models/Product.js',
    items: ['_id: ObjectId', 'name: String', 'price: Number', 'stock: Number', 'categoryId: Ref'],
  },
  {
    id: 'auth-service', label: 'Auth Gateway', techBadge: 'Node.js Express',
    typeClr: '#3b82f6', x: 360, y: 40, owner: 'Piyush Shelar', kind: 'service',
    file: 'services/AuthService.js',
    items: ['POST /api/v1/auth', 'POST /api/v1/signup', 'GET  /api/v1/verify', 'DELETE /api/v1/logout'],
  },
  {
    id: 'order-service', label: 'Order Processing', techBadge: 'Java Spring',
    typeClr: '#f97316', x: 360, y: 300, owner: 'Carlos Dev', kind: 'service',
    file: 'services/OrderController.java',
    items: ['POST /api/order/create', 'GET  /api/order/:id', 'PUT  /api/order/status', 'DELETE /api/order/:id'],
  },
  {
    id: 'inventory-svc', label: 'Inventory Service', techBadge: 'Node.js Express',
    typeClr: '#3b82f6', x: 360, y: 570, owner: 'Diana Eng', kind: 'service',
    file: 'services/InventoryService.js',
    items: ['GET  /api/stock', 'PUT  /api/stock/:id', 'POST /api/stock/reserve'],
  },
  {
    id: 'payment-svc', label: 'Payment Service', techBadge: 'Java Spring',
    typeClr: '#f97316', x: 680, y: 150, owner: 'Bob Johnson', kind: 'service',
    file: 'services/PaymentGateway.java',
    items: ['POST /api/payment/init', 'POST /api/payment/confirm', 'GET  /api/payment/:id'],
  },
  {
    id: 'notif-svc', label: 'Notification Hub', techBadge: 'Node.js Express',
    typeClr: '#3b82f6', x: 680, y: 430, owner: 'Diana Eng', kind: 'service',
    file: 'services/NotificationService.js',
    items: ['POST /api/notify/email', 'POST /api/notify/sms', 'POST /api/notify/push'],
  },
  {
    id: 'api-gateway', label: 'API Gateway', techBadge: 'Express Controller',
    typeClr: '#8b5cf6', x: 990, y: 250, owner: 'Piyush Shelar', kind: 'gateway',
    file: 'gateway/index.js',
    items: ['JWT Middleware', 'Rate Limiting', 'Route Aggregation', 'CORS Handler'],
  },
  {
    id: 'frontend-app', label: 'Frontend Dashboard', techBadge: 'React + Vite',
    typeClr: '#06b6d4', x: 1290, y: 110, owner: 'Eve Frontend', kind: 'client',
    file: 'src/App.jsx',
    items: ['Admin Panel', 'User Dashboard', 'Analytics View'],
  },
  {
    id: 'mobile-client', label: 'Mobile Client', techBadge: 'React Native',
    typeClr: '#06b6d4', x: 1290, y: 390, owner: 'Frank Mobile', kind: 'client',
    file: 'mobile/App.tsx',
    items: ['iOS App', 'Android App', 'Push Notification Handler'],
  },
];

// ─── Live edge data (HTTP bindings + field imports) ──────────────────────────
const LIVE_EDGES = [
  { id: 'e1',  from: 'user-schema',    to: 'auth-service',  label: 'Imports: email, role',          binding: 'field-import' },
  { id: 'e2',  from: 'user-schema',    to: 'order-service', label: 'Imports: _id, paymentToken',     binding: 'field-import' },
  { id: 'e3',  from: 'user-schema',    to: 'payment-svc',   label: 'Imports: paymentToken',          binding: 'field-import' },
  { id: 'e4',  from: 'order-schema',   to: 'order-service', label: 'Reads/Writes',                   binding: 'db-rw'        },
  { id: 'e5',  from: 'product-schema', to: 'inventory-svc', label: 'Reads/Writes',                   binding: 'db-rw'        },
  { id: 'e6',  from: 'product-schema', to: 'order-service', label: 'Imports: _id, price',            binding: 'field-import' },
  { id: 'e7',  from: 'auth-service',   to: 'api-gateway',   label: 'HTTP POST /api/v1/auth',         binding: 'http'         },
  { id: 'e8',  from: 'inventory-svc',  to: 'order-service', label: 'HTTP GET /api/stock',            binding: 'http'         },
  { id: 'e9',  from: 'order-service',  to: 'payment-svc',   label: 'HTTP POST /api/payment/init',    binding: 'http'         },
  { id: 'e10', from: 'order-service',  to: 'notif-svc',     label: 'HTTP POST /api/notify/email',    binding: 'http'         },
  { id: 'e11', from: 'payment-svc',    to: 'api-gateway',   label: 'HTTP GET /api/payment/:id',      binding: 'http'         },
  { id: 'e12', from: 'notif-svc',      to: 'api-gateway',   label: 'HTTP POST /api/notify/push',     binding: 'http'         },
  { id: 'e13', from: 'api-gateway',    to: 'frontend-app',  label: 'REST / GraphQL',                 binding: 'http'         },
  { id: 'e14', from: 'api-gateway',    to: 'mobile-client', label: 'REST API',                       binding: 'http'         },
];

// ─── Simulated live commit feed ───────────────────────────────────────────────
const COMMIT_FEED_INIT = [
  { id: 'c1', hash: '#8f32a1', author: 'Piyush Shelar', avatar: 'PS', time: '2 min ago',  message: 'feat: add JWT refresh token rotation',     files: ['services/AuthService.js'], status: 'clean',    severity: null },
  { id: 'c2', hash: '#a4f912', author: 'Piyush Shelar', avatar: 'PS', time: '14 min ago', message: 'refactor: remove deprecated paymentToken',  files: ['models/User.js'],          status: 'breaking', severity: 'CRITICAL',
    alert: {
      file: 'models/User.js', changeType: 'REMOVED_FIELD', field: 'paymentToken',
      description: 'Field paymentToken removed from User schema. 3 downstream services import this field directly.',
      targetNodeId: 'user-schema',
      affectedNodeIds: ['order-service', 'payment-svc', 'api-gateway', 'frontend-app', 'mobile-client'],
      affectedEdgeIds: ['e2', 'e3', 'e9', 'e11', 'e13', 'e14'],
      atRiskCount: 3,
    }
  },
  { id: 'c3', hash: '#3d9e22', author: 'Carlos Dev',    avatar: 'CD', time: '1 hr ago',   message: 'fix: order status enum validation',         files: ['services/OrderController.java'], status: 'clean', severity: null },
  { id: 'c4', hash: '#f1b033', author: 'Diana Eng',     avatar: 'DE', time: '3 hrs ago',  message: 'feat: add push notification retry logic',   files: ['services/NotificationService.js'], status: 'clean', severity: null },
  { id: 'c5', hash: '#cc82de', author: 'Bob Johnson',   avatar: 'BJ', time: '5 hrs ago',  message: 'chore: upgrade Stripe SDK to v3',           files: ['services/PaymentGateway.java'], status: 'warning', severity: 'HIGH',
    alert: {
      file: 'services/PaymentGateway.java', changeType: 'API_CHANGED', field: 'StripeAdapter',
      description: 'Stripe SDK v3 breaking changes detected: webhook signature format changed.',
      targetNodeId: 'payment-svc',
      affectedNodeIds: ['api-gateway', 'frontend-app', 'mobile-client'],
      affectedEdgeIds: ['e11', 'e13', 'e14'],
      atRiskCount: 2,
    }
  },
];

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

// ─── Simulated AST diff output ────────────────────────────────────────────────
const AST_DIFF = `// AST PARSE TRACE — models/User.js  (Commit #a4f912)
// Parser: Babel AST v7.23 | Mode: Schema Change Detection
// ─────────────────────────────────────────────────────────

  ObjectExpression → SchemaDefinition {
    Property: 'paymentToken'
-     type:     String,
-     required: false,
-     index:    true,
+   [REMOVED] ← BREAKING CHANGE DETECTED
  }

// ─── Downstream Reference Scan ────────────────────────────────────────────────
  Scanning 4 repositories for field reference: 'paymentToken'

  ✗  services/OrderController.java : L142
       user.getPaymentToken()  ← NullPointerException risk

  ✗  services/PaymentGateway.java  : L89
       String token = req.user.paymentToken  ← undefined

  ✗  gateway/middleware/auth.js    : L34
       ctx.user.paymentToken  ← undefined

// ─── Impact Summary ───────────────────────────────────────────────────────────
  Total Affected Services   : 3
  Total Reference Calls     : 3
  Estimated Crash Risk      : HIGH
  Recommended Action        : Block merge until consumers updated`;

// =============================================================================
// COMPONENT: DependencyGraphView
// =============================================================================
function DependencyGraphView({ user, onEventLog }) {
  const [gNodes,       setGNodes]       = useState(LIVE_NODES);
  const [scanning,     setScanning]     = useState(false);
  const [scanCount,    setScanCount]    = useState(0);
  const [lastScan,     setLastScan]     = useState('2 min ago');
  const [commitFeed,   setCommitFeed]   = useState(COMMIT_FEED_INIT);
  const [activeAlert,  setActiveAlert]  = useState(COMMIT_FEED_INIT[1]);   // #a4f912 is active by default
  const [activeCommit, setActiveCommit] = useState('c2');
  const [showDiff,     setShowDiff]     = useState(false);
  const [analysis,     setAnalysis]     = useState(null);   // { affectedNodes Set, affectedEdges Set, targetNodeId }
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [notifSent,    setNotifSent]    = useState(false);
  const [scale,        setScale]        = useState(0.72);
  const [pan,          setPan]          = useState({ x: 10, y: 10 });
  const [dragNode,     setDragNode]     = useState(null);
  const [panning,      setPanning]      = useState(false);
  const [panStart,     setPanStart]     = useState(null);
  const containerRef = useRef(null);

  // Auto-activate initial alert on mount
  useEffect(() => {
    const commit = COMMIT_FEED_INIT.find(c => c.id === 'c2');
    if (commit?.alert) {
      const { affectedNodeIds, affectedEdgeIds, targetNodeId } = commit.alert;
      setAnalysis({
        affectedNodes: new Set(affectedNodeIds),
        affectedEdges: new Set(affectedEdgeIds),
        targetNodeId,
      });
    }
  }, []);

  // Last-scan ticker
  useEffect(() => {
    const id = setInterval(() => {
      setLastScan(prev => {
        if (prev === '2 min ago') return '3 min ago';
        if (prev === '3 min ago') return '4 min ago';
        return prev;
      });
    }, 60000);
    return () => clearInterval(id);
  }, []);

  // Force re-scan
  const handleRescan = () => {
    setScanning(true);
    setScanCount(0);
    const tick = setInterval(() => setScanCount(c => {
      if (c >= 4) { clearInterval(tick); return 4; }
      return c + 1;
    }), 500);
    setTimeout(() => {
      setScanning(false);
      setLastScan('just now');
      // Surface a new breaking change commit
      const newCommit = {
        id: 'cn1', hash: '#e9d01f', author: 'Carlos Dev', avatar: 'CD', time: 'just now',
        message: 'feat: change Order DTO payload structure',
        files: ['services/OrderController.java'],
        status: 'breaking', severity: 'HIGH',
        alert: {
          file: 'services/OrderController.java', changeType: 'DTO_MODIFIED', field: 'OrderDTO',
          description: 'Order DTO response structure wrapped in { data, meta } envelope — breaks all consumers expecting flat response.',
          targetNodeId: 'order-service',
          affectedNodeIds: ['payment-svc', 'notif-svc', 'api-gateway', 'frontend-app', 'mobile-client'],
          affectedEdgeIds: ['e9', 'e10', 'e11', 'e12', 'e13', 'e14'],
          atRiskCount: 3,
        },
      };
      setCommitFeed(prev => [newCommit, ...prev]);
      selectCommit(newCommit);
      if (onEventLog) onEventLog(user.name, 'triggered full repository re-scan (breaking change detected)', 'ImpactAnalyzer');
    }, 2800);
  };

  const selectCommit = (commit) => {
    setActiveCommit(commit.id);
    setNotifSent(false);
    setAlertDismissed(false);
    if (commit.alert) {
      const { affectedNodeIds, affectedEdgeIds, targetNodeId } = commit.alert;
      setActiveAlert(commit);
      setAnalysis({
        affectedNodes: new Set(affectedNodeIds),
        affectedEdges: new Set(affectedEdgeIds),
        targetNodeId,
      });
    } else {
      setActiveAlert(null);
      setAnalysis(null);
    }
  };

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
          .map(id => LIVE_NODES.find(n => n.id === id)?.owner)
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
              {LIVE_EDGES.map(edge => {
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
                onClick={() => selectCommit(commit)}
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
                <pre className="px-5 py-4 text-[11px] font-mono text-slate-400 leading-relaxed whitespace-pre-wrap">{AST_DIFF}</pre>
              </div>
            </div>

            {/* Modal footer */}
            <div className="px-5 py-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between">
              <div className="text-[10px] text-slate-600 font-semibold">AST Engine: Babel v7.23 · JavaParser 3.25.5</div>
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

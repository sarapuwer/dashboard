import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Settings, Plus, Clock, DollarSign, X, Zap, Trash2, Sun, Moon,
  RefreshCw, CheckCircle2, AlertCircle, Eye, EyeOff, Activity,
} from "lucide-react";

// Supabase Configuration
const SUPABASE_URL = "https://dltnevtkxrgstcaxptcz.supabase.co";
const SUPABASE_KEY = "sb_publishable_hsAJ9Ee7uV_okrM9RYKunQ_yGx2uxCu";

// Supabase client helper
const supabase = {
  async fetch(table, options = {}) {
    const { select, eq, insert, update, delete: del } = options;
    let url = `${SUPABASE_URL}/rest/v1/${table}`;
    
    const headers = {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    };

    // Build query parameters
    const params = [];
    if (select) params.push(`select=${select}`);
    if (eq) params.push(`${eq.column}=eq.${encodeURIComponent(eq.value)}`);
    if (params.length > 0) url += '?' + params.join('&');

    const config = { headers };
    
    if (insert) {
      config.method = 'POST';
      config.body = JSON.stringify(insert);
    } else if (update) {
      config.method = 'PATCH';
      config.body = JSON.stringify(update);
    } else if (del) {
      config.method = 'DELETE';
    }

    const res = await fetch(url, config);
    if (!res.ok) {
      const errorText = await res.text();
      console.error('Supabase error:', res.status, errorText);
      throw new Error(`Supabase error: ${res.status}`);
    }
    return res.json();
  }
};

// Utility functions
const uuid = () => crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36);
const fmt = (n) => n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : Math.round(n).toString();
const fmtMoney = (n) => Math.round(n).toLocaleString("de-DE") + " €";
const weeksBetween = (d1, d2) => Math.max(0, Math.floor((d2 - d1) / (7 * 24 * 60 * 60 * 1000)));

// Get client ID from URL
const getClientId = () => new URLSearchParams(window.location.search).get('client') || 'demo';

// Components
function Btn({ children, variant = "primary", onClick, type, disabled = false }) {
  const styles = {
    primary: { background: "#635BFF", color: "#fff", border: "none" },
    outline: { background: "transparent", color: "var(--text-primary)", border: "1px solid var(--border-color)" },
    danger: { background: "#dc2626", color: "#fff", border: "none" },
  };
  const s = styles[variant];
  return (
    <button type={type} disabled={disabled} onClick={onClick} style={{
      ...s, padding: "10px 18px", borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer",
      display: "flex", alignItems: "center", gap: 6, transition: "transform 0.15s, opacity 0.15s", opacity: disabled ? 0.5 : 1,
      fontFamily: "'DM Sans', sans-serif",
    }} onMouseOver={e => !disabled && (e.currentTarget.style.transform = "translateY(-1px)")}
      onMouseOut={e => !disabled && (e.currentTarget.style.transform = "translateY(0)")}>
      {children}
    </button>
  );
}

function InputField({ label, type = "text", value, onChange, placeholder, error, onKeyDown }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {label && <label style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>{label}</label>}
      <input type={type} value={value} onChange={onChange} placeholder={placeholder} onKeyDown={onKeyDown} style={{
        padding: "10px 14px", borderRadius: 8, fontSize: 14, color: "var(--text-primary)",
        background: "var(--input-bg)", border: error ? "1px solid #dc2626" : "1px solid var(--border-color)",
        outline: "none", transition: "border 0.2s", fontFamily: "'DM Sans', sans-serif",
      }} />
      {error && <span style={{ fontSize: 12, color: "#dc2626" }}>{error}</span>}
    </div>
  );
}

function Toast({ toasts, dismiss }) {
  return (
    <div style={{ position: "fixed", bottom: 24, right: 24, zIndex: 9999, display: "flex", flexDirection: "column", gap: 8 }}>
      {toasts.map(t => (
        <div key={t.id} onClick={() => dismiss(t.id)} style={{
          background: t.type === "error" ? "#dc2626" : "#0A2540",
          color: "#fff", padding: "12px 20px", borderRadius: 10, fontSize: 14, fontWeight: 500,
          display: "flex", alignItems: "center", gap: 8, cursor: "pointer", minWidth: 220,
          boxShadow: "0 8px 32px rgba(0,0,0,0.18)", animation: "slideUp 0.3s ease-out",
          fontFamily: "'DM Sans', sans-serif",
        }}>
          {t.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          {t.msg}
        </div>
      ))}
    </div>
  );
}

function useToast() {
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((msg, type = "success") => {
    const id = uuid();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3200);
  }, []);
  const dismiss = useCallback((id) => setToasts(p => p.filter(t => t.id !== id)), []);
  return { toasts, toast, dismiss };
}

// Login Page
function LoginPage({ onLogin, clientId }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  const tryLogin = async () => {
    if (!pw) return setErr("Palun sisesta parool");
    setLoading(true);
    setErr("");
    
    try {
      console.log('Trying to login with client ID:', clientId);
      const clients = await supabase.fetch('clients', { 
        select: '*', 
        eq: { column: 'id', value: clientId } 
      });
      
      console.log('Received clients:', clients);
      
      if (!clients || clients.length === 0) {
        setErr("Klienti ei leitud - kontrolli URL-i");
      } else if (clients[0].password === pw) {
        console.log('Login successful!');
        onLogin(clients[0]);
      } else {
        setErr("Vale parool");
      }
    } catch (error) {
      console.error('Login error:', error);
      setErr("Ühenduse viga - kontrolli konsool");
    }
    setLoading(false);
  };

  return (
    <div style={{
      minHeight: "100vh", background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'DM Sans', sans-serif", padding: 24,
    }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');`}</style>
      <div style={{ width: "100%", maxWidth: 400, background: "var(--card-bg)", border: "1px solid var(--border-color)", borderRadius: 20, padding: 40 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10, background: "linear-gradient(135deg, #635BFF 0%, #8B7FFF 100%)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 700, color: "#fff",
          }}>AI</div>
          <span style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)" }}>Impact Hub</span>
        </div>
        <p style={{ fontSize: 14, color: "var(--text-tertiary)", marginBottom: 24 }}>Logi sisse kliendi: <strong>{clientId}</strong></p>
        <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 16 }}>
          <label style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)" }}>Parool</label>
          <div style={{ position: "relative" }}>
            <input type={show ? "text" : "password"} value={pw} onChange={e => { setPw(e.target.value); setErr(""); }}
              onKeyDown={e => e.key === "Enter" && tryLogin()} placeholder="••••••••" style={{
                padding: "10px 40px 10px 14px", borderRadius: 8, fontSize: 14, color: "var(--text-primary)", width: "100%",
                background: "var(--input-bg)", border: err ? "1px solid #dc2626" : "1px solid var(--border-color)",
                outline: "none", transition: "border 0.2s", fontFamily: "'DM Sans', sans-serif",
              }} />
            <button onClick={() => setShow(!show)} style={{
              position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: "none",
              cursor: "pointer", color: "var(--text-tertiary)", padding: 4, display: "flex", alignItems: "center",
            }}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
          </div>
          {err && <span style={{ fontSize: 12, color: "#dc2626", marginTop: 4 }}>{err}</span>}
        </div>
        <Btn onClick={tryLogin} variant="primary" type="button" disabled={!pw || loading}>
          {loading ? "Kontrollin..." : "Logi sisse"}
        </Btn>
      </div>
    </div>
  );
}

// Main Dashboard
function Dashboard({ client, onLogout }) {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [n8nStats, setN8nStats] = useState({ workflows: 0, executions: 0 });
  const { toasts, toast, dismiss } = useToast();

  // Load workflows from Supabase
  useEffect(() => {
    const loadWorkflows = async () => {
      try {
        const data = await supabase.fetch('workflows', {
          select: '*',
          eq: { column: 'client_id', value: client.id }
        });
        setWorkflows(data);
      } catch (error) {
        toast("Viga andmete laadimisel", "error");
      }
      setLoading(false);
    };
    loadWorkflows();
  }, [client.id]);

  // Fetch n8n stats
  useEffect(() => {
    const fetchN8n = async () => {
      if (!client.n8n_url || !client.n8n_api_key || !client.n8n_tracking_enabled) return;
      
      try {
        const baseUrl = client.n8n_url.replace(/\/$/, '');
        const headers = {
          'Authorization': `Bearer ${client.n8n_api_key}`,
          'Accept': 'application/json'
        };

        const [workflowsRes, executionsRes] = await Promise.all([
          fetch(`${baseUrl}/api/v1/workflows`, { headers }),
          fetch(`${baseUrl}/api/v1/executions?limit=1`, { headers })
        ]);

        if (workflowsRes.ok && executionsRes.ok) {
          const wfData = await workflowsRes.json();
          const exData = await executionsRes.json();
          setN8nStats({
            workflows: wfData.data?.filter(w => w.active).length || 0,
            executions: exData.count || 0
          });
        }
      } catch (error) {
        console.error('n8n fetch error:', error);
      }
    };

    fetchN8n();
    const interval = setInterval(fetchN8n, 30000);
    return () => clearInterval(interval);
  }, [client]);

  // Calculate metrics
  const metrics = useMemo(() => {
    const active = workflows.filter(w => w.stage === 'active');
    const now = new Date();
    const fourWeeksAgo = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);
    let monthHours = 0, monthMoney = 0;
    
    active.forEach(w => {
      const start = new Date(w.start_date + "T00:00:00");
      const weeksThisMonth = Math.min(4, weeksBetween(start > fourWeeksAgo ? start : fourWeeksAgo, now));
      monthHours += (w.hours_per_week || 0) * weeksThisMonth;
      monthMoney += (w.money_per_week || 0) * weeksThisMonth;
    });

    const useN8n = client.n8n_connected && client.n8n_tracking_enabled;
    
    return {
      monthHours,
      monthMoney,
      activeCount: useN8n ? n8nStats.workflows : active.length,
      totalExecutions: useN8n ? n8nStats.executions : workflows.reduce((sum, w) => sum + (w.n8n_executions || 0), 0),
      usingN8n: useN8n
    };
  }, [workflows, n8nStats, client]);

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)" }}>
        <div style={{ color: "var(--text-primary)", fontSize: 16 }}>Laadimine...</div>
      </div>
    );
  }

  return (
    <div style={{ background: "var(--bg)", minHeight: "100vh", fontFamily: "'DM Sans', sans-serif" }}>
      {/* Navbar */}
      <nav style={{
        position: "sticky", top: 0, zIndex: 50, background: "var(--nav-bg)", backdropFilter: "blur(12px)",
        borderBottom: "1px solid var(--border-color)", padding: "14px 28px",
      }}>
        <div style={{ maxWidth: 1280, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{
              width: 32, height: 32, borderRadius: 8, background: "linear-gradient(135deg, #635BFF 0%, #8B7FFF 100%)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700, color: "#fff",
            }}>AI</div>
            <span style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>Impact Hub</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)" }}>{client.company_name}</span>
            <button onClick={onLogout} style={{
              padding: "6px 12px", borderRadius: 6, border: "1px solid var(--border-color)",
              background: "transparent", color: "var(--text-secondary)", fontSize: 13, cursor: "pointer",
              fontFamily: "'DM Sans', sans-serif",
            }}>Logi välja</button>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <div style={{ padding: "48px 40px", maxWidth: 900, margin: "0 auto" }}>
        <div style={{ marginBottom: 48 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div>
              <h1 style={{ fontSize: 28, fontWeight: 700, color: "var(--text-primary)" }}>Tere tulemast tagasi, {client.company_name}</h1>
              <p style={{ fontSize: 14, color: "var(--text-tertiary)", marginTop: 6 }}>
                {new Date().toLocaleDateString("et-EE", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              </p>
            </div>
            {metrics.usingN8n && (
              <div style={{
                display: "flex", alignItems: "center", gap: 6, padding: "6px 12px",
                borderRadius: 20, background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)"
              }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", animation: "pulse 2s infinite" }} />
                <span style={{ fontSize: 12, fontWeight: 600, color: "#10b981" }}>n8n reaalajas ühendatud</span>
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 20, marginBottom: 32 }}>
          {[
            { icon: Clock, label: "Säästetud tunnid sel kuul", value: fmt(metrics.monthHours), sub: "tundi" },
            { icon: DollarSign, label: "Säästetud raha sel kuul", value: fmtMoney(metrics.monthMoney), sub: "EUR", accent: "linear-gradient(135deg, #10b981, #059669)" },
            { icon: Activity, label: "AI käivitused", value: metrics.totalExecutions.toLocaleString("de-DE"), sub: "kokku käivitusi", accent: "linear-gradient(135deg, #f59e0b, #d97706)" },
            { icon: Zap, label: "Aktiivsed automatsioonid", value: metrics.activeCount.toString(), sub: "töötavad sel kuul", accent: "linear-gradient(135deg, #635BFF, #8B83FF)" },
          ].map((c, i) => (
            <div key={i} style={{
              background: "var(--card-bg)", border: "1px solid var(--border-color)", borderRadius: 16, padding: "28px 28px 24px",
            }}>
              <div style={{
                width: 40, height: 40, borderRadius: 10, marginBottom: 20,
                background: c.accent || "var(--accent-soft)", display: "flex", alignItems: "center", justifyContent: "center",
              }}><c.icon size={20} color={c.accent ? "#fff" : "var(--accent)"} /></div>
              <p style={{ fontSize: 12, color: "var(--text-tertiary)", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600, marginBottom: 8 }}>{c.label}</p>
              <p style={{ fontSize: 36, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "-0.03em", lineHeight: 1 }}>{c.value}</p>
              <p style={{ fontSize: 13, color: "var(--text-tertiary)", marginTop: 6 }}>{c.sub}</p>
            </div>
          ))}
        </div>

        {/* Workflows Section - Read Only */}
        <div style={{ background: "var(--card-bg)", border: "1px solid var(--border-color)", borderRadius: 16, padding: 32 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, color: "var(--text-primary)", marginBottom: 20 }}>Automatiseeringud</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {workflows.map(w => {
              const stageLabels = { ideas: "Ideed", inbuild: "Ehitamisel", active: "Aktiivne" };
              const stageColors = { ideas: { bg: "rgba(100,100,120,0.12)", text: "var(--text-tertiary)" }, inbuild: { bg: "rgba(99,91,255,0.12)", text: "#635BFF" }, active: { bg: "rgba(34,197,94,0.12)", text: "#10b981" } };
              const color = stageColors[w.stage];
              
              return (
                <div key={w.id} style={{
                  background: "var(--input-bg)", border: "1px solid var(--border-color)", borderRadius: 12, padding: 16
                }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <h3 style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>{w.title}</h3>
                    <span style={{ padding: "4px 10px", borderRadius: 6, fontSize: 12, fontWeight: 600, background: color.bg, color: color.text }}>
                      {stageLabels[w.stage]}
                    </span>
                  </div>
                  <p style={{ fontSize: 13, color: "var(--text-tertiary)", marginBottom: 10 }}>{w.description}</p>
                  {w.stage === "active" && (
                    <div style={{ display: "flex", gap: 12, fontSize: 12, color: "var(--text-secondary)" }}>
                      <span><Clock size={12} style={{ display: "inline", marginRight: 4 }} />{w.hours_per_week}h/nädalas</span>
                      <span><DollarSign size={12} style={{ display: "inline", marginRight: 4 }} />{fmtMoney(w.money_per_week)}/nädalas</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <Toast toasts={toasts} dismiss={dismiss} />
    </div>
  );
}

// Main App
export default function App() {
  const [client, setClient] = useState(null);
  const [dark, setDark] = useState(() => localStorage.getItem('aih_theme') === 'dark');
  const clientId = getClientId();

  useEffect(() => { localStorage.setItem('aih_theme', dark ? 'dark' : 'light'); }, [dark]);

  const themeVars = dark ? {
    "--bg": "#0c0c14", "--nav-bg": "rgba(12,12,20,0.9)", "--card-bg": "#141420", 
    "--modal-bg": "#1a1a2e", "--input-bg": "#1a1a2e", "--border-color": "rgba(255,255,255,0.06)",
    "--text-primary": "#f0f0f5", "--text-secondary": "#a0a0b8", "--text-tertiary": "#6b6b80",
    "--accent": "#635BFF", "--accent-soft": "rgba(99,91,255,0.12)",
  } : {
    "--bg": "#f8f8fa", "--nav-bg": "rgba(255,255,255,0.9)", "--card-bg": "#fff",
    "--modal-bg": "#fff", "--input-bg": "#f5f5f7", "--border-color": "#e8e8ec",
    "--text-primary": "#0A2540", "--text-secondary": "#5a5a72", "--text-tertiary": "#9090a0",
    "--accent": "#635BFF", "--accent-soft": "rgba(99,91,255,0.08)",
  };

  return (
    <div style={themeVars}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        @keyframes slideUp { from { transform: translateY(16px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
      `}</style>
      
      {!client ? (
        <LoginPage onLogin={setClient} clientId={clientId} />
      ) : (
        <Dashboard client={client} onLogout={() => setClient(null)} />
      )}

      {/* Theme toggle */}
      <button onClick={() => setDark(!dark)} style={{
        position: "fixed", bottom: 28, right: 28, width: 36, height: 36, borderRadius: 10,
        border: "1px solid var(--border-color)", background: "var(--card-bg)", cursor: "pointer",
        display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-tertiary)",
        opacity: 0.5, transition: "opacity 0.2s", zIndex: 40
      }} onMouseOver={e => e.currentTarget.style.opacity = 1} onMouseOut={e => e.currentTarget.style.opacity = 0.5}>
        {dark ? <Sun size={16} /> : <Moon size={16} />}
      </button>
    </div>
  );
}

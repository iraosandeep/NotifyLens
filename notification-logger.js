(function() {
  if (window.__notifyLensActive) { 
    document.getElementById('__nlPanel').style.display = 
      document.getElementById('__nlPanel').style.display === 'none' ? 'flex' : 'none';
    return; 
  }
  window.__notifyLensActive = true;

  // Intercept Notification
  const _Native = window.Notification;
  const logs = [];
  const muted = new Set();

  function detectType(title, body) {
    const t = (title + ' ' + (body||'')).toLowerCase();
    if (/error|fail|crash|exception|critical|down/.test(t)) return 'error';
    if (/warn|caution|careful/.test(t)) return 'warning';
    if (/success|done|complete|shipped|deploy|approved|merged/.test(t)) return 'success';
    return 'info';
  }

  function PatchedNotification(title, opts={}) {
    const entry = {
      id: Math.random().toString(36).slice(2),
      title: title,
      body: opts.body || '',
      origin: location.hostname,
      ts: Date.now(),
      type: detectType(title, opts.body)
    };
    logs.unshift(entry);
    if (logs.length > 200) logs.pop();
    if (!muted.has(entry.origin)) render();
    else render();
    try { return new _Native(title, opts); } catch(e) { return {}; }
  }
  PatchedNotification.permission = _Native.permission;
  PatchedNotification.requestPermission = _Native.requestPermission.bind(_Native);
  window.Notification = PatchedNotification;

  // UI
  const style = document.createElement('style');
  style.textContent = `
    #__nlPanel {
      position: fixed; bottom: 20px; right: 20px; z-index: 2147483647;
      width: 360px; max-height: 520px;
      background: #0e0e16; border: 1px solid #2a2a3d; border-radius: 14px;
      font-family: 'Syne', system-ui, sans-serif; color: #e8e8f0;
      box-shadow: 0 20px 60px rgba(0,0,0,0.6);
      display: flex; flex-direction: column; overflow: hidden;
      animation: nlIn 0.25s ease;
    }
    @keyframes nlIn { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:translateY(0) } }
    #__nlPanel * { box-sizing: border-box; }
    #__nlHead {
      display: flex; align-items: center; justify-content: space-between;
      padding: 12px 14px; border-bottom: 1px solid #2a2a3d;
      background: #12121a; flex-shrink: 0; cursor: move;
    }
    #__nlHead h3 { font-size: 13px; font-weight: 800; margin: 0; letter-spacing:-0.3px; }
    #__nlHead h3 span { background: linear-gradient(135deg,#7c5cfc,#fc5c7d); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
    #__nlCount { font-size: 10px; background: #7c5cfc22; color: #7c5cfc; padding: 2px 8px; border-radius: 10px; font-family: monospace; }
    #__nlClose { background: none; border: none; color: #6b6b8a; cursor: pointer; font-size: 16px; padding: 0 4px; line-height:1; }
    #__nlClose:hover { color: #fc5c7d; }
    #__nlFeed { overflow-y: auto; flex: 1; scrollbar-width: thin; scrollbar-color: #2a2a3d transparent; }
    #__nlFeed::-webkit-scrollbar { width: 3px; }
    #__nlFeed::-webkit-scrollbar-thumb { background: #2a2a3d; }
    .nl-empty { padding: 32px 16px; text-align: center; color: #6b6b8a; font-size: 12px; font-family: monospace; line-height: 2; }
    .nl-item { display: flex; gap: 10px; padding: 10px 14px; border-bottom: 1px solid #1a1a2688; animation: nlIn 0.2s ease; }
    .nl-item:hover { background: #1a1a26; }
    .nl-dot { width: 8px; height: 8px; border-radius: 50%; margin-top: 5px; flex-shrink: 0; }
    .nl-body { flex: 1; min-width: 0; }
    .nl-title { font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .nl-sub { font-size: 11px; color: #6b6b8a; font-family: monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-style: italic; }
    .nl-time { font-size: 10px; color: #3a3a5a; font-family: monospace; margin-top: 2px; }
    .nl-type { font-size: 9px; padding: 1px 6px; border-radius: 3px; font-family: monospace; float: right; margin-top: 2px; }
    #__nlFooter { padding: 8px 14px; border-top: 1px solid #2a2a3d; display: flex; gap: 6px; flex-shrink: 0; background: #12121a; }
    #__nlFooter button { font-size: 10px; padding: 4px 10px; border-radius: 6px; cursor: pointer; font-family: monospace; border: 1px solid #2a2a3d; background: transparent; color: #6b6b8a; transition: all 0.15s; }
    #__nlFooter button:hover { border-color: #7c5cfc; color: #7c5cfc; }
    #__nlStatus { font-size: 10px; font-family: monospace; color: #5cfcb8; margin-left: auto; align-self: center; }
  `;
  document.head.appendChild(style);

  const panel = document.createElement('div');
  panel.id = '__nlPanel';
  panel.innerHTML = `
    <div id="__nlHead">
      <h3><span>NotifyLens</span></h3>
      <span id="__nlCount">0 captured</span>
      <button id="__nlClose">✕</button>
    </div>
    <div id="__nlFeed">
      <div class="nl-empty">🔔 Interceptor active<br>waiting for notifications...</div>
    </div>
    <div id="__nlFooter">
      <button onclick="document.getElementById('__nlPanel').__nlClear()">Clear</button>
      <button onclick="document.getElementById('__nlPanel').__nlExport()">Export</button>
      <span id="__nlStatus">● live</span>
    </div>
  `;
  document.body.appendChild(panel);

  document.getElementById('__nlClose').onclick = () => panel.style.display = 'none';

  panel.__nlClear = () => { logs.length = 0; render(); };
  panel.__nlExport = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(logs,null,2)],{type:'application/json'}));
    a.download = 'notifylens-' + location.hostname + '-' + Date.now() + '.json';
    a.click();
  };

  // Draggable
  let drag = null, ox, oy;
  document.getElementById('__nlHead').addEventListener('mousedown', e => {
    drag = panel; ox = e.clientX - panel.offsetLeft; oy = e.clientY - panel.offsetTop;
    panel.style.right = 'auto';
  });
  document.addEventListener('mousemove', e => { if(drag) { drag.style.left=(e.clientX-ox)+'px'; drag.style.top=(e.clientY-oy)+'px'; } });
  document.addEventListener('mouseup', () => drag = null);

  const TYPE_COLOR = { error:'#fc5c7d', warning:'#fcb85c', success:'#5cfcb8', info:'#7c5cfc' };

  function render() {
    const feed = document.getElementById('__nlFeed');
    const count = document.getElementById('__nlCount');
    if (!feed) return;
    count.textContent = logs.length + ' captured';
    if (!logs.length) {
      feed.innerHTML = '<div class="nl-empty">🔔 Interceptor active<br>waiting for notifications...</div>';
      return;
    }
    feed.innerHTML = logs.slice(0,80).map(l => {
      const c = TYPE_COLOR[l.type] || '#7c5cfc';
      const t = new Date(l.ts).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
      return `<div class="nl-item">
        <div class="nl-dot" style="background:${c};box-shadow:0 0 6px ${c}55"></div>
        <div class="nl-body">
          <div class="nl-title">${esc(l.title)} <span class="nl-type" style="background:${c}22;color:${c}">${l.type}</span></div>
          ${l.body ? `<div class="nl-sub">${esc(l.body)}</div>` : ''}
          <div class="nl-time">${t}</div>
        </div>
      </div>`;
    }).join('');
  }

  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  render();
  console.log('%c[NotifyLens] Injected successfully on ' + location.hostname, 'color:#7c5cfc;font-weight:bold;font-size:13px');
})();

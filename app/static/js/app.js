// ---------- Toasts ----------
function toast(msg, type='success'){
  const stack = document.getElementById('toast-stack');
  if(!stack) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.textContent = msg;
  stack.appendChild(el);
  setTimeout(()=>{ el.style.opacity='0'; el.style.transform='translateX(20px)'; }, 2800);
  setTimeout(()=>el.remove(), 3200);
}
setTimeout(()=>{ const f=document.getElementById('flash-stack'); if(f) f.querySelectorAll('.toast').forEach(t=>{t.style.opacity='0';setTimeout(()=>t.remove(),400)});}, 3500);

// ---------- Sidebar ----------
document.addEventListener('click',(e)=>{
  if(e.target.id==='sidebarToggle'){ document.getElementById('sidebar')?.classList.toggle('open'); }
});

// ---------- Socket ----------
let socket = null;
function ensureSocket(){
  if(socket || typeof io==='undefined') return socket;
  socket = io();
  return socket;
}

// ---------- API ----------
async function api(path, opts={}){
  const res = await fetch('/api'+path, {
    headers:{'Content-Type':'application/json'},
    credentials:'same-origin',
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if(!res.ok){ const t = await res.text(); throw new Error(t||res.statusText); }
  if(res.status===204) return null;
  return res.json();
}

// ---------- Modal ----------
function openTaskModal(task){
  const m = document.getElementById('taskModal'); if(!m) return;
  const f = m.querySelector('#taskForm');
  f.reset();
  f.id.value = task?.id || '';
  document.getElementById('modalTitle').textContent = task ? 'Edit task' : 'New task';
  if(task){
    f.title.value = task.title || '';
    f.description.value = task.description || '';
    f.due_date.value = task.due_date || '';
    f.category.value = task.category || '';
    f.priority.value = task.priority || 'medium';
    f.status.value = task.status || 'todo';
  }
  m.classList.add('open');
}
function closeTaskModal(){ document.getElementById('taskModal')?.classList.remove('open'); }
function editTask(t){ openTaskModal(t); }

async function submitTaskForm(e){
  e.preventDefault();
  const f = e.target;
  const payload = {
    title: f.title.value.trim(),
    description: f.description.value.trim(),
    due_date: f.due_date.value || null,
    category: f.category.value.trim() || 'general',
    priority: f.priority.value,
    status: f.status.value,
  };
  if(!payload.title){ toast('Title is required','error'); return; }
  try{
    if(f.id.value){
      await api('/tasks/'+f.id.value, {method:'PATCH', body:payload});
      toast('Task updated');
    }else{
      await api('/tasks', {method:'POST', body:payload});
      toast('Task created');
    }
    closeTaskModal();
    window.dispatchEvent(new CustomEvent('tasks:refresh'));
  }catch(err){ toast(err.message,'error'); }
}

document.addEventListener('submit',(e)=>{ if(e.target?.id==='taskForm') submitTaskForm(e); });
document.addEventListener('click',(e)=>{ if(e.target?.id==='newTaskBtn') openTaskModal(); });

// ---------- Renderers ----------
function statBlock(label,value){return `<div class="stat glass"><div class="lbl">${label}</div><div class="val">${value}</div></div>`}
async function renderStats(){
  const row = document.getElementById('statsRow'); if(!row) return;
  const s = await api('/stats');
  row.innerHTML = [
    statBlock('Total tasks', s.total),
    statBlock('In progress', s.by_status.in_progress),
    statBlock('Completed', s.by_status.done),
    statBlock('Overdue', s.overdue),
  ].join('');
}

function taskRowHTML(t){
  return `<div class="task-row" data-id="${t.id}">
    <div>
      <div class="t-title"><a href="/tasks/${t.id}">${escapeHtml(t.title)}</a></div>
      <div class="t-meta">
        <span>📁 ${escapeHtml(t.category)}</span>
        ${t.due_date?`<span>📅 ${t.due_date}</span>`:''}
        <span>👤 ${escapeHtml(t.owner||'')}</span>
      </div>
    </div>
    <span class="badge badge-${t.priority}">${t.priority}</span>
    <span class="badge badge-${t.status}">${t.status.replace('_',' ')}</span>
    <button class="btn btn-ghost btn-sm" data-action="edit">Edit</button>
    <button class="btn btn-ghost btn-sm" data-action="del">Delete</button>
  </div>`;
}
function escapeHtml(s){return (s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

// ---------- Dashboard ----------
function initDashboard(){
  ensureSocket();
  let cache = [];
  const list = document.getElementById('taskList');
  const empty = document.getElementById('emptyState');

  async function load(){
    const params = new URLSearchParams();
    const q = document.getElementById('searchInput').value.trim();
    const st = document.getElementById('filterStatus').value;
    const pr = document.getElementById('filterPriority').value;
    const sort = document.getElementById('sortBy').value;
    if(q) params.set('q',q);
    if(st) params.set('status',st);
    if(pr) params.set('priority',pr);
    if(sort) params.set('sort',sort);
    cache = await api('/tasks?'+params.toString());
    if(cache.length===0){ list.innerHTML=''; empty.classList.remove('hidden'); }
    else{ empty.classList.add('hidden'); list.innerHTML = cache.map(taskRowHTML).join(''); }
    renderStats();
  }

  list.addEventListener('click', async (e)=>{
    const row = e.target.closest('.task-row'); if(!row) return;
    const id = row.dataset.id;
    if(e.target.dataset.action==='edit'){
      const t = cache.find(x=>String(x.id)===id); if(t) openTaskModal(t);
    }else if(e.target.dataset.action==='del'){
      if(!confirm('Delete this task?')) return;
      try{ await api('/tasks/'+id,{method:'DELETE'}); toast('Task deleted'); load(); }catch(err){toast(err.message,'error')}
    }
  });

  ['searchInput','filterStatus','filterPriority','sortBy'].forEach(id=>{
    document.getElementById(id).addEventListener('input', debounce(load,200));
    document.getElementById(id).addEventListener('change', load);
  });
  window.addEventListener('tasks:refresh', load);
  if(socket){ ['task:created','task:updated','task:deleted'].forEach(ev=>socket.on(ev, load)); }
  load();
}

function debounce(fn,ms){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}}

// ---------- Board ----------
function initBoard(){
  ensureSocket();
  let dragId = null;
  async function load(){
    const items = await api('/tasks');
    ['todo','in_progress','done'].forEach(s=>{
      const list = document.querySelector(`.klist[data-status="${s}"]`);
      const filtered = items.filter(t=>t.status===s);
      document.getElementById('cnt-'+s).textContent = filtered.length;
      list.innerHTML = filtered.map(t=>kcardHTML(t)).join('');
    });
    bindDrag();
  }
  function kcardHTML(t){
    return `<div class="kcard" draggable="true" data-id="${t.id}">
      <h4><a href="/tasks/${t.id}">${escapeHtml(t.title)}</a></h4>
      <div class="meta"><span class="badge badge-${t.priority}">${t.priority}</span>${t.due_date?`<span>📅 ${t.due_date}</span>`:''}<span>📁 ${escapeHtml(t.category)}</span></div>
    </div>`;
  }
  function bindDrag(){
    document.querySelectorAll('.kcard').forEach(c=>{
      c.addEventListener('dragstart',()=>{dragId=c.dataset.id;c.classList.add('dragging')});
      c.addEventListener('dragend',()=>c.classList.remove('dragging'));
    });
    document.querySelectorAll('.klist').forEach(col=>{
      col.addEventListener('dragover',e=>{e.preventDefault();col.classList.add('drag-over')});
      col.addEventListener('dragleave',()=>col.classList.remove('drag-over'));
      col.addEventListener('drop', async (e)=>{
        e.preventDefault(); col.classList.remove('drag-over');
        if(!dragId) return;
        try{ await api('/tasks/'+dragId,{method:'PATCH',body:{status:col.dataset.status}}); toast('Moved'); load(); }
        catch(err){toast(err.message,'error')}
        dragId=null;
      });
    });
  }
  window.addEventListener('tasks:refresh', load);
  if(socket){ ['task:created','task:updated','task:deleted'].forEach(ev=>socket.on(ev, load)); }
  load();
}

// ---------- Analytics ----------
async function initAnalytics(){
  await renderStats();
  const s = await api('/stats');
  const c1 = document.getElementById('statusChart');
  const c2 = document.getElementById('priorityChart');
  const opts = {plugins:{legend:{labels:{color:'#cfd3e3'}}}, scales:{}};
  new Chart(c1,{type:'doughnut',data:{labels:['To do','In progress','Done'],datasets:[{data:[s.by_status.todo,s.by_status.in_progress,s.by_status.done],backgroundColor:['#9aa0b4','#7c5cff','#3ddc97'],borderWidth:0}]},options:opts});
  new Chart(c2,{type:'bar',data:{labels:['Low','Medium','High'],datasets:[{data:[s.by_priority.low,s.by_priority.medium,s.by_priority.high],backgroundColor:['#3ddc97','#ffb84d','#ff5d7a'],borderRadius:8}]},options:{...opts,scales:{x:{ticks:{color:'#9aa0b4'},grid:{display:false}},y:{ticks:{color:'#9aa0b4'},grid:{color:'rgba(255,255,255,.06)'}}},plugins:{legend:{display:false}}}});
}

// ---------- Detail ----------
function initDetail(){ ensureSocket(); }

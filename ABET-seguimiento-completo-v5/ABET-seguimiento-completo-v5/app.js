import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInAnonymously, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, serverTimestamp, writeBatch } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { summaryHeaders, summaryRows, saveSummaryRows, replaceSummaryRows } from './summary-data.js';

const firebaseConfig={apiKey:'AIzaSyCqw7XI-K4Ym7L5pF6BdAEQzI2ma9gmUpo',authDomain:'multass.firebaseapp.com',projectId:'multass',storageBucket:'multass.firebasestorage.app',messagingSenderId:'200948218811',appId:'1:200948218811:web:c9f0ec9e4c2298f7a1629e'};
const careers=['Ingeniería Gestión Empresarial','Ingeniería Ambiental','Ingeniería Biomédica','Ingeniería de Sistemas','Ingeniería de Software','Ciencias de la Computación','Ciberseguridad','Inteligencia Artificial','Ingeniería Electrónica','Ingeniería Industrial','Ingeniería Civil'];
const core=['Periodo académico','Docentes','Outcomes','Malla Curricular','Relación malla-ciclo','Relación carrera-comisión','Organigrama','Secciones','Alumnos','Alumnos matriculados','Alumnos x sección','Delegados','Articulación'];
const extra=['Configuración de rúbricas','Registro de reunión de delegado','Registro de IFC','Notificación de graduandos','Carga de encuestas PPP','Carga de notas por sección (RC)','Carga de reportes RV_RC'];
let db,auth,records=[],view='dashboard',isCloud=false;
let histories=JSON.parse(localStorage.getItem('abet-summary-histories')||'null')||[{id:'initial',date:'2026-01-01',includeDate:true,createdAt:new Date().toISOString(),rows:summaryRows.map(row=>[...row])}];
let activeHistoryId=localStorage.getItem('abet-active-history')||histories[0].id;
const $=s=>document.querySelector(s),appEl=$('#app'),dialog=$('#taskDialog');
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const id=()=>crypto.randomUUID();
const defaultRecords=()=>careers.flatMap((career,ci)=>['Regular',...(ci===3||ci>=9?['EPE']:[])].flatMap(mode=>[...core,...extra].map((title,i)=>({id:id(),title,career,mode,status:(i<13?'Completado':(i===17||i===18||i===19?'En proceso':i===20?'Pendiente':'Pendiente')),stage:i<7?'Información base':i<13?'Coordinación':i<18?'Evidencias':i<20?'Evaluación':'Cierre',owner:'',due:'',notes:'Importado de Status ABET · 2026-01',createdAt:new Date().toISOString()}))));
function setSync(text,ok=true){$('#syncState').textContent=text;document.querySelector('.sync-dot').style.background=ok?'#71c9a7':'#f4ca71'}
function activeHistory(){return histories.find(item=>item.id===activeHistoryId)||histories[0]}
function saveHistories(){localStorage.setItem('abet-summary-histories',JSON.stringify(histories));localStorage.setItem('abet-active-history',activeHistoryId)}
async function persistHistories(){saveHistories();if(isCloud)await setDoc(doc(db,'abetMeta','histories'),{items:histories,updatedAt:serverTimestamp()})}
function openHistory(idToOpen){activeHistoryId=idToOpen;replaceSummaryRows(activeHistory().rows.map(row=>[...row]));saveHistories();view='summary';document.querySelector('.nav-item.active').classList.remove('active');document.querySelector('[data-view="summary"]').classList.add('active');render()}
function loadLocal(){const saved=localStorage.getItem('abet-records');records=saved?JSON.parse(saved):defaultRecords(); if(!saved)localStorage.setItem('abet-records',JSON.stringify(records));setSync('Modo local',false);render()}
function filtered(){const c=$('#careerFilter').value,m=$('#modeFilter').value,s=$('#statusFilter').value,q=norm($('#searchInput').value||'');return records.filter(r=>(c==='all'||r.career===c)&&(m==='all'||r.mode===m)&&(s==='all'||r.status===s)&&(!q||norm(`${r.title} ${r.career} ${r.owner} ${r.stage}`).includes(q)))}
function pct(arr){return arr.length?Math.round(arr.filter(r=>r.status==='Completado').length/arr.length*100):0}
function badge(status){return `<span class="pill ${status.replace(' ','-')}">${status}</span>`}
function renderDashboard(data){const byCareer=careers.map(c=>({name:c,data:data.filter(r=>r.career===c)})).filter(x=>x.data.length);const active=data.filter(r=>r.status==='En proceso'),pending=data.filter(r=>r.status==='Pendiente'||r.status==='Bloqueado');appEl.innerHTML=`<section class="summary-strip"><article class="metric featured"><span class="label">Avance consolidado</span><strong>${pct(data)}%</strong><p>${data.filter(r=>r.status==='Completado').length} de ${data.length} evidencias completadas</p></article><article class="metric"><span class="label">En proceso</span><strong>${active.length}</strong><p>Acciones que requieren seguimiento</p></article><article class="metric"><span class="label">Pendientes</span><strong>${pending.length}</strong><p>Incluye ${data.filter(r=>r.status==='Bloqueado').length} bloqueadas</p></article><article class="metric"><span class="label">Carreras</span><strong>${byCareer.length}</strong><p>Con información en el periodo</p></article></section><section class="grid-two"><article class="panel"><div class="panel-head"><h2>Avance por carrera</h2><span>Solo evidencia completada</span></div>${byCareer.map(x=>`<div class="progress-row"><span class="name" title="${x.name}">${x.name.replace('Ingeniería ','Ing. ')}</span><span class="bar"><i style="width:${pct(x.data)}%"></i></span><b>${pct(x.data)}%</b></div>`).join('')}</article><article class="panel"><div class="panel-head"><h2>Atención prioritaria</h2><span>${pending.length} por resolver</span></div><div class="status-list">${pending.slice(0,7).map(r=>`<div class="status-line"><div><b>${r.title}</b><span class="task-meta">${r.career} · ${r.mode}</span></div>${badge(r.status)}</div>`).join('')||'<p class="empty">No hay pendientes con estos filtros.</p>'}</div></article></section>`}
function renderRecords(data){appEl.innerHTML=`<section class="panel table-wrap"><div class="panel-head"><div><h2>Matriz de evidencias</h2><span>${data.length} registros visibles · clic para editar</span></div><button class="primary small-add" id="tableAdd">+ Agregar</button></div><table class="data-table"><thead><tr><th>Evidencia</th><th>Carrera</th><th>Modalidad</th><th>Etapa</th><th>Responsable</th><th>Estado</th></tr></thead><tbody>${data.map(r=>`<tr data-id="${r.id}"><td><span class="task-title">${r.title}</span>${r.notes?`<span class="task-meta">${r.notes}</span>`:''}</td><td>${r.career}</td><td>${r.mode}</td><td>${r.stage}</td><td>${r.owner||'—'}</td><td>${badge(r.status)}</td></tr>`).join('')}</tbody></table>${data.length?'':'<p class="empty">No hay registros que coincidan con los filtros.</p>'}</section>`;$('#tableAdd')?.addEventListener('click',()=>openTask())}
async function persistSummary(){saveSummaryRows();if(isCloud)await setDoc(doc(db,'abetMeta','summary'),{rows:summaryRows,updatedAt:serverTimestamp()})}
function statusClass(cell){const value=cell.split('\n')[0].toUpperCase();if(value.includes('CARGADO'))return 'status-cargado';if(value.includes('NO APLICA'))return 'status-aplica';if(value.includes('NO INICIADO'))return 'status-iniciado';return 'status-proceso'}
const escapeHtml=value=>String(value).replace(/[&<>'"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
function summaryParts(cell){const [status,...detail]=cell.split('\n');return {status:['CARGADO','EN PROCESO','NO INICIADO','NO APLICA'].includes(status)?status:'EN PROCESO',detail:detail.join('\n')}}
async function updateSummaryCell(row,col,status,detail){summaryRows[row][col]=[status,detail.trim()].filter(Boolean).join('\n');const h=activeHistory();if(h){h.rows=summaryRows.map(r=>[...r]);await persistHistories()}await persistSummary();setSync(isCloud?'Resumen e histórico sincronizados':'Cambios guardados localmente',!isCloud)}
function cleanText(value){return String(value??'').replace(/\r/g,'').trim()}
function processDetail(detail){
  // Preserve every line exactly as entered for EN PROCESO cells.
  // Nothing is reduced to only Total/Pendientes.
  return cleanText(detail);
}
function normalizeSummaryCell(value){
  const text=cleanText(value).replace(/\s*\|\s*/g,'\n');
  if(!text)return '';
  const upper=text.toUpperCase();
  let status='EN PROCESO';
  if(upper.includes('NO APLICA'))status='NO APLICA';
  else if(upper.includes('NO INICIADO'))status='NO INICIADO';
  else if(upper.includes('CARGADO')||upper.includes('APROBADO')&&!upper.includes('EN PROCESO'))status='CARGADO';
  else if(upper.includes('EN PROCESO')||upper.includes('PENDIENTE')||upper.includes('ESPERA')||upper.includes('ENVIADO'))status='EN PROCESO';
  const lines=text.split('\n').map(x=>x.trim()).filter(Boolean);
  let detail=lines.filter((line,i)=>!(i===0&&['CARGADO','EN PROCESO','NO INICIADO','NO APLICA'].includes(line.toUpperCase()))).join('\n');
  if(status==='EN PROCESO')detail=processDetail(detail||text);
  if(status==='CARGADO'||status==='NO APLICA')detail='';
  return [status,detail].filter(Boolean).join('\n');
}
function normalizeImportedRows(rawRows){
  const rows=rawRows.map(r=>r.map(v=>cleanText(v))).filter(r=>r.some(Boolean));
  if(!rows.length)throw new Error('El archivo no contiene datos.');
  const headerIndex=rows.findIndex(r=>r.some(v=>norm(v)==='carrera')&&r.some(v=>norm(v)==='modalidad'));
  if(headerIndex<0)throw new Error('No se encontró una fila de encabezados con Carrera y Modalidad.');
  const headers=rows[headerIndex].map(v=>norm(v));
  const aliases={
    'carrera':['carrera'],'modalidad':['modalidad'],'periodo':['periodo'],'malla':['malla'],'organigrama':['organigrama'],
    'articulacion':['articulacion'],'delegados':['delegados'],'ard':['ard'],'ifc':['ifc'],'graduandos':['graduandos'],
    'ppp':['ppp'],'rc':['rc'],'rv':['rv'],'lcfc':['lcfc']
  };
  const indexes=summaryHeaders.map(h=>{const key=norm(h);const names=aliases[key]||[key];return headers.findIndex(x=>names.includes(x))});
  if(indexes[0]<0||indexes[1]<0)throw new Error('No se pudieron mapear Carrera y Modalidad.');
  const data=rows.slice(headerIndex+1).filter(r=>cleanText(r[indexes[0]])).map(r=>indexes.map((idx,ci)=>{
    const value=idx>=0?r[idx]:'';return ci<2?cleanText(value):normalizeSummaryCell(value);
  }));
  if(!data.length)throw new Error('No se encontraron carreras debajo de los encabezados.');
  return data;
}
function formatDateEs(date){if(!date)return '';const [y,m,d]=date.split('-');return `${d}/${m}/${y}`}
function currentPeriod(){return '2026-01'}
function exportTitleFor(history){const base=`Cuadro resumen ABET · ${currentPeriod()}`;return history?.includeDate&&history.date?`${base} · ${formatDateEs(history.date)}`:base}
function buildStaticExport(area,history){
  const wrapper=document.createElement('section');wrapper.className='panel export-static export-copy';wrapper.id='summaryExportCopy';
  wrapper.innerHTML=`<div class="export-title-static">${escapeHtml(exportTitleFor(history))}</div><div class="export-subtitle">Cuadro resumen de evidencias</div><table class="data-table summary-table export-table"><thead><tr>${summaryHeaders.map(h=>`<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${summaryRows.map(row=>`<tr>${row.map((cell,ci)=>{if(ci<2)return `<td class="identity-cell">${escapeHtml(cell)}</td>`;const part=summaryParts(cell);const detail=part.status==='EN PROCESO'?processDetail(part.detail):part.detail;return `<td class="cell-state ${statusClass(part.status)}"><div class="export-status">${escapeHtml(part.status)}</div>${detail?`<div class="export-detail">${escapeHtml(detail).replace(/\n/g,'<br>')}</div>`:''}</td>`}).join('')}</tr>`).join('')}</tbody></table>`;
  document.body.append(wrapper);return wrapper;
}
async function exportSummaryImage(history=activeHistory()){
  if(!window.html2canvas){alert('La herramienta de exportación aún está cargando. Inténtalo nuevamente en unos segundos.');return}
  const copy=buildStaticExport($('#summaryExport'),history);
  try{
    await document.fonts?.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const table=copy.querySelector('.summary-table');copy.style.width=`${Math.ceil(table.scrollWidth+42)}px`;
    const canvas=await window.html2canvas(copy,{backgroundColor:'#ffffff',scale:2,windowWidth:copy.scrollWidth,windowHeight:copy.scrollHeight,scrollX:0,scrollY:0,useCORS:true,logging:false});
    const link=document.createElement('a');const suffix=history?.date?`-${history.date}`:`-${new Date().toISOString().slice(0,10)}`;link.download=`Resumen-ABET${suffix}.png`;link.href=canvas.toDataURL('image/png');link.click();
  }finally{copy.remove()}
}
let processSyncedHeight=48;
function syncProcessTextareaHeights(preferredHeight=null){
  const areas=[...document.querySelectorAll('.cell-state.status-proceso .summary-detail')];
  if(!areas.length)return;

  // 1) Measure the real height required to display ALL written content.
  areas.forEach(area=>{
    area.style.height='auto';
    area.style.overflow='hidden';
  });
  const contentHeight=Math.max(48,...areas.map(area=>Math.ceil(area.scrollHeight)));

  // 2) If the user manually resized one EN PROCESO textarea, use that size
  //    for every EN PROCESO textarea, but never smaller than its content.
  if(Number.isFinite(preferredHeight)){
    processSyncedHeight=Math.max(48,Math.ceil(preferredHeight));
  }
  const targetHeight=Math.max(contentHeight,processSyncedHeight);
  processSyncedHeight=targetHeight;

  // 3) Apply exactly the same visible height to all EN PROCESO editable areas.
  areas.forEach(area=>{
    area.style.height=`${targetHeight}px`;
    area.style.overflow='hidden';
  });
}
function bindProcessTextareaResizeSync(){
  if(!window.ResizeObserver)return;
  let applying=false;
  let lastApplied=0;
  const observer=new ResizeObserver(entries=>{
    if(applying)return;
    const entry=entries.find(item=>item.target.closest('.cell-state.status-proceso'));
    if(!entry)return;

    const measured=Math.ceil(entry.contentRect.height);
    // Ignore ResizeObserver notifications caused by our own synchronized resize.
    if(Math.abs(measured-lastApplied)<=1)return;

    applying=true;
    requestAnimationFrame(()=>{
      syncProcessTextareaHeights(measured);
      lastApplied=Math.ceil(entry.target.getBoundingClientRect().height);
      requestAnimationFrame(()=>{applying=false});
    });
  });

  document.querySelectorAll('.cell-state.status-proceso .summary-detail').forEach(area=>observer.observe(area));
}
function renderSummary(){
  const history=activeHistory();
  appEl.innerHTML=`<section id="summaryExport" class="panel table-wrap"><div class="panel-head"><div><h2>Cuadro resumen de evidencias</h2><span>${summaryRows.length} carreras/modalidades${history?.date?` · ${formatDateEs(history.date)}`:''}</span></div><div class="summary-actions"><label class="date-toggle"><input id="summaryIncludeDate" type="checkbox" ${history?.includeDate?'checked':''}> Mostrar fecha al exportar</label><button id="exportSummaryBtn" class="primary">⇩ Exportar PNG</button></div></div><p class="summary-note">Selecciona el estado y escribe el detalle debajo. En “EN PROCESO”, se muestra y exporta todo el texto escrito, respetando cada línea.</p><table class="data-table summary-table"><thead><tr>${summaryHeaders.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${summaryRows.map((row,ri)=>`<tr>${row.map((cell,ci)=>{if(ci<2)return `<td>${escapeHtml(cell)}</td>`;const part=summaryParts(cell);return `<td class="cell-state ${statusClass(part.status)}"><select class="summary-status" data-summary-row="${ri}" data-summary-col="${ci}">${['CARGADO','EN PROCESO','NO INICIADO','NO APLICA'].map(s=>`<option ${s===part.status?'selected':''}>${s}</option>`).join('')}</select><textarea class="summary-detail" data-summary-row="${ri}" data-summary-col="${ci}" placeholder="Agregar detalle">${escapeHtml(part.detail)}</textarea></td>`}).join('')}</tr>`).join('')}</tbody></table></section>`;
  $('#exportSummaryBtn').addEventListener('click',()=>exportSummaryImage(history));
  $('#summaryIncludeDate').addEventListener('change',async e=>{history.includeDate=e.target.checked;await persistHistories()});
  document.querySelectorAll('.summary-status').forEach(select=>select.addEventListener('change',async()=>{const r=+select.dataset.summaryRow,c=+select.dataset.summaryCol,detail=document.querySelector(`.summary-detail[data-summary-row="${r}"][data-summary-col="${c}"]`);select.closest('td').className=`cell-state ${statusClass(select.value)}`;await updateSummaryCell(r,c,select.value,detail.value)}));
  document.querySelectorAll('.summary-detail').forEach(area=>{area.addEventListener('input',()=>syncProcessTextareaHeights());area.addEventListener('blur',async()=>{const r=+area.dataset.summaryRow,c=+area.dataset.summaryCol,status=document.querySelector(`.summary-status[data-summary-row="${r}"][data-summary-col="${c}"]`).value;await updateSummaryCell(r,c,status,area.value)})});
  bindProcessTextareaResizeSync();
  requestAnimationFrame(()=>syncProcessTextareaHeights());
}
function downloadBlob(name,content,type='application/json'){const blob=new Blob([content],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
function exportHistoryJson(){downloadBlob(`historico-ABET-${new Date().toISOString().slice(0,10)}.json`,JSON.stringify({version:1,period:currentPeriod(),exportedAt:new Date().toISOString(),histories},null,2))}
async function importHistoryJson(file){const data=JSON.parse(await file.text());const incoming=Array.isArray(data)?data:data.histories;if(!Array.isArray(incoming))throw new Error('El JSON no contiene un histórico válido.');histories=incoming.map(h=>({...h,id:h.id||id(),includeDate:h.includeDate!==false,rows:(h.rows||[]).map(r=>[...r])})).filter(h=>h.rows.length);if(!histories.length)throw new Error('El archivo no contiene cuadros resumen.');activeHistoryId=histories[0].id;replaceSummaryRows(histories[0].rows.map(r=>[...r]));await persistHistories();await persistSummary();render()}
async function importExcelSnapshot(file,date,includeDate){
  if(!window.XLSX)throw new Error('La librería para Excel aún no está disponible.');
  const buf=await file.arrayBuffer();const wb=XLSX.read(buf,{type:'array'});const ws=wb.Sheets[wb.SheetNames[0]];const rawRows=XLSX.utils.sheet_to_json(ws,{header:1,defval:'',raw:false});const rows=normalizeImportedRows(rawRows);
  const snapshot={id:id(),date,includeDate,sourceName:file.name,createdAt:new Date().toISOString(),rows};histories.unshift(snapshot);activeHistoryId=snapshot.id;replaceSummaryRows(rows.map(r=>[...r]));await persistHistories();await persistSummary();setSync(isCloud?'Nuevo resumen sincronizado':'Nuevo resumen guardado',!isCloud);openHistory(snapshot.id)
}
async function deleteHistory(historyId){if(histories.length<=1){alert('Debe existir al menos un cuadro resumen en el histórico.');return}if(!confirm('¿Eliminar este cuadro del histórico?'))return;histories=histories.filter(h=>h.id!==historyId);if(activeHistoryId===historyId){activeHistoryId=histories[0].id;replaceSummaryRows(histories[0].rows.map(r=>[...r]));await persistSummary()}await persistHistories();render()}
function renderHistory(){
  appEl.innerHTML=`<section class="panel history-panel"><div class="panel-head"><div><h2>Histórico de cuadros resumen</h2><span>${histories.length} versiones guardadas</span></div><div class="history-top-actions"><button class="ghost" id="importHistoryBtn">Importar histórico</button><input id="importHistoryFile" type="file" accept="application/json,.json" hidden><button class="ghost" id="exportHistoryBtn">Exportar histórico</button></div></div><div class="import-box"><label>Excel para nuevo resumen<input id="summaryExcelFile" type="file" accept=".xlsx,.xls,.csv" /></label><label>Fecha del resumen<input id="summaryDate" type="date" value="${new Date().toISOString().slice(0,10)}" /></label><label class="date-visibility"><input id="newIncludeDate" type="checkbox" checked><span>Mostrar fecha al exportar PNG</span></label><button class="primary" id="createSummaryBtn">Generar nuevo cuadro</button></div><p class="history-help">El Excel debe incluir una fila con los encabezados Carrera y Modalidad. El sistema detecta las columnas del cuadro resumen y guarda la nueva versión en el histórico.</p><div class="history-grid">${histories.map(h=>`<article class="history-card ${h.id===activeHistoryId?'active':''}"><div class="history-card-head"><div><span class="history-date">${h.date?formatDateEs(h.date):'Sin fecha'}</span><h3>${escapeHtml(h.sourceName||'Cuadro resumen')}</h3></div><span class="history-badge">${h.rows.length} filas</span></div><p>Creado: ${new Date(h.createdAt||Date.now()).toLocaleString('es-PE')}<br>Fecha en PNG: ${h.includeDate?'Sí':'No'}</p><div class="history-actions"><button class="primary open-history" data-history="${h.id}">Abrir</button><button class="ghost export-history-png" data-history="${h.id}">PNG</button><button class="danger delete-history" data-history="${h.id}">Eliminar</button></div></article>`).join('')}</div></section>`;
  $('#createSummaryBtn').addEventListener('click',async()=>{const file=$('#summaryExcelFile').files[0],date=$('#summaryDate').value;if(!file){alert('Selecciona un archivo Excel.');return}if(!date){alert('Selecciona la fecha del resumen.');return}try{await importExcelSnapshot(file,date,$('#newIncludeDate').checked)}catch(e){alert(`No se pudo generar el cuadro: ${e.message}`)}});
  $('#exportHistoryBtn').addEventListener('click',exportHistoryJson);$('#importHistoryBtn').addEventListener('click',()=>$('#importHistoryFile').click());$('#importHistoryFile').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{await importHistoryJson(file)}catch(err){alert(`No se pudo importar el histórico: ${err.message}`)}});
  document.querySelectorAll('.open-history').forEach(b=>b.addEventListener('click',()=>openHistory(b.dataset.history)));
  document.querySelectorAll('.export-history-png').forEach(b=>b.addEventListener('click',async()=>{const h=histories.find(x=>x.id===b.dataset.history);if(!h)return;const previous=summaryRows.map(r=>[...r]);replaceSummaryRows(h.rows.map(r=>[...r]));try{await exportSummaryImage(h)}finally{replaceSummaryRows(previous)}}));
  document.querySelectorAll('.delete-history').forEach(b=>b.addEventListener('click',()=>deleteHistory(b.dataset.history)));
}
function renderBoard(data){const states=['Pendiente','En proceso','Bloqueado','Completado'];appEl.innerHTML=`<section class="board">${states.map(state=>{const list=data.filter(r=>r.status===state);return `<div class="column"><div class="column-header"><b>${state}</b><span class="column-count">${list.length}</span></div>${list.map(r=>`<article class="card ${state.replace(' ','-')}" data-id="${r.id}"><p>${r.title}</p><span class="stage">${r.stage}</span><div class="card-foot"><small>${r.career.replace('Ingeniería ','Ing. ')}</small><small>${r.mode}</small></div>${r.owner?`<small>◉ ${r.owner}</small>`:''}</article>`).join('')||'<p class="empty">Sin tareas</p>'}</div>`}).join('')}</section>`}
function render(){const data=filtered();$('#pageTitle').textContent={dashboard:'Panorama general',summary:'Cuadro resumen',history:'Histórico',records:'Matriz de evidencias',board:'Tablero de tareas'}[view];if(view==='dashboard')renderDashboard(data);if(view==='summary')renderSummary();if(view==='history')renderHistory();if(view==='records')renderRecords(data);if(view==='board')renderBoard(data);document.querySelectorAll('[data-id]').forEach(e=>e.addEventListener('click',()=>openTask(records.find(r=>r.id===e.dataset.id))))}
function fillCareerOptions(){const html=careers.map(c=>`<option>${c}</option>`).join('');$('#careerFilter').insertAdjacentHTML('beforeend',html);$('#taskCareer').innerHTML=html}
function openTask(r={}){$('#dialogTitle').textContent=r.id?'Editar evidencia':'Nueva tarea';$('#taskId').value=r.id||'';$('#taskTitle').value=r.title||'';$('#taskCareer').value=r.career||careers[0];$('#taskMode').value=r.mode||'Regular';$('#taskStatus').value=r.status||'Pendiente';$('#taskStage').value=r.stage||'Información base';$('#taskOwner').value=r.owner||'';$('#taskDue').value=r.due||'';$('#taskNotes').value=r.notes||'';$('#deleteTaskBtn').hidden=!r.id;dialog.showModal()}
async function persist(r){if(isCloud)await setDoc(doc(db,'abetRecords',r.id),{...r,updatedAt:serverTimestamp()});else{const i=records.findIndex(x=>x.id===r.id);if(i>=0)records[i]=r;else records.push(r);localStorage.setItem('abet-records',JSON.stringify(records));render()}}
async function remove(idToDelete){if(isCloud)await deleteDoc(doc(db,'abetRecords',idToDelete));else{records=records.filter(r=>r.id!==idToDelete);localStorage.setItem('abet-records',JSON.stringify(records));render()}}
function watchSummary(){onSnapshot(doc(db,'abetMeta','summary'),snap=>{if(!snap.exists()){setDoc(doc(db,'abetMeta','summary'),{rows:summaryRows,updatedAt:serverTimestamp()});return}replaceSummaryRows(snap.data().rows||summaryRows);if(view==='summary')render()})}
function watchHistories(){onSnapshot(doc(db,'abetMeta','histories'),snap=>{if(!snap.exists()){persistHistories();return}const items=snap.data().items;if(Array.isArray(items)&&items.length){histories=items;saveHistories();if(!histories.some(h=>h.id===activeHistoryId))activeHistoryId=histories[0].id;if(view==='history')render()}})}
async function setupFirebase(){try{const fb=initializeApp(firebaseConfig);auth=getAuth(fb);db=getFirestore(fb);onAuthStateChanged(auth,async user=>{if(!user){try{await signInAnonymously(auth)}catch{loadLocal()}return}isCloud=true;$('#loginBtn').textContent=user.isAnonymous?'Acceso compartido':'✓ '+(user.displayName||'Sesión activa');setSync('Sincronizado');watchSummary();watchHistories();onSnapshot(collection(db,'abetRecords'),async snap=>{if(snap.empty){const initial=defaultRecords(),batch=writeBatch(db);initial.forEach(r=>batch.set(doc(db,'abetRecords',r.id),r));await batch.commit();return}records=snap.docs.map(d=>d.data());render()},()=>loadLocal())})}catch{loadLocal()}}
fillCareerOptions();['careerFilter','modeFilter','statusFilter','searchInput'].forEach(x=>$('#'+x).addEventListener(x==='searchInput'?'input':'change',render));document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;document.querySelector('.nav-item.active').classList.remove('active');b.classList.add('active');render()}));$('#newTaskBtn').addEventListener('click',()=>openTask());$('#loginBtn').addEventListener('click',async()=>{try{await signInWithPopup(auth,new GoogleAuthProvider())}catch(e){alert('No se pudo iniciar sesión. Habilita Google en Firebase Authentication o usa el acceso compartido.') }});$('#taskForm').addEventListener('submit',async e=>{e.preventDefault();const r={id:$('#taskId').value||id(),title:$('#taskTitle').value.trim(),career:$('#taskCareer').value,mode:$('#taskMode').value,status:$('#taskStatus').value,stage:$('#taskStage').value,owner:$('#taskOwner').value.trim(),due:$('#taskDue').value,notes:$('#taskNotes').value.trim(),createdAt:new Date().toISOString()};await persist(r);dialog.close()});$('#deleteTaskBtn').addEventListener('click',async()=>{if(confirm('¿Eliminar esta tarea?')){await remove($('#taskId').value);dialog.close()}});setupFirebase();

// The single page of the local UI, in Spanish: it is meant for the people who handle the documents.

export function page(token: string, formats: string): string {
  return `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>antifaz</title>
<style>
:root{color-scheme:light dark;--b:#8885;--a:#3b5b7a}*{box-sizing:border-box}
body{font:15px/1.5 system-ui,sans-serif;margin:0 auto;padding:20px;max-width:1300px}
h1{font-size:22px;margin:0}.sub{opacity:.7;margin-bottom:16px}
nav button{font:inherit;padding:8px 14px;border:1px solid var(--b);background:none;border-radius:8px 8px 0 0;cursor:pointer;color:inherit}
nav button.on{background:var(--a);color:#fff;border-color:var(--a)}
section{display:none;border-top:2px solid var(--a);padding-top:14px}section.on{display:block}
.two{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:800px){.two{grid-template-columns:1fr}}
textarea{width:100%;height:55vh;font:13px/1.45 ui-monospace,monospace;padding:10px;border:1px solid var(--b);border-radius:8px;background:none;color:inherit}
.row{display:flex;gap:8px;margin:8px 0;align-items:center;flex-wrap:wrap}
input{font:inherit;padding:6px 8px;border:1px solid var(--b);border-radius:8px;background:none;color:inherit}
.btn,.row button{font:inherit;padding:7px 14px;border-radius:8px;border:1px solid var(--a);background:var(--a);color:#fff;cursor:pointer;text-decoration:none}
.row button.alt,td button{background:none;color:var(--a);border:1px solid var(--a);border-radius:8px;cursor:pointer;font:inherit;padding:4px 10px}
table{border-collapse:collapse;width:100%;font-size:14px}td,th{border-bottom:1px solid var(--b);padding:5px 8px;text-align:left;vertical-align:top}
td:first-child{font-family:ui-monospace,monospace;color:var(--a);white-space:nowrap}
.warn{background:#f9c74f33;border:1px solid #f9c74f;padding:8px 12px;border-radius:8px;margin:10px 0}.msg{opacity:.8}
</style></head><body>
<h1>antifaz</h1><div class="sub">Seudonimiza tus documentos antes de dárselos a una IA. Nada sale de este equipo.</div>
<nav><button class="on" data-s="s1">1 · Enmascarar texto</button><button data-s="s2">2 · Restaurar respuesta</button><button data-s="s3">Archivos</button><button data-s="s4">Tabla de equivalencias</button></nav>
<section id="s1" class="on"><div class="two"><div><b>Texto original</b><textarea id="orig" placeholder="Pega aquí el texto con datos personales…"></textarea>
<div class="row"><input id="doc" placeholder="Nombre del documento (opcional)"><button id="bMask">Enmascarar →</button></div></div>
<div><b>Texto para la IA</b><textarea id="masked" readonly></textarea><div class="row"><button class="alt" id="cMask">Copiar</button><span class="msg" id="mMask"></span></div></div></div></section>
<section id="s2"><div class="two"><div><b>Respuesta de la IA (con marcadores)</b><textarea id="answer" placeholder="Pega la respuesta de la IA…"></textarea>
<div class="row"><button id="bRest">Restaurar →</button></div></div>
<div><b>Respuesta con los datos reales</b><textarea id="restored" readonly></textarea><div class="row"><button class="alt" id="cRest">Copiar</button><span class="msg" id="mRest"></span></div></div></div></section>
<section id="s3"><p>Formatos: ${formats}. Los PDF se devuelven como texto.</p>
<div class="row"><input type="file" id="files" multiple><button id="bFiles">Enmascarar archivos</button><button class="alt" id="bFilesR">Restaurar archivos</button></div><div id="mFiles"></div></section>
<section id="s4"><div class="warn">⚠️ Esta tabla contiene los datos reales. No la compartas.</div>
<div class="row"><input id="q" placeholder="Buscar…"></div>
<table><thead><tr><th>Marcador</th><th>Tipo</th><th>Valor real</th><th>Variantes</th><th>Apariciones</th><th>Documentos</th><th></th></tr></thead><tbody id="tb"></tbody></table></section>
<script>
const T=${JSON.stringify(token)};const $=(id)=>document.getElementById(id);
async function api(r,d){const x=await fetch("/api/"+r+"?t="+T,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d||{})});const j=await x.json();if(j.error)throw new Error(j.error);return j}
document.querySelectorAll("nav button").forEach((b)=>b.onclick=()=>{document.querySelectorAll("nav button,section").forEach((e)=>e.classList.remove("on"));b.classList.add("on");$(b.dataset.s).classList.add("on");if(b.dataset.s==="s4")table()});
$("bMask").onclick=async()=>{$("mMask").textContent="Procesando…";try{const j=await api("mask",{text:$("orig").value,document:$("doc").value});$("masked").value=j.text;$("mMask").textContent=j.count+" datos sustituidos"}catch(e){$("mMask").textContent=e.message}};
$("bRest").onclick=async()=>{const j=await api("unmask",{text:$("answer").value});$("restored").value=j.text;$("mRest").textContent=j.count+" marcadores restaurados"+(j.unknown.length?" · ⚠ no están en la bóveda: "+j.unknown.join(" "):"")};
$("cMask").onclick=()=>{navigator.clipboard.writeText($("masked").value);$("mMask").textContent="Copiado"};
$("cRest").onclick=()=>{navigator.clipboard.writeText($("restored").value);$("mRest").textContent="Copiado"};
async function files(mode){$("mFiles").textContent="";for(const f of $("files").files){
const data=await new Promise((r)=>{const fr=new FileReader();fr.onload=()=>r(String(fr.result).split(",")[1]);fr.readAsDataURL(f)});
const p=document.createElement("p");try{const j=await api("file",{name:f.name,data,mode});const a=document.createElement("a");
a.href="data:application/octet-stream;base64,"+j.data;a.download=j.name;a.textContent="⬇ "+j.name;a.className="btn";p.append(a," ",j.summary)}catch(e){p.textContent=f.name+": "+e.message}$("mFiles").append(p)}}
$("bFiles").onclick=()=>files("mask");$("bFilesR").onclick=()=>files("unmask");
async function table(){const j=await api("table");const q=$("q").value.toLowerCase();$("tb").textContent="";
for(const r of j.rows){const tr=document.createElement("tr");for(const k of["marker","type","value","variants","occurrences","documents"]){const td=document.createElement("td");td.textContent=r[k];tr.append(td)}
const td=document.createElement("td");if(r.note!=="excluida"){const b=document.createElement("button");b.textContent="No es dato personal";b.onclick=async()=>{await api("exclude",{marker:r.marker});table()};td.append(b)}else td.textContent="excluida";tr.append(td);
if(!q||tr.textContent.toLowerCase().includes(q))$("tb").append(tr)}}
$("q").oninput=table;
</script></body></html>`;
}

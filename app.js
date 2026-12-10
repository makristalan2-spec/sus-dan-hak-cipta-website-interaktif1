"use strict";
document.addEventListener("DOMContentLoaded", function(){
  const $ = id => document.getElementById(id);
  const read = (k,d) => { try{ return JSON.parse(localStorage.getItem(k)) ?? d; }catch(e){ return d; } };
  const write = (k,v) => localStorage.setItem(k, JSON.stringify(v));
  const safe = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  let responses = read("k13_sus_v2", []);
  let assets = read("k13_assets_v2", []);

  const titles = {
    dashboard:"Dashboard", panduan:"Panduan Penggunaan", skenario:"Skenario Pengujian",
    kuesioner:"Kuesioner SUS", perhitungan:"Perhitungan Skor SUS", hasil:"Hasil & Grafik",
    aset:"Registri Aset", lisensi:"Lisensi Creative Commons", video:"Video Interaktif",
    asisten:"Asisten Tanya Jawab", pengaturan:"Pengaturan & PWA"
  };

  window.go = function(id){
    document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === id));
    document.querySelectorAll(".nav button").forEach(b => b.classList.toggle("active", b.dataset.page === id));
    const t = $("pageTitle"); if(t) t.textContent = titles[id] || "Dashboard";
    if(id === "hasil") renderResults();
    if(id === "aset") renderAssets();
    if(id === "video" && typeof window.initVideoPage === "function") window.initVideoPage();
    if(id !== "video" && typeof window.pauseVideoIfPlaying === "function") window.pauseVideoIfPlaying();
  };

  document.querySelectorAll(".nav button").forEach(b => b.addEventListener("click", () => window.go(b.dataset.page)));
  const qh = $("quickHelp"); if(qh) qh.onclick = () => window.go("panduan");

  /* THEME */
  if(read("k13_theme","light") === "dark") document.body.classList.add("dark");
  function syncTheme(){ const t=$("themeToggle"); if(t) t.textContent = document.body.classList.contains("dark")?"☀️":"🌙"; }
  function toggleTheme(){
    document.body.classList.toggle("dark");
    write("k13_theme", document.body.classList.contains("dark")?"dark":"light");
    syncTheme();
    if($("hasil") && $("hasil").classList.contains("active")) drawChart();
  }
  if($("themeToggle")) $("themeToggle").onclick = toggleTheme;
  if($("themeToggle2")) $("themeToggle2").onclick = toggleTheme;
  syncTheme();

  function grade(s){ return s<51?"Poor":s<71?"OK / Marginal":s<86?"Good":"Excellent"; }
  function msgSus(t){ const f=$("susFeedback"); if(!f) return; f.hidden=false; f.textContent=t; }

  /* SUBMIT SUS */
  if($("submitSus")) $("submitSus").onclick = function(){
    const answers = [];
    for(let i=0;i<10;i++){
      const sel = document.querySelector('input[name="q'+i+'"]:checked');
      if(!sel){ msgSus("Mohon jawab semua 10 pernyataan."); return; }
      answers.push(+sel.value);
    }
    const consent = $("consent");
    if(!consent || !consent.checked){ msgSus("Centang persetujuan sebelum mengirim."); return; }
    const score = answers.reduce((s,n,i)=> s + (i%2===0 ? n-1 : 5-n), 0) * 2.5;
    responses.push({
      date: new Date().toISOString(),
      respondent: ($("respondent").value.trim() || "Anonim"),
      system: ($("systemName").value.trim() || "Tidak disebutkan"),
      answers, score
    });
    write("k13_sus_v2", responses);
    msgSus("Skor SUS: " + score.toFixed(1) + " (" + grade(score) + "). Jawaban tersimpan di browser ini.");
    refreshDashboard();
  };
  if($("resetSus")) $("resetSus").onclick = function(){
    document.querySelectorAll('#questions input[type="radio"]').forEach(x => x.checked = false);
    if($("consent")) $("consent").checked = false;
    if($("respondent")) $("respondent").value = "";
    const f=$("susFeedback"); if(f) f.hidden = true;
  };

  /* RESULTS */
  function renderResults(){
    if(!$("resultCount")) return;
    const avg = responses.length ? responses.reduce((s,r)=>s+r.score,0)/responses.length : null;
    $("resultCount").textContent = responses.length;
    $("resultAverage").textContent = avg===null?"—":avg.toFixed(1);
    $("resultGrade").textContent = avg===null?"—":grade(avg);
    $("resultRange").textContent = responses.length
      ? Math.min(...responses.map(x=>x.score)).toFixed(1)+"–"+Math.max(...responses.map(x=>x.score)).toFixed(1)
      : "—";
    $("history").innerHTML = responses.length
      ? responses.slice().reverse().map(r=>'<tr><td>'+new Date(r.date).toLocaleString("id-ID")+'</td><td>'+safe(r.respondent)+'</td><td>'+safe(r.system)+'</td><td><b>'+r.score.toFixed(1)+'</b></td><td>'+grade(r.score)+'</td></tr>').join("")
      : '<tr><td colspan="5" class="muted">Belum ada data pengujian.</td></tr>';
    drawChart();
  }
  function drawChart(){
    const c = $("chart"); if(!c) return;
    const ctx = c.getContext("2d"), w = c.width, h = c.height;
    ctx.clearRect(0,0,w,h); ctx.font = "13px system-ui";
    const line = getComputedStyle(document.body).getPropertyValue("--line");
    const muted = getComputedStyle(document.body).getPropertyValue("--muted");
    const primary = getComputedStyle(document.body).getPropertyValue("--primary");
    const text = getComputedStyle(document.body).getPropertyValue("--text");
    [0,25,50,75,100].forEach(v=>{
      const y = h-32 - v/100*(h-58);
      ctx.strokeStyle = line; ctx.beginPath(); ctx.moveTo(42,y); ctx.lineTo(w-12,y); ctx.stroke();
      ctx.fillStyle = muted; ctx.fillText(v, 8, y+4);
    });
    const data = responses.slice(-25), step = (w-60)/Math.max(data.length,1), bw = step*0.58;
    data.forEach((r,i)=>{
      const bh = r.score/100*(h-58), x = 48+i*step+(step-bw)/2;
      ctx.fillStyle = primary; ctx.fillRect(x, h-32-bh, bw, bh);
      ctx.fillStyle = text; ctx.fillText(r.score.toFixed(0), x, h-37-bh);
    });
  }

  /* CSV */
  function downloadBlob(name, data, type){
    const u = URL.createObjectURL(new Blob([data], {type}));
    const a = document.createElement("a"); a.href = u; a.download = name; a.click();
    setTimeout(()=>URL.revokeObjectURL(u), 1000);
  }
  function csv(name, rows){
    const text = rows.map(row => row.map(v => '"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
    downloadBlob(name, "\ufeff"+text, "text/csv;charset=utf-8");
  }
  if($("exportSus")) $("exportSus").onclick = function(){
    if(!responses.length) return alert("Belum ada hasil untuk diekspor.");
    const head = ["Tanggal","Responden","Sistem"]; for(let i=1;i<=10;i++) head.push("Q"+i); head.push("Skor");
    csv("hasil_sus_kelompok13.csv", [head, ...responses.map(r=>[r.date,r.respondent,r.system,...r.answers,r.score])]);
  };
  if($("clearSus")) $("clearSus").onclick = function(){
    if(confirm("Hapus semua hasil SUS dari browser ini?")){
      responses = []; write("k13_sus_v2", responses); renderResults(); refreshDashboard();
    }
  };

  /* ASSETS */
  if($("addAsset")) $("addAsset").onclick = function(){
    const title=$("assetTitle").value.trim(), creator=$("creator").value.trim();
    const source=$("assetSource").value.trim(), license=$("assetLicense").value;
    if(!title||!creator||!source||!license) return alert("Lengkapi nama aset, pencipta, sumber, dan lisensi.");
    try{ new URL(source); }catch(e){ return alert("URL sumber harus valid dan diawali http:// atau https://."); }
    assets.push({ id: Date.now(), title, creator, source, license, notes: $("assetNotes").value.trim(), date: new Date().toISOString() });
    write("k13_assets_v2", assets);
    ["assetTitle","creator","assetSource","assetNotes"].forEach(id => { if($(id)) $(id).value = ""; });
    $("assetLicense").value = "";
    renderAssets(); refreshDashboard();
  };
  function renderAssets(){
    const box = $("assetList"); if(!box) return;
    const term = (($("assetSearch") && $("assetSearch").value) || "").toLowerCase();
    const list = assets.filter(a => [a.title,a.creator,a.license].join(" ").toLowerCase().includes(term));
    box.innerHTML = list.length
      ? list.slice().reverse().map(a => '<div class="asset"><div><b>'+safe(a.title)+'</b><p>'+safe(a.creator)+' · <span class="pill">'+safe(a.license)+'</span></p><p><a href="'+safe(a.source)+'" target="_blank" rel="noopener noreferrer">'+safe(a.source)+'</a></p><p>'+safe(a.notes)+'</p></div><button class="btn danger" data-remove="'+a.id+'">Hapus</button></div>').join("")
      : '<p class="muted">Tidak ada aset yang cocok atau belum ada aset.</p>';
    box.querySelectorAll("[data-remove]").forEach(b => b.onclick = function(){
      if(confirm("Hapus catatan aset ini?")){
        assets = assets.filter(a => a.id !== Number(b.dataset.remove));
        write("k13_assets_v2", assets); renderAssets(); refreshDashboard();
      }
    });
  }
  if($("assetSearch")) $("assetSearch").addEventListener("input", renderAssets);
  if($("exportAssets")) $("exportAssets").onclick = function(){
    if(!assets.length) return alert("Belum ada aset untuk diekspor.");
    csv("registri_aset_kelompok13.csv", [["Nama aset","Pencipta","Sumber","Lisensi","Catatan","Tanggal"], ...assets.map(a=>[a.title,a.creator,a.source,a.license,a.notes,a.date])]);
  };

  /* CHAT */
  const replies = [
    {keys:["sus","system usability"],text:"SUS (System Usability Scale) adalah instrumen kuesioner berisi 10 pernyataan untuk mengukur persepsi pengguna terhadap kemudahan penggunaan sistem."},
    {keys:["rumus","hitung","skor","ganjil","genap"],text:"Item ganjil (1,3,5,7,9): jawaban dikurangi 1. Item genap (2,4,6,8,10): 5 dikurangi jawaban. Jumlah kontribusi dikalikan 2,5 untuk memperoleh skor 0–100."},
    {keys:["video","checkpoint","menit 60","menit60","tiap menit"],text:"Video interaktif memiliki checkpoint setiap 1 menit (01:00, 02:00, 03:00, 04:00). Saat checkpoint tercapai, video berhenti dan muncul pertanyaan wajib sampai dijawab benar."},
    {keys:["hak cipta","copyright"],text:"Hak cipta melindungi karya pencipta. Sebelum memakai karya pihak lain, periksa izin atau lisensinya dan berikan atribusi sesuai ketentuan."},
    {keys:["creative commons","lisensi","cc by","cc0"],text:"Creative Commons menyediakan syarat berbagi karya. BY = atribusi; SA = berbagi adaptasi dengan lisensi serupa; NC = nonkomersial; ND = tidak boleh membagikan adaptasi. Periksa lisensi asli."},
    {keys:["data","csv","ekspor"],text:"Hasil SUS dan registri aset dapat diekspor melalui tombol Ekspor CSV di halaman Hasil & Grafik atau Registri Aset."},
    {keys:["offline","pwa"],text:"Aplikasi ini dapat dijalankan secara lokal setelah file disimpan dalam satu folder."},
    {keys:["halo","hai"],text:"Halo! Saya dapat membantu pertanyaan dasar seputar SUS, rumus skor, video interaktif, hak cipta, lisensi Creative Commons, ekspor data, dan mode offline."}
  ];
  function addBubble(t, user){
    const box = $("chatMessages"); if(!box) return;
    const d = document.createElement("div"); d.className = "bubble" + (user?" user":""); d.textContent = t;
    box.appendChild(d); box.scrollTop = box.scrollHeight;
  }
  if($("chatForm")) $("chatForm").onsubmit = function(e){
    e.preventDefault();
    const q = $("chatInput").value.trim(); if(!q) return;
    addBubble(q, true);
    const l = q.toLowerCase();
    const hit = replies.find(function(r){ return r.keys.some(function(k){ return l.indexOf(k) !== -1; }); });
    addBubble(hit ? hit.text : "Maaf, saya belum menemukan jawaban. Coba gunakan kata kunci SUS, rumus, video, checkpoint, hak cipta, Creative Commons, CSV, atau offline.", false);
    $("chatInput").value = "";
  };
  if($("clearChat")) $("clearChat").onclick = function(){
    const box = $("chatMessages"); if(!box) return;
    box.innerHTML = "";
    addBubble("Percakapan dibersihkan. Silakan ajukan pertanyaan baru.", false);
  };

  /* DASHBOARD */
  function refreshDashboard(){
    const avg = responses.length ? responses.reduce((s,r)=>s+r.score,0)/responses.length : null;
    if($("statRespondents")) $("statRespondents").textContent = responses.length;
    if($("statAverage")) $("statAverage").textContent = avg===null?"—":avg.toFixed(1);
    if($("statAssets")) $("statAssets").textContent = assets.length;
    if($("statLatest")) $("statLatest").textContent = responses.length
      ? new Date(responses[responses.length-1].date).toLocaleDateString("id-ID") : "—";
    const count = [responses.length>0, assets.length>0, localStorage.getItem("k13_theme")!==null].filter(Boolean).length;
    if($("projectProgress")) $("projectProgress").style.width = (count/3*100)+"%";
    if($("progressText")) $("progressText").textContent = count+" dari 3 aktivitas data utama terisi (responden, aset, dan pengaturan tema).";
    if($("recentActivity")) $("recentActivity").textContent = responses.length
      ? "Pengujian terakhir: "+responses[responses.length-1].respondent+", skor "+responses[responses.length-1].score.toFixed(1)+"."
      : "Belum ada aktivitas. Mulai dengan mengisi kuesioner atau mencatat aset.";
  }

  /* BACKUP / RESTORE */
  if($("backupData")) $("backupData").onclick = function(){
    const backup = { app: "Kelompok 13 SUS Hak Cipta", version: 1, exportedAt: new Date().toISOString(), responses: responses, assets: assets, theme: read("k13_theme","light") };
    downloadBlob("cadangan_kelompok13.json", JSON.stringify(backup, null, 2), "application/json");
  };
  if($("restoreFile")) $("restoreFile").onchange = async function(e){
    const file = e.target.files[0]; if(!file) return;
    try{
      const data = JSON.parse(await file.text());
      if(!Array.isArray(data.responses) || !Array.isArray(data.assets)) throw new Error("Format tidak sesuai");
      if(!confirm("Pulihkan cadangan? Data SUS dan aset saat ini akan digantikan.")){ e.target.value=""; return; }
      responses = data.responses;
      assets = data.assets;
      write("k13_sus_v2", responses);
      write("k13_assets_v2", assets);
      if(data.theme) write("k13_theme", data.theme);
      if($("backupStatus")) $("backupStatus").textContent = "Cadangan berhasil dipulihkan. Muat ulang halaman untuk menerapkan tema.";
      refreshDashboard();
    }catch(err){
      if($("backupStatus")) $("backupStatus").textContent = "Gagal memulihkan: file JSON tidak sesuai.";
    }
    e.target.value = "";
  };

  /* INIT */
  refreshDashboard();
  renderResults();
  renderAssets();
  console.log("✅ App Kelompok 13 siap.");
});

/* ===== LAPORAN PDF (TANPA KODE AKSES) ===== */
(function () {
  const PDF_KEY = 'k13_report_pdfs';

  // ---------- helper penyimpanan ----------
  function getPdfs() {
    try { return JSON.parse(localStorage.getItem(PDF_KEY)) || []; }
    catch { return []; }
  }
  function setPdfs(list) {
    try {
      localStorage.setItem(PDF_KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      alert('Penyimpanan browser penuh. Hapus laporan lama atau gunakan PDF lebih kecil.');
      return false;
    }
  }
  function escapeHtml(s = '') {
    return String(s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  // ---------- preview ----------
  function showPreview(dataUrl, name) {
    const card = document.getElementById('pdfPreviewCard');
    const frame = document.getElementById('pdfFrame');
    const openBtn = document.getElementById('openPdfBtn');
    const dlBtn = document.getElementById('downloadPdfBtn');
    const nameEl = document.getElementById('pdfFileName');
    if (!card || !frame) return;

    frame.src = dataUrl;
    openBtn.href = dataUrl;
    dlBtn.href = dataUrl;
    dlBtn.setAttribute('download', name || 'laporan.pdf');
    nameEl.textContent = 'File: ' + (name || 'laporan.pdf');
    card.hidden = false;
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- daftar tersimpan ----------
  function renderPdfList() {
    const box = document.getElementById('reportPdfList');
    if (!box) return;
    const list = getPdfs();
    if (!list.length) {
      box.innerHTML = '<span class="muted">Belum ada laporan PDF tersimpan.</span>';
      return;
    }
    box.innerHTML = list.map(item => `
      <div class="scenario">
        <h3>${escapeHtml(item.name)}</h3>
        <p class="muted">Diunggah: ${escapeHtml(item.date)} · ${(item.size / 1024).toFixed(1)} KB</p>
        <div class="actions">
          <button class="btn" data-view-pdf="${item.id}">Lihat</button>
          <a class="btn secondary" href="${item.dataUrl}" download="${escapeHtml(item.name)}">Download</a>
          <button class="btn danger" data-del-pdf="${item.id}">Hapus</button>
        </div>
      </div>
    `).join('');

    box.querySelectorAll('[data-view-pdf]').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = getPdfs().find(x => x.id === btn.getAttribute('data-view-pdf'));
        if (item) showPreview(item.dataUrl, item.name);
      });
    });
    box.querySelectorAll('[data-del-pdf]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!confirm('Hapus laporan PDF ini?')) return;
        setPdfs(getPdfs().filter(x => x.id !== btn.getAttribute('data-del-pdf')));
        renderPdfList();
      });
    });
  }

  // ---------- status ----------
  function showStatus(msg, ok = true) {
    const s = document.getElementById('uploadStatus');
    if (!s) return;
    s.hidden = false;
    s.className = ok ? 'notice gold' : 'notice';
    s.innerHTML = msg;
  }

  // ---------- init ----------
  document.addEventListener('DOMContentLoaded', () => {
    const fileInput = document.getElementById('reportFile');
    const uploadBtn = document.getElementById('uploadReportPdf');
    const resetBtn  = document.getElementById('resetReportPdf');
    if (!fileInput || !uploadBtn) return;

    uploadBtn.addEventListener('click', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) { showStatus('⚠️ Pilih file PDF terlebih dahulu.', false); return; }
      if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
        showStatus('❌ File harus berformat PDF.', false); return;
      }
      if (file.size > 4 * 1024 * 1024) {
        showStatus('❌ Ukuran file melebihi 4 MB. Kompres dulu PDF-nya.', false); return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result;
        const list = getPdfs();
        list.unshift({
          id: 'pdf_' + Date.now(),
          name: file.name,
          size: file.size,
          date: new Date().toLocaleString('id-ID'),
          dataUrl
        });
        if (!setPdfs(list)) return;
        showStatus('✅ Laporan berhasil dimuat. Preview muncul di bawah.');
        showPreview(dataUrl, file.name);
        renderPdfList();
      };
      reader.onerror = () => showStatus('❌ Gagal membaca file. Coba lagi.', false);
      reader.readAsDataURL(file);
    });

    resetBtn.addEventListener('click', () => {
      fileInput.value = '';
      document.getElementById('pdfPreviewCard').hidden = true;
      document.getElementById('pdfFrame').src = '';
      const s = document.getElementById('uploadStatus');
      if (s) s.hidden = true;
    });

    renderPdfList();
  });
})();
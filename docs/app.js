import {
  HRD_RECOMMENDATIONS,
  PRESET_TEMPLATES,
  analyzeApplicationBody,
  buildMergedPdfClient,
  buildZipClient,
  checkTargetMismatch,
  customizeDocxArrayBuffer,
  deleteVaultFile,
  formatIndonesianDate,
  generateLetterPdfBytes,
  getAllVaultFiles,
  loadLocalState,
  sanitizePart,
  saveLocalState,
  saveVaultFile,
} from "./engine.js";

if (window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
}

const CATEGORY_ORDER = { cv: 1, portofolio: 2, sertifikat: 3, ijazah: 4, transkrip: 5, lainnya: 6, surat_master: 0 };

const appState = {
  lang: "id",
  local: loadLocalState(),
  vault: [],
  selectedFileIds: [],
  analyzeTimer: null,
  lastScore: 0,
  mismatchWarnings: [],
  deferredPrompt: null,
};

const $ = (id) => document.getElementById(id);

function showAlert(msg, isError = false) {
  const el = $("globalAlert");
  el.textContent = msg;
  el.classList.toggle("error", isError);
  el.classList.remove("hidden");
  clearTimeout(el._hideTimer);
  el._hideTimer = setTimeout(() => el.classList.add("hidden"), 5000);
}

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getVariables() {
  const prof = appState.local.profile || {};
  return {
    nama_pt: $("companyName").value.trim(),
    posisi: $("positionName").value.trim(),
    sumber_info: $("sourceInfo").value.trim() || "lowongan resmi",
    nama_pelamar: prof.nama_pelamar || "Nama Anda",
    email_pelamar: prof.email_pelamar || "email@anda.com",
    telepon_pelamar: prof.telepon_pelamar || "08xxxxxxxxxx",
    domisili: prof.domisili || "Kota Anda",
    pendidikan: prof.pendidikan || "Pendidikan Terakhir",
    keahlian_utama: prof.keahlian_utama || "keahlian utama Anda",
    tanggal: formatIndonesianDate(),
  };
}

function renderVars(template) {
  const vars = getVariables();
  let out = template || "";
  for (const [k, v] of Object.entries(vars)) {
    if (v) out = out.replaceAll(`{{${k}}}`, v);
  }
  return out;
}

function getOutputFilename() {
  const fmt = document.querySelector('input[name="packFormat"]:checked')?.value || "pdf";
  const custom = $("customOutputName").value.trim();
  if (custom) return `${sanitizePart(custom)}.${fmt}`;
  const vars = getVariables();
  return `Berkas_${sanitizePart(vars.nama_pelamar)}_${sanitizePart(vars.posisi)}_${sanitizePart(vars.nama_pt)}.${fmt}`;
}

function updateLivePreview() {
  if ($("syncLetterWithBody")?.checked && !$("masterDocxSelect")?.value) {
    const vars = getVariables();
    const header = vars.domisili || vars.tanggal ? `${vars.domisili || ""}, ${vars.tanggal || ""}\n\n`.replace(/^, /, "") : "";
    $("letterBodyInput").value = header + $("emailBodyInput").value;
  }

  const subj = renderVars($("subjectInput").value);
  const body = renderVars($("emailBodyInput").value);
  const letter = renderVars($("letterBodyInput").value);

  $("prevTo").textContent = $("hrdWhatsapp").value.trim() || $("hrdEmail").value.trim() || "-";
  $("prevSubject").textContent = subj || "-";
  $("prevBody").textContent = body || "Belum ada isi body email.";
  $("prevLetterBody").textContent = letter || "Belum ada isi surat lampiran.";
  $("prevFilename").textContent = getOutputFilename();

  updateSizeMeter();
  scheduleAnalyze(body);
}

function scheduleAnalyze(renderedBody) {
  clearTimeout(appState.analyzeTimer);
  appState.analyzeTimer = setTimeout(async () => {
    const data = analyzeApplicationBody(
      renderedBody,
      $("companyName").value.trim(),
      $("positionName").value.trim(),
      appState.lang
    );
    appState.lastScore = data.score;
    $("scoreBadge").textContent = `${data.score} / 100`;
    $("scoreTier").textContent = `${data.tier} (${data.word_count} kata)`;

    const cl = $("checklistBox");
    cl.innerHTML = "";
    data.checklist.forEach((item) => {
      const li = document.createElement("li");
      const mark = document.createElement("span");
      mark.className = item.passed ? "status-pass" : "status-fail";
      mark.textContent = item.passed ? "[OK]" : "[Perlu]";
      const txt = document.createElement("span");
      txt.textContent = item.label;
      li.append(mark, txt);
      cl.appendChild(li);
    });

    const sug = $("suggestionsList");
    sug.innerHTML = "";
    if (!data.suggestions.length) {
      const li = document.createElement("li");
      li.textContent = "Struktur dan kelengkapan sudah kuat untuk dikirim ke HRD.";
      sug.appendChild(li);
    } else {
      data.suggestions.forEach((s) => {
        const li = document.createElement("li");
        li.textContent = s;
        sug.appendChild(li);
      });
    }

    const selected = appState.selectedFileIds.map((id) => appState.vault.find((f) => f.id === id)).filter(Boolean);
    const mm = await checkTargetMismatch(
      $("companyName").value.trim(),
      $("hrdEmail").value.trim(),
      renderedBody,
      selected,
      $("masterDocxSelect").value
    );
    appState.mismatchWarnings = mm.warnings || [];
    const mmBox = $("mismatchAlertBox");
    if (appState.mismatchWarnings.length) {
      mmBox.textContent = `Peringatan Salah PT: ${appState.mismatchWarnings.join(" | ")}`;
      mmBox.classList.remove("hidden");
    } else {
      mmBox.classList.add("hidden");
    }
  }, 180);
}

function updateSizeMeter() {
  const totalBytes = appState.selectedFileIds.reduce((sum, id) => {
    const f = appState.vault.find((x) => x.id === id);
    return sum + (f ? f.size_bytes : 0);
  }, 0);
  const meter = $("sizeMeter");
  const mb = totalBytes / (1024 * 1024);
  if (mb > 25) {
    meter.textContent = `Total asli: ${formatBytes(totalBytes)}. Melebihi batas Gmail 25 MB, aktifkan kompresi.`;
  } else if (mb > 5) {
    meter.textContent = `Total asli: ${formatBytes(totalBytes)}. Disarankan kompresi Seimbang/Kompak agar di bawah 2 MB.`;
  } else {
    meter.textContent = `Perkiraan ukuran berkas: ${formatBytes(totalBytes)} (Aman untuk Gmail & WA)`;
  }
}

function populatePresetSelect() {
  const select = $("presetSelect");
  select.innerHTML = "";
  const presets = PRESET_TEMPLATES[appState.lang] || PRESET_TEMPLATES.id;
  for (const [key, val] of Object.entries(presets)) {
    const opt = document.createElement("option");
    opt.value = `preset:${key}`;
    opt.textContent = val.label;
    select.appendChild(opt);
  }
  const customs = appState.local.custom_templates || {};
  for (const [key, val] of Object.entries(customs)) {
    if (val.lang === appState.lang) {
      const opt = document.createElement("option");
      opt.value = `custom:${key}`;
      opt.textContent = `[Custom] ${val.label}`;
      select.appendChild(opt);
    }
  }
}

function applySelectedTemplate() {
  const val = $("presetSelect").value;
  if (!val) return;
  const [kind, key] = val.split(":");
  const tpl =
    kind === "custom"
      ? appState.local.custom_templates[key]
      : (PRESET_TEMPLATES[appState.lang] || PRESET_TEMPLATES.id)[key];
  if (!tpl) return;
  $("subjectInput").value = tpl.subject;
  $("emailBodyInput").value = tpl.email_body;
  if (tpl.letter_body) $("letterBodyInput").value = tpl.letter_body;
  updateLivePreview();
}

function populateMasterDocxSelect() {
  const select = $("masterDocxSelect");
  const prev = select.value;
  select.innerHTML = '<option value="">Tulis / Edit Teks di Bawah (Otomatis jadi PDF)</option>';
  const docxFiles = appState.vault.filter((f) => f.original_name.toLowerCase().endsWith(".docx"));
  docxFiles.forEach((f) => {
    const opt = document.createElement("option");
    opt.value = f.id;
    opt.textContent = `Pakai File Word: ${f.original_name}`;
    select.appendChild(opt);
  });
  if ([...select.options].some((o) => o.value === prev)) select.value = prev;
  else {
    const autoMaster = docxFiles.find((f) => f.category === "surat_master");
    if (autoMaster) select.value = autoMaster.id;
  }
  toggleMasterDocxUi();
}

function toggleMasterDocxUi() {
  const hasMaster = Boolean($("masterDocxSelect").value);
  $("masterDocxOptions").classList.toggle("hidden", !hasMaster);
  $("syncLetterRow").classList.toggle("hidden", hasMaster);
  $("letterTextField").classList.toggle("hidden", hasMaster);
}

function renderComposeFileList() {
  const box = $("composeFileList");
  box.innerHTML = "";
  if (!appState.vault.length) {
    box.innerHTML = '<div class="empty-state">Belum ada berkas. Unggah CV/ijazah dulu di tab Gudang Berkas.</div>';
    return;
  }
  const ordered = [
    ...appState.selectedFileIds.map((id) => appState.vault.find((f) => f.id === id)).filter(Boolean),
    ...appState.vault.filter((f) => !appState.selectedFileIds.includes(f.id)),
  ];
  ordered.forEach((f) => {
    const checked = appState.selectedFileIds.includes(f.id);
    const row = document.createElement("div");
    row.className = "file-item";
    const left = document.createElement("label");
    left.className = "file-item-left";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = checked;
    cb.addEventListener("change", () => {
      if (cb.checked) {
        if (!appState.selectedFileIds.includes(f.id)) appState.selectedFileIds.push(f.id);
      } else {
        appState.selectedFileIds = appState.selectedFileIds.filter((x) => x !== f.id);
      }
      renderComposeFileList();
      updateLivePreview();
    });
    const name = document.createElement("span");
    name.className = "file-item-name";
    name.textContent = `${f.original_name} (${f.category.toUpperCase()}, ${formatBytes(f.size_bytes)})`;
    left.append(cb, name);

    const btns = document.createElement("div");
    btns.className = "inline-controls";
    if (checked) {
      const up = document.createElement("button");
      up.type = "button";
      up.className = "btn-outline btn-sm";
      up.textContent = "Naik";
      up.addEventListener("click", () => moveSelected(f.id, -1));
      const down = document.createElement("button");
      down.type = "button";
      down.className = "btn-outline btn-sm";
      down.textContent = "Turun";
      down.addEventListener("click", () => moveSelected(f.id, 1));
      btns.append(up, down);
    }
    row.append(left, btns);
    box.appendChild(row);
  });
}

function moveSelected(id, delta) {
  const idx = appState.selectedFileIds.indexOf(id);
  const next = idx + delta;
  if (idx < 0 || next < 0 || next >= appState.selectedFileIds.length) return;
  [appState.selectedFileIds[idx], appState.selectedFileIds[next]] = [appState.selectedFileIds[next], appState.selectedFileIds[idx]];
  renderComposeFileList();
}

function applyHrdRecommendedOrder() {
  appState.selectedFileIds = [...appState.vault]
    .filter((f) => f.category !== "surat_master")
    .sort((a, b) => (CATEGORY_ORDER[a.category] || 9) - (CATEGORY_ORDER[b.category] || 9))
    .map((f) => f.id);
  renderComposeFileList();
  updateSizeMeter();
  showAlert("Urutan berkas disesuaikan dengan rekomendasi HRD.");
}

function renderVaultList() {
  const box = $("vaultList");
  box.innerHTML = "";
  if (!appState.vault.length) {
    box.innerHTML = '<div class="empty-state">Belum ada berkas tersimpan di perangkat ini.</div>';
    return;
  }
  appState.vault.forEach((f) => {
    const row = document.createElement("div");
    row.className = "file-item";
    const info = document.createElement("span");
    info.className = "file-item-name";
    info.textContent = `[${f.category.toUpperCase()}] ${f.original_name} (${formatBytes(f.size_bytes)})`;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn-outline btn-sm";
    del.textContent = "Hapus";
    del.addEventListener("click", async () => {
      await deleteVaultFile(f.id);
      appState.selectedFileIds = appState.selectedFileIds.filter((x) => x !== f.id);
      await reloadAll();
      showAlert("Berkas dihapus.");
    });
    row.append(info, del);
    box.appendChild(row);
  });
}

function addHistory(status) {
  if (!$("companyName").value.trim()) return;
  const now = new Date();
  const ts = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
  appState.local.history.unshift({
    id: Math.random().toString(36).slice(2, 10),
    company_name: $("companyName").value.trim(),
    hrd_email: $("hrdWhatsapp").value.trim() || $("hrdEmail").value.trim(),
    position: $("positionName").value.trim(),
    output_filename: getOutputFilename(),
    score: appState.lastScore,
    status,
    created_at: ts,
  });
  saveLocalState(appState.local);
  renderHistory();
}

function renderHistory() {
  const history = appState.local.history || [];
  const box = $("historyContainer");
  if (!history.length) {
    box.innerHTML = '<div class="empty-state">Belum ada riwayat lamaran.</div>';
    return;
  }
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  const table = document.createElement("table");
  table.innerHTML = "<thead><tr><th>Tanggal</th><th>Perusahaan</th><th>Posisi</th><th>Skor</th><th>Berkas</th><th>Status</th><th>Aksi</th></tr></thead>";
  const tbody = document.createElement("tbody");

  history.forEach((h) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${h.created_at}</td><td>${h.company_name}<br><small class="muted">${h.hrd_email || "-"}</small></td><td>${h.position}</td><td>${h.score}/100</td><td>${h.output_filename || "-"}</td><td></td><td></td>`;
    const sel = document.createElement("select");
    ["Berkas Diunduh", "Dibuka di Gmail", "Dibuka di WhatsApp", "Interview", "Diterima", "Belum Lolos"].forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      if (h.status === st) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", () => {
      h.status = sel.value;
      saveLocalState(appState.local);
    });
    tr.children[5].appendChild(sel);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-outline btn-sm";
    delBtn.textContent = "Hapus";
    delBtn.addEventListener("click", () => {
      appState.local.history = appState.local.history.filter((x) => x.id !== h.id);
      saveLocalState(appState.local);
      renderHistory();
    });
    tr.children[6].appendChild(delBtn);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
  box.innerHTML = "";
  box.appendChild(wrap);
}

async function reloadAll() {
  appState.local = loadLocalState();
  appState.vault = await getAllVaultFiles();

  const prof = appState.local.profile || {};
  $("profNama").value = prof.nama_pelamar || "";
  $("profEmail").value = prof.email_pelamar || "";
  $("profTelp").value = prof.telepon_pelamar || "";
  $("profDomisili").value = prof.domisili || "";
  $("profPendidikan").value = prof.pendidikan || "";
  $("profKeahlian").value = prof.keahlian_utama || "";

  if (!appState.selectedFileIds.length && appState.vault.length) {
    appState.selectedFileIds = appState.vault.filter((f) => f.category !== "surat_master").map((f) => f.id);
  }

  populatePresetSelect();
  populateMasterDocxSelect();
  renderComposeFileList();
  renderVaultList();
  renderHistory();

  const guide = $("recommendationsList");
  guide.innerHTML = "";
  HRD_RECOMMENDATIONS.forEach((r) => {
    const div = document.createElement("div");
    div.className = "guide-item";
    div.innerHTML = `<h3>${r.title}</h3><p class="muted">${r.detail}</p>`;
    guide.appendChild(div);
  });
}

function downloadBlob(bytes, filename, mime) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function initEvents() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-tab").forEach((b) => {
        b.classList.remove("active");
        b.removeAttribute("aria-current");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-current", "page");
      document.querySelectorAll(".view-section").forEach((s) => s.classList.add("hidden"));
      $(`view-${btn.dataset.view}`).classList.remove("hidden");
    });
  });

  $("themeToggle").addEventListener("click", () => {
    const html = document.documentElement;
    const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
    html.setAttribute("data-theme", next);
    $("themeToggle").textContent = next === "dark" ? "Mode Terang" : "Mode Gelap";
    localStorage.setItem("lk_theme", next);
  });

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      appState.lang = btn.dataset.lang;
      populatePresetSelect();
      applySelectedTemplate();
    });
  });

  document.querySelectorAll("[data-editor-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-editor-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const isEmail = btn.dataset.editorTab === "email";
      $("editorEmailPane").classList.toggle("hidden", !isEmail);
      $("editorLetterPane").classList.toggle("hidden", isEmail);
    });
  });

  document.querySelectorAll("[data-preview-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-preview-tab]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const isGmail = btn.dataset.previewTab === "gmail";
      $("previewGmailPane").classList.toggle("hidden", !isGmail);
      $("previewLetterPane").classList.toggle("hidden", isGmail);
    });
  });

  ["companyName", "hrdEmail", "hrdWhatsapp", "positionName", "sourceInfo", "subjectInput", "emailBodyInput", "letterBodyInput", "customOutputName"].forEach((id) => {
    $(id).addEventListener("input", () => {
      if (id === "letterBodyInput" && $("syncLetterWithBody").checked) {
        $("syncLetterWithBody").checked = false;
      }
      updateLivePreview();
    });
  });

  $("syncLetterWithBody").addEventListener("change", updateLivePreview);
  $("masterDocxSelect").addEventListener("change", () => {
    toggleMasterDocxUi();
    updateLivePreview();
  });

  document.querySelectorAll('input[name="packFormat"]').forEach((r) => {
    r.addEventListener("change", () => {
      $("compressionField").style.display = r.value === "pdf" ? "" : "none";
      updateLivePreview();
    });
  });

  $("btnApplyPreset").addEventListener("click", applySelectedTemplate);
  $("btnOrderHrd").addEventListener("click", applyHrdRecommendedOrder);
  $("btnApplyHrdFromGuide").addEventListener("click", () => {
    applyHrdRecommendedOrder();
    document.querySelector('.nav-tab[data-view="compose"]').click();
  });

  $("btnSaveCustomTpl").addEventListener("click", () => {
    const label = prompt("Nama template custom ini:");
    if (!label) return;
    const key = sanitizePart(label).toLowerCase();
    appState.local.custom_templates[key] = {
      label,
      lang: appState.lang,
      subject: $("subjectInput").value,
      email_body: $("emailBodyInput").value,
      letter_body: $("letterBodyInput").value,
    };
    saveLocalState(appState.local);
    populatePresetSelect();
    showAlert(`Template "${label}" disimpan.`);
  });

  $("btnCopyBody").addEventListener("click", async () => {
    await navigator.clipboard.writeText(renderVars($("emailBodyInput").value));
    showAlert("Isi body lamaran disalin ke clipboard.");
  });

  $("btnDownloadLetterPdf").addEventListener("click", async () => {
    const bytes = await generateLetterPdfBytes(renderVars($("letterBodyInput").value));
    downloadBlob(bytes, `Surat_Lamaran_${sanitizePart($("positionName").value)}_${sanitizePart($("companyName").value)}.pdf`, "application/pdf");
  });

  $("btnDownloadPackage").addEventListener("click", async () => {
    if (appState.mismatchWarnings.length) {
      if (!confirm(`Peringatan Salah PT:\n${appState.mismatchWarnings.join("\n")}\n\nTetap lanjut unduh berkas?`)) return;
    }
    const fmt = document.querySelector('input[name="packFormat"]:checked')?.value || "pdf";
    const includeLetter = $("includeLetterCheck").checked;
    const masterId = $("masterDocxSelect").value;
    const vars = getVariables();

    try {
      if (fmt === "pdf") {
        const items = [];
        if (includeLetter && $("letterBodyInput").value.trim()) {
          const lbytes = await generateLetterPdfBytes(renderVars($("letterBodyInput").value));
          items.push({ kind: "pdf_bytes", bytes: lbytes });
        }
        for (const fid of appState.selectedFileIds) {
          if (fid === masterId) continue;
          const f = appState.vault.find((x) => x.id === fid);
          if (!f) continue;
          const lower = f.original_name.toLowerCase();
          if (lower.endsWith(".pdf")) items.push({ kind: "pdf_bytes", bytes: f.data });
          else if (/\.(png|jpg|jpeg|webp)$/i.test(lower)) items.push({ kind: "image_bytes", bytes: f.data, mime: f.type });
        }
        if (!items.length) {
          showAlert("Pilih minimal 1 berkas PDF/gambar atau aktifkan Surat Lamaran.", true);
          return;
        }
        const merged = await buildMergedPdfClient(items, $("compressionSelect").value);
        downloadBlob(merged, getOutputFilename(), "application/pdf");
      } else {
        const named = [];
        let idx = 1;
        if (includeLetter) {
          if (masterId) {
            const master = appState.vault.find((x) => x.id === masterId);
            if (master) {
              const rep = Object.fromEntries(Object.entries(vars).map(([k, v]) => [`{{${k}}}`, v]));
              if ($("oldCompanyDocx").value.trim() && vars.nama_pt) rep[$("oldCompanyDocx").value.trim()] = vars.nama_pt;
              if ($("oldPositionDocx").value.trim() && vars.posisi) rep[$("oldPositionDocx").value.trim()] = vars.posisi;
              const edited = await customizeDocxArrayBuffer(master.data, rep);
              named.push([`0${idx}_Surat_Lamaran_${sanitizePart(vars.nama_pt)}.docx`, edited]);
              idx++;
            }
          } else if ($("letterBodyInput").value.trim()) {
            const lbytes = await generateLetterPdfBytes(renderVars($("letterBodyInput").value));
            named.push([`0${idx}_Surat_Lamaran_${sanitizePart(vars.nama_pt)}.pdf`, lbytes]);
            idx++;
          }
        }
        for (const fid of appState.selectedFileIds) {
          if (fid === masterId) continue;
          const f = appState.vault.find((x) => x.id === fid);
          if (!f) continue;
          named.push([`${String(idx).padStart(2, "0")}_${f.original_name}`, new Uint8Array(f.data)]);
          idx++;
        }
        if (!named.length) {
          showAlert("Tidak ada berkas yang dipilih untuk dibungkus.", true);
          return;
        }
        const zipBytes = await buildZipClient(named);
        downloadBlob(zipBytes, getOutputFilename(), "application/zip");
      }
      addHistory("Berkas Diunduh");
      showAlert(`Berkas "${getOutputFilename()}" berhasil diunduh.`);
    } catch (err) {
      showAlert(`Gagal membungkus berkas: ${err.message}`, true);
    }
  });

  $("btnOpenWhatsapp").addEventListener("click", () => {
    if (appState.mismatchWarnings.length) {
      if (!confirm(`Peringatan Salah PT:\n${appState.mismatchWarnings.join("\n")}\n\nTetap lanjut buka WhatsApp?`)) return;
    }
    let phone = $("hrdWhatsapp").value.replace(/\D+/g, "");
    if (phone.startsWith("0")) phone = `62${phone.slice(1)}`;
    const text = encodeURIComponent(renderVars($("emailBodyInput").value));
    window.open(phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`, "_blank", "noopener");
    addHistory("Dibuka di WhatsApp");
  });

  $("btnOpenGmail").addEventListener("click", () => {
    if (appState.mismatchWarnings.length) {
      if (!confirm(`Peringatan Salah PT:\n${appState.mismatchWarnings.join("\n")}\n\nTetap lanjut buka Gmail?`)) return;
    }
    const to = encodeURIComponent($("hrdEmail").value.trim());
    const su = encodeURIComponent(renderVars($("subjectInput").value));
    const body = encodeURIComponent(renderVars($("emailBodyInput").value));
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${body}`, "_blank", "noopener");
    addHistory("Dibuka di Gmail");
  });

  $("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    appState.local.profile = {
      nama_pelamar: $("profNama").value.trim(),
      email_pelamar: $("profEmail").value.trim(),
      telepon_pelamar: $("profTelp").value.trim(),
      domisili: $("profDomisili").value.trim(),
      pendidikan: $("profPendidikan").value.trim(),
      keahlian_utama: $("profKeahlian").value.trim(),
    };
    saveLocalState(appState.local);
    updateLivePreview();
    showAlert("Profil pelamar disimpan di perangkat ini.");
  });

  $("uploadForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = $("uploadFileInput").files[0];
    if (!file) {
      showAlert("Pilih file terlebih dahulu.", true);
      return;
    }
    const buf = await file.arrayBuffer();
    const record = {
      id: Math.random().toString(36).slice(2, 12),
      original_name: file.name,
      category: $("uploadCategory").value,
      size_bytes: file.size,
      type: file.type,
      data: buf,
    };
    await saveVaultFile(record);
    if (record.category !== "surat_master") appState.selectedFileIds.push(record.id);
    $("uploadFileInput").value = "";
    await reloadAll();
    showAlert(`Berkas "${file.name}" disimpan di perangkat ini.`);
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    appState.deferredPrompt = e;
    $("btnInstallPwa").classList.remove("hidden");
  });

  $("btnInstallPwa").addEventListener("click", async () => {
    if (!appState.deferredPrompt) return;
    appState.deferredPrompt.prompt();
    await appState.deferredPrompt.userChoice;
    appState.deferredPrompt = null;
    $("btnInstallPwa").classList.add("hidden");
  });
}

(async function boot() {
  const savedTheme = localStorage.getItem("lk_theme") || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);
  $("themeToggle").textContent = savedTheme === "dark" ? "Mode Terang" : "Mode Gelap";

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  initEvents();
  await reloadAll();
  applySelectedTemplate();
})();

const CATEGORY_ORDER = { cv: 1, portofolio: 2, sertifikat: 3, ijazah: 4, transkrip: 5, lainnya: 6 };

const appState = {
  lang: "id",
  bootstrap: null,
  selectedFileIds: [],
  analyzeTimer: null,
  lastScore: 0,
  mismatchWarnings: [],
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

function sanitizePart(val) {
  const cleaned = (val || "").trim().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return cleaned || "Umum";
}

function formatBytes(bytes) {
  if (!bytes) return "0 KB";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getVariables() {
  const prof = appState.bootstrap?.state?.profile || {};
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
    tanggal: appState.bootstrap?.today_id || "",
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
  const nameP = sanitizePart(vars.nama_pelamar);
  const roleP = sanitizePart(vars.posisi);
  const compP = sanitizePart(vars.nama_pt);
  return `Berkas_${nameP}_${roleP}_${compP}.${fmt}`;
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

  $("prevTo").textContent = $("hrdEmail").value.trim() || "-";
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
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: renderedBody,
          company_name: $("companyName").value.trim(),
          position: $("positionName").value.trim(),
          lang: appState.lang,
        }),
      });
      const data = await res.json();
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

      const mmRes = await fetch("/api/check-mismatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: $("companyName").value.trim(),
          hrd_email: $("hrdEmail").value.trim(),
          email_body: renderedBody,
          selected_file_ids: appState.selectedFileIds,
          master_docx_id: $("masterDocxSelect").value,
        }),
      });
      const mmData = await mmRes.json();
      appState.mismatchWarnings = mmData.warnings || [];
      const mmBox = $("mismatchAlertBox");
      if (appState.mismatchWarnings.length) {
        mmBox.textContent = `Peringatan Salah PT: ${appState.mismatchWarnings.join(" | ")}`;
        mmBox.classList.remove("hidden");
      } else {
        mmBox.classList.add("hidden");
      }
    } catch {
      $("scoreTier").textContent = "Gagal menganalisis teks.";
    }
  }, 180);
}

function updateSizeMeter() {
  const vault = appState.bootstrap?.state?.vault_files || [];
  const totalBytes = appState.selectedFileIds.reduce((sum, id) => {
    const f = vault.find((x) => x.id === id);
    return sum + (f ? f.size_bytes : 0);
  }, 0);
  const meter = $("sizeMeter");
  const mb = totalBytes / (1024 * 1024);
  if (mb > 25) {
    meter.textContent = `Total asli: ${formatBytes(totalBytes)}. Melebihi batas Gmail 25 MB, aktifkan kompresi.`;
  } else if (mb > 5) {
    meter.textContent = `Total asli: ${formatBytes(totalBytes)}. Disarankan kompresi Seimbang/Kompak agar di bawah 2 MB.`;
  } else {
    meter.textContent = `Perkiraan ukuran berkas: ${formatBytes(totalBytes)} (Aman untuk Gmail, maks 25 MB)`;
  }
}

function populatePresetSelect() {
  const select = $("presetSelect");
  select.innerHTML = "";
  const presets = appState.bootstrap.presets[appState.lang] || appState.bootstrap.presets.id;
  for (const [key, val] of Object.entries(presets)) {
    const opt = document.createElement("option");
    opt.value = `preset:${key}`;
    opt.textContent = val.label;
    select.appendChild(opt);
  }
  const customs = appState.bootstrap.state.custom_templates || {};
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
      ? appState.bootstrap.state.custom_templates[key]
      : (appState.bootstrap.presets[appState.lang] || appState.bootstrap.presets.id)[key];
  if (!tpl) return;

  $("subjectInput").value = tpl.subject;
  $("emailBodyInput").value = tpl.email_body;
  $("letterBodyInput").value = tpl.letter_body;
  updateLivePreview();
}

function renderComposeFileList() {
  const vault = appState.bootstrap?.state?.vault_files || [];
  const box = $("composeFileList");
  box.innerHTML = "";
  if (!vault.length) {
    box.innerHTML = '<div class="empty-state">Belum ada berkas di Gudang Berkas. Unggah CV/ijazah dulu di tab Gudang Berkas.</div>';
    return;
  }

  // Keep selected items in order first, then unselected.
  const ordered = [
    ...appState.selectedFileIds.map((id) => vault.find((f) => f.id === id)).filter(Boolean),
    ...vault.filter((f) => !appState.selectedFileIds.includes(f.id)),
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
      updateSizeMeter();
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
  const vault = appState.bootstrap?.state?.vault_files || [];
  appState.selectedFileIds = [...vault]
    .sort((a, b) => (CATEGORY_ORDER[a.category] || 9) - (CATEGORY_ORDER[b.category] || 9))
    .map((f) => f.id);
  renderComposeFileList();
  updateSizeMeter();
  showAlert("Urutan berkas disesuaikan dengan rekomendasi HRD (CV -> Portofolio -> Ijazah/Transkrip).");
}

function renderVaultList() {
  const vault = appState.bootstrap?.state?.vault_files || [];
  const box = $("vaultList");
  box.innerHTML = "";
  if (!vault.length) {
    box.innerHTML = '<div class="empty-state">Belum ada berkas tersimpan. Unggah CV, ijazah, atau sertifikat di atas agar siap dipakai kapan saja.</div>';
    return;
  }
  vault.forEach((f) => {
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
      await fetch(`/api/vault/${f.id}`, { method: "DELETE" });
      appState.selectedFileIds = appState.selectedFileIds.filter((x) => x !== f.id);
      await refreshBootstrap();
      showAlert("Berkas dihapus dari gudang.");
    });
    row.append(info, del);
    box.appendChild(row);
  });
}

function renderHistory() {
  const history = appState.bootstrap?.state?.history || [];
  const box = $("historyContainer");
  if (!history.length) {
    box.innerHTML = '<div class="empty-state">Belum ada riwayat lamaran. Riwayat tercatat otomatis saat kamu mengunduh paket atau mengirim lamaran.</div>';
    return;
  }
  const wrap = document.createElement("div");
  wrap.className = "table-wrap";
  const table = document.createElement("table");
  table.innerHTML = "<thead><tr><th>Tanggal</th><th>Perusahaan</th><th>Posisi</th><th>Skor</th><th>Berkas</th><th>Status</th><th>Aksi</th></tr></thead>";
  const tbody = document.createElement("tbody");

  history.forEach((h) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${h.created_at}</td>
      <td>${h.company_name}<br><small class="muted">${h.hrd_email || "-"}</small></td>
      <td>${h.position}</td>
      <td>${h.score}/100</td>
      <td>${h.output_filename || "-"}</td>
      <td></td>
      <td></td>
    `;
    const sel = document.createElement("select");
    ["Berkas Diunduh", "Dibuka di Gmail", "Dibuka di WhatsApp", "Terkirim via SMTP", "Interview", "Diterima", "Belum Lolos"].forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      if (h.status === st) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", async () => {
      await fetch(`/api/history/${h.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: sel.value }),
      });
    });
    tr.children[5].appendChild(sel);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-outline btn-sm";
    delBtn.textContent = "Hapus";
    delBtn.addEventListener("click", async () => {
      await fetch(`/api/history/${h.id}`, { method: "DELETE" });
      await refreshBootstrap();
    });
    tr.children[6].appendChild(delBtn);
    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  wrap.appendChild(table);
  box.innerHTML = "";
  box.appendChild(wrap);
}

function populateMasterDocxSelect() {
  const select = $("masterDocxSelect");
  const prev = select.value;
  select.innerHTML = '<option value="">Tulis / Edit Teks di Bawah (Otomatis jadi PDF/Word)</option>';
  const vault = appState.bootstrap?.state?.vault_files || [];
  const docxFiles = vault.filter((f) => f.original_name.toLowerCase().endsWith(".docx"));
  docxFiles.forEach((f) => {
    const opt = document.createElement("option");
    opt.value = f.id;
    opt.textContent = `Pakai File Word: ${f.original_name}`;
    select.appendChild(opt);
  });
  if ([...select.options].some((o) => o.value === prev)) {
    select.value = prev;
  } else {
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

function buildPackagePayload(recordHistory = true) {
  return {
    company_name: $("companyName").value.trim(),
    hrd_email: $("hrdEmail").value.trim(),
    position: $("positionName").value.trim(),
    subject: renderVars($("subjectInput").value),
    email_body: renderVars($("emailBodyInput").value),
    letter_body: renderVars($("letterBodyInput").value),
    include_letter: $("includeLetterCheck").checked,
    master_docx_id: $("masterDocxSelect").value,
    old_company_in_docx: $("oldCompanyDocx").value.trim(),
    old_position_in_docx: $("oldPositionDocx").value.trim(),
    letter_format_in_zip: $("zipLetterFormat").value,
    selected_file_ids: appState.selectedFileIds,
    package_format: document.querySelector('input[name="packFormat"]:checked')?.value || "pdf",
    compression: $("compressionSelect").value,
    custom_output_name: $("customOutputName").value.trim(),
    record_history: recordHistory,
  };
}

async function refreshBootstrap() {
  const res = await fetch("/api/bootstrap");
  appState.bootstrap = await res.json();
  const prof = appState.bootstrap.state.profile || {};
  $("profNama").value = prof.nama_pelamar || "";
  $("profEmail").value = prof.email_pelamar || "";
  $("profTelp").value = prof.telepon_pelamar || "";
  $("profDomisili").value = prof.domisili || "";
  $("profPendidikan").value = prof.pendidikan || "";
  $("profKeahlian").value = prof.keahlian_utama || "";

  const rarOk = appState.bootstrap.capabilities?.rar_available;
  $("radioRar").disabled = !rarOk;
  $("rarNote").textContent = rarOk ? "(WinRAR siap)" : "(WinRAR tidak ada)";

  if (!appState.selectedFileIds.length && appState.bootstrap.state.vault_files.length) {
    appState.selectedFileIds = appState.bootstrap.state.vault_files.map((f) => f.id);
  }

  populatePresetSelect();
  populateMasterDocxSelect();
  renderComposeFileList();
  renderVaultList();
  renderHistory();

  const guide = $("recommendationsList");
  guide.innerHTML = "";
  appState.bootstrap.recommendations.forEach((r) => {
    const div = document.createElement("div");
    div.className = "guide-item";
    div.innerHTML = `<h3>${r.title}</h3><p class="muted">${r.detail}</p>`;
    guide.appendChild(div);
  });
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

  document.querySelectorAll('input[name="packFormat"]').forEach((r) => {
    r.addEventListener("change", () => {
      const isPdf = r.value === "pdf";
      $("compressionField").style.display = isPdf ? "" : "none";
      $("zipLetterFormatField").style.display = isPdf ? "none" : "";
      updateLivePreview();
    });
  });

  $("btnApplyPreset").addEventListener("click", applySelectedTemplate);
  $("masterDocxSelect").addEventListener("change", () => {
    toggleMasterDocxUi();
    updateLivePreview();
  });
  $("btnOrderHrd").addEventListener("click", applyHrdRecommendedOrder);
  $("btnApplyHrdFromGuide").addEventListener("click", () => {
    applyHrdRecommendedOrder();
    document.querySelector('.nav-tab[data-view="compose"]').click();
  });

  $("btnSaveCustomTpl").addEventListener("click", async () => {
    const label = prompt("Nama template custom ini:");
    if (!label) return;
    await fetch("/api/templates/custom", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: label,
        label,
        lang: appState.lang,
        subject: $("subjectInput").value,
        email_body: $("emailBodyInput").value,
        letter_body: $("letterBodyInput").value,
      }),
    });
    await refreshBootstrap();
    showAlert(`Template "${label}" disimpan.`);
  });

  $("btnCopyBody").addEventListener("click", async () => {
    await navigator.clipboard.writeText(renderVars($("emailBodyInput").value));
    showAlert("Isi body email disalin ke clipboard.");
  });

  $("btnDownloadPackage").addEventListener("click", async () => {
    if (appState.mismatchWarnings.length) {
      const ok = confirm(`Peringatan Salah PT:\n${appState.mismatchWarnings.join("\n")}\n\nTetap lanjut unduh berkas?`);
      if (!ok) return;
    }
    const res = await fetch("/api/package/download", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildPackagePayload(true)),
    });
    if (!res.ok) {
      const err = await res.json();
      showAlert(err.detail || "Gagal membungkus berkas.", true);
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = getOutputFilename();
    a.click();
    URL.revokeObjectURL(url);
    await refreshBootstrap();
    showAlert(`Berkas "${getOutputFilename()}" berhasil diunduh.`);
  });

  async function downloadSingleLetter(fmt) {
    const fd = new FormData();
    fd.append("letter_body", renderVars($("letterBodyInput").value));
    fd.append("company_name", $("companyName").value.trim());
    fd.append("position", $("positionName").value.trim());
    fd.append("fmt", fmt);
    const res = await fetch("/api/letter/download", { method: "POST", body: fd });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Surat_Lamaran_${sanitizePart($("positionName").value)}_${sanitizePart($("companyName").value)}.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  $("btnDownloadLetterPdf").addEventListener("click", () => downloadSingleLetter("pdf"));
  $("btnDownloadLetterDocx").addEventListener("click", () => downloadSingleLetter("docx"));

  $("btnOpenWhatsapp").addEventListener("click", async () => {
    if (appState.mismatchWarnings.length) {
      const ok = confirm(`Peringatan Salah PT:\n${appState.mismatchWarnings.join("\n")}\n\nTetap lanjut buka WhatsApp?`);
      if (!ok) return;
    }
    let phone = $("hrdWhatsapp").value.replace(/\D+/g, "");
    if (phone.startsWith("0")) phone = `62${phone.slice(1)}`;
    const text = encodeURIComponent(renderVars($("emailBodyInput").value));
    const waUrl = phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(waUrl, "_blank", "noopener");
    if ($("companyName").value.trim()) {
      await fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: $("companyName").value.trim(),
          hrd_email: $("hrdWhatsapp").value.trim() || $("hrdEmail").value.trim(),
          position: $("positionName").value.trim(),
          output_filename: getOutputFilename(),
          package_format: document.querySelector('input[name="packFormat"]:checked')?.value || "pdf",
          score: appState.lastScore,
          status: "Dibuka di WhatsApp",
        }),
      });
      await refreshBootstrap();
    }
  });

  $("btnOpenGmail").addEventListener("click", async () => {
    if (appState.mismatchWarnings.length) {
      const ok = confirm(`Peringatan Salah PT:\n${appState.mismatchWarnings.join("\n")}\n\nTetap lanjut buka Gmail?`);
      if (!ok) return;
    }
    const to = encodeURIComponent($("hrdEmail").value.trim());
    const su = encodeURIComponent(renderVars($("subjectInput").value));
    const body = encodeURIComponent(renderVars($("emailBodyInput").value));
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${su}&body=${body}`, "_blank", "noopener");
    if ($("companyName").value.trim()) {
      await fetch("/api/history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: $("companyName").value.trim(),
          hrd_email: $("hrdEmail").value.trim(),
          position: $("positionName").value.trim(),
          output_filename: getOutputFilename(),
          package_format: document.querySelector('input[name="packFormat"]:checked')?.value || "pdf",
          score: appState.lastScore,
          status: "Dibuka di Gmail",
        }),
      });
      await refreshBootstrap();
    }
  });

  $("profileForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nama_pelamar: $("profNama").value.trim(),
        email_pelamar: $("profEmail").value.trim(),
        telepon_pelamar: $("profTelp").value.trim(),
        domisili: $("profDomisili").value.trim(),
        pendidikan: $("profPendidikan").value.trim(),
        keahlian_utama: $("profKeahlian").value.trim(),
      }),
    });
    await refreshBootstrap();
    updateLivePreview();
    showAlert("Profil pelamar disimpan.");
  });

  $("uploadForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = $("uploadFileInput").files[0];
    if (!file) {
      showAlert("Pilih file terlebih dahulu.", true);
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("category", $("uploadCategory").value);
    const res = await fetch("/api/vault/upload", { method: "POST", body: fd });
    if (!res.ok) {
      const err = await res.json();
      showAlert(err.detail || "Gagal mengunggah berkas.", true);
      return;
    }
    const data = await res.json();
    appState.selectedFileIds.push(data.file.id);
    $("uploadFileInput").value = "";
    await refreshBootstrap();
    showAlert(`Berkas "${file.name}" disimpan ke Gudang Berkas.`);
  });

  const closeSmtp = () => {
    $("smtpModal").classList.add("hidden");
    $("smtpErrorBox").classList.add("hidden");
  };
  $("btnOpenSmtpModal").addEventListener("click", () => {
    $("smtpGmail").value = appState.bootstrap?.state?.profile?.email_pelamar || "";
    $("smtpErrorBox").classList.add("hidden");
    $("smtpModal").classList.remove("hidden");
    $("smtpGmail").focus();
  });
  $("btnCloseSmtp").addEventListener("click", closeSmtp);
  $("btnCancelSmtp").addEventListener("click", closeSmtp);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("smtpModal").classList.contains("hidden")) closeSmtp();
  });

  $("smtpForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("btnSubmitSmtp").disabled = true;
    $("btnSubmitSmtp").textContent = "Mengirim...";
    $("smtpErrorBox").classList.add("hidden");
    try {
      const res = await fetch("/api/send-smtp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gmail_address: $("smtpGmail").value.trim(),
          app_password: $("smtpPass").value,
          hrd_email: $("hrdEmail").value.trim(),
          subject: renderVars($("subjectInput").value),
          email_body: renderVars($("emailBodyInput").value),
          package: buildPackagePayload(false),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Gagal mengirim email.");
      closeSmtp();
      await refreshBootstrap();
      showAlert("Lamaran beserta lampiran berhasil terkirim ke Gmail HRD.");
    } catch (err) {
      $("smtpErrorBox").textContent = err.message;
      $("smtpErrorBox").classList.remove("hidden");
    } finally {
      $("btnSubmitSmtp").disabled = false;
      $("btnSubmitSmtp").textContent = "Kirim Email + Lampiran";
    }
  });
}

(async function boot() {
  const savedTheme = localStorage.getItem("lk_theme") || "light";
  document.documentElement.setAttribute("data-theme", savedTheme);
  $("themeToggle").textContent = savedTheme === "dark" ? "Mode Terang" : "Mode Gelap";
  initEvents();
  await refreshBootstrap();
  applySelectedTemplate();
})();

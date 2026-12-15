(function () {
  "use strict";

  const numberFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const moneyFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
  const state = { data: null, programs: [], filtered: [] };
  const $ = (id) => document.getElementById(id);
  let achievedCountAnimationFrame = 0;

  function animateAchievedCount(target, replay) {
    const node = $("totalAchieved");
    const next = Math.max(0, Math.round(asNumber(target)));
    const previousRaw = node.dataset.targetValue;
    const previous = previousRaw == null ? 0 : asNumber(previousRaw);
    if (!replay && previousRaw != null && previous === next) {
      node.textContent = number(next);
      return;
    }
    if (achievedCountAnimationFrame) window.cancelAnimationFrame(achievedCountAnimationFrame);
    node.dataset.targetValue = String(next);
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.textContent = number(next);
      node.classList.remove("is-counting");
      return;
    }
    const startValue = replay ? 0 : previous;
    const startTime = performance.now();
    const duration = 1050;
    node.classList.add("is-counting");
    function tick(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = number(startValue + (next - startValue) * eased);
      if (progress < 1) {
        achievedCountAnimationFrame = window.requestAnimationFrame(tick);
      } else {
        node.textContent = number(next);
        node.classList.remove("is-counting");
        achievedCountAnimationFrame = 0;
      }
    }
    achievedCountAnimationFrame = window.requestAnimationFrame(tick);
  }

  let beneficiaryCountAnimationFrame = 0;

  function animateBeneficiaryCount(target, replay) {
    const node = $("ramadanBeneficiaryTotal");
    const next = Math.max(0, Math.round(asNumber(target)));
    const previousRaw = node.dataset.targetValue;
    const previous = previousRaw == null ? 0 : asNumber(previousRaw);
    if (!replay && previousRaw != null && previous === next) {
      node.textContent = number(next);
      return;
    }
    if (beneficiaryCountAnimationFrame) window.cancelAnimationFrame(beneficiaryCountAnimationFrame);
    node.dataset.targetValue = String(next);
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.textContent = number(next);
      node.classList.remove("is-counting");
      return;
    }
    const startValue = replay ? 0 : previous;
    const startTime = performance.now();
    const duration = 1350;
    node.classList.add("is-counting");
    function tick(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      node.textContent = number(startValue + (next - startValue) * eased);
      if (progress < 1) {
        beneficiaryCountAnimationFrame = window.requestAnimationFrame(tick);
      } else {
        node.textContent = number(next);
        node.classList.remove("is-counting");
        beneficiaryCountAnimationFrame = 0;
      }
    }
    beneficiaryCountAnimationFrame = window.requestAnimationFrame(tick);
  }

  function renderBeneficiaryCount() {
    const records = state.programs.filter(function (item) { return item.ramadanBeneficiaries != null; });
    const total = records.reduce(function (sum, item) { return sum + asNumber(item.ramadanBeneficiaries); }, 0);
    const button = $("beneficiaryCountButton");
    if (!records.length) {
      $("ramadanBeneficiaryTotal").textContent = "—";
      button.disabled = true;
      button.setAttribute("aria-label", "لا توجد بيانات مسجلة لإجمالي المستفيدين");
      return;
    }
    button.disabled = false;
    button.setAttribute("aria-label", "إجمالي المستفيدين " + number(total) + " وفق مؤشر مستفيدي رمضان في بيانات سقيا الشرائع. اضغط لإعادة تشغيل العد التصاعدي. العدد قابل للزيادة.");
    animateBeneficiaryCount(total, false);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char];
    });
  }

  function asNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  }

  function number(value) {
    return numberFormat.format(Math.round(asNumber(value)));
  }

  function money(value) {
    return moneyFormat.format(asNumber(value));
  }

  function percentage(value, decimals) {
    const places = typeof decimals === "number" ? decimals : 0;
    return (asNumber(value) * 100).toFixed(places) + "%";
  }

  function compactMoney(value) {
    const amount = asNumber(value);
    if (amount >= 1000000) return (amount / 1000000).toFixed(amount >= 10000000 ? 0 : 1) + " م";
    if (amount >= 1000) return (amount / 1000).toFixed(amount >= 100000 ? 0 : 1) + " ألف";
    return number(amount);
  }

  function dateObject(value) {
    if (!value) return null;
    const parts = String(value).slice(0, 10).split("-");
    if (parts.length !== 3) return null;
    const parsed = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function formatDate(value) {
    const date = dateObject(value);
    return date ? new Intl.DateTimeFormat("ar-SA", { calendar: "gregory", day: "numeric", month: "short", year: "numeric" }).format(date) : "غير محدد";
  }

  function formatSyncTime(value) {
    if (!value) return "غير متاح";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "غير متاح";
    return new Intl.DateTimeFormat("ar-SA", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Riyadh"
    }).format(date);
  }

  function statusClass(status) {
    if (status === "تم التنفيذ") return "status-done";
    if (status === "قيد التنفيذ") return "status-active";
    if (status === "لم يتم بدء التنفيذ") return "status-not-started";
    return "status-other";
  }

  function paceClass(status) {
    if (status === "مكتمل") return "pace-complete";
    if (status === "على المسار") return "pace-track";
    if (status === "متأخر قليلاً") return "pace-slight";
    if (status === "لم يحن موعده") return "pace-not-yet";
    return "pace-late";
  }

  function selectOptions(select, values, firstLabel) {
    const selected = select.value;
    select.innerHTML = '<option value="">' + escapeHtml(firstLabel) + "</option>";
    values.forEach(function (value) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
    if (values.indexOf(selected) !== -1) select.value = selected;
  }

  function initialize(data) {
    state.data = data;
    state.programs = Array.isArray(data.programs) ? data.programs : [];
    renderBeneficiaryCount();

    const paths = Array.from(new Set(state.programs.map(function (item) { return item.path; }).filter(Boolean)));
    const statuses = Array.from(new Set(state.programs.map(function (item) { return item.status; }).filter(Boolean)));
    selectOptions($("pathFilter"), paths, "كل المسارات");
    selectOptions($("statusFilter"), statuses, "كل الحالات");

    $("reportDate").textContent = "تاريخ التقرير: " + formatDate(data.reportDate);
    $("syncLabel").textContent = "آخر تحديث للبيانات: " + formatSyncTime(data.generatedAt);
    $("footerSync").textContent = "آخر تحديث للبيانات: " + formatSyncTime(data.generatedAt);
    $("heroProgramCount").textContent = number(state.programs.length);
    $("syncDot").classList.remove("is-error", "is-old");
    $("refreshButton").disabled = false;
    const unparsedCount = data.dataQuality ? Number(data.dataQuality.unparsedExpenseCount) || 0 : 0;
    $("dataQualityWarning").hidden = unparsedCount === 0;
    if (unparsedCount > 0) {
      $("dataQualityText").textContent =
        "تنبيه جودة بيانات: توجد " + number(unparsedCount) +
        " قيم مصروف مسجّلة كنص في المصدر؛ لذلك لا تدخل في إجمالي الصرف الذي تحتسبه صيغ الملف.";
    }
    applyFilters();
  }

  function getFilteredRows() {
    const query = $("searchInput").value.trim().toLocaleLowerCase("ar");
    const path = $("pathFilter").value;
    const status = $("statusFilter").value;
    let rows = state.programs.filter(function (item) {
      const matchesPath = !path || item.path === path;
      const matchesStatus = !status || item.status === status;
      const searchText = [
        item.program,
        item.path,
        item.objective,
        item.owner,
        item.beneficiaries,
        (item.subprojects || []).join(" ")
      ].join(" ").toLocaleLowerCase("ar");
      return matchesPath && matchesStatus && (!query || searchText.indexOf(query) !== -1);
    });

    const sort = $("sortFilter").value;
    if (sort === "progress-desc") rows.sort(function (a, b) { return asNumber(b.progress) - asNumber(a.progress); });
    if (sort === "progress-asc") rows.sort(function (a, b) { return asNumber(a.progress) - asNumber(b.progress); });
    if (sort === "spend-desc") rows.sort(function (a, b) { return asNumber(b.spent) - asNumber(a.spent); });
    if (sort === "name") rows.sort(function (a, b) { return String(a.program).localeCompare(String(b.program), "ar"); });
    return rows;
  }

  function applyFilters() {
    const rows = getFilteredRows();
    state.filtered = rows;
    renderKpis(rows);
    renderCharts(rows);
    renderAttention(rows);
    renderTable(rows);
  }

  function renderKpis(rows) {
    const count = rows.length;
    const budget = rows.reduce(function (sum, item) { return sum + asNumber(item.budget); }, 0);
    const spent = rows.reduce(function (sum, item) { return sum + asNumber(item.spent); }, 0);
    const target = rows.reduce(function (sum, item) { return sum + asNumber(item.target); }, 0);
    const achieved = rows.reduce(function (sum, item) { return sum + asNumber(item.achieved); }, 0);
    const average = count ? rows.reduce(function (sum, item) { return sum + Math.min(asNumber(item.progress), 1); }, 0) / count : 0;

    $("avgProgress").textContent = percentage(average, 1);
    $("avgProgressBar").style.width = Math.min(average * 100, 100) + "%";
    animateAchievedCount(achieved, false);
    const achievedRate = target ? achieved / target : 0;
    $("achievementRate").textContent = percentage(achievedRate, 1);
    $("achievementPulseBar").style.width = Math.max(0, Math.min(100, achievedRate * 100)) + "%";
    $("achievementPulse").setAttribute("aria-label", "نسبة المنجز " + percentage(achievedRate, 1) + " من المستهدف. اضغط لإعادة تشغيل العداد التصاعدي.");
    $("achievementPulse").disabled = false;
    $("targetSummary").textContent = "من أصل " + number(target) + " مستهدف";
    $("totalBudget").textContent = compactMoney(budget);
    $("totalSpent").textContent = compactMoney(spent);
    $("spendRateLabel").textContent = "نسبة الصرف " + percentage(budget ? spent / budget : 0, 1);
    $("programCountLabel").textContent = count + " برنامجًا";
  }

  function groupByPath(rows) {
    const groups = new Map();
    rows.forEach(function (item) {
      const name = item.path || "مسار غير محدد";
      if (!groups.has(name)) groups.set(name, { name: name, programs: [], budget: 0, spent: 0 });
      const group = groups.get(name);
      group.programs.push(item);
      group.budget += asNumber(item.budget);
      group.spent += asNumber(item.spent);
    });
    return Array.from(groups.values());
  }

  function renderCharts(rows) {
    const groups = groupByPath(rows);
    const pathRoot = $("pathChart");
    if (!groups.length) {
      pathRoot.innerHTML = '<div class="attention-empty">لا توجد بيانات لعرضها مع المرشحات الحالية.</div>';
    } else {
      pathRoot.innerHTML = groups.map(function (group) {
        const avg = group.programs.reduce(function (sum, item) { return sum + Math.min(asNumber(item.progress), 1); }, 0) / group.programs.length;
        const achieved = group.programs.reduce(function (sum, item) { return sum + asNumber(item.achieved); }, 0);
        const safeWidth = Math.max(0, Math.min(100, avg * 100));
        return '<div class="path-row">' +
          '<div class="path-row-head"><span class="path-name" title="' + escapeHtml(group.name) + '">' + escapeHtml(group.name) + '</span><span class="path-value">' + percentage(avg, 0) + '</span></div>' +
          '<div class="path-track"><i style="width:' + safeWidth + '%"></i></div>' +
          '<div class="path-meta"><span>' + group.programs.length + ' برامج</span><span>المنجز ' + number(achieved) + '</span></div>' +
        '</div>';
      }).join("");
    }

    const statusPalette = {
      "تم التنفيذ": "#2b8167",
      "قيد التنفيذ": "#6b91a0",
      "لم يتم بدء التنفيذ": "#d5dcd8"
    };
    const statusOrder = ["تم التنفيذ", "قيد التنفيذ", "لم يتم بدء التنفيذ"];
    const counts = {};
    statusOrder.forEach(function (item) { counts[item] = 0; });
    rows.forEach(function (item) {
      const label = statusOrder.indexOf(item.status) >= 0 ? item.status : "لم يتم بدء التنفيذ";
      counts[label] += 1;
    });
    const total = rows.length;
    let offset = 0;
    const stops = [];
    statusOrder.forEach(function (item) {
      const next = total ? offset + (counts[item] / total) * 100 : 100;
      stops.push(statusPalette[item] + " " + offset.toFixed(2) + "% " + next.toFixed(2) + "%");
      offset = next;
    });
    $("statusDonut").style.background = total ? "conic-gradient(" + stops.join(",") + ")" : "conic-gradient(#e7ece8 0 100%)";
    $("statusTotal").textContent = number(total);
    $("statusLegend").innerHTML = statusOrder.map(function (item) {
      return '<div class="legend-item"><i class="legend-dot" style="background:' + statusPalette[item] + '"></i><span>' + escapeHtml(item) + '</span><b>' + number(counts[item]) + '</b></div>';
    }).join("");

    const paceComplete = rows.filter(function (item) { return item.scheduleStatus === "مكتمل"; }).length;
    const paceLate = rows.filter(function (item) { return item.scheduleStatus === "متأخر" || item.scheduleStatus === "متأخر قليلاً"; }).length;
    $("paceSummary").textContent = paceComplete + " مكتمل زمنيًا · " + paceLate + " متأخر";

    const maxBudget = Math.max(0, ...groups.map(function (group) { return group.budget; }));
    $("resourceRate").textContent = percentage(
      rows.reduce(function (sum, item) { return sum + asNumber(item.spent); }, 0) /
      Math.max(1, rows.reduce(function (sum, item) { return sum + asNumber(item.budget); }, 0)),
      1
    );
    $("resourceChart").innerHTML = groups.length ? groups.map(function (group) {
      const budgetWidth = maxBudget ? (group.budget / maxBudget) * 100 : 0;
      const spentWidth = maxBudget ? Math.min((group.spent / maxBudget) * 100, 100) : 0;
      const rate = group.budget ? group.spent / group.budget : 0;
      return '<div class="resource-row">' +
        '<span class="resource-name" title="' + escapeHtml(group.name) + '">' + escapeHtml(group.name) + '</span>' +
        '<span class="resource-track"><i class="budget-bar" style="width:' + budgetWidth + '%"></i><i class="spent-bar" style="width:' + spentWidth + '%"></i></span>' +
        '<span class="resource-rate">' + percentage(rate, 0) + '</span>' +
      '</div>';
    }).join("") : '<div class="attention-empty">لا توجد بيانات موارد لعرضها.</div>';
  }

  function renderAttention(rows) {
    const attention = rows.filter(function (item) {
      return item.scheduleStatus === "متأخر" || item.scheduleStatus === "متأخر قليلاً" ||
        (item.status === "لم يتم بدء التنفيذ" && item.scheduleStatus !== "لم يحن موعده");
    }).sort(function (a, b) {
      return asNumber(a.scheduleGap) - asNumber(b.scheduleGap);
    });
    $("attentionCount").textContent = number(attention.length);
    if (!attention.length) {
      $("attentionList").innerHTML = '<div class="attention-empty">لا توجد برامج متأخرة في النتائج الحالية.</div>';
      return;
    }
    $("attentionList").innerHTML = attention.slice(0, 6).map(function (item) {
      return '<button class="attention-item" type="button" data-open-id="' + escapeHtml(item.id) + '">' +
        '<span class="attention-info"><strong>' + escapeHtml(item.program) + '</strong><small>' + escapeHtml(item.scheduleStatus) + ' · ' + escapeHtml(item.path) + '</small></span>' +
        '<span class="attention-percent">' + percentage(item.progress, 0) + '</span>' +
      '</button>';
    }).join("");
    $("attentionList").querySelectorAll("[data-open-id]").forEach(function (button) {
      button.addEventListener("click", function () { openProgram(button.getAttribute("data-open-id")); });
    });
  }

  function renderTable(rows) {
    $("visibleCount").textContent = number(rows.length);
    $("emptyState").hidden = rows.length > 0;
    $("programTableBody").innerHTML = rows.map(function (item) {
      const progress = asNumber(item.progress);
      const width = Math.max(0, Math.min(100, progress * 100));
      const safeId = escapeHtml(item.id);
      const waterStats = [];
      if (item.ramadanBeneficiaries != null) waterStats.push('<span>رمضان <b>' + number(item.ramadanBeneficiaries) + '</b></span>');
      if (item.waterBottles != null) waterStats.push('<span>عبوة <b>' + number(item.waterBottles) + '</b></span>');
      const waterSummary = waterStats.length ? '<div class="program-extra">' + waterStats.join("") + '</div>' : "";
      return '<tr>' +
        '<td><div class="program-name"><strong>' + escapeHtml(item.program) + '</strong><small>' + escapeHtml(item.scheduleStatus || "—") + '</small>' + waterSummary + '</div></td>' +
        '<td><span class="path-chip" title="' + escapeHtml(item.path) + '">' + escapeHtml(item.path) + '</span></td>' +
        '<td class="numeric-col">' + number(item.target) + '</td>' +
        '<td class="numeric-col">' + number(item.achieved) + '</td>' +
        '<td class="progress-cell"><div class="progress-label"><span>' + percentage(progress, progress < 1 ? 0 : 1) + '</span><span>من المستهدف</span></div><div class="progress-track"><i class="' + (progress >= 1 ? "over-target" : "") + '" style="width:' + width + '%"></i></div></td>' +
        '<td class="numeric-col" title="ريال سعودي">' + number(item.budget) + '</td>' +
        '<td class="numeric-col" title="ريال سعودي">' + money(item.spent) + '</td>' +
        '<td><span class="status-pill ' + statusClass(item.status) + '">' + escapeHtml(item.status) + '</span></td>' +
        '<td><span class="pace-pill ' + paceClass(item.scheduleStatus) + '">' + escapeHtml(item.scheduleStatus || "—") + '</span></td>' +
        '<td><button class="details-button" type="button" data-open-id="' + safeId + '" aria-label="تفاصيل ' + escapeHtml(item.program) + '">‹</button></td>' +
      '</tr>';
    }).join("");
    $("programTableBody").querySelectorAll("[data-open-id]").forEach(function (button) {
      button.addEventListener("click", function () { openProgram(button.getAttribute("data-open-id")); });
    });
  }

  function detailPair(label, value) {
    return '<div class="detail-pair"><small>' + escapeHtml(label) + '</small><span>' + escapeHtml(value || "غير مسجل") + '</span></div>';
  }

  function openProgram(id) {
    const item = state.programs.find(function (program) { return String(program.id) === String(id); });
    if (!item) return;
    const subprojects = Array.isArray(item.subprojects) ? item.subprojects : [];
    const waterMetrics = [];
    if (item.ramadanBeneficiaries != null) waterMetrics.push('<div class="dialog-kpi"><small>مستفيدو رمضان</small><strong>' + number(item.ramadanBeneficiaries) + '</strong></div>');
    if (item.waterBottles != null) waterMetrics.push('<div class="dialog-kpi"><small>عبوات المياه</small><strong>' + number(item.waterBottles) + '</strong></div>');
    $("dialogContent").innerHTML =
      '<div class="dialog-body">' +
        '<p class="dialog-path">' + escapeHtml(item.path) + '</p>' +
        '<h2 id="dialogTitle">' + escapeHtml(item.program) + '</h2>' +
        '<p class="dialog-objective">' + escapeHtml(item.objective || "لا يوجد وصف تفصيلي مسجل لهذا البرنامج.") + '</p>' +
        '<div class="dialog-kpis">' +
          '<div class="dialog-kpi"><small>المستهدف</small><strong>' + number(item.target) + '</strong></div>' +
          '<div class="dialog-kpi"><small>المنجز</small><strong>' + number(item.achieved) + '</strong></div>' +
          '<div class="dialog-kpi"><small>نسبة الإنجاز</small><strong>' + percentage(item.progress, 1) + '</strong></div>' +
          '<div class="dialog-kpi"><small>الموازنة · ريال</small><strong>' + number(item.budget) + '</strong></div>' +
          '<div class="dialog-kpi"><small>المصروف · ريال</small><strong>' + money(item.spent) + '</strong></div>' +
          '<div class="dialog-kpi"><small>نسبة الصرف</small><strong>' + percentage(item.spendRate, 1) + '</strong></div>' +
        '</div>' +
        (waterMetrics.length ? '<div class="dialog-block"><h3>مؤشرات السقيا الإضافية</h3><div class="dialog-kpis">' + waterMetrics.join("") + '</div></div>' : "") +
        '<div class="dialog-block"><h3>مدة التنفيذ ومؤشر الجدول</h3><div class="dialog-dates">' +
          detailPair("بداية التنفيذ", formatDate(item.start)) +
          detailPair("نهاية التنفيذ", formatDate(item.end)) +
        '</div><div class="detail-gap" style="margin-top:12px"><i></i><span>' + escapeHtml(item.scheduleStatus || "غير محدد") + ' · الزمن المنقضي ' + percentage(item.elapsed, 0) + '</span></div></div>' +
        '<div class="dialog-block"><h3>الفريق والفئة المستفيدة</h3><div class="dialog-owners">' +
          detailPair("المسؤول الرئيسي", item.owner) +
          detailPair("المسؤول المساند", item.support) +
          detailPair("فئة المستفيدين", item.beneficiaries) +
          detailPair("حالة التنفيذ", item.status) +
        '</div></div>' +
        (subprojects.length ? '<div class="dialog-block"><h3>المشاريع التابعة</h3><div class="subproject-list">' + subprojects.map(function (name) { return '<span>' + escapeHtml(name) + '</span>'; }).join("") + '</div></div>' : "") +
      '</div>';
    $("programDialog").showModal();
  }

  function csvValue(value) {
    return '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"';
  }

  function downloadCsv() {
    const headings = ["البرنامج", "المسار", "المستهدف", "المنجز", "نسبة الإنجاز", "مستفيدو رمضان", "عبوات المياه", "الموازنة (ريال)", "المصروف (ريال)", "نسبة الصرف", "حالة التنفيذ", "مقارنة بالزمن"];
    const lines = [headings.map(csvValue).join(",")];
    state.filtered.forEach(function (item) {
      lines.push([
        item.program,
        item.path,
        item.target,
        item.achieved,
        percentage(item.progress, 1),
        item.ramadanBeneficiaries,
        item.waterBottles,
        item.budget,
        item.spent,
        percentage(item.spendRate, 1),
        item.status,
        item.scheduleStatus
      ].map(csvValue).join(","));
    });
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "dashboard-programs-2026.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function loadData(isManual) {
    const button = $("refreshButton");
    if (isManual) {
      button.disabled = true;
      button.classList.add("is-loading");
    }
    try {
      const response = await fetch("./data/dashboard.json?refresh=" + Date.now(), { cache: "no-store" });
      if (!response.ok) throw new Error("تعذر تحميل ملف البيانات.");
      const data = await response.json();
      const before = state.data ? state.data.generatedAt : null;
      initialize(data);
      if (isManual && before === data.generatedAt) {
        $("syncLabel").textContent = "البيانات الحالية محدثة";
      }
    } catch (error) {
      if (!state.data) {
        $("syncLabel").textContent = "تعذر تحميل البيانات";
        $("syncDot").classList.add("is-error");
        $("programTableBody").innerHTML = "";
        $("emptyState").hidden = false;
        $("emptyState").querySelector("strong").textContent = "تعذر تحميل لوحة البيانات";
        $("emptyState").querySelector("small").textContent = "تحقق من اتصال الصفحة بملف البيانات.";
      } else {
        $("syncDot").classList.add("is-error");
        $("syncLabel").textContent = "تعذر تحديث النسخة الحالية";
      }
    } finally {
      if (isManual) {
        button.disabled = false;
        button.classList.remove("is-loading");
      }
    }
  }

  $("searchInput").addEventListener("input", applyFilters);
  $("pathFilter").addEventListener("change", applyFilters);
  $("statusFilter").addEventListener("change", applyFilters);
  $("sortFilter").addEventListener("change", applyFilters);
  $("resetFilters").addEventListener("click", function () {
    $("searchInput").value = "";
    $("pathFilter").value = "";
    $("statusFilter").value = "";
    $("sortFilter").value = "default";
    applyFilters();
  });
  $("refreshButton").addEventListener("click", function () { loadData(true); });
  $("achievementPulse").addEventListener("click", function () {
    animateAchievedCount(asNumber($("totalAchieved").dataset.targetValue), true);
    this.classList.remove("is-replaying");
    void this.offsetWidth;
    this.classList.add("is-replaying");
  });
  $("beneficiaryCountButton").addEventListener("click", function () {
    const target = asNumber($("ramadanBeneficiaryTotal").dataset.targetValue);
    if (!target) return;
    animateBeneficiaryCount(target, true);
    this.classList.remove("is-replaying");
    void this.offsetWidth;
    this.classList.add("is-replaying");
  });
  $("downloadCsv").addEventListener("click", downloadCsv);
  $("dialogClose").addEventListener("click", function () { $("programDialog").close(); });

  loadData(false);
  window.setInterval(function () { loadData(false); }, 60000);
})();

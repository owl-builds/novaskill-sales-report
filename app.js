/**
 * NovaSkill — интерактивный дашборд для коммерческого директора.
 * Все цифры строго соответствуют исходному набору данных (июнь–август 2026).
 */

(() => {
  "use strict";

  const DATA = {
    periods: {
      june: {
        id: "june",
        name: "Июнь",
        inMonth: "в июне",
        short: "Июнь",
        warm: 92,
        hot: 9,
        ratio: "10,2",
        warmDelta: "Базовый месяц",
        hotDelta: "Базовый месяц"
      },
      july: {
        id: "july",
        name: "Июль",
        inMonth: "в июле",
        short: "Июль",
        warm: 127,
        hot: 14,
        ratio: "9,1",
        warmDelta: "+35 / день к июню",
        hotDelta: "+5 / день к июню"
      },
      august: {
        id: "august",
        name: "Август",
        inMonth: "в августе",
        short: "Август",
        warm: 176,
        hot: 18,
        ratio: "9,8",
        warmDelta: "+91% к июню",
        hotDelta: "+100% к июню"
      }
    },

    periodOrder: ["june", "july", "august"],

    funnel: {
      warm: {
        title: "Тёплые контакты",
        accent: "warm",
        stages: [
          { label: "Входящие обращения", sub: "База из 100 контактов", count: 100 },
          { label: "Начали диалог", sub: "Перешли в общение", count: 64 },
          { label: "Оформили заказ / внесли деньги", sub: "Заявка с намерением", count: 18 },
          { label: "Полностью оплатили за 14 дней", sub: "Финальная выручка", count: 7 }
        ]
      },
      hot: {
        title: "Горячие заявки",
        accent: "hot",
        stages: [
          { label: "Входящие обращения", sub: "База из 100 заявок", count: 100 },
          { label: "Начали диалог", sub: "Перешли в общение", count: 82 },
          { label: "Оформили заказ / внесли деньги", sub: "Заявка с намерением", count: 61 },
          { label: "Полностью оплатили за 14 дней", sub: "Финальная выручка (6,1× к тёплым)", count: 43 }
        ]
      }
    },

    staff: {
      dailyHoursNeeded: 48,
      weeklyHoursNeeded: 336,
      hoursPerShift: 7,
      daysPerWeek: 7,
      requiredInShift: 7,
      schedules: {
        "5/2": {
          label: "5/2",
          shiftsPerWeek: 5,
          hoursPerWeek: 35,
          baseExact: "9,6",
          baseCount: 10,
          reserveRange: "12–13",
          baseFormula: "336 / 35 = 9,6 → 10 чел."
        },
        "6/1": {
          label: "6/1",
          shiftsPerWeek: 6,
          hoursPerWeek: 42,
          baseExact: "8",
          baseCount: 8,
          reserveRange: "10–11",
          baseFormula: "336 / 42 = 8 → 8 чел."
        }
      }
    }
  };

  const state = {
    period: "august",
    funnelMode: "hot",
    shiftCount: 7,
    schedule: "5/2"
  };

  // Форматирование чисел в русской локали (запятая как разделитель)
  function fmt(num, digits = 1) {
    return Number(num).toLocaleString("ru-RU", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function fmtSigned(num, digits = 1) {
    const sign = num > 0 ? "+" : num < 0 ? "−" : "";
    return `${sign}${fmt(Math.abs(num), digits)}`;
  }

  // =========================================================================
  // 1. Рендер KPI-карточек (Блок 1)
  // =========================================================================
  function renderHeroKpis() {
    const p = DATA.periods[state.period];
    const warmPaid = Math.round(((p.warm * 7) / 100) * 10) / 10;
    const hotPaid = Math.round(((p.hot * 43) / 100) * 10) / 10;
    const totalPaid = warmPaid + hotPaid;

    document.getElementById("kpi-warm-val").textContent = String(p.warm);
    document.getElementById("kpi-warm-delta").textContent = p.warmDelta;
    document.getElementById("kpi-warm-sub").textContent =
      "В дни запуска: 420 среднее / 690 пик";

    document.getElementById("kpi-hot-val").textContent = String(p.hot);
    document.getElementById("kpi-hot-delta").textContent = p.hotDelta;
    document.getElementById("kpi-hot-sub").textContent =
      `1 горячая на ${p.ratio} тёплых · пик запуска 86/день`;

    document.getElementById("kpi-paid-val").textContent = fmt(totalPaid, 1);
    document.getElementById("kpi-paid-sub").textContent =
      `${fmt(warmPaid, 1)} тёплые (7%) + ${fmt(hotPaid, 1)} горячие (43%)`;

    // Синхронизируем состояние кнопок периода
    document.querySelectorAll('[data-control="period"] .seg-btn').forEach((btn) => {
      const active = btn.dataset.period === state.period;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  // =========================================================================
  // 2. Рендер интерактивного SVG-графика потока (Блок 2)
  // =========================================================================
  function renderFlowChart() {
    const container = document.getElementById("flow-chart-container");
    const summaryEl = document.getElementById("flow-selected-summary");

    const width = 580;
    const height = 278;
    const padLeft = 42;
    const padRight = 46;
    const padTop = 58;
    const padBottom = 42;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const maxWarm = 200; // верхняя сетка для тёплых (макс 176)
    const maxHot = 24;   // масштабирование линии горячих (макс 18)

    const colW = plotW / 3;
    const yWarm = (v) => padTop + plotH - (v / maxWarm) * plotH;
    const yHot = (v) => padTop + plotH - (v / maxHot) * plotH;

    // Подписи обеих осей сверху
    const axisHeadersMarkup = `
      <text x="6" y="19" text-anchor="start" fill="#475569" font-size="11.5" font-weight="700">Тёплые</text>
      <text x="${width - 6}" y="19" text-anchor="end" fill="#047857" font-size="11.5" font-weight="700">Горячие</text>
    `;

    // Горизонтальные линии сетки + левая ось Y (тёплые: 0..200)
    const gridVals = [0, 50, 100, 150, 200];
    const gridMarkup = gridVals
      .map((val) => {
        const y = yWarm(val);
        return `
          <line x1="${padLeft}" y1="${y}" x2="${width - padRight}" y2="${y}"
                stroke="#e2e8f0" stroke-width="1" ${val === 0 ? "" : 'stroke-dasharray="3 3"'} />
          <text x="${padLeft - 8}" y="${y + 4}" text-anchor="end"
                fill="#64748b" font-size="11.5" font-weight="500">${val}</text>
        `;
      })
      .join("");

    // Правая ось Y (горячие: 0 / 6 / 12 / 18 / 24)
    const rightAxisX = width - padRight;
    const hotGridVals = [0, 6, 12, 18, 24];
    const rightAxisMarkup = `
      <line x1="${rightAxisX}" y1="${yHot(maxHot)}" x2="${rightAxisX}" y2="${yHot(0)}"
            stroke="#a7f3d0" stroke-width="1.2" />
      ${hotGridVals
        .map((val) => {
          const y = yHot(val);
          return `
            <line x1="${rightAxisX}" y1="${y}" x2="${rightAxisX + 5}" y2="${y}"
                  stroke="#6ee7b7" stroke-width="1.2" />
            <text x="${rightAxisX + 10}" y="${y + 4}" text-anchor="start"
                  fill="#047857" font-size="11.5" font-weight="600">${val}</text>
          `;
        })
        .join("")}
    `;

    // Координаты для линии горячих
    const hotPoints = DATA.periodOrder.map((key, idx) => {
      const p = DATA.periods[key];
      const cx = padLeft + colW * idx + colW / 2;
      return { key, x: cx, y: yHot(p.hot), val: p.hot };
    });

    const hotPathD = hotPoints
      .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(" ");

    // Столбцы и интерактивные колонки месяцев
    const monthGroups = DATA.periodOrder
      .map((key, idx) => {
        const p = DATA.periods[key];
        const isActive = key === state.period;
        const colX = padLeft + colW * idx;
        const cx = colX + colW / 2;
        const barW = 56;
        const barX = cx - barW / 2;
        const barY = yWarm(p.warm);
        const barH = padTop + plotH - barY;
        const barFill = isActive ? "#1e3a8a" : "#94a3b8";

        const badge =
          key === "august"
            ? `<rect x="${cx - 42}" y="${barY - 41}" width="84" height="20" rx="10" fill="#eff6ff" stroke="#bfdbfe"/>
               <text x="${cx}" y="${barY - 27.5}" text-anchor="middle" fill="#1d4ed8" font-size="10.5" font-weight="700">+91% к июню</text>`
            : "";

        return `
          <g class="chart-month-hit" data-chart-period="${key}" role="button" tabindex="0"
             aria-label="Выбрать месяц ${p.name}: ${p.warm} тёплых контактов и ${p.hot} горячих заявок в день">
            <rect class="month-bg-hover" x="${colX + 8}" y="${padTop - 28}" width="${colW - 16}" height="${plotH + 62}"
                  rx="12" fill="${isActive ? "#eff6ff" : "#f8fafc"}"
                  stroke="${isActive ? "#bfdbfe" : "transparent"}" stroke-width="1"
                  opacity="${isActive ? "1" : "0"}" />
            ${badge}
            <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="8" fill="${barFill}" />
            <text x="${cx}" y="${barY - 8}" text-anchor="middle"
                  fill="${isActive ? "#0f172a" : "#475569"}" font-size="14" font-weight="800">${p.warm}</text>
            <text x="${cx}" y="${padTop + plotH + 22}" text-anchor="middle"
                  fill="${isActive ? "#0f172a" : "#64748b"}" font-size="13" font-weight="${isActive ? "700" : "600"}">${p.short}</text>
          </g>
        `;
      })
      .join("");

    // Точки горячих заявок поверх столбцов
    const hotNodes = hotPoints
      .map((pt) => {
        const isActive = pt.key === state.period;
        const badgeOffsetX = 12;
        return `
          <g pointer-events="none">
            <circle cx="${pt.x}" cy="${pt.y}" r="${isActive ? 6.5 : 5}" fill="#059669" stroke="#ffffff" stroke-width="2.5" />
            <rect x="${pt.x + badgeOffsetX}" y="${pt.y - 10}" width="32" height="20" rx="6" fill="#ecfdf5" stroke="#a7f3d0" />
            <text x="${pt.x + badgeOffsetX + 16}" y="${pt.y + 4}" text-anchor="middle" fill="#047857" font-size="11.5" font-weight="800">${pt.val}</text>
          </g>
        `;
      })
      .join("");

    container.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Динамика тёплых контактов и горячих заявок с июня по август 2026">
        ${axisHeadersMarkup}
        ${gridMarkup}
        ${rightAxisMarkup}
        ${monthGroups}
        <path d="${hotPathD}" fill="none" stroke="#059669" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" pointer-events="none" />
        ${hotNodes}
      </svg>
    `;

    // Навешиваем клик и Enter/Space на колонки месяцев
    container.querySelectorAll("[data-chart-period]").forEach((node) => {
      const select = () => {
        setPeriod(node.dataset.chartPeriod);
      };
      node.addEventListener("click", select);
      node.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          select();
        }
      });
    });

    const cur = DATA.periods[state.period];
    summaryEl.innerHTML = `
      <span>Выбранный период: <strong>${cur.name} 2026</strong> — <strong>${cur.warm}</strong> тёплых и <strong>${cur.hot}</strong> горячих / день</span>
      <span>Соотношение: <strong>1 горячая на ${cur.ratio} тёплых</strong></span>
    `;
  }

  // =========================================================================
  // 3. Рендер воронки конверсии (Блок 4)
  // =========================================================================
  function renderFunnel() {
    const p = DATA.periods[state.period];
    const body = document.getElementById("funnel-body");
    const context = document.getElementById("funnel-context");
    const monthLabel = document.getElementById("funnel-month-label");

    monthLabel.textContent = p.name;

    // Синхронизируем кнопки переключателя воронки
    document.querySelectorAll('[data-control="funnel"] .seg-btn').forEach((btn) => {
      const active = btn.dataset.funnel === state.funnelMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    if (state.funnelMode === "compare") {
      const warmPaid = (p.warm * 7) / 100;
      const hotPaid = (p.hot * 43) / 100;
      context.innerHTML = `Сравнение двух воронок бок о бок · <strong>${p.name}: ${fmt(warmPaid, 1)} тёплых + ${fmt(hotPaid, 1)} горячих оплат/день</strong>`;

      const renderCol = (key, dailyBase, badgeText, colExtraClass, barClass) => {
        const f = DATA.funnel[key];
        const rows = f.stages
          .map((st) => {
            const daily = (dailyBase * st.count) / 100;
            const dailyStr = st.count === 100 ? `${dailyBase} / день` : `~${fmt(daily, 1)} / день`;
            return `
              <div class="funnel-mini-row">
                <div class="funnel-mini-meta">
                  <span>${st.label}</span>
                  <strong>${st.count}% · ${dailyStr}</strong>
                </div>
                <div class="funnel-mini-track">
                  <div class="funnel-mini-fill ${barClass}" style="width: ${st.count}%"></div>
                </div>
              </div>
            `;
          })
          .join("");

        return `
          <div class="funnel-col ${colExtraClass}">
            <div class="funnel-col-head">
              <h3>${f.title}</h3>
              <span>${badgeText}</span>
            </div>
            ${rows}
          </div>
        `;
      };

      body.innerHTML = `
        <div class="funnel-compare">
          ${renderCol("warm", p.warm, "Оплата: 7 из 100", "", "funnel-bar-warm")}
          ${renderCol("hot", p.hot, "Оплата: 43 из 100 (6,1×)", "funnel-col-hot", "funnel-bar-hot")}
        </div>
      `;
      return;
    }

    const f = DATA.funnel[state.funnelMode];
    const dailyBase = state.funnelMode === "warm" ? p.warm : p.hot;
    const paidRate = state.funnelMode === "warm" ? 7 : 43;
    const paidDaily = (dailyBase * paidRate) / 100;
    const barClass = state.funnelMode === "warm" ? "funnel-bar-warm" : "funnel-bar-hot";

    context.innerHTML = `
      <strong>${f.title}:</strong> из 100 обращений <strong>${paidRate}</strong> полностью оплачивают за 14 дней
      (${p.inMonth} при ${dailyBase}/день ≈ <strong>${fmt(paidDaily, 1)}</strong> оплат/день)
    `;

    body.innerHTML = `
      <div class="funnel-single">
        ${f.stages
          .map((st) => {
            const daily = (dailyBase * st.count) / 100;
            const dailyText = st.count === 100 ? `${dailyBase} / день` : `≈ ${fmt(daily, 1)} / день`;
            return `
              <div class="funnel-stage">
                <div class="funnel-stage-name">
                  <strong>${st.label}</strong>
                  <span>${st.sub}</span>
                </div>
                <div class="funnel-bar-track">
                  <div class="funnel-bar-fill ${barClass}" style="width: ${st.count}%">${st.count}</div>
                </div>
                <div class="funnel-stage-daily">
                  <strong>${dailyText}</strong>
                  <span>${st.count}% от входа</span>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  // =========================================================================
  // 4. Калькулятор собственного штата (Блок 5)
  // =========================================================================
  function renderCalculator() {
    const n = state.shiftCount;
    const sched = DATA.staff.schedules[state.schedule];
    const dailyNeeded = DATA.staff.dailyHoursNeeded;
    const normHours = DATA.staff.hoursPerShift;

    const hoursPerMgr = dailyNeeded / n;
    const normPct = Math.round((hoursPerMgr / normHours) * 100);
    const shiftCapacity = n * normHours;
    const gapHours = shiftCapacity - dailyNeeded;
    const coverPct = Math.round((shiftCapacity / dailyNeeded) * 100);

    // Обновляем контролы
    const slider = document.getElementById("shift-slider");
    const output = document.getElementById("shift-value");
    const minusBtn = document.getElementById("shift-minus");
    const plusBtn = document.getElementById("shift-plus");

    slider.value = String(n);
    output.textContent = String(n);
    minusBtn.disabled = n <= 4;
    plusBtn.disabled = n >= 14;

    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.preset) === n);
    });

    document.querySelectorAll('[data-control="schedule"] .seg-btn').forEach((btn) => {
      const active = btn.dataset.schedule === state.schedule;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    // Статус-бейдж (N < 7 Дефицит, N = 7-8 Баланс, N >= 9 Резерв)
    const statusBox = document.getElementById("calc-status-box");
    const statusBadge = document.getElementById("calc-status-badge");
    const statusDesc = document.getElementById("calc-status-desc");
    const capacityLabel = document.getElementById("calc-capacity-label");
    const meterFill = document.getElementById("calc-meter-fill");

    statusBox.classList.remove("is-deficit", "is-balance", "is-reserve");

    if (n < 7) {
      statusBox.classList.add("is-deficit");
      statusBadge.textContent = "Дефицит";
      statusDesc.textContent =
        "Перегруз выше нормы 7 ч/чел: копится очередь, скорость ответа снова падает.";
      meterFill.style.background = "#dc2626";
    } else if (n <= 8) {
      statusBox.classList.add("is-balance");
      statusBadge.textContent = "Баланс";
      statusDesc.textContent =
        "Текущий поток 48 ч/день закрывается стабильно, без выгорания и очереди.";
      meterFill.style.background = "#059669";
    } else {
      statusBox.classList.add("is-reserve");
      statusBadge.textContent = "Резерв";
      statusDesc.textContent =
        "Есть запас мощности под вечерние пики 18:30–22:30 и всплески на запусках.";
      meterFill.style.background = "#2563eb";
    }

    capacityLabel.textContent = `Мощность смены: ${shiftCapacity} ч / ${dailyNeeded} ч`;

    // Метрики смены
    document.getElementById("calc-hours-per-mgr").textContent = `${fmt(hoursPerMgr, 2)} ч/день`;
    const normSub = document.getElementById("calc-norm-pct");
    normSub.textContent = `${normPct}% от нормы 7 ч`;
    normSub.className = "cm-sub " + (n < 7 ? "text-danger" : n <= 8 ? "text-emerald" : "");

    const gapLabel = document.getElementById("calc-gap-label");
    const gapVal = document.getElementById("calc-gap-val");
    const gapSub = document.getElementById("calc-gap-sub");

    if (gapHours < 0) {
      gapLabel.textContent = "Нехватка часов в день";
      gapVal.textContent = `${fmtSigned(gapHours, 1)} ч/день`;
      gapVal.className = "cm-value text-danger";
      gapSub.textContent = "Незакрытый хвост переходит на завтра";
    } else {
      gapLabel.textContent = "Свободный запас часов";
      gapVal.textContent = `${fmtSigned(gapHours, 1)} ч/день`;
      gapVal.className = "cm-value " + (n <= 8 ? "text-emerald" : "");
      gapSub.textContent = "Сверх потребности 48 ч/день";
    }

    // Шкала покрытия (макс смена 14 * 7 = 98 ч)
    const meterWidth = Math.min(100, (shiftCapacity / 98) * 100);
    meterFill.style.width = `${meterWidth.toFixed(1)}%`;
    document.getElementById("calc-cover-pct").textContent = `${coverPct}%`;

    // Подсказка по списочному штату для выбранного сценария N
    const scenarioNote = document.getElementById("calc-scenario-note");
    if (n === 7) {
      scenarioNote.innerHTML = `
        Выбрана расчётная норма <strong>7 чел. в смене</strong>: при графике <strong>${sched.label}</strong>
        базовый штат составляет <strong>${sched.baseCount} чел.</strong>, с резервом +25% — <strong>${sched.reserveRange} чел.</strong>
      `;
    } else {
      const exactForN = (n * DATA.staff.daysPerWeek) / sched.shiftsPerWeek;
      const baseForN = Math.ceil(exactForN);
      const resLow = Math.floor(exactForN * 1.25);
      const resHigh = Math.ceil(exactForN * 1.25);
      const resStr = resLow === resHigh ? `${resHigh}` : `${resLow}–${resHigh}`;
      const comment =
        n < 7
          ? "не закрывает базовые 48 ч/день"
          : n === 8
            ? "комфортный буфер на вечер без лишнего ФОТ"
            : "избыточный постоянный ФОТ для обычных дней — пики выгоднее закрывать парт-таймом";

      scenarioNote.innerHTML = `
        Сценарий <strong>${n} чел. в смене</strong> при графике <strong>${sched.label}</strong>:
        потребует <strong>${baseForN} чел.</strong> в базе (<strong>${resStr} чел.</strong> с резервом +25%) — ${comment}.
      `;
    }

    // Нормативные итоговые карточки (всегда соответствуют графику 5/2 или 6/1)
    document.getElementById("staff-base-label").textContent = `Базовый штат (${sched.label})`;
    document.getElementById("staff-base-val").innerHTML = `${sched.baseCount} <small>чел.</small>`;
    document.getElementById("staff-base-formula").textContent = sched.baseFormula;

    document.getElementById("staff-reserve-label").textContent = `Штат с резервом +25% (${sched.label})`;
    document.getElementById("staff-reserve-val").innerHTML = `${sched.reserveRange} <small>чел.</small>`;
  }

  // =========================================================================
  // 5. Модальное окно рекомендации (Интерактив №4)
  // =========================================================================
  const modalBackdrop = document.getElementById("recommendation-modal");
  const modalPanel = modalBackdrop.querySelector(".modal-panel");
  let lastFocusedEl = null;

  function openModal() {
    lastFocusedEl = document.activeElement;
    modalBackdrop.hidden = false;
    document.body.classList.add("modal-open");
    modalPanel.focus();
  }

  function closeModal() {
    if (modalBackdrop.hidden) return;
    modalBackdrop.hidden = true;
    document.body.classList.remove("modal-open");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  // =========================================================================
  // Управление состоянием и подписки на события
  // =========================================================================
  function setPeriod(nextPeriod) {
    if (!DATA.periods[nextPeriod]) return;
    state.period = nextPeriod;
    renderHeroKpis();
    renderFlowChart();
    renderFunnel();
  }

  function setFunnelMode(nextMode) {
    if (!["warm", "hot", "compare"].includes(nextMode)) return;
    state.funnelMode = nextMode;
    renderFunnel();
  }

  function setShiftCount(nextVal) {
    const clamped = Math.max(4, Math.min(14, Number(nextVal) || 7));
    state.shiftCount = clamped;
    renderCalculator();
  }

  function setSchedule(nextSchedule) {
    if (!DATA.staff.schedules[nextSchedule]) return;
    state.schedule = nextSchedule;
    renderCalculator();
  }

  function bindEvents() {
    // 1. Переключатель периода
    document.querySelectorAll('[data-control="period"] .seg-btn').forEach((btn) => {
      btn.addEventListener("click", () => setPeriod(btn.dataset.period));
    });

    // 2. Переключатель воронки
    document.querySelectorAll('[data-control="funnel"] .seg-btn').forEach((btn) => {
      btn.addEventListener("click", () => setFunnelMode(btn.dataset.funnel));
    });

    // 3. Калькулятор штата
    document.getElementById("shift-slider").addEventListener("input", (e) => {
      setShiftCount(e.target.value);
    });
    document.getElementById("shift-minus").addEventListener("click", () => {
      setShiftCount(state.shiftCount - 1);
    });
    document.getElementById("shift-plus").addEventListener("click", () => {
      setShiftCount(state.shiftCount + 1);
    });
    document.querySelectorAll(".preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => setShiftCount(btn.dataset.preset));
    });
    document.querySelectorAll('[data-control="schedule"] .seg-btn').forEach((btn) => {
      btn.addEventListener("click", () => setSchedule(btn.dataset.schedule));
    });

    // 4. Модальное окно рекомендации
    document.getElementById("open-recommendation-btn").addEventListener("click", openModal);
    document.getElementById("close-modal-btn").addEventListener("click", closeModal);
    document.getElementById("modal-close-secondary").addEventListener("click", closeModal);

    document.getElementById("modal-goto-roadmap").addEventListener("click", () => {
      closeModal();
      const target = document.getElementById("roadmap");
      if (target) target.scrollIntoView({ behavior: "smooth" });
    });

    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) closeModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modalBackdrop.hidden) {
        closeModal();
      }
    });
  }

  // Первичный рендер
  bindEvents();
  renderHeroKpis();
  renderFlowChart();
  renderFunnel();
  renderCalculator();
})();

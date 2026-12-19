(function () {
  "use strict";

  const DATA = window.APP_DATA;
  const stageFrame = document.getElementById("stage-frame");
  const stageBg = document.getElementById("stage-bg");
  const appRoot = document.getElementById("app");
  const modalRoot = document.getElementById("modal-root");
  const soundToggleBtn = document.getElementById("sound-toggle-btn");
  const soundToggleLabel = document.getElementById("sound-toggle-label");

  // 배경 그림 초기 설정 (상대 경로)
  if (stageBg && DATA.background && DATA.background.image) {
    stageBg.style.backgroundImage = `url("${DATA.background.image}")`;
  }

  // 모든 상태는 브라우저 메모리에만 유지합니다. (저장·전송 없음)
  const state = {
    screen: "start", // start | binder | value | reveal | certificate | stickers | comics | missions
    activeValueId: null,
    activeStep: "description", // comic | description | mission | promise
    comicCutIndex: 0,
    comicsActiveId: null,
    missionsActiveId: null,
    collected: new Set(),
    checkedPromises: {},
    missionSelection: {},
    missionOrderState: {},
    missionState: {},
    packOpened: false,
    studentName: "",
    signatureDataUrl: "",
    hasSignatureStroke: false,
    certStatus: { text: "", kind: "" },
    stickerStatus: { text: "", kind: "" },
    soundEnabled: true,
    modal: null, // null | { type: 'card', valueId } | { type: 'resetConfirm' }
  };

  const COMIC_CUT_DURATION_MS = 6000;
  let comicTimerId = null;
  let comicAudio = null;
  let comicAudioToken = 0;

  function stopComicAudio() {
    comicAudioToken += 1;
    if (comicAudio) {
      const prev = comicAudio;
      comicAudio = null;
      prev.onloadedmetadata = null;
      prev.onended = null;
      prev.onerror = null;
      try {
        prev.pause();
        prev.currentTime = 0;
      } catch (_err) {
        // 재생 정지 중 예외는 무시
      }
    }
  }

  function clearComicTimer() {
    if (comicTimerId !== null) {
      clearTimeout(comicTimerId);
      comicTimerId = null;
    }
    stopComicAudio();
  }

  function updateSoundToggleUI() {
    if (!soundToggleBtn) return;
    const on = Boolean(state.soundEnabled);
    soundToggleBtn.classList.toggle("is-muted", !on);
    soundToggleBtn.setAttribute("aria-pressed", on ? "true" : "false");
    soundToggleBtn.setAttribute("aria-label", on ? "소리 켜짐, 누르면 소리 끄기" : "소리 꺼짐, 누르면 소리 켜기");
    if (soundToggleLabel) {
      soundToggleLabel.textContent = on ? "소리 켜짐" : "소리 꺼짐";
    }
  }

  // ── 유틸리티 ────────────────────────────────────────────
  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getValue(id) {
    return DATA.values.find((v) => v.id === id) || null;
  }

  function getCheckedSet(valueId) {
    if (!state.checkedPromises[valueId]) {
      state.checkedPromises[valueId] = new Set();
    }
    return state.checkedPromises[valueId];
  }

  function hasComic(value) {
    return Array.isArray(value.comicPanels) && value.comicPanels.length > 0;
  }

  function hasMission(value) {
    if (!value || !value.mission) return false;
    const m = value.mission;
    if (["order", "dismiss", "toggle", "mask", "drop"].includes(m.type)) {
      return Array.isArray(m.items) && m.items.length > 0;
    }
    return Array.isArray(m.choices) && m.choices.length > 0;
  }

  function getMissionState(value) {
    if (!value || !value.mission) return null;
    const m = value.mission;
    if (!state.missionState) {
      state.missionState = {};
    }
    if (!state.missionState[value.id]) {
      if (m.type === "order") {
        const ids = m.items.map((it) => it.id);
        let deck;
        if (Array.isArray(m.initialDeckOrder) && m.initialDeckOrder.length === ids.length) {
          deck = m.initialDeckOrder.filter((id) => ids.includes(id));
        } else {
          deck = ids.slice().reverse();
        }
        state.missionState[value.id] = {
          type: "order",
          deck,
          placed: [],
          wrongId: null,
          statusKind: "guide",
          feedbackText: "",
          solved: false,
        };
      } else if (m.type === "dismiss") {
        state.missionState[value.id] = {
          type: "dismiss",
          dismissed: new Set(),
          wrongId: null,
          statusKind: "guide",
          feedbackText: "",
          solved: false,
        };
      } else if (m.type === "toggle") {
        const toggles = {};
        m.items.forEach((it) => {
          toggles[it.id] = false;
        });
        state.missionState[value.id] = {
          type: "toggle",
          toggles,
          wrongId: null,
          statusKind: "guide",
          feedbackText: "",
          solved: false,
        };
      } else if (m.type === "mask") {
        state.missionState[value.id] = {
          type: "mask",
          masked: new Set(),
          wrongId: null,
          statusKind: "guide",
          feedbackText: "",
          solved: false,
        };
      } else if (m.type === "drop") {
        state.missionState[value.id] = {
          type: "drop",
          attached: new Set(),
          wrongId: null,
          statusKind: "guide",
          feedbackText: "",
          solved: false,
        };
      }
    }
    return state.missionState[value.id];
  }

  function getMissionOrderState(value) {
    return getMissionState(value);
  }

  function getAvailableSteps(value) {
    const steps = [];
    if (hasComic(value)) steps.push("comic");
    steps.push("description");
    if (hasMission(value)) steps.push("mission");
    steps.push("promise");
    return steps;
  }

  function getKoreanToday() {
    const now = new Date();
    return `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일`;
  }

  function getFileDateStamp() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}${m}${d}`;
  }

  function renderAiCredit(isAiGenerated, customText) {
    if (!isAiGenerated) return "";
    return `<p class="ai-credit">${escapeHtml(customText || DATA.aiCreditText)}</p>`;
  }

  function renderEmblem(sizeClass) {
    const emblem = DATA.emblem || { image: "", label: "교표 자리", isAiGenerated: false };
    const hasImgClass = emblem.image ? " has-emblem-img" : "";
    const cls = sizeClass ? `emblem-slot ${sizeClass}${hasImgClass}` : `emblem-slot${hasImgClass}`;
    if (emblem.image) {
      return `
        <div class="emblem-wrap">
          <div class="${cls}">
            <img src="${escapeHtml(emblem.image)}" alt="${escapeHtml(DATA.schoolName)} 교표" data-fallback-label="${escapeHtml(emblem.label)}" />
          </div>
          ${sizeClass ? "" : renderAiCredit(emblem.isAiGenerated)}
        </div>
      `;
    }
    return `<div class="${cls}">${escapeHtml(emblem.label || "교표 자리")}</div>`;
  }

  function renderBadgeSlot(value, opts) {
    const options = opts || {};
    const collected = Boolean(options.collected);
    const showCredit = options.showCredit !== false;
    const badge = value.badge || { image: "", label: `${value.name} 배지`, isAiGenerated: false };
    const hasImg = Boolean(badge.image);
    const grayClass = collected ? "" : "is-uncollected";
    const imgClass = hasImg ? "has-badge-img" : "";
    const colorStyle = collected && !hasImg
      ? `style="border-color:${escapeHtml(value.color)};border-style:solid;background:linear-gradient(145deg,#ffffff,${escapeHtml(value.colorSoft)});color:${escapeHtml(value.color)};"`
      : "";

    const inner = hasImg
      ? `<img src="${escapeHtml(badge.image)}" alt="${escapeHtml(badge.label)}" data-fallback-label="${escapeHtml(badge.label)}" />`
      : `<span>${escapeHtml(badge.label || value.name + " 배지")}</span>`;

    return `
      <div class="badge-media-wrap">
        <div class="badge-slot ${imgClass} ${grayClass}" ${colorStyle}>
          ${inner}
        </div>
        ${showCredit && hasImg ? renderAiCredit(badge.isAiGenerated, DATA.badgeCreditText) : ""}
      </div>
    `;
  }

  function renderCheckIcon() {
    return `<svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 10.5L8.2 14.2L15.5 6.5" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  }

  function attachImageFallbacks(container) {
    container.querySelectorAll("img[data-fallback-label]").forEach((img) => {
      img.addEventListener("error", () => {
        const label = img.getAttribute("data-fallback-label") || "그림 자리";
        const span = document.createElement("span");
        span.textContent = label;
        img.replaceWith(span);
      });
    });
  }

  // ── 공통 상단 바 (5칸 미니 슬롯) ────────────────────────
  function renderTopBar(mode) {
    const count = state.collected.size;
    const total = DATA.values.length;

    const slotsHtml = DATA.values
      .map((val) => {
        const isCollected = state.collected.has(val.id);
        const isActive = state.screen === "value" && state.activeValueId === val.id;
        const cls = [
          "mini-slot",
          isCollected ? "collected" : "uncollected",
          isActive ? "active" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return `
          <button
            type="button"
            class="${cls}"
            data-action="${isCollected ? "open-card-modal" : ""}"
            data-value-id="${escapeHtml(val.id)}"
            style="--slot-color:${escapeHtml(val.color)};--slot-soft:${escapeHtml(val.colorSoft)};--slot-border:${escapeHtml(val.borderPrism)};--slot-glow:${escapeHtml(val.glow)};"
            title="${escapeHtml(val.name)} ${isCollected ? "카드 크게 보기" : "(미획득)"}"
            aria-label="${escapeHtml(val.name)} ${isCollected ? "획득 완료, 클릭하여 크게 보기" : "미획득"}"
            ${isCollected ? "" : "disabled"}
          >${escapeHtml(val.name)}</button>
        `;
      })
      .join("");

    const rightButton =
      mode === "binder"
        ? `<button type="button" class="btn btn-glass" data-action="go-start">처음으로</button>`
        : `<button type="button" class="btn btn-glass" data-action="go-binder">바인더</button>`;

    return `
      <header class="top-bar glass-panel">
        <div class="top-bar-brand">
          ${renderEmblem("small")}
          <span class="top-bar-title">${escapeHtml(DATA.appTitle)}</span>
          <span class="top-bar-school">${escapeHtml(DATA.schoolName)}</span>
        </div>

        <nav class="mini-slots" aria-label="핵심 가치 배지 슬롯">
          ${slotsHtml}
        </nav>

        <div class="top-bar-right">
          <span class="progress-readout tabular-nums">모은 카드 ${count} / ${total}</span>
          ${rightButton}
        </div>
      </header>
    `;
  }

  // ── 1. 시작 화면 ────────────────────────────────────────
  function renderStartScreen() {
    const previewCards = DATA.values
      .map(
        (val) => `
          <div class="preview-card">
            <span class="preview-card-index tabular-nums">${escapeHtml(val.cardTag)}</span>
            ${renderBadgeSlot(val, { collected: false, showCredit: true })}
            <span class="preview-card-name">${escapeHtml(val.name)}</span>
          </div>
        `
      )
      .join("");

    const bgCredit =
      DATA.background && DATA.background.creditText
        ? `<p class="start-bg-credit">${escapeHtml(DATA.background.creditText)}</p>`
        : "";

    const sourcePrefix = "서울특별시교육청";
    const sourceLineHtml =
      DATA.officeLogo && DATA.sourceLine.startsWith(sourcePrefix)
        ? `<span class="start-source-logo-badge"><img class="start-source-logo" src="${escapeHtml(DATA.officeLogo)}" alt="서울특별시교육청" data-fallback-label="서울특별시교육청" /></span><span>${escapeHtml(DATA.sourceLine.slice(sourcePrefix.length).trimStart())}</span>`
        : escapeHtml(DATA.sourceLine);

    appRoot.innerHTML = `
      <section class="screen start-screen" aria-label="시작 화면">
        <div class="start-source-line">${sourceLineHtml}</div>

        <div class="start-title-plate">
          <div class="start-school-lockup">
            ${renderEmblem("")}
            <span class="start-school-name">${escapeHtml(DATA.schoolName)}</span>
          </div>
          <h1 class="display-title start-title">${escapeHtml(DATA.appTitle)}</h1>
          <p class="start-subtitle">${escapeHtml(DATA.subtitle)}</p>
        </div>

        <div class="start-preview-row" aria-label="모아야 할 5대 핵심 가치 카드">
          ${previewCards}
        </div>

        <div class="start-cta-plate">
          <div class="start-cta-actions">
            <button type="button" class="btn btn-primary btn-lg" data-action="go-binder">
              시작하기
            </button>
            <button type="button" class="btn btn-glass btn-lg" data-action="go-comics">
              만화 모아보기
            </button>
            <button type="button" class="btn btn-glass btn-lg" data-action="go-missions">
              미션 모아보기
            </button>
            <button type="button" class="btn btn-glass btn-lg" data-action="go-stickers">
              스티커 인쇄
            </button>
          </div>
          <p class="privacy-line">${escapeHtml(DATA.privacyNotice)}</p>
        </div>

        ${bgCredit}
      </section>
    `;

    attachImageFallbacks(appRoot);
  }

  // ── 2. 카드 바인더 허브 화면 ────────────────────────────
  function renderBinderScreen() {
    const allCollected = state.collected.size === DATA.values.length;

    const cardsHtml = DATA.values
      .map((val) => {
        const isCollected = state.collected.has(val.id);
        const stateText = isCollected ? "획득 완료" : "미획득";
        const ctaText = isCollected ? "크게 보기" : "시작하기";
        const action = isCollected ? "open-card-modal" : "start-value";

        return `
          <button
            type="button"
            class="binder-card ${isCollected ? "collected" : ""}"
            data-action="${action}"
            data-value-id="${escapeHtml(val.id)}"
            style="--card-color:${escapeHtml(val.color)};--card-soft:${escapeHtml(val.colorSoft)};--card-border:${escapeHtml(val.borderPrism)};--card-glow:${escapeHtml(val.glow)};"
            aria-label="${escapeHtml(val.name)} 카드 ${stateText}, ${ctaText}"
          >
            <span class="binder-card-meta tabular-nums">${escapeHtml(val.cardTag)} · ${stateText}</span>
            ${renderBadgeSlot(val, { collected: isCollected, showCredit: true })}
            <div class="binder-card-title">${escapeHtml(val.name)}</div>
            <span class="binder-card-cta">${ctaText}</span>
          </button>
        `;
      })
      .join("");

    const footerHint = allCollected
      ? "축하해요! 홀로그램 카드 5장을 모두 모았어요. 이제 다짐서를 만들어 보아요."
      : `포켓 속 카드를 눌러 약속을 확인하면 배지를 얻을 수 있어요. (${state.collected.size} / ${DATA.values.length}장 모음)`;

    appRoot.innerHTML = `
      <section class="screen binder-screen" aria-label="카드 바인더 화면">
        ${renderTopBar("binder")}

        <div class="binder-header-plate">
          <div>
            <h1 class="display-title binder-heading">내 홀로그램 카드 바인더</h1>
            <p class="binder-sub">5대 핵심 가치 카드를 하나씩 모아 모든 포켓을 채워 보세요.</p>
          </div>
          <span class="progress-readout tabular-nums">전체 ${DATA.values.length}장 중 ${state.collected.size}장</span>
        </div>

        <div class="binder-grid">
          ${cardsHtml}
        </div>

        <div class="binder-footer-plate">
          <p class="binder-hint">${escapeHtml(footerHint)}</p>
          <button
            type="button"
            class="btn btn-primary btn-lg"
            data-action="go-certificate"
            ${allCollected ? "" : "disabled"}
          >
            다짐서 만들기
          </button>
        </div>
      </section>
    `;

    attachImageFallbacks(appRoot);
  }

  // ── 3~6. 가치별 학습 흐름 화면 ──────────────────────────
  function renderStepTrack(value) {
    const allSteps = [
      { key: "comic", label: "만화", available: hasComic(value) },
      { key: "description", label: "설명", available: true },
      { key: "mission", label: "미션", available: hasMission(value) },
      { key: "promise", label: "약속", available: true },
    ];
    const availableSteps = getAvailableSteps(value);
    const currentIdx = availableSteps.indexOf(state.activeStep);

    return `
      <div class="step-track" aria-label="진행 단계">
        ${allSteps
          .map((step, idx) => {
            const availIdx = availableSteps.indexOf(step.key);
            const cls = [
              "step-item",
              !step.available ? "skipped" : "",
              step.key === state.activeStep ? "current" : "",
              step.available && availIdx > -1 && availIdx < currentIdx ? "done" : "",
            ]
              .filter(Boolean)
              .join(" ");
            const text = step.available ? step.label : `${step.label}(비어 있음)`;
            const sep = idx < allSteps.length - 1 ? `<span class="step-sep" aria-hidden="true">›</span>` : "";
            return `<span class="${cls}">${escapeHtml(text)}</span>${sep}`;
          })
          .join("")}
      </div>
    `;
  }

  function triggerShake(selector) {
    if (!appRoot) return;
    const el = appRoot.querySelector(selector);
    if (el) {
      el.classList.remove("is-shaking");
      void el.offsetWidth;
      el.classList.add("is-shaking");
    }
  }

  function attachStickerLogic(valueId, itemId) {
    const value = getValue(valueId);
    if (!value || !value.mission || value.mission.type !== "drop" || !itemId) return;
    const m = value.mission;
    const ms = getMissionState(value);
    if (!ms || ms.solved || ms.attached.has(itemId)) return;

    const item = m.items.find((it) => it.id === itemId);
    if (!item) return;

    if (item.isAccurate) {
      ms.attached.add(itemId);
      ms.wrongId = null;
      const allAccurate = m.items.filter((it) => it.isAccurate);
      const remaining = allAccurate.filter((it) => !ms.attached.has(it.id)).length;
      if (remaining === 0) {
        ms.solved = true;
        ms.statusKind = "done";
        ms.feedbackText = m.learned;
      } else {
        ms.statusKind = "step";
        ms.feedbackText = `정확한 출처 딱지를 붙였어요! (남은 출처 딱지: ${remaining}개)`;
      }
      render();
    } else {
      ms.wrongId = itemId;
      ms.statusKind = "hint";
      ms.feedbackText = m.hint;
      render();
      triggerShake(`.mo-sticker-btn[data-item-id="${itemId}"]`);
    }
  }

  function setupMissionDragAndDrop(container) {
    if (!container) return;
    const stickers = container.querySelectorAll(".mo-sticker-btn[draggable='true']");
    stickers.forEach((btn) => {
      btn.ondragstart = (ev) => {
        const itemId = btn.dataset.itemId;
        const valId = btn.dataset.valueId;
        if (ev.dataTransfer && itemId) {
          ev.dataTransfer.setData("text/plain", `${valId}::${itemId}`);
          ev.dataTransfer.effectAllowed = "move";
        }
      };
    });

    const dropzones = container.querySelectorAll(".mo-slide-dropzone");
    dropzones.forEach((dz) => {
      dz.ondragover = (ev) => {
        ev.preventDefault();
        if (ev.dataTransfer) {
          ev.dataTransfer.dropEffect = "move";
        }
        dz.classList.add("is-dragover");
      };
      dz.ondragleave = () => {
        dz.classList.remove("is-dragover");
      };
      dz.ondrop = (ev) => {
        ev.preventDefault();
        dz.classList.remove("is-dragover");
        if (!ev.dataTransfer) return;
        const raw = ev.dataTransfer.getData("text/plain");
        if (!raw) return;
        const [valId, itemId] = raw.split("::");
        const targetValId = valId || dz.dataset.valueId;
        if (targetValId && itemId) {
          attachStickerLogic(targetValId, itemId);
        }
      };
    });
  }

  function renderMissionMarkup(value, isViewerMode) {
    const m = value.mission;
    if (!m) return "";
    const ms = getMissionState(value);
    if (!ms) return "";

    let deviceContentHtml = "";
    let progressBadgeText = "";

    if (m.type === "order") {
      const total = m.items.length;
      const nextNum = ms.placed.length + 1;
      const itemMap = {};
      m.items.forEach((it) => {
        itemMap[it.id] = it;
      });

      progressBadgeText = `순서 맞히기 ${ms.placed.length} / ${total}`;

      const slotsHtml = m.items
        .map((_, idx) => {
          const slotNum = idx + 1;
          const placedId = ms.placed[idx];
          const placedItem = placedId ? itemMap[placedId] : null;
          const isTarget = !ms.solved && idx === ms.placed.length;
          const cls = [
            "mo-slot",
            placedItem ? "is-filled" : "",
            isTarget ? "is-target" : "",
          ]
            .filter(Boolean)
            .join(" ");
          const arrow =
            idx < total - 1
              ? `<span class="mo-slot-arrow" aria-hidden="true">›</span>`
              : "";
          return `
            <div class="${cls}" aria-label="${slotNum}단계 ${placedItem ? escapeHtml(placedItem.text) : isTarget ? "지금 고를 칸" : "빈 칸"}">
              <span class="mo-slot-num tabular-nums">${slotNum}단계</span>
              <span class="mo-slot-body">${
                placedItem
                  ? `<span class="mo-slot-emoji" aria-hidden="true">${placedItem.emoji}</span><span class="mo-slot-text-snippet">${escapeHtml(placedItem.text)}</span>`
                  : isTarget
                  ? `<span class="mo-slot-pick">👇 여기에</span>`
                  : `<span class="mo-slot-empty">·</span>`
              }</span>
            </div>
            ${arrow}
          `;
        })
        .join("");

      const cardsHtml = ms.deck
        .map((id) => {
          const item = itemMap[id];
          if (!item) return "";
          const placedIdx = ms.placed.indexOf(id);
          const isPlaced = placedIdx > -1;
          const isWrong = ms.wrongId === id;
          const cls = [
            "mo-card-btn",
            isPlaced ? "is-placed" : "",
            isWrong ? "is-wrong" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return `
            <button
              type="button"
              class="${cls}"
              data-action="pick-mission-order"
              data-value-id="${escapeHtml(value.id)}"
              data-item-id="${escapeHtml(id)}"
              ${isPlaced || ms.solved ? "disabled" : ""}
              aria-pressed="${isPlaced ? "true" : "false"}"
              aria-invalid="${isWrong ? "true" : "false"}"
            >
              <span class="mo-card-emoji" aria-hidden="true">${item.emoji}</span>
              <span class="mo-card-text">${escapeHtml(item.text)}</span>
              ${isPlaced ? `<span class="mo-card-badge tabular-nums">${placedIdx + 1}단계 완료 ✓</span>` : ""}
            </button>
          `;
        })
        .join("");

      deviceContentHtml = `
        <div class="mo-order-body">
          <div class="mo-slots-label">📌 탐구 순서 트랙</div>
          <div class="mo-slots" aria-label="순서 칸">${slotsHtml}</div>
          <div class="mo-cards-label">👇 알맞은 순서대로 카드를 눌러 보세요</div>
          <div class="mo-cards">${cardsHtml}</div>
        </div>
      `;
    } else if (m.type === "dismiss") {
      const dismissibleItems = m.items.filter((it) => it.shouldDismiss);
      const totalToDismiss = dismissibleItems.length;
      const dismissedCount = Array.from(ms.dismissed).filter((id) =>
        dismissibleItems.some((it) => it.id === id)
      ).length;

      progressBadgeText = `닫은 알림 ${dismissedCount} / ${totalToDismiss}`;

      const notifsHtml = m.items
        .map((it) => {
          const isDismissed = ms.dismissed.has(it.id);
          const isWrong = ms.wrongId === it.id;
          const cls = [
            "mo-notif-item",
            isDismissed ? "is-dismissed" : "",
            isWrong ? "is-wrong is-shaking" : "",
            !it.shouldDismiss ? "is-study" : "is-distraction",
          ]
            .filter(Boolean)
            .join(" ");

          return `
            <div class="${cls}" data-item-id="${escapeHtml(it.id)}">
              <div class="mo-notif-icon-wrap" aria-hidden="true">
                <span class="mo-notif-emoji">${it.emoji}</span>
              </div>
              <div class="mo-notif-content">
                <div class="mo-notif-meta">
                  <span class="mo-notif-app">${escapeHtml(it.app)}</span>
                  <span class="mo-notif-time">${!it.shouldDismiss ? "수업 중 유지" : "방금 전"}</span>
                </div>
                <div class="mo-notif-text">${escapeHtml(it.text)}</div>
              </div>
              <div class="mo-notif-action">
                ${
                  isDismissed
                    ? `<span class="mo-notif-badge-done">✓ 닫음 완료</span>`
                    : `<button
                        type="button"
                        class="mo-notif-dismiss-btn"
                        data-action="dismiss-mission-item"
                        data-value-id="${escapeHtml(value.id)}"
                        data-item-id="${escapeHtml(it.id)}"
                        ${ms.solved ? "disabled" : ""}
                        aria-label="${escapeHtml(it.app)} 알림 닫기"
                      >
                        <span aria-hidden="true">✕</span> 닫기
                      </button>`
                }
              </div>
            </div>
          `;
        })
        .join("");

      deviceContentHtml = `
        <div class="mo-dismiss-body">
          <div class="mo-notif-tray-head">
            <span class="mo-notif-tray-title">📱 디벗 알림 센터 (수학 4학년 '분수' 시간)</span>
            <span class="mo-notif-tray-sub">수업 목표와 무관한 알림만 닫아주세요</span>
          </div>
          <div class="mo-notif-list">${notifsHtml}</div>
        </div>
      `;
    } else if (m.type === "toggle") {
      const goodItems = m.items.filter((it) => it.shouldBeOn);
      const turnedOnGoodCount = goodItems.filter((it) => ms.toggles[it.id]).length;
      progressBadgeText = `배려 설정 ${turnedOnGoodCount} / ${goodItems.length}`;

      const toggleRowsHtml = m.items
        .map((it) => {
          const isOn = Boolean(ms.toggles[it.id]);
          const isWrong = ms.wrongId === it.id;
          const cls = [
            "mo-toggle-row",
            isOn ? "is-active" : "",
            isWrong ? "is-wrong is-shaking" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return `
            <div class="${cls}">
              <div class="mo-toggle-icon" aria-hidden="true">${it.emoji}</div>
              <div class="mo-toggle-text-wrap">
                <span class="mo-toggle-name">${escapeHtml(it.name)}</span>
                <span class="mo-toggle-desc">${escapeHtml(it.desc)}</span>
              </div>
              <div class="mo-toggle-control">
                <button
                  type="button"
                  class="mo-switch-btn ${isOn ? "is-on" : ""}"
                  data-action="toggle-mission-item"
                  data-value-id="${escapeHtml(value.id)}"
                  data-item-id="${escapeHtml(it.id)}"
                  ${ms.solved ? "disabled" : ""}
                  role="switch"
                  aria-checked="${isOn ? "true" : "false"}"
                  aria-label="${escapeHtml(it.name)} ${isOn ? "켜짐" : "꺼짐"}"
                >
                  <span class="mo-switch-track">
                    <span class="mo-switch-thumb"></span>
                  </span>
                  <span class="mo-switch-label">${isOn ? "ON" : "OFF"}</span>
                </button>
              </div>
            </div>
          `;
        })
        .join("");

      deviceContentHtml = `
        <div class="mo-toggle-body">
          <div class="mo-toggle-menu-head">
            <span class="mo-toggle-menu-title">👥 모둠 읽기 접근성 설정 목록</span>
            <span class="mo-toggle-menu-sub">짝과 함께 배울 수 있도록 필요한 설정만 켜주세요</span>
          </div>
          <div class="mo-toggle-list">${toggleRowsHtml}</div>
        </div>
      `;
    } else if (m.type === "mask") {
      const sensitiveItems = m.items.filter((it) => it.shouldMask);
      const maskedCount = Array.from(ms.masked).filter((id) =>
        sensitiveItems.some((it) => it.id === id)
      ).length;
      progressBadgeText = `가린 개인정보 ${maskedCount} / ${sensitiveItems.length}`;

      const tagsHtml = m.items
        .map((it) => {
          const isMasked = ms.masked.has(it.id);
          const isWrong = ms.wrongId === it.id;
          const cls = [
            "mo-photo-tag",
            isMasked ? "is-masked" : "",
            isWrong ? "is-wrong is-shaking" : "",
            it.shouldMask ? "is-sensitive" : "is-safe",
          ]
            .filter(Boolean)
            .join(" ");

          return `
            <div class="${cls}" data-item-id="${escapeHtml(it.id)}">
              <div class="mo-tag-icon" aria-hidden="true">${it.emoji}</div>
              <div class="mo-tag-content">
                <span class="mo-tag-category">${escapeHtml(it.category)}</span>
                <span class="mo-tag-title">${escapeHtml(it.text)}</span>
              </div>
              <div class="mo-tag-action">
                ${
                  isMasked
                    ? `<span class="mo-shield-badge">🛡️ 가림 완료</span>`
                    : `<button
                        type="button"
                        class="mo-mask-btn"
                        data-action="mask-mission-item"
                        data-value-id="${escapeHtml(value.id)}"
                        data-item-id="${escapeHtml(it.id)}"
                        ${ms.solved ? "disabled" : ""}
                        aria-label="${escapeHtml(it.text)} 가리기"
                      >
                        👉 가리기
                      </button>`
                }
              </div>
            </div>
          `;
        })
        .join("");

      deviceContentHtml = `
        <div class="mo-mask-body">
          <div class="mo-photo-preview-card">
            <div class="mo-photo-bar">
              <span class="mo-photo-name">📷 2026_현장체험_종이로봇모둠작품.jpg</span>
              <span class="mo-photo-sub">게시판 등록 전 개인정보 검사 중</span>
            </div>
            <div class="mo-photo-tags-grid">${tagsHtml}</div>
          </div>
        </div>
      `;
    } else if (m.type === "drop") {
      const accurateItems = m.items.filter((it) => it.isAccurate);
      const attachedCount = Array.from(ms.attached).filter((id) =>
        accurateItems.some((it) => it.id === id)
      ).length;
      progressBadgeText = `붙인 출처 딱지 ${attachedCount} / ${accurateItems.length}`;

      const attachedHtml = Array.from(ms.attached)
        .map((id) => {
          const item = m.items.find((it) => it.id === id);
          if (!item) return "";
          return `
            <span class="mo-slide-attached-chip">
              <span class="mo-chip-emoji">${item.emoji}</span>
              <span class="mo-chip-text">${escapeHtml(item.text)}</span>
              <span class="mo-chip-check">✓</span>
            </span>
          `;
        })
        .join("");

      const stickersHtml = m.items
        .map((it) => {
          const isAttached = ms.attached.has(it.id);
          const isWrong = ms.wrongId === it.id;
          const cls = [
            "mo-sticker-btn",
            isAttached ? "is-attached" : "",
            isWrong ? "is-wrong" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return `
            <button
              type="button"
              class="${cls}"
              draggable="${isAttached || ms.solved ? "false" : "true"}"
              data-action="attach-mission-sticker"
              data-value-id="${escapeHtml(value.id)}"
              data-item-id="${escapeHtml(it.id)}"
              ${isAttached || ms.solved ? "disabled" : ""}
              aria-pressed="${isAttached ? "true" : "false"}"
              aria-invalid="${isWrong ? "true" : "false"}"
            >
              <span class="mo-sticker-pin">📌</span>
              <span class="mo-sticker-emoji">${it.emoji}</span>
              <span class="mo-sticker-text">${escapeHtml(item.text)}</span>
              ${isAttached ? `<span class="mo-sticker-badge">부착 완료 ✓</span>` : ""}
            </button>
          `;
        })
        .join("");

      deviceContentHtml = `
        <div class="mo-drop-body">
          <div class="mo-slide-card">
            <div class="mo-slide-header">
              <span class="mo-slide-tag">슬라이드 1 / 1</span>
              <h3 class="mo-slide-title">${escapeHtml(m.slideSubject || "우리 고장의 문화유산 탐구")}</h3>
            </div>
            <p class="mo-slide-text">${escapeHtml(m.slideSnippet || "풍납동 토성과 백제 유물을 박물관 누리집 및 교과서를 참고하여 모둠원과 조사하였습니다.")}</p>
            <div class="mo-slide-dropzone ${ms.attached.size > 0 ? "has-items" : ""}" data-dropzone="slide" data-value-id="${escapeHtml(value.id)}" aria-label="출처 딱지 부착 칸">
              <div class="mo-dropzone-header">
                <span class="mo-dropzone-title">📌 [출처·도움받은 곳]</span>
                <span class="mo-dropzone-prompt">정확한 딱지를 여기에 끌어놓거나 아래에서 눌러서 붙이세요</span>
              </div>
              <div class="mo-dropzone-chips">
                ${attachedHtml || `<span class="mo-dropzone-empty">아직 붙인 출처 딱지가 없어요</span>`}
              </div>
            </div>
          </div>

          <div class="mo-sticker-tray">
            <div class="mo-sticker-tray-label">🏷️ 출처 딱지함 (정직하고 구체적인 출처만 붙여보세요)</div>
            <div class="mo-sticker-list">${stickersHtml}</div>
          </div>
        </div>
      `;
    }

    // 결과 알림창 (Result Box)
    let resultHtml = "";
    if (ms.solved) {
      resultHtml = `
        <div class="mo-result is-done" role="status" aria-live="polite">
          <div class="mo-result-copy">
            <span class="mo-result-title">🎉 ${escapeHtml(m.completeTitle || "미션 완료!")}</span>
            <span class="mo-result-text">${escapeHtml(m.learned)}</span>
          </div>
          ${
            isViewerMode
              ? `<button type="button" class="btn btn-primary mo-next-btn" data-action="close-mission-viewer">목록으로 돌아가기 ›</button>`
              : `<button type="button" class="btn btn-primary mo-next-btn" data-action="next-step">${escapeHtml(m.nextButtonLabel || "약속 보러 가기 ›")}</button>`
          }
        </div>
      `;
    } else if (ms.statusKind === "hint") {
      resultHtml = `
        <div class="mo-result is-hint" role="alert" aria-live="assertive">
          <span class="mo-result-text">💡 ${escapeHtml(ms.feedbackText || m.hint)}</span>
        </div>
      `;
    } else if (ms.statusKind === "step") {
      resultHtml = `
        <div class="mo-result is-step" role="status" aria-live="polite">
          <span class="mo-result-text">✅ ${escapeHtml(ms.feedbackText)}</span>
        </div>
      `;
    } else {
      let guidePrompt = "👆 디벗 화면에서 알맞은 조작을 직접 해 보세요!";
      if (m.type === "order") guidePrompt = `👆 지금 <strong>${ms.placed.length + 1}단계</strong>로 할 카드를 눌러 보세요!`;
      else if (m.type === "dismiss") guidePrompt = "👆 수학 공부와 상관없는 방해 알림만 <strong>✕ 닫기</strong>를 눌러 닫아요!";
      else if (m.type === "toggle") guidePrompt = "👆 모둠 친구 모두에게 도움이 되는 배려 설정만 <strong>ON</strong>으로 켜요!";
      else if (m.type === "mask") guidePrompt = "👆 이름, 비밀번호, 집 위치 등 <strong>개인정보</strong> 부분만 눌러 가려요!";
      else if (m.type === "drop") guidePrompt = "👆 출처 딱지를 <strong>눌러서 붙이거나</strong> 슬라이드로 <strong>끌어다 놓으세요</strong>!";

      resultHtml = `
        <div class="mo-result is-guide" role="status" aria-live="polite">
          <span class="mo-result-text">${guidePrompt}</span>
        </div>
      `;
    }

    return `
      <div class="mo-layout" style="--value-color:${escapeHtml(value.color)};--value-glow:${escapeHtml(value.glow)};--value-soft:${escapeHtml(value.colorSoft)};">
        <div class="mo-head">
          <span class="mo-tag">${escapeHtml(m.label || "미션")}</span>
          <h2 class="mo-title">${escapeHtml(m.title)}</h2>
        </div>

        <div class="mo-intro">
          <div class="mo-situation-pill">
            <span class="mo-situation-dot">📍</span>
            <span class="mo-situation-text">${escapeHtml(m.situation)}</span>
          </div>
          <div class="mo-instruction-box">
            <span class="mo-instruction-tag">지시</span>
            <p class="mo-instruction">${escapeHtml(m.instruction)}</p>
          </div>
        </div>

        <div class="mo-device" aria-label="${escapeHtml(m.deviceTitle || "디벗 화면")}">
          <div class="mo-device-bar">
            <div class="mo-device-dots" aria-hidden="true"><span></span><span></span><span></span></div>
            <span class="mo-device-title">${escapeHtml(m.deviceTitle || "디벗 화면")}</span>
            <span class="mo-device-progress tabular-nums">${escapeHtml(progressBadgeText)}</span>
          </div>
          <div class="mo-device-content-scroll">
            ${deviceContentHtml}
          </div>
        </div>

        ${resultHtml}
      </div>
    `;
  }

  function renderValueScreen() {
    const value = getValue(state.activeValueId);
    if (!value) {
      state.screen = "binder";
      render();
      return;
    }

    const steps = getAvailableSteps(value);
    if (!steps.includes(state.activeStep)) {
      state.activeStep = steps[0];
    }

    const stepIndex = steps.indexOf(state.activeStep);
    const isCollected = state.collected.has(value.id);
    const checkedSet = getCheckedSet(value.id);

    let bodyHtml = "";
    let footerHint = "";
    let prevLabel = stepIndex === 0 ? "바인더로" : "이전 단계";
    let nextLabel = "다음 단계";
    let nextAction = "next-step";
    let nextDisabled = false;

    if (state.activeStep === "comic") {
      const panels = value.comicPanels.slice(0, 4);
      const cutIdx = Math.max(0, Math.min(state.comicCutIndex, panels.length - 1));
      const panel = panels[cutIdx];
      const dialogueText = panel.dialogue || panel.caption || "";
      const posClass = panel.bubblePos ? `pos-${panel.bubblePos}` : "pos-top-right";
      const tailClass = panel.tailDir ? `tail-${panel.tailDir}` : "tail-down-left";
      const hasAiPanel = panels.some((p) => (p.image && p.isAiGenerated) || (p.audio && p.isAudioAiGenerated));
      const creditText = DATA.comicCreditText || DATA.aiCreditText;

      bodyHtml = `
        <div class="comic-player">
          <div class="comic-stage-wrap">
            <div class="comic-stage-frame" style="--value-color:${escapeHtml(value.color)};--value-glow:${escapeHtml(value.glow)};">
              <img
                id="comic-active-img"
                class="comic-single-img"
                src="${escapeHtml(panel.image)}"
                alt="${escapeHtml(value.name)} 만화 장면"
                data-fallback-label="만화 그림 자리"
              />
              ${
                dialogueText
                  ? `<div id="comic-bubble" class="comic-bubble ${escapeHtml(posClass)} ${escapeHtml(tailClass)}">${escapeHtml(dialogueText)}</div>`
                  : `<div id="comic-bubble" class="comic-bubble" style="display:none;"></div>`
              }
            </div>
            ${hasAiPanel ? `<p class="ai-credit comic-ai-credit">${escapeHtml(creditText)}</p>` : ""}
            <div class="comic-progress-track" aria-hidden="true">
              <div id="comic-progress-fill" class="comic-progress-fill"></div>
            </div>
          </div>
        </div>
      `;
      footerHint = "만화가 끝나면 핵심 가치 설명으로 자동으로 넘어가요.";
      nextLabel = "자동 진행 중";
      nextDisabled = true;
    } else if (state.activeStep === "description") {
      bodyHtml = `
        <div class="description-layout">
          <div class="description-badge-col">
            ${renderBadgeSlot(value, { collected: isCollected, showCredit: true })}
            <span class="badge-state-text">${escapeHtml(value.name)} · ${isCollected ? "획득 완료" : "미획득"}</span>
          </div>
          <div class="description-text-col">
            <span class="description-label">핵심 가치 설명</span>
            <p class="description-body">${escapeHtml(value.description)}</p>
            ${
              value.descriptionSource
                ? `<p class="source-citation">${escapeHtml(value.descriptionSource)}</p>`
                : ""
            }
          </div>
        </div>
      `;
      footerHint = hasMission(value)
        ? "설명을 확인한 뒤 상황 미션으로 넘어가세요."
        : "설명을 확인한 뒤 약속 체크로 넘어가세요.";
      nextLabel = hasMission(value) ? "미션 보기" : "약속 체크하기";
    } else if (state.activeStep === "mission") {
      const ms = getMissionState(value);
      bodyHtml = renderMissionMarkup(value, false);
      footerHint = ms && ms.solved
        ? "미션을 완료했어요! 위 [약속 보러 가기] 버튼을 눌러 주세요."
        : "미션을 끝내면 약속 단계로 넘어갈 수 있어요.";
      nextLabel = (value.mission && value.mission.nextButtonLabel) || "약속 보러 가기";
      nextDisabled = !ms || !ms.solved;
    } else if (state.activeStep === "promise") {
      const promisesHtml = value.promises
        .map((p, idx) => {
          const isChecked = checkedSet.has(idx);
          return `
            <button
              type="button"
              class="promise-item ${isChecked ? "checked" : ""}"
              data-action="toggle-promise"
              data-promise-idx="${idx}"
              aria-pressed="${isChecked ? "true" : "false"}"
            >
              <span class="promise-checkbox" aria-hidden="true">
                ${isChecked ? renderCheckIcon() : ""}
              </span>
              <span class="promise-text-wrap">
                <span class="promise-num tabular-nums">약속 ${idx + 1}</span>
                <span class="promise-text">${escapeHtml(p.text)}</span>
                ${p.source ? `<span class="promise-source">${escapeHtml(p.source)}</span>` : ""}
              </span>
            </button>
          `;
        })
        .join("");

      const checkedCount = checkedSet.size;
      const totalCount = value.promises.length;
      const allChecked = checkedCount === totalCount;

      bodyHtml = `
        <div class="promise-layout">
          <div class="promise-guide-row">
            <p class="promise-guide">${escapeHtml(value.name)} 약속 ${totalCount}가지를 모두 눌러 확인해 주세요.</p>
            <span class="promise-count tabular-nums">${checkedCount} / ${totalCount} 확인</span>
          </div>
          <div class="promise-list">${promisesHtml}</div>
        </div>
      `;

      footerHint = allChecked
        ? "모든 약속을 확인했어요! 이제 카드를 뒤집어 배지를 받아요."
        : `아직 확인하지 않은 약속이 ${totalCount - checkedCount}개 있어요.`;
      nextLabel = "카드 뒤집기";
      nextAction = "go-reveal";
      nextDisabled = !allChecked;
    }

    appRoot.innerHTML = `
      <section class="screen" aria-label="${escapeHtml(value.name)} 단계">
        ${renderTopBar("value")}

        <div
          class="flow-shell glass-panel"
          style="--value-color:${escapeHtml(value.color)};--value-soft:${escapeHtml(value.colorSoft)};--value-glow:${escapeHtml(value.glow)};"
        >
          <div class="flow-header">
            <div class="flow-title-group">
              <span class="flow-kicker tabular-nums">${escapeHtml(value.cardTag)}</span>
              <h1 class="display-title flow-value-title">${escapeHtml(value.name)}</h1>
            </div>
            ${renderStepTrack(value)}
          </div>

          <div class="flow-content">
            ${bodyHtml}
          </div>

          <div class="flow-footer">
            <button type="button" class="btn btn-glass" data-action="prev-step">${prevLabel}</button>
            <span class="flow-footer-hint">${escapeHtml(footerHint)}</span>
            ${
              state.activeStep === "mission"
                ? `<span class="flow-footer-spacer" aria-hidden="true"></span>`
                : `<button
                    type="button"
                    class="btn btn-primary"
                    data-action="${nextAction}"
                    ${nextDisabled ? "disabled" : ""}
                  >${nextLabel}</button>`
            }
          </div>
        </div>
      </section>
    `;

    attachImageFallbacks(appRoot);
    if (state.activeStep === "mission") {
      setupMissionDragAndDrop(appRoot);
    }
  }

  // ── 7. 배지 획득 연출 (카드 팩 개봉 → 뒤집기 + 무지개 광택) ──
  function buildSparkles() {
    const colors = ["#60a5fa", "#5eead4", "#c4b5fd", "#f9a8d4", "#fde047", "#ffffff"];
    const dots = [];
    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * 2 * i) / 18 + (i % 2 === 0 ? 0.08 : -0.08);
      const dist = 120 + (i % 3) * 58;
      const x = Math.round(Math.cos(angle) * dist);
      const y = Math.round(Math.sin(angle) * dist);
      const delay = (i % 5) * 45;
      const color = colors[i % colors.length];
      dots.push(
        `<span class="sparkle-dot" style="left:50%;top:50%;--sp-x:${x}px;--sp-y:${y}px;--sp-delay:${delay}ms;--sp-color:${color};"></span>`
      );
    }
    return dots.join("");
  }

  function renderRevealActionsHtml(allDone) {
    if (!state.packOpened) {
      return `<button type="button" class="btn btn-primary btn-lg" data-action="flip-reveal">카드 뒤집기</button>`;
    }
    return allDone
      ? `
          <button type="button" class="btn btn-glass" data-action="go-binder">바인더 보기</button>
          <button type="button" class="btn btn-primary btn-lg" data-action="go-certificate">5장 완성! 다짐서 만들기</button>
        `
      : `<button type="button" class="btn btn-primary btn-lg" data-action="go-binder">바인더에 넣기</button>`;
  }

  function renderRevealScreen() {
    const value = getValue(state.activeValueId);
    if (!value) {
      state.screen = "binder";
      render();
      return;
    }

    const allDone = state.collected.size === DATA.values.length;
    const isFlipped = state.packOpened;

    appRoot.innerHTML = `
      <section class="screen" aria-label="배지 획득 연출">
        ${renderTopBar("reveal")}

        <div
          class="reveal-shell glass-panel"
          style="--value-color:${escapeHtml(value.color)};--value-soft:${escapeHtml(value.colorSoft)};--value-glow:${escapeHtml(value.glow)};"
        >
          <div>
            <h1 id="reveal-heading" class="display-title reveal-heading">${
              isFlipped
                ? `${escapeHtml(value.name)} 카드를 얻었어요!`
                : `${escapeHtml(value.name)} 카드를 뒤집어 보세요`
            }</h1>
            <p id="reveal-sub" class="reveal-sub">${
              isFlipped
                ? "무지개 홀로그램 배지가 내 바인더에 추가되었어요."
                : "반짝이는 카드를 눌러 배지를 확인해 보세요."
            }</p>
          </div>

          <div class="reveal-stage">
            <div id="reveal-sparkles" class="reveal-sparkles" aria-hidden="true">${isFlipped ? buildSparkles() : ""}</div>
            <button
              type="button"
              id="reveal-flip-card"
              class="flip-card-container ${isFlipped ? "is-flipped" : ""}"
              data-action="${isFlipped ? "" : "flip-reveal"}"
              style="--value-color:${escapeHtml(value.color)};--value-soft:${escapeHtml(value.colorSoft)};--value-glow:${escapeHtml(value.glow)};"
              aria-label="${isFlipped ? `${escapeHtml(value.name)} 배지 공개 완료` : `${escapeHtml(value.name)} 카드 뒤집기`}"
              aria-pressed="${isFlipped ? "true" : "false"}"
            >
              <span class="flip-card-inner">
                <span class="flip-face flip-back">
                  <span class="card-pack-order tabular-nums">${escapeHtml(value.cardTag)}</span>
                  <span class="flip-back-emblem" aria-hidden="true">✦</span>
                  <span class="card-pack-name">${escapeHtml(value.name)}</span>
                  <span class="card-pack-tap">눌러서 뒤집기</span>
                </span>
                <span class="flip-face flip-front">
                  <span class="binder-card-meta tabular-nums" style="color:${escapeHtml(value.color)};">${escapeHtml(value.cardTag)} · 획득 완료</span>
                  ${renderBadgeSlot(value, { collected: true, showCredit: true })}
                  <span style="text-align:center;">
                    <span class="binder-card-title" style="display:block;">${escapeHtml(value.name)}</span>
                    <span class="binder-card-desc" style="display:block;margin-top:4px;">약속을 모두 확인했어요!</span>
                  </span>
                </span>
              </span>
            </button>
          </div>

          <div id="reveal-actions" class="reveal-actions">${renderRevealActionsHtml(allDone)}</div>
        </div>
      </section>
    `;

    attachImageFallbacks(appRoot);
  }

  function flipRevealCardInPlace() {
    if (!state.activeValueId || state.packOpened) return;
    const value = getValue(state.activeValueId);
    if (!value) return;

    state.packOpened = true;
    state.collected.add(state.activeValueId);
    const allDone = state.collected.size === DATA.values.length;

    // 3D 회전 애니메이션이 끊기지 않도록 DOM을 통째로 다시 그리지 않고 제자리에서 상태만 전환
    const cardEl = document.getElementById("reveal-flip-card");
    if (cardEl) {
      cardEl.classList.add("is-flipped");
      cardEl.dataset.action = "";
      cardEl.setAttribute("aria-pressed", "true");
      cardEl.setAttribute("aria-label", `${value.name} 배지 공개 완료`);
    }

    const sparklesEl = document.getElementById("reveal-sparkles");
    if (sparklesEl) {
      sparklesEl.innerHTML = buildSparkles();
    }

    const headingEl = document.getElementById("reveal-heading");
    if (headingEl) headingEl.textContent = `${value.name} 카드를 얻었어요!`;

    const subEl = document.getElementById("reveal-sub");
    if (subEl) subEl.textContent = "무지개 홀로그램 배지가 내 바인더에 추가되었어요.";

    const actionsEl = document.getElementById("reveal-actions");
    if (actionsEl) actionsEl.innerHTML = renderRevealActionsHtml(allDone);

    // 상단 바 5칸 미니 슬롯 및 카운트 제자리 갱신
    const slotBtn = appRoot.querySelector(`.mini-slot[data-value-id="${value.id}"]`);
    if (slotBtn) {
      slotBtn.classList.remove("uncollected");
      slotBtn.classList.add("collected");
      slotBtn.disabled = false;
      slotBtn.dataset.action = "open-card-modal";
      slotBtn.title = `${value.name} 카드 크게 보기`;
      slotBtn.setAttribute("aria-label", `${value.name} 획득 완료, 클릭하여 크게 보기`);
    }

    const readoutEl = appRoot.querySelector(".top-bar .progress-readout");
    if (readoutEl) {
      readoutEl.textContent = `모은 카드 ${state.collected.size} / ${DATA.values.length}`;
    }
  }

  // ── 8. 다짐서 작성·미리보기·PNG 저장 화면 ────────────────
  function renderCertificatePreviewPaper() {
    const today = getKoreanToday();
    const emblem = DATA.emblem || { image: "", label: "교표 자리" };

    const hasBadgeAi = DATA.values.some((val) => val.badge && val.badge.image && val.badge.isAiGenerated);
    const badgeCreditHtml = hasBadgeAi && DATA.badgeCreditText
      ? `<p class="cert-badge-credit">${escapeHtml(DATA.badgeCreditText)}</p>`
      : "";

    const emblemHtml = emblem.image
      ? `<img src="${escapeHtml(emblem.image)}" alt="${escapeHtml(DATA.schoolName)} 교표" data-fallback-label="${escapeHtml(emblem.label)}" />`
      : escapeHtml(emblem.label || "교표 자리");

    const badgesHtml = DATA.values
      .map((val) => {
        const earned = state.collected.has(val.id);
        const badge = val.badge || { image: "", label: `${val.name} 배지` };
        const hasImg = Boolean(badge.image);
        const boxInner = hasImg
          ? `<img src="${escapeHtml(badge.image)}" alt="${escapeHtml(badge.label)}" data-fallback-label="${escapeHtml(badge.label)}" />`
          : escapeHtml(badge.label);

        return `
          <div
            class="cert-mini-badge ${earned ? "earned" : "is-uncollected"}"
            style="--b-color:${escapeHtml(val.color)};--b-soft:${escapeHtml(val.colorSoft)};"
          >
            <div class="cert-mini-badge-box ${hasImg ? "has-badge-img" : ""}">${boxInner}</div>
            <span class="cert-mini-badge-name">${escapeHtml(val.name)}</span>
          </div>
        `;
      })
      .join("");

    const valuesPromisesHtml = DATA.values
      .map(
        (val) => `
          <div class="cert-value-block" style="--v-color:${escapeHtml(val.color)};">
            <div class="cert-value-head">${escapeHtml(val.order)}. ${escapeHtml(val.name)}</div>
            <ol class="cert-value-list">
              ${val.promises.map((p) => `<li>${escapeHtml(p.text)}</li>`).join("")}
            </ol>
          </div>
        `
      )
      .join("");

    const nameText = state.studentName.trim() || " ";
    const signHtml = state.signatureDataUrl
      ? `<img class="cert-sign-img" src="${state.signatureDataUrl}" alt="학생 서명" />`
      : `<span style="color:#94a3b8;font-weight:500;">서명</span>`;

    return `
      <div class="cert-paper" aria-label="세로 상장형 다짐서 미리보기">
        <div class="cert-top">
          <div class="cert-school-row">
            <div class="cert-emblem ${emblem.image ? "has-emblem-img" : ""}">${emblemHtml}</div>
            <span class="cert-school-text">${escapeHtml(DATA.schoolName)}</span>
          </div>
          <h2 class="cert-title">${escapeHtml(DATA.certificate.title)}</h2>
          <p class="cert-pledge">${escapeHtml(DATA.pledgeMessage)}</p>
        </div>

        <div class="cert-badges-section">
          <div class="cert-badges-row">${badgesHtml}</div>
          ${badgeCreditHtml}
        </div>

        <div class="cert-promises-grid">${valuesPromisesHtml}</div>

        <div class="cert-sign-area">
          <div class="cert-date">${escapeHtml(today)}</div>
          <div class="cert-sign-row">
            <div class="cert-sign-field">
              <span>이름</span>
              <span id="cert-live-name" class="cert-sign-value">${escapeHtml(nameText)}</span>
            </div>
            <div class="cert-sign-field">
              <span>서명</span>
              <span id="cert-live-sign" class="cert-sign-value">${signHtml}</span>
            </div>
          </div>
          <div class="cert-source-foot">${escapeHtml(DATA.sourceLine)}</div>
        </div>
      </div>
    `;
  }

  function renderCertificateScreen() {
    appRoot.innerHTML = `
      <section class="screen" aria-label="다짐서 작성 및 내려받기 화면">
        ${renderTopBar("certificate")}

        <div class="cert-split">
          <div class="cert-preview-pane glass-panel">
            ${renderCertificatePreviewPaper()}
          </div>

          <div class="cert-controls-pane glass-panel-strong">
            <div>
              <h1 class="display-title cert-ctrl-title">다짐서 완성하기</h1>
              <p class="cert-ctrl-notice">${escapeHtml(DATA.privacyNotice)}</p>
            </div>

            <div class="field-group">
              <div class="field-label-row">
                <label for="student-name-input" class="field-label">이름</label>
              </div>
              <input
                id="student-name-input"
                type="text"
                class="text-input"
                maxlength="20"
                placeholder="이름을 입력해 주세요"
                value="${escapeHtml(state.studentName)}"
                autocomplete="off"
              />
            </div>

            <div class="field-group">
              <div class="field-label-row">
                <span class="field-label">서명</span>
                <button type="button" class="btn btn-ghost" data-action="clear-signature">지우기</button>
              </div>
              <div class="signature-wrap">
                <canvas id="signature-canvas" class="signature-canvas" aria-label="손가락 또는 마우스로 서명하는 영역"></canvas>
                <div id="signature-placeholder" class="signature-placeholder" style="${state.hasSignatureStroke ? "display:none;" : ""}">
                  여기에 손가락이나 마우스로 서명해 주세요
                </div>
              </div>
            </div>

            <p id="cert-status" class="cert-status ${escapeHtml(state.certStatus.kind)}">${escapeHtml(state.certStatus.text)}</p>

            <div class="cert-ctrl-buttons">
              <button type="button" class="btn btn-primary btn-lg" data-action="download-cert">PNG로 내려받기</button>
              <div class="cert-ctrl-subrow">
                <button type="button" class="btn btn-glass" data-action="go-binder">바인더로</button>
                <button type="button" class="btn btn-glass" data-action="confirm-reset">처음으로</button>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    attachImageFallbacks(appRoot);
    bindCertificateControls();
  }

  function bindCertificateControls() {
    const nameInput = document.getElementById("student-name-input");
    const liveNameEl = document.getElementById("cert-live-name");

    if (nameInput && liveNameEl) {
      nameInput.addEventListener("input", () => {
        state.studentName = nameInput.value;
        liveNameEl.textContent = state.studentName.trim() || " ";
      });
    }

    const canvas = document.getElementById("signature-canvas");
    const placeholder = document.getElementById("signature-placeholder");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.scale(dpr, dpr);

    // 이미 그려 둔 서명이 메모리에 있다면 복원
    if (state.signatureDataUrl) {
      const prevImg = new Image();
      prevImg.onload = () => {
        ctx.drawImage(prevImg, 0, 0, rect.width, rect.height);
      };
      prevImg.src = state.signatureDataUrl;
    }

    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f2544";
    ctx.lineWidth = 3.2;

    let drawing = false;
    let lastX = 0;
    let lastY = 0;

    function getPos(ev) {
      const r = canvas.getBoundingClientRect();
      return { x: ev.clientX - r.left, y: ev.clientY - r.top };
    }

    function syncLiveSignature() {
      state.signatureDataUrl = state.hasSignatureStroke ? canvas.toDataURL("image/png") : "";
      const liveSignEl = document.getElementById("cert-live-sign");
      if (!liveSignEl) return;
      if (state.signatureDataUrl) {
        liveSignEl.innerHTML = `<img class="cert-sign-img" src="${state.signatureDataUrl}" alt="학생 서명" />`;
      } else {
        liveSignEl.innerHTML = `<span style="color:#94a3b8;font-weight:500;">서명</span>`;
      }
    }

    canvas.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      canvas.setPointerCapture(ev.pointerId);
      const pos = getPos(ev);
      drawing = true;
      lastX = pos.x;
      lastY = pos.y;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x + 0.1, pos.y + 0.1);
      ctx.stroke();
      state.hasSignatureStroke = true;
      if (placeholder) placeholder.style.display = "none";
    });

    canvas.addEventListener("pointermove", (ev) => {
      if (!drawing) return;
      ev.preventDefault();
      const pos = getPos(ev);
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
      lastX = pos.x;
      lastY = pos.y;
    });

    function endStroke() {
      if (!drawing) return;
      drawing = false;
      syncLiveSignature();
    }

    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);
    canvas.addEventListener("pointerleave", endStroke);
  }

  function clearSignaturePad() {
    state.signatureDataUrl = "";
    state.hasSignatureStroke = false;
    const canvas = document.getElementById("signature-canvas");
    const placeholder = document.getElementById("signature-placeholder");
    const liveSignEl = document.getElementById("cert-live-sign");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
    if (placeholder) placeholder.style.display = "flex";
    if (liveSignEl) {
      liveSignEl.innerHTML = `<span style="color:#94a3b8;font-weight:500;">서명</span>`;
    }
    setCertStatus("", "");
  }

  function setCertStatus(text, kind) {
    state.certStatus = { text, kind };
    const statusEl = document.getElementById("cert-status");
    if (statusEl) {
      statusEl.textContent = text;
      statusEl.className = `cert-status ${kind || ""}`;
    }
  }

  // ── Canvas 2D 세로 상장형 PNG 생성 ──────────────────────
  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapTextLines(ctx, text, maxWidth) {
    const words = String(text || "").split(" ");
    const lines = [];
    let current = "";

    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        if (current) lines.push(current);
        // 한 단어가 길 때 문자 단위 줄바꿈
        if (ctx.measureText(word).width > maxWidth) {
          let chunk = "";
          for (const ch of word) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
    return lines.length > 0 ? lines : [""];
  }

  function loadImageSafe(src) {
    return new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function downloadCertificatePng() {
    const name = state.studentName.trim();
    if (!name) {
      setCertStatus("이름을 먼저 입력해 주세요.", "error");
      const input = document.getElementById("student-name-input");
      if (input) input.focus();
      return;
    }
    if (!state.hasSignatureStroke || !state.signatureDataUrl) {
      setCertStatus("서명 칸에 손가락이나 마우스로 서명해 주세요.", "error");
      return;
    }

    setCertStatus("다짐서 이미지를 만들고 있어요...", "");

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {
      // 폰트 대기 미지원 환경 무시
    }

    const W = 1240;
    const H = 1960;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // 배경 네온 코스믹 외곽 테두리 (시안·마젠타·골드)
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#17143b");
    bgGrad.addColorStop(0.32, "#06b6d4");
    bgGrad.addColorStop(0.68, "#ec4899");
    bgGrad.addColorStop(1, "#fbbf24");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // 내부 흰색 상장 용지
    drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 34);
    const paperGrad = ctx.createLinearGradient(0, 42, W, H - 42);
    paperGrad.addColorStop(0, "rgba(255,255,255,0.97)");
    paperGrad.addColorStop(0.55, "rgba(248,252,255,0.96)");
    paperGrad.addColorStop(1, "rgba(255,249,253,0.97)");
    ctx.fillStyle = paperGrad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(96, 165, 250, 0.72)";
    ctx.stroke();

    // 얇은 안쪽 테두리
    drawRoundedRect(ctx, 64, 64, W - 128, H - 128, 24);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(167, 139, 250, 0.42)";
    ctx.stroke();

    const displayFont = `"Jua", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    const bodyFont = `"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;

    // 교표 + 학교명
    const emblemImg = await loadImageSafe(DATA.emblem && DATA.emblem.image);
    const emblemSize = 76;
    ctx.font = `700 32px ${bodyFont}`;
    const schoolWidth = ctx.measureText(DATA.schoolName).width;
    const rowWidth = emblemSize + 22 + schoolWidth;
    const rowStartX = (W - rowWidth) / 2;
    const rowTopY = 112;

    if (emblemImg) {
      ctx.drawImage(emblemImg, rowStartX, rowTopY, emblemSize, emblemSize);
    } else {
      drawRoundedRect(ctx, rowStartX, rowTopY, emblemSize, emblemSize, 16);
      ctx.fillStyle = "#e2e8f0";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#cbd5e1";
      ctx.stroke();
      ctx.fillStyle = "#475569";
      ctx.font = `700 18px ${bodyFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(DATA.emblem.label || "교표", rowStartX + emblemSize / 2, rowTopY + emblemSize / 2);
    }

    ctx.fillStyle = "#334e6f";
    ctx.font = `700 34px ${bodyFont}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(DATA.schoolName, rowStartX + emblemSize + 22, rowTopY + emblemSize / 2);

    // 제목
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#0f2544";
    ctx.font = `400 72px ${displayFont}`;
    ctx.fillText(DATA.certificate.title, W / 2, 218);

    // 다짐 문구
    ctx.fillStyle = "#334e6f";
    ctx.font = `600 26px ${bodyFont}`;
    const pledgeLines = wrapTextLines(ctx, DATA.pledgeMessage, W - 240);
    let cursorY = 316;
    for (const line of pledgeLines) {
      ctx.fillText(line, W / 2, cursorY);
      cursorY += 38;
    }

    // 배지 5개 가로 배열
    const badgeSectionY = Math.max(cursorY + 20, 392);
    const innerPad = 104;
    const badgeGap = 22;
    const badgeCardW = (W - innerPad * 2 - badgeGap * 4) / 5;
    const badgeCardH = 186;

    const printPalette = [
      { fg: "#0369a1", border: "#0284c7", bg: "#e0f2fe" },
      { fg: "#047857", border: "#10b981", bg: "#d1fae5" },
      { fg: "#6d28d9", border: "#8b5cf6", bg: "#ede9fe" },
      { fg: "#be185d", border: "#ec4899", bg: "#fce7f3" },
      { fg: "#b45309", border: "#f59e0b", bg: "#fef3c7" },
    ];

    for (let i = 0; i < DATA.values.length; i++) {
      const val = DATA.values[i];
      const pc = printPalette[i % printPalette.length];
      const earned = state.collected.has(val.id);
      const bx = innerPad + i * (badgeCardW + badgeGap);

      drawRoundedRect(ctx, bx, badgeSectionY, badgeCardW, badgeCardH, 20);
      ctx.fillStyle = earned ? pc.bg : "#f1f5f9";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = earned ? pc.border : "#cbd5e1";
      ctx.stroke();

      const imgBoxSize = 118;
      const imgBoxX = bx + (badgeCardW - imgBoxSize) / 2;
      const imgBoxY = badgeSectionY + 14;

      const badgeImg = await loadImageSafe(val.badge && val.badge.image);
      if (badgeImg) {
        ctx.save();
        if (!earned) ctx.filter = "grayscale(100%)";
        ctx.drawImage(badgeImg, imgBoxX, imgBoxY, imgBoxSize, imgBoxSize);
        ctx.restore();
        ctx.filter = "none";
      } else {
        drawRoundedRect(ctx, imgBoxX, imgBoxY, imgBoxSize, imgBoxSize, 16);
        ctx.fillStyle = earned ? "#ffffff" : "#e2e8f0";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = earned ? pc.border : "#cbd5e1";
        ctx.stroke();
        ctx.fillStyle = earned ? pc.fg : "#475569";
        ctx.font = `700 17px ${bodyFont}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const labelLines = wrapTextLines(ctx, val.badge.label || `${val.name} 배지`, imgBoxSize - 14);
        const startLy = imgBoxY + imgBoxSize / 2 - ((labelLines.length - 1) * 11);
        labelLines.slice(0, 2).forEach((ln, li) => {
          ctx.fillText(ln, imgBoxX + imgBoxSize / 2, startLy + li * 22);
        });
      }

      ctx.fillStyle = earned ? "#0f2544" : "#475569";
      ctx.font = `800 24px ${bodyFont}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(val.name, bx + badgeCardW / 2, badgeSectionY + 144);
    }

    // 배지 줄 아래 생성형 AI 표시
    const hasBadgeAi = DATA.values.some((val) => val.badge && val.badge.image && val.badge.isAiGenerated);
    let blockY = badgeSectionY + badgeCardH + 28;
    if (hasBadgeAi && DATA.badgeCreditText) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#64748b";
      ctx.font = `500 17px ${bodyFont}`;
      ctx.fillText(DATA.badgeCreditText, W / 2, badgeSectionY + badgeCardH + 10);
      blockY = badgeSectionY + badgeCardH + 40;
    }

    // 5대 가치별 약속 15개 전체 수록 (출처 없음)
    const footerReserveY = 1662;
    const totalAvailH = footerReserveY - blockY;
    const blockGap = 16;
    const blockH = (totalAvailH - blockGap * 4) / 5;

    for (let i = 0; i < DATA.values.length; i++) {
      const val = DATA.values[i];
      const pc = printPalette[i % printPalette.length];
      drawRoundedRect(ctx, innerPad, blockY, W - innerPad * 2, blockH, 20);
      ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(15, 37, 68, 0.12)";
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = pc.fg;
      ctx.font = `800 25px ${bodyFont}`;
      ctx.fillText(`${val.order}. ${val.name}`, innerPad + 28, blockY + 16);

      ctx.fillStyle = "#0f2544";
      ctx.font = `600 20.5px ${bodyFont}`;
      const lineStep = (blockH - 56) / 3;
      val.promises.forEach((p, pIdx) => {
        const textLines = wrapTextLines(ctx, `${pIdx + 1}) ${p.text}`, W - innerPad * 2 - 76);
        const py = blockY + 52 + pIdx * lineStep;
        ctx.fillText(textLines[0] || "", innerPad + 34, py);
        if (textLines[1]) {
          ctx.fillText(textLines[1], innerPad + 58, py + 24);
        }
      });

      blockY += blockH + blockGap;
    }

    // 날짜 + 이름 + 서명 영역
    const signTopY = footerReserveY + 18;
    ctx.strokeStyle = "rgba(15, 37, 68, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(innerPad, signTopY);
    ctx.lineTo(W - innerPad, signTopY);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#334e6f";
    ctx.font = `700 28px ${bodyFont}`;
    ctx.fillText(getKoreanToday(), W / 2, signTopY + 26);

    // 이름 줄
    const nameLineY = signTopY + 114;
    ctx.textAlign = "left";
    ctx.fillStyle = "#0f2544";
    ctx.font = `800 28px ${bodyFont}`;
    ctx.fillText("이름", innerPad + 20, nameLineY - 4);
    ctx.beginPath();
    ctx.moveTo(innerPad + 98, nameLineY + 34);
    ctx.lineTo(W / 2 - 28, nameLineY + 34);
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.font = `800 32px ${bodyFont}`;
    ctx.fillText(name, (innerPad + 98 + W / 2 - 28) / 2, nameLineY - 8);

    // 서명 줄
    ctx.textAlign = "left";
    ctx.font = `800 28px ${bodyFont}`;
    ctx.fillText("서명", W / 2 + 24, nameLineY - 4);
    ctx.beginPath();
    ctx.moveTo(W / 2 + 102, nameLineY + 34);
    ctx.lineTo(W - innerPad - 20, nameLineY + 34);
    ctx.stroke();

    const sigImg = await loadImageSafe(state.signatureDataUrl);
    if (sigImg) {
      const boxW = W - innerPad - 20 - (W / 2 + 102);
      const boxH = 88;
      const ratio = Math.min(boxW / sigImg.width, boxH / sigImg.height);
      const dw = sigImg.width * ratio;
      const dh = sigImg.height * ratio;
      const dx = W / 2 + 102 + (boxW - dw) / 2;
      const dy = nameLineY + 30 - dh;
      ctx.drawImage(sigImg, dx, dy, dw, dh);
    }

    // 하단 출처 안내
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "#64748b";
    ctx.font = `500 20px ${bodyFont}`;
    ctx.fillText(DATA.sourceLine, W / 2, H - 88);

    const safeName = name.replace(/[\\/:*?"<>|\s]+/g, "_");
    const fileName = `${DATA.certificate.filePrefix}_${safeName}_${getFileDateStamp()}.png`;

    try {
      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = fileName;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setCertStatus("다짐서 PNG 파일을 내려받았어요!", "success");
    } catch (_) {
      setCertStatus("파일을 저장하는 중 문제가 생겼어요. 다시 시도해 주세요.", "error");
    }
  }

  // ── 보조 모달 (카드 확대 보기 / 초기화 확인) ────────────
  function renderModal() {
    if (!state.modal) {
      modalRoot.innerHTML = "";
      return;
    }

    if (state.modal.type === "card") {
      const value = getValue(state.modal.valueId);
      if (!value) {
        state.modal = null;
        modalRoot.innerHTML = "";
        return;
      }
      const promisesHtml = value.promises
        .map((p) => `<li>${escapeHtml(p.text)}</li>`)
        .join("");

      modalRoot.innerHTML = `
        <div class="modal-overlay" data-action="close-modal">
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(value.name)} 카드 상세 보기" data-stop-prop="true">
            <div class="modal-detail-grid">
              <div
                class="modal-badge-panel"
                style="--card-soft:${escapeHtml(value.colorSoft)};--card-border:${escapeHtml(value.borderPrism)};"
              >
                <span class="binder-card-meta tabular-nums" style="color:${escapeHtml(value.color)};">${escapeHtml(value.cardTag)} · 획득 완료</span>
                ${renderBadgeSlot(value, { collected: true, showCredit: true })}
                <div class="display-title" style="font-size:28px;color:${escapeHtml(value.color)};">${escapeHtml(value.name)}</div>
              </div>
              <div class="modal-info-panel">
                <div style="font-size:14px;font-weight:700;color:#cbd5e1;">핵심 가치 설명</div>
                <p style="margin:0;font-size:20px;font-weight:700;line-height:1.45;color:#ffffff;">${escapeHtml(value.description)}</p>
                <div style="font-size:14px;font-weight:700;color:#cbd5e1;margin-top:4px;">나의 약속 3가지</div>
                <ol class="modal-promise-list">${promisesHtml}</ol>
              </div>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-glass" data-action="replay-value" data-value-id="${escapeHtml(value.id)}">다시 살펴보기</button>
              <button type="button" class="btn btn-primary" data-action="close-modal">닫기</button>
            </div>
          </div>
        </div>
      `;
      attachImageFallbacks(modalRoot);
      return;
    }

    if (state.modal.type === "resetConfirm") {
      modalRoot.innerHTML = `
        <div class="modal-overlay" data-action="close-modal">
          <div class="modal-card" style="max-width:480px;" role="dialog" aria-modal="true" aria-label="처음으로 돌아가기 확인" data-stop-prop="true">
            <h2 class="display-title" style="font-size:28px;">처음 화면으로 돌아갈까요?</h2>
            <p style="margin:0;font-size:17px;line-height:1.5;color:#e2e8f0;">
              이름·서명·진행 상황은 어디에도 저장되지 않으므로, 처음으로 돌아가면 현재 기록이 모두 지워집니다.
            </p>
            <div class="modal-actions">
              <button type="button" class="btn btn-glass" data-action="close-modal">계속 작성하기</button>
              <button type="button" class="btn btn-primary" data-action="reset-all">처음으로</button>
            </div>
          </div>
        </div>
      `;
    }
  }

  function resetAll() {
    state.screen = "start";
    state.activeValueId = null;
    state.activeStep = "description";
    state.collected = new Set();
    state.checkedPromises = {};
    state.missionSelection = {};
    state.missionOrderState = {};
    state.missionState = {};
    state.missionsActiveId = null;
    state.packOpened = false;
    state.studentName = "";
    state.signatureDataUrl = "";
    state.hasSignatureStroke = false;
    state.certStatus = { text: "", kind: "" };
    state.stickerStatus = { text: "", kind: "" };
    state.modal = null;
    render();
  }

  // ── 9. 인쇄용 스티커 2종 화면 (디벗 이름표 / 실천 점검 시트) ──
  const STICKER_PRINT_COLORS = ["#0369a1", "#047857", "#6d28d9", "#be185d", "#b45309"];
  const STICKER_TAG_COUNT = 4;
  const STICKER_CHECK_ROWS = 6;

  function renderNameTagSheetHtml() {
    const emblem = DATA.emblem || { image: "", label: "교표" };
    const emblemHtml = emblem.image
      ? `<img src="${escapeHtml(emblem.image)}" alt="${escapeHtml(DATA.schoolName)} 교표" data-fallback-label="${escapeHtml(emblem.label)}" />`
      : `<span>${escapeHtml(emblem.label || "교표")}</span>`;

    const badgesRowHtml = DATA.values
      .map((val, idx) => {
        const badge = val.badge || { image: "", label: `${val.name} 배지` };
        const imgHtml = badge.image
          ? `<img src="${escapeHtml(badge.image)}" alt="${escapeHtml(val.name)} 배지" data-fallback-label="${escapeHtml(val.name)}" />`
          : `<span>${escapeHtml(val.name)}</span>`;
        const fg = STICKER_PRINT_COLORS[idx % STICKER_PRINT_COLORS.length];
        return `
          <div class="nt-badge-item">
            <div class="nt-badge-img-box">${imgHtml}</div>
            <span class="nt-badge-name" style="color:${fg};">${escapeHtml(val.name)}</span>
          </div>
        `;
      })
      .join("");

    const tagHtml = `
      <article class="nt-card">
        <div class="nt-accent-bar" aria-hidden="true"></div>
        <div class="nt-top-row">
          <div class="nt-identity">
            <div class="nt-emblem ${emblem.image ? "has-img" : ""}">${emblemHtml}</div>
            <span class="nt-school">${escapeHtml(DATA.schoolName)}</span>
            <span class="nt-dot" aria-hidden="true">·</span>
            <span class="nt-title">${escapeHtml(DATA.appTitle)}</span>
          </div>
          <div class="nt-blanks">
            <span class="nt-blank-short"></span><span class="nt-blank-label">학년</span>
            <span class="nt-blank-short"></span><span class="nt-blank-label">반</span>
            <span class="nt-blank-short"></span><span class="nt-blank-label">번</span>
            <span class="nt-blank-label nt-name-gap">이름</span><span class="nt-blank-name"></span>
          </div>
        </div>
        <div class="nt-divider" aria-hidden="true"></div>
        <div class="nt-badges-row">${badgesRowHtml}</div>
      </article>
    `;

    const tagsRepeated = Array.from({ length: STICKER_TAG_COUNT }, () => tagHtml).join("");

    return `
      <div class="sticker-sheet sticker-sheet-nametag" aria-label="디벗 부착용 이름표 A4 미리보기">
        <div class="nt-sheet-tags">${tagsRepeated}</div>
        <p class="sticker-sheet-credit">${escapeHtml(DATA.badgeCreditText || DATA.aiCreditText)}</p>
      </div>
    `;
  }

  function renderCheckSheetHtml() {
    const colHeaders = DATA.values
      .map(
        (val, idx) =>
          `<span class="cs-col-label" style="color:${STICKER_PRINT_COLORS[idx % STICKER_PRINT_COLORS.length]};">${escapeHtml(val.name)}</span>`
      )
      .join("");

    const cells = [];
    for (let r = 0; r < STICKER_CHECK_ROWS; r++) {
      for (const val of DATA.values) {
        const badge = val.badge || { image: "", label: `${val.name} 배지` };
        const imgHtml = badge.image
          ? `<img src="${escapeHtml(badge.image)}" alt="${escapeHtml(val.name)} 배지" data-fallback-label="${escapeHtml(val.name)}" />`
          : `<span>${escapeHtml(val.name)}</span>`;
        cells.push(`<div class="cs-cell">${imgHtml}</div>`);
      }
    }

    return `
      <div class="sticker-sheet sticker-sheet-check" aria-label="실천 점검용 스티커 A4 미리보기">
        <div class="cs-header-row">${colHeaders}</div>
        <div class="cs-grid">${cells.join("")}</div>
        <p class="sticker-sheet-credit cs-credit">${escapeHtml(DATA.badgeCreditText || DATA.aiCreditText)}</p>
      </div>
    `;
  }

  function renderStickersScreen() {
    appRoot.innerHTML = `
      <section class="screen sticker-screen" aria-label="인쇄용 스티커 화면">
        <header class="sticker-header-bar glass-panel">
          <div class="sticker-header-left">
            <button type="button" class="btn btn-glass" data-action="go-start">처음으로</button>
            <div class="sticker-header-titles">
              <h1 class="display-title sticker-heading">인쇄용 스티커 2종</h1>
              <p class="sticker-sub">A4 크기에 맞춰 인쇄하거나 PNG 그림 파일 2개로 저장할 수 있어요.</p>
            </div>
          </div>
          <div class="sticker-header-right">
            <span id="sticker-status" class="sticker-status ${escapeHtml(state.stickerStatus.kind)}">${escapeHtml(state.stickerStatus.text)}</span>
            <button type="button" class="btn btn-glass" data-action="print-stickers">인쇄</button>
            <button type="button" class="btn btn-primary" data-action="download-stickers">PNG로 저장</button>
          </div>
        </header>

        <div class="sticker-sheets-grid">
          <div class="sticker-sheet-col">
            <p class="sticker-sheet-caption">1. 디벗 부착용 이름표 (A4 · 가로형 4장)</p>
            <div class="sticker-sheet-frame">${renderNameTagSheetHtml()}</div>
          </div>
          <div class="sticker-sheet-col">
            <p class="sticker-sheet-caption">2. 실천 점검용 스티커 (A4 · 5종 × 6줄)</p>
            <div class="sticker-sheet-frame">${renderCheckSheetHtml()}</div>
          </div>
        </div>
      </section>
    `;

    attachImageFallbacks(appRoot);
  }

  function setStickerStatus(text, kind) {
    state.stickerStatus = { text, kind };
    const el = document.getElementById("sticker-status");
    if (el) {
      el.textContent = text;
      el.className = `sticker-status ${kind || ""}`;
    }
  }

  function triggerDataUrlDownload(dataUrl, fileName) {
    const link = document.createElement("a");
    link.download = fileName;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function downloadStickersPng() {
    setStickerStatus("스티커 PNG 2종을 만들고 있어요...", "");

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {
      // 폰트 대기 미지원 환경 무시
    }

    const displayFont = `"Jua", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    const bodyFont = `"Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    const emblemImg = await loadImageSafe(DATA.emblem && DATA.emblem.image);
    const badgeImgs = await Promise.all(
      DATA.values.map((val) => loadImageSafe(val.badge && val.badge.image))
    );

    const W = 1240;
    const H = 1754; // A4 세로 (210 : 297)

    // ── 시트 1: 디벗 부착용 이름표 (A4 가로형 4장) ──────────
    const c1 = document.createElement("canvas");
    c1.width = W;
    c1.height = H;
    const ctx1 = c1.getContext("2d");

    ctx1.fillStyle = "#ffffff";
    ctx1.fillRect(0, 0, W, H);

    const padX1 = W * 0.055; // 68.2
    const padTop1 = H * 0.04; // 70.2
    const footerH1 = H * 0.042; // 73.7
    const tagsAreaH = H - padTop1 - footerH1;
    const tagGap = H * 0.022; // 38.6
    const tagH = (tagsAreaH - tagGap * (STICKER_TAG_COUNT - 1)) / STICKER_TAG_COUNT;
    const tagW = W - padX1 * 2;
    const creditText = DATA.badgeCreditText || DATA.aiCreditText;

    for (let t = 0; t < STICKER_TAG_COUNT; t++) {
      const tx = padX1;
      const ty = padTop1 + t * (tagH + tagGap);

      // 카드 배경 + 절취선 테두리
      drawRoundedRect(ctx1, tx, ty, tagW, tagH, 22);
      ctx1.fillStyle = "#ffffff";
      ctx1.fill();
      ctx1.save();
      ctx1.setLineDash([10, 7]);
      ctx1.lineWidth = 2.5;
      ctx1.strokeStyle = "#94a3b8";
      ctx1.stroke();
      ctx1.restore();

      // 상단 5색 포인트 바 (클리핑)
      ctx1.save();
      drawRoundedRect(ctx1, tx, ty, tagW, tagH, 22);
      ctx1.clip();
      const accentGrad = ctx1.createLinearGradient(tx, ty, tx + tagW, ty);
      accentGrad.addColorStop(0, "#22D3EE");
      accentGrad.addColorStop(0.25, "#10B981");
      accentGrad.addColorStop(0.5, "#8B5CF6");
      accentGrad.addColorStop(0.75, "#EC4899");
      accentGrad.addColorStop(1, "#F59E0B");
      ctx1.fillStyle = accentGrad;
      ctx1.fillRect(tx, ty, tagW, 11);
      ctx1.restore();

      // 위 줄: 교표 + 학교명 + 약속 이름 + 손으로 쓸 빈칸
      const innerPadX = 34;
      const topRowCenterY = ty + 11 + (tagH * 0.31) / 2;
      let cursorX = tx + innerPadX;

      const emSize = 36;
      if (emblemImg) {
        ctx1.drawImage(emblemImg, cursorX, topRowCenterY - emSize / 2, emSize, emSize);
      } else {
        drawRoundedRect(ctx1, cursorX, topRowCenterY - emSize / 2, emSize, emSize, 6);
        ctx1.fillStyle = "#e2e8f0";
        ctx1.fill();
      }
      cursorX += emSize + 12;

      ctx1.textAlign = "left";
      ctx1.textBaseline = "middle";
      ctx1.fillStyle = "#0f2544";
      ctx1.font = `800 24px ${bodyFont}`;
      ctx1.fillText(DATA.schoolName, cursorX, topRowCenterY);
      cursorX += ctx1.measureText(DATA.schoolName).width + 12;

      ctx1.fillStyle = "#94a3b8";
      ctx1.font = `700 22px ${bodyFont}`;
      ctx1.fillText("·", cursorX, topRowCenterY);
      cursorX += ctx1.measureText("·").width + 12;

      ctx1.fillStyle = "#1e293b";
      ctx1.font = `400 25px ${displayFont}`;
      ctx1.fillText(DATA.appTitle, cursorX, topRowCenterY + 1);

      // 오른쪽 손글씨 빈칸 (__학년 __반 __번 이름 ______)
      const rightEdgeX = tx + tagW - innerPadX;
      const lineY = topRowCenterY + 12;
      const parts = [
        { type: "line", w: 126 },
        { type: "text", s: "이름 " },
        { type: "gap", w: 16 },
        { type: "text", s: "번" },
        { type: "line", w: 46 },
        { type: "gap", w: 10 },
        { type: "text", s: "반" },
        { type: "line", w: 46 },
        { type: "gap", w: 10 },
        { type: "text", s: "학년" },
        { type: "line", w: 46 },
      ];
      let bx = rightEdgeX;
      ctx1.font = `700 20px ${bodyFont}`;
      ctx1.textAlign = "right";
      ctx1.textBaseline = "middle";
      for (const part of parts) {
        if (part.type === "line") {
          ctx1.beginPath();
          ctx1.moveTo(bx - part.w, lineY);
          ctx1.lineTo(bx, lineY);
          ctx1.strokeStyle = "#475569";
          ctx1.lineWidth = 2.2;
          ctx1.stroke();
          bx -= part.w + 4;
        } else if (part.type === "text") {
          ctx1.fillStyle = "#334155";
          ctx1.fillText(part.s, bx, topRowCenterY + 1);
          bx -= ctx1.measureText(part.s).width + 4;
        } else {
          bx -= part.w;
        }
      }

      // 구분선
      const divY = ty + 11 + tagH * 0.31;
      ctx1.beginPath();
      ctx1.moveTo(tx + innerPadX, divY);
      ctx1.lineTo(tx + tagW - innerPadX, divY);
      ctx1.strokeStyle = "#cbd5e1";
      ctx1.lineWidth = 1.6;
      ctx1.stroke();

      // 아래 줄: 배지 5개 나란히 + 가치 이름
      const bottomAreaTop = divY + 16;
      const bottomAreaH = ty + tagH - 18 - bottomAreaTop;
      const colW = (tagW - innerPadX * 2) / DATA.values.length;
      const bSize = Math.min(colW * 0.76, bottomAreaH - 38);

      for (let i = 0; i < DATA.values.length; i++) {
        const val = DATA.values[i];
        const bImg = badgeImgs[i];
        const cx = tx + innerPadX + colW * i + colW / 2;
        const imgTopY = bottomAreaTop + (bottomAreaH - 34 - bSize) / 2;

        if (bImg) {
          ctx1.drawImage(bImg, cx - bSize / 2, imgTopY, bSize, bSize);
        } else {
          drawRoundedRect(ctx1, cx - bSize / 2, imgTopY, bSize, bSize, 14);
          ctx1.fillStyle = "#e2e8f0";
          ctx1.fill();
        }

        ctx1.textAlign = "center";
        ctx1.textBaseline = "top";
        ctx1.fillStyle = STICKER_PRINT_COLORS[i % STICKER_PRINT_COLORS.length];
        ctx1.font = `800 22px ${bodyFont}`;
        ctx1.fillText(val.name, cx, imgTopY + bSize + 10);
      }
    }

    // 시트 1 맨 아래 AI 표시
    ctx1.textAlign = "center";
    ctx1.textBaseline = "middle";
    ctx1.fillStyle = "#64748b";
    ctx1.font = `500 18px ${bodyFont}`;
    ctx1.fillText(creditText, W / 2, H - footerH1 / 2 + 4);

    // ── 시트 2: 실천 점검용 스티커 (A4 5종 × 6줄) ──────────
    const c2 = document.createElement("canvas");
    c2.width = W;
    c2.height = H;
    const ctx2 = c2.getContext("2d");

    // 흰 칼선이 선명하게 보이도록 연한 회색 바탕
    ctx2.fillStyle = "#dfe3ea";
    ctx2.fillRect(0, 0, W, H);

    const padX2 = W * 0.058;
    const headerTop2 = H * 0.036;
    const headerH2 = H * 0.044;
    const footerH2 = H * 0.044;
    const gridTop2 = headerTop2 + headerH2 + H * 0.012;
    const gridH2 = H - gridTop2 - footerH2;
    const gridW2 = W - padX2 * 2;
    const cols2 = DATA.values.length;
    const gapX2 = W * 0.022;
    const gapY2 = H * 0.016;
    const cellW2 = (gridW2 - gapX2 * (cols2 - 1)) / cols2;
    const cellH2 = (gridH2 - gapY2 * (STICKER_CHECK_ROWS - 1)) / STICKER_CHECK_ROWS;
    const drawSize2 = Math.min(cellW2, cellH2) * 0.97;

    // 상단 가치 열 이름
    ctx2.textAlign = "center";
    ctx2.textBaseline = "middle";
    ctx2.font = `800 28px ${bodyFont}`;
    for (let i = 0; i < cols2; i++) {
      const cx = padX2 + i * (cellW2 + gapX2) + cellW2 / 2;
      ctx2.fillStyle = STICKER_PRINT_COLORS[i % STICKER_PRINT_COLORS.length];
      ctx2.fillText(DATA.values[i].name, cx, headerTop2 + headerH2 / 2);
    }

    // 5종 × 6줄 반복 배치 (흰 칼선 투명 PNG 그대로)
    for (let r = 0; r < STICKER_CHECK_ROWS; r++) {
      for (let i = 0; i < cols2; i++) {
        const cx = padX2 + i * (cellW2 + gapX2) + cellW2 / 2;
        const cy = gridTop2 + r * (cellH2 + gapY2) + cellH2 / 2;
        const bImg = badgeImgs[i];
        if (bImg) {
          ctx2.drawImage(bImg, cx - drawSize2 / 2, cy - drawSize2 / 2, drawSize2, drawSize2);
        } else {
          drawRoundedRect(ctx2, cx - drawSize2 / 2, cy - drawSize2 / 2, drawSize2, drawSize2, 20);
          ctx2.fillStyle = "#ffffff";
          ctx2.fill();
        }
      }
    }

    // 시트 2 맨 아래 AI 표시
    ctx2.textAlign = "center";
    ctx2.textBaseline = "middle";
    ctx2.fillStyle = "#475569";
    ctx2.font = `500 18px ${bodyFont}`;
    ctx2.fillText(creditText, W / 2, H - footerH2 / 2 + 2);

    try {
      const url1 = c1.toDataURL("image/png");
      const url2 = c2.toDataURL("image/png");
      triggerDataUrlDownload(url1, "서울풍납초_스티커1_디벗이름표.png");
      setTimeout(() => {
        triggerDataUrlDownload(url2, "서울풍납초_스티커2_실천점검시트.png");
      }, 380);
      setStickerStatus("스티커 PNG 2종을 내려받았어요!", "success");
    } catch (_) {
      setStickerStatus("파일을 저장하는 중 문제가 생겼어요. 다시 시도해 주세요.", "error");
    }
  }

  function getActiveComicContext() {
    if (state.screen === "value" && state.activeStep === "comic") {
      const value = getValue(state.activeValueId);
      if (value && hasComic(value)) {
        return { mode: "value", value, panels: value.comicPanels.slice(0, 4) };
      }
    }
    if (state.screen === "comics" && state.comicsActiveId) {
      const value = getValue(state.comicsActiveId);
      if (value && hasComic(value)) {
        return { mode: "comics", value, panels: value.comicPanels.slice(0, 4) };
      }
    }
    return null;
  }

  function renderComicPlayerMarkup(value, panels, cutIdx) {
    const safeIdx = Math.max(0, Math.min(cutIdx, panels.length - 1));
    const panel = panels[safeIdx];
    const dialogueText = panel.dialogue || panel.caption || "";
    const posClass = panel.bubblePos ? `pos-${panel.bubblePos}` : "pos-top-right";
    const tailClass = panel.tailDir ? `tail-${panel.tailDir}` : "tail-down-left";
    const hasAiPanel = panels.some((p) => (p.image && p.isAiGenerated) || (p.audio && p.isAudioAiGenerated));
    const creditText = DATA.comicCreditText || DATA.aiCreditText;

    return `
      <div class="comic-player">
        <div class="comic-stage-wrap">
          <div class="comic-stage-frame" style="--value-color:${escapeHtml(value.color)};--value-glow:${escapeHtml(value.glow)};">
            <img
              id="comic-active-img"
              class="comic-single-img"
              src="${escapeHtml(panel.image)}"
              alt="${escapeHtml(value.name)} 만화 장면"
              data-fallback-label="만화 그림 자리"
            />
            ${
              dialogueText
                ? `<div id="comic-bubble" class="comic-bubble ${escapeHtml(posClass)} ${escapeHtml(tailClass)}">${escapeHtml(dialogueText)}</div>`
                : `<div id="comic-bubble" class="comic-bubble" style="display:none;"></div>`
            }
          </div>
          ${hasAiPanel ? `<p class="ai-credit comic-ai-credit">${escapeHtml(creditText)}</p>` : ""}
          <div class="comic-progress-track" aria-hidden="true">
            <div id="comic-progress-fill" class="comic-progress-fill"></div>
          </div>
        </div>
      </div>
    `;
  }

  function renderComicsScreen() {
    const comicsValues = DATA.values.filter((v) => hasComic(v));
    const activeValue = state.comicsActiveId ? getValue(state.comicsActiveId) : null;

    if (activeValue && hasComic(activeValue)) {
      const panels = activeValue.comicPanels.slice(0, 4);
      const cutIdx = Math.max(0, Math.min(state.comicCutIndex, panels.length - 1));
      state.comicCutIndex = cutIdx;

      appRoot.innerHTML = `
        <section class="screen comics-screen" aria-label="${escapeHtml(activeValue.name)} 만화 보기">
          <header class="comics-header-bar glass-panel">
            <div class="comics-header-left">
              <button type="button" class="btn btn-glass" data-action="close-comic-viewer">목록으로</button>
              <button type="button" class="btn btn-glass" data-action="go-start">처음으로</button>
              <div class="comics-header-titles">
                <h1 class="display-title comics-heading">${escapeHtml(activeValue.name)} 4컷 만화</h1>
                <p class="comics-sub">다섯 편을 자유롭게 보는 화면이에요. 배지 진행에는 영향을 주지 않아요.</p>
              </div>
            </div>
          </header>

          <div class="comics-viewer-body glass-panel-strong">
            ${renderComicPlayerMarkup(activeValue, panels, cutIdx)}
          </div>
        </section>
      `;
      attachImageFallbacks(appRoot);
      return;
    }

    const cardsHtml = comicsValues
      .map((val) => {
        const thumb = val.comicPanels[0] ? val.comicPanels[0].image : "";
        return `
          <button
            type="button"
            class="comic-card"
            data-action="open-comic-viewer"
            data-value-id="${escapeHtml(val.id)}"
            style="--comic-soft:${escapeHtml(val.colorSoft)};--comic-border:${escapeHtml(val.borderPrism)};--comic-glow:${escapeHtml(val.glow)};"
            aria-label="${escapeHtml(val.name)} 4컷 만화 바로 보기"
          >
            <span class="comic-card-meta tabular-nums">${escapeHtml(val.cardTag)}</span>
            <div class="comic-card-thumb">
              <img src="${escapeHtml(thumb)}" alt="${escapeHtml(val.name)} 만화 미리보기" data-fallback-label="${escapeHtml(val.name)} 만화" />
            </div>
            <div class="comic-card-title">${escapeHtml(val.name)}</div>
            <span class="comic-card-cta">바로 보기</span>
          </button>
        `;
      })
      .join("");

    appRoot.innerHTML = `
      <section class="screen comics-screen" aria-label="4컷 만화 모아보기">
        <header class="comics-header-bar glass-panel">
          <div class="comics-header-left">
            <button type="button" class="btn btn-glass" data-action="go-start">처음으로</button>
            <div class="comics-header-titles">
              <h1 class="display-title comics-heading">만화 모아보기</h1>
              <p class="comics-sub">5대 핵심 가치 만화를 골라 바로 볼 수 있어요. 학생 진행(배지)에는 영향을 주지 않아요.</p>
            </div>
          </div>
        </header>

        <div class="comics-gallery-body glass-panel-strong">
          <div class="comics-grid">${cardsHtml}</div>
          <p class="ai-credit comics-gallery-credit">${escapeHtml(DATA.comicCreditText || DATA.aiCreditText)}</p>
        </div>
      </section>
    `;
  }

  function renderMissionsScreen() {
    const activeValue = state.missionsActiveId ? getValue(state.missionsActiveId) : null;

    if (activeValue && hasMission(activeValue)) {
      appRoot.innerHTML = `
        <section class="screen missions-screen" aria-label="${escapeHtml(activeValue.name)} 상황 미션 체험">
          <header class="missions-header-bar glass-panel">
            <div class="missions-header-left">
              <button type="button" class="btn btn-glass" data-action="close-mission-viewer">목록으로</button>
              <button type="button" class="btn btn-glass" data-action="go-start">처음으로</button>
              <div class="missions-header-titles">
                <h1 class="display-title missions-heading">${escapeHtml(activeValue.name)} 상황 미션</h1>
                <p class="missions-sub">다섯 미션을 자유롭게 해 보는 화면이에요. 학생 진행(배지)에는 영향을 주지 않아요.</p>
              </div>
            </div>
          </header>

          <div class="missions-viewer-body glass-panel-strong">
            ${renderMissionMarkup(activeValue, true)}
          </div>
        </section>
      `;
      attachImageFallbacks(appRoot);
      setupMissionDragAndDrop(appRoot);
      return;
    }

    const cardsHtml = DATA.values
      .filter((v) => hasMission(v))
      .map((val) => {
        const m = val.mission;
        let typeBadge = "미션";
        if (m.type === "order") typeBadge = "순서 맞히기";
        else if (m.type === "dismiss") typeBadge = "알림 닫기";
        else if (m.type === "toggle") typeBadge = "설정 켜기";
        else if (m.type === "mask") typeBadge = "찾아 가리기";
        else if (m.type === "drop") typeBadge = "딱지 붙이기";

        return `
          <button
            type="button"
            class="mission-card"
            data-action="open-mission-viewer"
            data-value-id="${escapeHtml(val.id)}"
            style="--mission-soft:${escapeHtml(val.colorSoft)};--mission-border:${escapeHtml(val.borderPrism)};--mission-glow:${escapeHtml(val.glow)};--val-color:${escapeHtml(val.color)};"
            aria-label="${escapeHtml(val.name)} 상황 미션 바로 해보기"
          >
            <div class="mission-card-top">
              <span class="mission-card-meta tabular-nums">${escapeHtml(val.cardTag)}</span>
              <span class="mission-card-type">${escapeHtml(typeBadge)}</span>
            </div>
            <div class="mission-card-thumb">
              <img src="${escapeHtml(val.badge.image)}" alt="${escapeHtml(val.name)} 배지" data-fallback-label="${escapeHtml(val.name)}" />
            </div>
            <div class="mission-card-val-name">${escapeHtml(val.name)}</div>
            <div class="mission-card-title">${escapeHtml(m.title)}</div>
            <span class="mission-card-cta">미션 해보기</span>
          </button>
        `;
      })
      .join("");

    appRoot.innerHTML = `
      <section class="screen missions-screen" aria-label="상황 미션 모아보기">
        <header class="missions-header-bar glass-panel">
          <div class="missions-header-left">
            <button type="button" class="btn btn-glass" data-action="go-start">처음으로</button>
            <div class="missions-header-titles">
              <h1 class="display-title missions-heading">상황 미션 모아보기</h1>
              <p class="missions-sub">5대 핵심 가치의 디벗 상황 미션을 골라 바로 해 볼 수 있어요. 학생 진행(배지)에는 영향을 주지 않아요.</p>
            </div>
          </div>
        </header>

        <div class="missions-gallery-body glass-panel-strong">
          <div class="missions-grid">${cardsHtml}</div>
          <p class="missions-gallery-foot">디벗에서 실제로 마주치는 알림, 설정, 사진, 발표 슬라이드 속 올바른 행동을 직접 연습해요.</p>
        </div>
      </section>
    `;
    attachImageFallbacks(appRoot);
  }

  function animateComicProgress(idx, total, durationMs) {
    const fillEl = document.getElementById("comic-progress-fill");
    if (!fillEl) return;
    const startPct = (idx / total) * 100;
    const endPct = ((idx + 1) / total) * 100;
    fillEl.style.transition = "none";
    fillEl.style.width = `${startPct}%`;
    void fillEl.offsetWidth;
    fillEl.style.transition = `width ${durationMs}ms linear`;
    fillEl.style.width = `${endPct}%`;
  }

  function advanceComicCut(ctx) {
    const current = getActiveComicContext();
    if (!current || current.mode !== ctx.mode || current.value.id !== ctx.value.id) {
      return;
    }
    const { panels } = current;
    const total = panels.length;
    if (state.comicCutIndex < total - 1) {
      state.comicCutIndex += 1;
      const nextPanel = panels[state.comicCutIndex];
      const imgEl = document.getElementById("comic-active-img");
      const bubbleEl = document.getElementById("comic-bubble");

      if (imgEl && nextPanel) {
        imgEl.classList.remove("comic-cut-fade");
        void imgEl.offsetWidth;
        imgEl.src = nextPanel.image;
        imgEl.classList.add("comic-cut-fade");
      }
      if (bubbleEl && nextPanel) {
        const dialogueText = nextPanel.dialogue || nextPanel.caption || "";
        if (dialogueText) {
          const posClass = nextPanel.bubblePos ? `pos-${nextPanel.bubblePos}` : "pos-top-right";
          const tailClass = nextPanel.tailDir ? `tail-${nextPanel.tailDir}` : "tail-down-left";
          bubbleEl.style.display = "";
          bubbleEl.className = `comic-bubble ${posClass} ${tailClass} comic-cut-fade`;
          bubbleEl.textContent = dialogueText;
        } else {
          bubbleEl.style.display = "none";
        }
      }
      startComicAutoPlay();
    } else if (current.mode === "comics") {
      state.comicCutIndex = 0;
      state.comicsActiveId = null;
      render();
    } else {
      state.comicCutIndex = 0;
      state.activeStep = "description";
      render();
    }
  }

  function startComicFallbackTimer(ctx, idx, total) {
    animateComicProgress(idx, total, COMIC_CUT_DURATION_MS);
    comicTimerId = setTimeout(() => {
      comicTimerId = null;
      advanceComicCut(ctx);
    }, COMIC_CUT_DURATION_MS);
  }

  function startComicAutoPlay() {
    clearComicTimer();
    const ctx = getActiveComicContext();
    if (!ctx) return;

    const { panels } = ctx;
    const total = panels.length;
    const idx = Math.max(0, Math.min(state.comicCutIndex, total - 1));
    state.comicCutIndex = idx;
    const currentPanel = panels[idx];

    if (state.soundEnabled && currentPanel && currentPanel.audio) {
      const token = ++comicAudioToken;
      const audio = new Audio(currentPanel.audio);
      audio.preload = "auto";
      comicAudio = audio;
      let progressStarted = false;

      const startProgressFromAudio = () => {
        if (progressStarted || token !== comicAudioToken) return;
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          progressStarted = true;
          const durMs = Math.max(800, Math.round(audio.duration * 1000) + 250);
          animateComicProgress(idx, total, durMs);
        }
      };

      const fillEl = document.getElementById("comic-progress-fill");
      if (fillEl) {
        fillEl.style.transition = "none";
        fillEl.style.width = `${(idx / total) * 100}%`;
      }

      audio.onloadedmetadata = startProgressFromAudio;
      audio.onended = () => {
        if (token !== comicAudioToken) return;
        stopComicAudio();
        comicTimerId = setTimeout(() => {
          comicTimerId = null;
          advanceComicCut(ctx);
        }, 300);
      };
      audio.onerror = () => {
        if (token !== comicAudioToken) return;
        stopComicAudio();
        startComicFallbackTimer(ctx, idx, total);
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            if (token !== comicAudioToken) return;
            startProgressFromAudio();
          })
          .catch(() => {
            if (token !== comicAudioToken) return;
            stopComicAudio();
            startComicFallbackTimer(ctx, idx, total);
          });
      }
      return;
    }

    startComicFallbackTimer(ctx, idx, total);
  }

  // ── 화면 렌더링 ─────────────────────────────────────────
  function render() {
    if (stageFrame) {
      stageFrame.dataset.screen = state.screen;
    }
    updateSoundToggleUI();

    if (stageBg) {
      const isFullBg = state.screen === "start" || state.screen === "binder";
      stageBg.classList.toggle("mode-soft", !isFullBg);
    }

    if (!getActiveComicContext()) {
      clearComicTimer();
    }

    if (state.screen === "start") {
      renderStartScreen();
    } else if (state.screen === "binder") {
      renderBinderScreen();
    } else if (state.screen === "value") {
      renderValueScreen();
      if (state.activeStep === "comic") {
        startComicAutoPlay();
      }
    } else if (state.screen === "reveal") {
      renderRevealScreen();
    } else if (state.screen === "certificate") {
      renderCertificateScreen();
    } else if (state.screen === "stickers") {
      renderStickersScreen();
    } else if (state.screen === "comics") {
      renderComicsScreen();
      if (state.comicsActiveId) {
        startComicAutoPlay();
      }
    } else if (state.screen === "missions") {
      renderMissionsScreen();
    }
    renderModal();
  }

  // ── 전역 이벤트 위임 ────────────────────────────────────
  document.addEventListener("click", (ev) => {
    const target = ev.target.closest("[data-action]");
    if (!target) return;

    // 모달 카드 내부 클릭이 배경 닫힘으로 번지지 않도록 방지
    if (target.dataset.action === "close-modal" && ev.target.closest("[data-stop-prop]")) {
      if (target.closest("[data-stop-prop]") !== target.closest(".modal-card")?.parentElement && target.classList.contains("modal-overlay")) {
        return;
      }
      if (!target.classList.contains("btn")) {
        return;
      }
    }

    const action = target.dataset.action;
    if (!action) return;

    if (action === "go-start") {
      state.screen = "start";
      render();
    } else if (action === "go-binder") {
      state.screen = "binder";
      state.activeValueId = null;
      render();
    } else if (action === "start-value" || action === "replay-value") {
      const valueId = target.dataset.valueId;
      const value = getValue(valueId);
      if (!value) return;
      clearComicTimer();
      state.modal = null;
      state.activeValueId = value.id;
      state.activeStep = getAvailableSteps(value)[0];
      state.comicCutIndex = 0;
      state.screen = "value";
      render();
    } else if (action === "prev-step") {
      const value = getValue(state.activeValueId);
      if (!value) return;
      clearComicTimer();
      const steps = getAvailableSteps(value);
      const idx = steps.indexOf(state.activeStep);
      if (idx <= 0) {
        state.screen = "binder";
        state.activeValueId = null;
      } else {
        state.activeStep = steps[idx - 1];
        if (state.activeStep === "comic") {
          state.comicCutIndex = 0;
        }
      }
      render();
    } else if (action === "next-step") {
      const value = getValue(state.activeValueId);
      if (!value) return;
      // 만화 단계에서는 학생이 건너뛸 수 없음
      if (state.activeStep === "comic") return;
      const steps = getAvailableSteps(value);
      const idx = steps.indexOf(state.activeStep);
      if (idx >= 0 && idx < steps.length - 1) {
        state.activeStep = steps[idx + 1];
        render();
      }
    } else if (action === "pick-mission-order") {
      const itemId = target.dataset.itemId;
      const valId = target.dataset.valueId || state.activeValueId || state.missionsActiveId;
      const value = getValue(valId);
      if (!value || !value.mission || value.mission.type !== "order" || !itemId) return;
      const m = value.mission;
      const ms = getMissionState(value);
      if (ms.solved || ms.placed.includes(itemId)) return;

      const expectedOrder = ms.placed.length + 1;
      const picked = m.items.find((it) => it.id === itemId);
      if (!picked) return;

      if (picked.order === expectedOrder) {
        ms.placed.push(itemId);
        ms.wrongId = null;
        if (ms.placed.length === m.items.length) {
          ms.solved = true;
          ms.statusKind = "done";
          ms.feedbackText = m.learned;
        } else {
          ms.statusKind = "step";
          ms.feedbackText = `${expectedOrder}단계를 잘 찾았어요! 다음 ${expectedOrder + 1}단계 카드를 눌러 보세요.`;
        }
        render();
      } else {
        ms.wrongId = itemId;
        ms.statusKind = "hint";
        ms.feedbackText = m.hint;
        render();
        triggerShake(`.mo-card-btn[data-item-id="${itemId}"]`);
      }
    } else if (action === "dismiss-mission-item") {
      const itemId = target.dataset.itemId;
      const valId = target.dataset.valueId || state.activeValueId || state.missionsActiveId;
      const value = getValue(valId);
      if (!value || !value.mission || value.mission.type !== "dismiss" || !itemId) return;
      const m = value.mission;
      const ms = getMissionState(value);
      if (ms.solved) return;

      const item = m.items.find((it) => it.id === itemId);
      if (!item) return;

      if (item.shouldDismiss) {
        ms.dismissed.add(itemId);
        ms.wrongId = null;
        const allDismissible = m.items.filter((it) => it.shouldDismiss);
        const remaining = allDismissible.filter((it) => !ms.dismissed.has(it.id)).length;
        if (remaining === 0) {
          ms.solved = true;
          ms.statusKind = "done";
          ms.feedbackText = m.learned;
        } else {
          ms.statusKind = "step";
          ms.feedbackText = `방해 알림을 닫았어요! (남은 방해 알림: ${remaining}개)`;
        }
        render();
      } else {
        ms.wrongId = itemId;
        ms.statusKind = "hint";
        ms.feedbackText = m.hint;
        render();
        triggerShake(`.mo-notif-item[data-item-id="${itemId}"]`);
      }
    } else if (action === "toggle-mission-item") {
      const itemId = target.dataset.itemId;
      const valId = target.dataset.valueId || state.activeValueId || state.missionsActiveId;
      const value = getValue(valId);
      if (!value || !value.mission || value.mission.type !== "toggle" || !itemId) return;
      const m = value.mission;
      const ms = getMissionState(value);
      if (ms.solved) return;

      const item = m.items.find((it) => it.id === itemId);
      if (!item) return;

      const nextState = !ms.toggles[itemId];
      ms.toggles[itemId] = nextState;

      if (nextState) {
        if (item.shouldBeOn) {
          ms.wrongId = null;
          const allGood = m.items.filter((it) => it.shouldBeOn);
          const allBad = m.items.filter((it) => !it.shouldBeOn);
          const goodAllOn = allGood.every((it) => ms.toggles[it.id]);
          const badAllOff = allBad.every((it) => !ms.toggles[it.id]);
          if (goodAllOn && badAllOff) {
            ms.solved = true;
            ms.statusKind = "done";
            ms.feedbackText = m.learned;
          } else {
            ms.statusKind = "step";
            const remain = allGood.filter((it) => !ms.toggles[it.id]).length;
            ms.feedbackText = `좋은 배려 설정이에요! (남은 배려 설정: ${remain}개)`;
          }
          render();
        } else {
          ms.wrongId = itemId;
          ms.statusKind = "hint";
          ms.feedbackText = m.hint;
          render();
          triggerShake(`.mo-toggle-row [data-item-id="${itemId}"]`);
        }
      } else {
        ms.wrongId = null;
        const allGood = m.items.filter((it) => it.shouldBeOn);
        const allBad = m.items.filter((it) => !it.shouldBeOn);
        const goodAllOn = allGood.every((it) => ms.toggles[it.id]);
        const badAllOff = allBad.every((it) => !ms.toggles[it.id]);
        if (goodAllOn && badAllOff) {
          ms.solved = true;
          ms.statusKind = "done";
          ms.feedbackText = m.learned;
        } else {
          ms.statusKind = "guide";
        }
        render();
      }
    } else if (action === "mask-mission-item") {
      const itemId = target.dataset.itemId;
      const valId = target.dataset.valueId || state.activeValueId || state.missionsActiveId;
      const value = getValue(valId);
      if (!value || !value.mission || value.mission.type !== "mask" || !itemId) return;
      const m = value.mission;
      const ms = getMissionState(value);
      if (ms.solved) return;

      const item = m.items.find((it) => it.id === itemId);
      if (!item) return;

      if (item.shouldMask) {
        ms.masked.add(itemId);
        ms.wrongId = null;
        const allSensitive = m.items.filter((it) => it.shouldMask);
        const remaining = allSensitive.filter((it) => !ms.masked.has(it.id)).length;
        if (remaining === 0) {
          ms.solved = true;
          ms.statusKind = "done";
          ms.feedbackText = m.learned;
        } else {
          ms.statusKind = "step";
          ms.feedbackText = `개인정보를 안전하게 가렸어요! (남은 개인정보: ${remaining}개)`;
        }
        render();
      } else {
        ms.wrongId = itemId;
        ms.statusKind = "hint";
        ms.feedbackText = m.hint;
        render();
        triggerShake(`.mo-photo-tag[data-item-id="${itemId}"]`);
      }
    } else if (action === "attach-mission-sticker") {
      const itemId = target.dataset.itemId;
      const valId = target.dataset.valueId || state.activeValueId || state.missionsActiveId;
      attachStickerLogic(valId, itemId);
    } else if (action === "toggle-promise") {
      const idx = Number(target.dataset.promiseIdx);
      if (!state.activeValueId || Number.isNaN(idx)) return;
      const set = getCheckedSet(state.activeValueId);
      if (set.has(idx)) {
        set.delete(idx);
      } else {
        set.add(idx);
      }
      render();
    } else if (action === "go-reveal") {
      if (!state.activeValueId) return;
      state.packOpened = false;
      state.screen = "reveal";
      render();
    } else if (action === "flip-reveal" || action === "open-pack") {
      flipRevealCardInPlace();
    } else if (action === "go-certificate") {
      if (state.collected.size < DATA.values.length) return;
      state.certStatus = { text: "", kind: "" };
      state.screen = "certificate";
      render();
    } else if (action === "clear-signature") {
      clearSignaturePad();
    } else if (action === "download-cert") {
      downloadCertificatePng();
    } else if (action === "go-comics") {
      clearComicTimer();
      state.comicsActiveId = null;
      state.comicCutIndex = 0;
      state.screen = "comics";
      render();
    } else if (action === "open-comic-viewer") {
      const valueId = target.dataset.valueId;
      const value = getValue(valueId);
      if (!value || !hasComic(value)) return;
      clearComicTimer();
      state.comicsActiveId = value.id;
      state.comicCutIndex = 0;
      state.screen = "comics";
      render();
    } else if (action === "close-comic-viewer") {
      clearComicTimer();
      state.comicsActiveId = null;
      state.comicCutIndex = 0;
      render();
    } else if (action === "go-missions") {
      clearComicTimer();
      state.missionsActiveId = null;
      state.screen = "missions";
      render();
    } else if (action === "open-mission-viewer") {
      const valueId = target.dataset.valueId;
      const value = getValue(valueId);
      if (!value || !hasMission(value)) return;
      clearComicTimer();
      state.missionsActiveId = value.id;
      state.screen = "missions";
      render();
    } else if (action === "close-mission-viewer") {
      clearComicTimer();
      state.missionsActiveId = null;
      state.screen = "missions";
      render();
    } else if (action === "go-stickers") {
      state.stickerStatus = { text: "", kind: "" };
      state.screen = "stickers";
      render();
    } else if (action === "print-stickers") {
      window.print();
    } else if (action === "download-stickers") {
      downloadStickersPng();
    } else if (action === "open-card-modal") {
      const valueId = target.dataset.valueId;
      if (valueId && state.collected.has(valueId)) {
        state.modal = { type: "card", valueId };
        renderModal();
      }
    } else if (action === "close-modal") {
      state.modal = null;
      renderModal();
    } else if (action === "confirm-reset") {
      state.modal = { type: "resetConfirm" };
      renderModal();
    } else if (action === "toggle-sound") {
      state.soundEnabled = !state.soundEnabled;
      updateSoundToggleUI();
      if (getActiveComicContext()) {
        startComicAutoPlay();
      }
    } else if (action === "reset-all") {
      resetAll();
    }
  });

  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && state.modal) {
      state.modal = null;
      renderModal();
    }
  });

  // 최초 실행
  render();
})();

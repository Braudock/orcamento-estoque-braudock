(() => {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const PIX_KEY = "braudock@gmail.com";
  const WHATS = "5511997437637";

  let allProducts = [];
  let prodBySku = new Map();
  let videoItems = [];
  let compareList = [];

  /* Toast helper (reuses existing #toast) */
  function showToast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("on");
    clearTimeout(t._h);
    t._h = setTimeout(() => t.classList.remove("on"), 2600);
  }

  /* Trigger add-to-cart through existing storefront delegated button */
  function addSkuToCart(sku) {
    const existing = document.querySelector(`[data-add="${CSS.escape(sku)}"]`);
    if (existing) {
      existing.click();
      return;
    }
    const tmp = document.createElement("button");
    tmp.type = "button";
    tmp.dataset.add = sku;
    tmp.hidden = true;
    document.body.appendChild(tmp);
    tmp.click();
    tmp.remove();
  }

  /* Light-dismiss fallback for new <dialog closedby="any"> elements */
  function bindDialogDismiss(dlg) {
    if (!dlg || "closedBy" in HTMLDialogElement.prototype) return;
    const outside = (e) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let downOut = false;
    dlg.addEventListener("pointerdown", (e) => { downOut = outside(e); });
    dlg.addEventListener("pointerup", (e) => { if (downOut && outside(e)) dlg.close(); });
  }

  /* -------------------------------------------------------------------
     1. Scroll Progress Indicator fallback (MWG scroll-progress-indicator)
     ------------------------------------------------------------------- */
  const progressBar = $("#scrollProgress");
  if (progressBar && !reducedMotion() && !CSS.supports("animation-timeline", "scroll()")) {
    const updateScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progressBar.style.transform = `scaleX(${pct})`;
    };
    window.addEventListener("scroll", updateScroll, { passive: true });
    updateScroll();
  }

  /* -------------------------------------------------------------------
     2. Sync Header Cart Count & Click
     ------------------------------------------------------------------- */
  const hdrQtd = $("#hdrQtdCarrinho");
  const baseQtd = $("#qtdCarrinho");
  const hdrCartBtn = $("#hdrCartBtn");
  if (hdrQtd && baseQtd) {
    const syncQtd = () => { hdrQtd.textContent = baseQtd.textContent || "0"; };
    syncQtd();
    new MutationObserver(syncQtd).observe(baseQtd, { childList: true, characterData: true, subtree: true });
  }
  if (hdrCartBtn) {
    hdrCartBtn.addEventListener("click", () => {
      const c = $("#carrinho"); if (c) { c.classList.add("on"); c.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" }); }
    });
  }

  /* -------------------------------------------------------------------
     3. Hero 3D Interactive Showcase Stage
     ------------------------------------------------------------------- */
  const stageDeck = $("#stageDeck");
  const heroStage = $("#heroStage");
  if (stageDeck && heroStage && !reducedMotion()) {
    heroStage.addEventListener("pointermove", (e) => {
      const r = heroStage.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      stageDeck.style.setProperty("--rx", `${(-ny * 11).toFixed(2)}deg`);
      stageDeck.style.setProperty("--ry", `${(nx * 14).toFixed(2)}deg`);
    });
    heroStage.addEventListener("pointerleave", () => {
      stageDeck.style.setProperty("--rx", "0deg");
      stageDeck.style.setProperty("--ry", "0deg");
    });
  }
  if (stageDeck) {
    stageDeck.addEventListener("click", (e) => {
      const card = e.target.closest("[data-stage-sku]");
      if (!card) return;
      const sku = card.dataset.stageSku;
      const vidIdx = videoItems.findIndex((p) => p.sku === sku);
      if (vidIdx >= 0) {
        openReels(vidIdx);
      } else {
        addSkuToCart(sku);
      }
    });
  }

  /* -------------------------------------------------------------------
     4. Reels / Stories Fullscreen Showroom (13 real MP4 demo videos)
     ------------------------------------------------------------------- */
  const storiesRail = $("#storiesRail");
  const reelsModal = $("#reelsModal");
  const reelsVideo = $("#reelsVideo");
  const reelsProgress = $("#reelsProgress");
  const reelsThumb = $("#reelsThumb");
  const reelsName = $("#reelsName");
  const reelsPrice = $("#reelsPrice");
  const reelsSku = $("#reelsSku");
  const reelsAddBtn = $("#reelsAddBtn");
  const reelsWhatsLink = $("#reelsWhatsLink");
  const reelsMuteBtn = $("#reelsMuteBtn");
  let reelIndex = 0;

  function renderStories() {
    if (!storiesRail || !videoItems.length) return;
    storiesRail.innerHTML = videoItems.map((p, idx) => `
      <button type="button" class="story-item" data-reel-idx="${idx}" aria-label="Assistir story de ${esc(p.nome)}">
        <span class="story-ring">
          <img src="${esc(p.img)}" alt="${esc(p.nome)}" width="76" height="76" loading="lazy">
          <span class="story-play" aria-hidden="true">▶</span>
        </span>
        <span class="story-label">${esc(p.nome)}</span>
      </button>
    `).join("");

    storiesRail.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-reel-idx]");
      if (btn) openReels(Number(btn.dataset.reelIdx));
    });
  }

  function renderReelBars() {
    if (!reelsProgress) return;
    reelsProgress.innerHTML = videoItems.map((_, i) =>
      `<span class="${i < reelIndex ? "done" : (i === reelIndex ? "active" : "")}"></span>`
    ).join("");
  }

  function loadReel(idx) {
    if (!videoItems.length || !reelsVideo) return;
    reelIndex = (idx + videoItems.length) % videoItems.length;
    const p = videoItems[reelIndex];
    renderReelBars();
    reelsThumb.src = p.img;
    reelsThumb.alt = p.nome;
    reelsName.textContent = p.nome;
    reelsSku.textContent = `${p.sku} • ${p.categoria}`;
    reelsPrice.textContent = p.preco != null ? `${brl(p.preco)} à vista` : "Preço sob consulta";
    reelsAddBtn.textContent = p.preco != null ? "+ Adicionar" : "Cotar item";
    reelsAddBtn.dataset.sku = p.sku;
    const msg = encodeURIComponent(`Olá, BRAUDOCK STORE! Vi o vídeo de ${p.nome} (${p.sku}) e quero mais informações.`);
    reelsWhatsLink.href = `https://wa.me/${WHATS}?text=${msg}`;

    reelsVideo.poster = p.img;
    reelsVideo.src = p.video;
    reelsVideo.play().catch(() => {});
  }

  function openReels(idx = 0) {
    if (!reelsModal || !videoItems.length) return;
    if (typeof reelsModal.showModal === "function") {
      reelsModal.showModal();
    }
    loadReel(idx);
  }

  if (reelsModal) {
    bindDialogDismiss(reelsModal);
    $("#reelsCloseBtn")?.addEventListener("click", () => reelsModal.close());
    $("#reelsPrevBtn")?.addEventListener("click", () => loadReel(reelIndex - 1));
    $("#reelsNextBtn")?.addEventListener("click", () => loadReel(reelIndex + 1));
    reelsMuteBtn?.addEventListener("click", () => {
      reelsVideo.muted = !reelsVideo.muted;
      reelsMuteBtn.textContent = reelsVideo.muted ? "🔇" : "🔊";
      reelsMuteBtn.setAttribute("aria-label", reelsVideo.muted ? "Ativar som" : "Silenciar vídeo");
    });
    reelsAddBtn?.addEventListener("click", () => {
      if (reelsAddBtn.dataset.sku) addSkuToCart(reelsAddBtn.dataset.sku);
    });
    reelsVideo?.addEventListener("timeupdate", () => {
      const bar = reelsProgress?.querySelector("span.active");
      if (bar && reelsVideo.duration > 0) {
        bar.style.setProperty("--prog", `${(reelsVideo.currentTime / reelsVideo.duration) * 100}%`);
      }
    });
    reelsVideo?.addEventListener("ended", () => loadReel(reelIndex + 1));
    reelsModal.addEventListener("close", () => {
      reelsVideo.pause();
      reelsVideo.removeAttribute("src");
      reelsVideo.load();
    });
    reelsModal.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") loadReel(reelIndex + 1);
      if (e.key === "ArrowLeft") loadReel(reelIndex - 1);
    });
    let touchStartX = null;
    reelsModal.addEventListener("touchstart", (e) => { touchStartX = e.touches[0].clientX; }, { passive: true });
    reelsModal.addEventListener("touchend", (e) => {
      if (touchStartX == null) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) > 52) loadReel(dx < 0 ? reelIndex + 1 : reelIndex - 1);
    }, { passive: true });
  }

  /* -------------------------------------------------------------------
     5. Assistente Braudock — Monte sua Missão (Smart Matcher)
     ------------------------------------------------------------------- */
  const MISSIONS = [
    { id: "jogar", label: "🎮 Jogar na TV", cats: ["Games"], kws: ["game", "controle", "xbox", "ps2", "ps3", "headset", "vr", "teclado mecanico"] },
    { id: "cinema", label: "🎬 Cinema em casa", cats: ["Cinema & Telas"], kws: ["projetor", "monitor", "dvd", "caixa", "som"] },
    { id: "seguranca", label: "🔒 Proteger casa/loja", cats: ["Segurança"], kws: ["camera", "baba", "lampada", "externa", "wifi"] },
    { id: "auto", label: "🚗 Carro & moto", cats: ["Automotivo"], kws: ["compressor", "multimidia", "carregador veicular", "transmissor", "led", "capacete"] },
    { id: "ferramentas", label: "🔧 Ferramentas", cats: ["Ferramentas & Negócios"], kws: ["soquete", "chave", "lanterna", "leitor", "impressora"] },
    { id: "beleza", label: "💇 Beleza & saúde", cats: ["Beleza & Saúde"], kws: ["escova", "secador", "chapinha", "modelador", "barbeador", "massageador", "depilador"] },
    { id: "pet", label: "🐶 Pet", cats: ["Pet"], kws: ["pet", "tosa"] },
    { id: "camping", label: "⛺ Emergência & pesca", cats: ["Iluminação", "Pesca & Lazer"], kws: ["lanterna", "pesca", "isca", "solar", "emergencia", "power bank"] },
    { id: "office", label: "💻 Home office", cats: ["Informática & Tech"], kws: ["monitor", "teclado", "mesa", "microfone", "fonte", "stylus"] },
    { id: "presentes", label: "🎁 Presentes", cats: ["Variedades & Presentes", "Áudio"], kws: ["boneca", "astronauta", "projetor", "caixa", "canetinha", "fone", "difusor"] }
  ];

  const missaoChips = $("#missaoChips");
  const missaoResults = $("#missaoResults");
  const missaoBudget = $("#missaoBudget");
  const missaoBudgetVal = $("#missaoBudgetVal");
  const missaoSoPreco = $("#missaoSoPreco");
  const missaoSummaryText = $("#missaoSummaryText");
  const missaoAddAllBtn = $("#missaoAddAllBtn");
  let activeMission = "seguranca";
  let currentCombo = [];

  function renderMissionChips() {
    if (!missaoChips) return;
    missaoChips.innerHTML = MISSIONS.map((m) =>
      `<button type="button" class="missao-chip" data-mission="${m.id}" aria-pressed="${m.id === activeMission}">${esc(m.label)}</button>`
    ).join("");
    missaoChips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mission]");
      if (!btn) return;
      activeMission = btn.dataset.mission;
      $$(".missao-chip").forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.mission === activeMission)));
      computeMission();
    });
  }

  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const hasKw = (text, kw) => new RegExp(`(^|[^a-z0-9])${escRe(kw)}([^a-z0-9]|$)`, "i").test(text);

  function computeMission() {
    if (!missaoResults || !allProducts.length) return;
    const m = MISSIONS.find((x) => x.id === activeMission) || MISSIONS[0];
    const maxBudget = Number(missaoBudget?.value || 1000);
    const unlimited = maxBudget >= 1000;
    if (missaoBudgetVal) missaoBudgetVal.textContent = unlimited ? "Sem limite" : `Até ${brl(maxBudget)}`;
    const soPreco = missaoSoPreco ? missaoSoPreco.checked : true;

    const scored = [];
    allProducts.forEach((p) => {
      if (p.duplicado) return;
      if (soPreco && p.preco == null) return;
      if (!unlimited && p.preco != null && p.preco > maxBudget) return;
      let score = 0;
      const nameHay = norm(p.nome);
      const descHay = norm(p.desc);
      if (m.cats.includes(p.categoria)) score += 6;
      m.kws.forEach((kw) => { if (hasKw(nameHay, kw)) score += 5; });
      if (score === 0) return;
      m.kws.forEach((kw) => { if (hasKw(descHay, kw)) score += 1.5; });
      if (p.destaque) score += 3;
      if (p.video) score += 2.5;
      if (p.preco != null) score += 1.5;
      scored.push({ p, score });
    });

    scored.sort((a, b) => b.score - a.score || (a.p.preco ?? 9999) - (b.p.preco ?? 9999));
    currentCombo = scored.slice(0, 4).map((x) => x.p);

    if (!currentCombo.length) {
      missaoResults.innerHTML = `<p style="color:var(--muted);grid-column:1/-1;margin:6px 0">Nenhum item encontrado nesse orçamento. Aumente o limite ou desmarque "Só com preço definido".</p>`;
      missaoSummaryText.innerHTML = `Ajuste o filtro para montar seu combo.`;
      missaoAddAllBtn.disabled = true;
      return;
    }

    missaoAddAllBtn.disabled = false;
    missaoResults.innerHTML = currentCombo.map((p) => {
      const reasons = [];
      if (p.video) reasons.push("▶ Tem vídeo");
      if (p.destaque) reasons.push("★ Destaque");
      else if (p.estoque) reasons.push(`Est. ref.: ${p.estoque}`);
      return `
        <div class="missao-card">
          <img src="${esc(p.img)}" alt="${esc(p.nome)}" width="240" height="240" loading="lazy">
          <span class="missao-reason">${esc(reasons.join(" • ") || p.categoria)}</span>
          <strong>${esc(p.nome)}</strong>
          <div class="missao-price">${p.preco != null ? esc(brl(p.preco)) : "Sob consulta"}</div>
          <button type="button" class="btn sm${p.preco == null ? " quote" : ""}" data-missao-add="${esc(p.sku)}">${p.preco != null ? "+ Carrinho" : "+ Cotar"}</button>
        </div>
      `;
    }).join("");

    const comboSum = currentCombo.reduce((s, p) => s + (p.preco || 0), 0);
    const nPrice = currentCombo.filter((p) => p.preco != null).length;
    const nConsult = currentCombo.length - nPrice;
    const capNote = unlimited ? "antes do frete" : `máx. ${brl(maxBudget)}/item, antes do frete`;
    missaoSummaryText.innerHTML = nPrice
      ? `Seleção de <strong>${currentCombo.length} itens</strong>: <strong>${esc(brl(comboSum))}</strong>${nConsult ? ` + ${nConsult} sob consulta` : ""} (${esc(capNote)})`
      : `Seleção de <strong>${currentCombo.length} itens sob consulta</strong>`;
  }

  missaoBudget?.addEventListener("input", computeMission);
  missaoSoPreco?.addEventListener("change", computeMission);
  missaoResults?.addEventListener("click", (e) => {
    const b = e.target.closest("[data-missao-add]");
    if (b) addSkuToCart(b.dataset.missaoAdd);
  });
  missaoAddAllBtn?.addEventListener("click", () => {
    if (!currentCombo.length) return;
    currentCombo.forEach((p) => addSkuToCart(p.sku));
    showToast(`✨ ${currentCombo.length} itens da missão adicionados ao carrinho!`);
    const c = $("#carrinho"); if (c) { c.classList.add("on"); c.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth" }); }
  });

  /* -------------------------------------------------------------------
     6. Side-by-Side Product Comparator (up to 3 items)
     ------------------------------------------------------------------- */
  const compareTray = $("#compareTray");
  const compareThumbs = $("#compareThumbs");
  const compareOpenBtn = $("#compareOpenBtn");
  const compareClearBtn = $("#compareClearBtn");
  const compareModal = $("#compareModal");
  const compareBody = $("#compareBody");

  function injectCompareButtons() {
    $$("#grid .card").forEach((card) => {
      if (card.querySelector(".compare-toggle")) return;
      const addBtn = card.querySelector("[data-add]");
      if (!addBtn) return;
      const sku = addBtn.dataset.add;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "compare-toggle";
      btn.dataset.compareSku = sku;
      const active = compareList.includes(sku);
      btn.setAttribute("aria-pressed", String(active));
      btn.innerHTML = active
        ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg> Comparando`
        : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg> Comparar`;
      const extra = card.querySelector(".info-extra");
      if (extra) extra.insertAdjacentElement("beforebegin", btn);
      else card.querySelector(".corpo")?.appendChild(btn);
    });
  }

  function updateCompareUI() {
    $$(".compare-toggle").forEach((btn) => {
      const active = compareList.includes(btn.dataset.compareSku);
      btn.setAttribute("aria-pressed", String(active));
      btn.innerHTML = active
        ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg> Comparando`
        : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1ZM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg> Comparar`;
    });
    if (!compareTray) return;
    if (!compareList.length) {
      compareTray.hidden = true;
      return;
    }
    compareTray.hidden = false;
    compareThumbs.innerHTML = compareList.map((sku) => {
      const p = prodBySku.get(sku);
      return p ? `<img src="${esc(p.img)}" alt="${esc(p.nome)}" title="${esc(p.nome)}">` : "";
    }).join("");
    compareOpenBtn.textContent = `Comparar (${compareList.length})`;
  }

  function openCompareModal() {
    if (!compareModal || !compareList.length) return;
    const items = compareList.map((s) => prodBySku.get(s)).filter(Boolean);
    compareBody.innerHTML = `
      <div class="table-wrap">
        <table class="compare-table">
          <thead>
            <tr>
              <th scope="col">Critério</th>
              ${items.map((p) => `<th scope="col">${esc(p.nome)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Foto</th>
              ${items.map((p) => `<td><img src="${esc(p.img)}" alt="${esc(p.nome)}"></td>`).join("")}
            </tr>
            <tr>
              <th scope="row">SKU</th>
              ${items.map((p) => `<td><code>${esc(p.sku)}</code></td>`).join("")}
            </tr>
            <tr>
              <th scope="row">Categoria</th>
              ${items.map((p) => `<td>${esc(p.categoria)}</td>`).join("")}
            </tr>
            <tr>
              <th scope="row">Preço à vista</th>
              ${items.map((p) => `<td>${p.preco != null ? esc(brl(p.preco)) : "Sob consulta"}</td>`).join("")}
            </tr>
            <tr>
              <th scope="row">Vídeo demo</th>
              ${items.map((p) => `<td>${p.video ? "✔ Sim" : "Não disponível"}</td>`).join("")}
            </tr>
            <tr>
              <th scope="row">Estoque ref.</th>
              ${items.map((p) => `<td>${p.estoque != null ? esc(p.estoque + " un.") : "Confirmar"}</td>`).join("")}
            </tr>
            <tr>
              <th scope="row">Observação</th>
              ${items.map((p) => `<td>${esc(p.aviso || (p.digital ? "Item digital (sem frete)" : "—"))}</td>`).join("")}
            </tr>
            <tr>
              <th scope="row">Ação</th>
              ${items.map((p) => `<td><button type="button" class="btn sm${p.preco == null ? " quote" : ""}" data-cmp-add="${esc(p.sku)}">${p.preco != null ? "Adicionar" : "Cotar"}</button></td>`).join("")}
            </tr>
          </tbody>
        </table>
      </div>
    `;
    compareModal.showModal();
  }

  document.addEventListener("click", (e) => {
    const cmpBtn = e.target.closest("[data-compare-sku]");
    if (cmpBtn) {
      const sku = cmpBtn.dataset.compareSku;
      const idx = compareList.indexOf(sku);
      if (idx >= 0) {
        compareList.splice(idx, 1);
      } else {
        if (compareList.length >= 3) {
          showToast("Você pode comparar até 3 produtos por vez.");
          return;
        }
        compareList.push(sku);
      }
      updateCompareUI();
      return;
    }
    const cmpAdd = e.target.closest("[data-cmp-add]");
    if (cmpAdd) {
      addSkuToCart(cmpAdd.dataset.cmpAdd);
      compareModal?.close();
    }
  });

  if (compareModal) {
    bindDialogDismiss(compareModal);
    $("#compareCloseBtn")?.addEventListener("click", () => compareModal.close());
  }
  compareOpenBtn?.addEventListener("click", openCompareModal);
  compareClearBtn?.addEventListener("click", () => { compareList = []; updateCompareUI(); });

  const gridEl = $("#grid");
  if (gridEl) {
    new MutationObserver(injectCompareButtons).observe(gridEl, { childList: true });
  }

  /* -------------------------------------------------------------------
     7. Spotlight Instant Search (Ctrl+K or /)
     ------------------------------------------------------------------- */
  const spotlightModal = $("#spotlightModal");
  const spotInput = $("#spotInput");
  const spotList = $("#spotList");
  const hdrSearchBtn = $("#hdrSearchBtn");

  function renderSpotlight(query) {
    if (!spotList) return;
    const q = norm(query);
    const hits = allProducts.filter((p) => {
      if (!q) return p.destaque || p.video || p.preco != null;
      return norm(`${p.sku} ${(p.refs || []).join(" ")} ${p.nome} ${p.categoria} ${p.desc}`).includes(q);
    }).slice(0, 12);

    if (!hits.length) {
      spotList.innerHTML = `<p style="padding:20px;text-align:center;color:var(--muted)">Nenhum item encontrado para "${esc(query)}".</p>`;
      return;
    }

    spotList.innerHTML = hits.map((p) => `
      <div class="spot-row">
        <img src="${esc(p.img)}" alt="${esc(p.nome)}" width="48" height="48">
        <div class="spot-row-info">
          <strong>${esc(p.nome)}</strong>
          <small>${esc(p.sku)} • ${esc(p.categoria)} • ${p.preco != null ? esc(brl(p.preco)) : "Sob consulta"}</small>
        </div>
        <div class="spot-row-actions">
          ${p.video ? `<button type="button" class="hdr-icon-btn" data-spot-video="${esc(p.sku)}" aria-label="Ver vídeo de ${esc(p.nome)}">▶</button>` : ""}
          <button type="button" class="btn sm${p.preco == null ? " quote" : ""}" data-spot-add="${esc(p.sku)}">${p.preco != null ? "+" : "Cotar"}</button>
        </div>
      </div>
    `).join("");
  }

  function openSpotlight() {
    if (!spotlightModal) return;
    spotlightModal.showModal();
    spotInput.value = "";
    renderSpotlight("");
    spotInput.focus();
  }

  if (spotlightModal) {
    bindDialogDismiss(spotlightModal);
    hdrSearchBtn?.addEventListener("click", openSpotlight);
    $("#spotCloseBtn")?.addEventListener("click", () => spotlightModal.close());
    spotInput?.addEventListener("input", () => renderSpotlight(spotInput.value));
    spotList?.addEventListener("click", (e) => {
      const add = e.target.closest("[data-spot-add]");
      if (add) { addSkuToCart(add.dataset.spotAdd); return; }
      const vid = e.target.closest("[data-spot-video]");
      if (vid) {
        const vi = videoItems.findIndex((x) => x.sku === vid.dataset.spotVideo);
        spotlightModal.close();
        if (vi >= 0) openReels(vi);
      }
    });

    document.addEventListener("keydown", (e) => {
      const tag = (document.activeElement?.tagName || "").toLowerCase();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        spotlightModal.open ? spotlightModal.close() : openSpotlight();
      } else if (e.key === "/" && !["input", "textarea", "select"].includes(tag) && !spotlightModal.open && !reelsModal?.open) {
        e.preventDefault();
        openSpotlight();
      }
    });
  }

  /* -------------------------------------------------------------------
     8. Live Freight Tier Meter & Digital-Only Cart Sync
     ------------------------------------------------------------------- */
  const kmInput = $("#km");
  const urgenteInput = $("#urgente");
  const freteSteps = $$(".frete-step");
  const freteMeter = $(".frete-meter");
  const freteMeterLabel = $("#freteMeterLabel");

  function isDigitalOnlyCart() {
    return ($("#rFrete")?.textContent || "").trim() === "Não se aplica";
  }

  function updateFreightMeter() {
    if (!freteSteps.length || !kmInput) return;
    const digitalOnly = isDigitalOnlyCart();
    if (urgenteInput) {
      urgenteInput.disabled = digitalOnly;
      urgenteInput.closest(".check")?.classList.toggle("is-disabled", digitalOnly);
    }
    if (freteMeter) freteMeter.classList.toggle("is-digital", digitalOnly);
    if (digitalOnly) {
      freteSteps.forEach((el) => el.classList.remove("active"));
      if (freteMeterLabel) freteMeterLabel.textContent = "Não se aplica (item digital)";
      return;
    }
    const raw = String(kmInput.value || "").trim().replace(",", ".");
    const v = /^\d*\.?\d+$/.test(raw) ? parseFloat(raw) : NaN;
    let activeTier = -1;
    let label = "Informe a distância";
    if (Number.isFinite(v) && v > 0) {
      if (v <= 3) { activeTier = 0; label = "Faixa 1 • R$ 12,00"; }
      else if (v <= 8) { activeTier = 1; label = "Faixa 2 • até 8 km"; }
      else if (v <= 15) { activeTier = 2; label = "Faixa 3 • até 15 km"; }
      else if (v <= 25) { activeTier = 3; label = "Faixa 4 • até 25 km"; }
      else { activeTier = 4; label = "Sob consulta (>25 km)"; }
    }
    freteSteps.forEach((el, i) => el.classList.toggle("active", i === activeTier));
    if (freteMeterLabel) freteMeterLabel.textContent = label;
  }

  if (kmInput) {
    kmInput.addEventListener("input", updateFreightMeter);
    setTimeout(updateFreightMeter, 400);
  }

  /* -------------------------------------------------------------------
     9. Real Client-Side EMVCo Pix BR Code Generator (CRC16-CCITT)
        + Auto-invalidation on cart/freight changes + safety guards
     ------------------------------------------------------------------- */
  function emvField(id, val) {
    const str = String(val);
    return id + String(str.length).padStart(2, "0") + str;
  }

  function crc16ccitt(payload) {
    let crc = 0xFFFF;
    for (let i = 0; i < payload.length; i++) {
      crc ^= payload.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, "0");
  }

  function gerarPixBRCode(valor, txid) {
    const safeTxid = String(txid || "BRAUDOCK").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
    const merchantAccount = emvField("26", emvField("00", "br.gov.bcb.pix") + emvField("01", PIX_KEY));
    let payload =
      emvField("00", "01") +
      emvField("01", "12") +
      merchantAccount +
      emvField("52", "0000") +
      emvField("53", "986");
    if (Number.isFinite(valor) && valor > 0) {
      payload += emvField("54", valor.toFixed(2));
    }
    payload +=
      emvField("58", "BR") +
      emvField("59", "BRAUDOCK STORE") +
      emvField("60", "SAO PAULO") +
      emvField("62", emvField("05", safeTxid)) +
      "6304";
    return payload + crc16ccitt(payload);
  }

  function parseBRL(text) {
    const m = String(text || "").match(/R\$\s*([\d.]+,\d{2})/);
    return m ? parseFloat(m[1].replace(/\./g, "").replace(",", ".")) : 0;
  }

  const btnGerarPix = $("#btnGerarPix");
  const btnShareCart = $("#btnShareCart");
  const pixBrcodeBox = $("#pixBrcodeBox");
  const pixBrcodeText = $("#pixBrcodeText");
  const pixStaleNote = $("#pixStaleNote");
  const btnCopiarBrcode = $("#btnCopiarBrcode");
  let lastPixSignature = "";

  btnShareCart?.addEventListener("click", async () => {
    try {
      const saved = JSON.parse(localStorage.getItem("braudock-carrinho") || "{}");
      const entries = Object.entries(saved).filter(([, q]) => Number(q) > 0);
      if (!entries.length) {
        showToast("Carrinho vazio — adicione itens para compartilhar.");
        return;
      }
      const qs = new URLSearchParams();
      qs.set("pedido", entries.map(([id, q]) => `${id}:${Math.floor(Number(q))}`).join(","));
      const kmVal = (kmInput?.value || "").trim();
      if (kmVal) qs.set("km", kmVal);
      if (urgenteInput?.checked) qs.set("u", "1");
      const shareUrl = `${location.origin}${location.pathname}?${qs.toString()}#carrinho`;
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch {
        const ta = document.createElement("textarea");
        ta.value = shareUrl;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      showToast("Link do carrinho copiado!");
    } catch {
      showToast("Não foi possível gerar o link do carrinho.");
    }
  });

  function getCartStateForPix() {
    const qtd = Number($("#qtdCarrinho")?.textContent || "0");
    const sub = parseBRL($("#rSub")?.textContent);
    const total = parseBRL($("#rTotal")?.textContent);
    const hasConsulta = !($("#rowConsulta")?.hidden ?? true);
    const signature = `${qtd}|${sub.toFixed(2)}|${total.toFixed(2)}|${$("#rFrete")?.textContent || ""}|${hasConsulta}`;
    return { qtd, sub, total, hasConsulta, signature };
  }

  function syncPixState() {
    const st = getCartStateForPix();
    updateFreightMeter();
    if (btnShareCart) btnShareCart.hidden = st.qtd <= 0;
    const canGenerate = st.qtd > 0 && st.sub > 0 && st.total > 0;
    if (btnGerarPix) {
      btnGerarPix.disabled = !canGenerate;
      btnGerarPix.title = canGenerate
        ? (st.hasConsulta ? "Gera Pix parcial apenas dos itens com preço definido + frete." : "Gera Pix Copia e Cola com o total estimado.")
        : "Adicione pelo menos um item com preço definido para gerar o Pix.";
    }
    if (pixBrcodeBox && !pixBrcodeBox.hidden && st.signature !== lastPixSignature) {
      pixBrcodeBox.hidden = true;
      if (pixBrcodeText) pixBrcodeText.value = "";
      if (pixStaleNote) {
        pixStaleNote.hidden = !canGenerate;
        pixStaleNote.textContent = canGenerate
          ? "Carrinho ou frete alterado — gere um novo Pix BR Code atualizado."
          : "";
      }
    } else if (pixStaleNote && !canGenerate) {
      pixStaleNote.hidden = true;
      pixStaleNote.textContent = "";
    }
  }

  btnGerarPix?.addEventListener("click", () => {
    const st = getCartStateForPix();
    if (st.qtd <= 0) {
      showToast("Adicione ao menos um produto antes de gerar o Pix.");
      return;
    }
    if (st.sub <= 0) {
      showToast("Itens sob consulta precisam de confirmação de preço no WhatsApp antes do Pix.");
      return;
    }
    const txMatch = ($("#numSolicitacao")?.textContent || "").match(/BRD-[A-Z0-9-]+/);
    const txid = txMatch ? txMatch[0] : "BRAUDOCK";
    const code = gerarPixBRCode(st.total, txid);
    pixBrcodeText.value = code;
    pixBrcodeBox.hidden = false;
    if (pixStaleNote) { pixStaleNote.hidden = true; pixStaleNote.textContent = ""; }
    lastPixSignature = st.signature;
    showToast(st.hasConsulta
      ? `Pix parcial gerado (${brl(st.total)}) — exclui itens sob consulta.`
      : `Pix BR Code gerado (${brl(st.total)})!`);
  });

  btnCopiarBrcode?.addEventListener("click", async () => {
    const code = pixBrcodeText?.value || "";
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      pixBrcodeText.select();
      document.execCommand("copy");
    }
    showToast("Pix Copia e Cola copiado!");
  });

  // Watch cart total, subtotal, freight & count so Pix never stays stale
  ["#rTotal", "#rSub", "#rFrete", "#qtdCarrinho"].forEach((sel) => {
    const el = $(sel);
    if (el) {
      new MutationObserver(syncPixState).observe(el, { childList: true, characterData: true, subtree: true });
    }
  });
  const rowConsultaEl = $("#rowConsulta");
  if (rowConsultaEl) {
    new MutationObserver(syncPixState).observe(rowConsultaEl, { attributes: true, attributeFilter: ["hidden"] });
  }
  kmInput?.addEventListener("input", syncPixState);
  urgenteInput?.addEventListener("change", syncPixState);
  setTimeout(syncPixState, 450);

  /* -------------------------------------------------------------------
     Bootstrap from ./produtos.json
     ------------------------------------------------------------------- */
  async function init() {
    try {
      const resp = await fetch("./produtos.json");
      if (!resp.ok) return;
      allProducts = await resp.json();
      prodBySku = new Map(allProducts.map((p) => [p.sku, p]));
      videoItems = allProducts.filter((p) => Boolean(p.video));
      renderStories();
      renderMissionChips();
      computeMission();
      injectCompareButtons();
      updateFreightMeter();
    } catch (err) {
      console.error("Experiencia init:", err);
    }
  }

  init();
})();

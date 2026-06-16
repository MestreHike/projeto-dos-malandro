// ── Storage helpers ──
const storage = {
  get: (k, def = null) => {
    try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; }
  },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

// ── Pix config (lido dinamicamente do site_config) ──
function getPixChave() {
  const cfg = storage.get("site_config") || {};
  return cfg.pix_chave || "contato@suaperfumaria.com.br";
}

// ── Captura global de erros para o monitor de bugs ──
function logBug(msg, src, linha, coluna, err) {
  const bugs = storage.get("site_bugs", []);
  bugs.unshift({
    ts: new Date().toISOString(),
    msg: String(msg),
    src: String(src || ""),
    linha: linha || 0,
    coluna: coluna || 0,
    stack: err?.stack || "",
    url: location.pathname,
  });
  storage.set("site_bugs", bugs.slice(0, 100)); // mantém os últimos 100
}

window.onerror = (msg, src, linha, coluna, err) => {
  logBug(msg, src, linha, coluna, err);
  return false;
};

window.addEventListener("unhandledrejection", e => {
  logBug("Promise rejeitada: " + (e.reason?.message || e.reason), "", 0, 0, e.reason);
});

// ── Produtos ──
async function loadProdutos() {
  try {
    const r = await fetch("data/produtos.json");
    const base = await r.json();
    const extras = storage.get("admin_produtos", []);
    const all = [...base, ...extras];
    return all.filter(p => p.disponivel !== false);
  } catch {
    return storage.get("admin_produtos", []).filter(p => p.disponivel !== false);
  }
}

// ── Carrinho ──
const cart = {
  items: () => storage.get("cart", []),
  count: () => cart.items().reduce((s, i) => s + i.qty, 0),
  total: () => cart.items().reduce((s, i) => s + i.preco * i.qty, 0),
  add(produto, qty = 1) {
    const items = cart.items();
    const idx = items.findIndex(i => i.id === produto.id);
    if (idx >= 0) items[idx].qty += qty;
    else items.push({ ...produto, qty });
    storage.set("cart", items);
    updateCartBadge();
    toast(`${produto.nome} adicionado ao carrinho`);
  },
  remove(id) {
    storage.set("cart", cart.items().filter(i => i.id !== id));
    updateCartBadge();
  },
  clear() { storage.set("cart", []); updateCartBadge(); },
};

function updateCartBadge() {
  const el = document.getElementById("cart-count");
  if (el) el.textContent = cart.count();
}

// ── Modal de confirmação customizado ──
// Substitui confirm() nativo. Retorna Promise<boolean>.
// Uso: const ok = await modal({ titulo, mensagem, confirmLabel, tipo })
// tipo: "danger" (botão vermelho) | "warning" (botão dourado)
function modal({ titulo = "Confirmar", mensagem = "", confirmLabel = "Confirmar", cancelLabel = "Cancelar", tipo = "danger" } = {}) {
  return new Promise(resolve => {
    // Remove modal anterior se existir
    document.getElementById("custom-modal")?.remove();

    const overlay = document.createElement("div");
    overlay.id = "custom-modal";
    overlay.innerHTML = `
      <div class="modal-overlay" id="modal-overlay">
        <div class="modal-box" role="dialog" aria-modal="true">
          <div class="modal-header">
            <span class="modal-icon">${tipo === "danger" ? "⚠" : "❓"}</span>
            <h3 class="modal-titulo">${titulo}</h3>
          </div>
          <p class="modal-mensagem">${mensagem}</p>
          <div class="modal-btns">
            <button class="btn btn-outline" id="modal-cancel">${cancelLabel}</button>
            <button class="btn ${tipo === "danger" ? "btn-danger" : "btn-gold"}" id="modal-confirm">${confirmLabel}</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    // Foca o botão cancelar por padrão (mais seguro)
    requestAnimationFrame(() => document.getElementById("modal-cancel")?.focus());

    const cleanup = (result) => {
      overlay.querySelector(".modal-box").style.transform = "scale(0.96)";
      overlay.querySelector(".modal-box").style.opacity  = "0";
      setTimeout(() => { overlay.remove(); resolve(result); }, 150);
    };

    document.getElementById("modal-confirm").onclick = () => cleanup(true);
    document.getElementById("modal-cancel").onclick  = () => cleanup(false);
    // Fechar ao clicar no overlay escuro
    document.getElementById("modal-overlay").onclick = (e) => { if (e.target === e.currentTarget) cleanup(false); };
    // Fechar com Escape
    const onKey = (e) => { if (e.key === "Escape") { cleanup(false); document.removeEventListener("keydown", onKey); } };
    document.addEventListener("keydown", onKey);
  });
}

// ── Toast ──
function toast(msg) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2800);
}

// ── Format currency ──
const brl = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// ── Página: Catálogo (index.html) ──
async function initCatalog() {
  updateCartBadge();
  const grid = document.getElementById("products-grid");
  if (!grid) return;

  const produtos = await loadProdutos();

  if (!produtos.length) {
    grid.innerHTML = `<div class="empty-state"><div class="icon">🌸</div><h3>Nenhum produto disponível</h3><p>Volte em breve!</p></div>`;
    return;
  }

  grid.innerHTML = produtos.map(p => `
    <div class="product-card" onclick="location.href='produto.html?id=${p.id}'">
      <img src="${p.foto}" alt="${p.nome}" onerror="this.src='https://via.placeholder.com/400x200/1a1a1a/c9a96e?text=Perfume'">
      <div class="product-card-body">
        <h3>${p.nome}</h3>
        <div class="ml">${p.ml || 50}ml</div>
        <p>${p.descricao.substring(0, 80)}...</p>
      </div>
      <div class="product-card-footer">
        <span class="price">${brl(p.preco)}</span>
        <button class="btn btn-gold btn-sm" onclick="event.stopPropagation(); addToCartById(${p.id})">Pedir</button>
      </div>
    </div>
  `).join("");
}

async function addToCartById(id) {
  const produtos = await loadProdutos();
  const p = produtos.find(x => x.id === id);
  if (p) cart.add(p);
}

// ── Página: Produto (produto.html) ──
async function initProductDetail() {
  updateCartBadge();
  const id = parseInt(new URLSearchParams(location.search).get("id"));
  const produtos = await loadProdutos();
  const p = produtos.find(x => x.id === id);
  if (!p) { location.href = "index.html"; return; }

  document.title = `${p.nome} — Perfumaria`;
  document.getElementById("product-detail").innerHTML = `
    <img src="${p.foto}" alt="${p.nome}" onerror="this.src='https://via.placeholder.com/500x400/1a1a1a/c9a96e?text=${encodeURIComponent(p.nome)}'">
    <div class="info">
      <h1>${p.nome}</h1>
      <div class="ml">${p.ml || 50}ml · Parfum</div>
      <p style="color:var(--text-muted);line-height:1.7;margin:1rem 0">${p.descricao}</p>
      <div class="notas-box"><strong>Notas olfativas</strong>${p.notas}</div>
      <div class="detail-price">${brl(p.preco)}</div>
      <div class="qty-row">
        <label>Quantidade</label>
        <input type="number" id="qty" class="qty-input" value="1" min="1" max="10">
      </div>
      <button class="btn btn-gold" style="width:100%" onclick="addDetailToCart(${p.id})">Adicionar ao carrinho</button>
      <a href="index.html" style="display:block;text-align:center;margin-top:1rem;color:var(--text-muted);font-size:0.85rem">← Voltar ao catálogo</a>
    </div>
  `;

  window.addDetailToCart = async function(id) {
    const qty = parseInt(document.getElementById("qty").value) || 1;
    const produtos = await loadProdutos();
    const p = produtos.find(x => x.id === id);
    if (p) cart.add(p, qty);
  };
}

// ── Página: Carrinho (carrinho.html) ──
function initCart() {
  updateCartBadge();
  renderCartItems();
}

function renderCartItems() {
  const items = cart.items();
  const container = document.getElementById("cart-items");
  const emptyEl = document.getElementById("cart-empty");
  const summaryEl = document.getElementById("cart-summary");

  if (!items.length) {
    if (container) container.innerHTML = "";
    if (emptyEl) emptyEl.style.display = "block";
    if (summaryEl) summaryEl.style.display = "none";
    return;
  }

  if (emptyEl) emptyEl.style.display = "none";
  if (summaryEl) summaryEl.style.display = "block";

  if (container) {
    container.innerHTML = items.map(i => `
      <div class="cart-item">
        <img src="${i.foto}" alt="${i.nome}" onerror="this.src='https://via.placeholder.com/72x72/1a1a1a/c9a96e?text=P'">
        <div class="cart-item-info">
          <h4>${i.nome}</h4>
          <span>${i.ml || 50}ml · Qtd: ${i.qty}</span>
        </div>
        <div style="display:flex;align-items:center;gap:1rem">
          <span class="cart-item-price">${brl(i.preco * i.qty)}</span>
          <button class="btn btn-outline btn-sm" onclick="removeItem(${i.id})">✕</button>
        </div>
      </div>
    `).join("");
  }

  const subtotal = cart.total();
  const cfg = storage.get("site_config") || {};
  const freteMin = cfg.frete_minimo ?? 150;
  const freteVal = cfg.frete_valor   ?? 15;
  const frete = subtotal >= freteMin ? 0 : freteVal;
  const total = subtotal + frete;

  document.getElementById("subtotal").textContent = brl(subtotal);
  document.getElementById("frete").textContent = frete === 0 ? `Grátis (acima de ${brl(freteMin)})` : brl(frete);
  document.getElementById("total").textContent = brl(total);

  storage.set("cart_total", total);
}

function removeItem(id) {
  cart.remove(id);
  renderCartItems();
}

function finalizarPedido() {
  const form = document.getElementById("delivery-form");
  const inputs = form.querySelectorAll("input[required]");
  for (const i of inputs) {
    if (!i.value.trim()) { toast("Preencha todos os campos de entrega"); i.focus(); return; }
  }
  const addr = {
    nome: form.nome.value,
    telefone: form.telefone.value,
    cep: form.cep.value,
    rua: form.rua.value,
    numero: form.numero.value,
    complemento: form.complemento.value,
    bairro: form.bairro.value,
    cidade: form.cidade.value,
  };
  storage.set("delivery_addr", addr);
  location.href = "pagamento.html";
}

// ── Página: Pagamento (pagamento.html) ──
function initPayment() {
  updateCartBadge();
  const total = storage.get("cart_total", 0);
  const addr = storage.get("delivery_addr", {});
  const items = cart.items();

  document.getElementById("pix-amount").textContent = brl(total);
  document.getElementById("pix-key").textContent = getPixChave();
  document.getElementById("pix-addr").textContent =
    `${addr.rua || ""}, ${addr.numero || ""} ${addr.complemento || ""} — ${addr.bairro || ""}, ${addr.cidade || ""}`.trim();

  document.getElementById("confirm-payment-btn").addEventListener("click", () => {
    const pedido = {
      id: Date.now(),
      data: new Date().toISOString(),
      itens: items,
      total,
      entrega: addr,
      status: "aguardando_pagamento",
    };
    const pedidos = storage.get("pedidos", []);
    pedidos.push(pedido);
    storage.set("pedidos", pedidos);
    cart.clear();
    location.href = "confirmado.html";
  });
}

// ── Expor globais ──
window.initCatalog = initCatalog;
window.initProductDetail = initProductDetail;
window.initCart = initCart;
window.initPayment = initPayment;
window.removeItem = removeItem;
window.finalizarPedido = finalizarPedido;
window.brl = brl;

// ── Admin Auth ──
function getAdminPass() { return storage.get("admin_password") || "admin123"; }

function checkAdminAuth() {
  if (storage.get("admin_auth") !== true) location.href = "login.html";
}

function adminLogin() {
  const pass = document.getElementById("admin-pass").value;
  if (pass === getAdminPass()) {
    storage.set("admin_auth", true);
    location.href = "index.html";
  } else {
    document.getElementById("login-error").style.display = "block";
  }
}

function adminLogout() {
  storage.set("admin_auth", false);
  location.href = "login.html";
}

// ── Admin: Produtos (admin/index.html) ──
async function initAdminProdutos() {
  checkAdminAuth();
  renderAdminStats();
  const tbody = document.getElementById("produtos-tbody");
  const produtos = await loadAllAdminProdutos();

  if (!produtos.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);padding:2rem">Nenhum produto cadastrado ainda.</td></tr>`;
    return;
  }

  tbody.innerHTML = produtos.map(p => `
    <tr>
      <td><img src="${p.foto}" alt="${p.nome}" onerror="this.src='https://via.placeholder.com/48x48/1a1a1a/c9a96e?text=P'"></td>
      <td class="highlight">${p.nome}</td>
      <td>${brl(p.preco)}</td>
      <td>${p.ml || 50}ml</td>
      <td><span class="badge ${p.disponivel !== false ? "badge-green" : "badge-red"}">${p.disponivel !== false ? "Disponível" : "Indisponível"}</span></td>
      <td>
        <button class="btn btn-outline btn-sm" onclick="editProduto(${p.id})">Editar</button>
        <button class="btn btn-danger btn-sm" onclick="deleteProduto(${p.id})" style="margin-left:0.4rem">Remover</button>
      </td>
    </tr>
  `).join("");
}

async function loadAllAdminProdutos() {
  try {
    const r = await fetch("../data/produtos.json");
    const base = await r.json();
    const deleted = storage.get("deleted_base_ids", []);
    const extras = storage.get("admin_produtos", []);
    return [...base.filter(p => !deleted.includes(p.id)), ...extras];
  } catch {
    return storage.get("admin_produtos", []);
  }
}

function editProduto(id) { location.href = `novo-produto.html?id=${id}`; }

async function deleteProduto(id) {
  const ok = await modal({ titulo: "Remover produto", mensagem: "Esta ação não pode ser desfeita. Deseja continuar?", confirmLabel: "Remover", tipo: "danger" });
  if (!ok) return;
  const extras = storage.get("admin_produtos", []).filter(p => p.id !== id);
  storage.set("admin_produtos", extras);
  storage.set("deleted_base_ids", [...(storage.get("deleted_base_ids", [])), id]);
  initAdminProdutos();
  toast("Produto removido");
}

// ── Admin: Novo / Editar Produto ──
async function initNovoProduto() {
  checkAdminAuth();
  const id = parseInt(new URLSearchParams(location.search).get("id"));
  if (id) {
    const all = await loadAllAdminProdutos();
    const p = all.find(x => x.id === id);
    if (p) populateForm(p);
    document.getElementById("form-title").textContent = "Editar Produto";
    document.getElementById("produto-id").value = id;
  }
}

function populateForm(p) {
  document.getElementById("nome").value = p.nome;
  document.getElementById("descricao").value = p.descricao;
  document.getElementById("notas").value = p.notas;
  document.getElementById("preco").value = p.preco;
  document.getElementById("ml").value = p.ml || 50;
  document.getElementById("foto").value = p.foto;
  document.getElementById("disponivel").checked = p.disponivel !== false;
}

function salvarProduto() {
  const id = parseInt(document.getElementById("produto-id").value);
  const g = (id) => document.getElementById(id);
  const produto = {
    id: id || Date.now(),
    nome:            g("nome")?.value.trim(),
    descricao:       g("descricao")?.value.trim(),
    notas:           g("notas")?.value.trim(),
    preco:           parseFloat(g("preco")?.value),
    ml:              parseInt(g("ml")?.value) || 50,
    foto:            g("foto")?.value.trim(),
    disponivel:      g("disponivel")?.checked ?? true,
    familia:         g("familia")?.value || "",
    genero:          g("genero")?.value || "",
    destaque:        g("destaque")?.checked ?? false,
    estoque:         parseInt(g("estoque")?.value) || 0,
    estoque_alerta:  parseInt(g("estoque_alerta")?.value) || 3,
  };
  if (!produto.nome || !produto.preco) { toast("Nome e preço são obrigatórios"); return; }
  const extras = storage.get("admin_produtos", []).filter(p => p.id !== produto.id);
  extras.push(produto);
  storage.set("admin_produtos", extras);
  toast("Produto salvo!");
  setTimeout(() => location.href = "index.html", 900);
}

// ── Admin: Pedidos ──
function initPedidosAdmin() {
  checkAdminAuth();
  renderAdminStats();
  renderPedidos();
}

function renderPedidos() {
  const pedidos = storage.get("pedidos", []).slice().reverse();
  const tbody = document.getElementById("pedidos-tbody");
  if (!pedidos.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:2rem">Nenhum pedido recebido ainda.</td></tr>`;
    return;
  }
  const statusLabel = {
    aguardando_pagamento: "Aguardando Pix",
    pago: "Pago",
    em_preparo: "Em preparo",
    enviado: "Enviado",
    entregue: "Entregue",
    cancelado: "Cancelado",
  };
  tbody.innerHTML = pedidos.map(p => `
    <tr>
      <td class="highlight">#${String(p.id).slice(-6)}</td>
      <td>${new Date(p.data).toLocaleDateString("pt-BR")}</td>
      <td>${p.entrega?.nome || "—"}<br><small style="color:var(--text-muted)">${p.entrega?.cidade || ""}</small></td>
      <td><strong style="color:var(--gold)">${brl(p.total)}</strong></td>
      <td>
        <select class="status-select" onchange="updateStatus(${p.id}, this.value)">
          ${Object.entries(statusLabel).map(([k, v]) =>
            `<option value="${k}" ${p.status === k ? "selected" : ""}>${v}</option>`
          ).join("")}
        </select>
      </td>
    </tr>
  `).join("");
}

function updateStatus(id, status) {
  const pedidos = storage.get("pedidos", []);
  const idx = pedidos.findIndex(p => p.id === id);
  if (idx >= 0) pedidos[idx].status = status;
  storage.set("pedidos", pedidos);
  toast("Status atualizado");
}

// ── Admin: Dashboard stats ──
function renderAdminStats() {
  const el = document.getElementById("admin-stats");
  if (!el) return;
  const pedidos = storage.get("pedidos", []);
  const novos = pedidos.filter(p => p.status === "aguardando_pagamento").length;
  const receita = pedidos.filter(p => p.status !== "cancelado").reduce((s, p) => s + (p.total || 0), 0);
  const bugs = storage.get("site_bugs", []).length;
  el.innerHTML = `
    <div class="stat-card"><div class="stat-num">${pedidos.length}</div><div class="stat-label">Pedidos totais</div></div>
    <div class="stat-card"><div class="stat-num" style="color:#f39c12">${novos}</div><div class="stat-label">Aguardando Pix</div></div>
    <div class="stat-card"><div class="stat-num" style="color:#2ecc71">${brl(receita)}</div><div class="stat-label">Receita total</div></div>
    <div class="stat-card ${bugs > 0 ? "stat-warn" : ""}"><div class="stat-num" style="color:${bugs > 0 ? "#e74c3c" : "#2ecc71"}">${bugs}</div><div class="stat-label">Erros no site</div></div>
  `;
}

// ── Utilitários de cor ──
function _hexRgb(hex) {
  const h = hex.replace("#","");
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
function _rgbHex(r,g,b) {
  return "#"+[r,g,b].map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join("");
}
function _lighten(hex, n) { const [r,g,b]=_hexRgb(hex); return _rgbHex(r+n,g+n,b+n); }
function _mix(h1,h2,t) {
  const [r1,g1,b1]=_hexRgb(h1),[r2,g2,b2]=_hexRgb(h2);
  return _rgbHex(r1+(r2-r1)*t, g1+(g2-g1)*t, b1+(b2-b1)*t);
}
function deriveVars(accent, bg, text) {
  return {
    "--gold":       accent,
    "--gold-light": _lighten(accent, 28),
    "--bg":         bg,
    "--bg2":        _lighten(bg, 14),
    "--bg3":        _lighten(bg, 24),
    "--text":       text,
    "--text-muted": _mix(text, bg, 0.45),
    "--border":     _lighten(bg, 40),
  };
}

// ── Temas customizáveis ──
const DEFAULT_THEMES = [
  { id:"black-friday", nome:"Black Friday", accent:"#FF6B00", bg:"#080000", text:"#f8f0e8" },
  { id:"copa",         nome:"Copa do Mundo", accent:"#FFD700", bg:"#01361a", text:"#f0fff4" },
];

function getThemes() {
  let saved = storage.get("site_themes");
  if (!saved || !saved.length) {
    saved = DEFAULT_THEMES.map(t => ({ ...t, vars: deriveVars(t.accent, t.bg, t.text) }));
    storage.set("site_themes", saved);
  }
  return saved;
}

function initTemas() {
  const cfg = storage.get("site_config") || {};
  window._temaSelecionado = cfg.tema_id || null;
  window._temaVars        = cfg.tema_vars || null;
  renderTemasList();
}

function renderTemasList() {
  const container = document.getElementById("temas-list");
  if (!container) return;
  const themes  = getThemes();
  const activeId = window._temaSelecionado;
  if (!themes.length) {
    container.innerHTML = `<p style="color:var(--text-muted);font-family:sans-serif;font-size:0.85rem;padding:0.5rem 0">Nenhum tema criado ainda. Clique em "+ Novo tema" para começar.</p>`;
    return;
  }
  container.innerHTML = themes.map(t => {
    const v = t.vars || deriveVars(t.accent, t.bg, t.text);
    const ativo = t.id === activeId;
    return `
      <div style="background:${v["--bg2"]};border:2px solid ${ativo ? v["--gold"] : v["--border"]};border-radius:10px;padding:0.85rem 1rem;margin-bottom:0.6rem;display:flex;align-items:center;gap:0.8rem;transition:.2s">
        <div style="display:flex;gap:4px;flex-shrink:0">
          <span style="width:15px;height:15px;border-radius:50%;background:${v["--gold"]}"></span>
          <span style="width:15px;height:15px;border-radius:50%;background:${v["--bg"]};border:1px solid ${v["--border"]}"></span>
          <span style="width:15px;height:15px;border-radius:50%;background:${v["--text"]}"></span>
        </div>
        <span style="flex:1;font-size:0.88rem;color:${v["--text"]};font-family:sans-serif">${t.nome}</span>
        ${ativo
          ? `<span style="font-size:0.68rem;background:${v["--gold"]};color:${v["--bg"]};padding:0.2rem 0.5rem;border-radius:4px;font-family:sans-serif;font-weight:bold;letter-spacing:.05em">ATIVO</span>`
          : `<button class="btn btn-outline btn-sm" onclick="ativarTema('${t.id}')">Ativar</button>`}
        <button class="btn btn-outline btn-sm" onclick="editarTema('${t.id}')">Editar</button>
        <button class="btn btn-danger btn-sm" onclick="excluirTema('${t.id}')">Excluir</button>
      </div>`;
  }).join("");
}

function ativarTema(id) {
  const tema = getThemes().find(t => t.id === id);
  if (!tema) return;
  const vars = tema.vars || deriveVars(tema.accent, tema.bg, tema.text);
  Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  window._temaSelecionado = id;
  window._temaVars = vars;
  renderTemasList();
  toast("Tema ativado — salve as configurações para aplicar no site");
}

function showTemaForm(dados) {
  const formDiv = document.getElementById("tema-form");
  if (!formDiv) return;
  formDiv.style.display = "block";
  document.getElementById("tema-form-titulo").textContent = dados ? "Editar tema" : "Novo tema";
  document.getElementById("tema-form-id").value = dados?.id || "";
  document.getElementById("tema-nome").value    = dados?.nome   || "";
  const accent = dados?.accent || "#c9a96e";
  const bg     = dados?.bg     || "#0d0d0d";
  const text   = dados?.text   || "#f0ece4";
  ["accent","bg","text"].forEach(f => {
    const val = f === "accent" ? accent : f === "bg" ? bg : text;
    document.getElementById("tema-"+f).value     = val;
    document.getElementById("tema-"+f+"-hex").value = val;
  });
  updateTemaPreview();
  formDiv.scrollIntoView({ behavior:"smooth", block:"nearest" });
}

function editarTema(id) { showTemaForm(getThemes().find(t => t.id === id)); }

function cancelarTemaForm() {
  const f = document.getElementById("tema-form");
  if (f) f.style.display = "none";
}

function syncTemaHex(field) {
  const c = document.getElementById("tema-"+field);
  const h = document.getElementById("tema-"+field+"-hex");
  if (c && h) h.value = c.value;
  updateTemaPreview();
}

function syncTemaColor(field) {
  const h = document.getElementById("tema-"+field+"-hex");
  const c = document.getElementById("tema-"+field);
  if (!h) return;
  if (/^#[0-9a-fA-F]{6}$/.test(h.value.trim()) && c) c.value = h.value.trim();
  updateTemaPreview();
}

function updateTemaPreview() {
  const accent = document.getElementById("tema-accent-hex")?.value || "#c9a96e";
  const bg     = document.getElementById("tema-bg-hex")?.value     || "#0d0d0d";
  const text   = document.getElementById("tema-text-hex")?.value   || "#f0ece4";
  const nome   = document.getElementById("tema-nome")?.value       || "Nome do tema";
  if (!/^#[0-9a-fA-F]{6}$/.test(accent) || !/^#[0-9a-fA-F]{6}$/.test(bg) || !/^#[0-9a-fA-F]{6}$/.test(text)) return;
  const v = deriveVars(accent, bg, text);
  const prev = document.getElementById("tema-preview");
  if (!prev) return;
  prev.style.background = v["--bg2"];
  prev.style.borderColor = v["--border"];
  const dot = document.getElementById("tema-preview-dot");
  if (dot) dot.style.background = v["--gold"];
  const nameEl = document.getElementById("tema-preview-name");
  if (nameEl) { nameEl.style.color = v["--text"]; nameEl.textContent = nome || "Nome do tema"; }
  const subEl = document.getElementById("tema-preview-sub");
  if (subEl) subEl.style.color = v["--text-muted"];
  const accentEl = document.getElementById("tema-preview-accent");
  if (accentEl) { accentEl.style.background = v["--gold"]; accentEl.style.color = v["--bg"]; }
}

async function salvarNovoTema() {
  const nome   = document.getElementById("tema-nome")?.value.trim();
  const accent = document.getElementById("tema-accent-hex")?.value.trim();
  const bg     = document.getElementById("tema-bg-hex")?.value.trim();
  const text   = document.getElementById("tema-text-hex")?.value.trim();
  const existingId = document.getElementById("tema-form-id")?.value;
  if (!nome) { toast("Informe um nome para o tema"); return; }
  const hexRe = /^#[0-9a-fA-F]{6}$/;
  if (!hexRe.test(accent) || !hexRe.test(bg) || !hexRe.test(text)) { toast("Cor inválida — use formato #RRGGBB"); return; }
  const vars   = deriveVars(accent, bg, text);
  const themes = getThemes();
  if (existingId) {
    const idx = themes.findIndex(t => t.id === existingId);
    if (idx >= 0) themes[idx] = { ...themes[idx], nome, accent, bg, text, vars };
    if (window._temaSelecionado === existingId) { window._temaVars = vars; Object.entries(vars).forEach(([k,v])=>document.documentElement.style.setProperty(k,v)); }
  } else {
    themes.push({ id:"tema-"+Date.now(), nome, accent, bg, text, vars });
  }
  storage.set("site_themes", themes);
  cancelarTemaForm();
  renderTemasList();
  toast(existingId ? "Tema atualizado!" : "Tema criado!");
}

async function excluirTema(id) {
  const ok = await modal({ titulo:"Excluir tema", mensagem:"Este tema será removido permanentemente.", confirmLabel:"Excluir", tipo:"danger" });
  if (!ok) return;
  const themes = getThemes().filter(t => t.id !== id);
  storage.set("site_themes", themes);
  if (window._temaSelecionado === id) { window._temaSelecionado = null; window._temaVars = null; }
  renderTemasList();
  toast("Tema excluído");
}

// ── Admin: Configurações ──
const CFG_TEXT_FIELDS = [
  "nome","tagline","whatsapp","whatsapp_url","instagram","instagram_url",
  "email","endereco","horario","pix_chave","logo_url","hero_bg_url",
  "favicon_url","seo_title","seo_description",
];
const CFG_NUM_FIELDS = ["frete_minimo","frete_valor"];

function initConfiguracoes() {
  checkAdminAuth();
  const cfg = storage.get("site_config") || {};

  CFG_TEXT_FIELDS.forEach(k => {
    const el = document.getElementById("cfg_" + k);
    if (el) el.value = cfg[k] || "";
  });
  CFG_NUM_FIELDS.forEach(k => {
    const el = document.getElementById("cfg_" + k);
    if (el) el.value = cfg[k] ?? (k === "frete_minimo" ? 150 : 15);
  });

  // Fonte
  const fonteEl = document.getElementById("cfg_fonte");
  if (fonteEl) fonteEl.value = cfg.fonte || "georgia";

  // Temas customizáveis
  initTemas();

  // Preview de imagens
  atualizarPreviewImagem("cfg_logo_url", "preview_logo");
  atualizarPreviewImagem("cfg_hero_bg_url", "preview_hero_bg");
  atualizarPreviewImagem("cfg_favicon_url", "preview_favicon");
}

function salvarConfiguracoes() {
  const cfg = storage.get("site_config") || {};

  CFG_TEXT_FIELDS.forEach(k => {
    const el = document.getElementById("cfg_" + k);
    if (el) cfg[k] = el.value.trim();
  });
  CFG_NUM_FIELDS.forEach(k => {
    const el = document.getElementById("cfg_" + k);
    if (el && el.value !== "") cfg[k] = parseFloat(el.value);
  });

  const fonteEl = document.getElementById("cfg_fonte");
  if (fonteEl) cfg.fonte = fonteEl.value;

  // Salva o tema ativo (setado por ativarTema())
  if (window._temaSelecionado) cfg.tema_id   = window._temaSelecionado;
  if (window._temaVars)        cfg.tema_vars = window._temaVars;

  storage.set("site_config", cfg);

  const novaSenha    = document.getElementById("nova_senha")?.value.trim();
  const confirmSenha = document.getElementById("confirma_senha")?.value.trim();
  if (novaSenha) {
    if (novaSenha !== confirmSenha) { toast("Senhas não coincidem"); return; }
    if (novaSenha.length < 4)       { toast("Senha muito curta (mín. 4 caracteres)"); return; }
    storage.set("admin_password", novaSenha);
  }

  toast("Configurações salvas! Recarregando...");
  setTimeout(() => location.reload(), 1000);
}

function previewColor(cor) {
  document.documentElement.style.setProperty("--gold", cor);
}

function atualizarPreviewImagem(inputId, previewId) {
  const input   = document.getElementById(inputId);
  const preview = document.getElementById(previewId);
  if (!input || !preview) return;
  const update = () => {
    const url = input.value.trim();
    if (url) {
      preview.innerHTML = `<img src="${url}" style="max-height:60px;max-width:100%;border-radius:6px;margin-top:0.4rem;border:1px solid var(--border)" onerror="this.style.display='none'">`;
    } else {
      preview.innerHTML = "";
    }
  };
  input.addEventListener("input", update);
  update();
}

// ── Admin: Conteúdo ──
function initConteudo() {
  checkAdminAuth();
  const content = storage.get("site_content") || {};
  const fields = ["hero_titulo","hero_texto","catalogo_subtitulo","sobre_quem","sobre_historia","prazo_entrega"];
  fields.forEach(k => {
    const el = document.getElementById("ct_" + k);
    if (el) el.value = content[k] || "";
  });
}

function salvarConteudo() {
  const content = storage.get("site_content") || {};
  const fields = ["hero_titulo","hero_texto","catalogo_subtitulo","sobre_quem","sobre_historia","prazo_entrega"];
  fields.forEach(k => {
    const el = document.getElementById("ct_" + k);
    if (el) content[k] = el.value;
  });
  storage.set("site_content", content);
  toast("Conteúdo salvo!");
  setTimeout(() => {}, 500);
}

// ── Admin: Monitor de Bugs ──
function initBugs() {
  checkAdminAuth();
  renderBugs();
}

function renderBugs() {
  const bugs = storage.get("site_bugs", []);
  const tbody = document.getElementById("bugs-tbody");
  const counter = document.getElementById("bugs-counter");
  if (counter) counter.textContent = bugs.length;

  if (!bugs.length) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:3rem">
      <div style="font-size:2rem;margin-bottom:0.5rem">✅</div>
      Nenhum erro registrado. O site está funcionando normalmente.
    </td></tr>`;
    return;
  }

  tbody.innerHTML = bugs.map((b, i) => `
    <tr>
      <td style="white-space:nowrap;font-family:sans-serif;font-size:0.78rem;color:var(--text-muted)">
        ${new Date(b.ts).toLocaleString("pt-BR")}
      </td>
      <td class="highlight" style="word-break:break-word;max-width:320px">
        <span style="color:#e74c3c">⚠</span> ${b.msg}
        ${b.stack ? `<div style="margin-top:0.4rem"><button class="btn btn-outline btn-sm" onclick="toggleStack(${i})">+ stack</button><pre id="stack-${i}" style="display:none;margin-top:0.5rem;font-size:0.72rem;color:var(--text-muted);white-space:pre-wrap;max-width:400px">${b.stack}</pre></div>` : ""}
      </td>
      <td style="font-family:monospace;font-size:0.78rem;color:var(--text-muted)">
        ${b.src ? b.src.split("/").pop() : "—"}${b.linha ? `:${b.linha}` : ""}
      </td>
      <td style="font-family:sans-serif;font-size:0.78rem;color:var(--text-muted)">${b.url || "—"}</td>
    </tr>
  `).join("");
}

function toggleStack(i) {
  const el = document.getElementById("stack-" + i);
  if (el) el.style.display = el.style.display === "none" ? "block" : "none";
}

async function limparBugs() {
  const ok = await modal({ titulo: "Limpar log de erros", mensagem: "Todos os erros registrados serão apagados. Deseja continuar?", confirmLabel: "Limpar tudo", tipo: "danger" });
  if (!ok) return;
  storage.set("site_bugs", []);
  renderBugs();
  toast("Log de erros limpo");
}

// ── Aplica tema e fonte salvos nas páginas do admin ──
// (admin não carrega components.js, então aplica aqui diretamente)
(function applyAdminTheme() {
  const cfg = storage.get("site_config") || {};
  const vars = cfg.tema_vars || {};
  Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  if (cfg.fonte && cfg.fonte !== "georgia") {
    const fonteMap = {
      playfair:   "'Playfair Display', Georgia, serif",
      montserrat: "'Montserrat', sans-serif",
      cormorant:  "'Cormorant Garamond', Georgia, serif",
    };
    if (fonteMap[cfg.fonte]) {
      document.body.style.fontFamily = fonteMap[cfg.fonte];
      // Carrega Google Font se necessário
      const gfonts = {
        playfair:  "Playfair+Display:wght@400;700",
        montserrat:"Montserrat:wght@400;600",
        cormorant: "Cormorant+Garamond:wght@400;600",
      };
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?family=${gfonts[cfg.fonte]}&display=swap`;
      document.head.appendChild(link);
    }
  }
})();

// ── Expor globais ──
window.adminLogin = adminLogin;
window.adminLogout = adminLogout;
window.initAdminProdutos = initAdminProdutos;
window.initNovoProduto = initNovoProduto;
window.salvarProduto = salvarProduto;
window.initPedidosAdmin = initPedidosAdmin;
window.updateStatus = updateStatus;
window.deleteProduto = deleteProduto;
window.editProduto = editProduto;
window.initConfiguracoes = initConfiguracoes;
window.salvarConfiguracoes = salvarConfiguracoes;
window.previewColor = previewColor;
window.atualizarPreviewImagem = atualizarPreviewImagem;
window.showTemaForm = showTemaForm;
window.editarTema = editarTema;
window.cancelarTemaForm = cancelarTemaForm;
window.ativarTema = ativarTema;
window.excluirTema = excluirTema;
window.salvarNovoTema = salvarNovoTema;
window.syncTemaHex = syncTemaHex;
window.syncTemaColor = syncTemaColor;
window.updateTemaPreview = updateTemaPreview;
window.initConteudo = initConteudo;
window.salvarConteudo = salvarConteudo;
window.initBugs = initBugs;
window.limparBugs = limparBugs;
window.toggleStack = toggleStack;

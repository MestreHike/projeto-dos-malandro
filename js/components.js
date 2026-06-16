// ── Componentes compartilhados ──

const SITE_DEFAULTS = {
  nome: "[Nome da Perfumaria]",
  tagline: "Fragrâncias artesanais únicas",
  whatsapp: "(XX) XXXXX-XXXX",
  whatsapp_url: "",
  instagram: "@suaperfumaria",
  instagram_url: "",
  email: "contato@suaperfumaria.com.br",
  endereco: "Rua Exemplo, 123 — Bairro, Cidade/UF",
  horario: "Seg–Sex: 9h–18h · Sab: 9h–13h",
  logo_url: "",
  hero_bg_url: "",
  fonte: "georgia",
  tema_vars: {},
  frete_minimo: 150,
  frete_valor: 15,
  favicon_url: "",
  seo_title: "",
  seo_description: "Fragrâncias artesanais únicas. Conheça nosso catálogo e faça seu pedido.",
  pix_chave: "contato@suaperfumaria.com.br",
};

const SITE_CONFIG = { ...SITE_DEFAULTS, ...(storage.get("site_config") || {}) };

const CONTENT_DEFAULTS = {
  hero_titulo: SITE_CONFIG.nome,
  hero_texto: "Fragrâncias artesanais criadas com ingredientes selecionados para quem valoriza o que é único. Cada perfume conta uma história.",
  sobre_quem: "Nascemos da paixão pelas fragrâncias artesanais e pelo desejo de oferecer perfumes únicos, criados com ingredientes cuidadosamente selecionados. Cada frasco que sai daqui carrega uma história, uma emoção, uma identidade.",
  sobre_historia: "Acreditamos que o perfume certo pode marcar momentos inesquecíveis. Por isso, trabalhamos com fórmulas exclusivas, sem pressa, respeitando o processo artesanal do começo ao fim.",
};

const SITE_CONTENT = { ...CONTENT_DEFAULTS, ...(storage.get("site_content") || {}) };

// ── Aplicar tema (CSS vars) ──
// Preferência do visitante prevalece sobre o tema do admin
const _adminVars = SITE_CONFIG.tema_vars || {};
const _userPref  = storage.get("user_theme_pref");
const _storedThemes = storage.get("site_themes") || [];
const _userTheme = _storedThemes.find(t => t.id === _userPref);
const _activeVars = (_userTheme ? (_userTheme.vars || {}) : null) || _adminVars;
Object.entries(_activeVars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));

function setUserTheme(id) {
  const themes = storage.get("site_themes") || [];
  const tema = themes.find(t => t.id === id);
  if (!tema) return;
  const vars = tema.vars || {};
  storage.set("user_theme_pref", id);
  Object.entries(vars).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  document.querySelectorAll(".theme-swatch").forEach(s =>
    s.classList.toggle("theme-swatch-active", s.dataset.theme === id)
  );
}

function renderThemePicker() {
  const themes  = storage.get("site_themes") || [];
  if (!themes.length) return document.createDocumentFragment();
  const current = storage.get("user_theme_pref") || SITE_CONFIG.tema_id || null;
  const wrap    = document.createElement("div");
  wrap.className = "theme-picker-wrap";

  const btn = document.createElement("button");
  btn.className = "theme-toggle-btn";
  btn.title = "Escolher paleta";
  btn.setAttribute("aria-label", "Escolher paleta de cores");
  btn.innerHTML = "&#9681;";

  const panel = document.createElement("div");
  panel.className = "theme-picker-panel";
  panel.innerHTML = `
    <div class="theme-picker-title">Paleta de cores</div>
    <div class="theme-swatches">
      ${themes.map(t => {
        const v   = t.vars || {};
        const cor = v["--gold"] || t.accent || "#c9a96e";
        const bg  = v["--bg2"]  || t.bg     || "#1a1a1a";
        const txt = v["--text"] || t.text   || "#f0ece4";
        return `
          <button class="theme-swatch${t.id === current ? " theme-swatch-active" : ""}"
                  data-theme="${t.id}"
                  title="${t.nome}"
                  onclick="setUserTheme('${t.id}')"
                  style="background:${bg}">
            <span class="swatch-dot" style="background:${cor}"></span>
            <span class="swatch-label" style="color:${txt}">${t.nome}</span>
          </button>`;
      }).join("")}
    </div>
  `;

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    panel.classList.toggle("open");
  });
  document.addEventListener("click", () => panel.classList.remove("open"));
  panel.addEventListener("click", (e) => e.stopPropagation());

  wrap.appendChild(btn);
  wrap.appendChild(panel);
  return wrap;
}

// ── Aplicar fonte ──
const FONTES_MAP = {
  georgia:    { family: "Georgia, serif",                      gfonts: null },
  playfair:   { family: "'Playfair Display', Georgia, serif",  gfonts: "Playfair+Display:ital,wght@0,400;0,700;1,400" },
  montserrat: { family: "'Montserrat', sans-serif",            gfonts: "Montserrat:wght@300;400;600" },
  cormorant:  { family: "'Cormorant Garamond', Georgia, serif",gfonts: "Cormorant+Garamond:ital,wght@0,400;0,600;1,400" },
};

(function applyFont() {
  const f = FONTES_MAP[SITE_CONFIG.fonte] || FONTES_MAP.georgia;
  document.body.style.fontFamily = f.family;
  if (f.gfonts) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${f.gfonts}&display=swap`;
    document.head.appendChild(link);
  }
})();

// ── Aplicar favicon ──
if (SITE_CONFIG.favicon_url) {
  const fav = document.querySelector("link[rel='icon']") || document.createElement("link");
  fav.rel = "icon"; fav.href = SITE_CONFIG.favicon_url;
  document.head.appendChild(fav);
}

// ── SEO ──
if (SITE_CONFIG.seo_title && !document.title.includes("Admin")) {
  document.title = document.title.replace("Perfumaria", SITE_CONFIG.seo_title);
}
if (SITE_CONFIG.seo_description) {
  let meta = document.querySelector("meta[name='description']");
  if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
  meta.content = SITE_CONFIG.seo_description;
}

const isAdmin = location.pathname.includes("/admin/");
const root = isAdmin ? "../" : "";

// ── Renderizar logo (imagem ou texto) ──
function logoHtml() {
  if (SITE_CONFIG.logo_url) {
    return `<a href="${root}index.html"><img src="${SITE_CONFIG.logo_url}" alt="${SITE_CONFIG.nome}" style="height:40px;object-fit:contain;"></a>`;
  }
  return `<div class="logo">${SITE_CONFIG.nome}<span>${SITE_CONFIG.tagline}</span></div>`;
}

function renderSiteHeader() {
  const countEl = `<span class="cart-count" id="cart-count">0</span>`;
  const header = document.querySelector("header");
  header.innerHTML = `
    ${logoHtml()}
    <div class="header-actions">
      <div id="theme-picker-slot"></div>
      <button class="cart-btn" onclick="location.href='${root}carrinho.html'">🛒 ${countEl}</button>
    </div>
  `;
  const slot = header.querySelector("#theme-picker-slot");
  if (slot) slot.appendChild(renderThemePicker());
}

function renderNav(activePage = "") {
  const pages = [
    { label: "Catálogo", href: `${root}index.html`, key: "catalog" },
    { label: "Sobre",    href: `${root}sobre.html`, key: "sobre" },
  ];
  const nav = document.createElement("nav");
  nav.className = "site-nav";
  nav.innerHTML = pages.map(p =>
    `<a href="${p.href}" class="${activePage === p.key ? "active" : ""}">${p.label}</a>`
  ).join("");
  document.querySelector("header").insertAdjacentElement("afterend", nav);
}

function renderFooter() {
  const wa  = SITE_CONFIG.whatsapp_url  || `https://wa.me/55${SITE_CONFIG.whatsapp.replace(/\D/g,"")}`;
  const ig  = SITE_CONFIG.instagram_url || `https://instagram.com/${SITE_CONFIG.instagram.replace("@","")}`;
  const footer = document.createElement("footer");
  footer.className = "site-footer";
  footer.innerHTML = `
    <div class="footer-inner">
      <div class="footer-col">
        ${SITE_CONFIG.logo_url
          ? `<img src="${SITE_CONFIG.logo_url}" alt="${SITE_CONFIG.nome}" style="height:36px;object-fit:contain;margin-bottom:0.6rem;">`
          : `<div class="footer-logo">${SITE_CONFIG.nome}</div>`}
        <p>${SITE_CONFIG.tagline}</p>
      </div>
      <div class="footer-col">
        <h4>Contato</h4>
        <ul>
          <li><a href="${wa}" target="_blank">📱 ${SITE_CONFIG.whatsapp}</a></li>
          <li><a href="${ig}" target="_blank">📸 ${SITE_CONFIG.instagram}</a></li>
          <li><a href="mailto:${SITE_CONFIG.email}">✉️ ${SITE_CONFIG.email}</a></li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>Endereço</h4>
        <ul>
          <li>📍 ${SITE_CONFIG.endereco}</li>
          <li>🕐 ${SITE_CONFIG.horario}</li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>Links</h4>
        <ul>
          <li><a href="${root}sobre.html">Sobre nós</a></li>
          <li><a href="${root}index.html">Catálogo</a></li>
          <li><a href="${root}admin/login.html" class="admin-link">Área admin</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© ${new Date().getFullYear()} ${SITE_CONFIG.nome} · Todos os direitos reservados</span>
    </div>
  `;
  document.body.appendChild(footer);
}

document.addEventListener("DOMContentLoaded", () => {
  if (document.querySelector("header")) {
    if (!isAdmin) renderSiteHeader();
    const isSobre   = location.pathname.includes("sobre");
    const isCatalog = location.pathname.endsWith("index.html") || location.pathname.endsWith("/");
    if (!isAdmin) renderNav(isSobre ? "sobre" : isCatalog ? "catalog" : "");
  }
  renderFooter();

  // Aplica imagem de fundo do hero dinamicamente
  const hero = document.querySelector(".hero, .sobre-hero");
  if (hero && SITE_CONFIG.hero_bg_url) {
    hero.style.backgroundImage = `linear-gradient(rgba(0,0,0,0.6),rgba(0,0,0,0.6)), url('${SITE_CONFIG.hero_bg_url}')`;
    hero.style.backgroundSize = "cover";
    hero.style.backgroundPosition = "center";
  }
});

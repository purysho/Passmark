// Draws the whole page from content.js. You should not need to open this file:
// words, sections and pictures are chosen in content.js, the look in theme.css.
import { site } from "./content.js";
import { drawing, icon as iconSvg } from "./art.js";

/* ---------- Small helpers ---------- */

// el("a", { class: "btn", href: "#x" }, "Label") builds one HTML element.
function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "html") node.innerHTML = value;
    else node.setAttribute(key, value === true ? "" : value);
  }
  node.append(...kids.flat(Infinity).filter((kid) => kid != null && kid !== false && kid !== ""));
  return node;
}

const has = (v) => (Array.isArray(v) ? v.length > 0 : v && typeof v === "object" ? Object.keys(v).length > 0 : Boolean(v));
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const link = (l, cls) => el("a", { class: cls, href: l.href || "#", ...(/^https?:/i.test(l.href || "") ? { target: "_blank", rel: "noopener noreferrer" } : {}) }, l.label);
const pad = (n) => String(n).padStart(2, "0");

// "Plain and *highlighted* words" becomes text with <em> around the starred part. A short highlight stays on one line.
const rich = (text) => String(text ?? "").split(/\*(.+?)\*/g).map((part, i) =>
  (i % 2 ? el("em", {}, part.length < 15 ? part.replaceAll(" ", "\u00a0") : part) : part));

const icon = (name, cls = "icon") => {
  const svg = iconSvg(name);
  return svg && el("span", { class: cls, "aria-hidden": "true", html: svg });
};

/* ---------- Pictures ---------- */

// One drawing tile. `hue` (0-360) picks its colour; without it the tile follows the accent colour, turned by `shift` degrees.
function art(name, index = 0, { hue, shift = 0, cls = "" } = {}) {
  const base = hue == null ? `oklch(from var(--accent) .7 clamp(.06, c, .15) calc(h + ${shift}))` : `oklch(.7 .13 ${hue})`;
  return el("div", { class: `art ${cls}`, style: `--art:${base}`, html: drawing(name, index) });
}

// A real photo if `image` is set, otherwise a drawing.
function picture(item, index, options = {}) {
  if (!item.image) return art(item.art, index, { hue: item.hue, ...options });
  return el("div", { class: `art ${options.cls || ""}` }, el("img", { src: item.image, alt: item.caption || item.name || item.alt || "", loading: "lazy" }));
}

const framed = (cls, inner) => el("div", { class: `frame ${cls}` }, inner);

function heroArt(d) {
  const names = list(d.art);
  if (d.layout === "poster") {
    if (d.image) return el("div", { class: "hero-art parade" }, framed("p-main", picture(d, 0)));
    const middle = Math.floor(names.length / 2);
    return el("div", { class: "hero-art parade" }, (names.length ? names : [null]).slice(0, 5).map((name, i) =>
      framed(i === middle ? "p-main" : "", art(name, i, { shift: (i - middle) * 22 }))));
  }
  return el("div", { class: "hero-art collage" },
    framed("c-main", d.image ? picture(d, 0) : art(names[0], 0)),
    names[1] && art(names[1], 1, { shift: -28, cls: "c-chip" }),
    names[2] && art(names[2], 2, { shift: 24, cls: "c-coin" }));
}

/* ---------- Section building blocks ---------- */

function head(d) {
  return el("header", { class: "head" },
    d.eyebrow && el("p", { class: "eyebrow" }, d.eyebrow),
    d.title && el("h2", {}, rich(d.title)),
    d.intro && el("p", { class: "lead" }, d.intro));
}

// Background used when a section does not set `tone` itself.
const TONES = { about: "tint", testimonials: "contrast", hours: "tint", contact: "tint" };

function section(id, type, d, ...kids) {
  const tone = d.tone || TONES[type];
  return el("section", { id, class: `section s-${type}`, "data-tone": tone === "plain" ? null : tone }, el("div", { class: "wrap" }, kids));
}

// Rows of [label, value, small note] as a list with dotted leaders.
function rows(items, cls = "") {
  const today = new Date().toLocaleDateString("en", { weekday: "long" }).toLowerCase();
  return el("dl", { class: `rows ${cls}` }, (items || []).map(([label, value, note]) =>
    el("div", { class: cls && String(label).toLowerCase().startsWith(today) ? "today" : null },
      el("dt", {}, label, note && el("small", {}, note)), el("span", { class: "dots" }), el("dd", {}, value))));
}

/* ---------- Sections: one function per section type ----------
   Each gets its data from content.js and returns an element, or null to show nothing. */

const renderers = {
  hero(d) {
    const title = String(d.title || site.name);
    return el("section", { id: "hero", class: `hero hero-${d.layout === "poster" ? "poster" : "split"}` },
      el("div", { class: "wrap hero-inner" },
        el("div", { class: "hero-copy" },
          d.eyebrow && el("p", { class: "pill" }, d.eyebrow),
          el("h1", { class: title.length > 64 ? "long" : null }, rich(title)),
          d.text && el("p", { class: "lead" }, d.text),
          (d.primary || d.secondary) && el("div", { class: "actions" },
            d.primary && el("a", { class: "btn", href: d.primary.href }, d.primary.label, icon("arrow", "btn-arrow")),
            d.secondary && link(d.secondary, "btn btn-ghost")),
          has(d.facts) && el("dl", { class: "facts" }, d.facts.map((f) =>
            el(f.href ? "a" : "div", { class: `fact${String(f.value).length > 9 ? " long" : ""}`, href: f.href },
              el("dt", {}, f.label), el("dd", {}, f.value))))),
        heroArt(d)));
  },

  services(d, id) {
    if (!has(d.items)) return null;
    return section(id, "services", d, head(d),
      el("div", { class: "grid" }, d.items.map((item, i) =>
        el("article", { class: "cell service" },
          el("div", { class: "service-top" }, icon(item.icon), el("span", { class: "num" }, pad(i + 1))),
          el("h3", {}, item.title), item.text && el("p", {}, item.text),
          item.price && el("p", { class: "price" }, item.price, item.per && el("small", {}, item.per))))),
      d.note && el("p", { class: "note" }, d.note));
  },

  about(d, id) {
    return section(id, "about", d,
      el("div", { class: "duo duo-even" },
        framed("about-art", picture(d, 5, { shift: 12 })),
        el("div", { class: "about-copy" }, head(d),
          list(d.paragraphs).map((p) => el("p", {}, p)),
          has(d.stats) && el("dl", { class: "stats" }, d.stats.map((s) =>
            el("div", {}, el("dt", {}, s.value), el("dd", {}, s.label)))))));
  },

  gallery(d, id) {
    if (!has(d.items)) return null;
    return section(id, "gallery", d, head(d),
      el("div", { class: "gallery" }, d.items.map((item, i) =>
        el("figure", { class: `plate ${item.shape || ""}` }, framed("", picture(item, i, { shift: i * 47 })),
          el("figcaption", {}, el("span", { class: "num" }, pad(i + 1)), item.caption, item.note && el("small", {}, item.note))))));
  },

  team(d, id) {
    if (!has(d.items)) return null;
    return section(id, "team", d, head(d),
      el("div", { class: "grid" }, d.items.map((m, i) =>
        el("article", { class: "cell member" }, picture({ art: "portrait", ...m }, i, { shift: i * 40 }),
          el("h3", {}, m.name), m.role && el("p", { class: "role" }, m.role), m.text && el("p", {}, m.text)))));
  },

  testimonials(d, id) {
    if (!has(d.items)) return null;
    return section(id, "testimonials", d, head(d),
      el("div", { class: "grid grid-wide" }, d.items.map((t) =>
        el("figure", { class: "cell quote" },
          el("blockquote", {}, t.quote),
          el("figcaption", {},
            el("span", { class: "avatar", "aria-hidden": "true" }, String(t.name || "?").trim()[0]),
            el("span", {}, el("strong", {}, t.name), t.role && el("small", {}, t.role)))))));
  },

  pricing(d, id) {
    if (!has(d.tables) && !has(d.plans)) return null;
    const plan = (p) => el("article", { class: `cell plan${p.featured ? " featured" : ""}` },
      el("h3", {}, p.name),
      el("p", { class: "price" }, p.price, p.per && el("small", {}, p.per)),
      p.text && el("p", {}, p.text),
      has(p.features) && el("ul", {}, p.features.map((f) => el("li", {}, icon("check", "tick"), f))),
      p.cta && link(p.cta, p.featured ? "btn" : "btn btn-ghost"));
    return section(id, "pricing", d, head(d),
      has(d.plans) && el("div", { class: "grid plans" }, d.plans.map(plan)),
      has(d.tables) && el("div", { class: "grid grid-wide" }, d.tables.map((t) =>
        el("div", { class: "cell" }, t.heading && el("h3", {}, t.heading), rows(t.rows)))),
      d.note && el("p", { class: "note" }, d.note));
  },

  hours(d, id) {
    if (!has(d.rows)) return null;
    return section(id, "hours", d,
      el("div", { class: "duo" }, head(d),
        el("div", {}, rows(d.rows, "rows-big"), d.note && el("p", { class: "note" }, d.note))));
  },

  faq(d, id) {
    if (!has(d.items)) return null;
    return section(id, "faq", d,
      el("div", { class: "duo" }, head(d),
        el("div", { class: "faq" }, d.items.map((item) =>
          el("details", { name: id }, el("summary", {}, el("span", {}, item.q)), el("p", {}, item.a))))));
  },

  banner(d, id) {
    return section(id, "banner", { ...d, tone: "plain" },
      el("div", {}, d.title && el("h2", {}, rich(d.title)), d.text && el("p", {}, d.text)),
      d.primary && link(d.primary, "btn"));
  },

  contact(d, id) {
    return section(id, "contact", d,
      el("div", { class: "duo duo-even" },
        el("div", {}, head(d),
          has(d.details) && el("dl", { class: "details" }, d.details.map((x) =>
            el("div", {}, el("dt", {}, x.label), el("dd", {}, x.href ? el("a", { href: x.href }, x.value) : x.value))))),
        has(d.form) && contactForm(d.form)));
  },
};

/* ---------- Contact form ---------- */

const FIELDS = {
  name: { label: "Your name", autocomplete: "name" },
  email: { label: "Email", type: "email", autocomplete: "email" },
  phone: { label: "Phone", type: "tel", autocomplete: "tel" },
  date: { label: "Preferred date", type: "date" },
  message: { label: "Message", rows: 4 },
};

function field(id, label, props = {}) {
  const shared = { id, name: id, required: true, "aria-describedby": `${id}-err` };
  const input = props.rows ? el("textarea", { ...shared, rows: props.rows })
    : el("input", { ...shared, type: props.type || "text", autocomplete: props.autocomplete });
  return el("div", { class: "field" }, el("label", { for: id }, label), input, el("p", { class: "err", id: `${id}-err` }));
}

function contactForm(cfg) {
  const labels = cfg.labels || {};
  const names = has(cfg.fields) ? cfg.fields : ["name", "email", "message"];
  const form = el("form", { class: "form", novalidate: true },
    cfg.title && el("h3", {}, cfg.title),
    names.map((name) => field(name, labels[name] || FIELDS[name]?.label || name[0].toUpperCase() + name.slice(1), FIELDS[name])),
    el("p", { class: "err", role: "alert" }),
    el("button", { class: "btn", type: "submit" }, cfg.submit || "Send", icon("arrow", "btn-arrow")));
  const again = el("button", { class: "btn btn-ghost", type: "button" }, cfg.again || "Write another");
  const sent = el("div", { class: "sent", role: "status", tabindex: "-1", hidden: true },
    icon("check", "sent-mark"),
    el("h3", {}, cfg.successTitle || "Thank you"),
    el("p", {}, cfg.success || (cfg.sendTo ? "Your email app has opened with the message ready to send." : "We will be in touch soon.")), again);
  const showSent = (on) => { form.hidden = on; sent.hidden = !on; (on ? sent : form.elements[0]).focus(); };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const inputs = [...form.querySelectorAll("input, textarea")];
    const bad = inputs.filter((input) => !checkField(input));
    if (bad.length) return bad[0].focus();
    const failed = form.querySelector(".err[role]");
    failed.textContent = "";
    if (cfg.action) {
      // Posts the fields as JSON to your own backend, e.g. action: "/api/contact".
      const ok = await fetch(cfg.action, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) })
        .then((response) => response.ok, () => false);
      if (!ok) return void (failed.textContent = cfg.error || "That did not send. Please try again.");
    } else if (cfg.sendTo) {
      // No backend: opens the visitor's email app with the message filled in.
      const body = inputs.map((input) => `${form.querySelector(`[for="${input.id}"]`).textContent}: ${input.value}`).join("\n");
      window.location.href = `mailto:${cfg.sendTo}?subject=${encodeURIComponent(`${cfg.title || "Message"} - ${site.name}`)}&body=${encodeURIComponent(body)}`;
    } else {
      failed.textContent = "This form has no delivery address. Your message has not been sent.";
      return;
    }
    form.reset();
    showSent(true);
  });
  // Once a field has shown an error, re-check it as the visitor types.
  form.addEventListener("input", (event) => event.target.hasAttribute("aria-invalid") && checkField(event.target));
  again.addEventListener("click", () => showSent(false));
  return el("div", { class: "form-card" }, form, sent);
}

// Shows or clears the error under one field. Returns true when the field is fine.
function checkField(input) {
  const message = !input.value.trim() ? "Please fill this in."
    : input.validity.typeMismatch ? "That does not look like an email address." : "";
  document.getElementById(`${input.id}-err`).textContent = message;
  input.setAttribute("aria-invalid", message ? "true" : "false");
  return !message;
}

/* ---------- Header, mobile menu, footer ---------- */

function renderHeader(links) {
  const header = document.getElementById("header");
  const nav = el("nav", { id: "nav", class: "nav", "aria-label": "Main" },
    el("div", { class: "nav-links" }, links.map((l) => link(l))),
    has(site.cta) && link(site.cta, "btn btn-small"));
  const toggle = el("button", { class: "menu-btn", type: "button", "aria-expanded": "false", "aria-controls": "nav" },
    el("span", { class: "sr" }, "Menu"), el("i"), el("i"));
  header.append(el("div", { class: "wrap bar" },
    el("a", { class: "brand", href: "#top" }, el("span", { class: "brand-mark", "aria-hidden": "true" }), el("span", {}, site.name)),
    toggle, nav));

  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", open);
    header.toggleAttribute("data-open", open);
    document.documentElement.classList.toggle("menu-open", open);
  };
  toggle.addEventListener("click", () => setOpen(!header.hasAttribute("data-open")));
  nav.addEventListener("click", (event) => event.target.closest("a") && setOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && header.hasAttribute("data-open")) { setOpen(false); toggle.focus(); }
  });

  // Switch to the menu button whenever the links do not fit on one line (any screen, any number of links).
  const fit = () => {
    header.removeAttribute("data-compact");
    const compact = nav.scrollWidth > nav.clientWidth + 1;
    header.toggleAttribute("data-compact", compact);
    if (!compact) setOpen(false);
  };
  new ResizeObserver(fit).observe(header);
  fit();

  const onScroll = () => header.toggleAttribute("data-scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

// Marks the nav link of the section currently on screen.
function watchSections() {
  const links = [...document.querySelectorAll("#nav .nav-links a")];
  const spy = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const a of links) a.toggleAttribute("aria-current", a.getAttribute("href") === `#${entry.target.id}`);
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  for (const part of document.querySelectorAll("main > section")) spy.observe(part);
}

function renderFooter(links) {
  const f = site.footer || {};
  const column = (title, items) => has(items) && el("div", {}, el("h3", {}, title), el("ul", {}, items.map((item) => el("li", {}, item))));
  const details = document.getElementById("contact") ? site.contact?.details || [] : [];
  document.getElementById("footer").append(el("div", { class: "wrap" },
    el("div", { class: "foot-top" },
      el("div", { class: "foot-brand" }, el("p", { class: "foot-name" }, site.name), site.tagline && el("p", {}, site.tagline)),
      el("div", { class: "foot-cols" },
        column("Explore", links.map((l) => link(l))),
        column("Contact", details.map((x) => (x.href ? el("a", { href: x.href }, x.value) : x.value))),
        column("Follow", list(f.links).map((l) => link(l))))),
    el("div", { class: "foot-base" },
      el("p", {}, `© ${new Date().getFullYear()} ${site.name}. `, f.text),
      el("a", { href: "#top" }, "Back to top"))));
}

// Tab title, search description and tab icon all come from content.js.
function describePage() {
  document.title = site.title || (site.tagline ? `${site.name} - ${site.tagline}` : site.name);
  document.querySelector('meta[name="description"]').content = site.description || site.tagline || site.name;
  const probe = el("i", { style: "color:var(--accent-fill)" });
  document.body.append(probe);
  const colour = getComputedStyle(probe).color;
  probe.remove();
  const letter = String(site.name || "?").trim()[0].toUpperCase().replace(/[<&]/, "?");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${colour}"/><text x="16" y="23" font-family="Georgia,serif" font-size="20" font-weight="700" text-anchor="middle" fill="#fff">${letter}</text></svg>`;
  document.querySelector('link[rel="icon"]').href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/* ---------- Put the page together ---------- */

function render() {
  const root = document.documentElement;
  const look = new URLSearchParams(location.search).get("look") || site.look; // add ?look=mono to the address to try a look
  if (look) root.dataset.look = look;
  if (site.accent) root.style.setProperty("--accent", site.accent);
  if (site.mode === "light" || site.mode === "dark") root.style.colorScheme = site.mode;
  describePage();

  const main = document.getElementById("main");
  const links = [];
  for (const name of site.order || Object.keys(site).filter((key) => site[key]?.type || renderers[key])) {
    const data = site[name];
    const draw = renderers[data?.type || name]; // a key like `classes: { type: "services", ... }` reuses a renderer
    const part = has(data) && draw ? draw(data, name) : null;
    if (!part) continue;
    main.append(part);
    // The menu is built from the sections on the page: `nav` names the link, the eyebrow is the fallback.
    const label = data.nav ?? data.eyebrow;
    if (name !== "hero" && data.nav !== false && label && !(data.type || name).match(/^(banner|contact)$/)) links.push({ label, href: `#${name}` });
  }

  renderHeader(has(site.nav) ? site.nav : links.slice(0, 5)); // the header shows the first five, the footer all of them
  renderFooter(has(site.nav) ? site.nav : links);
  watchSections();
}

render();

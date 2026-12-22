"use strict";

const catalog = [
  { id: "classic", title: "Classic Sneakers", group: "footwear", label: "Footwear", tag: "Motion pick", price: 380000, image: "assets/shoe.webp", description: "A low-top silhouette with a bold hit of color. The pair that sets the pace." },
  { id: "essential", title: "Essential T-Shirt", group: "apparel", label: "Apparel", tag: "Drop 01", price: 120000, image: "assets/tee.webp", description: "A clean crew-neck with an easy fit. A simple layer for the start of any day." },
  { id: "daily", title: "Daily Backpack", group: "essentials", label: "Essentials", tag: "Daily kit", price: 250000, image: "assets/pack.webp", description: "A straightforward carry for the commute and everything after it." },
  { id: "minimal", title: "Minimal Mug", group: "essentials", label: "Essentials", tag: "Cooldown", price: 45000, image: "assets/mug.webp", description: "A quiet everyday object for the moment when the pace slows down." }
];
const select = (id) => document.getElementById(id);
const byId = new Map(catalog.map((product) => [product.id, product]));
const money = (price) => new Intl.NumberFormat("uz-UZ").format(price) + " soʻm";
const bag = select("bag");
const detail = select("detail");
const toast = select("toast");
const timers = new WeakMap();
const storageKey = "serum-demo-motion-bag-v1";
const cart = new Map();
let activeDetail = null;
let previousFocus = null;
let toastTimer;
let telegram;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || "{}");
  for (const { id } of catalog) {
    const count = saved?.[id];
    if (Number.isInteger(count) && count > 0) cart.set(id, Math.min(count, 99));
  }
} catch { /* Storage may be unavailable in embedded sessions. */ }

function initTelegram() {
  if (telegram || !window.Telegram?.WebApp) return;
  telegram = window.Telegram.WebApp;
  telegram.ready?.();
  telegram.expand?.();
  if (telegram.isVersionAtLeast?.("6.1")) {
    telegram.BackButton?.onClick(() => {
      if (detail.open) detail.close();
      else if (bag.open) bag.close();
    });
    if (bag.open || detail.open) telegram.BackButton?.show();
  }
}
select("telegram-sdk").addEventListener("load", initTelegram, { once: true });
initTelegram();

const reveal = "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches
  ? new IntersectionObserver((entries, observer) => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.14 })
  : null;

function renderProducts(filter = "all") {
  for (const oldCard of select("products").children) reveal?.unobserve(oldCard);
  const list = catalog.filter((item) => filter === "all" || item.group === filter);
  select("products").innerHTML = list.map((item, index) => `
      <article class="product" style="--delay:${index * 45}ms">
        <button type="button" class="product-visual" data-detail="${item.id}" aria-label="View ${item.title}">
          <img src="${item.image}" alt="" width="600" height="690" loading="lazy" fetchpriority="low" decoding="async">
          <span class="tag">${item.tag}</span>
        </button>
        <div class="product-info">
          <p class="category">${item.label}</p>
          <h3>${item.title}</h3>
          <p class="product-price">${money(item.price)}</p>
          <button type="button" class="quick-add" data-add="${item.id}" aria-label="Add ${item.title} to bag">Add to bag <span aria-hidden="true">+</span></button>
        </div>
      </article>`).join("");
  select("product-count").textContent = `${list.length} ${list.length === 1 ? "item" : "items"}`;
  document.querySelectorAll("[data-filter]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === filter)));
  document.querySelectorAll(".product").forEach((item) => reveal?.observe(item));
}

function renderBag() {
  const count = [...cart.values()].reduce((total, quantity) => total + quantity, 0);
  select("bag-count").textContent = count;
  select("open-bag").setAttribute("aria-label", `Open bag, ${count} ${count === 1 ? "item" : "items"}`);
  select("bag-summary").hidden = count === 0;
  select("bag-total").textContent = money([...cart].reduce((total, [id, amount]) => total + byId.get(id).price * amount, 0));
  select("bag-items").innerHTML = count ? [...cart].map(([id, amount]) => {
    const p = byId.get(id);
    return `<article class="bag-row"><img src="${p.image}" alt=""><div><h3>${p.title}</h3><p>${money(p.price)}</p>
    <div class="qty"><button type="button" data-less="${id}" aria-label="Remove one ${p.title}">−</button><span>${amount}</span><button type="button" data-more="${id}" aria-label="Add one ${p.title}">${amount === 99 ? "·" : "+"}</button></div></div></article>`;
  }).join("") : '<p class="empty">Nothing in your bag yet. Explore the collection to get moving.</p>';
}

function openDialog(dialog, trigger) {
  previousFocus = trigger;
  dialog.showModal();
  document.body.style.overflow = "hidden";
  if (telegram?.isVersionAtLeast?.("6.1")) telegram.BackButton?.show();
}

for (const dialog of [bag, detail]) {
  dialog.addEventListener("close", () => {
    document.body.style.overflow = "";
    if (telegram?.isVersionAtLeast?.("6.1")) telegram.BackButton?.hide();
    previousFocus?.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add("is-on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-on"), 2200);
}

function changeQuantity(id, amount) {
  if (!byId.has(id)) return false;
  const before = cart.get(id) || 0;
  const next = Math.max(0, Math.min(99, before + amount));
  if (next === before) return false;
  if (next === 0) cart.delete(id);
  else cart.set(id, next);
  try { localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(cart))); } catch { /* Demo remains usable. */ }
  select("demo-note").textContent = "Demo only. No order or payment is sent.";
  renderBag();
  return true;
}

function addProduct(id, button) {
  if (!changeQuantity(id, 1)) {
    notify("Bag limit reached for this item");
    return;
  }
  if (telegram?.isVersionAtLeast?.("6.1")) telegram.HapticFeedback?.impactOccurred("light");
  notify(`${byId.get(id).title} added`);
  button.dataset.added = "";
  button.innerHTML = 'Added <span aria-hidden="true">✓</span>';
  clearTimeout(timers.get(button));
  timers.set(button, setTimeout(() => {
    delete button.dataset.added;
    button.innerHTML = 'Add to bag <span aria-hidden="true">+</span>';
  }, 950));
}

select("open-bag").addEventListener("click", (event) => openDialog(bag, event.currentTarget));
select("demo-checkout").addEventListener("click", () => { select("demo-note").textContent = "Demo complete. Nothing was sent."; });
select("detail-add").addEventListener("click", (event) => { if (activeDetail) addProduct(activeDetail, event.currentTarget); });

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("button, [data-collection]");
  if (!trigger) return;
  const { filter, detail: detailId, add, more, less, close, collection } = trigger.dataset;
  if (filter || collection) renderProducts(filter || collection);
  if (add) addProduct(add, trigger);
  if (close) select(close).close();
  if (detailId && byId.has(detailId)) {
    const p = byId.get(detailId);
    activeDetail = detailId;
    select("detail-category").textContent = `MOTION / 01 · ${p.label}`;
    select("detail-title").textContent = p.title;
    select("detail-description").textContent = p.description;
    select("detail-price").textContent = money(p.price);
    select("detail-image").src = p.image;
    select("detail-image").alt = p.title;
    const addButton = select("detail-add");
    clearTimeout(timers.get(addButton));
    delete addButton.dataset.added;
    addButton.innerHTML = 'Add to bag <span aria-hidden="true">+</span>';
    openDialog(detail, trigger);
  }
  if (more || less) {
    const id = more || less;
    if (!changeQuantity(id, more ? 1 : -1)) return;
    const next = bag.querySelector(`[data-${more ? "more" : "less"}="${id}"]`);
    (next || bag.querySelector("[data-close]")).focus({ preventScroll: true });
  }
});

renderProducts();
renderBag();
document.querySelectorAll(".section-top, .chapter-inner, .guide-card, .feature-copy, .journal-copy, .demo-inner").forEach((item) => reveal?.observe(item));

(() => {
"use strict";

/* اگر اسکریپت اجرا شد، از حالت no-js به js می‌رویم.
   اگر اسکریپت لود نشود، .revealها در CSS به‌طور پیش‌فرض دیده می‌شوند. */
document.documentElement.classList.replace("no-js", "js");

/* ===== data-loader ===== */
async function loadMenuData() {
  const [categoriesResponse, productsResponse] = await Promise.all([
    fetch("./categories.json"),
    fetch("./products.json")
  ]);

  if (!categoriesResponse.ok || !productsResponse.ok) {
    throw new Error("فایل‌های اطلاعات منو بارگذاری نشدند.");
  }

  const [categories, products] = await Promise.all([
    categoriesResponse.json(),
    productsResponse.json()
  ]);

  const validCategories = new Set(categories.map((c) => c.id));

  for (const product of products) {
    if (!validCategories.has(product.category)) {
      throw new Error(`دستهٔ نامعتبر برای محصول: ${product.id}`);
    }
  }

  return { categories, products };
}

/* ===== navigation ===== */
function initNavigation() {
  const button = document.querySelector("#menu-toggle");
  const nav = document.querySelector("#site-nav");
  if (!button || !nav) return;

  function setOpen(open) {
    button.setAttribute("aria-expanded", String(open));
    button.setAttribute("aria-label", open ? "بستن منو" : "باز کردن منو");
    nav.classList.toggle("is-open", open);
  }

  button.addEventListener("click", () => {
    setOpen(button.getAttribute("aria-expanded") !== "true");
  });

  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 700) setOpen(false);
  });
}

/* ===== animations ===== */
function initAnimations() {
  const items = document.querySelectorAll(".reveal");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    items.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  items.forEach((item) => observer.observe(item));
}

/* ===== app ===== */
const elements = {
  filters: document.querySelector("#category-filters"),
  list: document.querySelector("#product-list"),
  search: document.querySelector("#product-search"),
  status: document.querySelector("#menu-status"),
  dialog: document.querySelector("#product-dialog"),
  close: document.querySelector("#dialog-close"),
  dialogCategory: document.querySelector("#dialog-category"),
  dialogName: document.querySelector("#dialog-name"),
  dialogDescription: document.querySelector("#dialog-description"),
  dialogPrice: document.querySelector("#dialog-price"),
  dialogAvailability: document.querySelector("#dialog-availability"),
  dialogDemo: document.querySelector("#dialog-demo")
};

const state = {
  categories: [],
  products: [],
  activeCategory: "all",
  query: ""
};

const filterButtons = new Map();
const persianNumber = new Intl.NumberFormat("fa-IR");

function priceLabel(price) {
  return Number.isFinite(price)
    ? `${persianNumber.format(price)} تومان`
    : "قیمت اعلام نشده";
}

function renderFilters() {
  elements.filters.replaceChildren();
  filterButtons.clear();

  elements.filters.append(makeFilterButton("all", "همه"));
  for (const category of state.categories) {
    elements.filters.append(makeFilterButton(category.id, category.name));
  }
}

function makeFilterButton(id, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "filter-button";
  button.textContent = label;
  button.dataset.category = id;
  button.setAttribute("aria-pressed", String(state.activeCategory === id));
  button.addEventListener("click", () => setActiveCategory(id));
  filterButtons.set(id, button);
  return button;
}

function setActiveCategory(id) {
  state.activeCategory = id;
  for (const [key, btn] of filterButtons) {
    btn.setAttribute("aria-pressed", String(key === id));
  }
  renderProducts();
}

function renderProducts() {
  const query = state.query.trim().toLocaleLowerCase("fa");

  const filtered = state.products.filter((product) => {
    const matchesCategory =
      state.activeCategory === "all" ||
      product.category === state.activeCategory;

    const matchesQuery =
      !query ||
      product.name.toLocaleLowerCase("fa").includes(query) ||
      product.description.toLocaleLowerCase("fa").includes(query);

    return matchesCategory && matchesQuery;
  });

  elements.list.replaceChildren();

  if (filtered.length === 0) {
    elements.status.textContent = "محصولی با این جست‌وجو پیدا نشد.";
    return;
  }

  elements.status.textContent = `${persianNumber.format(filtered.length)} محصول`;

  filtered.forEach((product, index) => {
    const category = state.categories.find((c) => c.id === product.category);

    const row = document.createElement("article");
    row.className = "product-row";

    const number = document.createElement("span");
    number.className = "product-number";
    number.textContent = String(index + 1).padStart(2, "0");

    const info = document.createElement("div");

    const title = document.createElement("h3");
    title.textContent = product.name;

    if (product.featured) {
      const flag = document.createElement("span");
      flag.className = "product-flag product-flag--featured";
      flag.textContent = "پیشنهاد لمزی";
      title.append(flag);
    }

    if (!product.available) {
      const flag = document.createElement("span");
      flag.className = "product-flag product-flag--unavailable";
      flag.textContent = "فعلاً موجود نیست";
      title.append(flag);
    }

    const description = document.createElement("p");
    description.textContent = product.description;

    info.append(title, description);

    const actions = document.createElement("div");
    actions.className = "product-actions";

    const price = document.createElement("span");
    price.className = "product-price";
    price.textContent = priceLabel(product.price);

    const details = document.createElement("button");
    details.type = "button";
    details.className = "details-button";
    details.textContent = "جزئیات";
    details.setAttribute("aria-label", `جزئیات ${product.name}`);
    details.addEventListener("click", () => openProduct(product, category));

    actions.append(price, details);
    row.append(number, info, actions);
    elements.list.append(row);
  });
}

function openProduct(product, category) {
  elements.dialogCategory.textContent = category?.name ?? "محصول";
  elements.dialogName.textContent = product.name;
  elements.dialogDescription.textContent = product.description;
  elements.dialogPrice.textContent = priceLabel(product.price);
  elements.dialogAvailability.textContent = product.available
    ? "موجود"
    : "فعلاً موجود نیست";
  elements.dialogAvailability.classList.toggle(
    "unavailable",
    !product.available
  );
  elements.dialogDemo.hidden = !product.demo;

  elements.dialog.showModal();
}

async function initApp() {
  elements.search.addEventListener("input", (event) => {
    state.query = event.target.value;
    renderProducts();
  });

  elements.close.addEventListener("click", () => elements.dialog.close());

  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) elements.dialog.close();
  });

  try {
    Object.assign(state, await loadMenuData());
    renderFilters();
    renderProducts();
  } catch (error) {
    console.error(error);
    elements.status.textContent =
      "بارگذاری منو ناموفق بود. اگر فایل را با file:// باز کرده‌اید، پروژه را روی یک سرور محلی (مثل Live Server) اجرا کنید.";
  }
}

initNavigation();
initApp();
initAnimations();
})();
// js/cart.js — Полное управление корзиной и промокодами (ТЗ п.3.3, 3.10)

const EcoCart = {
  promocodes: [
    { code: "WELCOME10", discount: 10, type: "all", minAmount: 500, label: "Скидка 10% на весь заказ" },
    { code: "EDIK2026", discount: 15, type: "all", minAmount: 400, label: "Скидка 15% по промокоду практики" },
    { code: "NEWUSER20", discount: 20, type: "all", minAmount: 600, label: "Скидка 20% для новых покупателей" },
    { code: "MILK10", discount: 10, type: "category", category: "dairy", minAmount: 300, label: "Скидка 10% на молочные продукты" },
    { code: "BREAD15", discount: 15, type: "category", category: "bread", minAmount: 200, label: "Скидка 15% на выпечку" }
  ],

  appliedPromo: null,

  getItems: function() {
    try {
      const data = localStorage.getItem("eco_cart");
      if (data) return JSON.parse(data);
    } catch (e) {}
    return [];
  },

  saveItems: function(items) {
    try {
      localStorage.setItem("eco_cart", JSON.stringify(items));
    } catch (e) {}
    this.updateBadges();
  },

  addItem: function(product, qty = 1) {
    if (!product) return;
    const items = this.getItems();
    const existing = items.find(i => i.id === product.id);
    const imgUrl = window.productImage ? window.productImage(product) : (product.img || "img/categories/grocery.png");

    if (existing) {
      existing.quantity += qty;
    } else {
      items.push({
        id: product.id,
        name: product.name,
        category: product.category,
        price: product.price,
        quantity: qty,
        unit: product.unit || "шт",
        img: imgUrl
      });
    }
    this.saveItems(items);
    this.showToast(`✓ "${product.name}" добавлен в корзину!`);
  },

  changeQty: function(id, delta) {
    const items = this.getItems();
    const item = items.find(i => i.id === id);
    if (!item) return;

    item.quantity += delta;
    if (item.quantity <= 0) {
      this.removeItem(id);
      return;
    }
    this.saveItems(items);
    this.renderCartPage();
  },

  removeItem: function(id) {
    let items = this.getItems();
    items = items.filter(i => i.id !== id);
    this.saveItems(items);
    this.renderCartPage();
  },

  updateBadges: function() {
    const items = this.getItems();
    const totalCount = items.reduce((sum, i) => sum + (parseInt(i.quantity, 10) || 1), 0);
    document.querySelectorAll(".header-actions .badge, a[href='cart.html'] .badge").forEach(b => {
      b.textContent = totalCount;
      b.style.display = totalCount > 0 ? "inline-block" : "none";
    });
  },

  applyPromo: function(codeStr) {
    const code = (codeStr || "").trim().toUpperCase();
    const promo = this.promocodes.find(p => p.code === code);
    const msgEl = document.getElementById("promo-message");

    if (!promo) {
      this.appliedPromo = null;
      if (msgEl) {
        msgEl.textContent = "Промокод не найден";
        msgEl.style.color = "#ef4444";
      }
      this.renderCartPage();
      return;
    }

    const items = this.getItems();
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    if (subtotal < promo.minAmount) {
      this.appliedPromo = null;
      if (msgEl) {
        msgEl.textContent = `Минимальная сумма для купона: ${promo.minAmount} ₽`;
        msgEl.style.color = "#ef4444";
      }
      this.renderCartPage();
      return;
    }

    this.appliedPromo = promo;
    if (msgEl) {
      msgEl.textContent = `✓ ${promo.label} активирована!`;
      msgEl.style.color = "var(--primary)";
    }
    this.renderCartPage();
  },

  renderCartPage: function() {
    const container = document.getElementById("cart-items-container");
    if (!container) return;

    const items = this.getItems();
    const subtotalEl = document.getElementById("cart-subtotal");
    const discountEl = document.getElementById("cart-discount");
    const totalEl = document.getElementById("cart-total");
    const countTitle = document.getElementById("cart-count-title");

    const totalQty = items.reduce((s, i) => s + (parseInt(i.quantity, 10) || 1), 0);
    if (countTitle) {
      countTitle.textContent = `Корзина покупок (${totalQty} позиции)`;
    }

    if (!items.length) {
      container.innerHTML = `
        <div style="background: white; padding: 40px; border-radius: var(--radius-lg); text-align: center; color: var(--text-muted); box-shadow: var(--shadow-soft);">
          <div style="font-size: 48px; margin-bottom: 12px;">🛒</div>
          <h2 style="font-size: 20px; margin-bottom: 8px;">Ваша корзина пуста</h2>
          <p style="margin-bottom: 16px;">Перейдите в каталог, чтобы выбрать свежие продукты</p>
          <a href="catalog.html" class="btn btn-primary btn-pill">Перейти в каталог →</a>
        </div>
      `;
      if (subtotalEl) subtotalEl.textContent = "0 ₽";
      if (discountEl) discountEl.textContent = "0 ₽";
      if (totalEl) totalEl.textContent = "0 ₽";
      return;
    }

    let subtotal = 0;
    container.innerHTML = items.map(item => {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;
      return `
        <div style="display: flex; gap: 18px; align-items: center; background: white; padding: 18px; border-radius: var(--radius-lg); box-shadow: var(--shadow-soft); margin-bottom: 16px;">
          <div style="width: 60px; height: 60px; border-radius: var(--radius-md); background: #f8fafc; background-image: url('${item.img}'); background-size: contain; background-repeat: no-repeat; background-position: center; flex-shrink: 0;"></div>
          <div style="flex: 1;">
            <h3 style="font-size: 16px; margin-bottom: 4px;">${item.name}</h3>
            <div style="font-size: 13px; color: var(--text-muted);">${item.price} ₽ / ${item.unit}</div>
          </div>
          <div style="display: flex; border: 1px solid var(--gray-border); border-radius: var(--radius-md); background: white;">
            <button class="btn" style="padding: 6px 12px; background: none;" onclick="EcoCart.changeQty(${item.id}, -1)">-</button>
            <input type="text" value="${item.quantity}" readonly style="width: 44px; text-align: center; border: none; font-weight: 600;">
            <button class="btn" style="padding: 6px 12px; background: none;" onclick="EcoCart.changeQty(${item.id}, 1)">+</button>
          </div>
          <div style="font-size: 17px; font-weight: 700; width: 85px; text-align: right;">${itemTotal} ₽</div>
          <button style="background: none; border: none; color: #ef4444; cursor: pointer; font-size: 18px; padding: 6px;" title="Удалить" onclick="EcoCart.removeItem(${item.id})">🗑</button>
        </div>
      `;
    }).join("");

    let discount = 0;
    if (this.appliedPromo) {
      if (this.appliedPromo.type === "all") {
        discount = Math.round(subtotal * (this.appliedPromo.discount / 100));
      } else if (this.appliedPromo.type === "category") {
        const catSum = items.filter(i => i.category === this.appliedPromo.category).reduce((s, i) => s + i.price * i.quantity, 0);
        discount = Math.round(catSum * (this.appliedPromo.discount / 100));
      }
    }

    const total = Math.max(0, subtotal - discount);

    if (subtotalEl) subtotalEl.textContent = `${subtotal} ₽`;
    if (discountEl) discountEl.textContent = discount > 0 ? `-${discount} ₽` : "0 ₽";
    if (totalEl) totalEl.textContent = `${total} ₽`;
  },

  showToast: function(text) {
    let t = document.getElementById("eco-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "eco-toast";
      t.style.cssText = "position:fixed;bottom:24px;right:24px;background:#15803d;color:#fff;padding:12px 20px;border-radius:10px;box-shadow:0 4px 12px rgba(0,0,0,0.15);z-index:9999;font-weight:600;font-size:14px;transition:opacity 0.3s;";
      document.body.appendChild(t);
    }
    t.textContent = text;
    t.style.display = "block";
    t.style.opacity = "1";
    setTimeout(() => {
      t.style.opacity = "0";
      setTimeout(() => { t.style.display = "none"; }, 300);
    }, 2000);
  }
};

window.EcoCart = EcoCart;

document.addEventListener("DOMContentLoaded", () => {
  EcoCart.updateBadges();
  EcoCart.renderCartPage();

  const applyBtn = document.getElementById("apply-promo-btn");
  const promoInput = document.getElementById("promo-input");

  if (applyBtn && promoInput) {
    applyBtn.addEventListener("click", () => {
      EcoCart.applyPromo(promoInput.value);
    });
  }
});
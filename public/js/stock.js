document.addEventListener("DOMContentLoaded", async () => {
  const loggedInUser = JSON.parse(
    localStorage.getItem("pjp_admin_session") || sessionStorage.getItem("pjp_admin_session") || "null"
  );

  if (loggedInUser && loggedInUser.name) {
    document.querySelectorAll(".admin-btn").forEach((btn) => {
      btn.textContent = `HI, ${loggedInUser.name.split(" ")[0].toUpperCase()}`;
      btn.href = "myprofile.html";
    });
    const autoFillMap = {
    fullname: loggedInUser.name,
    mobile: loggedInUser.mobile,
  };

  Object.entries(autoFillMap).forEach(([fieldId, value]) => {
    const el = document.getElementById(fieldId);
    if (el && !el.value && value) el.value = value;
  });
  }
},

document.addEventListener("DOMContentLoaded", async () => {
  const tbody = document.querySelector(".stock-table tbody");
  const openShopBtn = document.getElementById("open-shop");
  const closeShopBtn = document.getElementById("close-shop");
  const saveStockBtn = document.getElementById("save-stock");
  const discardStockBtn = document.getElementById("discard-stock");
  const viewShopBtn = document.querySelector(".view-shop-btn");
  const stockActions = document.querySelector(".stock-actions");

  let shopStatus = "open";

  const feedbackEl = document.createElement("p");
  feedbackEl.className = "stock-feedback";
  feedbackEl.setAttribute("role", "status");
  feedbackEl.setAttribute("aria-live", "polite");
  feedbackEl.style.cssText =
    "display:none; font-size:0.85rem; font-weight:700; margin-bottom:12px; padding:8px 12px; border-radius:4px;";
  if (stockActions) {
    stockActions.parentNode.insertBefore(feedbackEl, stockActions);
  }
  
  
  let feedbackTimer = null;
  function showFeedback(message, type = "success") {
    feedbackEl.textContent = message;
    if (type === "warning") {
      feedbackEl.style.backgroundColor = "#fff8e6";
      feedbackEl.style.border = "1px solid #f0d58c";
      feedbackEl.style.color = "#7a5200";
    } else {
      feedbackEl.style.backgroundColor = "#edf7ed";
      feedbackEl.style.border = "1px solid #c2e0c2";
      feedbackEl.style.color = "#1e4620";
    }
    feedbackEl.style.display = "block";
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(() => {
      feedbackEl.style.display = "none";
    }, 3000);
  }

  function applyStatusButtonUI(status) {
    shopStatus = status;
    const isOpen = status === "open";
    if (openShopBtn) {
      openShopBtn.classList.toggle("active", isOpen);
      openShopBtn.setAttribute("aria-pressed", String(isOpen));
    }
    if (closeShopBtn) {
      closeShopBtn.classList.toggle("active", !isOpen);
      closeShopBtn.setAttribute("aria-pressed", String(!isOpen));
    }
  }

  async function updateShopStatusInDB(newStatus) {
    applyStatusButtonUI(newStatus);
    const res = await fetch("/api/admin/stock", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopStatus: newStatus, updates: [] })
    });
    if (res.ok) {
      showFeedback(`Shop status saved to database: ${newStatus.toUpperCase()}.`);
    } else {
      showFeedback("Failed to update shop status in database.", "warning");
    }
  }

  if (openShopBtn) {
    openShopBtn.addEventListener("click", () => updateShopStatusInDB("open"));
  }
  if (closeShopBtn) {
    closeShopBtn.addEventListener("click", () => updateShopStatusInDB("closed"));
  }

  function getAvailabilityText(qty) {
    if (qty <= 0) return "Out of stock";
    if (qty <= 5) return "Low stock";
    return "In stock";
  }

  function updateRowUI(row, currentQty, savedQty) {
    const qtyEl = row.querySelector(".stock-quantity");
    const savedEl = row.querySelector(".saved-stock");
    const decreaseBtn = row.querySelector(".decrease");
    const availabilityEl = row.querySelector(".availability");

    qtyEl.textContent = currentQty;
    savedEl.textContent = savedQty;
    decreaseBtn.disabled = currentQty <= 0;
    decreaseBtn.style.opacity = currentQty <= 0 ? "0.4" : "1";
    decreaseBtn.style.cursor = currentQty <= 0 ? "not-allowed" : "pointer";

    availabilityEl.textContent = getAvailabilityText(currentQty);
    availabilityEl.style.color =
      currentQty <= 0 ? "#d62828" : currentQty <= 5 ? "#d97706" : "";

    qtyEl.style.color = currentQty !== savedQty ? "var(--brand-red, #b32400)" : "";
  }

  function hasUnsavedChanges() {
    return Array.from(tbody.querySelectorAll("tr")).some((row) => {
      const savedQty = parseInt(row.querySelector(".saved-stock").textContent, 10);
      const currentQty = parseInt(row.querySelector(".stock-quantity").textContent, 10);
      const priceInput = row.querySelector(".price-input");
      const priceChanged =
        priceInput && Number(priceInput.value) !== Number(priceInput.dataset.savedPrice);
      return savedQty !== currentQty || priceChanged;
    });
  }

  async function loadStockFromDB() {
    const res = await fetch("/api/products", { cache: "no-store" });
    if (!res.ok) {
      showFeedback("Could not load products from MySQL.", "warning");
      return;
    }

    const data = await res.json();
    applyStatusButtonUI(data.shopStatus || "open");
    tbody.innerHTML = "";

    data.products.forEach((prod) => {
      const tr = document.createElement("tr");
      tr.dataset.prodId = prod.PROD_ID;
      const initialQty = Number(prod.PROD_STOCK_QTY) || 0;
      const initialPrice = Number(prod.PROD_PRICE) || 0;

      tr.innerHTML = `
        <td>${prod.PROD_NAME}</td>
        <td class="saved-stock">${initialQty}</td>
        <td class="stock-adjustment">
          <button class="stock-btn decrease" type="button">-</button>
          <span class="stock-quantity">${initialQty}</span>
          <button class="stock-btn increase" type="button">+</button>
        </td>
        <td class="change-price">
          <div class="input-group input-group-sm" style="max-width: 135px;">
            <span class="input-group-text">₱</span>
            <input
              type="number"
              class="form-control price-input"
              step="0.01"
              min="0"
              value="${initialPrice.toFixed(2)}"
              data-saved-price="${initialPrice.toFixed(2)}"
              aria-label="Price for ${prod.PROD_NAME}"
            />
          </div>
        </td>
        <td class="availability">In stock</td>
      `;

      updateRowUI(tr, initialQty, initialQty);

      const priceInput = tr.querySelector(".price-input");
      priceInput.addEventListener("input", () => {
        const isModified = Number(priceInput.value) !== Number(priceInput.dataset.savedPrice);
        priceInput.style.color = isModified ? "var(--brand-red, #b32400)" : "";
        priceInput.style.fontWeight = isModified ? "700" : "";
      });

      tr.querySelector(".decrease").addEventListener("click", () => {
        const savedQty = parseInt(tr.querySelector(".saved-stock").textContent, 10);
        const currentQty = parseInt(tr.querySelector(".stock-quantity").textContent, 10);
        if (currentQty > 0) updateRowUI(tr, currentQty - 1, savedQty);
      });

      tr.querySelector(".increase").addEventListener("click", () => {
        const savedQty = parseInt(tr.querySelector(".saved-stock").textContent, 10);
        const currentQty = parseInt(tr.querySelector(".stock-quantity").textContent, 10);
        updateRowUI(tr, currentQty + 1, savedQty);
      });

      tbody.appendChild(tr);
    });
  }

  saveStockBtn.addEventListener("click", async () => {
    const rows = Array.from(tbody.querySelectorAll("tr"));
    for (const tr of rows) {
      const priceVal = Number(tr.querySelector(".price-input").value);
      if (Number.isNaN(priceVal) || priceVal < 0) {
        showFeedback("Please enter a valid non-negative price for all products.", "warning");
        return;
      }
    }

    const updates = rows.map((tr) => ({
      prodId: Number(tr.dataset.prodId),
      qty: parseInt(tr.querySelector(".stock-quantity").textContent, 10),
      price: Number(tr.querySelector(".price-input").value)
    }));

    const res = await fetch("/api/admin/stock", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ shopStatus, updates })
    });

    if (res.ok) {
      showFeedback("Stock and price changes saved to MySQL.");
      await loadStockFromDB();
    } else {
      showFeedback("Failed to save stock and price changes.", "warning");
    }
  });

  discardStockBtn.addEventListener("click", async () => {
    if (!hasUnsavedChanges()) {
      showFeedback("No unsaved changes to discard.", "warning");
      return;
    }
    await loadStockFromDB();
    showFeedback("Unsaved stock and price changes discarded.", "warning");
  });

  if (viewShopBtn) {
    viewShopBtn.addEventListener("click", (e) => {
      if (hasUnsavedChanges()) {
        if (!confirm("You have unsaved stock or price changes. Leave without saving?")) {
          e.preventDefault();
        }
      }
    });
  }

  await loadStockFromDB();
}));
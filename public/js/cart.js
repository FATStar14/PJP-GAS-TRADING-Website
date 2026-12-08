document.addEventListener("DOMContentLoaded", async () => {
  const CART_KEY = "pjp_cart_items";

  const PRODUCT_ID_MAP = {
    "11kg-cylinder": { refill: 4, brandNew: 1 },
    "5kg-cylinder": { refill: 5, brandNew: 2 },
    "2.7kg-cylinder": { refill: 6, brandNew: 3 },
    "double-burner": 7,
    "single-burner": 8,
    "superkalan-burner": 9,
    "regulator-no-gauge": 10,
    "regulator-with-gauge": 11,
    "gas-hose": 12,
    "gasket-11kg": 13,
    "gasket-2.7kg": 14
  };

  function resolveProdId(btn) {
    if (btn.dataset.prodId) return Number(btn.dataset.prodId);

    const card = btn.closest("[data-product]");
    if (!card) return null;

    const mapped = PRODUCT_ID_MAP[card.dataset.product];
    if (typeof mapped === "number") return mapped;

    if (mapped && typeof mapped === "object") {
      const priceRow = btn.closest(".price-row");
      const optionText = priceRow
        ? priceRow.querySelector(".option-type")?.textContent.toLowerCase()
        : "";
      return optionText.includes("refill") ? mapped.refill : mapped.brandNew;
    }
    return null;
  }

  function getCart() {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (item) => Number.isInteger(Number(item.prodId)) && Number(item.prodId) > 0 && Number(item.quantity) > 0
    );
  }

  function saveCart(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadge();
  }

  function updateCartBadge() {
    const totalQty = getCart().reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll('a[href="cart.html"]').forEach((link) => {
      link.textContent = `Cart ${totalQty}`;
    });
  }

  updateCartBadge();

let toastTimer = null;
  function showCartNotification(productName) {
    let toast = document.getElementById("cart-toast");
    let msg = document.getElementById("cart-toast-msg");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "cart-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    } else if (toast.parentElement !== document.body) {
      document.body.appendChild(toast);
    }

    if (!msg) {
      msg = document.createElement("span");
      msg.id = "cart-toast-msg";
      toast.innerHTML = "";
      toast.appendChild(msg);
    }

    msg.textContent = `✓ ${productName} added to cart`;
    toast.classList.add("show");
    toast.style.display = "flex";

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
      toast.style.display = "none";
    }, 3000);
  }

  const loggedInUser = JSON.parse(
    localStorage.getItem("pjp_profile") || sessionStorage.getItem("pjp_profile") || "null"
  );

  if (loggedInUser && loggedInUser.name) {
    document.querySelectorAll(".auth-btn").forEach((btn) => {
      btn.textContent = `HI, ${loggedInUser.name.split(" ")[0].toUpperCase()}`;
      btn.href = "myprofile.html";
    });

    const nameField = document.getElementById("fullname");
    const mobileField = document.getElementById("mobile");
    if (nameField && !nameField.value) nameField.value = loggedInUser.name;
    if (mobileField && !mobileField.value) mobileField.value = loggedInUser.mobile || "";
  }

  // 1. Fetch live products & shop status from MySQL
  let productMap = {};

  async function syncShopWithDB() {
    let shopStatus = "open";
    let products = [];

    try {
      // cache: "no-store" prevents the browser from serving stale inventory
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch /api/products");
      const data = await res.json();
      shopStatus = data.shopStatus;
      products = data.products;
    } catch (err) {
      console.error("Could not load products from backend:", err);
      return;
    }

    const isShopClosed = shopStatus === "closed";
    productMap = Object.fromEntries(products.map((p) => [p.PROD_ID, p]));

    const validCart = getCart().filter((item) => Boolean(productMap[item.prodId]));
    if (validCart.length !== getCart().length) {
      saveCart(validCart);
    } else {
      updateCartBadge();
    }

    // 1. Toggle the red "Store is currently closed" banner on shop.html
    const closedBanner = document.getElementById("shop-closed-banner");
    if (closedBanner) {
      closedBanner.style.display = isShopClosed ? "block" : "none";
    }

    // 2. Update every button (both cylinders and accessories)
    document.querySelectorAll(".add-to-cart-btn, .outline-cart-btn").forEach((btn) => {
      const prodId = resolveProdId(btn);
      const prod = productMap[prodId];
      if (!prod) return;

      const qty = Number(prod.PROD_STOCK_QTY);
      const outOfStock = qty <= 0 || prod.PROD_STOCK_STATUS === "Out of stock";

      if (isShopClosed || outOfStock) {
        btn.disabled = true;
        btn.textContent = isShopClosed ? "SHOP CLOSED" : "OUT OF STOCK";
        btn.style.opacity = "0.5";
        btn.style.cursor = "not-allowed";
      } else {
        btn.disabled = false;
        if (btn.textContent !== "ADDED ✓") {
          btn.textContent = "ADD TO CART";
        }
        btn.style.opacity = "";
        btn.style.cursor = "";
      }

      // Attach click listener only once per button
      if (!btn.dataset.listenerBound) {
        btn.dataset.listenerBound = "true";
        btn.addEventListener("click", () => {
          const currentProd = productMap[prodId];
          if (!currentProd || currentProd.PROD_STOCK_QTY <= 0) return;

          const cart = getCart();
          const existing = cart.find((item) => item.prodId === prodId);
          if (existing) {
            existing.quantity += 1;
          } else {
            cart.push({ prodId, quantity: 1 });
          }
          saveCart(cart);
          if (typeof showCartNotification === "function") {
            showCartNotification(currentProd.PROD_NAME);
          }

          btn.textContent = "ADDED ✓";
          setTimeout(() => {
            btn.textContent = "ADD TO CART";
          }, 900);
        });
      }
      // Sync live MySQL price onto shop.html cards (cylinders & accessories)
      const formattedPrice = `₱${Number(prod.PROD_PRICE).toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })}`;

      const priceRow = btn.closest(".price-row");
      if (priceRow) {
        const priceEl = priceRow.querySelector(".price");
        if (priceEl) priceEl.textContent = formattedPrice;
      } else {
        const cardBottom = btn.closest(".card-bottom");
        const noteEl = cardBottom ? cardBottom.querySelector(".price-note") : null;
        if (noteEl && Number(prod.PROD_PRICE) > 0) {
          noteEl.textContent = formattedPrice;
        }
      }
    });

    // 3. Update .stock-badge on BOTH cylinder cards (.product-card) and accessory cards
    document.querySelectorAll(".product-card, .accessory-card").forEach((card) => {
      const badge = card.querySelector(".stock-badge");
      if (!badge) return;

      const cardButtons = Array.from(card.querySelectorAll(".add-to-cart-btn, .outline-cart-btn"));
      const cardProducts = cardButtons
        .map((btn) => productMap[resolveProdId(btn)])
        .filter(Boolean);

      if (cardProducts.length === 0) return;

      const availableQtys = cardProducts
        .map((p) => Number(p.PROD_STOCK_QTY))
        .filter((q) => q > 0);

      badge.style.backgroundColor = "";
      badge.style.color = "";

      if (availableQtys.length === 0) {
        badge.textContent = "Out of stock";
        badge.style.backgroundColor = "#d62828";
        badge.style.color = "#ffffff";
      } else {
        const minAvailable = Math.min(...availableQtys);
        if (minAvailable <= 5) {
          badge.innerHTML = `<span class="low-stock-count">${minAvailable} available</span> <span>In stock</span>`;
        } else {
          badge.textContent = "In stock";
        }
      }
    });
  }

  await syncShopWithDB();


  window.addEventListener("focus", syncShopWithDB);

  const filterLinks = document.querySelectorAll("#select-grid a");
  if (filterLinks.length > 0) {
    function setActiveFilter(targetHash) {
      filterLinks.forEach((link) => {
        link.classList.toggle("active", link.getAttribute("href") === targetHash);
      });
    }

    const initialHash = window.location.hash;
    const hasMatchingLink = Array.from(filterLinks).some(
      (link) => link.getAttribute("href") === initialHash
    );
    setActiveFilter(hasMatchingLink ? initialHash : "#");

    filterLinks.forEach((link) => {
      link.addEventListener("click", (e) => {
        const href = link.getAttribute("href");
        setActiveFilter(href);

        if (href === "#") {
          e.preventDefault();
          history.replaceState(null, "", window.location.pathname);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });
  }

  const cartListEl = document.getElementById("cart-items-list");
  const summaryListEl = document.getElementById("summary-items-list");
  const checkoutForm = document.getElementById("checkout-form");

  if (cartListEl && checkoutForm) {
    function renderCart() {
      const cart = getCart();
      cartListEl.innerHTML = "";
      summaryListEl.innerHTML = "";
      let grandTotal = 0;

      if (cart.length === 0) {
        cartListEl.innerHTML = "<p>Your cart is currently empty.</p>";
      }

      cart.forEach((item, index) => {
        const prod = productMap[item.prodId];
        if (!prod) return;

        const lineTotal = Number(prod.PROD_PRICE) * item.quantity;
        grandTotal += lineTotal;

        const row = document.createElement("div");
        row.className = "d-flex justify-content-between align-items-center border-bottom py-2";
        row.id = "cart-row";
        row.innerHTML = `
          <div>
            <strong>${prod.PROD_NAME}</strong><br>
            <small><strong>Unit price: </strong>₱${Number(prod.PROD_PRICE).toFixed(2)}</small>
          </div>
          <div class="d-flex align-items-center gap-2">
            <button type="button" class="btn btn-sm btn-outline-secondary minus-btn">-</button>
            <span><strong>${item.quantity}</strong></span>
            <button type="button" class="btn btn-sm btn-outline-secondary plus-btn">+</button>
          </div>
        `;

        row.querySelector(".minus-btn").addEventListener("click", () => {
          if (item.quantity > 1) item.quantity -= 1;
          else cart.splice(index, 1);
          saveCart(cart);
          renderCart();
        });

        row.querySelector(".plus-btn").addEventListener("click", () => {
          if (item.quantity < prod.PROD_STOCK_QTY) {
            item.quantity += 1;
            saveCart(cart);
            renderCart();
          }
        });

        cartListEl.appendChild(row);

        const summaryLine = document.createElement("p");
        summaryLine.textContent = `${item.quantity} × ${prod.PROD_NAME} — ₱${lineTotal.toFixed(2)}`;
        summaryListEl.appendChild(summaryLine);
      });

      const formattedTotal = `₱${grandTotal.toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
      document.getElementById("summary-total-pay").textContent = formattedTotal;
    }

    const addressContainer = document.getElementById("delivery-address-fields");
    const contactHeading = document.getElementById("contact-details-heading");
    const pickupNote = document.getElementById("pickup-store-note");
    const summaryFulfillmentEl = document.getElementById("summary-fulfillment");

    function syncFulfillmentUI() {
      const selectedRadio = document.querySelector('input[name="fulfillment"]:checked');
      const isDelivery = !selectedRadio || selectedRadio.value === "delivery";

      document.querySelectorAll(".radio-card").forEach((card) => {
        const input = card.querySelector('input[name="fulfillment"]');
        card.classList.toggle("selected", input && input.checked);
      });

      if (addressContainer) {
        addressContainer.style.display = isDelivery ? "block" : "none";
      }
      if (pickupNote) {
        pickupNote.style.display = isDelivery ? "none" : "block";
      }
      if (contactHeading) {
        contactHeading.textContent = isDelivery
          ? "CONTACT & DELIVERY DETAILS"
          : "CONTACT DETAILS";
      }

      ["street", "barangay", "city"].forEach((id) => {
        const input = document.getElementById(id);
        if (input) input.required = isDelivery;
      });

      if (summaryFulfillmentEl) {
        summaryFulfillmentEl.textContent = isDelivery
          ? "Local delivery"
          : "Store pick-up";
      }
    }

    const deliveryRadio = document.querySelector('input[name="fulfillment"][value="delivery"]');
    if (deliveryRadio && !document.querySelector('input[name="fulfillment"]:checked')) {
      deliveryRadio.checked = true;
    }

    document.querySelectorAll('input[name="fulfillment"]').forEach((radio) => {
      radio.addEventListener("change", syncFulfillmentUI);
    });

    syncFulfillmentUI();

    checkoutForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const cart = getCart();
      if (cart.length === 0) return alert("Your cart is empty.");

      const selectedRadio = document.querySelector('input[name="fulfillment"]:checked');
      const fulfillment = selectedRadio ? selectedRadio.value : "delivery";
      const isDelivery = fulfillment === "delivery";

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: document.getElementById("fullname").value.trim(),
          mobile: document.getElementById("mobile").value.trim(),
          fulfillment,
          street: isDelivery ? document.getElementById("street").value.trim() : "",
          barangay: isDelivery ? document.getElementById("barangay").value.trim() : "",
          city: isDelivery ? document.getElementById("city").value.trim() : "",
          landmark: isDelivery ? document.getElementById("landmark").value.trim() : "",
          items: cart
        })
      });

      const result = await response.json();
      if (!response.ok) {
        alert(result.error || "Could not submit order.");
        return;
      }

      localStorage.removeItem(CART_KEY);
      window.location.href = `order-confirmation.html?id=${encodeURIComponent(result.formattedRef)}`;
    });

    renderCart();
  }
});

const loggedInUser = JSON.parse(
  localStorage.getItem("pjp_profile") || sessionStorage.getItem("pjp_profile") || "null"
);

if (loggedInUser && loggedInUser.name) {
  document.querySelectorAll(".auth-btn").forEach((btn) => {
    btn.textContent = `HI, ${loggedInUser.name.split(" ")[0].toUpperCase()}`;
    btn.href = "myprofile.html";
  });

  const autoFillMap = {
    fullname: loggedInUser.name,
    mobile: loggedInUser.mobile,
    street: loggedInUser.street,
    barangay: loggedInUser.barangay,
    city: loggedInUser.city,
    landmark: loggedInUser.landmark
  };

  Object.entries(autoFillMap).forEach(([fieldId, value]) => {
    const el = document.getElementById(fieldId);
    if (el && !el.value && value) el.value = value;
  });
}
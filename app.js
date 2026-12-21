import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

// Replace this with your hosted APK link (GitHub Releases / Google Drive / Firebase Hosting)
const APK_DOWNLOAD_URL = "";
const WHATSAPP_PHONE = "923066640005";
const DELIVERY_FEE_PKR = 200;
const PAYMENT_ACCOUNT_NUMBER = "03066640003";
const PAYMENT_ACCOUNT_NAME = "Qamarurhman";

const PAYMENT_LABELS = {
  CASH_ON_DELIVERY: "Cash on Delivery",
  EASYPAISA: "EasyPaisa",
  JAZZCASH: "JazzCash",
};
const PAYMENT_PACKAGES = {
  EASYPAISA: "pk.com.telenor.phoenix",
  JAZZCASH: "com.techlogix.mobilinkcustomer",
};

// Same Firebase project & named Firestore database as the DAATA MOBILE Android app
const firebaseConfig = {
  apiKey: "AIzaSyBHEjcfLaGMgdA48hPpWL6W3WL36D2FblY",
  authDomain: "gen-lang-client-0829610274.firebaseapp.com",
  projectId: "gen-lang-client-0829610274",
  storageBucket: "gen-lang-client-0829610274.firebasestorage.app",
  messagingSenderId: "171779726577",
};
const DATABASE_ID = "ai-studio-android-samicybe-25a3f135-6f4d-4b39-a579-54ce8fcced90";

const DEFAULT_CATEGORIES = [
  { id: "SMARTPHONES", label: "Phones" },
  { id: "ELECTRONICS", label: "Electronics" },
  { id: "TABLETS_LAPTOPS", label: "Tablets & PC" },
  { id: "EARBUDS", label: "Earbuds" },
  { id: "SPEAKERS", label: "Speakers" },
  { id: "HANDSFREE", label: "Handsfree" },
  { id: "CHARGERS", label: "Chargers" },
  { id: "CABLES", label: "Cables" },
  { id: "POWER_BANKS", label: "Power Banks" },
  { id: "MEMORY_CARDS", label: "Memory Cards" },
  { id: "COVERS", label: "Covers" },
  { id: "PROTECTORS", label: "Protectors" },
  { id: "SMARTWATCHES", label: "Watches" },
  { id: "HOME_GADGETS", label: "Gadgets" },
  { id: "ACCESSORIES", label: "Accessories" },
  { id: "OTHER", label: "Other" },
];

let CATEGORIES = [{ id: "ALL", label: "All Items" }, ...DEFAULT_CATEGORIES];

const catLabel = (id) => {
  const found = CATEGORIES.find((c) => c.id.toLowerCase() === String(id || "").toLowerCase());
  if (found) return found.label;
  const def = DEFAULT_CATEGORIES.find((c) => c.id.toLowerCase() === String(id || "").toLowerCase());
  if (def) return def.label;
  return id ? String(id).replace(/_/g, " ") : "Accessories";
};
const formatPkr = (n) => "Rs. " + Math.round(Number(n || 0)).toLocaleString("en-US");

function getDealBadgeText(product) {
  const stock = Number(product.stockCount || 0);
  if (stock <= 0) return "Sold Out";
  const custom = typeof product.dealBadge === "string" ? product.dealBadge.trim() : "";
  if (custom && !/day/i.test(custom)) return custom;
  return `${stock} left`;
}

function safeImageSrc(product) {
  if (typeof product.imageBase64 === "string" && product.imageBase64.length > 20) {
    const clean = product.imageBase64.trim();
    if (/^[A-Za-z0-9+/=]+$/.test(clean.slice(0, 120))) {
      return "data:image/jpeg;base64," + clean;
    }
  }
  if (typeof product.imageUrl === "string" && product.imageUrl.startsWith("https://")) {
    return product.imageUrl;
  }
  return product.category === "SMARTPHONES" || product.category === "TABLETS_LAPTOPS"
    ? "fallback-phone.jpg"
    : "fallback-accessory.jpg";
}

function buildWhatsAppProductUrl(product) {
  const msg = `Assalam o Alaikum Hussnain Lone, I want to inquire about "${product.name}" (${formatPkr(product.pricePkr)}) from DAATA MOBILE website.`;
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
}

function buildWhatsAppOrderUrl(orderId, orderData) {
  const shortId = String(orderId || "").slice(0, 6).toUpperCase();
  const item = orderData.items[0];
  const payLabel = PAYMENT_LABELS[orderData.paymentMethod] || orderData.paymentMethod;
  const lines = [
    `Assalam o Alaikum Hussnain Lone! New Website Order #${shortId}`,
    `Item: ${item.quantity}x ${item.productName}`,
    `Total: ${formatPkr(orderData.totalPkr)} (incl. Rs. ${DELIVERY_FEE_PKR} delivery)`,
    `Payment: ${payLabel}`,
  ];
  if (orderData.transactionId) {
    lines.push(`TID: ${orderData.transactionId}`);
  }
  lines.push(`Customer: ${orderData.customerName}`);
  lines.push(`Phone: ${orderData.customerPhone}`);
  lines.push(`Address: ${orderData.deliveryAddress}`);
  if (orderData.customerNote) {
    lines.push(`Note: ${orderData.customerNote}`);
  }
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(lines.join("\n"))}`;
}

let db = null;
let allProducts = [];
let selectedCategory = "ALL";
let searchTerm = "";
let sortMode = "featured";
let activeProduct = null;
let orderQty = 1;
let selectedPaymentMethod = "CASH_ON_DELIVERY";

const gridEl = document.getElementById("productGrid");
const statusEl = document.getElementById("catalogStatus");
const countEl = document.getElementById("liveProductCount");
const emptyEl = document.getElementById("emptyState");
const emptyMsgEl = document.getElementById("emptyMessage");
const catBarEl = document.getElementById("categoryBar");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const clearFiltersBtn = document.getElementById("clearFiltersBtn");

const copyPaymentBtn = document.getElementById("copyPaymentBtn");
const copyWalletModalBtn = document.getElementById("copyWalletModalBtn");
const openEasyPaisaCardBtn = document.getElementById("openEasyPaisaCardBtn");
const openJazzCashCardBtn = document.getElementById("openJazzCashCardBtn");
const openWalletAppBtn = document.getElementById("openWalletAppBtn");

const modalEl = document.getElementById("productModal");
const modalImg = document.getElementById("modalImage");
const modalCat = document.getElementById("modalCategory");
const modalDealBadge = document.getElementById("modalDealBadge");
const modalStock = document.getElementById("modalStock");
const modalTitle = document.getElementById("modalTitle");
const modalPrice = document.getElementById("modalPrice");
const modalDesc = document.getElementById("modalDesc");
const modalOrderNowBtn = document.getElementById("modalOrderNowBtn");
const modalWaBtn = document.getElementById("modalWhatsAppBtn");
const closeModalBtn = document.getElementById("closeModalBtn");

const orderModalEl = document.getElementById("orderModal");
const closeOrderModalBtn = document.getElementById("closeOrderModalBtn");
const orderForm = document.getElementById("orderForm");
const orderProductName = document.getElementById("orderProductName");
const orderUnitPrice = document.getElementById("orderUnitPrice");
const qtyMinusBtn = document.getElementById("qtyMinusBtn");
const qtyPlusBtn = document.getElementById("qtyPlusBtn");
const orderQtyValue = document.getElementById("orderQtyValue");
const orderSubtotal = document.getElementById("orderSubtotal");
const orderGrandTotal = document.getElementById("orderGrandTotal");
const custName = document.getElementById("custName");
const custPhone = document.getElementById("custPhone");
const custAddress = document.getElementById("custAddress");
const custTid = document.getElementById("custTid");
const custNote = document.getElementById("custNote");
const gpsFillBtn = document.getElementById("gpsFillBtn");
const walletPayBox = document.getElementById("walletPayBox");
const walletMethodTitle = document.getElementById("walletMethodTitle");
const orderError = document.getElementById("orderError");
const submitOrderBtn = document.getElementById("submitOrderBtn");

const orderSuccessView = document.getElementById("orderSuccessView");
const successOrderMeta = document.getElementById("successOrderMeta");
const successWhatsAppBtn = document.getElementById("successWhatsAppBtn");
const successDoneBtn = document.getElementById("successDoneBtn");

if (APK_DOWNLOAD_URL) {
  const link = document.getElementById("apkDownloadLink");
  link.href = APK_DOWNLOAD_URL;
  link.setAttribute("download", "DaataMobile.apk");
}

function wireCopyButton(buttonEl, defaultLabel) {
  if (!buttonEl) return;
  buttonEl.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_ACCOUNT_NUMBER);
      buttonEl.textContent = "Copied ✓";
    } catch {
      buttonEl.textContent = PAYMENT_ACCOUNT_NUMBER;
    }
    setTimeout(() => {
      buttonEl.textContent = defaultLabel;
    }, 2200);
  });
}

async function openPaymentApp(methodKey, triggerBtn, fallbackLabel) {
  const pkg = PAYMENT_PACKAGES[methodKey];
  if (!pkg) return;
  try {
    await navigator.clipboard.writeText(PAYMENT_ACCOUNT_NUMBER);
  } catch {
    // Clipboard unavailable; number remains visible on screen
  }
  if (triggerBtn) {
    triggerBtn.textContent = `${PAYMENT_ACCOUNT_NUMBER} copied! Opening...`;
    setTimeout(() => {
      triggerBtn.textContent = fallbackLabel;
    }, 2800);
  }
  const playStoreUrl = `https://play.google.com/store/apps/details?id=${pkg}`;
  const isAndroid = /Android/i.test(navigator.userAgent || "");
  if (isAndroid) {
    const intentUrl = `intent://#Intent;package=${pkg};scheme=https;S.browser_fallback_url=${encodeURIComponent(playStoreUrl)};end`;
    window.location.href = intentUrl;
  } else {
    window.open(playStoreUrl, "_blank", "noopener,noreferrer");
  }
}

wireCopyButton(copyPaymentBtn, "Copy Number");
wireCopyButton(copyWalletModalBtn, "Copy");
if (openEasyPaisaCardBtn) {
  openEasyPaisaCardBtn.addEventListener("click", () => {
    openPaymentApp("EASYPAISA", openEasyPaisaCardBtn, "↗ Open EasyPaisa");
  });
}
if (openJazzCashCardBtn) {
  openJazzCashCardBtn.addEventListener("click", () => {
    openPaymentApp("JAZZCASH", openJazzCashCardBtn, "↗ Open JazzCash");
  });
}
if (openWalletAppBtn) {
  openWalletAppBtn.addEventListener("click", () => {
    const label = `↗ Copy & Open ${PAYMENT_LABELS[selectedPaymentMethod] || "Payment"} App`;
    openPaymentApp(selectedPaymentMethod, openWalletAppBtn, label);
  });
}

function renderCategories() {
  catBarEl.replaceChildren();
  CATEGORIES.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cat-btn" + (selectedCategory === cat.id ? " active" : "");
    btn.textContent = cat.label;
    btn.addEventListener("click", () => {
      selectedCategory = cat.id;
      renderCategories();
      renderProducts();
    });
    catBarEl.appendChild(btn);
  });
}

function getStockMeta(stock) {
  if (stock <= 0) return { text: "Out of Stock", cls: "out-stock" };
  if (stock <= 3) return { text: `Only ${stock} left`, cls: "low-stock" };
  return { text: "In Stock", cls: "in-stock" };
}

function openProductModal(product) {
  activeProduct = product;
  modalImg.src = safeImageSrc(product);
  modalImg.alt = product.name || "Product photo";
  const parts = [catLabel(product.category), product.brand].filter(Boolean);
  modalCat.textContent = parts.join(" • ");
  modalDealBadge.textContent = getDealBadgeText(product);
  const stock = Number(product.stockCount || 0);
  const st = getStockMeta(stock);
  modalStock.textContent = st.text;
  modalStock.className = "stock-pill " + st.cls;
  modalTitle.textContent = product.name || "";
  modalPrice.textContent = formatPkr(product.pricePkr);
  modalDesc.textContent = product.description || "Contact Hussnain Lone for full specs, colors & warranty.";
  modalOrderNowBtn.disabled = stock <= 0;
  modalOrderNowBtn.textContent = stock <= 0 ? "Out of Stock" : "Order Now (Sends to Owner App)";
  modalWaBtn.href = buildWhatsAppProductUrl(product);
  modalEl.classList.remove("hidden");
}

function updateOrderTotals() {
  if (!activeProduct) return;
  const unitPrice = Math.round(Number(activeProduct.pricePkr || 0));
  const sub = unitPrice * orderQty;
  const grand = sub + DELIVERY_FEE_PKR;
  orderQtyValue.textContent = String(orderQty);
  orderSubtotal.textContent = formatPkr(sub);
  orderGrandTotal.textContent = formatPkr(grand);
}

function openOrderModal(product) {
  if (!product || Number(product.stockCount || 0) <= 0) return;
  activeProduct = product;
  orderQty = 1;
  selectedPaymentMethod = "CASH_ON_DELIVERY";
  orderError.classList.add("hidden");
  orderError.textContent = "";
  orderForm.classList.remove("hidden");
  orderSuccessView.classList.add("hidden");
  orderProductName.textContent = product.name || "Product";
  orderUnitPrice.textContent = `${formatPkr(product.pricePkr)} each`;
  document.querySelectorAll(".pay-opt").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.method === "CASH_ON_DELIVERY");
  });
  walletPayBox.classList.add("hidden");
  custTid.value = "";
  updateOrderTotals();
  modalEl.classList.add("hidden");
  orderModalEl.classList.remove("hidden");
}

modalOrderNowBtn.addEventListener("click", () => {
  if (activeProduct) openOrderModal(activeProduct);
});

qtyMinusBtn.addEventListener("click", () => {
  if (orderQty > 1) {
    orderQty--;
    updateOrderTotals();
  }
});

qtyPlusBtn.addEventListener("click", () => {
  if (!activeProduct) return;
  const maxStock = Math.min(50, Math.max(1, Number(activeProduct.stockCount || 1)));
  if (orderQty < maxStock) {
    orderQty++;
    updateOrderTotals();
  }
});

document.querySelectorAll(".pay-opt").forEach((btn) => {
  btn.addEventListener("click", async () => {
    selectedPaymentMethod = btn.dataset.method || "CASH_ON_DELIVERY";
    document.querySelectorAll(".pay-opt").forEach((b) => b.classList.toggle("active", b === btn));
    if (selectedPaymentMethod === "CASH_ON_DELIVERY") {
      walletPayBox.classList.add("hidden");
    } else {
      const label = PAYMENT_LABELS[selectedPaymentMethod] || selectedPaymentMethod;
      walletMethodTitle.textContent = `${label} Account (${PAYMENT_ACCOUNT_NAME})`;
      if (openWalletAppBtn) {
        openWalletAppBtn.textContent = `↗ Copy & Open ${label} App`;
      }
      walletPayBox.classList.remove("hidden");
      try {
        await navigator.clipboard.writeText(PAYMENT_ACCOUNT_NUMBER);
      } catch {
        // Ignore clipboard errors when permission denied
      }
    }
  });
});

gpsFillBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    gpsFillBtn.textContent = "GPS not supported on this browser";
    return;
  }
  gpsFillBtn.disabled = true;
  gpsFillBtn.textContent = "Fetching GPS location...";
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const lat = pos.coords.latitude.toFixed(5);
      const lon = pos.coords.longitude.toFixed(5);
      let filled = `GPS: ${lat}, ${lon}`;
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.display_name) {
            filled = String(data.display_name).slice(0, 320);
          }
        }
      } catch {
        // Keep GPS coordinates fallback
      }
      custAddress.value = filled;
      gpsFillBtn.textContent = "📍 Location Added ✓";
      gpsFillBtn.disabled = false;
    },
    () => {
      gpsFillBtn.textContent = "📍 Could not access GPS — type address";
      gpsFillBtn.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 10000 },
  );
});

orderForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  orderError.classList.add("hidden");

  if (!db || !activeProduct) {
    orderError.textContent = "Live store connection unavailable. Please order via WhatsApp.";
    orderError.classList.remove("hidden");
    return;
  }

  const name = custName.value.trim();
  const phone = custPhone.value.trim();
  const address = custAddress.value.trim();
  const tid = selectedPaymentMethod === "CASH_ON_DELIVERY" ? "" : custTid.value.trim();
  const note = custNote.value.trim();
  const unitPrice = Math.round(Number(activeProduct.pricePkr || 0));
  const quantity = Math.round(Number(orderQty));
  const totalPkr = Math.round(unitPrice * quantity + DELIVERY_FEE_PKR);

  if (name.length < 2) {
    orderError.textContent = "Please enter your full name (at least 2 characters).";
    orderError.classList.remove("hidden");
    return;
  }
  if (!/^[0-9+\-\s]{7,25}$/.test(phone)) {
    orderError.textContent = "Please enter a valid mobile/WhatsApp number (digits and optional +).";
    orderError.classList.remove("hidden");
    return;
  }
  if (address.length < 5) {
    orderError.textContent = "Please enter your full delivery address, city & country.";
    orderError.classList.remove("hidden");
    return;
  }
  if (unitPrice <= 0 || quantity < 1 || quantity > 50) {
    orderError.textContent = "Invalid product quantity or price.";
    orderError.classList.remove("hidden");
    return;
  }

  submitOrderBtn.disabled = true;
  submitOrderBtn.textContent = "Sending Order to Owner App...";

  const orderPayload = {
    customerId: "web_guest",
    customerName: name.slice(0, 100),
    customerPhone: phone.slice(0, 25),
    deliveryAddress: address.slice(0, 350),
    customerNote: note.slice(0, 300),
    items: [
      {
        productId: String(activeProduct.id).slice(0, 128),
        productName: String(activeProduct.name || "Item").slice(0, 140),
        unitPricePkr: unitPrice,
        quantity,
      },
    ],
    totalPkr,
    paymentMethod: selectedPaymentMethod,
    transactionId: tid.slice(0, 80),
    orderSource: "WEBSITE",
    status: "PENDING",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const docRef = await addDoc(collection(db, "orders"), orderPayload);
    const shortId = docRef.id.slice(0, 6).toUpperCase();
    successOrderMeta.textContent = `Order #${shortId} • ${formatPkr(totalPkr)} • ${PAYMENT_LABELS[selectedPaymentMethod]}`;
    successWhatsAppBtn.href = buildWhatsAppOrderUrl(docRef.id, orderPayload);
    orderForm.classList.add("hidden");
    orderSuccessView.classList.remove("hidden");
    custNote.value = "";
    custTid.value = "";
  } catch (err) {
    console.error("Order submit error:", err);
    orderError.textContent = "Could not submit order right now. Please try again or tap WhatsApp.";
    orderError.classList.remove("hidden");
  } finally {
    submitOrderBtn.disabled = false;
    submitOrderBtn.textContent = "Place Live Order Now";
  }
});

function renderProducts() {
  const q = searchTerm.trim().toLowerCase();
  let list = allProducts.filter((p) => {
    const catOk = selectedCategory === "ALL" || p.category === selectedCategory;
    const textOk =
      !q ||
      (p.name || "").toLowerCase().includes(q) ||
      (p.brand || "").toLowerCase().includes(q) ||
      (p.description || "").toLowerCase().includes(q) ||
      catLabel(p.category).toLowerCase().includes(q);
    return catOk && textOk;
  });

  if (sortMode === "price_low") {
    list.sort((a, b) => (a.pricePkr || 0) - (b.pricePkr || 0));
  } else if (sortMode === "price_high") {
    list.sort((a, b) => (b.pricePkr || 0) - (a.pricePkr || 0));
  } else if (sortMode === "newest") {
    list.sort((a, b) => (b._ts || 0) - (a._ts || 0));
  } else {
    list.sort((a, b) => {
      if (Boolean(b.featured) !== Boolean(a.featured)) return b.featured ? 1 : -1;
      return (b._ts || 0) - (a._ts || 0);
    });
  }

  gridEl.replaceChildren();
  if (list.length === 0) {
    emptyEl.classList.remove("hidden");
    emptyMsgEl.textContent =
      allProducts.length === 0
        ? "Products added by Hussnain Lone in the DAATA MOBILE app will appear here automatically."
        : "No matching products found. Try clearing filters.";
    return;
  }

  emptyEl.classList.add("hidden");
  list.forEach((product) => {
    const stock = Number(product.stockCount || 0);
    const card = document.createElement("article");
    card.className = "product-card";
    card.addEventListener("click", () => openProductModal(product));

    const imgWrap = document.createElement("div");
    imgWrap.className = "card-img-wrap";

    const img = document.createElement("img");
    img.className = "card-img";
    img.loading = "lazy";
    img.src = safeImageSrc(product);
    img.alt = product.name || "Product";
    img.onerror = () => {
      img.src = "fallback-accessory.jpg";
    };
    imgWrap.appendChild(img);

    if (product.featured) {
      const top = document.createElement("span");
      top.className = "top-badge";
      top.textContent = "TOP";
      imgWrap.appendChild(top);
    }

    // Only show overlay on image when sold out; stock left count sits beside the price below
    if (stock <= 0) {
      const stBadge = document.createElement("span");
      stBadge.className = "stock-badge out-stock";
      stBadge.textContent = "Out of Stock";
      imgWrap.appendChild(stBadge);
    }

    const body = document.createElement("div");
    body.className = "card-body";

    const cat = document.createElement("div");
    cat.className = "card-cat";
    cat.textContent = [catLabel(product.category), product.brand].filter(Boolean).join(" • ");

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = product.name || "Item";

    const priceRow = document.createElement("div");
    priceRow.className = "card-price-row";

    const price = document.createElement("span");
    price.className = "card-price";
    price.textContent = formatPkr(product.pricePkr);

    const dealPill = document.createElement("span");
    dealPill.className = "deal-pill";
    dealPill.textContent = getDealBadgeText(product);

    priceRow.append(price, dealPill);

    const actionsRow = document.createElement("div");
    actionsRow.className = "card-actions-row";

    const orderBtn = document.createElement("button");
    orderBtn.type = "button";
    orderBtn.className = "btn btn-gold btn-sm btn-order";
    orderBtn.disabled = stock <= 0;
    orderBtn.textContent = stock <= 0 ? "Out of Stock" : "Order Now";
    orderBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openOrderModal(product);
    });

    const waBtn = document.createElement("a");
    waBtn.className = "btn btn-emerald btn-sm btn-wa";
    waBtn.href = buildWhatsAppProductUrl(product);
    waBtn.target = "_blank";
    waBtn.rel = "noopener noreferrer";
    waBtn.setAttribute("aria-label", `WhatsApp inquiry for ${product.name}`);
    waBtn.textContent = "WA";
    waBtn.addEventListener("click", (e) => e.stopPropagation());

    actionsRow.append(orderBtn, waBtn);
    body.append(cat, title, priceRow, actionsRow);
    card.append(imgWrap, body);
    gridEl.appendChild(card);
  });
}

searchInput.addEventListener("input", (e) => {
  searchTerm = e.target.value;
  renderProducts();
});
sortSelect.addEventListener("change", (e) => {
  sortMode = e.target.value;
  renderProducts();
});
clearFiltersBtn.addEventListener("click", () => {
  searchTerm = "";
  selectedCategory = "ALL";
  searchInput.value = "";
  renderCategories();
  renderProducts();
});
closeModalBtn.addEventListener("click", () => modalEl.classList.add("hidden"));
modalEl.addEventListener("click", (e) => {
  if (e.target === modalEl) modalEl.classList.add("hidden");
});
closeOrderModalBtn.addEventListener("click", () => orderModalEl.classList.add("hidden"));
orderModalEl.addEventListener("click", (e) => {
  if (e.target === orderModalEl) orderModalEl.classList.add("hidden");
});
successDoneBtn.addEventListener("click", () => orderModalEl.classList.add("hidden"));

renderCategories();

// Connect live to Firestore (public read of active products + create-only website guest orders)
try {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app, DATABASE_ID);
  const q = query(collection(db, "products"), where("active", "==", true));

  onSnapshot(
    q,
    (snapshot) => {
      allProducts = snapshot.docs.map((doc) => {
        const d = doc.data();
        const ts = d.createdAt && typeof d.createdAt.toMillis === "function" ? d.createdAt.toMillis() : 0;
        return { id: doc.id, ...d, _ts: ts };
      });
      countEl.textContent = String(allProducts.length);
      statusEl.textContent = `Showing ${allProducts.length} live item(s) synced from DAATA MOBILE app.`;
      renderProducts();
    },
    (err) => {
      console.error("Firestore read error:", err);
      statusEl.textContent = "Unable to load live catalog right now. Please refresh or contact us on WhatsApp.";
      countEl.textContent = "0";
      renderProducts();
    },
  );
  // Live sync dynamic shop categories managed by owner
  onSnapshot(
    collection(db, "categories"),
    (catSnap) => {
      if (catSnap.empty) {
        CATEGORIES = [{ id: "ALL", label: "All Items" }, ...DEFAULT_CATEGORIES];
      } else {
        const dynamic = catSnap.docs
          .map((doc) => {
            const d = doc.data();
            return { id: doc.id, label: String(d.name || doc.id), sortOrder: Number(d.sortOrder || 0) };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label));
        CATEGORIES = [{ id: "ALL", label: "All Items" }, ...dynamic];
      }
      if (selectedCategory !== "ALL" && !CATEGORIES.some((c) => c.id === selectedCategory)) {
        selectedCategory = "ALL";
      }
      renderCategories();
      renderProducts();
    },
    (err) => {
      console.warn("Categories read fallback:", err);
    },
  );
} catch (err) {
  console.error("Firebase init error:", err);
  statusEl.textContent = "Live catalog unavailable offline.";
}

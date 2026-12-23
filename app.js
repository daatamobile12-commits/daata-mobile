import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  query,
  where,
  onSnapshot,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

// Default fallback APK link (owner can override live from Android App -> Owner -> Store tab!)
const APK_DOWNLOAD_URL = "https://github.com/daatamobile12-commits/daata-mobile/releases/download/App/app-debug.apk";
const WHATSAPP_PHONE = "923066640005";
const OWNER_EMAIL = "hussnain.lone786@gmail.com";
let DELIVERY_FEE_PKR = 200;
const PAYMENT_ACCOUNT_NUMBER = "03066640003";
const PAYMENT_ACCOUNT_NAME = "Qamarurhman";
const DEFAULT_MAPS_URL = "https://share.google/bbM63PcLCUxqaCAzF";
const DEFAULT_LOCATION = "Ali Pur Chattha, Madina Chowk, Ahmed Center";

const PAYMENT_LABELS = {
  CASH_ON_DELIVERY: "Cash on Delivery",
  EASYPAISA: "EasyPaisa",
  JAZZCASH: "JazzCash",
};
const PAYMENT_PACKAGES = {
  EASYPAISA: "pk.com.telenor.phoenix",
  JAZZCASH: "com.techlogix.mobilinkcustomer",
};
const CART_STORAGE_KEY = "daata_cart_v1";
const ORDERS_STORAGE_KEY = "daata_my_orders_v1";
const CUSTOMER_STORAGE_KEY = "daata_saved_customer_v1";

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

function safeBannerSrc(base64, url, fallbackFile) {
  if (typeof base64 === "string" && base64.length > 20) {
    const clean = base64.trim();
    if (/^[A-Za-z0-9+/=]+$/.test(clean.slice(0, 120))) {
      return "data:image/jpeg;base64," + clean;
    }
  }
  if (typeof url === "string" && url.trim().startsWith("https://")) {
    return url.trim();
  }
  return fallbackFile;
}

function applyStorefrontConfig(cfg) {
  if (!cfg || typeof cfg !== "object") return;
  const heroBadgeEl = document.getElementById("heroBadge");
  const heroTitleEl = document.getElementById("heroTitle");
  const heroSubtitleEl = document.getElementById("heroSubtitle");
  const heroBgImg = document.getElementById("heroBgImg");
  const heroLocationPill = document.getElementById("heroLocationPill");
  const menuLocationText = document.getElementById("menuLocationText");
  const footerLocationText = document.getElementById("footerLocationText");
  const announcementBar = document.getElementById("announcementBar");
  const announcementText = document.getElementById("announcementText");
  const repairSection = document.getElementById("repair-service");
  const repairTitleEl = document.getElementById("repairTitle");
  const repairSubtitleEl = document.getElementById("repairSubtitle");
  const repairBgImg = document.getElementById("repairBgImg");
  const deliveryFeeStat = document.getElementById("deliveryFeeStat");
  const trustDeliveryText = document.getElementById("trustDeliveryText");
  const apkLinkEl = document.getElementById("apkDownloadLink");

  if (heroBadgeEl && typeof cfg.heroBadge === "string" && cfg.heroBadge.trim()) {
    heroBadgeEl.textContent = cfg.heroBadge.trim();
  }
  if (heroTitleEl && typeof cfg.heroTitle === "string" && cfg.heroTitle.trim()) {
    heroTitleEl.textContent = cfg.heroTitle.trim().replace(/\n+/g, " ");
  }
  if (heroSubtitleEl && typeof cfg.heroSubtitle === "string" && cfg.heroSubtitle.trim()) {
    heroSubtitleEl.textContent = cfg.heroSubtitle.trim();
  }
  if (heroBgImg) {
    const nextHeroSrc = safeBannerSrc(cfg.heroImageBase64, cfg.heroImageUrl, "hero-showcase.jpg");
    heroBgImg.src = nextHeroSrc;
    heroBgImg.onerror = () => {
      heroBgImg.src = "hero-showcase.jpg";
    };
  }

  const announce = typeof cfg.announcement === "string" ? cfg.announcement.trim() : "";
  if (announcementBar && announcementText) {
    if (announce) {
      announcementText.textContent = announce;
      announcementBar.classList.remove("hidden");
    } else {
      announcementText.textContent = "";
      announcementBar.classList.add("hidden");
    }
  }

  const loc = typeof cfg.locationText === "string" && cfg.locationText.trim()
    ? cfg.locationText.trim()
    : DEFAULT_LOCATION;
  if (heroLocationPill) heroLocationPill.textContent = loc;
  if (menuLocationText) menuLocationText.textContent = loc;
  if (footerLocationText) footerLocationText.textContent = loc;

  const mapsUrl = typeof cfg.mapsUrl === "string" && cfg.mapsUrl.trim().startsWith("https://")
    ? cfg.mapsUrl.trim()
    : DEFAULT_MAPS_URL;
  document.querySelectorAll("[data-maps-link]").forEach((el) => {
    el.setAttribute("href", mapsUrl);
  });

  if (repairSection) {
    const enabled = cfg.repairEnabled !== false;
    repairSection.classList.toggle("hidden", !enabled);
  }
  if (repairTitleEl && typeof cfg.repairTitle === "string" && cfg.repairTitle.trim()) {
    repairTitleEl.textContent = cfg.repairTitle.trim();
  }
  if (repairSubtitleEl && typeof cfg.repairSubtitle === "string" && cfg.repairSubtitle.trim()) {
    repairSubtitleEl.textContent = cfg.repairSubtitle.trim();
  }
  if (repairBgImg) {
    const nextRepairSrc = safeBannerSrc(cfg.repairImageBase64, cfg.repairImageUrl, "repair-service.jpg");
    repairBgImg.src = nextRepairSrc;
    repairBgImg.onerror = () => {
      repairBgImg.src = "repair-service.jpg";
    };
  }

  const feeNum = Number(cfg.deliveryFeePkr);
  if (Number.isFinite(feeNum) && feeNum >= 0 && feeNum <= 50000) {
    DELIVERY_FEE_PKR = Math.round(feeNum);
  }
  const orderFeeEl = document.getElementById("orderDeliveryFee");
  const cartFeeEl = document.getElementById("cartDeliveryFee");
  const payNoteEl = document.getElementById("paymentDeliveryNote");
  if (orderFeeEl) orderFeeEl.textContent = DELIVERY_FEE_PKR === 0 ? "Free" : `Rs. ${DELIVERY_FEE_PKR}`;
  if (cartFeeEl) cartFeeEl.textContent = DELIVERY_FEE_PKR === 0 ? "Free" : `Rs. ${DELIVERY_FEE_PKR}`;
  if (payNoteEl) payNoteEl.textContent = `AMOUNT PAYABLE (INCL. RS. ${DELIVERY_FEE_PKR} DELIVERY)`;
  if (typeof syncCartBadges === "function") syncCartBadges();
  if (typeof renderCartModal === "function") renderCartModal();
  if (typeof updateOrderTotals === "function") updateOrderTotals();

  const apkUrl = typeof cfg.apkUrl === "string" ? cfg.apkUrl.trim() : "";
  if (apkLinkEl) {
    if (apkUrl.startsWith("https://")) {
      apkLinkEl.href = apkUrl;
      apkLinkEl.setAttribute("download", "DaataMobile.apk");
    } else if (APK_DOWNLOAD_URL) {
      apkLinkEl.href = APK_DOWNLOAD_URL;
      apkLinkEl.setAttribute("download", "DaataMobile.apk");
    }
  }
}

function buildWhatsAppProductUrl(product) {
  const msg = `Assalam o Alaikum Hussnain Lone, I want to inquire about "${product.name}" (${formatPkr(product.pricePkr)}) from DAATA MOBILE website.`;
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
}

function buildGmailProductUrl(product) {
  const subject = `Inquiry: ${product.name} (${formatPkr(product.pricePkr)})`;
  const body = `Assalam o Alaikum Hussnain Lone,\n\nI want to inquire about "${product.name}" (${formatPkr(product.pricePkr)}) from the DAATA MOBILE website.\n`;
  return `mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function buildOrderMessageLines(orderId, orderData, customerEmail) {
  const shortId = String(orderId || "").slice(0, 6).toUpperCase();
  const payLabel = PAYMENT_LABELS[orderData.paymentMethod] || orderData.paymentMethod;
  const itemLines = orderData.items.map((it) => `• ${it.quantity}x ${it.productName} (${formatPkr(it.unitPricePkr)})`);
  const lines = [
    `Assalam o Alaikum Hussnain Lone! New Website Order #${shortId}`,
    ...itemLines,
    `Total: ${formatPkr(orderData.totalPkr)}`,
    `Payment: ${payLabel}`,
  ];
  if (orderData.transactionId) lines.push(`TID: ${orderData.transactionId}`);
  lines.push(`Customer: ${orderData.customerName}`);
  lines.push(`Phone: ${orderData.customerPhone}`);
  if (customerEmail) lines.push(`Email: ${customerEmail}`);
  lines.push(`Address: ${orderData.deliveryAddress}`);
  if (orderData.customerNote) lines.push(`Note: ${orderData.customerNote}`);
  return lines;
}

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or unavailable
  }
}

let toastTimer = null;
const toastBanner = document.getElementById("toastBanner");
function showToast(text) {
  if (!toastBanner) return;
  toastBanner.textContent = text;
  toastBanner.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastBanner.classList.add("hidden"), 2600);
}

let db = null;
let auth = null;
let currentAuthUser = null;
let unsubAccountOrders = null;
let unsubChatThread = null;
let unsubChatMessages = null;
let activeChatThreadData = null;
let currentUnreadCustomerCount = 0;
let initializedWebUnread = -1;
let allProducts = [];
let selectedCategory = "ALL";
let searchTerm = "";
let sortMode = "featured";
let activeProduct = null;
let checkoutMode = "DIRECT"; // "DIRECT" | "CART"
let directOrderItem = null; // { productId, name, unitPricePkr, quantity, maxStock, image }
let currentStep = 1;
let selectedPaymentMethod = "CASH_ON_DELIVERY";
let cartItems = readStorage(CART_STORAGE_KEY, []);
if (!Array.isArray(cartItems)) cartItems = [];
let savedOrders = readStorage(ORDERS_STORAGE_KEY, []);
if (!Array.isArray(savedOrders)) savedOrders = [];

// Catalog elements
const gridEl = document.getElementById("productGrid");
const statusEl = document.getElementById("catalogStatus");
const countEl = document.getElementById("liveProductCount");
const emptyEl = document.getElementById("emptyState");
const emptyMsgEl = document.getElementById("emptyMessage");
const catBarEl = document.getElementById("categoryBar");
const searchInput = document.getElementById("searchInput");
const searchClearBtn = document.getElementById("searchClearBtn");
const sortSelect = document.getElementById("sortSelect");
const clearFiltersBtn = document.getElementById("clearFiltersBtn");

// Top payment card controls
const copyPaymentBtn = document.getElementById("copyPaymentBtn");
const openEasyPaisaCardBtn = document.getElementById("openEasyPaisaCardBtn");
const openJazzCashCardBtn = document.getElementById("openJazzCashCardBtn");

// Header Cart & 3-Dot Overflow Menu controls
const cartHeaderBtn = document.getElementById("cartHeaderBtn");
const cartBadgeCount = document.getElementById("cartBadgeCount");
const floatingCartBar = document.getElementById("floatingCartBar");
const fcbCount = document.getElementById("fcbCount");
const fcbItemsLabel = document.getElementById("fcbItemsLabel");
const fcbTotalLabel = document.getElementById("fcbTotalLabel");

const moreMenuBtn = document.getElementById("moreMenuBtn");
const moreMenuDropdown = document.getElementById("moreMenuDropdown");
const menuCartBtn = document.getElementById("menuCartBtn");
const menuCartBadge = document.getElementById("menuCartBadge");
const menuOrdersBtn = document.getElementById("menuOrdersBtn");
const menuOrdersBadge = document.getElementById("menuOrdersBadge");
const menuEasyPaisaBtn = document.getElementById("menuEasyPaisaBtn");
const menuJazzCashBtn = document.getElementById("menuJazzCashBtn");
const menuCopyPayBtn = document.getElementById("menuCopyPayBtn");
const menuShareBtn = document.getElementById("menuShareBtn");

// Product Detail Modal
const modalEl = document.getElementById("productModal");
const modalImg = document.getElementById("modalImage");
const modalCat = document.getElementById("modalCategory");
const modalDealBadge = document.getElementById("modalDealBadge");
const modalStock = document.getElementById("modalStock");
const modalTitle = document.getElementById("modalTitle");
const modalPrice = document.getElementById("modalPrice");
const modalDesc = document.getElementById("modalDesc");
const modalAddToCartBtn = document.getElementById("modalAddToCartBtn");
const modalOrderNowBtn = document.getElementById("modalOrderNowBtn");
const modalInquiryBtn = document.getElementById("modalInquiryBtn");
const modalGmailBtn = document.getElementById("modalGmailBtn");
const closeModalBtn = document.getElementById("closeModalBtn");

// Direct In-App Inquiry Modal (writes straight to Owner App -> Messages -> Web Inbox)
const inquiryModalEl = document.getElementById("inquiryModal");
const closeInquiryModalBtn = document.getElementById("closeInquiryModalBtn");
const inquiryFormView = document.getElementById("inquiryFormView");
const inqSuccessView = document.getElementById("inqSuccessView");
const inqSuccessMeta = document.getElementById("inqSuccessMeta");
const inquiryProductBadge = document.getElementById("inquiryProductBadge");
const inquiryProductText = document.getElementById("inquiryProductText");
const inquiryClearProductBtn = document.getElementById("inquiryClearProductBtn");
const inqName = document.getElementById("inqName");
const inqPhone = document.getElementById("inqPhone");
const inqMessage = document.getElementById("inqMessage");
const inqError = document.getElementById("inqError");
const inqSubmitBtn = document.getElementById("inqSubmitBtn");
const inqDoneBtn = document.getElementById("inqDoneBtn");
const dockCartBtn = document.getElementById("dockCartBtn");
let selectedInquiryTopic = "GENERAL";
let selectedInquiryProduct = "";

// 3-Step Checkout Modal
const orderModalEl = document.getElementById("orderModal");
const orderModalTitle = document.getElementById("orderModalTitle");
const closeOrderModalBtn = document.getElementById("closeOrderModalBtn");
const checkoutStepper = document.getElementById("checkoutStepper");
const stepPanels = {
  1: document.getElementById("stepPanel1"),
  2: document.getElementById("stepPanel2"),
  3: document.getElementById("stepPanel3"),
};
const orderSuccessView = document.getElementById("orderSuccessView");

// Step 1 fields
const savedAddrBanner = document.getElementById("savedAddrBanner");
const clearSavedAddrBtn = document.getElementById("clearSavedAddrBtn");
const custName = document.getElementById("custName");
const custPhone = document.getElementById("custPhone");
const custEmail = document.getElementById("custEmail");
const custAddress = document.getElementById("custAddress");
const custNote = document.getElementById("custNote");
const gpsFillBtn = document.getElementById("gpsFillBtn");
const step1Error = document.getElementById("step1Error");
const toStep2Btn = document.getElementById("toStep2Btn");

// Step 2 summary
const summaryCustomerName = document.getElementById("summaryCustomerName");
const summaryCustomerContact = document.getElementById("summaryCustomerContact");
const summaryCustomerAddress = document.getElementById("summaryCustomerAddress");
const changeAddressBtn = document.getElementById("changeAddressBtn");
const checkoutItemsList = document.getElementById("checkoutItemsList");
const orderPriceCountLabel = document.getElementById("orderPriceCountLabel");
const orderSubtotal = document.getElementById("orderSubtotal");
const orderGrandTotal = document.getElementById("orderGrandTotal");
const backToStep1Btn = document.getElementById("backToStep1Btn");
const toStep3Btn = document.getElementById("toStep3Btn");

// Step 3 payment
const paymentGrandTotal = document.getElementById("paymentGrandTotal");
const backToStep2TopBtn = document.getElementById("backToStep2TopBtn");
const backToStep2Btn = document.getElementById("backToStep2Btn");
const codAmountText = document.getElementById("codAmountText");
const tidFieldWrap = document.getElementById("tidFieldWrap");
const custTid = document.getElementById("custTid");
const orderError = document.getElementById("orderError");
const submitOrderBtn = document.getElementById("submitOrderBtn");

// Success
const successOrderMeta = document.getElementById("successOrderMeta");
const successWhatsAppBtn = document.getElementById("successWhatsAppBtn");
const successGmailBtn = document.getElementById("successGmailBtn");
const successDoneBtn = document.getElementById("successDoneBtn");

// Cart Modal
const cartModalEl = document.getElementById("cartModal");
const closeCartModalBtn = document.getElementById("closeCartModalBtn");
const cartEmptyState = document.getElementById("cartEmptyState");
const cartFilledState = document.getElementById("cartFilledState");
const cartBrowseBtn = document.getElementById("cartBrowseBtn");
const cartSummaryCount = document.getElementById("cartSummaryCount");
const clearCartBtn = document.getElementById("clearCartBtn");
const cartItemsContainer = document.getElementById("cartItemsContainer");
const cartSubtotalLabel = document.getElementById("cartSubtotalLabel");
const cartSubtotalVal = document.getElementById("cartSubtotalVal");
const cartGrandTotalVal = document.getElementById("cartGrandTotalVal");
const cartCheckoutBtn = document.getElementById("cartCheckoutBtn");

// My Orders Modal
const myOrdersModalEl = document.getElementById("myOrdersModal");
const closeMyOrdersBtn = document.getElementById("closeMyOrdersBtn");
const myOrdersEmpty = document.getElementById("myOrdersEmpty");
const myOrdersList = document.getElementById("myOrdersList");
const ordersBrowseBtn = document.getElementById("ordersBrowseBtn");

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
      showToast(`Copied ${PAYMENT_ACCOUNT_NUMBER} (${PAYMENT_ACCOUNT_NAME})`);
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
    // Clipboard unavailable; number remains visible
  }
  showToast(`${PAYMENT_ACCOUNT_NUMBER} copied! Opening ${PAYMENT_LABELS[methodKey]}...`);
  if (triggerBtn) {
    triggerBtn.textContent = "Copied ✓ Opening...";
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
document.querySelectorAll(".copy-wallet-btn").forEach((btn) => wireCopyButton(btn, "Copy"));
if (openEasyPaisaCardBtn) {
  openEasyPaisaCardBtn.addEventListener("click", () => openPaymentApp("EASYPAISA", openEasyPaisaCardBtn, "↗ Open EasyPaisa"));
}
if (openJazzCashCardBtn) {
  openJazzCashCardBtn.addEventListener("click", () => openPaymentApp("JAZZCASH", openJazzCashCardBtn, "↗ Open JazzCash"));
}
document.querySelectorAll(".open-wallet-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const method = btn.dataset.method || "EASYPAISA";
    openPaymentApp(method, btn, `↗ Copy & Open ${PAYMENT_LABELS[method]} App`);
  });
});

// 3-Dot Overflow Menu behavior
function setMoreMenuOpen(open) {
  if (!moreMenuBtn || !moreMenuDropdown) return;
  moreMenuDropdown.classList.toggle("hidden", !open);
  moreMenuBtn.setAttribute("aria-expanded", String(open));
}

if (moreMenuBtn && moreMenuDropdown) {
  moreMenuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = moreMenuDropdown.classList.contains("hidden");
    setMoreMenuOpen(isHidden);
  });

  moreMenuDropdown.querySelectorAll("a.menu-item").forEach((link) => {
    link.addEventListener("click", () => setMoreMenuOpen(false));
  });

  document.addEventListener("click", (e) => {
    if (!moreMenuDropdown.classList.contains("hidden")) {
      if (!moreMenuDropdown.contains(e.target) && !moreMenuBtn.contains(e.target)) {
        setMoreMenuOpen(false);
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setMoreMenuOpen(false);
      modalEl.classList.add("hidden");
      orderModalEl.classList.add("hidden");
      cartModalEl.classList.add("hidden");
      myOrdersModalEl.classList.add("hidden");
      if (inquiryModalEl) inquiryModalEl.classList.add("hidden");
    }
  });
}

// ===== Direct In-App Inquiry Modal (Owner App -> Messages -> Web Inbox) =====
const INQUIRY_TOPIC_LABELS = {
  GENERAL: "General Inquiry",
  REPAIR: "Repair Service",
  PRODUCT: "Product Price",
  ORDER: "Order Help",
};

function setInquiryTopic(topic) {
  const valid = Object.prototype.hasOwnProperty.call(INQUIRY_TOPIC_LABELS, topic) ? topic : "GENERAL";
  selectedInquiryTopic = valid;
  document.querySelectorAll(".inquiry-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.topic === valid);
  });
}

function setInquiryProductContext(name) {
  selectedInquiryProduct = typeof name === "string" ? name.trim().slice(0, 140) : "";
  if (inquiryProductBadge && inquiryProductText) {
    if (selectedInquiryProduct) {
      inquiryProductText.textContent = `About: ${selectedInquiryProduct}`;
      inquiryProductBadge.classList.remove("hidden");
    } else {
      inquiryProductText.textContent = "";
      inquiryProductBadge.classList.add("hidden");
    }
  }
}

function openInquiryModal(topic = "GENERAL", productName = "") {
  openDirectChat(topic, productName, 0);
}

function closeInquiryModal() {
  if (inquiryModalEl) inquiryModalEl.classList.add("hidden");
}

let pendingDirectChat = null;

function openDirectChat(topic = "GENERAL", productName = "", productPricePkr = 0) {
  if (typeof setMoreMenuOpen === "function") setMoreMenuOpen(false);
  if (modalEl) modalEl.classList.add("hidden");
  if (cartModalEl) cartModalEl.classList.add("hidden");
  if (orderModalEl) orderModalEl.classList.add("hidden");
  if (myOrdersModalEl) myOrdersModalEl.classList.add("hidden");
  if (inquiryModalEl) inquiryModalEl.classList.add("hidden");

  const cleanProd = String(productName || "").trim();
  const cleanPrice = Math.round(Number(productPricePkr || 0));
  const prefillText = cleanProd
    ? `Hi, I am interested in: ${cleanProd}${cleanPrice > 0 ? ` (${formatPkr(cleanPrice)})` : ""}. Is it available?`
    : topic === "REPAIR"
      ? "Hi, I need mobile repair service. Phone model & issue: "
      : "";

  if (!currentAuthUser || !currentAuthUser.uid) {
    pendingDirectChat = { topic, productName: cleanProd, productPricePkr: cleanPrice, prefillText };
    if (typeof openAccountModal === "function") openAccountModal("chat");
    showToast("Please sign in with Google to chat directly with Owner.");
    return;
  }

  pendingDirectChat = null;
  if (typeof openAccountModal === "function") openAccountModal("chat");
  if (cleanProd) {
    sendLiveWebChatMessage(prefillText, "PRODUCT", cleanProd);
  } else if (prefillText && liveChatInput && !liveChatInput.value.trim()) {
    liveChatInput.value = prefillText;
    liveChatInput.focus();
  } else if (liveChatInput) {
    liveChatInput.focus();
  }
}

document.querySelectorAll("[data-open-inquiry]").forEach((btn) => {
  btn.addEventListener("click", () => {
    openDirectChat(btn.dataset.openInquiry || "GENERAL");
  });
});

document.querySelectorAll(".inquiry-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    setInquiryTopic(chip.dataset.topic || "GENERAL");
  });
});

if (inquiryClearProductBtn) {
  inquiryClearProductBtn.addEventListener("click", () => setInquiryProductContext(""));
}
if (closeInquiryModalBtn) closeInquiryModalBtn.addEventListener("click", closeInquiryModal);
if (inqDoneBtn) inqDoneBtn.addEventListener("click", closeInquiryModal);
if (inquiryModalEl) {
  inquiryModalEl.addEventListener("click", (e) => {
    if (e.target === inquiryModalEl) closeInquiryModal();
  });
}
if (modalInquiryBtn) {
  modalInquiryBtn.addEventListener("click", () => {
    const pName = activeProduct ? String(activeProduct.name || "") : "";
    const pPrice = activeProduct ? Number(activeProduct.pricePkr || 0) : 0;
    openDirectChat("PRODUCT", pName, pPrice);
  });
}
if (dockCartBtn) {
  dockCartBtn.addEventListener("click", openCartModal);
}

if (inqSubmitBtn) {
  inqSubmitBtn.addEventListener("click", async () => {
    if (inqError) inqError.classList.add("hidden");
    const name = (inqName?.value || "").trim();
    const phone = (inqPhone?.value || "").trim();
    const message = (inqMessage?.value || "").trim();

    if (name.length < 2 || name.length > 100) {
      inqError.textContent = "Please enter your name (at least 2 characters).";
      inqError.classList.remove("hidden");
      return;
    }
    if (!/^[0-9+\-\s]{7,25}$/.test(phone)) {
      inqError.textContent = "Please enter a valid phone number so the owner can reach you.";
      inqError.classList.remove("hidden");
      return;
    }
    if (message.length < 2 || message.length > 1000) {
      inqError.textContent = "Please write a short message or repair issue (at least 2 characters).";
      inqError.classList.remove("hidden");
      return;
    }
    if (!db) {
      inqError.textContent = "Live connection unavailable. Please call +92 306 6640005.";
      inqError.classList.remove("hidden");
      return;
    }

    inqSubmitBtn.disabled = true;
    inqSubmitBtn.textContent = "Sending to Owner App...";
    try {
      await addDoc(collection(db, "web_inquiries"), {
        customerName: name,
        customerPhone: phone,
        topic: selectedInquiryTopic,
        productName: selectedInquiryProduct,
        message,
        status: "NEW",
        ownerNote: "",
        orderSource: "WEBSITE",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const prev = readStorage(CUSTOMER_STORAGE_KEY, {}) || {};
      writeStorage(CUSTOMER_STORAGE_KEY, { ...prev, name, phone });

      if (inqSuccessMeta) {
        const topicLabel = INQUIRY_TOPIC_LABELS[selectedInquiryTopic] || "Inquiry";
        inqSuccessMeta.textContent = `${topicLabel} sent from ${name} (${phone})`;
      }
      if (inqMessage) inqMessage.value = "";
      if (inquiryFormView) inquiryFormView.classList.add("hidden");
      if (inqSuccessView) inqSuccessView.classList.remove("hidden");
      showToast("Message sent straight to Owner App!");
    } catch (err) {
      console.error("Inquiry submit error:", err);
      inqError.textContent = "Could not send message right now. Please try again or call owner.";
      inqError.classList.remove("hidden");
    } finally {
      inqSubmitBtn.disabled = false;
      inqSubmitBtn.textContent = "Send Directly to Owner App";
    }
  });
}

if (menuCartBtn) {
  menuCartBtn.addEventListener("click", () => {
    setMoreMenuOpen(false);
    openCartModal();
  });
}
if (menuOrdersBtn) {
  menuOrdersBtn.addEventListener("click", () => {
    setMoreMenuOpen(false);
    openMyOrdersModal();
  });
}
if (menuEasyPaisaBtn) {
  menuEasyPaisaBtn.addEventListener("click", () => {
    setMoreMenuOpen(false);
    openPaymentApp("EASYPAISA", null, "Open EasyPaisa");
  });
}
if (menuJazzCashBtn) {
  menuJazzCashBtn.addEventListener("click", () => {
    setMoreMenuOpen(false);
    openPaymentApp("JAZZCASH", null, "Open JazzCash");
  });
}
if (menuCopyPayBtn) {
  menuCopyPayBtn.addEventListener("click", async () => {
    setMoreMenuOpen(false);
    try {
      await navigator.clipboard.writeText(PAYMENT_ACCOUNT_NUMBER);
      showToast(`Copied ${PAYMENT_ACCOUNT_NUMBER} (${PAYMENT_ACCOUNT_NAME})`);
    } catch {
      showToast(`Number: ${PAYMENT_ACCOUNT_NUMBER} (${PAYMENT_ACCOUNT_NAME})`);
    }
  });
}
if (menuShareBtn) {
  menuShareBtn.addEventListener("click", async () => {
    setMoreMenuOpen(false);
    const shareUrl = window.location.href.split("#")[0];
    const shareData = {
      title: "DAATA MOBILE — Mobile accessories, Wholesale rate",
      text: "Order wholesale mobile accessories live from DAATA MOBILE (Worldwide delivery).",
      url: shareUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // User cancelled or share unsupported; fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast("Website link copied! Ready to share.");
    } catch {
      showToast(shareUrl);
    }
  });
}

// ===== Saved Customer Autofill =====
function loadSavedCustomer() {
  const saved = readStorage(CUSTOMER_STORAGE_KEY, null);
  if (!saved) {
    savedAddrBanner.classList.add("hidden");
    return;
  }
  if (!custName.value && saved.name) custName.value = saved.name;
  if (!custPhone.value && saved.phone) custPhone.value = saved.phone;
  if (!custEmail.value && saved.email) custEmail.value = saved.email;
  if (!custAddress.value && saved.address) custAddress.value = saved.address;
  const hasAny = Boolean(saved.name || saved.phone || saved.address);
  savedAddrBanner.classList.toggle("hidden", !hasAny);
}
clearSavedAddrBtn.addEventListener("click", () => {
  try { localStorage.removeItem(CUSTOMER_STORAGE_KEY); } catch {}
  custName.value = "";
  custPhone.value = "";
  custEmail.value = "";
  custAddress.value = "";
  savedAddrBanner.classList.add("hidden");
  showToast("Saved address cleared.");
});

// ===== Shopping Cart Management =====
function getCartCount() {
  return cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}
function getCartSubtotal() {
  return cartItems.reduce((sum, item) => sum + Math.round(Number(item.unitPricePkr || 0)) * Number(item.quantity || 0), 0);
}
function saveCart() {
  writeStorage(CART_STORAGE_KEY, cartItems);
  syncCartBadges();
}
function bumpBadge(el) {
  if (!el) return;
  el.classList.remove("badge-bump");
  void el.offsetWidth;
  el.classList.add("badge-bump");
}
function syncCartBadges() {
  const totalQty = getCartCount();
  cartBadgeCount.textContent = String(totalQty);
  cartBadgeCount.classList.toggle("hidden", totalQty === 0);
  const dockCartBadgeEl = document.getElementById("dockCartBadge");
  if (dockCartBadgeEl) {
    dockCartBadgeEl.textContent = totalQty > 9 ? "9+" : String(totalQty);
    dockCartBadgeEl.classList.toggle("hidden", totalQty === 0);
  }
  menuCartBadge.textContent = String(totalQty);
  menuCartBadge.classList.toggle("hidden", totalQty === 0);

  floatingCartBar.classList.toggle("hidden", totalQty === 0);
  fcbCount.textContent = String(totalQty);
  fcbItemsLabel.textContent = `${totalQty} ${totalQty === 1 ? "item" : "items"} in cart`;
  fcbTotalLabel.textContent = formatPkr(getCartSubtotal());
}
function syncOrdersBadge() {
  const n = savedOrders.length;
  menuOrdersBadge.textContent = String(n);
  menuOrdersBadge.classList.toggle("hidden", n === 0);
}

function requireWebLogin(actionLabel = "place an order") {
  if (currentAuthUser && currentAuthUser.uid) return true;
  if (modalEl) modalEl.classList.add("hidden");
  if (cartModalEl) cartModalEl.classList.add("hidden");
  if (orderModalEl) orderModalEl.classList.add("hidden");
  if (typeof openAccountModal === "function") openAccountModal("orders");
  showToast(`Please sign in with Google to ${actionLabel}.`);
  return false;
}

function addToCart(product, silent = false) {
  if (!requireWebLogin("add items to cart")) return;
  if (!product || Number(product.stockCount || 0) <= 0) return;
  const maxStock = Math.min(50, Math.max(1, Number(product.stockCount || 1)));
  const existing = cartItems.find((item) => item.productId === product.id);
  if (existing) {
    if (existing.quantity >= maxStock) {
      showToast(`Max ${maxStock} available for ${product.name}.`);
      return;
    }
    existing.quantity += 1;
    existing.maxStock = maxStock;
    existing.unitPricePkr = Math.round(Number(product.pricePkr || 0));
  } else {
    if (cartItems.length >= 30) {
      showToast("Cart limit is 30 items per order.");
      return;
    }
    cartItems.push({
      productId: String(product.id),
      name: String(product.name || "Item"),
      unitPricePkr: Math.round(Number(product.pricePkr || 0)),
      quantity: 1,
      maxStock,
      image: safeImageSrc(product),
    });
  }
  saveCart();
  bumpBadge(cartBadgeCount);
  if (!silent) showToast(`Added "${product.name}" to cart!`);
}

function createItemRowElement(item, onMinus, onPlus, onRemove) {
  const row = document.createElement("div");
  row.className = "order-summary-box";

  const img = document.createElement("img");
  img.className = "order-thumb";
  img.src = item.image || "fallback-accessory.jpg";
  img.alt = item.name || "Product";
  img.onerror = () => { img.src = "fallback-accessory.jpg"; };

  const meta = document.createElement("div");
  meta.className = "order-prod-meta";

  const nameEl = document.createElement("strong");
  nameEl.textContent = item.name;

  const unitEl = document.createElement("div");
  unitEl.className = "muted small";
  unitEl.textContent = `${formatPkr(item.unitPricePkr)} each • Sub: ${formatPkr(item.unitPricePkr * item.quantity)}`;

  const actionRow = document.createElement("div");
  actionRow.className = "item-row-actions";

  const stepper = document.createElement("div");
  stepper.className = "qty-stepper";

  const minusBtn = document.createElement("button");
  minusBtn.type = "button";
  minusBtn.className = "qty-btn";
  minusBtn.textContent = "−";
  minusBtn.setAttribute("aria-label", `Decrease quantity for ${item.name}`);
  minusBtn.addEventListener("click", onMinus);

  const qtySpan = document.createElement("span");
  qtySpan.textContent = String(item.quantity);

  const plusBtn = document.createElement("button");
  plusBtn.type = "button";
  plusBtn.className = "qty-btn";
  plusBtn.textContent = "+";
  plusBtn.setAttribute("aria-label", `Increase quantity for ${item.name}`);
  plusBtn.addEventListener("click", onPlus);

  stepper.append(minusBtn, qtySpan, plusBtn);
  actionRow.appendChild(stepper);

  if (onRemove) {
    const rmBtn = document.createElement("button");
    rmBtn.type = "button";
    rmBtn.className = "item-remove-btn";
    rmBtn.setAttribute("aria-label", `Remove ${item.name}`);
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const p1 = document.createElementNS(svgNS, "path");
    p1.setAttribute("d", "M3 6h18");
    const p2 = document.createElementNS(svgNS, "path");
    p2.setAttribute("d", "M8 6V4h8v2");
    const p3 = document.createElementNS(svgNS, "path");
    p3.setAttribute("d", "M19 6l-1 14H6L5 6");
    const p4 = document.createElementNS(svgNS, "path");
    p4.setAttribute("d", "M10 11v6");
    const p5 = document.createElementNS(svgNS, "path");
    p5.setAttribute("d", "M14 11v6");
    svg.append(p1, p2, p3, p4, p5);
    rmBtn.appendChild(svg);
    rmBtn.addEventListener("click", onRemove);
    actionRow.appendChild(rmBtn);
  }

  meta.append(nameEl, unitEl, actionRow);
  row.append(img, meta);
  return row;
}

function renderCartModal() {
  const isEmpty = cartItems.length === 0;
  cartEmptyState.classList.toggle("hidden", !isEmpty);
  cartFilledState.classList.toggle("hidden", isEmpty);
  if (isEmpty) return;

  const totalQty = getCartCount();
  const sub = getCartSubtotal();
  cartSummaryCount.textContent = `${totalQty} ${totalQty === 1 ? "item" : "items"} in cart`;
  cartSubtotalLabel.textContent = `Items (${totalQty})`;
  cartSubtotalVal.textContent = formatPkr(sub);
  cartGrandTotalVal.textContent = formatPkr(sub + DELIVERY_FEE_PKR);

  cartItemsContainer.replaceChildren();
  cartItems.forEach((item, idx) => {
    const el = createItemRowElement(
      item,
      () => {
        if (item.quantity > 1) {
          item.quantity -= 1;
        } else {
          cartItems.splice(idx, 1);
        }
        saveCart();
        renderCartModal();
      },
      () => {
        if (item.quantity < (item.maxStock || 50)) {
          item.quantity += 1;
          saveCart();
          renderCartModal();
        } else {
          showToast(`Max ${item.maxStock || 50} available.`);
        }
      },
      () => {
        cartItems.splice(idx, 1);
        saveCart();
        renderCartModal();
      },
    );
    cartItemsContainer.appendChild(el);
  });
}

function openCartModal() {
  renderCartModal();
  modalEl.classList.add("hidden");
  myOrdersModalEl.classList.add("hidden");
  orderModalEl.classList.add("hidden");
  cartModalEl.classList.remove("hidden");
}

cartHeaderBtn.addEventListener("click", openCartModal);
floatingCartBar.addEventListener("click", openCartModal);
closeCartModalBtn.addEventListener("click", () => cartModalEl.classList.add("hidden"));
cartModalEl.addEventListener("click", (e) => {
  if (e.target === cartModalEl) cartModalEl.classList.add("hidden");
});
cartBrowseBtn.addEventListener("click", () => {
  cartModalEl.classList.add("hidden");
  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
});
clearCartBtn.addEventListener("click", () => {
  cartItems = [];
  saveCart();
  renderCartModal();
  showToast("Cart cleared.");
});
cartCheckoutBtn.addEventListener("click", () => {
  if (!requireWebLogin("proceed to checkout")) return;
  if (cartItems.length === 0) return;
  cartModalEl.classList.add("hidden");
  openCheckoutModal("CART");
});

// ===== My Orders Local History =====
function renderMyOrdersModal() {
  const isEmpty = savedOrders.length === 0;
  myOrdersEmpty.classList.toggle("hidden", !isEmpty);
  myOrdersList.classList.toggle("hidden", isEmpty);
  if (isEmpty) return;

  myOrdersList.replaceChildren();
  savedOrders.forEach((ord) => {
    const card = document.createElement("div");
    card.className = "history-card";

    const head = document.createElement("div");
    head.className = "history-head";
    const idEl = document.createElement("span");
    idEl.className = "history-id";
    idEl.textContent = `Order #${ord.shortId}`;
    const stEl = document.createElement("span");
    stEl.className = "history-status";
    stEl.textContent = "Sent to Owner";
    head.append(idEl, stEl);

    const itemsText = document.createElement("div");
    itemsText.className = "history-items";
    itemsText.textContent = ord.itemsSummary;

    const meta = document.createElement("div");
    meta.className = "history-meta";
    meta.textContent = `${ord.dateText} • ${formatPkr(ord.totalPkr)} • ${ord.paymentLabel}${ord.tid ? ` • TID: ${ord.tid}` : ""}`;

    const actions = document.createElement("div");
    actions.className = "history-actions";

    const waBtn = document.createElement("a");
    waBtn.className = "btn btn-emerald btn-sm";
    waBtn.href = ord.waUrl;
    waBtn.target = "_blank";
    waBtn.rel = "noopener noreferrer";
    waBtn.textContent = "💬 WhatsApp";

    const gmBtn = document.createElement("a");
    gmBtn.className = "btn btn-gmail btn-sm";
    gmBtn.href = ord.gmailUrl;
    gmBtn.textContent = "✉ Gmail";

    actions.append(waBtn, gmBtn);
    card.append(head, itemsText, meta, actions);
    myOrdersList.appendChild(card);
  });
}

function openMyOrdersModal() {
  renderMyOrdersModal();
  modalEl.classList.add("hidden");
  cartModalEl.classList.add("hidden");
  orderModalEl.classList.add("hidden");
  myOrdersModalEl.classList.remove("hidden");
}

closeMyOrdersBtn.addEventListener("click", () => myOrdersModalEl.classList.add("hidden"));
myOrdersModalEl.addEventListener("click", (e) => {
  if (e.target === myOrdersModalEl) myOrdersModalEl.classList.add("hidden");
});
ordersBrowseBtn.addEventListener("click", () => {
  myOrdersModalEl.classList.add("hidden");
  document.getElementById("products")?.scrollIntoView({ behavior: "smooth" });
});

// ===== Unified Checkout Helpers (Single Buy Now OR Multi-Item Cart) =====
function getActiveCheckoutItems() {
  if (checkoutMode === "CART") return cartItems;
  return directOrderItem ? [directOrderItem] : [];
}

function getCheckoutTotals() {
  const items = getActiveCheckoutItems();
  const totalQty = items.reduce((sum, it) => sum + Number(it.quantity || 0), 0);
  const sub = items.reduce((sum, it) => sum + Math.round(Number(it.unitPricePkr || 0)) * Number(it.quantity || 0), 0);
  const grand = sub + DELIVERY_FEE_PKR;
  return { items, totalQty, sub, grand };
}

function renderCheckoutItems() {
  const items = getActiveCheckoutItems();
  checkoutItemsList.replaceChildren();
  items.forEach((item, idx) => {
    const row = createItemRowElement(
      item,
      () => {
        if (item.quantity > 1) {
          item.quantity -= 1;
          if (checkoutMode === "CART") saveCart();
          renderCheckoutItems();
          updateOrderTotals();
        } else if (checkoutMode === "CART") {
          cartItems.splice(idx, 1);
          saveCart();
          if (cartItems.length === 0) {
            orderModalEl.classList.add("hidden");
            showToast("Cart is now empty.");
            return;
          }
          renderCheckoutItems();
          updateOrderTotals();
        }
      },
      () => {
        if (item.quantity < (item.maxStock || 50)) {
          item.quantity += 1;
          if (checkoutMode === "CART") saveCart();
          renderCheckoutItems();
          updateOrderTotals();
        } else {
          showToast(`Max ${item.maxStock || 50} available.`);
        }
      },
      checkoutMode === "CART"
        ? () => {
            cartItems.splice(idx, 1);
            saveCart();
            if (cartItems.length === 0) {
              orderModalEl.classList.add("hidden");
              showToast("Removed from cart.");
              return;
            }
            renderCheckoutItems();
            updateOrderTotals();
          }
        : null,
    );
    checkoutItemsList.appendChild(row);
  });
}

function updateOrderTotals() {
  const { totalQty, sub, grand } = getCheckoutTotals();
  orderPriceCountLabel.textContent = `Price (${totalQty} ${totalQty === 1 ? "item" : "items"})`;
  orderSubtotal.textContent = formatPkr(sub);
  orderGrandTotal.textContent = formatPkr(grand);
  paymentGrandTotal.textContent = formatPkr(grand);
  codAmountText.textContent = formatPkr(grand);
  document.querySelectorAll(".wallet-amt-text").forEach((el) => {
    el.textContent = formatPkr(grand);
  });
  submitOrderBtn.textContent =
    selectedPaymentMethod === "CASH_ON_DELIVERY"
      ? `Place Order • ${formatPkr(grand)}`
      : `Confirm Order • ${formatPkr(grand)}`;
}

function selectPaymentMethod(method) {
  selectedPaymentMethod = method;
  document.querySelectorAll(".pay-radio-card").forEach((card) => {
    const isAct = card.dataset.method === method;
    card.classList.toggle("active", isAct);
    const head = card.querySelector(".pay-radio-head");
    if (head) head.setAttribute("aria-pressed", String(isAct));
    const detail = card.querySelector(".pay-radio-detail");
    if (detail) detail.classList.toggle("hidden", !isAct);
  });
  tidFieldWrap.classList.toggle("hidden", method === "CASH_ON_DELIVERY");
  updateOrderTotals();
  if (method !== "CASH_ON_DELIVERY") {
    navigator.clipboard?.writeText(PAYMENT_ACCOUNT_NUMBER)
      .then(() => showToast(`${PAYMENT_LABELS[method]} number copied!`))
      .catch(() => {});
  }
}

document.querySelectorAll(".pay-radio-head").forEach((head) => {
  head.addEventListener("click", () => selectPaymentMethod(head.dataset.method || "CASH_ON_DELIVERY"));
});

function validateStep1() {
  step1Error.classList.add("hidden");
  const name = custName.value.trim();
  const phone = custPhone.value.trim();
  const email = custEmail.value.trim();
  const address = custAddress.value.trim();
  if (name.length < 2) {
    step1Error.textContent = "Please enter your full name (at least 2 characters).";
    step1Error.classList.remove("hidden");
    return false;
  }
  if (!/^[0-9+\-\s]{7,25}$/.test(phone)) {
    step1Error.textContent = "Please enter a valid mobile/WhatsApp number (digits and optional +).";
    step1Error.classList.remove("hidden");
    return false;
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    step1Error.textContent = "Please enter a valid email address or leave it blank.";
    step1Error.classList.remove("hidden");
    return false;
  }
  if (address.length < 5) {
    step1Error.textContent = "Please enter your full delivery address, city & country.";
    step1Error.classList.remove("hidden");
    return false;
  }
  return true;
}

function goToStep(step) {
  currentStep = step;
  const titles = {
    1: "Delivery Address",
    2: "Order Summary",
    3: "Payment Options",
  };
  orderModalTitle.textContent = titles[step] || "Checkout";
  checkoutStepper.classList.remove("hidden");
  orderSuccessView.classList.add("hidden");
  [1, 2, 3].forEach((s) => {
    stepPanels[s].classList.toggle("hidden", s !== step);
    const btn = checkoutStepper.querySelector(`.step-item[data-step="${s}"]`);
    const circle = document.getElementById(`stepCircle${s}`);
    if (btn && circle) {
      btn.classList.toggle("active", s === step);
      btn.classList.toggle("done", s < step);
      circle.textContent = s < step ? "✓" : String(s);
    }
  });
  document.getElementById("stepLine1").classList.toggle("done", step > 1);
  document.getElementById("stepLine2").classList.toggle("done", step > 2);

  if (step === 2) {
    summaryCustomerName.textContent = custName.value.trim();
    const contacts = [custPhone.value.trim(), custEmail.value.trim()].filter(Boolean).join(" • ");
    summaryCustomerContact.textContent = contacts;
    summaryCustomerAddress.textContent = custAddress.value.trim();
    renderCheckoutItems();
    updateOrderTotals();
  }
  if (step === 3) {
    orderError.classList.add("hidden");
    updateOrderTotals();
  }
  orderModalEl.querySelector(".modal-card")?.scrollTo({ top: 0, behavior: "smooth" });
}

toStep2Btn.addEventListener("click", () => {
  if (validateStep1()) {
    writeStorage(CUSTOMER_STORAGE_KEY, {
      name: custName.value.trim(),
      phone: custPhone.value.trim(),
      email: custEmail.value.trim(),
      address: custAddress.value.trim(),
    });
    goToStep(2);
  }
});
changeAddressBtn.addEventListener("click", () => goToStep(1));
backToStep1Btn.addEventListener("click", () => goToStep(1));
toStep3Btn.addEventListener("click", () => goToStep(3));
backToStep2TopBtn.addEventListener("click", () => goToStep(2));
backToStep2Btn.addEventListener("click", () => goToStep(2));

checkoutStepper.querySelectorAll(".step-item").forEach((item) => {
  item.addEventListener("click", () => {
    const target = Number(item.dataset.step);
    if (target < currentStep) goToStep(target);
    else if (target === 2 && currentStep === 1 && validateStep1()) goToStep(2);
    else if (target === 3 && validateStep1()) goToStep(3);
  });
});

function openCheckoutModal(mode, product = null) {
  if (!requireWebLogin("place an order")) return;
  checkoutMode = mode;
  if (mode === "DIRECT") {
    if (!product || Number(product.stockCount || 0) <= 0) return;
    directOrderItem = {
      productId: String(product.id),
      name: String(product.name || "Product"),
      unitPricePkr: Math.round(Number(product.pricePkr || 0)),
      quantity: 1,
      maxStock: Math.min(50, Math.max(1, Number(product.stockCount || 1))),
      image: safeImageSrc(product),
    };
  }
  if (getActiveCheckoutItems().length === 0) return;
  step1Error.classList.add("hidden");
  orderError.classList.add("hidden");
  custTid.value = "";
  loadSavedCustomer();
  selectPaymentMethod("CASH_ON_DELIVERY");
  updateOrderTotals();
  goToStep(1);
  modalEl.classList.add("hidden");
  cartModalEl.classList.add("hidden");
  myOrdersModalEl.classList.add("hidden");
  orderModalEl.classList.remove("hidden");
}

modalAddToCartBtn.addEventListener("click", () => {
  if (activeProduct) {
    addToCart(activeProduct);
    modalEl.classList.add("hidden");
  }
});
modalOrderNowBtn.addEventListener("click", () => {
  if (activeProduct) openCheckoutModal("DIRECT", activeProduct);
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
          if (data && data.display_name) filled = String(data.display_name).slice(0, 320);
        }
      } catch {
        // Keep GPS coordinates fallback
      }
      custAddress.value = filled;
      gpsFillBtn.textContent = "📍 Location Added ✓";
      showToast("GPS location added!");
      gpsFillBtn.disabled = false;
    },
    () => {
      gpsFillBtn.textContent = "📍 Could not access GPS — type address";
      gpsFillBtn.disabled = false;
    },
    { enableHighAccuracy: true, timeout: 10000 },
  );
});

submitOrderBtn.addEventListener("click", async () => {
  orderError.classList.add("hidden");
  if (!requireWebLogin("place an order")) return;
  if (!validateStep1()) {
    goToStep(1);
    return;
  }
  const checkoutItems = getActiveCheckoutItems();
  if (!db || checkoutItems.length === 0) {
    orderError.textContent = "Live store connection unavailable. Please order via WhatsApp or Gmail.";
    orderError.classList.remove("hidden");
    return;
  }

  const name = custName.value.trim();
  const phone = custPhone.value.trim();
  const email = custEmail.value.trim();
  const address = custAddress.value.trim();
  const tid = selectedPaymentMethod === "CASH_ON_DELIVERY" ? "" : custTid.value.trim();
  const rawNote = custNote.value.trim();
  const combinedNote = [email ? `Email: ${email}` : "", rawNote].filter(Boolean).join(" • ").slice(0, 300);

  const firestoreItems = checkoutItems.slice(0, 30).map((it) => ({
    productId: String(it.productId).slice(0, 128),
    productName: String(it.name || "Item").slice(0, 140),
    unitPricePkr: Math.round(Number(it.unitPricePkr || 0)),
    quantity: Math.min(50, Math.max(1, Math.round(Number(it.quantity || 1)))),
  }));

  if (firestoreItems.some((it) => it.unitPricePkr <= 0)) {
    orderError.textContent = "Invalid item price detected. Please refresh and try again.";
    orderError.classList.remove("hidden");
    return;
  }

  const itemsSub = firestoreItems.reduce((s, it) => s + it.unitPricePkr * it.quantity, 0);
  const totalPkr = itemsSub + DELIVERY_FEE_PKR;

  submitOrderBtn.disabled = true;
  submitOrderBtn.textContent = "Placing Order...";

  const orderPayload = {
    customerId: currentAuthUser.uid,
    customerName: name.slice(0, 100),
    customerPhone: phone.slice(0, 25),
    deliveryAddress: address.slice(0, 350),
    customerNote: combinedNote,
    items: firestoreItems,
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
    const msg = buildOrderMessageLines(docRef.id, orderPayload, email).join("\n");
    const waUrl = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
    const gmailUrl = `mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(`New Website Order #${shortId} - ${name}`)}&body=${encodeURIComponent(msg)}`;

    // Remember customer delivery details + save order locally for My Orders
    writeStorage(CUSTOMER_STORAGE_KEY, { name, phone, email, address });
    const historyEntry = {
      shortId,
      dateText: new Date().toLocaleString("en-PK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }),
      itemsSummary: firestoreItems.map((it) => `${it.quantity}x ${it.productName}`).join(", "),
      totalPkr,
      paymentLabel: PAYMENT_LABELS[selectedPaymentMethod],
      tid,
      waUrl,
      gmailUrl,
    };
    savedOrders = [historyEntry, ...savedOrders].slice(0, 25);
    writeStorage(ORDERS_STORAGE_KEY, savedOrders);
    syncOrdersBadge();

    if (checkoutMode === "CART") {
      cartItems = [];
      saveCart();
    }

    successOrderMeta.textContent = `Order #${shortId} • ${formatPkr(totalPkr)} • ${PAYMENT_LABELS[selectedPaymentMethod]}`;
    successWhatsAppBtn.href = waUrl;
    successGmailBtn.href = gmailUrl;

    orderModalTitle.textContent = "Order Confirmed";
    checkoutStepper.classList.add("hidden");
    [1, 2, 3].forEach((s) => stepPanels[s].classList.add("hidden"));
    orderSuccessView.classList.remove("hidden");
    showToast(`Order #${shortId} sent to Owner App!`);
    custNote.value = "";
    custTid.value = "";
  } catch (err) {
    console.error("Order submit error:", err);
    orderError.textContent = "Could not submit order right now. Please try again or tap WhatsApp.";
    orderError.classList.remove("hidden");
  } finally {
    submitOrderBtn.disabled = false;
    updateOrderTotals();
  }
});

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
  modalAddToCartBtn.disabled = stock <= 0;
  modalOrderNowBtn.textContent = stock <= 0 ? "Out of Stock" : "Buy Now";
  modalAddToCartBtn.textContent = stock <= 0 ? "Unavailable" : "+ Add to Cart";
  if (modalGmailBtn) modalGmailBtn.href = buildGmailProductUrl(product);
  modalEl.classList.remove("hidden");
}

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

  if (allProducts.length > 0) {
    statusEl.textContent =
      list.length === allProducts.length
        ? `Showing ${allProducts.length} live item(s) synced from DAATA MOBILE app.`
        : `Showing ${list.length} of ${allProducts.length} item(s).`;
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

    if (allProducts.length > 0) {
      statusEl.textContent =
        list.length === allProducts.length
          ? `Showing ${allProducts.length} live item(s) synced from DAATA MOBILE app.`
          : `Showing ${list.length} of ${allProducts.length} item(s).`;
    }

    const actionsRow = document.createElement("div");
    actionsRow.className = "card-actions-row";

    const addCartBtn = document.createElement("button");
    addCartBtn.type = "button";
    addCartBtn.className = "btn btn-outline-gold btn-sm btn-cart-add";
    addCartBtn.disabled = stock <= 0;
    addCartBtn.textContent = "+ Cart";
    addCartBtn.setAttribute("aria-label", `Add ${product.name} to cart`);
    addCartBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      addToCart(product);
    });

    const orderBtn = document.createElement("button");
    orderBtn.type = "button";
    orderBtn.className = "btn btn-gold btn-sm btn-order";
    orderBtn.disabled = stock <= 0;
    orderBtn.textContent = stock <= 0 ? "Out" : "Buy Now";
    orderBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openCheckoutModal("DIRECT", product);
    });

    actionsRow.append(addCartBtn, orderBtn);
    body.append(cat, title, priceRow, actionsRow);
    card.append(imgWrap, body);
    gridEl.appendChild(card);
  });
}

searchInput.addEventListener("input", (e) => {
  searchTerm = e.target.value;
  searchClearBtn.classList.toggle("hidden", !searchTerm.trim());
  renderProducts();
});
searchClearBtn.addEventListener("click", () => {
  searchTerm = "";
  searchInput.value = "";
  searchClearBtn.classList.add("hidden");
  searchInput.focus();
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
  searchClearBtn.classList.add("hidden");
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
syncCartBadges();
syncOrdersBadge();

// ===== Customer Account, Google Sign-In, Live Orders & 2-Way Owner Chat =====
const accountHeaderBtn = document.getElementById("accountHeaderBtn");
const accountIconSvg = document.getElementById("accountIconSvg");
const accountHeaderAvatar = document.getElementById("accountHeaderAvatar");
const accountUnreadBadge = document.getElementById("accountUnreadBadge");
const menuAccountBtn = document.getElementById("menuAccountBtn");
const menuAccountTitle = document.getElementById("menuAccountTitle");
const menuAccountSub = document.getElementById("menuAccountSub");
const menuChatBadge = document.getElementById("menuChatBadge");
const dockAccountBtn = document.getElementById("dockAccountBtn");
const dockCenterFab = document.getElementById("dockCenterFab");
const dockChatBadge = document.getElementById("dockChatBadge");

const accountModalEl = document.getElementById("accountModal");
const accountModalTitle = document.getElementById("accountModalTitle");
const closeAccountModalBtn = document.getElementById("closeAccountModalBtn");
const accountSignedOutView = document.getElementById("accountSignedOutView");
const accountSignedInView = document.getElementById("accountSignedInView");
const googleSignInBtn = document.getElementById("googleSignInBtn");
const authGuestChatBtn = document.getElementById("authGuestChatBtn");
const authError = document.getElementById("authError");
const accAvatarImg = document.getElementById("accAvatarImg");
const accAvatarFallback = document.getElementById("accAvatarFallback");
const accUserName = document.getElementById("accUserName");
const accUserEmail = document.getElementById("accUserEmail");
const signOutBtn = document.getElementById("signOutBtn");
const accTabOrders = document.getElementById("accTabOrders");
const accTabChat = document.getElementById("accTabChat");
const accChatUnreadPill = document.getElementById("accChatUnreadPill");
const accOrdersPanel = document.getElementById("accOrdersPanel");
const accOrdersEmpty = document.getElementById("accOrdersEmpty");
const accOrdersList = document.getElementById("accOrdersList");
const accChatPanel = document.getElementById("accChatPanel");
const liveChatMessages = document.getElementById("liveChatMessages");
const liveChatInput = document.getElementById("liveChatInput");
const liveChatSendBtn = document.getElementById("liveChatSendBtn");
const liveChatError = document.getElementById("liveChatError");

let activeAccountTab = "orders";

function syncChatUnreadBadges(count) {
  currentUnreadCustomerCount = Math.max(0, Number(count || 0));
  const txt = currentUnreadCustomerCount > 9 ? "9+" : String(currentUnreadCustomerCount);
  [accountUnreadBadge, menuChatBadge, dockChatBadge, accChatUnreadPill].forEach((el) => {
    if (!el) return;
    el.textContent = txt;
    el.classList.toggle("hidden", currentUnreadCustomerCount === 0);
  });
}

function setAccountTab(tab) {
  activeAccountTab = tab;
  const isChat = tab === "chat";
  if (accTabOrders) {
    accTabOrders.classList.toggle("active", !isChat);
    accTabOrders.setAttribute("aria-selected", String(!isChat));
  }
  if (accTabChat) {
    accTabChat.classList.toggle("active", isChat);
    accTabChat.setAttribute("aria-selected", String(isChat));
  }
  if (accOrdersPanel) accOrdersPanel.classList.toggle("hidden", isChat);
  if (accChatPanel) accChatPanel.classList.toggle("hidden", !isChat);
  if (isChat) {
    markWebChatRead();
    if (liveChatMessages) liveChatMessages.scrollTop = liveChatMessages.scrollHeight;
  }
}

function openAccountModal(preferredTab = "orders") {
  if (!accountModalEl) return;
  if (typeof setMoreMenuOpen === "function") setMoreMenuOpen(false);
  modalEl.classList.add("hidden");
  cartModalEl.classList.add("hidden");
  orderModalEl.classList.add("hidden");
  myOrdersModalEl.classList.add("hidden");
  if (inquiryModalEl) inquiryModalEl.classList.add("hidden");
  if (authError) authError.classList.add("hidden");

  if (currentAuthUser) {
    accountModalTitle.textContent = "My Account";
    accountSignedOutView.classList.add("hidden");
    accountSignedInView.classList.remove("hidden");
    setAccountTab(preferredTab);
  } else {
    accountModalTitle.textContent = "Sign In";
    accountSignedOutView.classList.remove("hidden");
    accountSignedInView.classList.add("hidden");
  }
  accountModalEl.classList.remove("hidden");
}

function closeAccountModal() {
  if (accountModalEl) accountModalEl.classList.add("hidden");
}

async function markWebChatRead() {
  if (!db || !currentAuthUser || !activeChatThreadData) return;
  if (Number(activeChatThreadData.unreadForCustomer || 0) <= 0) return;
  try {
    await updateDoc(doc(db, "chats", currentAuthUser.uid), {
      unreadForCustomer: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("Could not mark chat read:", err);
  }
}

function formatShortTime(ts) {
  if (!ts) return "";
  const ms = typeof ts.toMillis === "function" ? ts.toMillis() : Number(ts);
  if (!Number.isFinite(ms) || ms <= 0) return "";
  return new Date(ms).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function renderAccountOrders(orders) {
  if (!accOrdersEmpty || !accOrdersList) return;
  const isEmpty = !orders || orders.length === 0;
  accOrdersEmpty.classList.toggle("hidden", !isEmpty);
  accOrdersList.classList.toggle("hidden", isEmpty);
  if (isEmpty) return;

  accOrdersList.replaceChildren();
  orders.forEach((ord) => {
    const card = document.createElement("div");
    card.className = "history-card";

    const head = document.createElement("div");
    head.className = "history-head";

    const idEl = document.createElement("span");
    idEl.className = "history-id";
    idEl.textContent = `Order #${String(ord.id || "").slice(0, 6).toUpperCase()}`;

    const stEl = document.createElement("span");
    const stRaw = String(ord.status || "PENDING").toUpperCase();
    stEl.className = "order-status-pill" +
      (stRaw === "CANCELLED" ? " status-cancelled" : stRaw === "DELIVERED" ? " status-delivered" : "");
    stEl.textContent = stRaw.replace(/_/g, " ");
    head.append(idEl, stEl);

    const itemsArr = Array.isArray(ord.items) ? ord.items : [];
    const itemsEl = document.createElement("div");
    itemsEl.className = "history-items";
    itemsEl.textContent = itemsArr.map((it) => `${it.quantity}x ${it.productName}`).join(", ") || "Order items";

    const sub = itemsArr.reduce((s, it) => s + Number(it.unitPricePkr || 0) * Number(it.quantity || 0), 0);
    const fee = Math.max(0, Number(ord.totalPkr || 0) - sub);
    const metaEl = document.createElement("div");
    metaEl.className = "history-meta";
    metaEl.textContent = `${formatShortTime(ord.createdAt)} • ${formatPkr(ord.totalPkr)} (Delivery: ${fee > 0 ? formatPkr(fee) : "Free"}) • ${PAYMENT_LABELS[ord.paymentMethod] || ord.paymentMethod || ""}`;

    card.append(head, itemsEl, metaEl);
    if (ord.ownerNote) {
      const noteEl = document.createElement("div");
      noteEl.className = "small";
      noteEl.style.color = "#4ade80";
      noteEl.style.marginTop = "4px";
      noteEl.textContent = `Shop Note: ${ord.ownerNote}`;
      card.appendChild(noteEl);
    }
    accOrdersList.appendChild(card);
  });
}

function renderLiveChatMessages(messages) {
  if (!liveChatMessages) return;
  liveChatMessages.replaceChildren();
  if (!messages || messages.length === 0) {
    const empty = document.createElement("div");
    empty.className = "chat-empty-note";
    empty.textContent = "Start a conversation about wholesale rates, mobile repairs, or orders.";
    liveChatMessages.appendChild(empty);
    return;
  }
  messages.forEach((msg) => {
    const isMine = String(msg.senderRole || "").toUpperCase() === "CUSTOMER";
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble " + (isMine ? "chat-bubble-mine" : "chat-bubble-owner");

    const meta = document.createElement("div");
    meta.className = "chat-bubble-meta";
    meta.textContent = isMine ? "You" : "Hussnain Lone (Owner)";

    const body = document.createElement("div");
    body.textContent = String(msg.text || "");

    const time = document.createElement("div");
    time.className = "chat-bubble-time";
    time.textContent = formatShortTime(msg.createdAt);

    bubble.append(meta, body, time);
    liveChatMessages.appendChild(bubble);
  });
  liveChatMessages.scrollTop = liveChatMessages.scrollHeight;
}

function cleanupAccountListeners() {
  if (typeof unsubAccountOrders === "function") { unsubAccountOrders(); unsubAccountOrders = null; }
  if (typeof unsubChatThread === "function") { unsubChatThread(); unsubChatThread = null; }
  if (typeof unsubChatMessages === "function") { unsubChatMessages(); unsubChatMessages = null; }
  activeChatThreadData = null;
  initializedWebUnread = -1;
  syncChatUnreadBadges(0);
}

function attachAccountListeners(user) {
  cleanupAccountListeners();
  if (!db || !user) return;

  const ordersQ = query(collection(db, "orders"), where("customerId", "==", user.uid));
  unsubAccountOrders = onSnapshot(
    ordersQ,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt && typeof a.createdAt.toMillis === "function" ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt && typeof b.createdAt.toMillis === "function" ? b.createdAt.toMillis() : 0;
          return tb - ta;
        });
      renderAccountOrders(list);
    },
    (err) => console.warn("Account orders read warning:", err),
  );

  unsubChatThread = onSnapshot(
    doc(db, "chats", user.uid),
    (snap) => {
      if (!snap.exists()) {
        activeChatThreadData = null;
        initializedWebUnread = 0;
        syncChatUnreadBadges(0);
        return;
      }
      const data = snap.data();
      activeChatThreadData = data;
      const unread = Number(data.unreadForCustomer || 0);
      const isChatOpen = accountModalEl && !accountModalEl.classList.contains("hidden") && activeAccountTab === "chat";
      if (initializedWebUnread === -1) {
        initializedWebUnread = unread;
      } else if (unread > initializedWebUnread && String(data.lastSenderRole || "").toUpperCase() === "OWNER") {
        if (isChatOpen) {
          markWebChatRead();
        } else {
          showToast(`Owner replied: ${String(data.lastMessage || "New message").slice(0, 50)}`);
        }
        initializedWebUnread = unread;
      } else {
        initializedWebUnread = unread;
      }
      syncChatUnreadBadges(isChatOpen ? 0 : unread);
    },
    (err) => console.warn("Chat thread read warning:", err),
  );

  unsubChatMessages = onSnapshot(
    collection(db, "chats", user.uid, "messages"),
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => {
          const ta = a.createdAt && typeof a.createdAt.toMillis === "function" ? a.createdAt.toMillis() : 0;
          const tb = b.createdAt && typeof b.createdAt.toMillis === "function" ? b.createdAt.toMillis() : 0;
          return ta - tb;
        });
      renderLiveChatMessages(list);
      const isChatOpen = accountModalEl && !accountModalEl.classList.contains("hidden") && activeAccountTab === "chat";
      if (isChatOpen && list.length > 0) markWebChatRead();
    },
    (err) => console.warn("Chat messages read warning:", err),
  );
}

async function recordWebUserLogin(user) {
  if (!db || !user || !user.uid) return;
  try {
    const ref = doc(db, "users", user.uid);
    const snap = await getDoc(ref);
    const displayName = String(user.displayName || "Customer").trim().slice(0, 100) || "Customer";
    const email = String(user.email || "").trim().slice(0, 160);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName,
        email,
        source: "WEBSITE",
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: user.uid,
        displayName,
        email,
        phone: "",
        address: "",
        source: "WEBSITE",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn("Web user login tracking warning:", err);
  }
}

function updateAccountUi(user) {
  currentAuthUser = user || null;
  if (user) {
    const displayName = user.displayName || "Customer";
    const email = user.email || "";
    const photo = typeof user.photoURL === "string" && user.photoURL.startsWith("https://") ? user.photoURL : "";
    if (accountIconSvg) accountIconSvg.classList.toggle("hidden", Boolean(photo));
    if (accountHeaderAvatar) {
      if (photo) {
        accountHeaderAvatar.src = photo;
        accountHeaderAvatar.classList.remove("hidden");
      } else {
        accountHeaderAvatar.classList.add("hidden");
      }
    }
    if (accAvatarImg && accAvatarFallback) {
      if (photo) {
        accAvatarImg.src = photo;
        accAvatarImg.classList.remove("hidden");
        accAvatarFallback.classList.add("hidden");
      } else {
        accAvatarImg.classList.add("hidden");
        accAvatarFallback.textContent = displayName.charAt(0).toUpperCase();
        accAvatarFallback.classList.remove("hidden");
      }
    }
    if (accUserName) accUserName.textContent = displayName;
    if (accUserEmail) accUserEmail.textContent = email;
    if (menuAccountTitle) menuAccountTitle.textContent = displayName;
    if (menuAccountSub) menuAccountSub.textContent = "Live Orders & Owner Chat";
    if (custName && !custName.value) custName.value = displayName;
    if (custEmail && !custEmail.value && email) custEmail.value = email;
    recordWebUserLogin(user);
    attachAccountListeners(user);
    if (accountModalEl && !accountModalEl.classList.contains("hidden")) {
      accountModalTitle.textContent = "My Account";
      accountSignedOutView.classList.add("hidden");
      accountSignedInView.classList.remove("hidden");
      setAccountTab(pendingDirectChat ? "chat" : activeAccountTab);
    }
    if (pendingDirectChat) {
      const pending = pendingDirectChat;
      pendingDirectChat = null;
      if (typeof openAccountModal === "function") openAccountModal("chat");
      if (pending.productName) {
        sendLiveWebChatMessage(pending.prefillText, "PRODUCT", pending.productName);
      } else if (pending.prefillText && liveChatInput && !liveChatInput.value.trim()) {
        liveChatInput.value = pending.prefillText;
        liveChatInput.focus();
      }
    }
  } else {
    cleanupAccountListeners();
    if (accountIconSvg) accountIconSvg.classList.remove("hidden");
    if (accountHeaderAvatar) accountHeaderAvatar.classList.add("hidden");
    if (menuAccountTitle) menuAccountTitle.textContent = "Login / Account";
    if (menuAccountSub) menuAccountSub.textContent = "Google sign-in, orders & live chat";
    if (accountModalEl && !accountModalEl.classList.contains("hidden")) {
      accountModalTitle.textContent = "Sign In";
      accountSignedOutView.classList.remove("hidden");
      accountSignedInView.classList.add("hidden");
    }
  }
}

async function sendLiveWebChatMessage(overrideText = "", topicOverride = "GENERAL", productNameOverride = "") {
  if (!db || !currentAuthUser || !liveChatInput) return;
  if (liveChatError) liveChatError.classList.add("hidden");
  const isOverride = typeof overrideText === "string" && overrideText.trim().length > 0;
  const text = (isOverride ? overrideText : liveChatInput.value).trim();
  if (!text) return;
  if (text.length > 1000) {
    liveChatError.textContent = "Message is too long (max 1000 characters).";
    liveChatError.classList.remove("hidden");
    return;
  }

  const uid = currentAuthUser.uid;
  const senderName = (currentAuthUser.displayName || "Customer").slice(0, 100);
  const senderEmail = (currentAuthUser.email || "").slice(0, 140);
  const saved = readStorage(CUSTOMER_STORAGE_KEY, null);
  const senderPhone = (saved && typeof saved.phone === "string" ? saved.phone : "").slice(0, 25);
  const nextUnreadOwner = Math.min(10000, Number(activeChatThreadData?.unreadForOwner || 0) + 1);
  const validTopic = ["GENERAL", "REPAIR", "PRODUCT", "ORDER"].includes(topicOverride) ? topicOverride : "GENERAL";
  const cleanProdName = String(productNameOverride || "").slice(0, 140);

  liveChatSendBtn.disabled = true;
  try {
    await setDoc(doc(db, "chats", uid), {
      customerId: uid,
      customerName: senderName,
      customerEmail: senderEmail,
      customerPhone: senderPhone,
      lastMessage: text.slice(0, 500),
      lastSenderRole: "CUSTOMER",
      unreadForOwner: nextUnreadOwner,
      unreadForCustomer: 0,
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, "chats", uid, "messages"), {
      senderId: uid,
      senderRole: "CUSTOMER",
      senderName,
      text,
      topic: validTopic,
      productName: cleanProdName,
      createdAt: serverTimestamp(),
    });
    if (!isOverride) liveChatInput.value = "";
    showToast(cleanProdName ? `Sent "${cleanProdName}" to Owner chat!` : "Message sent to Owner App!");
  } catch (err) {
    console.error("Live chat send error:", err);
    if (liveChatError) {
      liveChatError.textContent = "Could not send message right now. Please try again.";
      liveChatError.classList.remove("hidden");
    }
  } finally {
    liveChatSendBtn.disabled = false;
  }
}

const dockShopBtn = document.getElementById("dockShopBtn");
const dockPayBtn = document.getElementById("dockPayBtn");
const allDockItems = [dockShopBtn, dockCartBtn, dockPayBtn, dockAccountBtn].filter(Boolean);
function setActiveDockItem(activeEl) {
  allDockItems.forEach((el) => el.classList.toggle("active", el === activeEl));
}
if (dockShopBtn) dockShopBtn.addEventListener("click", () => setActiveDockItem(dockShopBtn));
if (dockPayBtn) dockPayBtn.addEventListener("click", () => setActiveDockItem(dockPayBtn));
if (dockCartBtn) dockCartBtn.addEventListener("click", () => setActiveDockItem(dockCartBtn));

if (accountHeaderBtn) accountHeaderBtn.addEventListener("click", () => openAccountModal("orders"));
if (menuAccountBtn) menuAccountBtn.addEventListener("click", () => openAccountModal("orders"));
if (dockAccountBtn) dockAccountBtn.addEventListener("click", () => {
  setActiveDockItem(dockAccountBtn);
  openAccountModal("orders");
});
if (dockCenterFab) {
  dockCenterFab.addEventListener("click", () => {
    openDirectChat("REPAIR");
  });
}
if (closeAccountModalBtn) closeAccountModalBtn.addEventListener("click", closeAccountModal);
if (accountModalEl) {
  accountModalEl.addEventListener("click", (e) => {
    if (e.target === accountModalEl) closeAccountModal();
  });
}
if (authGuestChatBtn) {
  authGuestChatBtn.classList.add("hidden");
}
if (accTabOrders) accTabOrders.addEventListener("click", () => setAccountTab("orders"));
if (accTabChat) accTabChat.addEventListener("click", () => setAccountTab("chat"));
if (liveChatSendBtn) liveChatSendBtn.addEventListener("click", () => sendLiveWebChatMessage());
if (liveChatInput) {
  liveChatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      sendLiveWebChatMessage();
    }
  });
}
if (googleSignInBtn) {
  googleSignInBtn.addEventListener("click", async () => {
    if (!auth) return;
    if (authError) authError.classList.add("hidden");
    googleSignInBtn.disabled = true;
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      showToast("Signed in to Daata Mobile!");
    } catch (err) {
      console.error("Google Sign-In error:", err);
      const code = err && err.code ? err.code : "";
      if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
        try {
          const provider = new GoogleAuthProvider();
          await signInWithRedirect(auth, provider);
          return;
        } catch (redirErr) {
          console.error("Redirect Sign-In error:", redirErr);
        }
      }
      if (authError) {
        if (code === "auth/unauthorized-domain") {
          authError.textContent = "Domain not authorized yet. Add daatamobile12-commits.github.io in Firebase Console → Authentication → Settings → Authorized domains.";
        } else if (code === "auth/popup-blocked") {
          authError.textContent = "Popup was blocked by your browser. Please allow popups and try again.";
        } else {
          authError.textContent = "Sign-in was cancelled or unavailable right now. Please try again.";
        }
        authError.classList.remove("hidden");
      }
    } finally {
      googleSignInBtn.disabled = false;
    }
  });
}
if (signOutBtn) {
  signOutBtn.addEventListener("click", async () => {
    if (!auth) return;
    try {
      await firebaseSignOut(auth);
      showToast("Signed out.");
    } catch (err) {
      console.warn("Sign-out warning:", err);
    }
  });
}

// Connect live to Firestore (public read of active products + Google-verified orders & live chat)
try {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app, DATABASE_ID);
  auth = getAuth(app);
  getRedirectResult(auth).catch((err) => console.warn("Redirect sign-in notice:", err));
  onAuthStateChanged(auth, (user) => updateAccountUi(user));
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
  onSnapshot(
    doc(db, "storefront", "config"),
    (cfgSnap) => {
      if (cfgSnap.exists()) {
        applyStorefrontConfig(cfgSnap.data());
      }
    },
    (err) => {
      console.warn("Storefront config fallback:", err);
    },
  );
} catch (err) {
  console.error("Firebase init error:", err);
  statusEl.textContent = "Live catalog unavailable offline.";
}

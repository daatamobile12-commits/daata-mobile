import { initializeApp } from "https://www.gstatic.com/firebasejs/11.1.0/firebase-app.js";
import {
  getFirestore,
  collection,
  query,
  where,
  onSnapshot,
} from "https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js";

// Replace this with your hosted APK link (GitHub Releases / Google Drive / Firebase Hosting)
const APK_DOWNLOAD_URL = "";
const WHATSAPP_PHONE = "923066640005";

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
const formatPkr = (n) => "Rs. " + Number(n || 0).toLocaleString("en-US");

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

function buildWhatsAppUrl(product) {
  const msg = `Assalam o Alaikum Hussnain Lone, I want to order "${product.name}" (${formatPkr(product.pricePkr)}) from DAATA MOBILE website.`;
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(msg)}`;
}

let allProducts = [];
let selectedCategory = "ALL";
let searchTerm = "";
let sortMode = "featured";

const gridEl = document.getElementById("productGrid");
const statusEl = document.getElementById("catalogStatus");
const countEl = document.getElementById("liveProductCount");
const emptyEl = document.getElementById("emptyState");
const emptyMsgEl = document.getElementById("emptyMessage");
const catBarEl = document.getElementById("categoryBar");
const searchInput = document.getElementById("searchInput");
const sortSelect = document.getElementById("sortSelect");
const clearFiltersBtn = document.getElementById("clearFiltersBtn");

const modalEl = document.getElementById("productModal");
const modalImg = document.getElementById("modalImage");
const modalCat = document.getElementById("modalCategory");
const modalStock = document.getElementById("modalStock");
const modalTitle = document.getElementById("modalTitle");
const modalPrice = document.getElementById("modalPrice");
const modalDesc = document.getElementById("modalDesc");
const modalWaBtn = document.getElementById("modalWhatsAppBtn");
const closeModalBtn = document.getElementById("closeModalBtn");

if (APK_DOWNLOAD_URL) {
  const link = document.getElementById("apkDownloadLink");
  link.href = APK_DOWNLOAD_URL;
  link.setAttribute("download", "DaataMobile.apk");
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
  modalImg.src = safeImageSrc(product);
  modalImg.alt = product.name || "Product photo";
  const parts = [catLabel(product.category), product.brand].filter(Boolean);
  modalCat.textContent = parts.join(" • ");
  const st = getStockMeta(Number(product.stockCount || 0));
  modalStock.textContent = st.text;
  modalStock.className = "stock-pill " + st.cls;
  modalTitle.textContent = product.name || "";
  modalPrice.textContent = formatPkr(product.pricePkr);
  modalDesc.textContent = product.description || "Contact Hussnain Lone for full specs, colors & warranty.";
  modalWaBtn.href = buildWhatsAppUrl(product);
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

    const st = getStockMeta(Number(product.stockCount || 0));
    const stBadge = document.createElement("span");
    stBadge.className = "stock-badge " + st.cls;
    stBadge.textContent = st.text;
    imgWrap.appendChild(stBadge);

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

    const cod = document.createElement("span");
    cod.className = "cod-pill";
    cod.textContent = "COD";

    priceRow.append(price, cod);

    const waBtn = document.createElement("a");
    waBtn.className = "btn btn-emerald btn-sm btn-block";
    waBtn.style.marginTop = "8px";
    waBtn.href = buildWhatsAppUrl(product);
    waBtn.target = "_blank";
    waBtn.rel = "noopener noreferrer";
    waBtn.textContent = "Order on WhatsApp";
    waBtn.addEventListener("click", (e) => e.stopPropagation());

    body.append(cat, title, priceRow, waBtn);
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

renderCategories();

// Connect live to Firestore (public read of active products only)
try {
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, DATABASE_ID);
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

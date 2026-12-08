// =====================================================
// QAYEM - one JavaScript file used by every page
// =====================================================

// ---------- Supabase (login, profiles, photos) ----------
const SUPABASE_URL = "https://rvxwwiuwkgzswlgehvxk.supabase.co";
const SUPABASE_KEY = "sb_publishable_QbhiqOQjoX5QqguqGfMUkw_xFuPHfHz";
const db = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// ---------- Products (loaded from Supabase, added by the admin) ----------
const products = [];

async function loadProducts() {
  if (!db) return;
  const res = await db.from("products").select("*").order("created_at", { ascending: false });
  if (res.error) { console.log(res.error); return; }
  products.length = 0;
  (res.data || []).forEach(function (r) {
    products.push({
      id: r.num,
      name: r.name,
      nameAr: r.name_ar || "",
      description: r.description || "",
      descriptionAr: r.description_ar || "",
      price: Number(r.price),
      image: r.image_url || "",
      category: r.category === "kids" ? (r.kids_type || "girls") : r.category,
      sub: r.sub || "",
      inStock: r.in_stock,
      sku: r.sku || "",
      oldPrice: r.old_price ? Number(r.old_price) : 0,
      isNew: !!r.is_new,
      colors: Array.isArray(r.colors) ? r.colors : [],
      sizes: Array.isArray(r.sizes) ? r.sizes : [],
      gallery: Array.isArray(r.gallery) ? r.gallery : []
    });
  });
  document.dispatchEvent(new Event("products-ready"));   // every page redraws its products
}

// small helpers used by the cards, the product page and the bag
function escHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// stock is kept per colour: colour.stock = { "S": 3, "M": 5 }  (the key is "" when the product has no sizes)
function colorStockObj(c) { return c && c.stock && typeof c.stock === "object" ? c.stock : null; }
function colorLeft(c, size) {
  const st = colorStockObj(c);
  if (!st) return null;
  if (size != null) return Number(st[size] || 0);
  return Object.keys(st).reduce((a, k) => a + (Number(st[k]) || 0), 0);
}
function productInStock(p) {
  if (p.colors && p.colors.some(c => colorStockObj(c))) return p.colors.some(c => colorLeft(c) > 0);
  return p.sizes && p.sizes.length ? p.sizes.some(s => Number(s.stock) > 0) : p.inStock !== false;
}

// the QAYEM watermark that is burned into every product photo when it is uploaded
function qayemWatermark(ctx, w, h) {
  const size = Math.max(18, Math.round(Math.min(w, h) / 9));
  ctx.save();
  ctx.font = "700 " + size + "px Georgia, 'Times New Roman', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-Math.PI / 6);
  const stepX = size * 5.2, stepY = size * 3.2, reach = Math.hypot(w, h);
  ctx.lineWidth = Math.max(1, size / 14);
  ctx.strokeStyle = "rgba(0,0,0,.22)";
  ctx.fillStyle = "rgba(255,255,255,.34)";
  let row = 0;
  for (let y = -reach; y <= reach; y += stepY, row++) {
    for (let x = -reach + (row % 2 ? stepX / 2 : 0); x <= reach; x += stepX) {
      ctx.strokeText("QAYEM", x, y);
      ctx.fillText("QAYEM", x, y);
    }
  }
  ctx.restore();
}
function salePercent(p) {
  return p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
}
function needsOptions(p) {
  return (p.sizes && p.sizes.length > 0) || (p.colors && p.colors.length > 0);
}

// ---------- Cart (saved in the browser for now) ----------
function getCart() {
  return JSON.parse(localStorage.getItem("cart")) || [];
}

function saveCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
}

function updateCartCount() {
  const cartCount = document.getElementById("cartCount");
  if (!cartCount) return;
  const total = getCart().reduce((sum, item) => sum + item.qty, 0);
  cartCount.textContent = total;
}

// one line in the bag = product + size + color
function addToCart(productId, opts) {
  opts = opts || {};
  const size = opts.size || "", color = opts.color || "";
  const qty = Math.max(1, Number(opts.qty) || 1);
  const cart = getCart();
  const found = cart.find(item => item.id === productId && (item.size || "") === size && (item.color || "") === color);
  if (found) {
    found.qty += qty;
  } else {
    cart.push({ id: productId, qty: qty, size: size, color: color });
  }
  saveCart(cart);
  updateCartCount();
}

// the "Add to cart" button on a card: products with sizes/colors open their page first
function addFromCard(id) {
  const p = products.find(x => Number(x.id) === Number(id));
  if (p && needsOptions(p)) { window.location.href = "product.html?id=" + id; return; }
  addToCart(Number(id));
}

// ---------- Mobile menu (all pages) ----------
const menuToggle = document.getElementById("menuToggle");
const mainNav = document.getElementById("mainNav");

if (menuToggle && mainNav) {
  const closeMenu = () => {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  };
  menuToggle.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = mainNav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", isOpen);
  });
  // tapping a link or anywhere else closes the menu
  mainNav.addEventListener("click", closeMenu);
  document.addEventListener("click", (e) => {
    if (!mainNav.contains(e.target)) closeMenu();
  });
  window.addEventListener("resize", () => { if (window.innerWidth > 760) closeMenu(); });
}

// ---------- Product card (used on every page) ----------
function productCard(p) {
  const ar = typeof currentLang !== "undefined" && currentLang === "ar";
  const name = escHtml((ar && p.nameAr) || p.name);
  const sold = !productInStock(p);
  const sale = salePercent(p);
  const col0 = p.colors[0] && Array.isArray(p.colors[0].images) ? p.colors[0].images[0] : "";
  const alt = p.gallery[0] || col0 || "";
  const picture = p.image ? `<img src="${escHtml(p.image)}" alt="${name}" onerror="this.remove()">` : "";
  const hover = alt && alt !== p.image ? `<img class="alt" src="${escHtml(alt)}" alt="" onerror="this.remove()">` : "";
  const fav = isFav(Number(p.id));
  const tags = (p.isNew ? `<span class="tag tag-new">${t("New")}</span>` : "") +
               (sale ? `<span class="tag tag-sale">-${sale}%</span>` : "");
  const swatches = p.colors.length
    ? '<div class="card-swatches">' +
        p.colors.slice(0, 5).map(c => `<i title="${escHtml(c.name)}" style="background:${/^#[0-9a-f]{3,8}$/i.test(c.hex || "") ? c.hex : "#ccc"}"></i>`).join("") +
        (p.colors.length > 5 ? `<small>+${p.colors.length - 5}</small>` : "") +
      "</div>"
    : "";
  const price = sale
    ? `<span class="product-price sale">${Number(p.price).toLocaleString("en-US")} ${t("EGP")}</span><s class="old-price">${Number(p.oldPrice).toLocaleString("en-US")}</s>`
    : `<span class="product-price">${Number(p.price).toLocaleString("en-US")} ${t("EGP")}</span>`;
  return `
    <article class="product-card ${sold ? "sold" : ""}" data-id="${p.id}">
      <div class="product-image">
        ${picture}${hover}
        <div class="card-tags">${tags}</div>
        ${sold ? '<span class="sold-tag">' + t("Sold out") + "</span>" : ""}
        <button type="button" class="fav-btn ${fav ? "active" : ""}" data-id="${p.id}" aria-label="Add to favorites" aria-pressed="${fav}">
          <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>
        </button>
      </div>
      <div class="product-info">
        <h3>${name}</h3>
        ${swatches}
        <div class="card-price">${price}</div>
        <button class="add-btn" data-id="${p.id}" ${sold ? "disabled" : ""}>${t(needsOptions(p) ? "Choose options" : "Add to cart")}</button>
      </div>
    </article>
  `;
}

// ---------- Shop page ----------
const productGrid = document.getElementById("productGrid");

if (productGrid) {
  const params = new URLSearchParams(window.location.search);
  const category = document.body.dataset.category || params.get("category") || "women";

 const titles = { women: "Women", men: "Men", kids: "Kids", girls: "Girls", boys: "Boys" };
  document.getElementById("shopTitle").textContent = titles[category] || "Shop";
  document.title = (titles[category] || "Shop") + " | QAYEM";

  let currentFilter = "all";
  let currentSort = "default";

  function showProducts() {
    const list = products.filter(p =>
      p.category === category && (currentFilter === "all" || p.sub === currentFilter)
    );

    if (currentSort === "low")  list.sort((a, b) => a.price - b.price);
    if (currentSort === "high") list.sort((a, b) => b.price - a.price);

    productGrid.innerHTML = list.map(productCard).join("");

    const number = document.getElementById("resultNumber");
    if (number) number.textContent = list.length;
  }

  // Buttons under the banner (they are written in the HTML file)
  const filters = document.getElementById("filters");

  if (filters) {
    filters.addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-btn");
      if (!btn) return;
      currentFilter = btn.dataset.filter;
      filters.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      showProducts();
      translatePage();
    });
  }

  const sortSelect = document.getElementById("sortSelect");
    const moreBtn = document.getElementById("moreBtn");
  const moreFilters = document.getElementById("moreFilters");

  if (moreBtn && moreFilters) {
    moreBtn.addEventListener("click", () => {
      const open = moreFilters.classList.toggle("open");
      moreBtn.setAttribute("aria-expanded", open);
      moreBtn.textContent = t(open ? "Less" : "More");
    });
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", () => {
      currentSort = sortSelect.value;
      showProducts();
      translatePage();
    });
  }

  productGrid.addEventListener("click", (e) => {
    const btn = e.target.closest(".add-btn");
    if (btn) addFromCard(btn.dataset.id);
  });

    showProducts();
  document.addEventListener("products-ready", function () { showProducts(); translatePage(); });
}
// ---------- Run on every page ----------
updateCartCount();

// ---------- Language (English / Arabic) ----------
const translations = {
  "Women": "النساء",
"Men": "للرجال",
"Kids": "الأطفال",
  "New arrivals are here": "وصلت الموديلات الجديدة",
  "Shop now": "تسوق الآن",
  
  "Adjust your photo": "اضبط صورتك",
  "Drag the photo to move it.": "اسحب الصورة لتحريكها.",
  "Cancel": "إلغاء",
  "Save": "حفظ",
  "Zoom": "تكبير",
  "Modest clothing for the whole family": "ملابس محتشمة لكل العائلة",
  "Choose a section to start shopping.": "اختر قسماً لتبدأ التسوق.",
  "Shop women's clothing": "تسوق ملابس النساء",
  "Shop men's clothing": "تسوق ملابس الرجال",
  "Shop for boys and girls": "تسوق للأولاد والبنات",
  "New arrivals": "وصل حديثاً",
  "View all": "عرض الكل",
  "Fast delivery": "توصيل سريع",
  "We send your order quickly.": "نرسل طلبك بسرعة.",
  "Easy returns": "إرجاع سهل",
  "Not the right size? Send it back.": "المقاس غير مناسب؟ أعده إلينا.",
  "Secure payment": "دفع آمن",
  "Your payment details stay protected.": "بيانات الدفع الخاصة بك محمية.",
  "Stay in touch": "ابقَ على تواصل",
  "Get news about new arrivals and offers.": "اعرف أخبار الموديلات الجديدة والعروض.",
  "Subscribe": "اشترك",
  "Your email": "بريدك الإلكتروني",
  "Thank you for subscribing.": "شكراً لاشتراكك.",
  "Modest clothing for the whole family.": "ملابس محتشمة لكل العائلة.",
  "Shop": "تسوق",
  "Account": "الحساب",
    "Member since": "عضو منذ",
  "Profile completeness": "اكتمال الملف الشخصي",
  "Complete your profile for faster checkout.": "أكمل ملفك الشخصي لإتمام شراء أسرع.",
  "Sessions": "الجلسات",
  "Sign out on this device, or on every device where you are logged in.": "سجّل الخروج من هذا الجهاز، أو من كل الأجهزة التي سجّلت الدخول منها.",
  "Log out from all devices": "تسجيل الخروج من كل الأجهزة",
  "Your data": "بياناتك",
  "Download a copy of the personal information we store about you.": "نزّل نسخة من المعلومات الشخصية التي نحتفظ بها عنك.",
  "Download my data": "تنزيل بياناتي",
  "Your data was downloaded.": "تم تنزيل بياناتك.",
  "Security": "الأمان",
  "Address": "العنوان",
  "Update email": "تحديث البريد",
  "Update password": "تحديث كلمة المرور",
  "Phone number": "رقم الهاتف",
  "City / Area": "المدينة / المنطقة",
  "Select governorate": "اختر المحافظة",
  "Street, building and apartment": "الشارع والمبنى والشقة",
  "Delivery notes (optional)": "ملاحظات التوصيل (اختياري)",
  "Save preference": "حفظ الاختيار",
  "Delete account": "حذف الحساب",
  "English": "English",
  "Choose how you prefer to pay. You can change it at checkout.": "اختر طريقة الدفع التي تفضلها. يمكنك تغييرها عند إتمام الشراء.",
  "Choose which messages you would like to receive.": "اختر الرسائل التي تريد استلامها.",
  "Confirmation, shipping and delivery messages": "رسائل التأكيد والشحن والتوصيل",
  "Occasional news about collections and sales": "أخبار عن التشكيلات والتخفيضات بين وقت وآخر",
  "Receive order updates on WhatsApp": "استلم تحديثات طلبك عبر واتساب",
  "Pay when your order arrives": "ادفع عند وصول طلبك",
  "Visa, Mastercard, Meeza": "فيزا، ماستركارد، ميزة",
  "Vodafone Cash, Orange, Etisalat": "فودافون كاش، أورنج، اتصالات",
  "Instant bank transfer": "تحويل بنكي فوري",
  "For your safety, we never store card numbers. Card payments are handled securely by our payment provider at checkout.": "لأمانك، لا نحفظ أرقام البطاقات أبدًا. تتم معالجة الدفع بالبطاقة بأمان عبر مزود الدفع عند إتمام الشراء.",
  "Send a request to permanently delete your account and data. Our team will contact you to confirm.": "أرسل طلبًا لحذف حسابك وبياناتك نهائيًا. سيتواصل معك فريقنا للتأكيد.",
  "Use at least 6 characters. A longer password with numbers and symbols is stronger.": "استخدم 6 أحرف على الأقل. كلمة مرور أطول بأرقام ورموز تكون أقوى.",
  "We use these details for your orders and delivery.": "نستخدم هذه البيانات لطلباتك وتوصيلها.",
  "We will send a confirmation link to your new email. It changes after you confirm it.": "سنرسل رابط تأكيد إلى بريدك الجديد. يتغير بعد أن تؤكده.",
  "Your orders will be delivered to this address.": "سيتم توصيل طلباتك إلى هذا العنوان.",
  "Your photo appears in the header and on your account.": "تظهر صورتك في الشريط العلوي وفي حسابك.",
  "Login": "تسجيل الدخول",
  "Cart": "السلة",
  "Dresses": "فساتين",
"Hijabs": "حجابات",
"Tops": "بلايز",
  "Contact": "تواصل معنا",
    "Manage your account, delivery and payment details.": "أدِر حسابك وبيانات التوصيل والدفع.",
  "Profile": "الملف الشخصي",
  "Login & security": "الدخول والأمان",
  "Delivery address": "عنوان التوصيل",
  "Payment": "الدفع",
  "Notifications": "الإشعارات",
  "Profile photo": "صورة الملف الشخصي",
  "Your photo shows in the header and your account menu.": "تظهر صورتك في الشريط العلوي وقائمة حسابك.",
  "Personal details": "البيانات الشخصية",
  "The details we use for your orders.": "البيانات التي نستخدمها لطلباتك.",
  "Save changes": "حفظ التغييرات",
  "Email address": "عنوان البريد الإلكتروني",
  "This is the email you use to log in. We will send a confirmation link to the new address.": "هذا هو البريد الذي تسجّل به الدخول. سنرسل رابط تأكيد إلى العنوان الجديد.",
  "Current email": "البريد الحالي",
  "New email": "البريد الجديد",
  "Change email": "تغيير البريد",
  "Choose a strong password you do not use anywhere else.": "اختر كلمة مرور قوية لا تستخدمها في أي مكان آخر.",
  "Governorate": "المحافظة",
  "Select": "اختر",
  "City / area": "المدينة / المنطقة",
  "Your city": "مدينتك",
  "Street address": "عنوان الشارع",
  "Street, building, apartment": "الشارع، المبنى، الشقة",
  "Delivery notes": "ملاحظات التوصيل",
  "Landmark, floor, or anything that helps the courier": "علامة مميزة، الدور، أو أي شيء يساعد المندوب",
  "Save address": "حفظ العنوان",
  "We will use this address for your orders.": "سنستخدم هذا العنوان لطلباتك.",
  "Payment method": "طريقة الدفع",
  "Choose how you prefer to pay. You can still change it at checkout.": "اختر طريقة الدفع المفضلة. يمكنك تغييرها عند إتمام الطلب.",
  "Cash on delivery": "الدفع عند الاستلام",
  "Pay when your order arrives.": "ادفع عند وصول طلبك.",
  "Credit / debit card": "بطاقة ائتمان / خصم",
  "Pay securely online at checkout.": "ادفع أونلاين بأمان عند إتمام الطلب.",
  "Mobile wallet": "محفظة إلكترونية",
  "Vodafone Cash and other wallets.": "فودافون كاش وباقي المحافظ.",
  "InstaPay": "إنستاباي",
  "Instant bank transfer.": "تحويل بنكي فوري.",
  "We never store your card number. Card payments are handled by a secure payment provider at checkout.": "لا نحفظ رقم بطاقتك أبداً. تتم معالجة مدفوعات البطاقات عبر مزوّد دفع آمن عند إتمام الطلب.",
  "Save payment method": "حفظ طريقة الدفع",
  "Choose what we can send you.": "اختر ما يمكننا إرساله إليك.",
  "Order updates": "تحديثات الطلب",
  "Status of your orders by email.": "حالة طلباتك عبر البريد الإلكتروني.",
  "Offers and new arrivals": "العروض والموديلات الجديدة",
  "News about new pieces and discounts.": "أخبار القطع الجديدة والخصومات.",
  "WhatsApp messages": "رسائل واتساب",
  "Delivery updates on WhatsApp.": "تحديثات التوصيل عبر واتساب.",
  "Save preferences": "حفظ التفضيلات",
  "Language": "اللغة",
  "Choose the language of the website.": "اختر لغة الموقع.",
  "Sign out of your account on this device.": "سجّل الخروج من حسابك على هذا الجهاز.",
  "Delete my account": "حذف حسابي",
  "Send a request to delete your account and personal data. We will confirm it with you.": "أرسل طلباً لحذف حسابك وبياناتك الشخصية. سنؤكد معك.",
  "Request account deletion": "طلب حذف الحساب",
  "Saved successfully.": "تم الحفظ بنجاح.",
  "Please enter your name.": "من فضلك أدخل اسمك.",
  "Could not save. Please log in again.": "تعذر الحفظ. من فضلك سجّل الدخول مرة أخرى.",
  "We sent a confirmation link to your new email. Your login email changes after you confirm it.": "أرسلنا رابط تأكيد إلى بريدك الجديد. يتغير بريد الدخول بعد التأكيد.",
  "Your request was sent. We will contact you.": "تم إرسال طلبك. سنتواصل معك.",
  "Are you sure you want to request account deletion?": "هل أنت متأكد أنك تريد طلب حذف الحساب؟",
  "Cairo": "القاهرة", "Giza": "الجيزة", "Alexandria": "الإسكندرية", "Qalyubia": "القليوبية",
  "Dakahlia": "الدقهلية", "Sharqia": "الشرقية", "Gharbia": "الغربية", "Monufia": "المنوفية",
  "Beheira": "البحيرة", "Kafr El Sheikh": "كفر الشيخ", "Damietta": "دمياط", "Port Said": "بورسعيد",
  "Ismailia": "الإسماعيلية", "Suez": "السويس", "North Sinai": "شمال سيناء", "South Sinai": "جنوب سيناء",
  "Faiyum": "الفيوم", "Beni Suef": "بني سويف", "Minya": "المنيا", "Asyut": "أسيوط",
  "Sohag": "سوهاج", "Qena": "قنا", "Luxor": "الأقصر", "Aswan": "أسوان",
  "Red Sea": "البحر الأحمر", "New Valley": "الوادي الجديد", "Matrouh": "مطروح",
  "© 2026 QAYEM. All rights reserved.": "© 2026 QAYEM. جميع الحقوق محفوظة.",
"Welcome back": "أهلاً بعودتك",
"Sign in to continue your modest fashion journey.": "سجّل دخولك لتكمل رحلتك مع الأزياء المحتشمة.",
"Track your orders": "تابع طلباتك",
"Save your favorites": "احفظ مفضلاتك",
"Faster checkout": "إتمام شراء أسرع",
"Join QAYEM": "انضم إلى QAYEM",
"Create an account and enjoy modest fashion for the whole family.": "أنشئ حساباً واستمتع بالأزياء المحتشمة لكل العائلة.",
"Be first to see new arrivals": "كن أول من يرى الموديلات الجديدة",
"Continue with Google": "المتابعة باستخدام جوجل",
"Continue with Facebook": "المتابعة باستخدام فيسبوك",
"Sign up with Google": "التسجيل باستخدام جوجل",
"Sign up with Facebook": "التسجيل باستخدام فيسبوك",
"or continue with email": "أو تابع بالبريد الإلكتروني",
"or sign up with email": "أو سجّل بالبريد الإلكتروني",
"Remember me": "تذكرني",
"Forgot password?": "نسيت كلمة المرور؟",
"I agree to the": "أوافق على",
  "Admin panel": "لوحة الإدارة",
  "Add": "أضف",
  "more for free delivery": "للحصول على توصيل مجاني",
  "My account": "حسابي",
  "Email verified": "البريد موثّق",
  "Name": "الاسم",
  "Photo": "الصورة",
  "Name, phone and photo": "الاسم والهاتف والصورة",
  "Email and password": "البريد وكلمة المرور",
  "Where we deliver": "أين نوصّل",
  "How you like to pay": "طريقة الدفع المفضلة",
  "Messages you receive": "الرسائل التي تصلك",
  "Language, data, sessions": "اللغة والبيانات والجلسات",
  "Choose your country code, then write your number. We use it to contact you about your delivery.": "اختر رمز دولتك ثم اكتب رقمك. نستخدمه للتواصل معك بخصوص التوصيل.",
  "Security overview": "نظرة على الأمان",
  "A quick look at how your account is protected.": "نظرة سريعة على حماية حسابك.",
  "Email status": "حالة البريد",
  "Last sign-in": "آخر تسجيل دخول",
  "Protected": "محمية",
  "Verified": "موثّق",
  "Not verified": "غير موثّق",
  "We deliver to Egypt and to many countries around the world.": "نوصّل داخل مصر وإلى دول كثيرة حول العالم.",
  "Postal / ZIP code": "الرمز البريدي",
  "Your orders will be delivered to": "سيتم توصيل طلباتك إلى",
  "Pay securely with your card from any country": "ادفع ببطاقتك بأمان من أي دولة",
  "Instant bank transfer (Egypt)": "تحويل بنكي فوري (مصر)",
  "Vodafone Cash, Orange, Etisalat, WE Pay (Egypt)": "فودافون كاش، أورانج، اتصالات، WE Pay (مصر)",
  "Owner": "المالك",
  "Admin": "مدير",
  "Customer": "عميل",
  "Country code": "رمز الدولة",
  "Pay with your card on Paymob's secure page": "ادفع ببطاقتك على صفحة Paymob الآمنة",
  "Pay": "ادفع",
  "on Paymob's secure page:": "على صفحة Paymob الآمنة:",
  "Open Paymob payment page": "افتح صفحة الدفع من Paymob",
  "Open the Paymob page and enter the exact amount above.": "افتح صفحة Paymob واكتب المبلغ المذكور بالضبط.",
  "Pay with your Visa or Mastercard.": "ادفع ببطاقة فيزا أو ماستركارد.",
  "Come back here, write the transaction number or add a screenshot, then place your order.": "ارجع هنا واكتب رقم العملية أو أضف لقطة شاشة ثم أكّد طلبك.",
  "Please log in to continue": "من فضلك سجّل الدخول للمتابعة",
  "Your order is saved in your account so you can follow it.": "يتم حفظ طلبك في حسابك لتتمكن من متابعته.",
  "Create an account": "إنشاء حساب",
  "Thank you for your order!": "شكرًا لطلبك!",
  "Your payment is confirmed. You can follow your order any time.": "تم تأكيد الدفع. يمكنك متابعة طلبك في أي وقت.",
  "We received your payment details. We will confirm your payment shortly and update your order.": "استلمنا بيانات الدفع. سنؤكد الدفع قريبًا ونحدّث طلبك.",
  "View my orders": "عرض طلباتي",
  "The payment did not go through": "لم تتم عملية الدفع",
  "Your order is saved. You can try the payment again.": "تم حفظ طلبك. يمكنك محاولة الدفع مرة أخرى.",
  "Try the payment again": "حاول الدفع مرة أخرى",
  "Opening the secure payment page...": "جارٍ فتح صفحة الدفع الآمنة...",
  "Confirming your payment...": "جارٍ تأكيد الدفع...",
  "We are still confirming your payment": "ما زلنا نؤكد عملية الدفع",
  "This can take a few minutes. Your order status will update by itself.": "قد يستغرق ذلك بضع دقائق. ستتحدث حالة طلبك تلقائيًا.",
  "You will open Paymob's secure payment page. QAYEM never sees or stores your card or wallet details.": "ستفتح صفحة الدفع الآمنة من Paymob. لا ترى QAYEM بيانات بطاقتك أو محفظتك ولا تحفظها أبدًا.",
  "Send exactly": "أرسل بالضبط",
  "to:": "إلى:",
  "InstaPay address": "عنوان إنستاباي",
  "Wallet number": "رقم المحفظة",
  "Account name": "اسم الحساب",
  "Wallet": "المحفظة",
  "Open your InstaPay app and send the amount.": "افتح تطبيق إنستاباي وأرسل المبلغ.",
  "Open your wallet app and send the amount.": "افتح تطبيق المحفظة وأرسل المبلغ.",
  "Write the transaction number below, or add a screenshot.": "اكتب رقم العملية بالأسفل، أو أضف لقطة شاشة.",
  "We confirm your payment and start preparing your order.": "نؤكد الدفع ونبدأ تجهيز طلبك.",
  "Transaction / reference number": "رقم العملية / المرجع",
  "Add payment screenshot": "أضف لقطة شاشة للدفع",
  "Optional if you wrote the number": "اختياري إذا كتبت الرقم",
  "Copy": "نسخ",
  "Copied": "تم النسخ",
  "Bag": "الحقيبة",
  "Done": "تم",
  "Delivery": "التوصيل",
  "Country": "الدولة",
  "State / Region": "الولاية / المنطقة",
  "Choose governorate": "اختر المحافظة",
  "City": "المدينة",
  "Notes for delivery (optional)": "ملاحظات للتوصيل (اختياري)",
  "Visa / Mastercard": "فيزا / ماستركارد",
  "Pay securely online with your card": "ادفع أونلاين بأمان ببطاقتك",
  "Vodafone Cash, Orange Cash, Etisalat Cash, WE Pay": "فودافون كاش، أورانج كاش، اتصالات كاش، WE Pay",
  "Send the amount from your InstaPay app": "أرسل المبلغ من تطبيق إنستاباي",
  "Wallet transfer": "تحويل لمحفظة",
  "Send to our mobile wallet number": "حوّل إلى رقم محفظتنا",
  "Coming soon": "قريبًا",
  "Not available yet": "غير متاح بعد",
  "International card payments open very soon. Message us on WhatsApp and we will arrange your order.": "الدفع بالبطاقة من خارج مصر سيتوفر قريبًا. راسلنا على واتساب وسنرتب طلبك.",
  "Place order": "تأكيد الطلب",
  "Your details are sent over a secure connection.": "بياناتك تُرسل عبر اتصال آمن.",
  "Free": "مجاني",
  "Edit bag": "تعديل الحقيبة",
  "Need help? Message us on WhatsApp": "تحتاج مساعدة؟ راسلنا على واتساب",
  "Please enter your full name.": "من فضلك اكتب اسمك الكامل.",
  "Please choose your governorate.": "من فضلك اختر المحافظة.",
  "Please enter your city.": "من فضلك اكتب المدينة.",
  "Please enter your full address.": "من فضلك اكتب عنوانك كاملًا.",
  "Please choose a payment method.": "من فضلك اختر طريقة الدفع.",
  "Please write the transaction number or add a screenshot.": "من فضلك اكتب رقم العملية أو أضف لقطة شاشة.",
  "Paid": "تم الدفع",
  "Awaiting confirmation": "بانتظار التأكيد",
  "Not paid": "لم يتم الدفع",
  "Payment failed": "فشل الدفع",
  "Payment rejected": "تم رفض الدفع",
  "Egypt": "مصر",
  "Saudi Arabia": "السعودية",
  "United Arab Emirates": "الإمارات",
  "Kuwait": "الكويت",
  "Qatar": "قطر",
  "Bahrain": "البحرين",
  "Oman": "عُمان",
  "Jordan": "الأردن",
  "Lebanon": "لبنان",
  "Iraq": "العراق",
  "Palestine": "فلسطين",
  "Syria": "سوريا",
  "Yemen": "اليمن",
  "Libya": "ليبيا",
  "Sudan": "السودان",
  "Tunisia": "تونس",
  "Algeria": "الجزائر",
  "Morocco": "المغرب",
  "Turkey": "تركيا",
  "United Kingdom": "المملكة المتحدة",
  "Germany": "ألمانيا",
  "France": "فرنسا",
  "Italy": "إيطاليا",
  "Spain": "إسبانيا",
  "United States": "الولايات المتحدة",
  "Canada": "كندا",
  "Australia": "أستراليا",
  "Other country": "دولة أخرى",
  "Choose options": "اختر الخيارات",
  "New": "جديد",
  "Sale": "تخفيض",
  "Size": "المقاس",
  "Color": "اللون",
  "Quantity": "الكمية",
  "Subtotal": "المجموع الفرعي",
  "Buy it now": "اشترِ الآن",
  "Size guide": "دليل المقاسات",
  "Product code": "كود المنتج",
  "You save": "توفّر",
  "Please select a size": "من فضلك اختر المقاس",
  "Description": "الوصف",
  "You may also like": "قد يعجبك أيضًا",
  "Product not found": "المنتج غير موجود",
  "Back to shop": "العودة للتسوق",
  "How to measure": "كيف تقيس مقاسك",
  "One size": "مقاس واحد",
  "Home": "الرئيسية",
  "Girls": "بنات",
  "Boys": "أولاد",
  "Need help choosing a size? Message us on WhatsApp": "تحتاج مساعدة في اختيار المقاس؟ راسلنا على واتساب",
  "Measure over light clothing and keep the tape snug, not tight.": "قس فوق ملابس خفيفة واترك المتر مشدودًا دون ضغط.",
  "Between two sizes? Choose the bigger one for a relaxed modest fit.": "بين مقاسين؟ اختر الأكبر لقصّة محتشمة مريحة.",
  "Not sure? Send us your height and weight and we will help you choose.": "غير متأكد؟ أرسل لنا طولك ووزنك وسنساعدك في الاختيار.",
"Terms of Service": "شروط الخدمة",
"and": "و",
"Privacy Policy": "سياسة الخصوصية",
"Please enter a valid phone number.": "من فضلك أدخل رقم هاتف صحيحاً.",
"Please accept the terms to continue.": "من فضلك وافق على الشروط للمتابعة.",
"Google and Facebook sign-in will be available soon.": "تسجيل الدخول بجوجل وفيسبوك سيكون متاحاً قريباً.",
"Weak": "ضعيفة",
"Fair": "متوسطة",
"Good": "جيدة",
"Strong": "قوية",
"Add to cart": "أضف إلى السلة",
"Classic Abaya": "عباءة كلاسيكية",
"Satin Hijab": "حجاب ساتان",
"Khimar Set": "طقم خمار",
"Cotton Thobe": "ثوب قطن",
"Linen Shirt": "قميص كتان",
"Prayer Cap": "طاقية صلاة",
"Boys Thobe": "ثوب أولاد",
"Boys Kurta Set": "طقم كورتا أولاد",
"Girls Dress": "فستان بنات",
"Girls Abaya": "عباءة بنات",
"Women": "النساء",
"Men": "للرجال",
"Kids": "الأطفال",
"Contact": "تواصل معنا",
"All": "الكل",
"Sets": "أطقم",
"Abayas": "عبايات",
"Khimars": "خمارات",
"Niqabs": "نقابات",
"Modest Essentials": "أساسيات محتشمة",
"About QAYEM": "عن QAYEM",
  "Sold out": "نفدت الكمية",
  "EGP": "ج.م",
"Modest fashion for the whole family.": "أزياء محتشمة لكل العائلة.",
"Boys": "أولاد",
"Girls": "بنات",
"Shop for boys": "تسوق للأولاد",
"Shop for girls": "تسوق للبنات",
"Our story": "قصتنا",
"QAYEM was created with one idea: modest clothing should feel beautiful, comfortable and easy to find, for every member of the family.": "بدأ QAYEM بفكرة واحدة: أن تكون الملابس المحتشمة جميلة ومريحة وسهلة الوصول لكل أفراد العائلة.",
"From abayas and sets for women, to everyday pieces for men and styles for boys and girls, every piece is chosen with care.": "من العبايات والأطقم للنساء، إلى القطع اليومية للرجال وأزياء الأولاد والبنات، كل قطعة نختارها بعناية.",
"Modest by design": "احتشام بتصميم أنيق",
"Elegant cuts that cover with style.": "قصّات راقية تستر بأناقة.",
"Comfort you can feel": "راحة تشعر بها",
"Soft pieces made for everyday wear.": "قطع ناعمة للاستخدام اليومي.",
"For the whole family": "لكل العائلة",
"Women, men, boys and girls, all in one place.": "نساء ورجال وأولاد وبنات، كل شيء في مكان واحد.",
"Start shopping": "ابدأ التسوق",
"More": "المزيد",
"Less": "أقل",
"Sort by": "ترتيب حسب",
"Thobes": "ثياب",
"Search products...": "ابحث عن المنتجات...",
"Welcome back to QAYEM.": "مرحباً بعودتك إلى QAYEM.",
"Email": "البريد الإلكتروني",
"Password": "كلمة المرور",
"Your password": "كلمة المرور",
"Log in": "دخول",
"Don't have an account?": "ليس لديك حساب؟",
"Sign up": "إنشاء حساب",
"Create your QAYEM account.": "أنشئ حسابك في QAYEM.",
"Full name": "الاسم الكامل",
"Your full name": "اسمك الكامل",
"Phone": "رقم الهاتف",
"Your phone number": "رقم هاتفك",
"At least 6 characters": "6 أحرف على الأقل",
"Confirm password": "تأكيد كلمة المرور",
"Repeat your password": "أعد كتابة كلمة المرور",
"Create account": "إنشاء الحساب",
"Already have an account?": "لديك حساب بالفعل؟",
"Please fill in all fields.": "من فضلك املأ كل الحقول.",
"Contact us": "تواصل معنا",
"We'd love to hear from you.": "يسعدنا سماع رأيك.",
"Write to us": "راسلنا",
"Chat with us": "تحدث معنا",
"Call us": "اتصل بنا",
"Follow us": "تابعنا",
"Send us a message": "أرسل لنا رسالة",
"Message": "الرسالة",
"Write your message here...": "اكتب رسالتك هنا...",
"Send on WhatsApp": "أرسل عبر واتساب",
"Your message will open in WhatsApp.": "ستفتح رسالتك في واتساب.",
"Please write your name and message.": "من فضلك اكتب اسمك ورسالتك.",
"Please enter a valid email.": "من فضلك أدخل بريداً إلكترونياً صحيحاً.",
"Password must be at least 6 characters.": "كلمة المرور يجب أن تكون 6 أحرف على الأقل.",
"Passwords do not match.": "كلمتا المرور غير متطابقتين.",
"About Us": "من نحن",
"Show password": "إظهار كلمة المرور",
"Close": "إغلاق",
"T-shirts": "تيشيرتات",
"Your Bag": "حقيبتك",
"Order summary": "ملخص الطلب",
"Subtotal": "المجموع الفرعي",
"Total": "الإجمالي",
  "My orders": "طلباتي",
  "Track your orders and see your purchase history.": "تابع طلباتك واطّلع على سجل مشترياتك.",
  "All": "الكل",
  "In progress": "قيد التنفيذ",
  "Delivered": "تم التوصيل",
  "Cancelled": "ملغي",
  "Pending": "قيد المراجعة",
  "Confirmed": "تم التأكيد",
  "Shipped": "تم الشحن",
  "Order": "طلب",
  "Total": "الإجمالي",
  "EGP": "ج.م",
  "No orders yet": "لا توجد طلبات بعد",
  "When you place an order, it will appear here.": "عندما تطلب، سيظهر طلبك هنا.",
  "Start shopping": "ابدأ التسوق",
"Shipping is calculated at checkout.": "يتم احتساب الشحن عند إتمام الطلب.",
"Checkout": "إتمام الشراء",
"Continue shopping": "متابعة التسوق",
"Clear bag": "إفراغ الحقيبة",
"Settings": "الإعدادات",
"My orders": "طلباتي",
"My bag": "حقيبتي",
"Log out": "تسجيل الخروج",
"Change photo": "تغيير الصورة",
"Remove photo": "حذف الصورة",
"Your bag is empty": "حقيبتك فارغة",
"Add something you love and it will wait for you here.": "أضف ما يعجبك وسيكون بانتظارك هنا.",
"Remove": "حذف",
"Decrease": "تقليل",
"Increase": "زيادة",
"Jalabiyas": "جلابيب",
"Coats": "معاطف",
"Last updated: 27 November 2026": "آخر تحديث: 27 نوفمبر 2026",
"Hoodies": "هوديز",
"Sweaters": "كنزات",
"Caps": "كابات",
"Sneakers & Sandals": "أحذية رياضية وصنادل",
"Bags": "حقائب",
"Ihram garments": "ملابس الإحرام",
"OR": "أو",
"No results found": "لا توجد نتائج",
"Shirts": "قمصان",
"Pants": "بناطيل",
"Featured": "المميزة",
"Price: low to high": "السعر: من الأقل إلى الأعلى",
"Price: high to low": "السعر: من الأعلى إلى الأقل",
"products": "منتجات",
"Add to cart": "أضف إلى السلة",
"Your Favorites": "مفضلاتك",
"Save the pieces you love and come back to them anytime.": "احفظ القطع التي تحبها وارجع إليها في أي وقت.",
"items": "قطعة",
"Add all to cart": "أضف الكل إلى السلة",
"Added to cart": "تمت الإضافة إلى السلة",
"Clear all": "مسح الكل",
"Your favorites list is empty": "قائمة المفضلة فارغة",
"Tap the heart on any product to save it here.": "اضغط على القلب في أي منتج لحفظه هنا.",
"Add to favorites": "أضف إلى المفضلة",
"Search": "بحث",
"Login": "تسجيل الدخول",
"Favorites": "المفضلة",
  "Enter your email and we will send you a code.": "أدخل بريدك الإلكتروني وسنرسل لك رمزاً.",
  "Send code": "إرسال الرمز",
  "Check your email": "تحقق من بريدك الإلكتروني",
  "We sent a code to": "أرسلنا رمزاً إلى",
  "Code": "الرمز",
  "Code from your email": "الرمز من بريدك الإلكتروني",
  "New password": "كلمة المرور الجديدة",
  "Confirm new password": "تأكيد كلمة المرور الجديدة",
  "Change password": "تغيير كلمة المرور",
  "Back to login": "العودة إلى تسجيل الدخول",
  "Password changed! Redirecting to login...": "تم تغيير كلمة المرور! جارٍ التحويل إلى تسجيل الدخول...",
"Cart": "السلة",
"Open menu": "افتح القائمة",
"Telegram": "تيليجرام",
"Instagram": "إنستغرام",
"WhatsApp": "واتساب",
"Facebook": "فيسبوك",
"TikTok": "تيك توك",
"© 2026 QAYEM. All rights reserved.": "© 2026 QAYEM. جميع الحقوق محفوظة.",
"More": "المزيد",
"Less": "أقل",
"Khimars": "خمارات",
"Niqabs": "نقابات",
"Modest Essentials": "أساسيات محتشمة",
"Search": "بحث",
"Favorites": "المفضلة",
"Open menu": "افتح القائمة",
"Telegram": "تيليجرام",
"Instagram": "إنستغرام",
"WhatsApp": "واتساب",
"Facebook": "فيسبوك",
"TikTok": "تيك توك"
};

let currentLang = localStorage.getItem("lang") || "en";

function t(text) {
  return currentLang === "ar" && translations[text] ? translations[text] : text;
}

function translatePage() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (node.originalText === undefined) {
      const trimmed = node.textContent.trim();
      if (!translations[trimmed]) continue;
      node.originalText = trimmed;
      node.lead = node.textContent.match(/^\s*/)[0];
      node.trail = node.textContent.match(/\s*$/)[0];
    }
    node.textContent = (node.lead || "") + t(node.originalText) + (node.trail || "");
  }

  document.querySelectorAll("[placeholder]").forEach(el => {
    if (el.dataset.en === undefined) el.dataset.en = el.getAttribute("placeholder");
    el.setAttribute("placeholder", t(el.dataset.en));
  });

  document.querySelectorAll("[aria-label]").forEach(el => {
    if (el.dataset.enLabel === undefined) el.dataset.enLabel = el.getAttribute("aria-label");
    el.setAttribute("aria-label", t(el.dataset.enLabel));
  });
}

function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem("lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";

  const code = document.getElementById("langCode");
  if (code) code.textContent = lang === "ar" ? "AR" : "EN";

  translatePage();
    document.dispatchEvent(new Event("products-ready"));
}

const langBtn = document.getElementById("langBtn");
const langMenu = document.getElementById("langMenu");

if (langBtn && langMenu) {
  langBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const open = langMenu.classList.toggle("open");
    langBtn.setAttribute("aria-expanded", open);
  });

  langMenu.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-lang]");
    if (!btn) return;
    setLanguage(btn.dataset.lang);
    langMenu.classList.remove("open");
    langBtn.setAttribute("aria-expanded", "false");
  });

  document.addEventListener("click", () => langMenu.classList.remove("open"));
}

setLanguage(currentLang);

/* ===== SEARCH ===== */
(function () {
  const btn = document.getElementById("searchBtn");
  if (!btn) return;

  const box = document.createElement("div");
  box.className = "search-box";
  box.innerHTML =
    '<div class="search-inner">' +
    '<input type="text" id="searchInput" placeholder="Search products..." autocomplete="off">' +
    '<button type="button" id="searchClose" aria-label="Close">&times;</button>' +
    '</div>' +
    '<div class="search-results" id="searchResults"></div>';
  document.querySelector(".site-header").appendChild(box);

  const input = document.getElementById("searchInput");
  const results = document.getElementById("searchResults");

  function openSearch() {
    box.classList.add("open");
    input.focus();
    translatePage();
  }
  function closeSearch() {
    box.classList.remove("open");
    input.value = "";
    results.innerHTML = "";
  }

  btn.addEventListener("click", function (e) {
    e.preventDefault();
    box.classList.contains("open") ? closeSearch() : openSearch();
  });
  document.getElementById("searchClose").addEventListener("click", closeSearch);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeSearch();
  });

  input.addEventListener("input", function () {
    const q = input.value.trim().toLowerCase();
    if (!q) { results.innerHTML = ""; return; }

    const found = products.filter(function (p) {
      return (p.name || "").toLowerCase().includes(q) ||
             (p.nameAr || "").includes(q) ||
             (p.sub || "").toLowerCase().includes(q);
    });

    if (!found.length) {
      results.innerHTML = '<p class="search-empty">' + t("No results found") + '</p>';
      return;
    }

    results.innerHTML = found.slice(0, 8).map(function (p) {
      return '<a class="search-item" href="product.html?id=' + p.id + '">' +
        '<img src="' + (p.image || "") + '" alt="" onerror="this.remove()">' +
        '<span>' + (p.name || "") + '</span>' +
        '<b>' + (p.price || "") + '</b></a>';
    }).join("");
  });
})();


/* ===== LOGIN / SIGN UP FORM ===== */
(function () {
  const form = document.getElementById("authForm");
  if (!form) return;

  const card = form.closest(".auth-card");
  const errorBox = document.getElementById("authError");
  const submitBtn = form.querySelector(".auth-btn");
  const isSignup = form.dataset.type === "signup";
  const val = id => (document.getElementById(id)?.value || "").trim();

  // show / hide password
  form.addEventListener("click", function (e) {
    const eye = e.target.closest(".toggle-pass");
    if (!eye) return;
    const input = eye.parentElement.querySelector("input");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    eye.classList.toggle("on", show);
  });

  // password strength (sign up only)
  const strength = document.getElementById("strength");
  const strengthText = document.getElementById("strengthText");
  const strengthNames = ["", "Weak", "Fair", "Good", "Strong"];

  function updateStrength() {
    if (!strength) return;
    const p = document.getElementById("password").value;
    let score = 0;
    if (p.length >= 6) score++;
    if (p.length >= 10) score++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
    if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) score++;
    if (!p) score = 0;
    strength.dataset.level = score;
    strengthText.textContent = score ? t(strengthNames[score]) : "";
  }

  if (strength) document.getElementById("password").addEventListener("input", updateStrength);

  // show an error + shake the card
  function fail(message, input) {
    errorBox.classList.remove("info");
    errorBox.textContent = t(message);
    if (input) { input.classList.add("invalid"); input.focus(); }
    card.classList.remove("shake");
    void card.offsetWidth;
    card.classList.add("shake");
  }

  form.addEventListener("input", function (e) {
    e.target.classList.remove("invalid");
    errorBox.textContent = "";
  });

  // submit
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    errorBox.textContent = "";
    const el = id => document.getElementById(id);

    if (isSignup && !val("fullName")) return fail("Please fill in all fields.", el("fullName"));
    if (!val("email")) return fail("Please fill in all fields.", el("email"));
    if (!/^\S+@\S+\.\S+$/.test(val("email"))) return fail("Please enter a valid email.", el("email"));
    if (isSignup && val("phone").replace(/\D/g, "").length < 10) return fail("Please enter a valid phone number.", el("phone"));
    if (!val("password")) return fail("Please fill in all fields.", el("password"));
    if (isSignup && val("password").length < 6) return fail("Password must be at least 6 characters.", el("password"));
    if (isSignup && val("password") !== val("password2")) return fail("Passwords do not match.", el("password2"));
    if (isSignup && !el("terms").checked) return fail("Please accept the terms to continue.");

        submitBtn.classList.add("loading");
    (async () => {
      let res;
      if (isSignup) {
        res = await db.auth.signUp({
          email: val("email"),
          password: val("password"),
          options: { data: { full_name: val("fullName"), phone: val("phone") } }
        });
      } else {
        res = await db.auth.signInWithPassword({ email: val("email"), password: val("password") });
      }
      submitBtn.classList.remove("loading");
      if (res.error) return fail(res.error.message);
      if (!res.data.session) {
        errorBox.classList.add("info");
        errorBox.textContent = "Check your email to confirm your account.";
        return;
      }
      const u = res.data.user;
      const prof = await db.from("profiles").select("full_name, avatar_url").eq("id", u.id).maybeSingle();
      const p = prof.data || {};
      localStorage.setItem("user", JSON.stringify({
        name: p.full_name || (u.user_metadata && u.user_metadata.full_name) || u.email.split("@")[0],
        email: u.email,
        photo: p.avatar_url || ""
      }));
      window.location.href = "index.html";
    })();
  });

  // finish a Google / Facebook login: save the user and go to the shop
  async function finishLogin(u) {
    const prof = await db.from("profiles").select("full_name, avatar_url").eq("id", u.id).maybeSingle();
    const p = prof.data || {};
    const m = u.user_metadata || {};
    const photo = p.avatar_url || m.avatar_url || m.picture || "";
    if (!p.avatar_url && photo) await db.from("profiles").update({ avatar_url: photo }).eq("id", u.id);
    localStorage.setItem("user", JSON.stringify({
      name: p.full_name || m.full_name || m.name || u.email.split("@")[0],
      email: u.email,
      photo: photo
    }));
    window.location.href = "index.html";
  }

  // Google / Facebook buttons
  document.querySelectorAll(".social-btn").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      if (!db) return;
      if (window.location.protocol === "file:") {
        errorBox.classList.add("info");
        errorBox.textContent = "Open the site with Live Server or from your domain to use Google or Facebook.";
        return;
      }
      const info = (btn.className + " " + btn.textContent + " " + (btn.getAttribute("aria-label") || "")).toLowerCase();
      const provider = info.includes("facebook") ? "facebook" : "google";
      const back = window.location.origin + window.location.pathname.replace(/[^/]*$/, "login.html");
      const res = await db.auth.signInWithOAuth({ provider: provider, options: { redirectTo: back } });
      if (res.error) fail(res.error.message);
    });
  });

  // coming back from Google / Facebook: we already have a session
  (async function () {
    if (!db) return;
    const s = await db.auth.getSession();
    if (s.data.session) finishLogin(s.data.session.user);
  })();

  // page title + dynamic texts follow the language
  function setAuthTitle() {
    document.title = t(isSignup ? "Sign up" : "Login") + " | QAYEM";
  }
  setAuthTitle();

  new MutationObserver(function () {
    setAuthTitle();
    updateStrength();
    errorBox.textContent = "";
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();

/* ===== FAVORITES ===== */
function getFavs() {
  try { return JSON.parse(localStorage.getItem("favorites")) || []; }
  catch (e) { return []; }
}
function saveFavs(list) { localStorage.setItem("favorites", JSON.stringify(list)); }
function isFav(id) { return getFavs().includes(id); }

// number badge on the header heart
function updateFavBadge() {
  const link = document.getElementById("favLink");
  if (!link) return;
  let badge = link.querySelector(".fav-badge");
  if (!badge) {
    badge = document.createElement("span");
    badge.className = "fav-badge";
    link.appendChild(badge);
  }
  const n = getFavs().length;
  badge.textContent = n;
  badge.hidden = n === 0;
}
updateFavBadge();

// click on any heart (works on every page)
document.addEventListener("click", function (e) {
  const btn = e.target.closest(".fav-btn");
  if (!btn) return;
  e.preventDefault();

  const id = Number(btn.dataset.id);
  let favs = getFavs();
  const on = !favs.includes(id);
  favs = on ? favs.concat(id) : favs.filter(x => x !== id);
  saveFavs(favs);

  btn.classList.toggle("active", on);
  btn.setAttribute("aria-pressed", on);
  updateFavBadge();

  // on the favorites page, remove the card with an animation
  if (!on && window.renderFavorites) {
    const card = btn.closest(".product-card");
    if (card) card.classList.add("removing");
    setTimeout(window.renderFavorites, 350);
  }
});

// favorites page
(function () {
  const grid = document.getElementById("favGrid");
  if (!grid) return;

  const empty = document.getElementById("favEmpty");
  const bar = document.getElementById("favBar");
  const number = document.getElementById("favNumber");

  function render() {
    const favs = getFavs();
    const list = products.filter(p => favs.includes(Number(p.id)));
    grid.innerHTML = list.map(productCard).join("");
    number.textContent = list.length;
    empty.hidden = list.length > 0;
    bar.hidden = list.length === 0;
    translatePage();
  }
  window.renderFavorites = render;

  grid.addEventListener("click", function (e) {
    const btn = e.target.closest(".add-btn");
    if (btn) addFromCard(btn.dataset.id);
  });

  document.getElementById("addAllBtn").addEventListener("click", function () {
    const favs = getFavs();
    products.filter(p => favs.includes(Number(p.id)) && !needsOptions(p)).forEach(p => addToCart(Number(p.id)));
    const btn = this;
    btn.textContent = t("Added to cart");
    setTimeout(() => { btn.textContent = t("Add all to cart"); }, 1500);
  });

  document.getElementById("clearAllBtn").addEventListener("click", function () {
    saveFavs([]);
    updateFavBadge();
    render();
  });

    document.addEventListener("products-ready", render);
})();

/* ===== BAG PAGE ===== */
(function () {
  const list = document.getElementById("bagList");
  if (!list) return;

  const layout = document.getElementById("bagLayout");
  const empty = document.getElementById("bagEmpty");
  const number = document.getElementById("bagNumber");
  const subEl = document.getElementById("sumSub");
  const totalEl = document.getElementById("sumTotal");

  const money = n => Number(n.toFixed(2)).toLocaleString("en-US") + " " + t("EGP");

  // how many are in stock for the chosen size
  function stockOf(p, size, color) {
    const cc = p.colors.find(x => x.name === color);
    if (colorStockObj(cc)) return Number(colorStockObj(cc)[size || ""] || 0);
    if (!size || !p.sizes.length) return 99;
    const x = p.sizes.find(s => s.size === size);
    return x ? Number(x.stock) : 0;
  }

  function render() {
    const rows = getCart()
      .map((item, i) => ({ item: item, i: i, p: products.find(p => Number(p.id) === Number(item.id)) }))
      .filter(r => r.p);

    list.innerHTML = rows.map(function (r) {
      const p = r.p, qty = r.item.qty;
      const ar = currentLang === "ar";
      const name = escHtml((ar && p.nameAr) || p.name);
      const col = p.colors.find(c => c.name === r.item.color);
      const img = (col && Array.isArray(col.images) && col.images[0]) || p.image;
      const pic = img ? `<img src="${escHtml(img)}" alt="${name}" onerror="this.remove()">` : "";
      const opts = [
        r.item.size ? t("Size") + ": " + t(r.item.size) : "",
        r.item.color ? t("Color") + ": " + r.item.color : ""
      ].filter(Boolean).map(escHtml).join(" · ");
      const max = stockOf(p, r.item.size, r.item.color);
      return `
        <article class="bag-item" data-i="${r.i}">
          <div class="bag-img">${pic}</div>
          <div class="bag-info">
            <h3>${name}</h3>
            ${opts ? `<small class="bag-opts">${opts}</small>` : ""}
            <span class="bag-price">${money(Number(p.price))}</span>
            <div class="qty">
              <button type="button" data-act="minus" aria-label="Decrease" ${qty <= 1 ? "disabled" : ""}>&minus;</button>
              <span>${qty}</span>
              <button type="button" data-act="plus" aria-label="Increase" ${qty >= max ? "disabled" : ""}>+</button>
            </div>
          </div>
          <div class="bag-line">
            <b>${money(Number(p.price) * qty)}</b>
            <button type="button" class="bag-remove" data-act="remove" aria-label="Remove">
              <svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
            </button>
          </div>
        </article>`;
    }).join("");

    const count = rows.reduce((sum, r) => sum + r.item.qty, 0);
    const total = rows.reduce((sum, r) => sum + r.item.qty * Number(r.p.price), 0);

    number.textContent = count;
    subEl.textContent = money(total);
    totalEl.textContent = money(total);
    layout.hidden = rows.length === 0;
    empty.hidden = rows.length > 0;

    updateCartCount();
    translatePage();
  }

  list.addEventListener("click", function (e) {
    const btn = e.target.closest("[data-act]");
    if (!btn || btn.disabled) return;
    const idx = Number(btn.closest(".bag-item").dataset.i);
    let cart = getCart();
    const item = cart[idx];
    if (!item) return;

    if (btn.dataset.act === "plus") item.qty += 1;
    if (btn.dataset.act === "minus" && item.qty > 1) item.qty -= 1;
    if (btn.dataset.act === "remove") cart.splice(idx, 1);

    saveCart(cart);
    render();
  });

  document.getElementById("clearBagBtn").addEventListener("click", function () {
    saveCart([]);
    render();
  });

  document.getElementById("checkoutBtn").addEventListener("click", function () {
    if (!getCart().length) return;
    window.location.href = "payment.html";
  });

  document.addEventListener("products-ready", render);
})();

/* ===== CONTACT FORM ===== */
(function () {
  const form = document.getElementById("contactForm");
  if (!form) return;

  const errorBox = document.getElementById("contactError");
  const WHATSAPP_NUMBER = "201012185500";

  form.addEventListener("input", function (e) {
    e.target.classList.remove("invalid");
    errorBox.textContent = "";
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    const name = document.getElementById("cName");
    const message = document.getElementById("cMessage");

    if (!name.value.trim() || !message.value.trim()) {
      errorBox.textContent = t("Please write your name and message.");
      (name.value.trim() ? message : name).classList.add("invalid");
      return;
    }

    const text = "Name: " + name.value.trim() + "\n" + message.value.trim();
    window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text), "_blank");
    form.reset();
  });
})();

/* ===== USER MENU (shows after login) ===== */
function getUser() {
  try { return JSON.parse(localStorage.getItem("user")); }
  catch (e) { return null; }
}

// crop to a square + shrink the photo so it is small enough to save
function resizePhoto(file, size, done) {
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const side = Math.min(img.width, img.height);
      canvas.getContext("2d").drawImage(
        img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size
      );
      done(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// photo editor: move + zoom the photo inside a circle, then save
function openPhotoEditor(file, done) {
  const S = 280;   // size of the editor box
  const V = 230;   // size of the circle
  const url = URL.createObjectURL(file);
  const img = new Image();

  img.onload = function () {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const base = Math.max(V / iw, V / ih);   // smallest size that still fills the circle
    let zoom = 1, x = 0, y = 0;              // x, y = how far the photo is moved

    const modal = document.createElement("div");
    modal.className = "crop-modal";
    modal.innerHTML =
      '<div class="crop-card" role="dialog" aria-modal="true">' +
        '<h3>Adjust your photo</h3>' +
        '<p>Drag the photo to move it.</p>' +
        '<div class="crop-stage"><img alt="" draggable="false"></div>' +
        '<div class="crop-zoom"><span>&minus;</span><input type="range" min="1" max="3" step="0.01" value="1" aria-label="Zoom"><span>+</span></div>' +
        '<div class="crop-actions">' +
          '<button type="button" class="crop-cancel">Cancel</button>' +
          '<button type="button" class="crop-save">Save</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    const stage = modal.querySelector(".crop-stage");
    const pic = modal.querySelector(".crop-stage img");
    const slider = modal.querySelector(".crop-zoom input");
    pic.src = url;

    function draw() {
      const scale = base * zoom, w = iw * scale / 2, h = ih * scale / 2;
      const mx = Math.max(0, w - V / 2), my = Math.max(0, h - V / 2);
      x = Math.min(mx, Math.max(-mx, x));
      y = Math.min(my, Math.max(-my, y));
      pic.style.width = iw * scale + "px";
      pic.style.height = ih * scale + "px";
      pic.style.left = (S / 2 + x - w) + "px";
      pic.style.top = (S / 2 + y - h) + "px";
    }
    draw();

    // drag to move
    let drag = null;
    stage.addEventListener("pointerdown", function (e) {
      drag = { px: e.clientX, py: e.clientY, x: x, y: y };
      stage.setPointerCapture(e.pointerId);
      stage.classList.add("grab");
    });
    stage.addEventListener("pointermove", function (e) {
      if (!drag) return;
      x = drag.x + e.clientX - drag.px;
      y = drag.y + e.clientY - drag.py;
      draw();
    });
    function endDrag() { drag = null; stage.classList.remove("grab"); }
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);

    // zoom: slider + mouse wheel
    slider.addEventListener("input", function () { zoom = Number(slider.value); draw(); });
    stage.addEventListener("wheel", function (e) {
      e.preventDefault();
      zoom = Math.min(3, Math.max(1, zoom - e.deltaY * 0.002));
      slider.value = zoom;
      draw();
    }, { passive: false });

    function close() {
      document.removeEventListener("keydown", onKey);
      modal.remove();
      URL.revokeObjectURL(url);
    }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);

    modal.querySelector(".crop-cancel").addEventListener("click", close);
    modal.addEventListener("click", function (e) { if (e.target === modal) close(); });

    // save: cut out exactly what is inside the circle
    modal.querySelector(".crop-save").addEventListener("click", function () {
      const scale = base * zoom, w = iw * scale / 2, h = ih * scale / 2;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 240;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#F5F1E8";
      ctx.fillRect(0, 0, 240, 240);
      ctx.drawImage(img, (w - x - V / 2) / scale, (h - y - V / 2) / scale, V / scale, V / scale, 0, 0, 240, 240);
      done(canvas.toDataURL("image/jpeg", 0.85));
      close();
    });

    translatePage();
  };

  img.src = url;
}
(function () {
  const link = document.querySelector('.header-actions a[href="login.html"]');
  const user = getUser();
  if (!link || !user) return;

  const wrap = document.createElement("div");
  wrap.className = "user-menu";
  wrap.innerHTML =
    '<button type="button" class="user-btn" id="userBtn" aria-haspopup="true" aria-expanded="false" aria-label="Account"></button>' +
    '<div class="user-dropdown" id="userDropdown">' +
      '<div class="user-head">' +
        '<label class="user-photo" aria-label="Change photo">' +
          '<span class="user-photo-img" id="bigAvatar"></span>' +
          '<i class="user-photo-cam"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></i>' +
          '<input type="file" id="photoInput" accept="image/*" hidden>' +
        '</label>' +
        '<div class="user-who">' +
          '<b class="user-name"></b>' +
          '<small class="user-email"></small>' +
          '<button type="button" class="user-remove" id="removePhoto" hidden>Remove photo</button>' +
        '</div>' +
      '</div>' +
      '<a href="settings.html"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg><span>Settings</span></a>' +
      '<a href="orders.html"><svg viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4-9-4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/></svg><span>My orders</span></a>' +
      '<button type="button" id="logoutBtn"><svg viewBox="0 0 24 24"><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/></svg><span>Log out</span></button>' +
    '</div>';

  // name and email are set safely (not as HTML)
  wrap.querySelector(".user-name").textContent = user.name || "";
  wrap.querySelector(".user-email").textContent = user.email || "";

  const btn = wrap.querySelector("#userBtn");
  const big = wrap.querySelector("#bigAvatar");
  const removeBtn = wrap.querySelector("#removePhoto");

  // draws the photo (or the initials) in the header and in the menu
  function drawAvatars() {
    const initials = (user.name || user.email || "?").trim().split(/\s+/).slice(0, 2)
      .map(w => w[0]).join("").toUpperCase();
    [btn, big].forEach(function (box) {
      box.textContent = "";
      if (user.photo) {
        const img = document.createElement("img");
        img.src = user.photo;
        img.alt = "";
        box.appendChild(img);
      } else {
        const span = document.createElement("span");
        span.textContent = initials;
        box.appendChild(span);
      }
    });
    removeBtn.hidden = !user.photo;
  }
  drawAvatars();

  link.replaceWith(wrap);
    // show "Admin panel" in the menu only for admins
  (async function () {
    if (!db) return;
    const s = await db.auth.getSession();
    if (!s.data.session) return;
    const r = await db.from("profiles").select("role").eq("id", s.data.session.user.id).single();
    if (r.error || !r.data || (r.data.role !== "admin" && r.data.role !== "owner")) return;

    const a = document.createElement("a");
    a.href = "admin.html";
    a.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg><span>Admin panel</span>';
    wrap.querySelector("#userDropdown").insertBefore(a, wrap.querySelector("#logoutBtn"));
    translatePage();
  })();

    // choose a photo
  wrap.querySelector("#photoInput").addEventListener("change", function () {
    const file = this.files[0];
    this.value = "";
    if (!file || !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) return;
    openPhotoEditor(file, async function (dataUrl) {
      user.photo = dataUrl;                       // show it right away
      localStorage.setItem("user", JSON.stringify(user));
      drawAvatars();
      if (!db) return;
      const s = await db.auth.getSession();
      if (!s.data.session) return;
      const uid = s.data.session.user.id;
      const blob = await (await fetch(dataUrl)).blob();
      const up = await db.storage.from("avatars").upload(uid + "/avatar.jpg", blob, { upsert: true, contentType: "image/jpeg" });
      if (up.error) return;
      const url = db.storage.from("avatars").getPublicUrl(uid + "/avatar.jpg").data.publicUrl + "?v=" + Date.now();
      await db.from("profiles").update({ avatar_url: url }).eq("id", uid);
      user.photo = url;
      localStorage.setItem("user", JSON.stringify(user));
    });
  });

  // remove the photo
  removeBtn.addEventListener("click", async function () {
    user.photo = "";
    localStorage.setItem("user", JSON.stringify(user));
    drawAvatars();
    if (!db) return;
    const s = await db.auth.getSession();
    if (!s.data.session) return;
    const uid = s.data.session.user.id;
    await db.storage.from("avatars").remove([uid + "/avatar.jpg"]);
    await db.from("profiles").update({ avatar_url: null }).eq("id", uid);
  });

  // open / close the menu
  const dropdown = wrap.querySelector("#userDropdown");
  btn.addEventListener("click", function (e) {
    e.stopPropagation();
    const open = dropdown.classList.toggle("open");
    btn.setAttribute("aria-expanded", open);
  });
  dropdown.addEventListener("click", e => e.stopPropagation());
  document.addEventListener("click", function () {
    dropdown.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") dropdown.classList.remove("open");
  });

  // log out
  wrap.querySelector("#logoutBtn").addEventListener("click", async function () {
    try { if (db) await db.auth.signOut(); } catch (e) {}
    // also clear the saved Supabase session (some pages do not load Supabase)
    Object.keys(localStorage).filter(k => k.startsWith("sb-")).forEach(k => localStorage.removeItem(k));
    localStorage.removeItem("user");
    window.location.href = "index.html";
  });

  translatePage();
})();






/* ===== FORGOT PASSWORD ===== */
(function () {
  const card = document.getElementById("forgotCard");
  if (!card || !db) return;

  const $ = id => document.getElementById(id);
  const step1 = $("fStep1"), step2 = $("fStep2");
  let email = "";

  function say(el, msg, info) {
    el.classList.toggle("info", !!info);
    el.textContent = msg ? t(msg) : "";
  }

  // show / hide password
  card.addEventListener("click", function (e) {
    const eye = e.target.closest(".toggle-pass");
    if (!eye) return;
    const input = eye.parentElement.querySelector("input");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    eye.classList.toggle("on", show);
  });

  // step 1: send the code
  $("fForm1").addEventListener("submit", async function (e) {
    e.preventDefault();
    const err = $("fError1"), btn = this.querySelector(".auth-btn");
    say(err, "");
    email = $("fEmail").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return say(err, "Please enter a valid email.");

    btn.classList.add("loading");
    const { error } = await db.auth.resetPasswordForEmail(email);
    btn.classList.remove("loading");
    if (error) return say(err, error.message);

    $("fSentTo").textContent = email;
    step1.hidden = true;
    step2.hidden = false;
    translatePage();
  });

  // step 2: check the code + save the new password
  $("fForm2").addEventListener("submit", async function (e) {
    e.preventDefault();
    const err = $("fError2"), btn = this.querySelector(".auth-btn");
    say(err, "");
    const code = $("fCode").value.trim(), p1 = $("fNew").value, p2 = $("fNew2").value;

    if (!code || !p1 || !p2) return say(err, "Please fill in all fields.");
    if (p1.length < 6) return say(err, "Password must be at least 6 characters.");
    if (p1 !== p2) return say(err, "Passwords do not match.");

    btn.classList.add("loading");
    const v = await db.auth.verifyOtp({ email: email, token: code, type: "recovery" });
    if (v.error) { btn.classList.remove("loading"); return say(err, v.error.message); }

    const u = await db.auth.updateUser({ password: p1 });
    if (u.error) { btn.classList.remove("loading"); return say(err, u.error.message); }

    await db.auth.signOut();
    localStorage.removeItem("user");
    say(err, "Password changed! Redirecting to login...", true);
    setTimeout(() => { window.location.href = "login.html"; }, 1500);
  });
})();


/* ===== COUNTRIES (shared by Settings and Checkout) ===== */
const QAYEM_GOVS = ["Cairo", "Giza", "Alexandria", "Qalyubia", "Sharqia", "Dakahlia", "Gharbia", "Monufia", "Beheira",
  "Kafr El Sheikh", "Damietta", "Port Said", "Ismailia", "Suez", "North Sinai", "South Sinai", "Faiyum", "Beni Suef",
  "Minya", "Asyut", "Sohag", "Qena", "Luxor", "Aswan", "Red Sea", "New Valley", "Matrouh"];

// [English name, ISO code, phone code]. Egypt first, the rest A to Z.
const QAYEM_COUNTRIES = (function () {
  const raw = "EG:20,SA:966,AE:971,KW:965,QA:974,BH:973,OM:968,JO:962,LB:961,IQ:964,PS:970,SY:963,YE:967,LY:218,SD:249,TN:216,DZ:213,MA:212,MR:222,SO:252,DJ:253,KM:269,TR:90,IR:98,GB:44,IE:353,DE:49,FR:33,IT:39,ES:34,PT:351,NL:31,BE:32,LU:352,CH:41,AT:43,SE:46,NO:47,DK:45,FI:358,IS:354,PL:48,CZ:420,SK:421,HU:36,RO:40,BG:359,GR:30,CY:357,MT:356,HR:385,SI:386,RS:381,BA:387,AL:355,MK:389,ME:382,UA:380,RU:7,BY:375,LT:370,LV:371,EE:372,MD:373,GE:995,AM:374,AZ:994,US:1,CA:1,MX:52,BR:55,AR:54,CL:56,CO:57,PE:51,VE:58,EC:593,UY:598,PY:595,BO:591,CR:506,PA:507,GT:502,CU:53,IN:91,PK:92,BD:880,LK:94,NP:977,AF:93,CN:86,JP:81,KR:82,HK:852,TW:886,SG:65,MY:60,ID:62,TH:66,VN:84,PH:63,KH:855,MM:95,LA:856,BN:673,MN:976,KZ:7,UZ:998,TM:993,KG:996,TJ:992,MV:960,BT:975,AU:61,NZ:64,FJ:679,PG:675,ZA:27,NG:234,KE:254,ET:251,GH:233,TZ:255,UG:256,SN:221,CI:225,CM:237,AO:244,MZ:258,ZM:260,ZW:263,RW:250,NA:264,BW:267,MU:230,MG:261,ML:223,BF:226,NE:227,TD:235,GA:241,CG:242,CD:243,GN:224,SL:232,LR:231,TG:228,BJ:229,MW:265,LS:266,SZ:268,ER:291,SS:211,GM:220,CV:238,GQ:240";
  let en = null;
  try { en = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) {}
  const list = raw.split(",").map(function (x) {
    const p = x.split(":");
    let name = p[0];
    try { name = en.of(p[0]) || p[0]; } catch (e) {}
    return [name, p[0], "+" + p[1]];
  });
  const egypt = list.filter(c => c[1] === "EG");
  const rest = list.filter(c => c[1] !== "EG").sort((a, b) => a[0].localeCompare(b[0]));
  return egypt.concat(rest);
})();

// country name in the language the visitor chose
function countryLabel(c) {
  if (typeof currentLang !== "undefined" && currentLang === "ar") {
    try { return new Intl.DisplayNames(["ar"], { type: "region" }).of(c[1]) || c[0]; } catch (e) {}
  }
  return c[0];
}

/* ===== SETTINGS PAGE ===== */
(function () {
  const nav = document.getElementById("setNav");
  if (!nav) return;

  const $ = id => document.getElementById(id);
  const user = getUser() || {};
  const BUCKET = "avatars";
  let uid = null;
  let prof = {};

  // small pop-up message
  function toast(msg) {
    let wrap = $("toastWrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "toastWrap";
      wrap.className = "toast-wrap";
      wrap.setAttribute("aria-live", "polite");
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = t(msg);
    wrap.appendChild(el);
    setTimeout(function () {
      el.classList.add("out");
      setTimeout(() => el.remove(), 350);
    }, 3200);
  }

  // errors show under the form, success shows as a pop-up
  function say(id, msg, ok) {
    const el = $(id);
    el.classList.remove("info");
    if (ok) { el.textContent = ""; toast(msg); return; }
    el.textContent = msg ? t(msg) : "";
  }

  // left menu: switch sections
  nav.addEventListener("click", function (e) {
    const tab = e.target.closest(".set-tab");
    if (!tab) return;
    nav.querySelectorAll(".set-tab").forEach(b => b.classList.toggle("active", b === tab));
    document.querySelectorAll(".set-panel").forEach(p =>
      p.classList.toggle("active", p.id === "tab-" + tab.dataset.tab));
  });

  // profile completeness ring + checklist
  function updateMeter() {
    const st = {
      name: !!prof.full_name,
      phone: !!prof.phone,
      address: !!(prof.city && prof.address && (prof.governorate || (prof.country && prof.country !== "Egypt"))),
      photo: !!prof.avatar_url
    };
    const keys = Object.keys(st);
    const pct = Math.round(keys.filter(k => st[k]).length / keys.length * 100);
    $("heroPct").textContent = pct + "%";
    const ring = $("heroRing");
    if (ring) ring.style.strokeDashoffset = String(326.7 * (1 - pct / 100));
    document.querySelectorAll("#heroChecks [data-k]").forEach(li => li.classList.toggle("done", !!st[li.dataset.k]));
  }

  // save fields in the profiles table
  async function saveProfile(fields, msgId, btn) {
    btn.classList.add("loading");
    const res = await db.from("profiles").update(fields).eq("id", uid).select();
    btn.classList.remove("loading");
    if (res.error) { say(msgId, res.error.message); return false; }
    if (!res.data || !res.data.length) { say(msgId, "Could not save. Please log in again."); return false; }
    Object.assign(prof, fields);
    updateMeter();
    say(msgId, "Saved successfully.", true);
    return true;
  }

  // ----- photo -----
  function drawAvatars() {
    const initials = (user.name || user.email || "?").trim().split(/\s+/).slice(0, 2)
      .map(w => w[0]).join("").toUpperCase();
    [$("setAvatar"), $("heroAvatar")].forEach(function (box) {
      box.textContent = "";
      if (user.photo) {
        const img = document.createElement("img");
        img.src = user.photo;
        img.alt = "";
        box.appendChild(img);
      } else {
        const span = document.createElement("span");
        span.textContent = initials;
        box.appendChild(span);
      }
    });
    $("setPhotoRemove").hidden = !user.photo;
  }
  drawAvatars();

  $("setPhotoBtn").addEventListener("click", () => $("setPhotoInput").click());

  $("setPhotoInput").addEventListener("change", function () {
    const file = this.files[0];
    this.value = "";
    if (!uid || !file || !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024) return;

    openPhotoEditor(file, async function (dataUrl) {
      const blob = await (await fetch(dataUrl)).blob();
      const path = uid + "/avatar.jpg";
      const up = await db.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (up.error) return say("msgProfile", up.error.message);

      const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
      const ok = await saveProfile({ avatar_url: url }, "msgProfile", $("setPhotoBtn"));
      if (!ok) return;

      user.photo = url;

      user.photo = url;
      localStorage.setItem("user", JSON.stringify(user));
      drawAvatars();
      setTimeout(() => window.location.reload(), 900);   // so the header shows the new photo
    });
  });

  $("setPhotoRemove").addEventListener("click", async function () {
    if (!uid) return;
    await db.storage.from(BUCKET).remove([uid + "/avatar.jpg"]);
    const ok = await saveProfile({ avatar_url: null }, "msgProfile", this);
    if (!ok) return;
    user.photo = "";
    localStorage.setItem("user", JSON.stringify(user));
    drawAvatars();
    setTimeout(() => window.location.reload(), 900);
  });

  // ----- countries, phone code, address preview -----
  const byIso = iso => QAYEM_COUNTRIES.find(c => c[1] === iso);
  const byName = n => QAYEM_COUNTRIES.find(c => c[0] === n);

  function splitPhone(p) {
    p = String(p || "").replace(/[\s()-]/g, "");
    if (p.startsWith("00")) p = "+" + p.slice(2);
    if (p.startsWith("+")) {
      const d = p.slice(1);
      const hit = QAYEM_COUNTRIES.slice().sort((a, b) => b[2].length - a[2].length)
        .find(c => d.startsWith(c[2].slice(1)));
      if (hit) return { dial: hit[1], num: d.slice(hit[2].length - 1) };
    }
    return { dial: "EG", num: p };
  }

  function fillCountries() {
    const cs = $("setCountry"), ds = $("setDial"), gs = $("setGov");
    const keepC = cs.value || "Egypt", keepD = ds.value || "EG", keepG = gs.value;
    cs.innerHTML = QAYEM_COUNTRIES.map(c => '<option value="' + escHtml(c[0]) + '">' + escHtml(countryLabel(c)) + "</option>").join("");
    ds.innerHTML = QAYEM_COUNTRIES.map(c => '<option value="' + c[1] + '">' + c[1] + " " + c[2] + "</option>").join("");
    gs.innerHTML = '<option value="">' + escHtml(t("Select governorate")) + "</option>" +
      QAYEM_GOVS.map(g => '<option value="' + escHtml(g) + '">' + escHtml(t(g)) + "</option>").join("");
    cs.value = keepC; ds.value = keepD; gs.value = keepG;
  }

  function updatePreview() {
    const eg = $("setCountry").value === "Egypt";
    const c = byName($("setCountry").value);
    const parts = [$("setAddress").value.trim(), $("setCity").value.trim(),
      eg ? $("setGov").value : $("setState").value.trim(), $("setPostal").value.trim(), c ? countryLabel(c) : ""].filter(Boolean);
    $("addrPreview").textContent = parts.length > 1 ? parts.join(", ") : "—";
  }

  function toggleRegion() {
    const eg = $("setCountry").value === "Egypt";
    $("setGov").hidden = !eg;
    $("setState").hidden = eg;
    $("setRegionLabel").textContent = t(eg ? "Governorate" : "State / Region");
    updatePreview();
  }

  fillCountries();
  toggleRegion();
  $("setCountry").addEventListener("change", function () {
    // a new country usually means a new phone code (only if the phone box is still empty)
    const c = byName(this.value);
    if (c && !$("setPhone").value.trim()) $("setDial").value = c[1];
    toggleRegion();
  });
  $("formAddress").addEventListener("input", updatePreview);
  $("formAddress").addEventListener("change", updatePreview);
  // when the visitor changes the language, rewrite the country names
  document.addEventListener("products-ready", function () { fillCountries(); toggleRegion(); });

  // ----- personal details -----
  $("formProfile").addEventListener("submit", async function (e) {
    e.preventDefault();
    say("msgProfile", "");
    const name = $("setName").value.trim();
    const raw = $("setPhone").value.trim();
    if (raw.startsWith("+") || raw.startsWith("00")) {          // the customer typed the code themselves
      const sp = splitPhone(raw);
      $("setDial").value = sp.dial;
      $("setPhone").value = sp.num;
    }
    const digits = $("setPhone").value.replace(/\D/g, "").replace(/^0+/, "");
    const phone = digits ? (byIso($("setDial").value) || QAYEM_COUNTRIES[0])[2] + digits : "";
    if (!name) return say("msgProfile", "Please enter your name.");
    if (digits.length < 6) return say("msgProfile", "Please enter a valid phone number.");

    const oldPhone = prof.phone || "";
    const ok = await saveProfile({ full_name: name, phone: phone }, "msgProfile", this.querySelector(".set-btn"));
    if (!ok) return;
    await db.auth.updateUser({ data: { full_name: name, phone: phone } });
    if (oldPhone && oldPhone !== phone) {
      try {
        const r = await db.functions.invoke("phone-changed", { body: { oldPhone: oldPhone, newPhone: phone } });
                let msg = r.data ? JSON.stringify(r.data) : "";
        if (r.error) {
          msg = String(r.error.message);
          try { msg += " | " + (await r.error.context.text()); } catch (x) {}
        }
      } catch (e) { /* the phone-change email is optional */ }
    }
    user.name = name;
    localStorage.setItem("user", JSON.stringify(user));
    setTimeout(() => window.location.reload(), 900);   // so the header shows the new name
  });

  // ----- change email -----
  $("formEmail").addEventListener("submit", async function (e) {
    e.preventDefault();
    say("msgEmail", "");
    const email = $("setEmailNew").value.trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return say("msgEmail", "Please enter a valid email.");

    const btn = this.querySelector(".set-btn");
    btn.classList.add("loading");
    const res = await db.auth.updateUser({ email: email });
    btn.classList.remove("loading");
    if (res.error) return say("msgEmail", res.error.message);

    say("msgEmail", "We sent a confirmation link to your new email. Your login email changes after you confirm it.", true);
    $("setEmailNew").value = "";
  });

  // ----- change password (with strength meter) -----
  const strengthEl = $("setStrength"), strengthTxt = $("setStrengthText");
  const strengthNames = ["", "Weak", "Fair", "Good", "Strong"];
  $("setPass1").addEventListener("input", function () {
    const p = this.value;
    let score = 0;
    if (p.length >= 6) score++;
    if (p.length >= 10) score++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) score++;
    if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) score++;
    if (!p) score = 0;
    strengthEl.dataset.level = score;
    strengthTxt.textContent = score ? t(strengthNames[score]) : "";
  });

  $("formPass").addEventListener("submit", async function (e) {
    e.preventDefault();
    say("msgPass", "");
    const p1 = $("setPass1").value, p2 = $("setPass2").value;
    if (!p1 || !p2) return say("msgPass", "Please fill in all fields.");
    if (p1.length < 6) return say("msgPass", "Password must be at least 6 characters.");
    if (p1 !== p2) return say("msgPass", "Passwords do not match.");

    const btn = this.querySelector(".set-btn");
    btn.classList.add("loading");
    const res = await db.auth.updateUser({ password: p1 });
    btn.classList.remove("loading");
    if (res.error) return say("msgPass", res.error.message);

    say("msgPass", "Saved successfully.", true);
    $("setPass1").value = "";
    $("setPass2").value = "";
    strengthEl.dataset.level = 0;
    strengthTxt.textContent = "";
  });

  // ----- delivery address (any country) -----
  $("formAddress").addEventListener("submit", function (e) {
    e.preventDefault();
    say("msgAddress", "");
    const country = $("setCountry").value, eg = country === "Egypt";
    const region = eg ? $("setGov").value : $("setState").value.trim();
    const city = $("setCity").value.trim(), addr = $("setAddress").value.trim();
    if (!country || !city || !addr) return say("msgAddress", "Please fill in all fields.");
    if (eg && !region) return say("msgAddress", "Please choose your governorate.");
    const c = byName(country);
    saveProfile({
      country: country, country_code: c ? c[1] : "", governorate: region, city: city,
      postal_code: $("setPostal").value.trim(), address: addr, address_notes: $("setNotes").value.trim()
    }, "msgAddress", this.querySelector(".set-btn"));
  });

  // ----- payment method -----
  $("formPay").addEventListener("submit", function (e) {
    e.preventDefault();
    const chosen = document.querySelector('input[name="pay"]:checked');
    saveProfile({ payment_method: chosen ? chosen.value : "card" }, "msgPay", this.querySelector(".set-btn"));
  });

  // ----- notifications -----
  $("formNotify").addEventListener("submit", function (e) {
    e.preventDefault();
    saveProfile({
      notify_orders: $("setNotifyOrders").checked,
      notify_offers: $("setNotifyOffers").checked,
      notify_whatsapp: $("setNotifyWa").checked
    }, "msgNotify", this.querySelector(".set-btn"));
  });

  // ----- language -----
  function markLang() {
    document.querySelectorAll("[data-setlang]").forEach(b =>
      b.classList.toggle("active", b.dataset.setlang === currentLang));
  }
  document.querySelectorAll("[data-setlang]").forEach(b =>
    b.addEventListener("click", function () { setLanguage(b.dataset.setlang); markLang(); }));
  markLang();

  // ----- sessions + data -----
  $("setLogout").addEventListener("click", async function () {
    if (db) await db.auth.signOut();
    localStorage.removeItem("user");
    window.location.href = "index.html";
  });

  $("setLogoutAll").addEventListener("click", async function () {
    if (db) await db.auth.signOut({ scope: "global" });
    localStorage.removeItem("user");
    window.location.href = "index.html";
  });

  $("setExport").addEventListener("click", async function () {
    const s = await db.auth.getSession();
    if (!s.data.session) return;
    const res = await db.from("profiles").select("*").eq("id", uid).maybeSingle();
    const data = {
      account: { id: uid, email: s.data.session.user.email, created_at: s.data.session.user.created_at },
      profile: res.data
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "qayem-my-data.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
    toast("Your data was downloaded.");
  });

  $("setDelete").addEventListener("click", async function () {
    if (!window.confirm(t("Are you sure you want to request account deletion?"))) return;
    const ok = await saveProfile({ delete_requested: true }, "msgDelete", this);
    if (ok) toast("Your request was sent. We will contact you.");
  });

  // ----- load the customer's saved data -----
  (async function init() {
    if (!db) return;
    const s = await db.auth.getSession();
    if (!s.data.session) {
      localStorage.removeItem("user");
      window.location.href = "login.html";
      return;
    }
    const au = s.data.session.user;
    uid = au.id;

    const res = await db.from("profiles").select("*").eq("id", uid).maybeSingle();
            if (res.error) toast(res.error.message);
    prof = res.data || {};

    // keep the header (this browser) in sync with the saved profile (any device)
    const wantPhoto = prof.avatar_url || "";
    const wantName = prof.full_name || user.name || "";
    if (((user.photo || "") !== wantPhoto || (user.name || "") !== wantName) && !sessionStorage.getItem("setSynced")) {
      sessionStorage.setItem("setSynced", "1");
      user.photo = wantPhoto;
      user.name = wantName;
      user.email = user.email || au.email;
      localStorage.setItem("user", JSON.stringify(user));
      window.location.reload();
      return;
    }

    sessionStorage.removeItem("setSynced");
    $("setEmailNow").value = au.email;
    $("heroName").textContent = prof.full_name || au.email.split("@")[0];
    $("heroMail").textContent = au.email;
    $("heroSince").textContent = t("Member since") + " " +
      new Date(au.created_at).toLocaleDateString(currentLang === "ar" ? "ar-EG" : "en-US", { month: "long", year: "numeric" });

    $("setName").value = prof.full_name || "";
    const sp = splitPhone(prof.phone);
    $("setDial").value = sp.dial;
    $("setPhone").value = sp.num;

    const cName = byName(prof.country) ? prof.country : "Egypt";
    $("setCountry").value = cName;
    if (!prof.phone) $("setDial").value = byName(cName)[1];
    toggleRegion();
    if (cName === "Egypt") $("setGov").value = prof.governorate || "";
    else $("setState").value = prof.governorate || "";
    $("setCity").value = prof.city || "";
    $("setPostal").value = prof.postal_code || "";
    $("setAddress").value = prof.address || "";
    $("setNotes").value = prof.address_notes || "";
    updatePreview();

    const pay = document.querySelector('input[name="pay"][value="' + (prof.payment_method || "card") + '"]') ||
      document.querySelector('input[name="pay"]');
    if (pay) pay.checked = true;

    // badges, role, security overview
    const roleName = { owner: "Owner", admin: "Admin" }[prof.role] || "Customer";
    $("heroRole").textContent = t(roleName);
    $("heroAdmin").hidden = !(prof.role === "admin" || prof.role === "owner");
    $("heroVerified").hidden = !au.email_confirmed_at;
    $("secVerified").textContent = au.email_confirmed_at ? t("Verified") : t("Not verified");
    $("secLast").textContent = au.last_sign_in_at
      ? new Date(au.last_sign_in_at).toLocaleString(currentLang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "medium", timeStyle: "short" })
      : "—";

    $("setNotifyOrders").checked = prof.notify_orders !== false;
    $("setNotifyOffers").checked = !!prof.notify_offers;
    $("setNotifyWa").checked = prof.notify_whatsapp !== false;

    drawAvatars();
    updateMeter();
  })();
})();

/* ===== MY ORDERS PAGE ===== */
(function () {
  const list = document.getElementById("ordList");
  if (!list || !db) return;

  const empty = document.getElementById("ordEmpty");
  const steps = ["pending", "confirmed", "shipped", "delivered"];
  const names = { pending: "Pending", confirmed: "Confirmed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };
  let orders = [], filter = "all";

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => Number(n || 0).toLocaleString("en-US") + " " + t("EGP");

  function card(o) {
    const idx = steps.indexOf(o.status);
    const track = o.status === "cancelled" ? "" :
      '<ol class="ord-track">' + steps.map((s, i) =>
        '<li class="' + (i <= idx ? "done" : "") + (i === idx ? " now" : "") + '"><i></i>' + t(names[s]) + "</li>").join("") + "</ol>";

    const items = (o.items || []).map(it =>
      "<li>" + (it.image ? '<img src="' + esc(it.image) + '" alt="" onerror="this.remove()">' : "") +
      "<span>" + esc(it.name) + (it.size ? " · " + esc(it.size) : "") + " × " + esc(it.qty || 1) + "</span>" +
      "<b>" + money((it.price || 0) * (it.qty || 1)) + "</b></li>").join("");

    const date = new Date(o.created_at).toLocaleDateString(currentLang === "ar" ? "ar-EG" : "en-GB",
      { day: "numeric", month: "long", year: "numeric" });
    const place = [o.address, o.city, o.governorate].filter(Boolean).map(esc).join(", ");
    const PAYN = { paymob_link: "Visa / Mastercard", card: "Visa / Mastercard", wallet_online: "Mobile wallet", instapay: "InstaPay", wallet_transfer: "Wallet transfer" };
    const PAYS = { paid: "Paid", awaiting_confirmation: "Awaiting confirmation", unpaid: "Not paid", failed: "Payment failed", rejected: "Payment rejected" };
    const pay = o.payment_method
      ? '<div class="ord-pay"><span>' + t(PAYN[o.payment_method] || o.payment_method) + '</span><i class="pay-st ' + esc(o.payment_status || "unpaid") + '">' + t(PAYS[o.payment_status] || "Not paid") + "</i></div>"
      : "";

    return '<article class="ord-card">' +
      '<div class="ord-top"><div><div class="ord-num">' + t("Order") + " #" + esc(o.order_number) + '</div>' +
      '<div class="ord-date">' + date + '</div></div>' +
      '<span class="ord-badge ' + esc(o.status) + '">' + t(names[o.status] || o.status) + "</span></div>" +
      track +
      '<ul class="ord-items">' + items + "</ul>" + pay +
      '<div class="ord-foot"><div>' + (place ? "<small>" + t("Delivery address") + "</small>" + place : "") + "</div>" +
      '<div class="ord-total"><small>' + t("Total") + "</small><b>" + money(o.total) + "</b></div></div>" +
      "</article>";
  }

  function render() {
    const shown = orders.filter(o =>
      filter === "all" ||
      (filter === "active" && ["pending", "confirmed", "shipped"].includes(o.status)) ||
      o.status === filter);
    list.innerHTML = shown.map(card).join("");
    empty.hidden = shown.length > 0;
    translatePage();
  }

  document.getElementById("ordFilters").addEventListener("click", function (e) {
    const b = e.target.closest("[data-f]");
    if (!b) return;
    filter = b.dataset.f;
    this.querySelectorAll("[data-f]").forEach(x => x.classList.toggle("active", x === b));
    render();
  });

  (async function () {
    const s = await db.auth.getSession();
    if (!s.data.session) { window.location.href = "login.html"; return; }
    const res = await db.from("orders").select("*").order("created_at", { ascending: false });
    if (res.error) { alert("ORDERS ERROR: " + res.error.message); return; }
    orders = (res.data || []).filter(o => !("user_id" in o) || o.user_id === s.data.session.user.id);
    render();
  })();
})();

/* ===== ADMIN: PRODUCT DETAILS (price offers, colors, sizes) ===== */
(function () {
  const form = document.getElementById("pForm");
  if (!form || !db) return;

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const ADULT = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "One size"];
  const KIDS = ["2Y", "4Y", "6Y", "8Y", "10Y", "12Y", "14Y", "One size"];
  let colors = [];   // { name, hex, urls: [saved photos], files: [new photos] }
  let sz = {};       // size -> stock
  let gal = { urls: [], files: [] };   // extra photos

  function shrink(file, max) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0, c.width, c.height);
        qayemWatermark(g, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve(b) : reject(new Error("Could not read the photo")), "image/jpeg", 0.85);
      };
      img.onerror = () => reject(new Error("Could not read the photo"));
      img.src = url;
    });
  }

  // build the new part of the form, just above the Save button
  const box = document.createElement("div");
  box.className = "px-box";
  box.innerHTML =
    '<div class="px-sec"><h4>More photos</h4><p class="px-hint">These show next to the main photo on the product page (up to 8).</p><div class="px-photos" id="pxGallery"></div></div>' +
    '<div class="px-sec"><h4>Price &amp; offers</h4>' +
      '<div class="px-grid">' +
        '<label>Product code (SKU)<input id="pxSku" type="text" placeholder="e.g. QAY-ABY-001"></label>' +
        '<label>Old price (EGP)<input id="pxOld" type="number" min="0" step="0.01" placeholder="Price before the sale"></label>' +
      "</div>" +
      '<p class="px-hint" id="pxSale"></p>' +
      '<label class="px-check"><input id="pxNew" type="checkbox"> Show the <b>New</b> tag</label>' +
    "</div>" +
    '<div class="px-sec"><h4>Colors</h4>' +
      '<div id="pxColors"></div>' +
      '<button type="button" class="set-btn ghost" id="pxAddColor">+ Add color</button>' +
    "</div>" +
    '<div class="px-sec"><h4>Sizes &amp; stock</h4>' +
      '<div class="px-chips" id="pxChips"></div>' +
      '<div class="px-stock" id="pxStock"></div>' +
    "</div>";

  let anchor = $("pSave");
  while (anchor.parentNode !== form) anchor = anchor.parentNode;
  form.insertBefore(box, anchor);
  form.insertBefore($("msgProduct"), anchor);   // errors show right above the Save button

  // sale % shown live
  function updateSale() {
    const price = parseFloat($("pPrice").value), old = parseFloat($("pxOld").value);
    $("pxSale").textContent = (old > 0 && price > 0 && old > price)
      ? "Sale tag will show: -" + Math.round((1 - price / old) * 100) + "%" : "";
  }
  $("pPrice").addEventListener("input", updateSale);
  $("pxOld").addEventListener("input", updateSale);

  // ----- more photos -----
  async function uploadPhoto(file) {
    const blob = await shrink(file, 1100);
    const path = "gallery/" + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random()) + ".jpg";
    const up = await db.storage.from("products").upload(path, blob, { contentType: "image/jpeg" });
    if (up.error) throw up.error;
    return db.storage.from("products").getPublicUrl(path).data.publicUrl;
  }

  function drawGallery() {
    const full = gal.urls.length + gal.files.length >= 8;
    $("pxGallery").innerHTML =
      gal.urls.map((u, j) => '<span class="px-ph"><img src="' + esc(u) + '" alt=""><b data-g-url="' + j + '">&times;</b></span>').join("") +
      gal.files.map((f, j) => '<span class="px-ph"><img src="' + esc(f.preview) + '" alt=""><b data-g-file="' + j + '">&times;</b></span>').join("") +
      (full ? "" : '<label class="px-add">+<input type="file" accept="image/*" multiple hidden id="pxGalInput"></label>');
  }

  $("pxGallery").addEventListener("change", function (e) {
    if (e.target.id !== "pxGalInput") return;
    Array.from(e.target.files).forEach(function (f) {
      if (f.type.startsWith("image/") && f.size <= 10 * 1024 * 1024 && gal.urls.length + gal.files.length < 8) {
        gal.files.push({ file: f, preview: URL.createObjectURL(f) });
      }
    });
    drawGallery();
  });

  $("pxGallery").addEventListener("click", function (e) {
    const u = e.target.closest("[data-g-url]");
    const f = e.target.closest("[data-g-file]");
    if (u) gal.urls.splice(Number(u.dataset.gUrl), 1);
    if (f) { URL.revokeObjectURL(gal.files[Number(f.dataset.gFile)].preview); gal.files.splice(Number(f.dataset.gFile), 1); }
    if (u || f) drawGallery();
  });

  drawGallery();

  // ----- colors -----
  // the sizes picked for this product ("" when it has no sizes): every colour gets one quantity per key
  function stockKeys() {
    const base = $("pCategory").value === "kids" ? KIDS : ADULT;
    const list = base.concat(Object.keys(sz).filter(s => !base.includes(s)));
    const k = list.filter(s => s in sz);
    return k.length ? k : [""];
  }
  function cstockHtml(c) {
    return '<div class="px-cstock"><small>Stock for this color</small>' + stockKeys().map(k =>
      '<label class="px-st"><span>' + esc(k || "Qty") + '</span><input type="number" min="0" step="1" data-cstock="' + esc(k) + '" value="' + ((c.stock && Number(c.stock[k])) || 0) + '"></label>').join("") + "</div>";
  }

  function drawColors() {
    $("pxColors").innerHTML = colors.map((c, i) =>
      '<div class="px-color" data-i="' + i + '">' +
        '<div class="px-color-top">' +
          '<input type="color" data-k="hex" value="' + esc(c.hex) + '">' +
          '<input type="text" data-k="name" placeholder="Color name (e.g. Black)" value="' + esc(c.name) + '">' +
          '<button type="button" class="px-x" data-rm-color="' + i + '" aria-label="Remove color">&times;</button>' +
        "</div>" +
        '<div class="px-photos">' +
          c.urls.map((u, j) => '<span class="px-ph"><img src="' + esc(u) + '" alt=""><b data-rm-url="' + i + ":" + j + '">&times;</b></span>').join("") +
          c.files.map((f, j) => '<span class="px-ph"><img src="' + esc(f.preview) + '" alt=""><b data-rm-file="' + i + ":" + j + '">&times;</b></span>').join("") +
          '<label class="px-add">+<input type="file" accept="image/*" multiple hidden data-add-photo="' + i + '"></label>' +
        "</div>" + cstockHtml(c) +
      "</div>").join("");
  }

  $("pxAddColor").addEventListener("click", function () {
    const st = {};
    stockKeys().forEach(k => { st[k] = 10; });
    colors.push({ name: "", hex: "#173F35", urls: [], files: [], stock: st });
    drawColors();
    drawSizes();
  });

  $("pxColors").addEventListener("input", function (e) {
    const row = e.target.closest(".px-color");
    if (row && e.target.dataset.cstock !== undefined) {
      const cc = colors[row.dataset.i];
      cc.stock = cc.stock || {};
      cc.stock[e.target.dataset.cstock] = Math.max(0, parseInt(e.target.value, 10) || 0);
      return;
    }
    if (row && e.target.dataset.k) colors[row.dataset.i][e.target.dataset.k] = e.target.value;
  });

  $("pxColors").addEventListener("change", function (e) {
    const inp = e.target.closest("[data-add-photo]");
    if (!inp) return;
    const c = colors[inp.dataset.addPhoto];
    Array.from(inp.files).forEach(function (f) {
      if (f.type.startsWith("image/") && f.size <= 10 * 1024 * 1024) c.files.push({ file: f, preview: URL.createObjectURL(f) });
    });
    drawColors();
  });

  $("pxColors").addEventListener("click", function (e) {
    const rc = e.target.closest("[data-rm-color]");
    const ru = e.target.closest("[data-rm-url]");
    const rf = e.target.closest("[data-rm-file]");
    if (rc) colors.splice(Number(rc.dataset.rmColor), 1);
    if (ru) { const a = ru.dataset.rmUrl.split(":"); colors[a[0]].urls.splice(Number(a[1]), 1); }
    if (rf) { const a = rf.dataset.rmFile.split(":"); colors[a[0]].files.splice(Number(a[1]), 1); }
    if (rc || ru || rf) drawColors();
    if (rc) drawSizes();
  });

  // ----- sizes -----
  function drawSizes() {
    const base = $("pCategory").value === "kids" ? KIDS : ADULT;
    const list = base.concat(Object.keys(sz).filter(s => !base.includes(s)));
    $("pxChips").innerHTML = list.map(s =>
      '<button type="button" class="px-chip' + (s in sz ? " on" : "") + '" data-size="' + esc(s) + '">' + esc(s) + "</button>").join("");
    const keys = list.filter(s => s in sz);
    $("pxStock").innerHTML = colors.length
      ? '<p class="px-hint">With colors, the stock is set inside each color above (one quantity per size).</p>'
      : keys.length
      ? keys.map(s => '<label class="px-st"><span>' + esc(s) + '</span><input type="number" min="0" step="1" data-stock="' + esc(s) + '" value="' + sz[s] + '"><small>in stock</small></label>').join("")
      : '<p class="px-hint">Pick the sizes this product comes in. Leave empty if it has no sizes.</p>';
  }

  $("pxChips").addEventListener("click", function (e) {
    const b = e.target.closest("[data-size]");
    if (!b) return;
    const s = b.dataset.size;
    if (s in sz) delete sz[s]; else sz[s] = 10;
    colors.forEach(c => { c.stock = c.stock || {}; if (s in sz) { if (!(s in c.stock)) c.stock[s] = 10; } });
    drawSizes();
    drawColors();
  });

  $("pxStock").addEventListener("input", function (e) {
    const i = e.target.closest("[data-stock]");
    if (i) sz[i.dataset.stock] = Math.max(0, parseInt(i.value, 10) || 0);
  });

  $("pCategory").addEventListener("change", function () { drawSizes(); drawColors(); });

  // ----- used by the product form below -----
  window.pxExtra = {
    reset: function () {
      colors.forEach(c => c.files.forEach(f => URL.revokeObjectURL(f.preview)));
      gal.files.forEach(f => URL.revokeObjectURL(f.preview));
      gal = { urls: [], files: [] };
      colors = []; sz = {};
      drawGallery();
      $("pxSku").value = ""; $("pxOld").value = ""; $("pxNew").checked = false;
      drawColors(); drawSizes(); updateSale();
    },
    fill: function (p) {
      $("pxSku").value = p.sku || "";
      $("pxOld").value = p.old_price || "";
      $("pxNew").checked = !!p.is_new;
      colors = (p.colors || []).map(c => ({ name: c.name || "", hex: c.hex || "#000000", urls: (c.images || []).slice(), files: [],
        stock: c.stock && typeof c.stock === "object" ? Object.assign({}, c.stock) : null }));
      sz = {};
      (p.sizes || []).forEach(s => { sz[s.size] = Number(s.stock) || 0; });
      // older products had one stock per size: the whole stock moves to the first color, the owner then splits it
      colors.forEach((c, i) => {
        if (c.stock) return;
        c.stock = {};
        const ks = Object.keys(sz).length ? Object.keys(sz) : [""];
        ks.forEach(k => { c.stock[k] = k === "" ? 10 : (i === 0 ? sz[k] : 0); });
      });
      gal = { urls: (p.gallery || []).slice(), files: [] }; drawGallery();
      drawColors(); drawSizes(); updateSale();
    },
    check: function () {
      const price = parseFloat($("pPrice").value), old = parseFloat($("pxOld").value);
      if ($("pxOld").value && !(old > price)) return "The old price must be higher than the price (or leave it empty).";
      for (const c of colors) {
        if (!c.name.trim()) return "Please give every color a name.";
        if (!c.urls.length && !c.files.length) return "Please add at least one photo for the color " + c.name + ".";
      }
      return "";
    },
    read: async function () {
      const out = [];
      const keys = stockKeys();
      for (const c of colors) {
        const images = c.urls.slice();
        for (const f of c.files) {
          const blob = await shrink(f.file, 1100);
          const path = "colors/" + (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random()) + ".jpg";
          const up = await db.storage.from("products").upload(path, blob, { contentType: "image/jpeg" });
          if (up.error) throw up.error;
          images.push(db.storage.from("products").getPublicUrl(path).data.publicUrl);
        }
        const stock = {};
        keys.forEach(k => { stock[k] = Math.max(0, parseInt((c.stock || {})[k], 10) || 0); });
        out.push({ name: c.name.trim(), hex: c.hex, images: images, stock: stock });
      }
      const gallery = gal.urls.slice();
      for (const f of gal.files) gallery.push(await uploadPhoto(f.file));
      // with colors, each size total is the sum of that size over all colors
      const sizes = out.length
        ? keys.filter(k => k !== "").map(s => ({ size: s, stock: out.reduce((a, c) => a + (c.stock[s] || 0), 0) }))
        : Object.keys(sz).map(s => ({ size: s, stock: Math.max(0, parseInt(sz[s], 10) || 0) }));
      const res = {
        sku: $("pxSku").value.trim() || null,
        old_price: parseFloat($("pxOld").value) || null,
        is_new: $("pxNew").checked,
        colors: out,
        sizes: sizes,
        gallery: gallery
      };
      if (sizes.length) res.in_stock = sizes.some(s => s.stock > 0);
      else if (out.length) res.in_stock = out.some(c => (c.stock[""] || 0) > 0);
      return res;
    }
  };

  drawColors();
  drawSizes();
})();

/* ===== ADMIN: PRODUCTS ===== */
(function () {
  const form = document.getElementById("pForm");
  if (!form || !db) return;

  const $ = id => document.getElementById(id);
  const BUCKET = "products";
  let editingId = null, currentImage = "", newFile = null, all = [];

  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function say(text) {
    const m = $("msgProduct");
    m.classList.remove("ok");
    m.textContent = text || "";
    if (text) m.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // product types for each section (same spelling as the filter buttons)
  const SUBS = {
    women: [["sets", "Sets"], ["abayas", "Abayas"], ["khimars", "Khimars"], ["niqabs", "Niqabs"], ["essentials", "Modest Essentials"]],
    men:   [["T-shirts", "T-shirts"], ["Pants", "Pants"], ["Jalabiyas", "Jalabiyas"], ["Sets", "Sets"], ["Coats", "Coats"], ["Hoodies", "Hoodies"], ["Sweaters", "Sweaters"], ["Caps", "Caps"], ["Sneakers & Sandals", "Sneakers & Sandals"], ["Bags", "Bags"], ["Ihram garments", "Ihram garments"]],
    girls: [["sets", "Sets"], ["Dress", "Dress"], ["Skirts", "Skirts"]],
    boys:  [["sets", "Sets"], ["Pants", "Pants"], ["Jalabiyas", "Jalabiyas"]]
  };

  // the Type list follows the Section (and Girls / Boys for Kids)
  function fillSubs(keep) {
    const key = $("pCategory").value === "kids" ? $("pKids").value : $("pCategory").value;
    $("pSub").innerHTML = SUBS[key].map(s => '<option value="' + s[0] + '">' + s[1] + "</option>").join("");
    if (keep) $("pSub").value = keep;
  }

  function toggleKids(keep) {
    $("pKidsWrap").hidden = $("pCategory").value !== "kids";
    fillSubs(keep);
  }
  $("pCategory").addEventListener("change", () => toggleKids());
  $("pKids").addEventListener("change", () => fillSubs());
  toggleKids();

  // shrink the photo so the shop loads fast
  function shrink(file, max) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0, c.width, c.height);
        qayemWatermark(g, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? resolve(b) : reject(new Error("Could not read the photo")), "image/jpeg", 0.85);
      };
      img.onerror = () => reject(new Error("Could not read the photo"));
      img.src = url;
    });
  }

  function showPhoto(src) {
    $("pImg").hidden = !src;
    $("pImgHint").hidden = !!src;
    if (src) $("pImg").src = src;
  }

  function resetForm() {
    form.reset();
    toggleKids();
    editingId = null; currentImage = ""; newFile = null;
    showPhoto("");
    $("pFormTitle").textContent = "Add a product";
    $("pCancel").hidden = true;
        if (window.pxExtra) pxExtra.reset();
    say("");
  }

  $("pPhoto").addEventListener("change", function () {
    const f = this.files[0];
    if (!f || !f.type.startsWith("image/") || f.size > 10 * 1024 * 1024) return;
    newFile = f;
    showPhoto(URL.createObjectURL(f));
  });

  $("pCancel").addEventListener("click", resetForm);

  // list of products (with search + section filter)
  let q = "", sec = "all";
  const setText = (id, v) => { const el = $(id); if (el) el.textContent = v; };

  function render() {
    setText("stTotal", all.length);
    setText("stSold", all.filter(p => !p.in_stock).length);

    const list = all.filter(p =>
      (sec === "all" || p.category === sec) &&
      (!q || (p.name + " " + (p.name_ar || "") + " " + (p.sub || "")).toLowerCase().includes(q)));

    setText("pCount", "(" + list.length + ")");
    $("pEmpty").hidden = list.length > 0;
    $("pList").innerHTML = list.map(p =>
      '<article class="adm-card">' +
        '<div class="adm-img">' +
          (p.image_url ? '<img src="' + esc(p.image_url) + '" alt="">' : '<img alt="">') +
          (p.in_stock ? "" : '<span class="out-tag">Sold out</span>') +
        "</div>" +
        '<div class="adm-body"><b>' + esc(p.name) + "</b>" +
        '<div class="adm-meta"><span>' + esc(p.category + (p.kids_type ? " · " + p.kids_type : "") + (p.sub ? " · " + p.sub : "")) + "</span></div>" +
                '<div class="adm-price">' + Number(p.price).toLocaleString("en-US") + " EGP" +
          (p.old_price ? " <s>" + Number(p.old_price).toLocaleString("en-US") + "</s>" : "") + "</div>" +
        '<div class="adm-tags">' +
          (p.is_new ? '<i class="tg new">New</i>' : "") +
          (p.old_price && p.old_price > p.price ? '<i class="tg sale">-' + Math.round((1 - p.price / p.old_price) * 100) + "%</i>" : "") +
          ((p.colors || []).length ? '<i class="tg">' + p.colors.length + " colors</i>" : "") +
          ((p.sizes || []).length ? '<i class="tg">' + p.sizes.reduce((a, s) => a + s.stock, 0) + " in stock</i>" : "") +
        "</div>" +
        '<div class="adm-actions">' +
          '<button type="button" class="set-btn ghost" data-edit="' + esc(p.id) + '">Edit</button>' +
          '<button type="button" class="set-btn danger" data-del="' + esc(p.id) + '">Delete</button>' +
        "</div></div></article>").join("");
  }

  if ($("pSearch")) {
    $("pSearch").addEventListener("input", function () { q = this.value.trim().toLowerCase(); render(); });
  }

  if ($("pFilters")) {
    $("pFilters").addEventListener("click", function (e) {
      const b = e.target.closest("[data-sec]");
      if (!b) return;
      sec = b.dataset.sec;
      this.querySelectorAll("[data-sec]").forEach(x => x.classList.toggle("active", x === b));
      render();
    });
  }

  async function loadStats() {
    const c = await db.from("profiles").select("id", { count: "exact", head: true });
    const o = await db.from("orders").select("id", { count: "exact", head: true });
    setText("stCustomers", c.count == null ? "0" : c.count);
    setText("stOrders", o.count == null ? "0" : o.count);
  }

  async function load() {
    const res = await db.from("products").select("*").order("created_at", { ascending: false });
    if (res.error) { say(res.error.message); return; }
    all = res.data || [];
    render();
  }

  $("pList").addEventListener("click", async function (e) {
    const ed = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");

    if (ed) {
      const p = all.find(x => x.id === ed.dataset.edit);
      if (!p) return;
      editingId = p.id; currentImage = p.image_url || ""; newFile = null;
      $("pName").value = p.name || "";
      $("pNameAr").value = p.name_ar || "";
      $("pDesc").value = p.description || "";
      $("pDescAr").value = p.description_ar || "";
      $("pPrice").value = p.price;
      $("pCategory").value = p.category;
      $("pKids").value = p.kids_type || "girls";
      toggleKids(p.sub);
      $("pStock").checked = !!p.in_stock;
            pxExtra.fill(p);
      showPhoto(currentImage);
      $("pFormTitle").textContent = "Edit product";
      $("pCancel").hidden = false;
      say("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    if (del) {
      const p = all.find(x => x.id === del.dataset.del);
      if (!p || !window.confirm("Delete \"" + p.name + "\"? This cannot be undone.")) return;
      const res = await db.from("products").delete().eq("id", p.id);
      if (res.error) { alert(res.error.message); return; }
      const m = (p.image_url || "").split("/" + BUCKET + "/")[1];
      if (m) await db.storage.from(BUCKET).remove([m.split("?")[0]]);
      if (editingId === p.id) resetForm();
      load();
    }
  });

  // save (add or edit)
  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    say("");
    const name = $("pName").value.trim();
    const price = parseFloat($("pPrice").value);
    if (!name) return say("Please enter the product name.");
    if (isNaN(price) || price < 0) return say("Please enter a valid price.");
    if (!editingId && !newFile) return say("Please choose a photo.");

    const btn = $("pSave");
    const bad = window.pxExtra && pxExtra.check();
    if (bad) return say(bad);
    btn.classList.add("loading");
    try {
      let image = currentImage;
      if (newFile) {
        const blob = await shrink(newFile, 1100);
        const path = (crypto.randomUUID ? crypto.randomUUID() : Date.now()) + ".jpg";
        const up = await db.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        image = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        const old = (currentImage || "").split("/" + BUCKET + "/")[1];
        if (editingId && old) await db.storage.from(BUCKET).remove([old.split("?")[0]]);
      }

      const row = {
        name: name,
        name_ar: $("pNameAr").value.trim() || null,
        description: $("pDesc").value.trim() || null,
        description_ar: $("pDescAr").value.trim() || null,
        price: price,
        category: $("pCategory").value,
        kids_type: $("pCategory").value === "kids" ? $("pKids").value : null,
        sub: $("pSub").value,
        in_stock: $("pStock").checked,
        image_url: image
      };

      Object.assign(row, await pxExtra.read());   // colors, sizes, photos, offers

      const res = editingId
        ? await db.from("products").update(row).eq("id", editingId).select()
        : await db.from("products").insert(row).select();
      if (res.error) throw res.error;
      if (!res.data || !res.data.length) throw new Error("Could not save. Are you logged in as an admin?");
      resetForm();
      await load();
      $("msgProduct").textContent = "Saved \u2713";
      $("msgProduct").classList.add("ok");
    } catch (err) {
      say(err.message || String(err));
    }
    btn.classList.remove("loading");
  });

  // only admins can open this page
  (async function () {
    const s = await db.auth.getSession();
    if (!s.data.session) { window.location.href = "login.html"; return; }
    const p = await db.from("profiles").select("role, full_name").eq("id", s.data.session.user.id).maybeSingle();
    if (!p.data || (p.data.role !== "admin" && p.data.role !== "owner")) { window.location.href = "index.html"; return; }
    setText("adminName", p.data.full_name || "Admin");
    load();
    loadStats();
  })();
})();


/* ===== ADMIN: TABS (orders, customers, team) ===== */
(function () {
  const pForm = document.getElementById("pForm");
  if (!pForm || !db) return;

  const layout = pForm.closest(".ad-layout") || pForm.parentElement;
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => Number(n || 0).toLocaleString("en-US") + " EGP";
  const STATUS = ["pending", "confirmed", "shipped", "delivered", "cancelled"];
  let me = "", role = "", orders = [], people = [], oFilter = "all", oq = "", cq = "";

  // tab bar and panels
  const bar = document.createElement("div");
  bar.className = "tx-tabs";
  bar.innerHTML =
    '<button type="button" class="active" data-tab="products">Products</button>' +
    '<button type="button" data-tab="orders">Orders</button>' +
    '<button type="button" data-tab="customers">Customers</button>' +
    '<button type="button" data-tab="team" hidden>Team</button>' +
    '<button type="button" data-tab="settings" hidden>Settings</button>';

  const wrap = document.createElement("div");
  wrap.className = "tx-wrap";
  wrap.innerHTML =
    '<section class="tx-panel" id="tx-orders" hidden>' +
      '<div class="tx-stats" id="txStats"></div>' +
      '<div class="tx-bar">' +
        '<input type="search" id="txOq" placeholder="Search order number, customer or city">' +
        '<select id="txOf"><option value="all">All statuses</option>' +
          STATUS.map(s => '<option value="' + s + '">' + s[0].toUpperCase() + s.slice(1) + "</option>").join("") +
        "</select>" +
        '<button type="button" class="set-btn ghost" id="txRefresh">Refresh</button>' +
      "</div>" +
      '<div id="txOList"></div>' +
    "</section>" +
    `<section class="tx-panel" id="tx-customers" hidden>
      <div class="cx-head">
        <div><h2>Customers</h2><p>Everyone who signed up on QAYEM. Click a customer to see their details and orders.</p></div>
        <button type="button" class="set-btn ghost" id="cxExport"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>Export CSV</button>
      </div>
      <div class="cx-stats" id="cxStats"></div>
      <div class="cx-tools">
        <label class="cx-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input type="search" id="txCq" placeholder="Search name, email, phone or city"></label>
        <select id="cxRole" aria-label="Role"><option value="all">All roles</option><option value="customer">Customers</option><option value="admin">Admins</option><option value="owner">Owner</option></select>
        <select id="cxCountry" aria-label="Country"><option value="all">All countries</option></select>
        <select id="cxSort" aria-label="Sort">
          <option value="new">Newest first</option><option value="old">Oldest first</option><option value="name">Name A to Z</option>
          <option value="orders">Most orders</option><option value="spent">Highest spending</option>
        </select>
      </div>
      <div class="cx-chips" id="cxChips">
        <button type="button" class="active" data-q="all">All</button>
        <button type="button" data-q="buyers">Has orders</button>
        <button type="button" data-q="none">No orders yet</button>
        <button type="button" data-q="new">New this month</button>
        <button type="button" data-q="delete">Deletion requests</button>
      </div>
      <p class="cx-count" id="cxCount"></p>
      <div class="cx-grid" id="txCList"></div>
      <div class="cx-more"><button type="button" class="set-btn ghost" id="cxMore" hidden>Show more</button></div>

      <div class="cx-drawer" id="cxDrawer" hidden>
        <div class="cx-shade" data-close></div>
        <aside class="cx-panel" role="dialog" aria-modal="true" aria-label="Customer details">
          <button type="button" class="cx-close" data-close aria-label="Close">&times;</button>
          <div id="cxBody"></div>
        </aside>
      </div>
    </section>` +
    `<section class="tx-panel" id="tx-settings" hidden>
      <div class="st-head">
        <div>
          <h2>Store settings</h2>
          <p>Set the ways customers can pay you. Changes appear on the checkout page as soon as you save.</p>
        </div>
        <span class="st-owner"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>Owner only</span>
      </div>
      <form id="txSetForm" class="st-layout">
        <div class="st-cards">

          <div class="st-card">
            <div class="st-ct"><span class="st-ic"><svg viewBox="0 0 24 24"><path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg></span>
              <div><h3>InstaPay</h3><p>Customers in Egypt send the money, then you confirm it.</p></div>
              <i class="st-pill off" id="stIpaState">Not set up</i></div>
            <div class="st-row">
              <label class="st-f"><span>InstaPay address</span><input type="text" id="stIpa" placeholder="name@instapay" autocomplete="off"></label>
              <label class="st-f"><span>Account holder name</span><input type="text" id="stIpaName" placeholder="Shown to the customer" autocomplete="off"></label>
            </div>
          </div>

          <div class="st-card">
            <div class="st-ct"><span class="st-ic"><svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/></svg></span>
              <div><h3>Mobile wallet transfer</h3><p>Vodafone Cash, Orange Cash, Etisalat Cash, WE Pay.</p></div>
              <i class="st-pill off" id="stWalState">Not set up</i></div>
            <div class="st-row">
              <label class="st-f"><span>Wallet number</span><input type="text" id="stWal" placeholder="01XXXXXXXXX" inputmode="tel" autocomplete="off"></label>
              <label class="st-f"><span>Wallet name</span><input type="text" id="stWalName" placeholder="Vodafone Cash" autocomplete="off"></label>
            </div>
          </div>

          <div class="st-card">
            <div class="st-ct"><span class="st-ic"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></svg></span>
              <div><h3>Online payment (Paymob)</h3><p>Visa, Mastercard and online wallets. Works for customers in any country.</p></div>
              <i class="st-pill off" id="stCardState">Off</i></div>
            <label class="st-f st-linkf"><span>Paymob payment link (works for any country)</span><input type="text" id="stLink" placeholder="https://accept.paymob.com/payme/your-store" autocomplete="off"></label>
            <label class="st-switch"><input type="checkbox" id="stCard"><i></i><span>Accept Visa, Mastercard and online wallets</span></label>
            <p class="st-hint">Turn this on only after the Paymob keys are added in Supabase. Until then customers see "Coming soon".</p>
          </div>

        </div>

        <aside class="st-prev">
          <h3>What customers see</h3>
          <p>A live preview of your checkout page.</p>
          <ul id="stPrev"></ul>
        </aside>

        <div class="st-save" id="stBar">
          <span><i></i>You have unsaved changes</span>
          <div><button type="button" class="set-btn ghost" id="stDiscard">Discard</button><button type="submit" class="set-btn" id="stSaveBtn">Save settings</button></div>
        </div>
      </form>
      <div class="st-toast" id="stMsg" role="status"></div>
    </section>` +
    '<section class="tx-panel" id="tx-team" hidden>' +
      '<div class="tx-note">Only the owner can see this tab. To add an admin, open Customers and press <b>Make admin</b>.</div>' +
      '<div id="txTeam"></div>' +
    "</section>";

  layout.parentNode.insertBefore(bar, layout);
  layout.parentNode.insertBefore(wrap, layout.nextSibling);

  function show(tab) {
    bar.querySelectorAll("button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    layout.style.display = tab === "products" ? "" : "none";
    ["orders", "customers", "team", "settings"].forEach(n => { $("tx-" + n).hidden = tab !== n; });
  }
  bar.addEventListener("click", function (e) {
    const b = e.target.closest("[data-tab]");
    if (b) show(b.dataset.tab);
  });

  const person = id => people.find(p => p.id === id);
  const who = o => { const p = person(o.user_id); return p ? (p.full_name || p.email || "") : ""; };

  // ---------- orders ----------
  function orderCard(o) {
    const p = person(o.user_id) || {};
    const date = new Date(o.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const items = (o.items || []).map(it =>
      "<li><span>" + esc(it.name) + (it.size ? " · " + esc(it.size) : "") + " × " + esc(it.qty || 1) + "</span><b>" +
      money((it.price || 0) * (it.qty || 1)) + "</b></li>").join("");
    const place = [o.address, o.city, o.governorate, o.country].filter(Boolean).map(esc).join(", ");
    const PN = { paymob_link: "Visa / Mastercard (Paymob link)", card: "Visa / Mastercard", wallet_online: "Mobile wallet (Paymob)", instapay: "InstaPay", wallet_transfer: "Wallet transfer" };
    const PS = { paid: "Paid", awaiting_confirmation: "Awaiting confirmation", unpaid: "Not paid", failed: "Failed", rejected: "Rejected" };
    const ps = o.payment_status || "unpaid";
    const manual = ["instapay", "wallet_transfer", "paymob_link"].includes(o.payment_method);
    const payBox = o.payment_method
      ? '<div class="tx-pay"><div class="tx-pay-top"><b>' + esc(PN[o.payment_method] || o.payment_method) + '</b><i class="pay-st ' + esc(ps) + '">' + esc(PS[ps] || ps) + "</i></div>" +
        (o.payment_reference ? "<small>Reference: <b>" + esc(o.payment_reference) + "</b></small>" : "") +
        '<div class="tx-pay-actions">' +
          (o.payment_proof ? '<button type="button" class="set-btn ghost" data-proof="' + esc(o.payment_proof) + '">View screenshot</button>' : "") +
          (manual && ps !== "paid" ? '<button type="button" class="set-btn" data-pay="confirm" data-oid="' + esc(o.id) + '">Confirm payment</button>' : "") +
          (manual && ps !== "paid" && ps !== "rejected" ? '<button type="button" class="set-btn danger" data-pay="reject" data-oid="' + esc(o.id) + '">Reject</button>' : "") +
        "</div></div>"
      : "";
    const cname = o.customer_name || who(o) || "Customer";
    const cphone = o.customer_phone || p.phone || "";
    const cmail = o.customer_email || p.email || "";
    return '<article class="tx-card">' +
      '<div class="tx-top"><div><b>Order #' + esc(o.order_number) + "</b><small>" + date + "</small></div>" +
      '<select class="tx-st tx-b-' + esc(o.status) + '" data-st="' + esc(o.id) + '">' +
        STATUS.map(s => '<option value="' + s + '"' + (s === o.status ? " selected" : "") + ">" + s[0].toUpperCase() + s.slice(1) + "</option>").join("") +
      "</select></div>" +
      '<div class="tx-who"><b>' + esc(cname) + "</b>" +
        (cphone ? " · " + esc(cphone) : "") + (cmail ? " · " + esc(cmail) : "") + "</div>" +
      '<ul class="tx-items">' + items + "</ul>" + payBox +
      (o.notes ? '<div class="tx-notes">Note: ' + esc(o.notes) + "</div>" : "") +
      '<div class="tx-foot"><span>' + (place || "No address") + "</span><b>" +
        (Number(o.shipping_cost) ? "<small>Shipping " + money(o.shipping_cost) + "</small> " : "") + money(o.total) + "</b></div>" +
      (role === "owner" ? '<div class="tx-pay-actions"><button type="button" class="set-btn danger" data-del="' + esc(o.id) + '">Delete order</button></div>' : "") +
      "</article>";
  }

  function renderOrders() {
    const list = orders.filter(o =>
      (oFilter === "all" || o.status === oFilter) &&
      (!oq || (String(o.order_number) + " " + who(o) + " " + (o.customer_name || "") + " " + (o.customer_phone || "") + " " + (o.city || "")).toLowerCase().includes(oq)));

    const count = s => orders.filter(o => o.status === s).length;
    let stats =
      '<div><small>Orders</small><b>' + orders.length + "</b></div>" +
      '<div><small>Pending</small><b>' + count("pending") + "</b></div>" +
      '<div><small>Delivered</small><b>' + count("delivered") + "</b></div>";
    if (role === "owner") {
      const rev = orders.filter(o => o.status !== "cancelled").reduce((a, o) => a + Number(o.total || 0), 0);
      stats += '<div class="gold"><small>Revenue</small><b>' + money(rev) + "</b></div>";
    }
    $("txStats").innerHTML = stats;
    $("txOList").innerHTML = list.length ? list.map(orderCard).join("") : '<p class="tx-empty">No orders found.</p>';
  }

  $("txOq").addEventListener("input", function () { oq = this.value.trim().toLowerCase(); renderOrders(); });
  $("txOf").addEventListener("change", function () { oFilter = this.value; renderOrders(); });
  $("txRefresh").addEventListener("click", loadAll);

  $("txOList").addEventListener("change", async function (e) {
    const sel = e.target.closest("[data-st]");
    if (!sel) return;
    const res = await db.from("orders").update({ status: sel.value }).eq("id", sel.dataset.st).select();
    if (res.error || !res.data || !res.data.length) {
      alert("Could not change the status. " + (res.error ? res.error.message : "No permission."));
    }
    loadAll();
  });

  // ---------- payment confirm / reject / screenshot ----------
  $("txOList").addEventListener("click", async function (e) {
    const pf = e.target.closest("[data-proof]");
    if (pf) {
      const w = window.open("", "_blank");
      const r = await db.storage.from("payment-proofs").createSignedUrl(pf.dataset.proof, 300);
      if (r.error || !r.data) { if (w) w.close(); alert("Could not open the screenshot. " + (r.error ? r.error.message : "")); return; }
      if (w) w.location.href = r.data.signedUrl; else window.location.href = r.data.signedUrl;
      return;
    }
    const del = e.target.closest("[data-del]");
    if (del) {
      if (role !== "owner") return;
      if (!window.confirm("Delete this order for good? This cannot be undone.")) return;
      const dr = await db.from("orders").delete().eq("id", del.dataset.del).select();
      if (dr.error || !dr.data || !dr.data.length) alert("Could not delete the order. " + (dr.error ? dr.error.message : "No permission."));
      loadAll();
      return;
    }
    const b = e.target.closest("[data-pay]");
    if (!b) return;
    const o = orders.find(x => String(x.id) === b.dataset.oid);
    if (!o) return;
    const ok = b.dataset.pay === "confirm";
    if (!window.confirm(ok ? "Did you receive this payment? Confirm it?" : "Reject this payment?")) return;
    const patch = { payment_status: ok ? "paid" : "rejected" };
    if (ok && o.status === "pending") patch.status = "confirmed";
    const res = await db.from("orders").update(patch).eq("id", o.id).select();
    if (res.error || !res.data || !res.data.length) alert("Could not update the payment. " + (res.error ? res.error.message : "No permission."));
    loadAll();
  });

  // ---------- customers ----------
  const cx = { q: "", role: "all", country: "all", sort: "new", quick: "all", shown: 12, open: null };
  const initials = n => String(n || "?").trim().split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "?";
  const avatar = (p, big) => '<span class="cx-av' + (big ? " big" : "") + '"><b>' + esc(initials(p.full_name || p.email)) + "</b>" +
    (p.avatar_url ? '<img src="' + esc(p.avatar_url) + '" alt="" onerror="this.remove()">' : "") + "</span>";
  const countryOf = p => p.country || (p.governorate ? "Egypt" : "");
  const dShort = d => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const isOwner = () => role === "owner";

  function cxMap() {
    const m = {};
    orders.forEach(function (o) {
      const x = m[o.user_id] || (m[o.user_id] = { n: 0, spent: 0, last: null, list: [] });
      x.n++;
      x.list.push(o);
      if (o.status !== "cancelled") x.spent += Number(o.total || 0);
      if (!x.last) x.last = o.created_at;
    });
    return m;
  }

  function cxFiltered(m) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const list = people.filter(function (p) {
      const st = m[p.id] || { n: 0 };
      const hay = [p.full_name, p.email, p.phone, p.city, p.country].join(" ").toLowerCase();
      return (!cx.q || hay.includes(cx.q)) &&
        (cx.role === "all" || (p.role || "customer") === cx.role) &&
        (cx.country === "all" || countryOf(p) === cx.country) &&
        (cx.quick === "all" ||
          (cx.quick === "buyers" && st.n > 0) ||
          (cx.quick === "none" && st.n === 0) ||
          (cx.quick === "new" && new Date(p.created_at) >= monthStart) ||
          (cx.quick === "delete" && p.delete_requested));
    });
    const get = id => m[id] || { n: 0, spent: 0 };
    list.sort(function (a, b) {
      if (cx.sort === "old") return new Date(a.created_at) - new Date(b.created_at);
      if (cx.sort === "name") return String(a.full_name || "~").localeCompare(String(b.full_name || "~"));
      if (cx.sort === "orders") return get(b.id).n - get(a.id).n;
      if (cx.sort === "spent") return get(b.id).spent - get(a.id).spent;
      return new Date(b.created_at) - new Date(a.created_at);
    });
    return list;
  }

  function cxStats(m) {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const buyers = people.filter(p => (m[p.id] || { n: 0 }).n > 0).length;
    const repeat = people.filter(p => (m[p.id] || { n: 0 }).n > 1).length;
    const fresh = people.filter(p => new Date(p.created_at) >= monthStart).length;
    const del = people.filter(p => p.delete_requested).length;
    let h = '<div><small>Total customers</small><b>' + people.length + "</b></div>" +
      '<div><small>New this month</small><b>' + fresh + "</b></div>" +
      '<div><small>Have ordered</small><b>' + buyers + "</b><em>" + (people.length ? Math.round(buyers / people.length * 100) : 0) + "%</em></div>" +
      '<div><small>Repeat buyers</small><b>' + repeat + "</b></div>";
    if (isOwner()) {
      const sales = Object.keys(m).reduce((a, k) => a + m[k].spent, 0);
      h += '<div class="gold"><small>Total spending</small><b>' + money(sales) + "</b></div>";
    }
    if (del) h += '<div class="warn"><small>Deletion requests</small><b>' + del + "</b></div>";
    $("cxStats").innerHTML = h;
  }

  function cxCard(p, m) {
    const st = m[p.id] || { n: 0, spent: 0, last: null };
    const r = p.role || "customer";
    const place = [p.city, countryOf(p)].filter(Boolean).map(esc).join(", ");
    return '<article class="cx-card" data-open="' + esc(p.id) + '" tabindex="0">' +
      '<div class="cx-top">' + avatar(p) +
        '<div class="cx-id"><b>' + esc(p.full_name || "No name") + "</b><small>" + esc(p.email || "") + "</small></div>" +
        '<i class="tx-role ' + esc(r) + '">' + esc(r) + "</i></div>" +
      '<ul class="cx-info">' +
        "<li><svg viewBox=\"0 0 24 24\"><path d=\"M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z\"/></svg>" + esc(p.phone || "No phone") + "</li>" +
        "<li><svg viewBox=\"0 0 24 24\"><path d=\"M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"/></svg>" + (place || "No address yet") + "</li>" +
        "<li><svg viewBox=\"0 0 24 24\"><rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"2\"/><path d=\"M4 10h16M9 3v4M15 3v4\"/></svg>Joined " + dShort(p.created_at) + "</li>" +
      "</ul>" +
      '<div class="cx-nums"><div><b>' + st.n + "</b><small>Orders</small></div>" +
        (isOwner() ? "<div><b>" + money(st.spent) + "</b><small>Spent</small></div>" : "") +
        "<div><b>" + (st.last ? dShort(st.last) : "—") + "</b><small>Last order</small></div></div>" +
      (p.delete_requested ? '<div class="cx-flag">Asked to delete the account</div>' : "") +
      "</article>";
  }

  function renderCustomers() {
    const m = cxMap();
    cxStats(m);

    // country filter (keeps the current choice)
    const countries = Array.from(new Set(people.map(countryOf).filter(Boolean))).sort();
    $("cxCountry").innerHTML = '<option value="all">All countries</option>' +
      countries.map(c => '<option value="' + esc(c) + '"' + (cx.country === c ? " selected" : "") + ">" + esc(c) + "</option>").join("");

    const list = cxFiltered(m);
    $("cxCount").textContent = list.length + (list.length === 1 ? " customer" : " customers");
    $("txCList").innerHTML = list.length
      ? list.slice(0, cx.shown).map(p => cxCard(p, m)).join("")
      : '<p class="tx-empty">No customers found.</p>';
    $("cxMore").hidden = list.length <= cx.shown;
    if (cx.open) cxFill(cx.open, m);
  }

  // ----- details drawer -----
  function cxFill(id, m) {
    const p = person(id);
    if (!p) { cxClose(); return; }
    m = m || cxMap();
    const st = m[p.id] || { n: 0, spent: 0, list: [] };
    const r = p.role || "customer";
    const digits = String(p.phone || "").replace(/[^0-9]/g, "");
    const row = (k, v) => '<li><span>' + k + "</span><b>" + (v ? esc(v) : "—") + "</b></li>";
    const place = [p.address, p.city, p.governorate, p.postal_code, countryOf(p)].filter(Boolean).map(esc).join(", ");

    let act = "";
    if (isOwner() && p.id !== me && r !== "owner") {
      act = r === "admin"
        ? '<button type="button" class="set-btn danger" data-role-id="' + esc(p.id) + '" data-role-to="customer">Remove admin</button>'
        : '<button type="button" class="set-btn" data-role-id="' + esc(p.id) + '" data-role-to="admin">Make admin</button>';
    }

    const ords = st.list.length
      ? st.list.map(o => '<button type="button" class="cx-ord" data-goorder="' + esc(o.order_number) + '">' +
          "<span><b>#" + esc(o.order_number) + "</b><small>" + dShort(o.created_at) + '</small></span><i class="cx-st ' + esc(o.status) + '">' + esc(o.status) +
          "</i><strong>" + money(o.total) + "</strong></button>").join("")
      : '<p class="tx-empty">No orders yet.</p>';

    $("cxBody").innerHTML =
      '<div class="cx-dh">' + avatar(p, true) +
        '<div><h3>' + esc(p.full_name || "No name") + '</h3><p>' + esc(p.email || "") + '</p><i class="tx-role ' + esc(r) + '">' + esc(r) + "</i></div></div>" +
      '<div class="cx-actions">' +
        (p.phone ? '<a class="cx-act" href="tel:' + esc(p.phone) + '">Call</a>' : "") +
        (digits ? '<a class="cx-act" href="https://wa.me/' + digits + '" target="_blank" rel="noopener">WhatsApp</a>' : "") +
        (p.email ? '<a class="cx-act" href="mailto:' + esc(p.email) + '">Email</a>' : "") +
        (p.email ? '<button type="button" class="cx-act" data-copy="' + esc(p.email) + '">Copy email</button>' : "") +
      "</div>" +
      (p.delete_requested ? '<div class="cx-flag big">This customer asked to delete their account.</div>' : "") +
      '<div class="cx-nums big"><div><b>' + st.n + "</b><small>Orders</small></div>" +
        (isOwner() ? "<div><b>" + money(st.spent) + "</b><small>Total spent</small></div>" : "") +
        "<div><b>" + (st.n && isOwner() ? money(st.spent / Math.max(1, st.list.filter(o => o.status !== "cancelled").length)) : "—") + "</b><small>Average order</small></div></div>" +
      '<h4>Contact</h4><ul class="cx-kv">' + row("Phone", p.phone) + row("Email", p.email) + "</ul>" +
      '<h4>Delivery address</h4><ul class="cx-kv">' + row("Country", countryOf(p)) + row("Region", p.governorate) + row("City", p.city) +
        row("Postal code", p.postal_code) + row("Street", p.address) + row("Notes", p.address_notes) + "</ul>" +
      '<h4>Account</h4><ul class="cx-kv">' + row("Joined", dShort(p.created_at)) + row("Payment preference", p.payment_method) +
        row("Order updates", p.notify_orders === false ? "Off" : "On") + row("WhatsApp messages", p.notify_whatsapp === false ? "Off" : "On") +
        row("Offers and news", p.notify_offers ? "On" : "Off") + "</ul>" +
      (act ? '<div class="cx-role">' + act + "</div>" : "") +
      "<h4>Orders (" + st.n + ")</h4>" + ords;
  }

  function cxOpen(id) {
    cx.open = id;
    cxFill(id);
    $("cxDrawer").hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => $("cxDrawer").classList.add("show"), 10);
  }
  function cxClose() {
    cx.open = null;
    $("cxDrawer").classList.remove("show");
    document.body.style.overflow = "";
    setTimeout(function () { if (!cx.open) $("cxDrawer").hidden = true; }, 250);
  }

  $("txCList").addEventListener("click", function (e) {
    const c = e.target.closest("[data-open]");
    if (c) cxOpen(c.dataset.open);
  });
  $("txCList").addEventListener("keydown", function (e) {
    const c = e.target.closest("[data-open]");
    if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); cxOpen(c.dataset.open); }
  });
  $("cxDrawer").addEventListener("click", function (e) {
    if (e.target.closest("[data-close]")) { cxClose(); return; }
    const cp = e.target.closest("[data-copy]");
    if (cp) {
      try { navigator.clipboard.writeText(cp.dataset.copy); } catch (x) {}
      cp.textContent = "Copied";
      setTimeout(function () { cp.textContent = "Copy email"; }, 1400);
      return;
    }
    const go = e.target.closest("[data-goorder]");
    if (go) {
      cxClose();
      show("orders");
      $("txOq").value = go.dataset.goorder;
      oq = go.dataset.goorder.toLowerCase();
      renderOrders();
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && cx.open) cxClose(); });

  $("txCq").addEventListener("input", function () { cx.q = this.value.trim().toLowerCase(); cx.shown = 12; renderCustomers(); });
  $("cxRole").addEventListener("change", function () { cx.role = this.value; cx.shown = 12; renderCustomers(); });
  $("cxCountry").addEventListener("change", function () { cx.country = this.value; cx.shown = 12; renderCustomers(); });
  $("cxSort").addEventListener("change", function () { cx.sort = this.value; renderCustomers(); });
  $("cxChips").addEventListener("click", function (e) {
    const b = e.target.closest("[data-q]");
    if (!b) return;
    cx.quick = b.dataset.q;
    cx.shown = 12;
    this.querySelectorAll("[data-q]").forEach(x => x.classList.toggle("active", x === b));
    renderCustomers();
  });
  $("cxMore").addEventListener("click", function () { cx.shown += 12; renderCustomers(); });

  $("cxExport").addEventListener("click", function () {
    const m = cxMap();
    const q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const head = ["Name", "Email", "Phone", "Country", "Region", "City", "Postal code", "Address", "Joined", "Role", "Orders"].concat(isOwner() ? ["Total spent"] : []);
    const rows = cxFiltered(m).map(p => {
      const st = m[p.id] || { n: 0, spent: 0 };
      return [p.full_name, p.email, p.phone, countryOf(p), p.governorate, p.city, p.postal_code, p.address,
        p.created_at ? new Date(p.created_at).toISOString().slice(0, 10) : "", p.role || "customer", st.n].concat(isOwner() ? [st.spent] : []).map(q).join(",");
    });
    const blob = new Blob(["\ufeff" + [head.map(q).join(",")].concat(rows).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "qayem-customers.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  });

  // ---------- team (owner only) ----------
  function renderTeam() {
    const staff = people.filter(p => p.role === "admin" || p.role === "owner");
    $("txTeam").innerHTML = staff.map(p =>
      '<div class="tx-staff"><div><b>' + esc(p.full_name || "No name") + "</b><small>" + esc(p.email || "") + "</small></div>" +
      '<i class="tx-role ' + esc(p.role) + '">' + esc(p.role) + "</i>" +
      (p.role === "admin" && p.id !== me
        ? '<button type="button" class="set-btn danger" data-role-id="' + esc(p.id) + '" data-role-to="customer">Remove admin</button>' : "") +
      "</div>").join("");
  }

  // make / remove admin (the database checks again that you are the owner)
  wrap.addEventListener("click", async function (e) {
    const b = e.target.closest("[data-role-id]");
    if (!b) return;
    const word = b.dataset.roleTo === "admin" ? "make this person an admin" : "remove this admin";
    if (!window.confirm("Are you sure you want to " + word + "?")) return;
    const res = await db.rpc("set_role", { target: b.dataset.roleId, new_role: b.dataset.roleTo });
    if (res.error) { alert(res.error.message); return; }
    loadAll();
  });

  // ---------- settings (owner only) ----------
  const SET = { paymob_link: "stLink", instapay_address: "stIpa", instapay_name: "stIpaName", wallet_number: "stWal", wallet_name: "stWalName" };
  let savedCfg = {};
  let toastTimer;

  const readCfg = () => {
    const c = {};
    Object.keys(SET).forEach(k => { c[k] = $(SET[k]).value.trim(); });
    c.card_enabled = $("stCard").checked ? "true" : "false";
    return c;
  };
  const writeCfg = c => {
    Object.keys(SET).forEach(k => { $(SET[k]).value = c[k] || ""; });
    $("stCard").checked = c.card_enabled === "true";
  };
  function toast(text, bad) {
    const m = $("stMsg");
    m.textContent = text;
    m.className = "st-toast show" + (bad ? " bad" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { m.className = "st-toast"; }, 3800);
  }

  function stRefresh() {
    const c = readCfg();
    const pill = (id, ok, on, off) => { const el = $(id); el.textContent = ok ? on : off; el.className = "st-pill " + (ok ? "ok" : "off"); };
    pill("stIpaState", !!c.instapay_address, "Ready", "Not set up");
    pill("stWalState", !!c.wallet_number, "Ready", "Not set up");
    pill("stCardState", c.card_enabled === "true" || !!c.paymob_link, "On", "Off");

    const row = (label, val, on) => '<li><span>' + label + '</span><b class="' + (on === false ? "off" : "") + '">' + esc(val) + "</b></li>";
    const card = c.card_enabled === "true";
    $("stPrev").innerHTML =
      row("InstaPay", c.instapay_address ? "Available" : "Hidden", !!c.instapay_address) +
      row("Wallet transfer", c.wallet_number ? "Available" : "Hidden", !!c.wallet_number) +
      row("Visa / Mastercard", card ? "Available (automatic)" : c.paymob_link ? "Available (Paymob link)" : "Coming soon", card || !!c.paymob_link) +
      row("Mobile wallet (Paymob)", card ? "Available" : "Coming soon", card);

    $("stBar").classList.toggle("show", JSON.stringify(savedCfg) !== JSON.stringify(c));
  }

  async function loadSettings() {
    const r = await db.from("shop_settings").select("key, value");
    if (r.error) { toast("Could not load settings: " + r.error.message, true); return; }
    const cfg = {};
    (r.data || []).forEach(x => { cfg[x.key] = x.value; });
    writeCfg(cfg);
    savedCfg = readCfg();
    stRefresh();
  }

  $("txSetForm").addEventListener("input", stRefresh);
  $("txSetForm").addEventListener("change", stRefresh);
  $("stDiscard").addEventListener("click", function () { writeCfg(savedCfg); stRefresh(); });

  $("txSetForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const c = readCfg();
    if (c.paymob_link && !/^https:\/\//.test(c.paymob_link)) { toast("The Paymob link must start with https://", true); return; }
    if (c.wallet_number && !/^[0-9+\s-]{8,20}$/.test(c.wallet_number)) { toast("The wallet number should contain digits only.", true); return; }
    if (c.card_enabled === "true" && savedCfg.card_enabled !== "true" &&
        !window.confirm("Customers will be sent to Paymob to pay. Did you add all the Paymob keys in Supabase?")) return;

    const btn = $("stSaveBtn");
    btn.classList.add("loading");
    const rows = Object.keys(c).map(k => ({ key: k, value: c[k] }));
    const r = await db.from("shop_settings").upsert(rows, { onConflict: "key" });
    btn.classList.remove("loading");
    if (r.error) { toast("Could not save: " + r.error.message, true); return; }
    savedCfg = c;
    stRefresh();
    toast("Settings saved ✓");
  });

  function renderAll() { renderOrders(); renderCustomers(); renderTeam(); }

  async function loadAll() {
    const [o, p] = await Promise.all([
      db.from("orders").select("*").order("created_at", { ascending: false }),
      db.from("profiles").select("*")
    ]);
    if (o.error) alert("ORDERS ERROR: " + o.error.message);
    if (p.error) alert("CUSTOMERS ERROR: " + p.error.message);
    orders = o.data || [];
    people = p.data || [];
    renderAll();
  }

  (async function () {
    const s = await db.auth.getSession();
    if (!s.data.session) return;
    me = s.data.session.user.id;
    const r = await db.from("profiles").select("role").eq("id", me).maybeSingle();
    role = r.data ? r.data.role : "";
    if (role !== "admin" && role !== "owner") return;
    if (role === "owner") {
      bar.querySelector('[data-tab="team"]').hidden = false;
      bar.querySelector('[data-tab="settings"]').hidden = false;
      loadSettings();
    }
    loadAll();
  })();
})();

/* ===== PRODUCT PAGE ===== */
(function () {
  const root = document.getElementById("ppRoot");
  if (!root) return;

  const id = Number(new URLSearchParams(window.location.search).get("id"));
  const esc = escHtml;
  const money = n => Number(n).toLocaleString("en-US") + " " + t("EGP");
  const safeHex = c => /^#[0-9a-f]{3,8}$/i.test(c || "") ? c : "#cccccc";
  const labels = { women: ["Women", "women.html"], men: ["Men", "men.html"], girls: ["Girls", "girls.html"], boys: ["Boys", "boys.html"] };
  const ICON_ZOOM = '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8v6M8 11h6"/></svg>';
  const ICON_HEART = '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>';
  const ICON_RULER = '<svg viewBox="0 0 24 24"><path d="M3 15L15 3l6 6L9 21z"/><path d="M7 11l2 2M10 8l2 2M13 5l2 2"/></svg>';

  let p = null, ci = -1, size = "", qty = 1, shot = 0, inited = false, loaded = false;

  const stockOf = s => {
    const cc = p.colors[ci];
    if (colorStockObj(cc)) return Number(colorStockObj(cc)[s || ""] || 0);
    const x = p.sizes.find(z => z.size === s);
    return x ? Number(x.stock) : 0;
  };
  const maxQty = () => {
    if (colorStockObj(p.colors[ci])) {
      if (p.sizes.length && !size) return 10;
      return Math.max(1, Math.min(stockOf(p.sizes.length ? size : ""), 10));
    }
    return (p.sizes.length && size) ? Math.max(1, Math.min(stockOf(size), 10)) : 10;
  };

  // the photos shown: the chosen color's photos first, then the shared ones
  function images() {
    const c = p.colors[ci];
    const own = c && Array.isArray(c.images) ? c.images.filter(Boolean) : [];
    const list = own.length ? own.concat(p.gallery) : [p.image].concat(p.gallery);
    return list.filter((u, i) => u && list.indexOf(u) === i);
  }

  function render() {
    if (!loaded) return;
    p = products.find(x => Number(x.id) === id);

    if (!p) {
      root.innerHTML = '<div class="pp-empty"><h2>' + t("Product not found") + '</h2><a class="pp-add" href="index.html">' + t("Back to shop") + "</a></div>";
      translatePage();
      return;
    }

    if (!inited) {
      inited = true;
      ci = p.colors.length ? 0 : -1;
      if (p.sizes.length === 1) size = p.sizes[0].size;
    }

    const ar = currentLang === "ar";
    const name = (ar && p.nameAr) || p.name;
    const desc = (ar && p.descriptionAr) || p.description || "";
    const sale = salePercent(p);
    const c0 = p.colors[ci];
    const inStock = colorStockObj(c0) ? colorLeft(c0) > 0 : productInStock(p);
    const imgs = images();
    shot = Math.min(shot, Math.max(imgs.length - 1, 0));
    const c = p.colors[ci];
    const cat = labels[p.category] || ["Shop", "index.html"];
    const left = p.sizes.length ? (size ? stockOf(size) : 0) : (colorStockObj(c0) ? stockOf("") : 0);

    const low = (size || (!p.sizes.length && colorStockObj(c0))) && left > 0 && left <= 3 ? (ar ? "بقي " + left + " فقط" : "Only " + left + " left") : "";
    const fav = isFav(Number(p.id));

    const thumbs = imgs.length > 1
      ? imgs.map((u, i) => '<button type="button" class="pp-thumb' + (i === shot ? " on" : "") + '" data-shot="' + i + '"><img src="' + esc(u) + '" alt=""></button>').join("")
      : "";

    const tags = (p.isNew ? '<span class="tag tag-new">' + t("New") + "</span>" : "") +
                 (sale ? '<span class="tag tag-sale">' + t("Sale") + " " + sale + "%</span>" : "");

    const colorsHtml = p.colors.length
      ? '<div class="pp-block"><div class="pp-label">' + t("Color") + ": <b>" + esc(c ? c.name : "") + '</b></div><div class="pp-swatches">' +
        p.colors.map(function (x, i) {
          const pic = Array.isArray(x.images) && x.images[0];
          return '<button type="button" class="pp-swatch' + (i === ci ? " on" : "") + (colorLeft(x) === 0 ? " out" : "") + '" data-color="' + i + '" title="' + esc(x.name) + '">' +
            (pic ? '<img src="' + esc(pic) + '" alt="">' : '<i style="background:' + safeHex(x.hex) + '"></i>') + "</button>";
        }).join("") + "</div></div>"
      : "";

    const sizesHtml = p.sizes.length
      ? '<div class="pp-block" id="ppSizes"><div class="pp-label">' + t("Size") + ": <b>" + esc(size ? t(size) : "") + '</b></div><div class="pp-sizes">' +
        p.sizes.map(function (s) {
          const out = stockOf(s.size) <= 0;
          return '<button type="button" class="pp-size' + (s.size === size ? " on" : "") + (out ? " out" : "") + '" data-size="' + esc(s.size) + '"' + (out ? " disabled" : "") + ">" + esc(t(s.size)) + "</button>";
        }).join("") + "</div></div>"
      : "";

    const related = products.filter(x => x.category === p.category && Number(x.id) !== Number(p.id)).slice(0, 4);

    root.innerHTML =
      '<nav class="pp-crumbs"><a href="index.html">' + t("Home") + "</a><span>/</span>" +
        '<a href="' + cat[1] + '">' + t(cat[0]) + "</a><span>/</span><b>" + esc(name) + "</b></nav>" +
      '<div class="pp-grid">' +
        '<div class="pp-gallery">' +
          '<div class="pp-thumbs">' + thumbs + "</div>" +
          '<div class="pp-stage" id="ppStage">' +
            (imgs.length ? '<img id="ppMain" data-zoom src="' + esc(imgs[shot]) + '" alt="' + esc(name) + '">' : "") +
            '<div class="pp-tags">' + tags + "</div>" +
            (imgs.length > 1
              ? '<button type="button" class="pp-arrow prev" data-arrow="-1" aria-label="Previous">&#8249;</button>' +
                '<button type="button" class="pp-arrow next" data-arrow="1" aria-label="Next">&#8250;</button>' +
                '<span class="pp-count" id="ppCount">' + (shot + 1) + " / " + imgs.length + "</span>"
              : "") +
            '<button type="button" class="pp-zoom" data-zoom aria-label="Zoom">' + ICON_ZOOM + "</button>" +
          "</div>" +
        "</div>" +
        '<div class="pp-info">' +
          '<p class="pp-kicker">' + t(cat[0]) + "</p>" +
          "<h1>" + esc(name) + "</h1>" +
          (p.sku ? '<div class="pp-sku">' + t("Product code") + ": <span>" + esc(p.sku) + "</span></div>" : "") +
          '<div class="pp-price"><b class="now' + (sale ? " sale" : "") + '">' + money(p.price) + "</b>" +
            (sale ? "<s>" + money(p.oldPrice) + '</s><span class="pp-save">' + t("You save") + " " + money(p.oldPrice - p.price) + "</span>" : "") +
          "</div>" +
          colorsHtml + sizesHtml +
          '<div class="pp-block"><div class="pp-label">' + t("Quantity") + "</div>" +
            '<div class="pp-qtyrow"><div class="pp-qty">' +
              '<button type="button" data-q="-1" aria-label="Decrease">&minus;</button><span>' + qty + '</span><button type="button" data-q="1" aria-label="Increase">+</button>' +
            "</div>" + (low ? '<small class="pp-low">' + low + "</small>" : "") + "</div></div>" +
          '<div class="pp-subtotal">' + t("Subtotal") + ": <b>" + money(p.price * qty) + "</b></div>" +
          '<div class="pp-msg" id="ppMsg" role="alert"></div>' +
          '<div class="pp-actions">' +
            '<button type="button" class="pp-add" id="ppAdd"' + (inStock ? "" : " disabled") + ">" + t(inStock ? "Add to cart" : "Sold out") + "</button>" +
            '<button type="button" class="fav-btn pp-fav' + (fav ? " active" : "") + '" data-id="' + p.id + '" aria-label="Add to favorites" aria-pressed="' + fav + '">' + ICON_HEART + "</button>" +
          "</div>" +
          '<button type="button" class="pp-buy" id="ppBuy"' + (inStock ? "" : " disabled") + ">" + t("Buy it now") + "</button>" +
          '<button type="button" class="pp-guide" data-guide>' + ICON_RULER + "<span>" + t("Size guide") + "</span></button>" +
          (desc ? '<div class="pp-desc"><h3>' + t("Description") + "</h3><p>" + esc(desc).replace(/\n/g, "<br>") + "</p></div>" : "") +
          '<a class="pp-help" href="https://wa.me/201012185500" target="_blank" rel="noopener">' + t("Need help choosing a size? Message us on WhatsApp") + "</a>" +
        "</div>" +
      "</div>" +
      (related.length ? '<section class="pp-more"><h2>' + t("You may also like") + '</h2><div class="product-grid">' + related.map(productCard).join("") + "</div></section>" : "");

    document.title = name + " | QAYEM";
    translatePage();
  }

  // ----- photos -----
  function setShot() {
    const imgs = images();
    const main = document.getElementById("ppMain");
    if (main && imgs[shot]) main.src = imgs[shot];
    root.querySelectorAll(".pp-thumb").forEach((b, i) => b.classList.toggle("on", i === shot));
    const cnt = document.getElementById("ppCount");
    if (cnt) cnt.textContent = (shot + 1) + " / " + imgs.length;
  }
  function step(d) {
    const n = images().length;
    if (n < 2) return;
    shot = (shot + d + n) % n;
    setShot();
  }

  function lightbox(src) {
    if (!src) return;
    const m = document.createElement("div");
    m.className = "pp-lightbox";
    m.innerHTML = '<button type="button" class="pp-lb-x" aria-label="Close">&times;</button><img alt="">';
    m.querySelector("img").src = src;
    function close() { document.removeEventListener("keydown", onKey); m.remove(); }
    function onKey(ev) { if (ev.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    m.addEventListener("click", close);
    document.body.appendChild(m);
  }

  function guide() {
    const m = document.createElement("div");
    m.className = "pp-modal";
    m.innerHTML = '<div class="pp-modal-card" role="dialog" aria-modal="true"><button type="button" class="pp-modal-x" aria-label="Close">&times;</button><h3></h3><ul></ul><a class="pp-wa" target="_blank" rel="noopener"></a></div>';
    m.querySelector("h3").textContent = t("How to measure");
    m.querySelector("ul").innerHTML = [
      "Measure over light clothing and keep the tape snug, not tight.",
      "Between two sizes? Choose the bigger one for a relaxed modest fit.",
      "Not sure? Send us your height and weight and we will help you choose."
    ].map(s => "<li>" + esc(t(s)) + "</li>").join("");
    const wa = m.querySelector(".pp-wa");
    wa.href = "https://wa.me/201012185500";
    wa.textContent = t("Need help choosing a size? Message us on WhatsApp");
    function close() { document.removeEventListener("keydown", onKey); m.remove(); }
    function onKey(ev) { if (ev.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    m.querySelector(".pp-modal-x").addEventListener("click", close);
    m.addEventListener("click", function (ev) { if (ev.target === m) close(); });
    document.body.appendChild(m);
  }

  // ----- buying -----
  function add(goBag) {
    const msg = document.getElementById("ppMsg");
    if (p.sizes.length && !size) {
      msg.textContent = t("Please select a size");
      const box = document.getElementById("ppSizes");
      if (box) {
        box.classList.remove("shake");
        void box.offsetWidth;
        box.classList.add("shake");
        box.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    msg.textContent = "";
    const c = p.colors[ci];
    addToCart(Number(p.id), { size: size, color: c ? c.name : "", qty: qty });
    if (goBag) { window.location.href = "bag.html"; return; }
    const btn = document.getElementById("ppAdd");
    btn.textContent = t("Added to cart");
    btn.classList.add("done");
    setTimeout(function () { btn.textContent = t("Add to cart"); btn.classList.remove("done"); }, 1600);
  }

  // ----- clicks -----
  root.addEventListener("click", function (e) {
    const el = e.target;
    let b;
    if ((b = el.closest("[data-shot]"))) { shot = Number(b.dataset.shot); setShot(); return; }
    if ((b = el.closest("[data-arrow]"))) { step(Number(b.dataset.arrow)); return; }
    if (el.closest("[data-zoom]")) { lightbox(images()[shot]); return; }
    if ((b = el.closest("[data-color]"))) { ci = Number(b.dataset.color); shot = 0; if (size && stockOf(size) <= 0) size = ""; qty = Math.min(qty, maxQty()) || 1; render(); return; }
    if ((b = el.closest("[data-size]"))) { size = b.dataset.size; qty = Math.min(qty, maxQty()) || 1; render(); return; }
    if ((b = el.closest("[data-q]"))) { qty = Math.max(1, Math.min(maxQty(), qty + Number(b.dataset.q))); render(); return; }
    if (el.closest("#ppAdd")) { add(false); return; }
    if (el.closest("#ppBuy")) { add(true); return; }
    if (el.closest("[data-guide]")) { guide(); return; }
    if ((b = el.closest(".add-btn"))) { addFromCard(b.dataset.id); return; }
  });

  // zoom follows the mouse, swipe changes the photo on a phone
  root.addEventListener("mousemove", function (e) {
    const st = e.target.closest("#ppStage");
    const img = document.getElementById("ppMain");
    if (!st || !img) return;
    const r = st.getBoundingClientRect();
    img.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + "% " + ((e.clientY - r.top) / r.height * 100) + "%";
  });
  let tx = null;
  root.addEventListener("touchstart", function (e) { if (e.target.closest("#ppStage")) tx = e.touches[0].clientX; }, { passive: true });
  root.addEventListener("touchend", function (e) {
    if (tx == null) return;
    const dx = e.changedTouches[0].clientX - tx;
    tx = null;
    if (Math.abs(dx) > 45) step(dx < 0 ? 1 : -1);
  });

  document.addEventListener("products-ready", function () { loaded = true; render(); });
})();

/* ===== PRODUCT CARDS OPEN THE PRODUCT PAGE ===== */
document.addEventListener("click", function (e) {
  if (e.target.closest(".fav-btn, .add-btn")) return;
  const card = e.target.closest(".product-card");
  if (card) window.location.href = "product.html?id=" + card.dataset.id;
});

/* ===== PAYMENT PAGE (checkout) ===== */
(function () {
  const root = document.getElementById("payRoot");
  if (!root || !db) return;

  const esc = escHtml;
  const $ = id => document.getElementById(id);
  const money = n => Number(n).toLocaleString("en-US") + " " + t("EGP");
  const WA = "https://wa.me/201012185500";

  const COUNTRIES = QAYEM_COUNTRIES;   // [name, ISO, phone code]
  const GOVS = QAYEM_GOVS;

  const ICONS = {
    card: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/><circle cx="16" cy="13.5" r="1.2"/></svg>',
    bank: '<svg viewBox="0 0 24 24"><path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18h2"/></svg>'
  };
  const METHODS = [
    { id: "paymob_link", title: "Visa / Mastercard", sub: "Pay with your card on Paymob's secure page", online: false, egyptOnly: false, icon: ICONS.card, chips: true },
    { id: "card", title: "Visa / Mastercard", sub: "Pay securely online with your card", online: true, egyptOnly: false, icon: ICONS.card, chips: true },
    { id: "instapay", title: "InstaPay", sub: "Send the amount from your InstaPay app", online: false, egyptOnly: true, icon: ICONS.bank },
    { id: "wallet_transfer", title: "Wallet transfer", sub: "Send to our mobile wallet number", online: false, egyptOnly: true, icon: ICONS.wallet }
  ];
  const DEFAULT_PAYLINK = "https://accept.paymob.com/payme/qayem-store";

  let cfg = {}, session = null, profile = {}, lines = [];
  let inited = false, productsReady = false, busy = false, done = false;
  let method = "", proofFile = null;
  const f = { name: "", email: "", phone: "", country: "Egypt", gov: "", city: "", postal: "", address: "", notes: "", ref: "" };

  const isEg = () => f.country === "Egypt";
  const cInfo = () => COUNTRIES.find(c => c[0] === f.country) || COUNTRIES[0];
  const isOnline = m => m === "card" || m === "wallet_online";
  const shipFor = () => Number(isEg() ? cfg.ship_egypt : cfg.ship_abroad) || 0;
  const subtotal = () => lines.reduce((a, l) => a + l.item.qty * Number(l.p.price), 0);
  const total = () => subtotal() + shipFor();

  function fullPhone() {
    const v = f.phone.trim();
    const digits = v.replace(/\D/g, "");
    if (!digits) return "";
    if (v.startsWith("+")) return "+" + digits;
    if (digits.startsWith("00")) return "+" + digits.slice(2);
    return cInfo()[2] + digits.replace(/^0+/, "");
  }

  function buildLines() {
    lines = getCart()
      .map(item => ({ item: item, p: products.find(p => Number(p.id) === Number(item.id)) }))
      .filter(l => l.p);
  }
  function lineImg(l) {
    const c = l.p.colors.find(x => x.name === l.item.color);
    return (c && Array.isArray(c.images) && c.images[0]) || l.p.image;
  }

  function methodsList() {
    const auto = cfg.card_enabled === "true";
    return METHODS.filter(m => (!m.egyptOnly || isEg()) &&
      (m.id === "paymob_link" ? !auto : m.online ? auto : true)).map(function (m) {
      let on = true, why = "";
      if (m.id === "paymob_link") { on = !!cfg.paymob_link; why = "Not available yet"; }
      else if (m.online) { on = cfg.card_enabled === "true"; why = "Coming soon"; }
      else if (m.id === "instapay") { on = !!cfg.instapay_address; why = "Not available yet"; }
      else if (m.id === "wallet_transfer") { on = !!cfg.wallet_number; why = "Not available yet"; }
      return Object.assign({ on: on, why: why }, m);
    });
  }

  // read what the customer typed, so nothing is lost when the page redraws
  function sync() {
    const map = { name: "payName", email: "payEmail", phone: "payPhone", city: "payCity", postal: "payPostal", address: "payAddress", notes: "payNotes", gov: "payGov", ref: "payRef" };
    Object.keys(map).forEach(function (k) { const el = $(map[k]); if (el) f[k] = el.value; });
    const c = $("payCountry");
    if (c) f.country = c.value;
  }

  function err(msg) {
    const box = $("payErr");
    if (!box) return;
    box.textContent = msg ? t(msg) : "";
    if (msg) box.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  // ---------- pages ----------
  function loginView() {
    root.innerHTML =
      '<div class="pay-msg"><div class="pay-msg-icon">' + ICONS.card + "</div>" +
      "<h2>" + t("Please log in to continue") + "</h2>" +
      "<p>" + t("Your order is saved in your account so you can follow it.") + "</p>" +
      '<div class="pay-msg-actions"><a class="pay-submit" href="login.html">' + t("Log in") + '</a>' +
      '<a class="pay-ghost" href="signup.html">' + t("Create an account") + "</a></div></div>";
    translatePage();
  }

  function emptyView() {
    root.innerHTML =
      '<div class="pay-msg"><h2>' + t("Your bag is empty") + "</h2>" +
      '<div class="pay-msg-actions"><a class="pay-submit" href="index.html">' + t("Continue shopping") + "</a></div></div>";
    translatePage();
  }

  function successView(order, m) {
    done = true;
    localStorage.removeItem("pendingOrder");
    root.innerHTML =
      '<div class="pay-msg pay-done"><div class="pay-check"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
      "<h2>" + t("Thank you for your order!") + "</h2>" +
      '<p class="pay-done-num">' + t("Order") + " #" + esc(order.order_number) + "</p>" +
      "<p>" + (isOnline(m)
        ? t("Your payment is confirmed. You can follow your order any time.")
        : t("We received your payment details. We will confirm your payment shortly and update your order.")) + "</p>" +
      '<div class="pay-done-total"><small>' + t("Total") + "</small><b>" + money(order.total) + "</b></div>" +
      '<div class="pay-msg-actions"><a class="pay-submit" href="orders.html">' + t("View my orders") + "</a>" +
      '<a class="pay-ghost" href="index.html">' + t("Continue shopping") + "</a></div></div>";
    window.scrollTo({ top: 0, behavior: "smooth" });
    translatePage();
  }

  function failedView(order, text) {
    done = true;
    root.innerHTML =
      '<div class="pay-msg"><div class="pay-msg-icon bad">!</div>' +
      "<h2>" + t("The payment did not go through") + "</h2>" +
      "<p>" + esc(text || t("Your order is saved. You can try the payment again.")) + "</p>" +
      '<div class="pay-msg-actions"><button type="button" class="pay-submit" id="payRetry">' + t("Try the payment again") + "</button>" +
      '<a class="pay-ghost" href="orders.html">' + t("View my orders") + "</a></div></div>";
    $("payRetry").addEventListener("click", function () { goOnline(order, order.payment_method || "card"); });
    translatePage();
  }

  // ---------- online payment (Paymob) ----------
  async function fnError(error) {
    try { const b = await error.context.json(); if (b && b.error) return b.error; } catch (e) {}
    return error.message || "Something went wrong";
  }

  async function goOnline(order, m) {
    root.innerHTML = '<p class="pay-loading">' + t("Opening the secure payment page...") + "</p>";
    translatePage();
    const r = await db.functions.invoke("paymob-checkout", { body: { order_id: order.id, method: m } });
    if (r.error || !r.data || !(r.data.url || r.data.iframe)) {
      failedView(order, r.error ? await fnError(r.error) : "");
      return;
    }
    localStorage.setItem("pendingOrder", String(order.id));
    if (r.data.iframe) { embedView(order, r.data.iframe); return; }
    window.location.href = r.data.url;
  }

  // the Paymob card box shown inside the QAYEM page
  function embedView(order, src) {
    done = true;
    root.innerHTML =
      '<div class="pay-embed"><h2>' + t("Pay securely") + " · " + money(order.total) + "</h2>" +
      '<iframe src="' + esc(src) + '" title="Paymob" allow="payment"></iframe>' +
      '<p class="pay-embed-note">' + t("Your card details go straight to Paymob. QAYEM never sees or stores them.") + "</p></div>";
    translatePage();
    let tries = 0;
    const timer = setInterval(async function () {
      tries++;
      const r = await db.from("orders").select("*").eq("id", order.id).maybeSingle();
      const o = r.data;
      if (o && o.payment_status === "paid") { clearInterval(timer); successView(o, o.payment_method); }
      else if (o && o.payment_status === "failed") { clearInterval(timer); failedView(o, ""); }
      else if (tries > 400) clearInterval(timer);
    }, 3000);
  }

  // the customer comes back from the payment page
  async function statusView() {
    done = true;
    const id = localStorage.getItem("pendingOrder");
    root.innerHTML = '<p class="pay-loading">' + t("Confirming your payment...") + "</p>";
    translatePage();
    if (!id) { emptyView(); return; }
    for (let i = 0; i < 8; i++) {
      const r = await db.from("orders").select("*").eq("id", id).maybeSingle();
      const o = r.data;
      if (o && o.payment_status === "paid") { successView(o, o.payment_method); return; }
      if (o && o.payment_status === "failed") { failedView(o, ""); return; }
      await new Promise(res => setTimeout(res, 2500));
    }
    root.innerHTML =
      '<div class="pay-msg"><h2>' + t("We are still confirming your payment") + "</h2>" +
      "<p>" + t("This can take a few minutes. Your order status will update by itself.") + "</p>" +
      '<div class="pay-msg-actions"><a class="pay-submit" href="orders.html">' + t("View my orders") + "</a></div></div>";
    translatePage();
  }

  // ---------- the checkout form ----------
  function detailsHtml(m) {
    if (!m) return "";
    if (isOnline(m)) {
      return '<div class="pay-box"><p>' + t("You will open Paymob's secure payment page. QAYEM never sees or stores your card or wallet details.") + "</p></div>";
    }
    if (m === "paymob_link") {
      return '<div class="pay-box">' +
        '<p class="pay-box-title">' + t("Pay") + " <b>" + money(total()) + "</b> " + t("on Paymob's secure page:") + "</p>" +
        '<a class="pay-link" href="' + esc(cfg.paymob_link) + '" target="_blank" rel="noopener">' + t("Open Paymob payment page") + " ↗</a>" +
        '<ol class="pay-how"><li>' + t("Open the Paymob page and enter the exact amount above.") + "</li>" +
          "<li>" + t("Pay with your Visa or Mastercard.") + "</li>" +
          "<li>" + t("Come back here, write the transaction number or add a screenshot, then place your order.") + "</li></ol>" +
        '<label class="pay-field"><span>' + t("Transaction / reference number") + '</span><input id="payRef" type="text" autocomplete="off" value="' + esc(f.ref) + '"></label>' +
        '<label class="pay-file"><input id="payProof" type="file" accept="image/*" hidden><span class="pay-file-btn">' + t("Add payment screenshot") + "</span>" +
          '<span class="pay-file-name" id="payProofName">' + (proofFile ? esc(proofFile.name) : t("Optional if you wrote the number")) + "</span></label>" +
        "</div>";
    }
    const isIpa = m === "instapay";
    const acc = isIpa ? cfg.instapay_address : cfg.wallet_number;
    const name = isIpa ? cfg.instapay_name : cfg.wallet_name;
    return '<div class="pay-box">' +
      '<p class="pay-box-title">' + t("Send exactly") + " <b>" + money(total()) + "</b> " + t("to:") + "</p>" +
      '<div class="pay-acc"><div><small>' + t(isIpa ? "InstaPay address" : "Wallet number") + "</small><b>" + esc(acc) + "</b></div>" +
        '<button type="button" class="pay-copy" data-copy="' + esc(acc) + '">' + t("Copy") + "</button></div>" +
      (name ? '<div class="pay-acc"><div><small>' + t(isIpa ? "Account name" : "Wallet") + "</small><b>" + esc(name) + "</b></div></div>" : "") +
      '<ol class="pay-how"><li>' + t(isIpa ? "Open your InstaPay app and send the amount." : "Open your wallet app and send the amount.") + "</li>" +
        "<li>" + t("Write the transaction number below, or add a screenshot.") + "</li>" +
        "<li>" + t("We confirm your payment and start preparing your order.") + "</li></ol>" +
      '<label class="pay-field"><span>' + t("Transaction / reference number") + '</span><input id="payRef" type="text" autocomplete="off" value="' + esc(f.ref) + '"></label>' +
      '<label class="pay-file"><input id="payProof" type="file" accept="image/*" hidden><span class="pay-file-btn">' + t("Add payment screenshot") + "</span>" +
        '<span class="pay-file-name" id="payProofName">' + (proofFile ? esc(proofFile.name) : t("Optional if you wrote the number")) + "</span></label>" +
      "</div>";
  }

  function render() {
    if (!productsReady || !inited || done) return;
    buildLines();
    if (!lines.length) { emptyView(); return; }

    const list = methodsList();
    if (method === "card" && !list.some(m => m.id === "card")) method = "paymob_link";
    if (!list.some(m => m.id === method && m.on)) { const first = list.find(m => m.on); method = first ? first.id : ""; }
    const ship = shipFor();
    const ar = currentLang === "ar";

    const methodsHtml = list.map(m =>
      '<label class="pay-method' + (m.on ? "" : " off") + (method === m.id ? " on" : "") + '">' +
        '<input type="radio" name="payMethod" value="' + m.id + '"' + (m.on ? "" : " disabled") + (method === m.id ? " checked" : "") + ">" +
        '<span class="pay-m-icon">' + m.icon + "</span>" +
        '<span class="pay-m-text"><b>' + t(m.title) + "</b><small>" + t(m.sub) + "</small>" +
          (m.chips ? '<span class="pay-chips"><i>VISA</i><i>Mastercard</i></span>' : "") + "</span>" +
        (m.on ? "" : "<em>" + t(m.why) + "</em>") +
      "</label>").join("");

    const abroadNote = (!isEg() && !list.some(m => m.on))
      ? '<div class="pay-note">' + t("International card payments open very soon. Message us on WhatsApp and we will arrange your order.") +
        ' <a href="' + WA + '" target="_blank" rel="noopener">WhatsApp</a></div>'
      : "";

    const govField = isEg()
      ? '<select id="payGov"><option value="">' + t("Choose governorate") + "</option>" +
        GOVS.map(g => '<option value="' + g + '"' + (f.gov === g ? " selected" : "") + ">" + g + "</option>").join("") + "</select>"
      : '<input id="payGov" type="text" autocomplete="address-level1" value="' + esc(f.gov) + '">';

    const items = lines.map(function (l) {
      const name = esc((ar && l.p.nameAr) || l.p.name);
      const opts = [l.item.size ? t("Size") + ": " + t(l.item.size) : "", l.item.color ? t("Color") + ": " + l.item.color : ""].filter(Boolean).map(esc).join(" · ");
      const img = lineImg(l);
      return '<li><div class="pay-thumb">' + (img ? '<img src="' + esc(img) + '" alt="" onerror="this.remove()">' : "") + "<em>" + l.item.qty + "</em></div>" +
        '<div class="pay-li"><b>' + name + "</b>" + (opts ? "<small>" + opts + "</small>" : "") + "</div>" +
        "<span>" + money(Number(l.p.price) * l.item.qty) + "</span></li>";
    }).join("");

    root.innerHTML =
      '<ol class="pay-steps"><li class="done"><i>&#10003;</i>' + t("Bag") + "</li><li class=\"now\"><i>2</i>" + t("Checkout") + "</li><li><i>3</i>" + t("Done") + "</li></ol>" +
      '<div class="pay-grid">' +
      '<form class="pay-form" id="payForm" novalidate>' +
        '<section class="pay-card"><h2><i>1</i>' + t("Contact") + "</h2>" +
          '<div class="pay-row">' +
            '<label class="pay-field"><span>' + t("Full name") + '</span><input id="payName" type="text" autocomplete="name" value="' + esc(f.name) + '"></label>' +
            '<label class="pay-field"><span>' + t("Email") + '</span><input id="payEmail" type="email" autocomplete="email" value="' + esc(f.email) + '"></label>' +
          "</div>" +
          '<label class="pay-field"><span>' + t("Phone number") + '</span><div class="pay-phone"><b>' + (cInfo()[2] || "+") + '</b><input id="payPhone" type="tel" autocomplete="tel" value="' + esc(f.phone) + '"></div></label>' +
        "</section>" +
        '<section class="pay-card"><h2><i>2</i>' + t("Delivery") + "</h2>" +
          '<div class="pay-row">' +
            '<label class="pay-field"><span>' + t("Country") + '</span><select id="payCountry">' +
              COUNTRIES.map(c => '<option value="' + esc(c[0]) + '"' + (f.country === c[0] ? " selected" : "") + ">" + esc(countryLabel(c)) + "</option>").join("") + "</select></label>" +
            '<label class="pay-field"><span>' + t(isEg() ? "Governorate" : "State / Region") + "</span>" + govField + "</label>" +
          "</div>" +
          '<div class="pay-row">' +
            '<label class="pay-field"><span>' + t("City") + '</span><input id="payCity" type="text" autocomplete="address-level2" value="' + esc(f.city) + '"></label>' +
            '<label class="pay-field"><span>' + t("Postal / ZIP code") + '</span><input id="payPostal" type="text" autocomplete="postal-code" value="' + esc(f.postal) + '"></label>' +
          "</div>" +
          '<label class="pay-field"><span>' + t("Street, building, apartment") + '</span><input id="payAddress" type="text" autocomplete="street-address" value="' + esc(f.address) + '"></label>' +
          '<label class="pay-field"><span>' + t("Notes for delivery (optional)") + '</span><textarea id="payNotes" rows="2">' + esc(f.notes) + "</textarea></label>" +
        "</section>" +
        '<section class="pay-card"><h2><i>3</i>' + t("Payment") + "</h2>" +
          '<div class="pay-methods" id="payMethods">' + methodsHtml + "</div>" + abroadNote +
          '<div id="payDetails">' + detailsHtml(method) + "</div>" +
        "</section>" +
        '<div class="pay-error" id="payErr" role="alert"></div>' +
        '<button type="submit" class="pay-submit" id="paySubmit"' + (method ? "" : " disabled") + ">" + t("Place order") + " · " + money(total()) + "</button>" +
        '<p class="pay-secure"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>' + t("Your details are sent over a secure connection.") + "</p>" +
      "</form>" +
      '<aside class="pay-summary"><h2>' + t("Order summary") + "</h2><ul>" + items + "</ul>" +
        '<div class="pay-sum"><span>' + t("Subtotal") + "</span><b>" + money(subtotal()) + "</b></div>" +
        '<div class="pay-sum"><span>' + t("Delivery") + "</span><b>" + (ship ? money(ship) : t("Free")) + "</b></div>" +
        '<div class="pay-sum total"><span>' + t("Total") + "</span><b>" + money(total()) + "</b></div>" +
        '<a class="pay-edit" href="bag.html">' + t("Edit bag") + "</a>" +
        '<a class="pay-help" href="' + WA + '" target="_blank" rel="noopener">' + t("Need help? Message us on WhatsApp") + "</a>" +
      "</aside></div>";
    translatePage();
  }

  // ---------- events ----------
  root.addEventListener("change", function (e) {
    if (e.target.id === "payCountry") {
      sync();
      f.gov = "";
      render();
      return;
    }
    if (e.target.name === "payMethod") {
      sync();
      method = e.target.value;
      render();
      return;
    }
    if (e.target.id === "payProof") {
      const file = e.target.files[0];
      proofFile = file && file.type.startsWith("image/") && file.size <= 10 * 1024 * 1024 ? file : null;
      $("payProofName").textContent = proofFile ? proofFile.name : t("Optional if you wrote the number");
    }
  });

  root.addEventListener("click", function (e) {
    const c = e.target.closest("[data-copy]");
    if (!c) return;
    try { navigator.clipboard.writeText(c.dataset.copy); } catch (x) {}
    c.textContent = t("Copied");
    setTimeout(function () { c.textContent = t("Copy"); }, 1400);
  });

  function shrinkImg(file, max) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement("canvas");
        cv.width = Math.round(img.width * k);
        cv.height = Math.round(img.height * k);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        cv.toBlob(b => b ? resolve(b) : reject(new Error("Could not read the image")), "image/jpeg", 0.85);
      };
      img.onerror = () => reject(new Error("Could not read the image"));
      img.src = url;
    });
  }

  root.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (busy) return;
    sync();
    err("");

    const phone = fullPhone();
    if (!f.name.trim()) return err("Please enter your full name.");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return err("Please enter a valid email.");
    if (phone.replace(/\D/g, "").length < 8) return err("Please enter a valid phone number.");
    if (isEg() && !f.gov) return err("Please choose your governorate.");
    if (!f.city.trim()) return err("Please enter your city.");
    if (f.address.trim().length < 5) return err("Please enter your full address.");
    if (!method) return err("Please choose a payment method.");
    if (!isOnline(method) && !f.ref.trim() && !proofFile) return err("Please write the transaction number or add a screenshot.");

    busy = true;
    const btn = $("paySubmit");
    btn.classList.add("loading");
    btn.disabled = true;

    try {
      let proofPath = null;
      if (!isOnline(method) && proofFile) {
        const blob = await shrinkImg(proofFile, 1400);
        proofPath = session.user.id + "/" + (crypto.randomUUID ? crypto.randomUUID() : Date.now()) + ".jpg";
        const up = await db.storage.from("payment-proofs").upload(proofPath, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
      }

      const res = await db.rpc("place_order", {
        p_items: lines.map(l => ({ id: Number(l.p.id), size: l.item.size || "", color: l.item.color || "", qty: l.item.qty })),
        p_name: f.name.trim(),
        p_phone: phone,
        p_email: f.email.trim(),
        p_country: f.country,
        p_country_code: cInfo()[1],
        p_governorate: f.gov.trim(),
        p_city: f.city.trim(),
        p_address: f.address.trim() + (f.postal.trim() ? ", " + f.postal.trim() : ""),
        p_notes: f.notes.trim(),
        p_method: method,
        p_reference: f.ref.trim(),
        p_proof: proofPath || ""
      });
      if (res.error) throw res.error;

      const order = res.data;
      saveCart([]);
      updateCartCount();
      busy = false;
      if (isOnline(method)) { await goOnline(order, method); return; }
      successView(order, method);
    } catch (ex) {
      busy = false;
      btn.classList.remove("loading");
      btn.disabled = false;
      err(ex.message || "Something went wrong. Please try again.");
    }
  });

  // ---------- start ----------
  document.addEventListener("products-ready", function () { productsReady = true; render(); });

  (async function () {
    const s = await db.auth.getSession();
    session = s.data.session;
    if (!session) { done = true; loginView(); return; }

    const sets = await db.from("shop_settings").select("key, value");
    (sets.data || []).forEach(x => { cfg[x.key] = x.value; });
    if (!cfg.paymob_link) cfg.paymob_link = DEFAULT_PAYLINK;

    const p = await db.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
    profile = p.data || {};
    f.name = profile.full_name || "";
    f.email = profile.email || session.user.email || "";
    const pc = COUNTRIES.find(c => c[0] === profile.country);
    if (pc) f.country = pc[0];
    let ph = String(profile.phone || "").replace(/[\s()-]/g, "");
    const dial = (COUNTRIES.find(c => c[0] === f.country) || COUNTRIES[0])[2];
    if (ph.startsWith(dial)) ph = ph.slice(dial.length);
    f.phone = ph;
    f.address = profile.address || "";
    f.city = profile.city || "";
    f.postal = profile.postal_code || "";
    f.gov = profile.governorate || "";
    if (profile.payment_method) method = profile.payment_method;

    inited = true;
    if (new URLSearchParams(window.location.search).has("success")) { statusView(); return; }
    render();
  })();
})();


loadProducts();

/* ===== product photo protection (a deterrent only) + small styles for per-colour stock ===== */
(function () {
  const st = document.createElement("style");
  st.textContent = "img{-webkit-user-drag:none;user-drag:none;-webkit-touch-callout:none}" +
    ".pp-swatch.out{opacity:.45}" +
    ".px-cstock{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}.px-cstock small{width:100%;opacity:.7}";
  document.head.appendChild(st);
  document.addEventListener("contextmenu", function (e) { if (e.target.tagName === "IMG") e.preventDefault(); });
  document.addEventListener("dragstart", function (e) { if (e.target.tagName === "IMG") e.preventDefault(); });
})();

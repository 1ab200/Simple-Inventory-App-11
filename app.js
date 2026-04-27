// ===== Firebase Config =====
const firebaseConfig = {
  apiKey: "AIzaSyCB2jJOtWhroq9_d5KoJlpZPaPRr5oQpqg",
  authDomain: "consumablesinventory-baaad.firebaseapp.com",
  projectId: "consumablesinventory-baaad",
  storageBucket: "consumablesinventory-baaad.appspot.com",
  messagingSenderId: "471410189313",
  appId: "1:471410189313:web:213683135cf782a4614c00",
  measurementId: "G-MS31BSPK7C"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();


let products = JSON.parse(localStorage.getItem("products")) || [];
let categories = JSON.parse(localStorage.getItem("categories")) || [];
let editIndex = null;
let selectedCategory = null;
let searchTimeout = null;
let lowStockCategory = null;

function getFilteredProducts() {
  let base = products;

  if (selectedCategory) {
    base = base.filter(p => p.category === selectedCategory);
  }

  return base;
}

// تعريف الحقول
const pName = document.getElementById("pName");
const pQty = document.getElementById("pQty");
const pPrice = document.getElementById("pPrice");
const pCategory = document.getElementById("pCategory");
const pImage = document.getElementById("pImage");

// التنقل بين الصفحات
function showPage(page) {
  document.getElementById("productsPage").classList.remove("active");
  document.getElementById("categoriesPage").classList.remove("active");

  if (page === "products") {
    document.getElementById("productsPage").classList.add("active");
    renderProducts(); // فقط هنا
  } else {
    document.getElementById("categoriesPage").classList.add("active");
    renderCategories(); // فقط هنا
  }
}

// فتح الفورم
document.getElementById("addProductBtn").onclick = () => {
  editIndex = null;
  pName.value = "";
  pQty.value = "";
  pPrice.value = "";
  pCategory.value = "";
  pImage.value = "";
  fillCategoryDropdown();
  document.getElementById("productForm").style.display = "flex";
};

// إغلاق الفورم
function closeForm() {
  document.getElementById("productForm").style.display = "none";
}

// ملء Dropdown الأصناف
function fillCategoryDropdown() {
  pCategory.innerHTML = `<option value="">اختر الصنف</option>`;
  categories.forEach(cat => {
    pCategory.innerHTML += `<option value="${cat}">${cat}</option>`;
  });
}

// حفظ (إضافة / تعديل)
function saveProduct() {
  if (!pName.value || !pQty.value || !pPrice.value || !pCategory.value || (!pImage.files[0] && editIndex === null)) {
    alert("⚠️ الرجاء ملء جميع الحقول واختيار صورة!");
    return;
  }

  if (pImage.files[0]) {
    resizeImage(pImage.files[0], 200, 200, function(compressedData) {
      saveProductData(compressedData);
    });
  } else {
    saveProductData(products[editIndex].image);
  }
}

function saveProductData(imageData) {
  // ضغط الصورة للعرض (صغيرة جداً لتجنب تعليق التطبيق)
  function resizeImage(dataUrl, maxWidth = 100, maxHeight = 100, callback) {
    const img = new Image();
    img.onload = function () {
      let canvas = document.createElement("canvas");
      let ctx = canvas.getContext("2d");

      let ratio = Math.min(maxWidth / img.width, maxHeight / img.height);
      canvas.width = img.width * ratio;
      canvas.height = img.height * ratio;

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      callback(canvas.toDataURL("image/jpeg", 0.6)); // JPEG مضغوط
    };
    img.src = dataUrl;
  }

  resizeImage(imageData, 100, 100, function (smallImage) {
    let product = {
      name: pName.value,
      qty: pQty.value,
      price: pPrice.value,
      category: pCategory.value,
      image: smallImage, // هذا المخزن في LocalStorage
      fullImage: imageData // النسخة الأصلية الكبيرة للتصدير أو النسخ الاحتياطي
    };

    if (editIndex !== null) {
      products[editIndex] = product;
      editIndex = null;
    } else {
      products.push(product);
    }

    // خزن فقط النسخة الصغيرة في LocalStorage
    const lightweightProducts = products.map(p => ({
      name: p.name,
      qty: p.qty,
      price: p.price,
      category: p.category,
      image: p.image // النسخة المصغرة فقط
    }));

    localStorage.setItem("products", JSON.stringify(lightweightProducts));

    if (product.qty < 10) alert("⚠️ انتبه: هذا المنتج قرب يخلص");

    closeForm();
    renderProducts();
  });
}


// عرض المنتجات
function renderProducts(listToRender = null) {
 
  let list = document.getElementById("productsList");
  list.innerHTML = "";

  const productsToShow = listToRender || getFilteredProducts();

 productsToShow.forEach((p, i) => {
   const actualIndex = products.indexOf(p); // ✅ الحل هون

    list.innerHTML += `
      <div class="item" style="position:relative;">
        <div style="display:flex; align-items:center;">
          ${p.image ? `<img src="${p.image}" alt="${p.name}" 
style="width:50px;height:50px;border-radius:5px;margin-left:10px;cursor:pointer;"
onclick="openImagePreview('${p.fullImage || p.image}')">` : ''}
          <div>
            <b>${p.name}</b><br>
            كمية: <span class="${p.qty < 10 ? 'low' : ''}">${p.qty}</span> | سعر: ${p.price} | صنف: ${p.category}
          </div>
        </div>
        <button class="dots" onclick="toggleDropdown('p-${actualIndex}')">⋮</button>
        <div id="dropdown-p-${actualIndex}" class="dropdown" style="display:none; position:absolute; right:0; top:35px; background:#2e2e2e; border-radius:5px; box-shadow:0 2px 5px rgba(0,0,0,0.3); z-index:10;">
          <button onclick="editProduct(${actualIndex})" style="display:block; width:100%; padding:5px 10px; border:none; background:yellow; color:black; cursor:pointer; text-align:left;">تعديل</button>
          <button onclick="deleteProduct(${actualIndex})" style="display:block; width:100%; padding:5px 10px; border:none; background:red; color:white; cursor:pointer; text-align:left;">حذف</button>
        </div>
      </div>
    `;
  });
}

// البحث في المنتجات
const searchInput = document.querySelector("#productsPage .search");
searchInput.addEventListener("input", function () {
  clearTimeout(searchTimeout);

  searchTimeout = setTimeout(() => {
    const query = this.value.toLowerCase();

    let baseList = products;

    // ✅ إذا إحنا بوضع قارب على الانتهاء لصنف
    if (lowStockCategory) {
      baseList = products.filter(p =>
        p.category === lowStockCategory && Number(p.qty) < 10
      );
    }
    // ✅ إذا في صنف عادي
    else if (selectedCategory) {
      baseList = products.filter(p =>
        p.category === selectedCategory
      );
    }

    const filtered = baseList.filter(p =>
      p.name.toLowerCase().includes(query)
    );

    renderProducts(filtered);
  }, 150);
});

// Dropdown
function toggleDropdown(id) {
  const dropdown = document.getElementById(`dropdown-${id}`);
  if (dropdown.style.display === "none" || dropdown.style.display === "") {
    document.querySelectorAll(".dropdown").forEach(d => d.style.display = "none");
    dropdown.style.display = "block";
  } else {
    dropdown.style.display = "none";
  }
}

document.addEventListener("click", function(e) {
  if (!e.target.classList.contains("dots")) {
    document.querySelectorAll(".dropdown").forEach(d => d.style.display = "none");
  }
});

// حذف
function deleteProduct(index) {
  if (confirm("متأكد من الحذف؟")) {
    products.splice(index, 1);
    localStorage.setItem("products", JSON.stringify(products));
    renderProducts();
  }
}

// تعديل
function editProduct(index) {
  let p = products[index];
  editIndex = index;

  fillCategoryDropdown(); // أول شي عبّي الخيارات

  pName.value = p.name;
  pQty.value = p.qty;
  pPrice.value = p.price;

  // مهم جداً: نخليها بعد تعبئة الدروب داون
  setTimeout(() => {
    pCategory.value = p.category;
  }, 0);

  pImage.value = "";

  document.getElementById("productForm").style.display = "flex";
}
function changeQty(amount) {
  let current = parseInt(pQty.value) || 0;

  current += amount;

  if (current < 0) current = 0; // ما ينزل تحت الصفر

  pQty.value = current;
}

// طباعة
function printProducts() {
  let content = `
    <h2 style="text-align:center;">تقرير جرد المستهلكات</h2>
    <table style="width:100%; border-collapse:collapse; direction:rtl; font-family:Arial;">
      <tr>
        <th style="border:1px solid #000; padding:6px; background:#ff8c00; color:white;">اسم المنتج</th>
        <th style="border:1px solid #000; padding:6px; background:#ff8c00; color:white;">الكمية</th>
        <th style="border:1px solid #000; padding:6px; background:#ff8c00; color:white;">السعر</th>
        <th style="border:1px solid #000; padding:6px; background:#ff8c00; color:white;">الصنف</th>
        <th style="border:1px solid #000; padding:6px; background:#ff8c00; color:white;">الصورة</th>
      </tr>
  `;

  products.forEach(p => {
    content += `
      <tr>
        <td style="border:1px solid #000; padding:6px;">${p.name}</td>
        <td style="border:1px solid #000; padding:6px;">${p.qty}</td>
        <td style="border:1px solid #000; padding:6px;">${p.price}</td>
        <td style="border:1px solid #000; padding:6px;">${p.category}</td>
        <td style="border:1px solid #000; padding:6px;">
          ${p.image ? `<img src="${p.image}" style="width:50px;height:50px;">` : '—'}
        </td>
      </tr>
    `;
  });

  content += `</table>`;

  const originalContent = document.body.innerHTML;

  document.body.innerHTML = content;

  window.print();

  document.body.innerHTML = originalContent;
  location.reload();
}

// ===== الأصناف =====
const addCategoryBtn = document.querySelector("#categoriesPage .header button");
addCategoryBtn.onclick = () => {
  const catName = prompt("اكتب اسم الصنف الجديد:");
  if (!catName) return;

  if (!categories.includes(catName)) {
    categories.push(catName);
    localStorage.setItem("categories", JSON.stringify(categories));
    renderCategories();
    fillCategoryDropdown();
  } else {
    alert("هذا الصنف موجود مسبقاً!");
  }
};

function renderCategories(listToRender = null) {
  const list = document.getElementById("categoriesList");
  list.innerHTML = "";

  const categoriesToShow = listToRender || categories;

  categoriesToShow.forEach((cat, index) => {
    list.innerHTML += `
      <div class="item" style="position:relative;">
        <span class="catName" data-cat="${cat}" style="cursor:pointer;">${cat}</span>
        <button class="dots" onclick="toggleDropdown('c-${index}')">⋮</button>

        <div id="dropdown-c-${index}" class="dropdown" style="display:none; position:absolute; right:0; top:35px; background:#2e2e2e; border-radius:5px; box-shadow:0 2px 5px rgba(0,0,0,0.3); z-index:10;">
          
          <button onclick="editCategory(${index})" 
          style="display:block; width:100%; padding:5px 10px; border:none; background:yellow; color:black; cursor:pointer; text-align:left;">
          تعديل
          </button>

          <button onclick="deleteCategory(${index})" 
          style="display:block; width:100%; padding:5px 10px; border:none; background:red; color:white; cursor:pointer; text-align:left;">
          حذف
          </button>

          <button onclick="showLowStockByCategory('${cat}')" 
          style="display:block; width:100%; padding:5px 10px; border:none; background:orange; color:black; cursor:pointer; text-align:left;">
          ⚠️ قارب على الانتهاء
          </button>

        </div>
      </div>
    `;
  });
}

document.addEventListener("click", function (e) {
  if (e.target.classList.contains("catName")) {
    showProductsByCategory(e.target.dataset.cat);
  }
});

const catSearchInput = document.getElementById("catSearch");
catSearchInput.addEventListener("input", function () {
  const query = this.value.toLowerCase();
  const filtered = categories.filter(cat => cat.toLowerCase().includes(query));
  renderCategories(filtered);
});

function showProductsByCategory(catName) {
  selectedCategory = catName;
  showPage('products');
  renderProducts(); // بدون فلترة إضافية
}

function showAllProducts() {
  selectedCategory = null;
  lowStockCategory = null; // مهم

  document.querySelector("#productsPage .search").value = "";
  renderProducts(products);
}

function deleteCategory(index) {
  if (confirm("متأكد من حذف الصنف؟")) {
    const removedCat = categories.splice(index, 1)[0];
    localStorage.setItem("categories", JSON.stringify(categories));

    products = products.filter(p => p.category !== removedCat);
    localStorage.setItem("products", JSON.stringify(products));

    renderCategories();
    renderProducts();
  }
}

function editCategory(index) {
  const newName = prompt("اكتب الاسم الجديد للصنف:", categories[index]);
  if (!newName) return;

  if (!categories.includes(newName)) {
    const oldName = categories[index];
    categories[index] = newName;
    localStorage.setItem("categories", JSON.stringify(categories));

    products.forEach(p => {
      if (p.category === oldName) p.category = newName;
    });
    localStorage.setItem("products", JSON.stringify(products));

    renderCategories();
    renderProducts();
  } else {
    alert("هذا الاسم موجود مسبقاً!");
  }
}

// أول تشغيل
renderProducts();
renderCategories();

// تشغيل النسخ التلقائي بعد ثانيتين
window.addEventListener("load", () => {
  setTimeout(() => {
    autoBackupIfNeeded();
  }, 2000);
});


// ===== القائمة الجانبية =====
const menuBtn = document.getElementById("menuBtn");
const sideMenu = document.getElementById("sideMenu");
const sideOverlay = document.getElementById("sideOverlay");
const excelInput = document.getElementById("excelInput");

menuBtn.onclick = () => {
  sideMenu.classList.add("active");
  sideOverlay.classList.add("active");
  document.body.classList.add("menu-open");
};

sideOverlay.onclick = () => {
  sideMenu.classList.remove("active");
  sideOverlay.classList.remove("active");
  document.body.classList.remove("menu-open");
};

// ===== Excel =====
function exportToExcel() {
  if (products.length === 0) {
    alert("لا يوجد منتجات للتصدير");
    return;
  }

  const data = products.map(p => ({
    الاسم: p.name,
    الكمية: p.qty,
    السعر: p.price,
    الصنف: p.category
    // نترك الصورة خارج الملف عشان الموبايل
  }));

  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Products");

  const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "products_backup.xlsx";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);

  alert("✅ تم إنشاء الملف بنجاح   ");
}





function importFromExcel() {
  excelInput.click();
}

excelInput.onchange = e => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = evt => {
    const data = new Uint8Array(evt.target.result);
    const workbook = XLSX.read(data, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const json = XLSX.utils.sheet_to_json(sheet);

    products = json.map(r => ({
      name: r["الاسم"] || "",
      qty: Number(r["الكمية"]) || 0,
      price: Number(r["السعر"]) || 0,
      category: r["الصنف"] || "",
      image: r["الصورة"] || "" // ✅ رجعنا الصورة
    }));

    localStorage.setItem("products", JSON.stringify(products));
    renderProducts();
    alert("تم الاستيراد بنجاح ✅");
  };
  reader.readAsArrayBuffer(file);
};


// ===== خروج =====
function exitApp() {
  if (confirm("هل تريد الخروج من البرنامج؟")) {
    window.close();
    alert("إذا لم تُغلق الصفحة، أغلقها يدويًا");
  }
}

const closeMenuBtn = document.getElementById("closeMenuBtn");

closeMenuBtn.addEventListener("click", function() {
  sideMenu.classList.remove("active");
  sideOverlay.classList.remove("active");
  document.body.classList.remove("menu-open");
});


if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("service-worker.js");
}

// ===== النسخ الاحتياطية المحسنة =====
function openBackupPage() {
  document.getElementById("backupPage").style.display = "flex";
}

function closeBackup() {
  document.getElementById("backupPage").style.display = "none";
}

function getBackupData() {
  return {
    products: JSON.parse(localStorage.getItem("products")) || [],
    categories: JSON.parse(localStorage.getItem("categories")) || []
  };
}

async function saveBackup() {
  const email = document.getElementById("backupEmail").value.trim();
  const msg = document.getElementById("backupMsg");

  // تحقق من البريد الإلكتروني
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    alert("⚠️ أدخل بريد إلكتروني صحيح!");
    return;
  }

  // تحقق من الاتصال بالإنترنت
  if (!navigator.onLine) {
    msg.textContent = "❌ لا يوجد اتصال بالإنترنت!";
    msg.className = "error";
    return;
  }

  try {
    const data = getBackupData();

    // تحقق من حجم الصور الكبيرة
    data.products = data.products.map(p => {
      if (p.image && p.image.length > 500000) { // أكثر من ~500KB
        console.warn(`⚠️ الصورة للمنتج "${p.name}" كبيرة جدًا وسيتم تجاهلها`);
        p.image = ""; // حذف الصورة لتجنب مشاكل التحميل
      }
      return p;
    });

    // رفع البيانات للفيريبيس
    await db.collection("backups").doc(email).set(data);

    msg.textContent = "✅ تمت المزامنة بنجاح!";
    msg.className = "success";

    // تحديث بيانات النسخة التلقائية
    function utf8ToB64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

localStorage.setItem("lastBackupHash", utf8ToB64(JSON.stringify(data)));



    
    localStorage.setItem("lastBackupDate", new Date().toDateString());
    let dailyCount = parseInt(localStorage.getItem("dailyBackupCount")) || 0;
    localStorage.setItem("dailyBackupCount", dailyCount + 1);

  } catch (err) {
    msg.textContent = "❌ فشلت العملية!";
    msg.className = "error";
    console.error(err);
  }
}

// ===== التعديل الجديد: استرجاع النسخة فورياً بدون Refresh =====
async function restoreBackup() {
  const email = document.getElementById("backupEmail").value.trim();
  const msg = document.getElementById("backupMsg");

  if (!email) {
    alert("⚠️ أدخل بريدك الإلكتروني أولاً!");
    return;
  }

  try {
    const doc = await db.collection("backups").doc(email).get();
    if (!doc.exists) {
      msg.textContent = "❌ لا توجد بيانات لهذا البريد!";
      msg.className = "error";
      return;
    }

    const data = doc.data();
    products = data.products || [];
    categories = data.categories || [];

    // تحديث LocalStorage فوراً
    localStorage.setItem("products", JSON.stringify(products));
    localStorage.setItem("categories", JSON.stringify(categories));

    // مسح العناصر القديمة ثم عرض النسخة الجديدة مباشرة
    document.getElementById("productsList").innerHTML = "";
    document.getElementById("categoriesList").innerHTML = "";

    // عرض المنتجات والأصناف
    renderProducts();
    renderCategories();

    msg.textContent = "✅ تم استرجاع البيانات بنجاح!";
    msg.className = "success";
  } catch (err) {
    msg.textContent = "❌ فشلت العملية!";
    msg.className = "error";
    console.error(err);
  }
}

function logoutBackup() {
  document.getElementById("backupEmail").value = "";
  document.getElementById("backupMsg").textContent = "تم تسجيل الخروج";
  document.getElementById("backupMsg").className = "success";
}

// ===== AUTO BACKUP SMART SYSTEM =====

async function autoBackupIfNeeded() {
  const email = document.getElementById("backupEmail").value.trim();
  if (!email) return;
  if (!navigator.onLine) return;

  const today = new Date().toDateString();

  const lastHash = localStorage.getItem("lastBackupHash");
  const lastDate = localStorage.getItem("lastBackupDate");
  let dailyCount = parseInt(localStorage.getItem("dailyBackupCount")) || 0;

  const currentData = JSON.stringify(getBackupData());
  const currentHash = btoa(currentData);

  // إذا البيانات ما تغيرت
  if (lastHash === currentHash) return;

  // إذا يوم جديد صفر العداد
  if (lastDate !== today) {
    dailyCount = 0;
  }

  // حد أقصى 5 مرات
  if (dailyCount >= 5) return;

  try {
    await db.collection("backups").doc(email).set(getBackupData());

    localStorage.setItem("lastBackupHash", currentHash);
    localStorage.setItem("lastBackupDate", today);
    localStorage.setItem("dailyBackupCount", dailyCount + 1);

    console.log("Auto Backup Done ✅");

  } catch (err) {
    console.error("Auto Backup Failed ❌", err);
  }
}


function utf8ToB64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}
  // كود ضغط الصور 
  function resizeImage(file, maxWidth, maxHeight, callback) {
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      let canvas = document.createElement('canvas');
      let ctx = canvas.getContext('2d');

      let ratio = Math.min(maxWidth / img.width, maxHeight / img.height);
      canvas.width = img.width * ratio;
      canvas.height = img.height * ratio;

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressedData = canvas.toDataURL('image/jpeg', 0.6); // جودة 60%
      callback(compressedData);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}


function openImagePreview(imageSrc) {
  const modal = document.getElementById("imagePreviewModal");
  const img = document.getElementById("previewImage");

  img.src = imageSrc;
  modal.style.display = "flex";
}

function closeImagePreview() {
  document.getElementById("imagePreviewModal").style.display = "none";
}



async function copyFixedProducts() {

  const myEmail = "abdalrhmankanaan9@gmail.com";
  const userEmail = "moodykanaan95@gmail.com";

  if (!navigator.onLine) {
    alert("❌ لا يوجد اتصال بالإنترنت");
    return;
  }

  try {
    const myDoc = await db.collection("backups").doc(myEmail).get();

    if (!myDoc.exists) {
      alert("❌ لا توجد بيانات في إيميل المصدر");
      return;
    }

    const myData = myDoc.data();

    await db.collection("backups").doc(userEmail).set(myData);

    alert("✅ تم نسخ المنتجات بنجاح");

  } catch (err) {
    console.error(err);
    alert("❌ حدث خطأ أثناء النسخ");
  }
}

async function syncWithManager() {
  const msg = document.getElementById("backupMsg");

  try {
    await copyFixedProducts(); // استدعاء نفس الفنكشن القديمة

    msg.textContent = "✅ تمت المزامنة مع المدير بنجاح!";
    msg.className = "success";

  } catch (err) {
    msg.textContent = "❌ فشلت المزامنة!";
    msg.className = "error";
    console.error(err);
  }
}
////////////////////////////////////////
function openQtyModal() {
  document.getElementById("qtyInput").value = "";
  document.getElementById("qtyModal").style.display = "flex";
}

function closeQtyModal() {
  document.getElementById("qtyModal").style.display = "none";
}

function applyQtyChange(type) {
  let changeValue = parseInt(document.getElementById("qtyInput").value);
  let current = parseInt(pQty.value) || 0;

  if (!changeValue || changeValue <= 0) {
    alert("⚠️ أدخل رقم صحيح");
    return;
  }

  if (type === "minus") {
    current -= changeValue;
  } else {
    current += changeValue;
  }

  if (current < 0) current = 0;

  pQty.value = current;

  closeQtyModal();
}

function showLowStock() {
  selectedCategory = null; // نشيل أي فلتر صنف
  document.querySelector("#productsPage .search").value = ""; // نفرغ البحث

  const lowProducts = products.filter(p => Number(p.qty) < 10);

  showPage('products'); // نروح لصفحة المنتجات
  renderProducts(lowProducts); // نعرضهم فقط
}


function showLowStockByCategory(catName) {
  lowStockCategory = catName; // نحفظ الصنف
  selectedCategory = null;

  document.querySelector("#productsPage .search").value = "";

  const filtered = products.filter(p => 
    p.category === catName && Number(p.qty) < 10
  );

  showPage('products');
  renderProducts(filtered);
}
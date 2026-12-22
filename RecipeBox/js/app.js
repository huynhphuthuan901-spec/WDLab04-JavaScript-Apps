/* =========================================================
   RecipeBox — app.js
   WDLab04 · Phần 2: ứng dụng quản lý công thức nấu ăn
   Kiến trúc giống ReadNest: trạng thái → render → sự kiện → dữ liệu ngoài
   ========================================================= */

/* ---------- 1. Hằng số và trạng thái ứng dụng ---------- */
const DATA_URL = "data/recipes.json";
const STORAGE_KEY = "recipebox.recipes";
const API_URL = "https://www.themealdb.com/api/json/v1/1/search.php?s=";
const CATEGORY_COLORS = {
  "Món chính": "#c8553d",
  "Món phụ": "#4f8a4b",
  "Tráng miệng": "#c4862b",
  "Đồ uống": "#3f74b5",
};

let recipes = [];                 // nguồn dữ liệu duy nhất
const filters = {                 // mọi điều kiện lọc gom vào một object
  keyword: "",
  category: "all",
  difficulty: "all",
  favoriteOnly: false,
  sort: "newest",
};

/* ---------- 2. Chọn phần tử DOM ---------- */
const grid = document.querySelector("#recipe-grid");
const stateBox = document.querySelector("#state-box");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const categoryFilter = document.querySelector("#category-filter");
const difficultyFilter = document.querySelector("#difficulty-filter");
const favoriteOnly = document.querySelector("#favorite-only");
const sortSelect = document.querySelector("#sort-select");
const form = document.querySelector("#recipe-form");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const servingsInput = document.querySelector("#servings");
const servingsOutput = document.querySelector("#servings-output");
const ingredientsInput = document.querySelector("#ingredients");
const ingredientCount = document.querySelector("#ingredient-count");
const dialog = document.querySelector("#recipe-dialog");
const dialogBody = document.querySelector("#dialog-body");
const toastBox = document.querySelector("#toast");

/* ---------- 3. Hàm tiện ích ---------- */
// Dữ liệu người dùng nhập luôn đi qua hàm này trước khi vào innerHTML
function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// 90 → "1 giờ 30 phút", 45 → "45 phút", 120 → "2 giờ"
function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} phút`;
  if (mins === 0) return `${hours} giờ`;
  return `${hours} giờ ${mins} phút`;
}

// Bỏ dấu + chữ thường để "pho" vẫn tìm ra "Phở"
function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replaceAll("đ", "d");
}

// Textarea → mảng nguyên liệu: tách dòng, cắt khoảng trắng, bỏ dòng trống
function parseIngredients(text) {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/* ---------- 4. Tạo HTML cho MỘT card ---------- */
function createRecipeCard(recipe) {
  const color = CATEGORY_COLORS[recipe.category] || "#7a6a5a";
  return `
    <article class="recipe-card" data-id="${recipe.id}">
      <div class="card-top" style="background:${color}">
        <span class="badge">${escapeHTML(recipe.category)}</span>
        <button class="fav-btn ${recipe.favorite ? "on" : ""}" type="button" data-action="favorite"
          aria-pressed="${recipe.favorite}" aria-label="Yêu thích">${recipe.favorite ? "♥" : "♡"}</button>
      </div>
      <div class="card-body">
        <h3>${escapeHTML(recipe.name)}</h3>
        <p class="cuisine">${escapeHTML(recipe.cuisine)} · ${recipe.servings} người</p>
        <ul class="card-meta">
          <li>⏱ ${formatTime(recipe.time)}</li>
          <li class="level" data-level="${escapeHTML(recipe.difficulty)}">${escapeHTML(recipe.difficulty)}</li>
          <li>${recipe.ingredients.length} nguyên liệu</li>
        </ul>
      </div>
      <div class="card-actions">
        <button type="button" data-action="detail">Chi tiết</button>
        <button type="button" data-action="edit">Sửa</button>
        <button type="button" data-action="delete">Xóa</button>
      </div>
    </article>`;
}

/* ---------- 5. Lọc + sắp xếp tập trung một chỗ ---------- */
function getVisibleRecipes() {
  const keyword = normalize(filters.keyword.trim());

  const result = recipes.filter((recipe) => {
    const searchText = normalize(`${recipe.name} ${recipe.ingredients.join(" ")}`);
    const matchKeyword = searchText.includes(keyword);
    const matchCategory = filters.category === "all" || recipe.category === filters.category;
    const matchDifficulty = filters.difficulty === "all" || recipe.difficulty === filters.difficulty;
    const matchFavorite = !filters.favoriteOnly || recipe.favorite;
    return matchKeyword && matchCategory && matchDifficulty && matchFavorite;
  });

  switch (filters.sort) {
    case "name":
      result.sort((a, b) => a.name.localeCompare(b.name, "vi"));
      break;
    case "time":
      result.sort((a, b) => a.time - b.time);
      break;
    default: // newest: id lớn = thêm sau
      result.sort((a, b) => b.id - a.id);
  }
  return result;
}

/* ---------- 6. Render danh sách và thống kê ---------- */
function renderList() {
  const visible = getVisibleRecipes();
  resultCount.textContent = `${visible.length}/${recipes.length} món`;

  if (visible.length === 0) {
    grid.innerHTML = "";
    showState("empty", "Không có món nào khớp điều kiện. Thử bỏ bớt bộ lọc nhé!");
    return;
  }
  hideState();
  grid.innerHTML = visible.map(createRecipeCard).join("");
}

function renderStats() {
  const total = recipes.length;
  const favorites = recipes.filter((r) => r.favorite).length;
  const quick = recipes.filter((r) => r.time <= 30).length;
  const totalTime = recipes.reduce((sum, r) => sum + r.time, 0);
  const avg = total ? Math.round(totalTime / total) : 0;

  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-favorite").textContent = favorites;
  document.querySelector("#stat-quick").textContent = quick;
  document.querySelector("#stat-avg").textContent = total ? formatTime(avg) : "—";
}

// Gọi mỗi khi dữ liệu đổi: lưu rồi vẽ lại mọi phần phụ thuộc dữ liệu
function refresh() {
  saveRecipes();
  renderStats();
  renderList();
}

/* ---------- 7. Trạng thái: đang tải / lỗi / rỗng ---------- */
function showState(type, message) {
  stateBox.hidden = false;
  stateBox.className = `state ${type}`;
  if (type === "loading") {
    stateBox.innerHTML = `<div class="spinner"></div><p>${message}</p>`;
  } else if (type === "error") {
    stateBox.innerHTML = `<p>⚠ ${message}</p><button class="btn btn-primary" id="retry-btn" type="button">Thử lại</button>`;
    document.querySelector("#retry-btn").addEventListener("click", loadRecipes);
  } else {
    stateBox.innerHTML = `<p>${message}</p>`;
  }
}

function hideState() {
  stateBox.hidden = true;
}

/* ---------- 8. Tải JSON bằng fetch + async/await ---------- */
async function loadRecipes() {
  showState("loading", "Đang tải sổ công thức…");
  grid.innerHTML = "";
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) {
      throw new Error(`Máy chủ trả về mã ${res.status}`);
    }
    recipes = await res.json();
    refresh();
    toast(`Đã tải ${recipes.length} công thức`);
  } catch (error) {
    console.warn("Lỗi tải dữ liệu:", error.message);
    resultCount.textContent = "0 món";
    showState("error", `Không tải được dữ liệu (${error.message}). Hãy mở bằng Live Server và kiểm tra tên file JSON.`);
  }
}

/* ---------- 9. localStorage ---------- */
function saveRecipes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes));
}

function loadFromStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return false;            // chưa lưu lần nào
  try {
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return false;
    recipes = parsed;
    return true;
  } catch {
    return false;                              // dữ liệu hỏng → tải lại từ JSON
  }
}

/* ---------- 10. Sự kiện lọc: input, click (delegation), change ---------- */
searchInput.addEventListener("input", (event) => {
  filters.keyword = event.target.value;
  renderList();
});

categoryFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  categoryFilter.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === chip));
  filters.category = chip.dataset.category;
  renderList();
});

difficultyFilter.addEventListener("change", () => {
  filters.difficulty = difficultyFilter.value;
  renderList();
});

favoriteOnly.addEventListener("change", () => {
  filters.favoriteOnly = favoriteOnly.checked;
  renderList();
});

sortSelect.addEventListener("change", () => {
  filters.sort = sortSelect.value;
  renderList();
});

/* ---------- 11. Phím tắt: keydown ---------- */
document.addEventListener("keydown", (event) => {
  const typing = ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName);
  if (event.key === "/" && !typing) {
    event.preventDefault();                    // không gõ dấu / vào ô
    searchInput.focus();
  } else if (event.key === "Escape" && event.target === searchInput) {
    searchInput.value = "";
    filters.keyword = "";
    renderList();
  }
});

/* ---------- 12. Một listener cho mọi nút trên mọi card (delegation) ---------- */
grid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const id = Number(button.closest(".recipe-card").dataset.id);
  const recipe = recipes.find((r) => r.id === id);
  if (!recipe) return;

  switch (button.dataset.action) {
    case "favorite": toggleFavorite(recipe); break;
    case "detail": openDetail(recipe); break;
    case "edit": startEdit(recipe); break;
    case "delete": deleteRecipe(recipe); break;
  }
});

/* ---------- 13. Cập nhật / xóa trong mảng ---------- */
function toggleFavorite(recipe) {
  recipe.favorite = !recipe.favorite;
  refresh();
  toast(recipe.favorite ? `♥ Đã thích “${recipe.name}”` : `Bỏ thích “${recipe.name}”`);
}

function deleteRecipe(recipe) {
  if (!confirm(`Xóa “${recipe.name}” khỏi sổ công thức?`)) return;
  recipes = recipes.filter((r) => r.id !== recipe.id);
  refresh();
  toast("Đã xóa 1 công thức");
}

/* ---------- 14. Hộp thoại chi tiết ---------- */
function openDetail(recipe) {
  const items = recipe.ingredients.map((item) => `<li>${escapeHTML(item)}</li>`).join("");
  dialogBody.innerHTML = `
    <div class="card-top" style="background:${CATEGORY_COLORS[recipe.category] || "#7a6a5a"}">
      <span class="badge">${escapeHTML(recipe.category)}</span>
    </div>
    <div class="modal-content">
      <h2>${escapeHTML(recipe.name)} ${recipe.favorite ? "♥" : ""}</h2>
      <dl>
        <dt>Ẩm thực</dt><dd>${escapeHTML(recipe.cuisine)}</dd>
        <dt>Thời gian</dt><dd>${formatTime(recipe.time)}</dd>
        <dt>Độ khó</dt><dd>${escapeHTML(recipe.difficulty)}</dd>
        <dt>Khẩu phần</dt><dd>${recipe.servings} người</dd>
      </dl>
      <h3>Nguyên liệu (${recipe.ingredients.length})</h3>
      <ul class="ingredient-list">${items}</ul>
      <p class="note">${escapeHTML(recipe.note || "Chưa có ghi chú.")}</p>
    </div>`;
  dialog.showModal();
}

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close(); // bấm ra ngoài nội dung
});

/* ---------- 15. Phản hồi tức thì trong form ---------- */
servingsInput.addEventListener("input", () => {
  servingsOutput.textContent = servingsInput.value;
});

ingredientsInput.addEventListener("input", () => {
  ingredientCount.textContent = parseIngredients(ingredientsInput.value).length;
});

/* ---------- 16. Validation ---------- */
function validate(data) {
  const errors = {};
  if (data.name.length < 2) errors.name = "Tên món cần ít nhất 2 ký tự.";
  if (data.category === "") errors.category = "Hãy chọn loại món.";
  if (data.cuisine === "") errors.cuisine = "Hãy chọn ẩm thực.";
  if (!Number.isInteger(data.time) || data.time < 1 || data.time > 1440) {
    errors.time = "Thời gian là số nguyên từ 1 đến 1440 phút.";
  }
  if (data.difficulty === "") errors.difficulty = "Hãy chọn độ khó.";
  if (data.ingredients.length === 0) errors.ingredients = "Nhập ít nhất 1 nguyên liệu.";
  return errors;
}

function showErrors(errors) {
  form.querySelectorAll(".error").forEach((el) => {
    const field = el.dataset.errorFor;
    el.textContent = errors[field] || "";
    form.elements[field].classList.toggle("invalid", Boolean(errors[field]));
  });
}

// Sửa ô đang báo lỗi → lỗi của riêng ô đó biến mất (input + change cho select)
["input", "change"].forEach((type) => {
  form.addEventListener(type, (event) => {
    const errorEl = form.querySelector(`[data-error-for="${event.target.name}"]`);
    if (errorEl) {
      errorEl.textContent = "";
      event.target.classList.remove("invalid");
    }
  });
});

/* ---------- 17. Submit: thêm mới hoặc cập nhật ---------- */
form.addEventListener("submit", (event) => {
  event.preventDefault();                      // chặn tải lại trang

  const fd = new FormData(form);
  const data = {
    name: fd.get("name").trim(),
    category: fd.get("category"),
    cuisine: fd.get("cuisine"),
    time: Number(fd.get("time")),
    difficulty: fd.get("difficulty"),
    servings: Number(fd.get("servings")),
    favorite: fd.get("favorite") === "on",
    ingredients: parseIngredients(fd.get("ingredients")),
    note: fd.get("note").trim(),
  };

  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    form.querySelector(".invalid").focus();
    return;
  }

  const editingId = Number(fd.get("id"));
  if (editingId) {
    const recipe = recipes.find((r) => r.id === editingId);
    Object.assign(recipe, data);               // ghi đè thuộc tính đã sửa
    toast(`Đã cập nhật “${recipe.name}”`);
  } else {
    recipes.push({ id: Date.now(), ...data });
    toast(`Đã thêm “${data.name}”`);
  }
  form.reset();
  refresh();
  document.querySelector("#recipes").scrollIntoView();
});

/* ---------- 18. Chế độ sửa ---------- */
function startEdit(recipe) {
  const f = form.elements;
  f.id.value = recipe.id;
  f.name.value = recipe.name;
  f.category.value = recipe.category;
  f.cuisine.value = recipe.cuisine;
  f.time.value = recipe.time;
  f.difficulty.value = recipe.difficulty;
  f.servings.value = recipe.servings;
  f.favorite.checked = recipe.favorite;
  f.ingredients.value = recipe.ingredients.join("\n");
  f.note.value = recipe.note || "";
  servingsOutput.textContent = recipe.servings;
  ingredientCount.textContent = recipe.ingredients.length;

  formTitle.textContent = `Sửa công thức: ${recipe.name}`;
  submitBtn.textContent = "✓ Lưu thay đổi";
  showErrors({});
  document.querySelector("#recipe-form-section").scrollIntoView();
  f.name.focus();
}

// Nút "Làm mới form" và form.reset() → quay về chế độ thêm mới
form.addEventListener("reset", () => {
  setTimeout(() => {                           // chờ trình duyệt xóa giá trị xong
    form.elements.id.value = "";
    formTitle.textContent = "Thêm công thức mới";
    submitBtn.textContent = "＋ Thêm vào sổ";
    servingsOutput.textContent = servingsInput.value;
    ingredientCount.textContent = "0";
    showErrors({});
  });
});

/* ---------- 19. Toast ---------- */
let toastTimer;
function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2500);
}

/* ---------- 20. Public API: TheMealDB ---------- */
const exploreForm = document.querySelector("#explore-form");
const exploreInput = document.querySelector("#explore-input");
const exploreState = document.querySelector("#explore-state");
const exploreList = document.querySelector("#explore-list");
let exploreResults = [];

// Đổi tên vùng của TheMealDB sang 4 giá trị ẩm thực của ứng dụng
function mapCuisine(area) {
  if (area === "Vietnamese") return "Việt Nam";
  const asia = ["Chinese", "Japanese", "Thai", "Indian", "Malaysian", "Filipino"];
  const europe = ["British", "French", "Italian", "Spanish", "Greek", "Dutch", "Irish", "Polish", "Portuguese", "Croatian"];
  if (asia.includes(area)) return "Châu Á";
  if (europe.includes(area)) return "Châu Âu";
  return "Khác";
}

// Một object "meal" của API → object đúng cấu trúc recipes.json
function mealToRecipe(meal) {
  const ingredients = Array.from({ length: 20 }, (_, i) => meal[`strIngredient${i + 1}`])
    .filter((x) => x && x.trim())
    .map((x) => x.trim());
  return {
    name: meal.strMeal,
    category: meal.strCategory === "Dessert" ? "Tráng miệng" : meal.strCategory === "Side" ? "Món phụ" : "Món chính",
    cuisine: mapCuisine(meal.strArea),
    time: 45,
    difficulty: "Vừa",
    servings: 2,
    favorite: false,
    ingredients,
    note: `Thêm từ TheMealDB (${meal.strArea || "không rõ vùng"}).`,
    thumb: `${meal.strMealThumb}/preview`,
    area: meal.strArea || "—",
  };
}

function showExploreState(type, html) {
  exploreState.hidden = false;
  exploreState.className = `state ${type}`;
  exploreState.innerHTML = html;
}

exploreForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const keyword = exploreInput.value.trim();
  if (!keyword) {
    showExploreState("", "<p>Nhập một từ khóa trước khi tìm.</p>");
    return;
  }

  exploreList.innerHTML = "";
  showExploreState("loading", `<div class="spinner"></div><p>Đang gọi TheMealDB…</p>`);
  try {
    const res = await fetch(API_URL + encodeURIComponent(keyword));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();             // { meals: [...] } hoặc { meals: null }

    if (!json.meals) {
      showExploreState("", `<p>Không tìm thấy món nào cho “${escapeHTML(keyword)}”.</p>`);
      return;
    }
    exploreResults = json.meals.slice(0, 8).map(mealToRecipe);
    exploreState.hidden = true;
    exploreList.innerHTML = exploreResults.map((item, index) => `
      <li>
        <img src="${escapeHTML(item.thumb)}" alt="Ảnh món ${escapeHTML(item.name)}" loading="lazy">
        <div class="info">
          <strong>${escapeHTML(item.name)}</strong>
          <span>${escapeHTML(item.area)} · ${item.ingredients.length} nguyên liệu</span>
        </div>
        <button class="btn btn-ghost btn-small" type="button" data-index="${index}">＋ Thêm</button>
      </li>`).join("");
  } catch (error) {
    showExploreState("error", `<p>⚠ Không gọi được API (${escapeHTML(error.message)}). Kiểm tra kết nối mạng rồi thử lại.</p>`);
  }
});

// Delegation lần 2: nút Thêm trong danh sách kết quả API
exploreList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button) return;
  const { thumb, area, ...recipe } = exploreResults[Number(button.dataset.index)];
  recipes.push({ id: Date.now(), ...recipe });
  button.disabled = true;
  button.textContent = "✓ Đã thêm";
  refresh();
  toast(`Đã thêm “${recipe.name}” vào sổ`);
});

/* ---------- 21. Khôi phục dữ liệu gốc ---------- */
document.querySelector("#reset-data").addEventListener("click", () => {
  if (!confirm("Xóa mọi thay đổi và tải lại dữ liệu gốc từ recipes.json?")) return;
  localStorage.removeItem(STORAGE_KEY);
  loadRecipes();
});

/* ---------- 22. Khởi động ---------- */
if (loadFromStorage()) {
  refresh();
} else {
  loadRecipes();
}

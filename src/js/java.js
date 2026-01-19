/* =
   API MANAGER
= */
class NutriAPI {
  static MEALS_BASE = "https://www.themealdb.com/api/json/v1/1";
  static PRODUCTS_BASE = "https://world.openfoodfacts.org";

  static async fetchMeals(query = "") {
    const res = await fetch(`${this.MEALS_BASE}/search.php?s=${query}`);
    const data = await res.json();
    return data.meals || [];
  }

  static async fetchMealDetails(id) {
    const res = await fetch(`${this.MEALS_BASE}/lookup.php?i=${id}`);
    const data = await res.json();
    return data.meals ? data.meals[0] : null;
  }

  static async searchProducts(query) {
    const res = await fetch(
      `${this.PRODUCTS_BASE}/cgi/search.pl?search_terms=${query}&json=1`
    );
    const data = await res.json();
    return data.products || [];
  }
}

/* =
    STORAGE
= */
class Storage {
  static getLog() {
    return JSON.parse(localStorage.getItem("foodlog")) || [];
  }

  static saveToLog(item) {
    const log = this.getLog();
    const entry = {
      ...item,
      id: Date.now(),
      date: new Date().toLocaleDateString(),
    };
    log.push(entry);
    localStorage.setItem("foodlog", JSON.stringify(log));
    return entry;
  }

  static clearLog() {
    localStorage.removeItem("foodlog");
  }
}

/* =
   APP
= */
class NutriPlanApp {
  constructor() {
    // UI Elements
    this.sections = {
      meals: document.getElementById("all-recipes-section"),
      details: document.getElementById("meal-details"),
      products: document.getElementById("products-section"),
      foodlog: document.getElementById("foodlog-section"),
      filters: document.getElementById("search-filters-section"),
      categories: document.getElementById("meal-categories-section"),
    };
    this.recipesGrid = document.getElementById("recipes-grid");
    this.searchInput = document.getElementById("search-input");
    this.productsGrid = document.getElementById("products-grid");

    this.searchTimeout = null;
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.handleRouting();
    this.loadMeals();
  }

  setupEventListeners() {
    // Search
    this.searchInput.addEventListener("input", (e) => {
      clearTimeout(this.searchTimeout);
      this.searchTimeout = setTimeout(() => {
        this.loadMeals(e.target.value);
      }, 500);
    });

    document.querySelectorAll(".nav-link").forEach((link, index) => {
      const pages = ["meals", "products", "foodlog"];
      link.onclick = (e) => {
        e.preventDefault();
        this.showSection(pages[index]);
      };
    });

    // Search Button
    const productBtn = document.getElementById("search-product-btn");
    if (productBtn) {
      productBtn.onclick = () => this.handleProductSearch();
    }

    window.onpopstate = () => this.handleRouting();
  }

  showSection(name) {
    Object.values(this.sections).forEach((sec) => {
      if (sec) sec.style.display = "none";
    });

    if (name === "meals") {
      this.sections.meals.style.display = "block";
      this.sections.filters.style.display = "block";
      this.sections.categories.style.display = "block";
    } else if (this.sections[name]) {
      this.sections[name].style.display = "block";
    }

    window.history.pushState(null, "", `#${name}`);
  }

  handleRouting() {
    const hash = location.hash.replace("#", "") || "meals";
    this.showSection(hash);
  }

  /* --- Meals Logic --- */
  async loadMeals(query = "") {
    this.recipesGrid.innerHTML = `<div class="col-span-full text-center">Loading Recipes...</div>`;
    const meals = await NutriAPI.fetchMeals(query);
    this.renderMeals(meals);
  }

  renderMeals(meals) {
    this.recipesGrid.innerHTML = "";
    if (meals.length === 0) {
      this.recipesGrid.innerHTML = `<div class="col-span-full text-center text-red-500">No results found.</div>`;
      return;
    }

    meals.forEach((meal) => {
      const card = document.createElement("div");
      card.className =
        "recipe-card bg-white rounded-xl shadow cursor-pointer transition hover:scale-105";
      card.innerHTML = `
                <img src="${meal.strMealThumb}" class="h-40 w-full object-cover rounded-t-xl">
                <div class="p-4">
                    <h3 class="font-bold truncate">${meal.strMeal}</h3>
                    <p class="text-sm text-gray-500">${meal.strCategory} • ${meal.strArea}</p>
                </div>
            `;
      card.onclick = () => this.openMealDetails(meal.idMeal);
      this.recipesGrid.appendChild(card);
    });

    const countText = document.getElementById("recipes-count");
    if (countText) countText.innerText = `${meals.length} Recipes Found`;
  }

  async openMealDetails(id) {
    this.showSection("details");
    const meal = await NutriAPI.fetchMealDetails(id);
    if (!meal) return;

    const detailsView = this.sections.details;
    detailsView.querySelector("img").src = meal.strMealThumb;
    detailsView.querySelector("h1").innerText = meal.strMeal;

    const logBtn = document.getElementById("log-meal-btn");
    logBtn.onclick = () => {
      Storage.saveToLog({
        name: meal.strMeal,
        calories: 450,
        protein: 25,
        carbs: 40,
        fat: 12,
      });
      alert("Meal added to your Food Log! ✅");
    };
  }

  /* --- Products Logic --- */
  async handleProductSearch() {
    const query = document.getElementById("product-search-input").value;
    if (!query) return;

    this.productsGrid.innerHTML = "Searching products...";
    const products = await NutriAPI.searchProducts(query);
    this.renderProducts(products.slice(0, 12));
  }

  renderProducts(products) {
    this.productsGrid.innerHTML = "";
    products.forEach((p) => {
      const card = document.createElement("div");
      card.className = "product-card bg-white p-4 rounded-xl shadow border";
      card.innerHTML = `
                <h3 class="font-bold text-sm truncate">${
                  p.product_name || "Unknown"
                }</h3>
                <p class="text-xs text-gray-500">${p.brands || "No Brand"}</p>
                <div class="mt-2 text-xs">
                    <span class="text-emerald-600 font-bold">${
                      p.nutriments?.energy_kcal_100g || 0
                    } kcal</span>
                </div>
                <button class="w-full mt-3 bg-emerald-50 text-emerald-600 py-1 rounded-lg font-bold hover:bg-emerald-500 hover:text-white transition">
                    Add to Log
                </button>
            `;
      card.querySelector("button").onclick = () => {
        Storage.saveToLog({
          name: p.product_name,
          calories: p.nutriments?.energy_kcal_100g || 0,
          protein: p.nutriments?.proteins_100g || 0,
          carbs: p.nutriments?.carbohydrates_100g || 0,
          fat: p.nutriments?.fat_100g || 0,
        });
        alert("Product Added! 🥤");
      };
      this.productsGrid.appendChild(card);
    });
  }
}

// Start  Application
const app = new NutriPlanApp();
https://drive.google.com/file/d/1SHw8QHyEH5bV8dl40MnZjmt--BhVCDnn/view?usp=sharing
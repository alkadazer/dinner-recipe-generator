console.log("script.js підключено");

const RANDOM_MEAL_URL = "https://www.themealdb.com/api/json/v1/1/random.php";
const BASE_API_URL = "https://www.themealdb.com/api/json/v1/1";
const FAVORITES_STORAGE_KEY = "favoriteRecipes";

const DB_NAME = "DinnerRecipesDB";
const DB_VERSION = 1;
const STORE_NAME = "favorites";
const MIGRATION_FLAG_KEY = "favoritesMigrated";

// Таблиця клієнтських маршрутів SPA
const ROUTES = [
  { path: "/", view: "home" },
  { path: "/favorites", view: "favorites" },
  { path: "/recipe/:id", view: "detail" },
];

function matchRoute(path) {
  const pathParts = path.split("/").filter(Boolean);

  for (const route of ROUTES) {
    const routeParts = route.path.split("/").filter(Boolean);
    if (routeParts.length !== pathParts.length) continue;

    const params = {};
    const isMatch = routeParts.every((part, i) => {
      if (part.startsWith(":")) {
        params[part.slice(1)] = decodeURIComponent(pathParts[i]);
        return true;
      }
      return part === pathParts[i];
    });

    if (isMatch) {
      return { view: route.view, params };
    }
  }

  return null;
}

function getCurrentHashPath() {
  const rawHash = window.location.hash.slice(1);
  if (!rawHash) return "/";
  return rawHash.startsWith("/") ? rawHash : `/${rawHash}`;
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function addFavoriteToDB(item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllFavoritesFromDB() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function deleteFavoriteFromDB(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function migrateFromLocalStorageIfNeeded() {
  const alreadyMigrated = localStorage.getItem(MIGRATION_FLAG_KEY) === "true";
  const dbItems = await getAllFavoritesFromDB();

  if (!alreadyMigrated && dbItems.length === 0) {
    const legacyItems = loadFromLocalStorage();
    for (const item of legacyItems) {
      await addFavoriteToDB(item);
    }
    localStorage.setItem(MIGRATION_FLAG_KEY, "true");
  }
}

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

function saveToLocalStorage(items) {
  localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(items));
}

function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.error("Пошкоджені дані в localStorage:", error);
    return [];
  }
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Помилка сервера: ${response.status}`);
  }

  return await response.json();
}

const RandomRecipeCard = {
  props: {
    recipe: {
      type: Object,
      required: true,
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
  },
  emits: ["add-favorite"],
  template: `
    <article class="current-recipe" :class="{ vegetarian: recipe.type === 'Vegetarian' }">
      <h3 class="current-recipe__title">{{ recipe.name }}</h3>
      <p class="current-recipe__meta">
        Категорія: {{ recipe.type }} | Кухня: {{ recipe.area }} | Час: ~{{ recipe.timeMinutes }} хв
      </p>
      <img
        v-if="recipe.image"
        class="current-recipe__img"
        :src="recipe.image"
        :alt="recipe.name"
      />
      <p class="current-recipe__instructions">{{ recipe.instructions }}</p>
      <button
        type="button"
        class="secondary-button"
        style="margin-top: 18px;"
        :disabled="isFavorite"
        @click="$emit('add-favorite', recipe)"
      >
        {{ isFavorite ? "В улюблених ✓" : "Додати в улюблені" }}
      </button>
    </article>
  `,
};

Vue.createApp({
  components: {
    RandomRecipeCard,
  },
  data() {
    return {
      currentPath: "/",
      currentView: "home",
      routeParams: {},
      selectedRecipe: null,
      isDetailLoading: false,
      currentRecipe: null,
      favorites: [],
      generatedCount: 0,
      vegOnly: false,
      selectedArea: "all",
      isLoading: false,
      statusMessage: "",
      isError: false,
      canvasCtx: null,
      animationFrameId: null,
      spinnerAngle: 0,
    };
  },
  computed: {
    isCurrentFavorite() {
      if (!this.currentRecipe) return false;
      return this.favorites.some((item) => item.id === this.currentRecipe.id);
    },
  },
  async mounted() {
    const canvas = document.querySelector("#mixing-canvas");
    if (canvas) {
      this.canvasCtx = canvas.getContext("2d");
    }

    try {
      await migrateFromLocalStorageIfNeeded();
      await this.refreshFavorites();
    } catch (error) {
      console.error("Помилка ініціалізації IndexedDB:", error);
      this.isError = true;
      this.statusMessage =
        "Локальна база даних IndexedDB недоступна у цьому режимі браузера.";
    }

    if (!window.location.hash) {
      window.location.hash = "#/";
    }

    window.addEventListener("hashchange", this.handleRouteChange);
    document.addEventListener("click", this.handleLinkClick);

    await this.handleRouteChange();
    this.loadRandomMeal();
  },
  beforeUnmount() {
    this.stopMixingAnimation();
    window.removeEventListener("hashchange", this.handleRouteChange);
    document.removeEventListener("click", this.handleLinkClick);
  },
  methods: {
    navigate(path) {
      const targetHash = `#${path}`;
      if (window.location.hash === targetHash) {
        this.handleRouteChange();
      } else {
        window.location.hash = targetHash;
      }
    },
    handleLinkClick(event) {
      const link = event.target.closest("a[data-link]");
      if (!link) return;

      const href = link.getAttribute("href");
      if (!href || !href.startsWith("#")) return;

      event.preventDefault();
      const targetPath = href.slice(1) || "/";
      this.navigate(targetPath);
    },
    async handleRouteChange() {
      const path = getCurrentHashPath();
      this.currentPath = path;

      const matched = matchRoute(path);
      if (!matched) {
        this.currentView = "not-found";
        this.routeParams = {};
        this.selectedRecipe = null;
        return;
      }

      this.currentView = matched.view;
      this.routeParams = matched.params;

      if (matched.view === "detail") {
        await this.loadRecipeDetail(matched.params.id);
      }
    },
    async loadRecipeDetail(id) {
      this.isDetailLoading = true;
      this.selectedRecipe = null;

      try {
        if (this.favorites.length === 0) {
          await this.refreshFavorites();
        }

        const saved = this.favorites.find((item) => String(item.id) === String(id));
        if (!saved) {
          this.selectedRecipe = null;
          return;
        }

        if (saved.instructions && saved.type && saved.area) {
          this.selectedRecipe = {
            id: saved.id,
            name: saved.name,
            type: saved.type,
            area: saved.area,
            timeMinutes: saved.timeMinutes || 25,
            image: saved.imageUrl,
            instructions: saved.instructions,
          };
          return;
        }

        const detailData = await fetchJson(
          `${BASE_API_URL}/lookup.php?i=${encodeURIComponent(id)}`
        );
        if (detailData.meals && detailData.meals[0]) {
          const fullRecipe = this.formatMealToRecipe(detailData.meals[0]);
          this.selectedRecipe = fullRecipe;

          await addFavoriteToDB({
            id: fullRecipe.id,
            name: fullRecipe.name,
            imageUrl: fullRecipe.image,
            type: fullRecipe.type,
            area: fullRecipe.area,
            timeMinutes: fullRecipe.timeMinutes,
            instructions: fullRecipe.instructions,
          });
          await this.refreshFavorites();
        }
      } catch (error) {
        console.error("Помилка завантаження деталей рецепта:", error);
      } finally {
        this.isDetailLoading = false;
      }
    },
    startMixingAnimation() {
      const canvas = document.querySelector("#mixing-canvas");
      if (canvas) {
        this.canvasCtx = canvas.getContext("2d");
      }

      if (!this.canvasCtx || this.animationFrameId !== null) return;
      this.spinnerAngle = 0;
      this.drawMixingFrame();
    },
    drawMixingFrame() {
      const ctx = this.canvasCtx;
      if (!ctx) return;

      const width = ctx.canvas.width;
      const height = ctx.canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;

      ctx.clearRect(0, 0, width, height);

      ctx.beginPath();
      ctx.arc(centerX, centerY, 40, 0, Math.PI * 2);
      ctx.strokeStyle = "#e8dfd5";
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(this.spinnerAngle);

      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 1.25);
      ctx.strokeStyle = "#208700";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 26, Math.PI * 0.2, Math.PI * 1.1);
      ctx.strokeStyle = "#a5480e";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.stroke();

      const dotsCount = Math.min(Math.max(this.favorites.length, 3), 12);
      for (let i = 0; i < dotsCount; i++) {
        const dotAngle = ((Math.PI * 2) / dotsCount) * i;
        const dotX = Math.cos(dotAngle) * 14;
        const dotY = Math.sin(dotAngle) * 14;

        ctx.beginPath();
        ctx.arc(dotX, dotY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? "#208700" : "#a5480e";
        ctx.fill();
      }

      ctx.restore();

      this.spinnerAngle += 0.06;
      this.animationFrameId = requestAnimationFrame(() =>
        this.drawMixingFrame()
      );
    },
    stopMixingAnimation() {
      if (this.animationFrameId !== null) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }
      if (this.canvasCtx) {
        this.canvasCtx.clearRect(
          0,
          0,
          this.canvasCtx.canvas.width,
          this.canvasCtx.canvas.height
        );
      }
    },
    validateArea(event) {
      if (this.selectedArea === "") {
        event.target.setCustomValidity("Будь ласка, оберіть кухню світу!");
      } else {
        event.target.setCustomValidity("");
      }
    },
    formatMealToRecipe(meal) {
      return {
        id: meal.idMeal,
        name: meal.strMeal,
        type: meal.strCategory,
        area: meal.strArea,
        timeMinutes: 25,
        image: meal.strMealThumb,
        instructions: meal.strInstructions,
      };
    },
    async refreshFavorites() {
      this.favorites = await getAllFavoritesFromDB();
    },
    async addToFavorites(recipe) {
      const exists = this.favorites.some((item) => item.id === recipe.id);
      if (exists) return;

      const favoriteItem = {
        id: recipe.id,
        name: recipe.name,
        imageUrl: recipe.image,
        type: recipe.type,
        area: recipe.area,
        timeMinutes: recipe.timeMinutes,
        instructions: recipe.instructions,
      };

      try {
        await addFavoriteToDB(favoriteItem);
        await this.refreshFavorites();
      } catch (error) {
        console.error("Помилка запису в IndexedDB:", error);
        this.isError = true;
        this.statusMessage =
          "Не вдалося зберегти рецепт у локальну базу даних IndexedDB.";
      }
    },
    async removeFromFavorites(id) {
      try {
        await deleteFavoriteFromDB(id);
        await this.refreshFavorites();
      } catch (error) {
        console.error("Помилка видалення з IndexedDB:", error);
        this.isError = true;
        this.statusMessage = "Не вдалося видалити рецепт із бази даних.";
      }
    },
    async loadRandomMeal() {
      this.isLoading = true;
      this.isError = false;
      this.statusMessage = "Завантаження рецепта...";
      this.startMixingAnimation();

      try {
        let meal = null;

        if (!this.vegOnly && this.selectedArea === "all") {
          const data = await fetchJson(RANDOM_MEAL_URL);
          console.log("Відповідь API:", data);

          if (!data.meals) {
            throw new Error("Страви не знайдено у відповіді сервера");
          }

          meal = data.meals[0];
        } else {
          let listUrl = `${BASE_API_URL}/filter.php?`;
          listUrl += this.vegOnly ? "c=Vegetarian" : `a=${this.selectedArea}`;

          const listData = await fetchJson(listUrl);
          let candidates = listData.meals || [];

          if (this.vegOnly && this.selectedArea !== "all") {
            const areaData = await fetchJson(
              `${BASE_API_URL}/filter.php?a=${this.selectedArea}`
            );
            const areaMeals = areaData.meals || [];

            candidates = candidates.filter((vegMeal) =>
              areaMeals.some((areaMeal) => areaMeal.idMeal === vegMeal.idMeal)
            );
          }

          if (candidates.length === 0) {
            this.currentRecipe = null;
            this.isError = true;
            this.statusMessage =
              "За таким фільтром страв не знайдено. Оберіть іншу кухню.";
            return;
          }

          const randomCandidate = pickRandom(candidates);
          const detailData = await fetchJson(
            `${BASE_API_URL}/lookup.php?i=${randomCandidate.idMeal}`
          );
          meal = detailData.meals[0];
        }

        this.currentRecipe = this.formatMealToRecipe(meal);
        this.generatedCount++;
        this.statusMessage = "";
      } catch (error) {
        console.error("Збій запиту:", error);
        this.isError = true;
        this.statusMessage =
          "Не вдалося завантажити рецепт. Перевірте зʼєднання і натисніть «Ще!».";
      } finally {
        this.isLoading = false;
        this.stopMixingAnimation();
      }
    },
  },
}).mount("#app");
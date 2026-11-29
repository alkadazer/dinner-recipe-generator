console.log("script.js підключено");

const RANDOM_MEAL_URL = "https://www.themealdb.com/api/json/v1/1/random.php";
const BASE_API_URL = "https://www.themealdb.com/api/json/v1/1";
const FAVORITES_STORAGE_KEY = "favoriteRecipes";

const DB_NAME = "DinnerRecipesDB";
const DB_VERSION = 1;
const STORE_NAME = "favorites";
const MIGRATION_FLAG_KEY = "favoritesMigrated";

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
      currentRecipe: null,
      favorites: [],
      generatedCount: 0,
      vegOnly: false,
      selectedArea: "all",
      isLoading: false,
      statusMessage: "",
      isError: false,
    };
  },
  computed: {
    isCurrentFavorite() {
      if (!this.currentRecipe) return false;
      return this.favorites.some((item) => item.id === this.currentRecipe.id);
    },
  },
  methods: {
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
              `${BASE_API_URL}/filter.php?a=${this.selectedArea}`,
            );
            const areaMeals = areaData.meals || [];

            candidates = candidates.filter((vegMeal) =>
              areaMeals.some((areaMeal) => areaMeal.idMeal === vegMeal.idMeal),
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
            `${BASE_API_URL}/lookup.php?i=${randomCandidate.idMeal}`,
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
      }
    },
  },
  async mounted() {
    try {
      await migrateFromLocalStorageIfNeeded();
      await this.refreshFavorites();
    } catch (error) {
      console.error("Помилка ініціалізації IndexedDB:", error);
      this.isError = true;
      this.statusMessage =
        "Локальна база даних IndexedDB недоступна у цьому режимі браузера.";
    }

    this.loadRandomMeal();
  },
}).mount("#app");

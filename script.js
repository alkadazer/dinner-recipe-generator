// Обрано фреймворк Vue 3 через CDN: він не потребує трансляції JSX у браузері (на відміну від React + Babel),
// має зрозумілий декларативний синтаксис шаблонів і легко інтегрується в існуючу HTML-розмітку.

console.log("script.js підключено");

const RANDOM_MEAL_URL = "https://www.themealdb.com/api/json/v1/1/random.php";
const BASE_API_URL = "https://www.themealdb.com/api/json/v1/1";

const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

// function renderMealCard(meal) {
//   this.currentRecipe = "";

//   const card = document.createElement("article");
//   card.classList.add("current-recipe");

//   if (meal.strCategory === "Vegetarian") {
//     card.classList.add("vegetarian");
//   }

//   const title = document.createElement("h3");
//   title.classList.add("current-recipe__title");
//   title.textContent = meal.strMeal;

//   const meta = document.createElement("p");
//   meta.classList.add("current-recipe__meta");
//   meta.textContent = `Категорія: ${meal.strCategory} | Кухня: ${meal.strArea}`;

//   const image = document.createElement("img");
//   image.classList.add("current-recipe__img");
//   image.src = meal.strMealThumb;
//   image.alt = meal.strMeal;

//   const instructions = document.createElement("p");
//   instructions.classList.add("current-recipe__instructions");
//   instructions.textContent = meal.strInstructions;

//   card.append(title, meta, image, instructions);
//   resultContainer.append(card);

//   generatedCount++;
//   historyCountElement.textContent = `Згенеровано рецептів за сеанс: ${generatedCount}`;
//   apiStatus.textContent = "Рецепт успішно завантажено!";
// }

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
  },
  emits: ["regenerate"],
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
        class="secondary-button regenerate-btn"
        @click="$emit('regenerate')"
      >
        Ще!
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
      generatedCount: 0,
      vegOnly: false,
      selectedArea: "all",
      isLoading: false,
      statusMessage: "",
      isError: false,
    };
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
        this.statusMessage = "Не вдалося завантажити рецепт. Перевірте зʼєднання і натисніть «Ще!».";
      } finally {
        this.isLoading = false;
      }
    },
  },
  mounted() {
    this.loadRandomMeal();
  },
}).mount("#app");

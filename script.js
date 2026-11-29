console.log("script.js підключено");

const RANDOM_MEAL_URL = "https://www.themealdb.com/api/json/v1/1/random.php";
const BASE_API_URL = "https://www.themealdb.com/api/json/v1/1";

let generatedCount = 0;

// Функція обирає випадковий рецепт зі списку існуючих
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

const resultContainer = document.querySelector("#recipe-result");
const historyCountElement = document.querySelector("#history-count");
const filterForm = document.querySelector("#filter-form");
const vegCheckbox = document.querySelector("#veg-only");
const areaSelect = document.querySelector("#area-filter");
const apiStatus = document.querySelector("#api-status");
const generateBtn = document.querySelector("#generate-btn");

function setLoading(isLoading) {
  generateBtn.disabled = isLoading;

  if (isLoading) {
    apiStatus.classList.remove("status-error");
    apiStatus.textContent = "Завантаження рецепта...";
  }
}

function showError(message) {
  apiStatus.classList.add("status-error");
  apiStatus.textContent = message;
}

// Функція видаляє наявний згенерований рецепт
function removeCurrentRecipe() {
  const currentRecipe = document.querySelector(".current-recipe");

  if (currentRecipe) {
    currentRecipe.remove();
  }
}

function renderMealCard(meal) {
  removeCurrentRecipe();

  const card = document.createElement("article");
  card.classList.add("current-recipe");

  if (meal.strCategory === "Vegetarian") {
    card.classList.add("vegetarian");
  }

  const title = document.createElement("h3");
  title.classList.add("current-recipe__title");
  title.textContent = meal.strMeal;

  const meta = document.createElement("p");
  meta.classList.add("current-recipe__meta");
  meta.textContent = `Категорія: ${meal.strCategory} | Кухня: ${meal.strArea}`;

  const image = document.createElement("img");
  image.classList.add("current-recipe__img");
  image.src = meal.strMealThumb;
  image.alt = meal.strMeal;

  const instructions = document.createElement("p");
  instructions.classList.add("current-recipe__instructions");
  instructions.textContent = meal.strInstructions;

  card.append(title, meta, image, instructions);
  resultContainer.append(card);

  generatedCount++;
  historyCountElement.textContent = `Згенеровано рецептів за сеанс: ${generatedCount}`;
  apiStatus.textContent = "Рецепт успішно завантажено!";
}

async function fetchJson(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Помилка сервера: ${response.status}`);
  }

  return await response.json();
}

async function loadRandomMeal() {
  setLoading(true);

  try {
    const isVegOnly = vegCheckbox.checked;
    const selectedArea = areaSelect.value;
    let meal = null;

    if (!isVegOnly && selectedArea === "all") {
      const data = await fetchJson(RANDOM_MEAL_URL);
      console.log("Відповідь API:", data);
      
      if (!data.meals) {
        throw new Error("Страви не знайдено у відповіді сервера");
      }

      meal = data.meals[0];
    } else {
      let listUrl = `${BASE_API_URL}/filter.php?`;
      listUrl += isVegOnly ? "c=Vegetarian" : `a=${selectedArea}`;

      const listData = await fetchJson(listUrl);
      let candidates = listData.meals || [];

      if (isVegOnly && selectedArea !== "all") {
        const areaData = await fetchJson(
          `${BASE_API_URL}/filter.php?a=${selectedArea}`,
        );
        const areaMeals = areaData.meals || [];

        candidates = candidates.filter((vegMeal) =>
          areaMeals.some((areaMeal) => areaMeal.idMeal === vegMeal.idMeal),
        );
      }

      if (candidates.length === 0) {
        removeCurrentRecipe();
        showError("За таким фільтром страв не знайдено. Оберіть іншу кухню.");
        return;
      }

      const randomCandidate = pickRandom(candidates);
      const detailData = await fetchJson(
        `${BASE_API_URL}/lookup.php?i=${randomCandidate.idMeal}`,
      );
      meal = detailData.meals[0];
    }

    renderMealCard(meal);
  } catch (error) {
    console.error("Збій запиту:", error);
    showError(
      "Не вдалося завантажити рецепт. Перевірте зʼєднання і натисніть «Згенерувати рецепт» ще раз.",
    );
  } finally {
    setLoading(false);
  }
}

// Валідація випадаючого списку кухонь
areaSelect.addEventListener("change", () => {
  if (areaSelect.value === "") {
    areaSelect.setCustomValidity("Будь ласка, оберіть кухню світу!");
  } else {
    areaSelect.setCustomValidity("");
  }
});

// Натискання "Згенерувати рецепт" (відправка форми без перезавантаження)
filterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  loadRandomMeal();
});

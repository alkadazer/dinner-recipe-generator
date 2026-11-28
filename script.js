console.log("script.js підключено");

const recipes = [
  { name: "Різото з грибами", timeMinutes: 35, vegetarian: true },
  { name: "Паста з томатами та базиліком", timeMinutes: 20, vegetarian: true },
  {
    name: "Куряче філе з рисом та овочами",
    timeMinutes: 40,
    vegetarian: false,
  },
  { name: "Запечений лосось із броколі", timeMinutes: 25, vegetarian: false },
  { name: "Грецький салат з тофу", timeMinutes: 15, vegetarian: true },
  { name: "Стейк з яловичини з пюре", timeMinutes: 45, vegetarian: false },
];

let generatedCount = 0;

// Функція обирає випадковий рецепт зі списку існуючих
const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

const resultContainer = document.querySelector("#recipe-result");
const historyCountElement = document.querySelector("#history-count");
const filterForm = document.querySelector("#filter-form");
const vegCheckbox = document.querySelector("#veg-only");
const timeSelect = document.querySelector("#time-filter");
const filterStatus = document.querySelector("#filter-status");

function getFilteredRecipes() {
  return recipes.filter((recipe) => {
    if (vegCheckbox.checked && !recipe.vegetarian) {
      return false;
    }

    if (timeSelect.value == "fast" && recipe.timeMinutes > 25) {
      return false;
    }
    if (timeSelect.value == "long" && recipe.timeMinutes <= 25) {
      return false;
    }

    return true;
  });
}

function updateFilterStatus() {
  const filtered = getFilteredRecipes();
  filterStatus.textContent = `Доступно рецептів за фільтром: ${filtered.length}`;
}

// Функція видаляє наявний згенерований рецепт
function removeCurrentRecipe() {
  const currentRecipe = document.querySelector(".current-recipe");

  if (currentRecipe) {
    currentRecipe.remove();
  }
}

// Функція замінює згенерований рецепт на новий після нажимання користувача на кнопку "Згенерувати рецепт"
function renderRandomRecipe() {
  const availableRecipes = getFilteredRecipes();

  removeCurrentRecipe();

  if (availableRecipes.length === 0) {
    filterStatus.textContent =
      "На жаль, рецептів за таким фільтром не знайдено.";
    return;
  }

  const recipe = pickRandom(availableRecipes);

  const card = document.createElement("article");
  card.classList.add("current-recipe");

  card.dataset.time = recipe.timeMinutes;
  if (recipe.vegetarian) {
    card.classList.add("vegetarian");
  }

  const title = document.createElement("h3");
  title.classList.add("current-recipe__title");
  title.textContent = recipe.name;

  const description = document.createElement("p");
  description.textContent = `Час приготування: ${recipe.timeMinutes} хв. Смачна та збалансована страва для вашої вечері.`;

  card.append(title, description);
  resultContainer.append(card);

  generatedCount++;
  historyCountElement.textContent = `Згенеровано рецептів за сеанс: ${generatedCount}`;
}

// Валідація випадаючого списку
timeSelect.addEventListener("change", () => {
  if (timeSelect.value === "") {
    timeSelect.setCustomValidity(
      "Будь ласка, оберіть категорію часу приготування!",
    );
  } else {
    timeSelect.setCustomValidity("");
  }
  updateFilterStatus();
});

// Подія change на чекбоксі звужує пул рецептів і оновлює статус
vegCheckbox.addEventListener("change", () => {
  updateFilterStatus();
});

// Обробка надсилання форми без перезавантаження сторінки
filterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderRandomRecipe();
});

updateFilterStatus();
renderRandomRecipe();

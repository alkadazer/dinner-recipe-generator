const express = require("express");
const path = require("path");

const app = express();
const PORT = 3000;

// Локальний набір рецептів для API
const RECIPES = [
    {
    id: "101",
    name: "Паста Карбонара класична",
    type: "Pasta",
    area: "Italian",
    timeMinutes: 25,
    image: "https://www.themealdb.com/images/media/meals/llcbn01574260722.jpg",
    instructions:
        "1. Відваріть спагеті у підсоленій воді до стану al dente.\n2. Обсмажте гуанчале або бекон на сухій сковороді до золотистої скоринки.\n3. Збийте жовтки з тертим сиром Пекоріно Романо та свіжомеленим чорним перцем.\n4. З'єднайте гарячу пасту з беконом, зніміть з вогню та вмішайте яєчно-сирний соус.",
    },
    {
    id: "102",
    name: "Різотто з грибами та пармезаном",
    type: "Vegetarian",
    area: "Italian",
    timeMinutes: 35,
    image: "https://www.themealdb.com/images/media/meals/xxrxux1503070723.jpg",
    instructions:
        "1. Обсмажте подрібнену цибулю та печериці на оливковій олії.\n2. Додайте рис Арборіо та прогрійте 2 хвилини.\n3. Поступово вливайте гарячий овочевий бульйон ополоником, постійно помішуючи.\n4. Наприкінці додайте вершкове масло та тертий пармезан.",
    },
    {
    id: "103",
    name: "Такос із пряною яловичиною та сальсою",
    type: "Beef",
    area: "Mexican",
    timeMinutes: 20,
    image: "https://www.themealdb.com/images/media/meals/uvuyxu1503067369.jpg",
    instructions:
        "1. Обсмажте яловичий фарш із зірою, паприкою та часником.\n2. Наріжте томати, червону цибулю, кінзу та заправте соком лайма.\n3. Підігрійте кукурудзяні тортильї на сковороді.\n4. Викладіть начинку, сальсу та подавайте теплими.",
    },
    {
    id: "104",
    name: "Вегетаріанська кесадилья з квасолею",
    type: "Vegetarian",
    area: "Mexican",
    timeMinutes: 15,
    image: "https://www.themealdb.com/images/media/meals/qtuwxu1468233098.jpg",
    instructions:
        "1. Змішайте консервовану червону квасолю, кукурудзу та спеції.\n2. Викладіть суміш і тертий сир чеддер на половину пшеничної тортильї.\n3. Накрийте другою половиною та обсмажте з обох боків до розплавлення сиру.",
    },
    {
    id: "105",
    name: "Рататуй по-прованськи",
    type: "Vegetarian",
    area: "French",
    timeMinutes: 45,
    image: "https://www.themealdb.com/images/media/meals/wrpwuu1511786491.jpg",
    instructions:
        "1. Наріжте кружальцями баклажан, кабачок і томати.\n2. На дно форми викладіть томатний соус із базиліком і часником.\n3. Чергуючи, викладіть овочі спіраллю, збризніть оливковою олією та запікайте 35 хвилин при 190°C.",
    },
    {
    id: "106",
    name: "Курка Теріякі з рисом та кунжутом",
    type: "Chicken",
    area: "Japanese",
    timeMinutes: 25,
    image: "https://www.themealdb.com/images/media/meals/wvpsxx1468256321.jpg",
    instructions:
        "1. Наріжте куряче філе шматочками й обсмажте до рум'яності.\n2. Влийте соус теріякі (соєвий соус, мед, імбир, часник) і тушкуйте до загустіння глазурі.\n3. Подавайте з відвареним рисом, посипавши кунжутом і зеленою цибулею.",
    },
    {
    id: "107",
    name: "Овочевий рамен із тофу та яйцем",
    type: "Vegetarian",
    area: "Japanese",
    timeMinutes: 30,
    image: "https://www.themealdb.com/images/media/meals/58oia61564916529.jpg",
    instructions:
        "1. Приготуйте насичений бульйон на основі місо-пасти, імбиру та соєвого соусу.\n2. Відваріть локшину рамен окремо.\n3. Зберіть страву в глибокій піалі: бульйон, локшина, обсмажений тофу, варене яйце та норі.",
    },
    {
    id: "108",
    name: "Панір Тікка Масала",
    type: "Vegetarian",
    area: "Indian",
    timeMinutes: 30,
    image: "https://www.themealdb.com/images/media/meals/ustsqw1468250014.jpg",
    instructions:
        "1. Обсмажте кубики сиру панір до золотистої скоринки.\n2. Приготуйте пряний соус із томатного пюре, вершків, гарам масали, куркуми та імбиру.\n3. Додайте панір у соус, прогрійте 5 хвилин і подавайте з рисом басматі.",
    },
];

// Роздача статичних файлів клієнтської частини
app.use(express.static(path.join(__dirname)));

// Отримання повного списку рецептів
app.get("/api/recipes", (req, res) => {
    res.json(RECIPES);
});

// Отримання випадкового рецепта з підтримкою query-фільтрів
app.get("/api/recipes/random", (req, res) => {
    const { vegOnly, area } = req.query;
    let filtered = RECIPES;

    if (vegOnly === "true") {
        filtered = filtered.filter((r) => r.type === "Vegetarian");
    }

if (area && area !== "all") {
    filtered = filtered.filter(
        (r) => r.area.toLowerCase() === String(area).toLowerCase(),
    );
}

if (filtered.length === 0) {
    return res.status(404).json({
        error: "За обраними фільтрами рецептів не знайдено",
    });
}

    const randomRecipe = filtered[Math.floor(Math.random() * filtered.length)];
    res.json(randomRecipe);
});

// Отримання конкретного рецепта за ідентифікатором або повернення помилки 404
app.get("/api/recipes/:id", (req, res) => {
    const recipe = RECIPES.find((r) => String(r.id) === String(req.params.id));

    if (!recipe) {
        return res.status(404).json({
            error: `Рецепт із id=${req.params.id} не знайдено`,
        });
    }

    res.json(recipe);
});

app.listen(PORT, () => {
    console.log(`Сервер запущено на http://localhost:${PORT}`);
});

const express = require("express");
const axios = require("axios");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_BASE = "https://opentdb.com";

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));

function decodeHtml(text) {
  if (!text || typeof text !== "string") return text;
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&eacute;/g, "é")
    .replace(/&uuml;/g, "ü")
    .replace(/&ouml;/g, "ö")
    .replace(/&aacute;/g, "á")
    .replace(/&rsquo;/g, "’")
    .replace(/&ldquo;/g, "“")
    .replace(/&rdquo;/g, "”");
}

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function getCategories() {
  const response = await axios.get(`${API_BASE}/api_category.php`);
  return response.data?.trivia_categories || [];
}

app.get("/", async (req, res) => {
  try {
    const categories = await getCategories();
    res.render("index", {
      categories,
      error: null,
      selected: {
        amount: "10",
        category: "",
        difficulty: "",
        type: ""
      }
    });
  } catch (error) {
    res.render("index", {
      categories: [],
      error: "Could not load quiz categories right now. Please try again.",
      selected: {
        amount: "10",
        category: "",
        difficulty: "",
        type: ""
      }
    });
  }
});

app.get("/quiz", async (req, res) => {
  const amount = Number.parseInt(req.query.amount, 10) || 10;
  const category = req.query.category || "";
  const difficulty = req.query.difficulty || "";
  const type = req.query.type || "";

  const params = {
    amount: Math.min(Math.max(amount, 1), 50)
  };

  if (category) params.category = category;
  if (difficulty) params.difficulty = difficulty;
  if (type) params.type = type;

  try {
    const [quizResponse, categories] = await Promise.all([
      axios.get(`${API_BASE}/api.php`, { params }),
      getCategories()
    ]);

    const { response_code: responseCode, results = [] } = quizResponse.data || {};

    if (responseCode !== 0 || results.length === 0) {
      return res.render("index", {
        categories,
        error:
          "No questions were found for that filter. Try changing the category, difficulty, or type.",
        selected: {
          amount: String(params.amount),
          category,
          difficulty,
          type
        }
      });
    }

    const questions = results.map((item, index) => {
      const correctAnswer = decodeHtml(item.correct_answer);
      const incorrectAnswers = item.incorrect_answers.map((answer) => decodeHtml(answer));
      const options = shuffleArray([correctAnswer, ...incorrectAnswers]);

      return {
        id: index + 1,
        category: decodeHtml(item.category),
        difficulty: decodeHtml(item.difficulty),
        question: decodeHtml(item.question),
        correctAnswer,
        options
      };
    });

    return res.render("quiz", {
      questions,
      settings: {
        amount: params.amount,
        category,
        difficulty,
        type
      }
    });
  } catch (error) {
    return res.status(500).render("error", {
      message: "There was a problem contacting the quiz API. Please try again in a moment."
    });
  }
});

app.listen(PORT, () => {
  console.log(`Quiz app running at http://localhost:${PORT}`);
});

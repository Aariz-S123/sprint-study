# Sprint Study

Notes for AP/AICE classes, plus a free **SAT Practice Generator** app that writes new SAT-style practice questions with AI.

- **Website:** open `index.html` for the AP/AICE notes and the online SAT Practice tab.
- **SAT Practice app:** `SAT Questions.py`. Setup steps are below.

## Full practice test

On Overview choose **Take the SAT**. One full run has two 27-question Reading and Writing modules (32 minutes each), a skippable 10-minute break, and two 22-question Math modules (35 minutes each). Five questions per Math module accept typed numbers or equivalent fractions. Use the basic calculator or your own permitted calculator. A module locks at submission or timeout. Start the next module yourself. Use one browser tab and return on the same device to resume.

The original bank has 114 items. Retakes reshuffle items and answers, with numeric variants on some Math problems. Repeats are expected. At least 67% correct on a first module selects eight alternate items for that section’s challenge module. This is an approximate practice route, not an officially calibrated test. See the [College Board structure](https://satsuite.collegeboard.org/sat/whats-on-the-test/structure) and [official scoring overview](https://satsuite.collegeboard.org/scores/what-scores-mean/how-scores-calculated).

Review answers, explanations and exact counts after all four modules. The optional interpretation of the raw result as a 400–1600 score uses 200 + 600 × accuracy for each section, rounded to the nearest ten. Every question counts equally. Do not use this estimate to predict an official SAT score. Starting over clears the previous attempt. Practice dashboard stats are separate.

## Sprint Circuit

Choose **Race an opponent**, select a course and race a bot at one of three speeds or search for an online opponent. First to five correct wins. Wrong answers impose a three-second delay. After two minutes the lead wins, with ties allowed. Races draw multiple-choice questions from the practice bank, so take the full test first if you want fresh material.

Online play is experimental. It requires a second person searching on the same course, synchronized device clocks, access to the pinned MQTT.js client on jsDelivr and WebSocket access to the [public EMQX test relay](https://www.emqx.com/en/mqtt/public-mqtt5-broker) on port 8084. It times out after 45 seconds without a match. The relay and subscribers can see course, transient IDs, timing and progress. No student names, answers, API keys or chat messages are included. Signals are unauthenticated and can be forged. Use bots offline. A managed relay with authoritative scoring is recommended before competitive or high-volume use.

## Study dashboard

- **Overview** shows accuracy, your local calendar-day streak, a daily goal, topic accuracy and the last five attempts. Select a topic to practice it. The existing overall score is preserved. Historical attempts without dates or topics cannot be broken down retroactively.
- **SAT practice** includes eight built-in questions, one per topic. A timed mini set uses the four samples for the selected section with immediate feedback. Math gets six minutes and Reading and Writing gets five. Switching tabs keeps the timer running. Reloading ends the set. Only checked answers count toward progress, including retries. Press A–D to choose and Enter to check.
- **Adaptive** adjusts generated questions using up to five recent attempts per topic. It starts at medium. After three attempts, accuracy below 50% gives easy questions and at least 80% gives hard ones. **Any topic** starts with unseen topics and then favors low accuracy.
- **Mistakes** saves missed questions with your answer and the explanation. Misses are due immediately. Correct reviews on or after the due date schedule the next review in 1, 3, 7 and then 14 days. A miss resets the interval. Remove an entry to stop reviews without changing the score.
- Progress, mistakes and the theme stay in the current browser profile. Other people using the same profile can see them. Clearing site data erases them. The Python desktop app has separate settings and progress.

## SAT Practice on the website

The website's **SAT Practice** tab writes questions right in the browser, with math formatted in LaTeX (rendered by KaTeX).

1. Open the **SAT Practice** tab.
2. Under **Connect an AI key for custom questions**, get a free key from [Groq](https://console.groq.com/keys) or [Gemini](https://aistudio.google.com/apikey), paste it in, and click **Save key**.
3. Pick a section, topic and difficulty, then click **Generate AI question**. Choose an answer and click **Check answer**.

Keys last for the current tab session by default. The first time you open this version, any key saved by the previous version moves into the current session. To keep a key across sessions, paste it again, select **Remember on this device**, and save it. Avoid this option on shared devices. Forget clears the saved key and this tab's copy. Close other open practice tabs to end their sessions.

Both apps check the question, four distinct choices, answer letter and explanation before enabling grading. AI-generated math requires a separate AI solution that agrees with the answer key. This uses an extra provider request and can still miss mistakes. If verification fails, generate again. The desktop app tries up to three questions automatically.

---

## SAT Practice Generator

A desktop app that opens in its own window. Pick a section, topic and difficulty, and it writes a new SAT-style question. Answer A–D, check your answer, and read the explanation.

- Works with almost any AI provider. **Groq and Gemini are free.**
- Paste SAT problems you already have, and it writes new ones in the same style.
- Keeps score and avoids repeating questions.

### 1. Install Python (one time)

Open **PowerShell** (press the Windows key, type `PowerShell`, press Enter) and check whether Python is installed:

```powershell
python --version
```

If you see `Python 3.9` or newer, skip to step 2. Otherwise, install it with:

```powershell
winget install Python.Python.3.12
```

Or download it from [python.org/downloads](https://www.python.org/downloads/). On the first installer screen, tick **"Add python.exe to PATH"**. Close and reopen PowerShell afterwards.

### 2. Install the libraries it needs (one time)

```powershell
pip install requests matplotlib
```

`matplotlib` draws the math as properly formatted formulas (fractions, exponents, square roots). Without it, the app still works and shows math as plain symbols like `x²` and `√(16)`.

### 3. Download this project (one time)

**Option A, no Git needed:** on this GitHub page, click the green **Code** button, then **Download ZIP**. Right-click the ZIP in your Downloads folder and choose **Extract All**.

**Option B, with Git:**

```powershell
git clone https://github.com/Aariz-S123/sprint-study.git
```

### 4. Run the app

Go to the project folder. Change the path if you saved it somewhere else; with the ZIP it's usually this:

```powershell
cd "$HOME\Downloads\sprint-study-main\sprint-study-main"
```

If you used `git clone`, use `cd sprint-study` instead.

Then start the app:

```powershell
python "SAT Questions.py"
```

PowerShell says **"SAT Practice Generator opened in its own window."** and the app pops up. You can close PowerShell; the app keeps running.

> **Shortcut:** after the first time, you can double-click `SAT Questions.py` in File Explorer instead. A black box may flash for a second before the window opens.

### 5. First-time setup: connect a free AI key

The first time, a setup window asks for an API key.

**Free option: Groq (fastest)**
1. Go to [console.groq.com/keys](https://console.groq.com/keys) and sign in (a Google account works).
2. Click **Create API Key**, type any name, and click **Submit**.
3. Click **Copy**. Groq only shows the key once.
4. In the app, click **Paste**, then **Save and test**.

**Free option: Google Gemini**
1. Go to [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and sign in with Google.
2. Click **Create API key** and copy it.
3. In the app, click **Paste**, then **Save and test**.

Leave **Provider** on **"Auto-detect from my key"** and the app works out which provider your key is from. It also works with OpenAI, Claude, Mistral, DeepSeek, OpenRouter, xAI Grok, Together, Cohere, Ollama (runs on your computer, no key), or any other OpenAI-compatible API.

Your key is saved in your user folder (`.sat_questions_config.json`), **not** in this project, so it never gets uploaded to GitHub. Never paste your key into the code or share it.

### 6. Using the app

1. Choose a **Section**, **Topic** and **Difficulty**, then click **New question**.
2. Pick **A**, **B**, **C** or **D**, then click **Check answer**. Or click **Show answer** to skip to the explanation.
3. **My example problems:** paste SAT problems you already have, or click **Load from file…** to load `.txt` files. Put a line with `---` between problems. With **"Base new questions on my example problems"** ticked, new questions copy their style, format and difficulty, with new content.
4. **SAT question bank:** if a `.sat_questions_bank.json` file is in your user folder, the app bases each question on real question-bank examples from the same category and difficulty. Untick **"Use the SAT question bank"** to turn this off. The file isn't included in this repo because the questions are College Board's copyrighted material.
5. **Math answers are double-checked:** for Math questions, the AI also solves its own question separately. If the answers don't match, the app writes a new question.
6. **API key:** switch to a different key or provider at any time.

### Useful commands

Switch to a different key or provider (forgets the saved one):

```powershell
python "SAT Questions.py" --reset
```

Run attached to PowerShell, so error messages show up there:

```powershell
python "SAT Questions.py" --here
```

Use a specific model for one session, e.g. a slower but higher-quality Gemini model:

```powershell
$env:SAT_MODEL = "gemini-3.6-flash"; python "SAT Questions.py"
```

### Troubleshooting

| Problem | Fix |
|---|---|
| `python is not recognized` | Install Python (step 1), tick **"Add python.exe to PATH"**, and reopen PowerShell. |
| `ModuleNotFoundError: No module named 'requests'` | Run `pip install requests matplotlib`. |
| Math shows as plain symbols instead of formatted formulas | Run `pip install matplotlib`, then restart the app. |
| `can't open file 'SAT Questions.py'` | You're in the wrong folder. `cd` into the folder that contains `SAT Questions.py` (run `dir` to check). |
| The window doesn't appear | Run `python "SAT Questions.py" --here` to see the error. Details are also saved in `.sat_questions_error.log` in your user folder. |
| "Your API key was rejected" | Click **API key** in the app and paste the key again. Make sure you copied all of it. |
| "usage limit" or "busy" messages | The free AI is busy or you've hit today's free limit. Wait a few minutes, or switch to Groq. |
| Questions take a while | Usually 2–5 seconds on Groq or Gemini Flash-Lite. The gray line above the question shows what it's doing. "busy, trying…" means the AI service is overloaded. |

> AI-written questions can contain invented facts or names in the passages. They're fine for practice, but don't treat them as real research.

## Offline regression tests

From the repository root, run `node --test tests/web.test.js` with Node 20+ and `python -B -m unittest discover -s tests` with Python 3. Tests simulate provider responses without API keys.

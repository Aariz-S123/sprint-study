"""
SAT Practice Generator - opens in its own window.

Run it with:   python "SAT Questions.py"
(or double-click the file). The window opens as its own program, so you can
close PowerShell afterwards.

What it does:
  - Writes new SAT-style practice questions with an AI. Pick a section, topic
    and difficulty, answer A-D, then check your answer and read the explanation.
  - "My example problems" lets you paste (or load from a file) SAT problems you
    already have. New questions copy their style, format and difficulty, with
    new content.
  - Works with almost any AI API key. Paste a key and it figures out which
    provider it belongs to. Built in: Groq, Gemini, OpenAI, Claude, Mistral,
    DeepSeek, OpenRouter, xAI Grok, Together, Cohere, Ollama (local, no key),
    plus any other OpenAI-compatible API by URL.

Your key, example problems and question history are saved in your home folder,
NOT in this repo, so they never get uploaded to GitHub.

Options:
  --reset     forget the saved key and set up again
  --here      keep the window attached to the terminal (for debugging)
  SAT_MODEL   environment variable: use a specific model name
"""

import json
import os
import queue
import re
import subprocess
import sys
import threading
import time
import traceback
import webbrowser
from pathlib import Path

import requests

HOME = Path.home()
CONFIG_FILE = HOME / ".sat_questions_config.json"
EXAMPLES_FILE = HOME / ".sat_questions_examples.txt"
BANK_FILE = HOME / ".sat_questions_bank.json"     # example problems sorted by category
HISTORY_FILE = HOME / ".sat_questions_history.json"
LOG_FILE = HOME / ".sat_questions_error.log"

SECTIONS = {
    "Reading and Writing": ["Information and Ideas", "Craft and Structure",
                            "Expression of Ideas", "Standard English Conventions"],
    "Math": ["Algebra", "Advanced Math", "Problem-Solving and Data Analysis",
             "Geometry and Trigonometry"],
}
ANY_TOPIC = "Any topic"
LIKE_EXAMPLES = "Same as my examples"

# --------------------------------------------------------------------------
# Providers. Every one of these speaks the OpenAI "chat completions" format.
# "model": None means "pick a good one automatically from the provider's list".
# "prefixes" are how keys from that provider usually start (for auto-detect).
# --------------------------------------------------------------------------
PROVIDERS = {
    "groq": {
        "name": "Groq (free, fastest)",
        "base_url": "https://api.groq.com/openai/v1",
        "env_var": "GROQ_API_KEY", "prefixes": ["gsk_"],
        "model": "llama-3.3-70b-versatile",
        "key_url": "https://console.groq.com/keys",
        "steps": ["Sign in (a Google account works). It's free, no credit card.",
                  'Click "Create API Key", type any name, and click Submit.',
                  'Click "Copy". Groq only shows the key once!'],
    },
    "gemini": {
        "name": "Google Gemini (free tier)",
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
        "env_var": "GEMINI_API_KEY", "prefixes": ["AIza", "AQ."],
        # Flash-Lite writes a question in ~5 seconds; full Flash takes 20-35.
        "model": "gemini-3.1-flash-lite",
        "key_url": "https://aistudio.google.com/apikey",
        "steps": ["Sign in with your Google account and accept the terms.",
                  'Click "Create API key" (pick or create any project if asked).',
                  "Click the copy icon next to the new key."],
    },
    "openai": {
        "name": "OpenAI / ChatGPT (paid)",
        "base_url": "https://api.openai.com/v1",
        "env_var": "OPENAI_API_KEY", "prefixes": ["sk-proj-", "sk-svcacct-", "sk-"],
        "model": "gpt-4.1-mini",
        "key_url": "https://platform.openai.com/api-keys",
        "steps": ["Sign in and add a payment method under Settings > Billing.",
                  'Click "Create new secret key", name it, and click Create.',
                  'Click "Copy". OpenAI only shows the key once!'],
    },
    "anthropic": {
        "name": "Anthropic Claude (paid)",
        "base_url": "https://api.anthropic.com/v1",
        "env_var": "ANTHROPIC_API_KEY", "prefixes": ["sk-ant-"],
        "model": "claude-haiku-5-5",
        "key_url": "https://console.anthropic.com/settings/keys",
        "steps": ["Sign in and add credits under Settings > Billing.",
                  'Click "Create Key", name it, and click Add.',
                  'Click "Copy". Anthropic only shows the key once!'],
    },
    "mistral": {
        "name": "Mistral (free tier)",
        "base_url": "https://api.mistral.ai/v1",
        "env_var": "MISTRAL_API_KEY", "prefixes": [],
        "model": "mistral-small-latest",
        "key_url": "https://console.mistral.ai/api-keys",
        "steps": ['Sign in, and choose the free "Experiment" plan if asked.',
                  'Click "Create new key", name it, and click Create.',
                  "Click the copy button next to the key."],
    },
    "deepseek": {
        "name": "DeepSeek (paid, very cheap)",
        "base_url": "https://api.deepseek.com/v1",
        "env_var": "DEEPSEEK_API_KEY", "prefixes": ["sk-"],
        "model": "deepseek-chat",
        "key_url": "https://platform.deepseek.com/api_keys",
        "steps": ["Sign in and add a small balance under Top up.",
                  'Click "Create new API key", name it, and click Create.',
                  'Click "Copy". DeepSeek only shows the key once!'],
    },
    "openrouter": {
        "name": "OpenRouter (one key, many models, some free)",
        "base_url": "https://openrouter.ai/api/v1",
        "env_var": "OPENROUTER_API_KEY", "prefixes": ["sk-or-"],
        "model": "google/gemma-4-31b-it:free",
        "key_url": "https://openrouter.ai/keys",
        "steps": ["Sign in (a Google account works).",
                  'Click "Create Key", name it, and click Create.',
                  "Copy the key. OpenRouter only shows it once!"],
    },
    "xai": {
        "name": "xAI Grok (paid)",
        "base_url": "https://api.x.ai/v1",
        "env_var": "XAI_API_KEY", "prefixes": ["xai-"],
        "model": None,
        "key_url": "https://console.x.ai",
        "steps": ["Sign in and add credits.",
                  'Open "API Keys" and click "Create API Key".',
                  "Copy the key."],
    },
    "together": {
        "name": "Together AI (free credit to start)",
        "base_url": "https://api.together.xyz/v1",
        "env_var": "TOGETHER_API_KEY", "prefixes": ["tgp_"],
        "model": None,
        "key_url": "https://api.together.ai/settings/api-keys",
        "steps": ["Sign in.", "Copy your API key from the API Keys page."],
    },
    "cohere": {
        "name": "Cohere (free trial key)",
        "base_url": "https://api.cohere.ai/compatibility/v1",
        "env_var": "COHERE_API_KEY", "prefixes": [],
        "model": "command-a-03-2025",
        "key_url": "https://dashboard.cohere.com/api-keys",
        "steps": ["Sign in.", 'Copy the "Trial key" (or create a new one).'],
    },
    "ollama": {
        "name": "Ollama (free, runs on your own computer, no key)",
        "base_url": "http://localhost:11434/v1",
        "env_var": None, "prefixes": [], "no_key": True,
        "model": None,
        "key_url": "https://ollama.com/download",
        "steps": ["Install Ollama and open it.",
                  "In a terminal, run:  ollama pull llama3.2",
                  "Leave Ollama running. No key needed!"],
    },
}

OLD_DEFAULTS = {"gemini": {"gemini-2.5-flash", "gemini-3.8-flash"}}

BUSY_STATUSES = {429, 500, 502, 503, 504, 529}
RETRY_WAITS = [5, 15]


class ApiError(Exception):
    """A problem worth showing to the user in plain English."""


# ------------------------------------------------------------- storage -----

def read_json(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return default


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2), encoding="utf-8")


def load_config():
    env = config_from_env()
    if env:
        return env
    cfg = read_json(CONFIG_FILE, None)
    if not (isinstance(cfg, dict) and cfg.get("base_url")):
        return None
    # Settings saved by older versions may point at a slow or retired default.
    if cfg.get("model") in OLD_DEFAULTS.get(cfg.get("provider"), ()):
        cfg["model"] = PROVIDERS[cfg["provider"]]["model"]
        save_config(cfg)
    return cfg


def config_from_env():
    for pid, p in PROVIDERS.items():
        key = os.environ.get(p["env_var"]) if p["env_var"] else None
        if key:
            return {"provider": pid, "base_url": p["base_url"], "model": p["model"],
                    "api_key": key.strip(), "from_env": True}
    return None


def save_config(cfg):
    if not cfg.get("from_env"):
        write_json(CONFIG_FILE, {k: v for k, v in cfg.items() if k != "from_env"})


def load_examples():
    try:
        return EXAMPLES_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def split_examples(text):
    """Split pasted problems on '---' lines or two+ blank lines."""
    parts = re.split(r"\n\s*-{3,}\s*\n|\n\s*\n\s*\n", text.strip())
    return [p.strip() for p in parts if len(p.strip()) > 20]


def load_bank():
    """Example problems by category: {section: {topic: [{difficulty, skill, text}]}}."""
    data = read_json(BANK_FILE, {})
    return {s: t for s, t in data.items() if s in SECTIONS and isinstance(t, dict)}


def bank_examples(bank, section, topic, difficulty, n=4, max_chars=5000):
    """Pick examples from this category, mostly at the chosen difficulty."""
    import random
    pool = list(bank.get(section, {}).get(topic, []))
    random.shuffle(pool)
    same = [e for e in pool if e.get("difficulty") == difficulty]
    other = [e for e in pool if e.get("difficulty") != difficulty]
    picked, total = [], 0
    for e in same[:max(2, n - len(other))] + other:
        if len(picked) >= n or total + len(e["text"]) > max_chars:
            continue
        picked.append(e["text"])
        total += len(e["text"])
    return picked


def remember_question(section, question):
    history = read_json(HISTORY_FILE, [])
    first_line = " ".join(question.split())[:200]
    history.append({"section": section, "start": first_line})
    write_json(HISTORY_FILE, history[-40:])


def recent_questions(section, n=8):
    return [h["start"] for h in read_json(HISTORY_FILE, []) if h.get("section") == section][-n:]


# ------------------------------------------------------------ API calls -----

def headers(cfg):
    h = {"Content-Type": "application/json", "Authorization": "Bearer " + cfg["api_key"]}
    if cfg["provider"] == "anthropic":
        h["x-api-key"] = cfg["api_key"]
        h["anthropic-version"] = "2023-06-01"
    return h


def list_models(cfg, timeout=30):
    r = requests.get(cfg["base_url"] + "/models", headers=headers(cfg), timeout=timeout)
    r.raise_for_status()
    data = r.json()
    items = data.get("data", data.get("models", [])) if isinstance(data, dict) else data
    return [str(m.get("id", m.get("name", ""))).removeprefix("models/")
            for m in items if isinstance(m, dict)]


def rank_models(cfg, available):
    """Text models on this key, best match first (for auto-pick and backups)."""
    text = [m for m in available if m and not re.search(
        r"image|tts|audio|vision|embed|whisper|guard|live|veo|imagen|aqa|robotics|computer|"
        r"omni|moderation|transcribe|realtime|dall-e|search|ocr|rerank|-vl\b", m)]
    current = cfg.get("model") or ""
    pid = cfg["provider"]
    if pid == "gemini":
        flash = [m for m in text if "flash" in m] or text
        want_lite = "lite" in current or not current
        flash.sort(key=lambda m: (("lite" in m) == want_lite,
                                  [int(x) for x in re.findall(r"\d+", m)[:2]],
                                  "preview" not in m and "exp" not in m), reverse=True)
        return flash
    families = ("llama-3.3-70b", "gpt-oss-120b", "gemma", "llama", "gpt-oss", "deepseek",
                "qwen", "mistral", "command", "grok", "claude", "gpt-4", "gpt", "nemotron")

    def score(m):
        fam = next((i for i, f in enumerate(families) if f in m.lower()), len(families))
        tiny = bool(re.search(r"\b[0-3](\.\d)?b\b", m.lower().replace("-", " ")))
        return (pid == "openrouter" and not m.endswith(":free"), tiny, fam)
    return sorted(text, key=score)


def check_key(cfg, timeout=30):
    """Raise ApiError if the key doesn't work; pick a model if needed."""
    try:
        available = list_models(cfg, timeout)
        if cfg["provider"] == "openrouter":
            # OpenRouter's model list is public, so check the key separately.
            requests.get(cfg["base_url"] + "/key", headers=headers(cfg),
                         timeout=timeout).raise_for_status()
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 0
        if code in (400, 401, 403):
            raise ApiError("The API rejected that key. Make sure you copied the whole thing.")
        if code in (404, 405, 501):
            if not cfg.get("model"):
                raise ApiError("This provider doesn't list its models, so please type a model name.")
            return cfg
        raise ApiError(f"The API returned error {code}.")
    except requests.ConnectionError:
        if cfg["provider"] == "ollama":
            raise ApiError("Couldn't reach Ollama. Make sure the Ollama app is open.")
        raise ApiError("Couldn't reach the API. Check your internet connection and the URL.")
    except (requests.RequestException, ValueError) as e:
        raise ApiError(f"Couldn't read the model list ({e}).")

    if available and cfg.get("model") not in available:
        ranked = rank_models(cfg, available)
        if ranked:
            cfg["model"] = ranked[0]
    if not cfg.get("model"):
        raise ApiError("Couldn't find a usable model. Please type a model name.")
    return cfg


def detect_provider(api_key, on_status=lambda s: None):
    """Work out which provider a key belongs to by trying it."""
    key = api_key.strip()
    likely = [pid for pid, p in PROVIDERS.items()
              if any(key.startswith(pre) for pre in p["prefixes"])]
    # longest matching prefix first (e.g. sk-ant- before sk-)
    likely.sort(key=lambda pid: -max(len(pre) for pre in PROVIDERS[pid]["prefixes"]
                                     if key.startswith(pre)))
    rest = [pid for pid, p in PROVIDERS.items() if pid not in likely and not p.get("no_key")]
    for pid in likely + rest:
        p = PROVIDERS[pid]
        on_status(f"Trying {p['name'].split(' (')[0]}...")
        cfg = {"provider": pid, "base_url": p["base_url"], "model": p["model"], "api_key": key}
        try:
            list_models(cfg, timeout=10)
            return check_key(cfg, timeout=10)
        except (requests.RequestException, ValueError, ApiError):
            continue
    raise ApiError("That key didn't work with any provider I know. Check you copied all of it, "
                   "or choose \"Other\" and enter the provider's API URL.")


def adjust_for_error(data, error_text):
    """Fix request settings a provider doesn't accept. True if something changed."""
    t = error_text.lower()
    if "reasoning_effort" in data and "reasoning" in t:
        del data["reasoning_effort"]
        return True
    if "max_tokens" in data and "max_tokens" in t and "max_completion_tokens" in t:
        data["max_completion_tokens"] = data.pop("max_tokens")
        return True
    if "temperature" in data and "temperature" in t:
        del data["temperature"]
        return True
    if data.get("stream") and "stream" in t:
        data["stream"] = False
        return True
    return False


def send(cfg, model, prompt, effort="low"):
    """One attempt with one model. Returns (response or None, problem)."""
    data = {"model": model, "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 4000, "temperature": 0.8, "stream": True}
    if cfg["provider"] == "gemini":
        data["reasoning_effort"] = effort
    r = None
    for _ in range(4):
        try:
            r = requests.post(cfg["base_url"] + "/chat/completions", headers=headers(cfg),
                              json=data, stream=data.get("stream", False), timeout=(10, 90))
        except requests.Timeout:
            return None, "taking too long to answer"
        except requests.ConnectionError:
            return None, "unreachable (check your internet)"
        if r.status_code in (400, 422) and adjust_for_error(data, r.text):
            continue
        return r, ""
    return r, ""


def read_stream(r, on_text):
    """Pass text pieces to on_text as they arrive; return (full_text, cut_off)."""
    parts, finish = [], None
    if "text/event-stream" in r.headers.get("Content-Type", ""):
        r.encoding = "utf-8"
        for line in r.iter_lines(decode_unicode=True):
            if not line or not line.startswith("data:"):
                continue
            payload = line[5:].strip()
            if payload == "[DONE]":
                break
            try:
                choice = (json.loads(payload).get("choices") or [{}])[0]
            except json.JSONDecodeError:
                raise ApiError("Malformed response. Please generate again.")
            piece = (choice.get("delta") or {}).get("content") or ""
            if piece:
                parts.append(piece)
                on_text(piece)
            finish = choice.get("finish_reason") or finish
        else:
            if not finish:
                raise ApiError("Stream interrupted. Please generate again.")
    else:
        choice = r.json()["choices"][0]
        parts.append(choice["message"]["content"] or "")
        finish = choice.get("finish_reason")
        on_text(parts[0])
    return "".join(parts), finish == "length"


def suggested_model(error_text):
    m = re.search(r"\buse (?:models/)?([\w.\-/:]+\d[\w.\-/:]*)", error_text)
    return m.group(1).rstrip(".") if m else None


def ask_ai(cfg, prompt, on_text, on_status=lambda s: None, effort="low"):
    """Stream an answer, handling retired, busy and rate-limited models."""
    model = cfg["model"]
    r, problem = send(cfg, model, prompt, effort)

    if r is not None and r.status_code == 404:
        replacement = suggested_model(r.text)
        if not replacement:
            try:
                replacement = next((m for m in rank_models(cfg, list_models(cfg)) if m != model), None)
            except (requests.RequestException, ValueError):
                replacement = None
        if replacement:
            on_status(f"'{model}' was retired, switching to '{replacement}'...")
            cfg["model"] = model = replacement
            save_config(cfg)
            r, problem = send(cfg, model, prompt, effort)

    if r is None or r.status_code in BUSY_STATUSES:
        try:
            backups = [m for m in rank_models(cfg, list_models(cfg)) if m != model][:4]
        except (requests.RequestException, ValueError):
            backups = []
        for backup in backups:
            on_status(f"'{model}' is busy, trying '{backup}'...")
            b, _ = send(cfg, backup, prompt, effort)
            if b is not None and b.ok:
                return read_stream(b, on_text)
        for wait in RETRY_WAITS:
            on_status(f"Still busy. Trying again in {wait} seconds...")
            time.sleep(wait)
            r, problem = send(cfg, model, prompt, effort)
            if r is not None and r.status_code not in BUSY_STATUSES:
                break
        if r is None:
            raise ApiError(f"The AI server is still {problem}. Wait a few minutes and try again.")

    if r.status_code in (401, 403):
        raise ApiError("Your API key was rejected. Click \"API key\" to enter a new one.")
    if r.status_code == 429:
        raise ApiError("You've hit this provider's usage limit. Wait a few minutes "
                       "(or until tomorrow for daily limits) and try again.")
    if r.status_code in BUSY_STATUSES:
        raise ApiError("The AI service is overloaded right now. Wait a few minutes and try again.")
    if not r.ok:
        raise ApiError(f"API error {r.status_code}: {r.text[:300]}")
    return read_stream(r, on_text)


def solve_check(cfg, question):
    """Ask the AI to solve a question on its own. Returns 'A'-'D', 'NONE' or None."""
    prompt = ("Solve this SAT question carefully, step by step, checking your arithmetic. Then, on the "
              "last line, write exactly FINAL: followed by the single letter of the correct choice, or "
              "FINAL: NONE if no choice is correct.\n\n" + question)
    try:
        text, cut_off = ask_ai(cfg, prompt, lambda p: None, effort="medium")
        if cut_off:
            return None
    except ApiError:
        return None
    found = re.search(r"^FINAL:\s*([A-D]|NONE)$", text.strip().upper(), re.MULTILINE)
    return found[1] if found and found.end() == len(text.strip()) else None


# ---------------------------------------------------------- the prompt -----

def build_prompt(section, topic, difficulty, examples, recent, bank=()):
    lines = [f'You are an expert SAT test writer. Write ONE new, original SAT-style '
             f'multiple-choice question for the "{section}" section.']
    if topic not in (ANY_TOPIC, LIKE_EXAMPLES):
        lines.append(f'Topic: "{topic}".')
    elif topic == ANY_TOPIC:
        lines.append(f"Pick any topic from: {', '.join(SECTIONS[section])}.")
    lines.append(f"Difficulty: {difficulty}. Easy = straightforward, few traps. "
                 "Medium = plausible distractors, some reasoning. Hard = subtle distinctions, "
                 "close answer choices, deeper reasoning.")

    if examples:
        shown, total = [], 0
        for ex in examples[-8:]:
            if total + len(ex) > 8000:
                break
            shown.append(ex)
            total += len(ex)
        lines.append("\nHere are example problems the student already has. Model the new "
                     "question on them: match their style, format, length and difficulty"
                     + (" and their topic/skill" if topic == LIKE_EXAMPLES else "")
                     + ", but use a completely NEW passage, numbers and answer choices. "
                       "Never copy or lightly reword an example.")
        for i, ex in enumerate(shown, 1):
            lines.append(f"\n--- Example {i} ---\n{ex}")
        lines.append("--- End of examples ---")

    if bank:
        lines.append(f"\nHere are real SAT question-bank problems from this exact category ({topic}). "
                     "Match their style, wording, structure, skill and difficulty closely, but write a "
                     "completely NEW question with a new passage, new numbers and new answer choices. "
                     "Never copy or lightly reword them. If an example mentions a figure, write a "
                     "question that doesn't need one.")
        for i, ex in enumerate(bank, 1):
            lines.append(f"\n--- Bank example {i} ---\n{ex}")
        lines.append("--- End of bank examples ---")

    if recent:
        lines.append("\nThe student has already seen questions starting like this, so write "
                     "something clearly different:\n" + "\n".join(f"- {q}" for q in recent))

    lines.append("""
Rules: exactly 4 answer choices A-D, one correct. No markdown symbols like ** or #. Any facts,
people and studies in a passage should be invented or clearly generic, not presented as real
research.
Math formatting: write ALL math (variables, expressions, equations, fractions, exponents, roots,
angles, segments) in LaTeX. Use \\( ... \\) for inline math and \\[ ... \\] for an equation on its
own line. Never use single $ signs for math; write money as plain text like $25.

Use EXACTLY this layout, including the marker lines:
QUESTION:
<passage if needed, then the question>
A) <choice>
B) <choice>
C) <choice>
D) <choice>
ANSWER: <single letter>
EXPLANATION:
<step-by-step: why the right answer is right and why each other choice is wrong>""")
    return "\n".join(lines)


ANSWER_RE = re.compile(r"\n[ \t*#]*(?:correct\s+)?answer[ \t*]*:", re.IGNORECASE)


def split_answer(text):
    """Split model output into (question_part, answer_letter, explanation)."""
    m = ANSWER_RE.search("\n" + text)
    if not m:
        return text.strip(), None, ""
    question = ("\n" + text)[:m.start()]
    rest = ("\n" + text)[m.end():]
    letter = re.match(r"[\s*(]*([A-D])\b", rest)
    exp = re.split(r"explanation[ \t*]*:", rest, maxsplit=1, flags=re.IGNORECASE)
    explanation = exp[1] if len(exp) > 1 else rest[letter.end():] if letter else rest
    question = re.sub(r"^\s*\**question\**\s*:\s*", "", question.strip(), flags=re.IGNORECASE)
    question = remove_repeated_choices(question.replace("**", ""))
    explanation = explanation.replace("**", "").strip()
    return question.strip(), letter.group(1) if letter else None, explanation


def validate_question(text, cut_off):
    """Return only complete questions that can safely be scored."""
    question, letter, explanation = split_answer(text)
    parts = re.split(r"^[ \t]*\(?([A-D])[).]", question, flags=re.MULTILINE)
    choices = [value.strip() for value in parts[2::2]]
    markers = ANSWER_RE.split("\n" + text.replace("**", ""))
    if (cut_off or not letter or not explanation or not parts[0].strip()
            or sorted(parts[1::2]) != list("ABCD") or not all(choices)
            or len(set(choices)) != 4 or len(markers) != 2
            or not re.match(r"\s*\(?[A-D]\)?\.?\s*explanation\s*:", markers[1], re.I)):
        raise ApiError("Incomplete or ambiguous question. Please generate again.")
    return question, letter, explanation


def generate_checked(cfg, section, prompt, on_text, status, reset):
    for attempt in range(3):
        parsed = validate_question(*ask_ai(cfg, prompt, on_text, status))
        if section != "Math":
            return parsed
        status("Double-checking the answer...")
        if solve_check(cfg, parsed[0]) == parsed[1]:
            return parsed
        if attempt < 2:
            status("The answer didn't check out, so writing a new question...")
            reset()
    raise ApiError("Could not confirm the math answer after three attempts. Please generate again.")


def remove_repeated_choices(question):
    """Some models print the A-D choices twice; keep only the first copy."""
    lines = question.split("\n")
    starts = [i for i, ln in enumerate(lines) if re.match(r"\s*\(?A[).]", ln)]
    if len(starts) >= 2:
        first, second = starts[0], starts[1]
        block = [ln.strip() for ln in lines[first:second] if ln.strip()]
        again = [ln.strip() for ln in lines[second:second + len(block) + 4] if ln.strip()][:len(block)]
        if block and block == again:
            end = second
            kept = 0
            while end < len(lines) and kept < len(block):
                kept += bool(lines[end].strip())
                end += 1
            lines = lines[:second] + lines[end:]
    return "\n".join(lines).rstrip()


# ------------------------------------------------------------ LaTeX math -----
# The AI writes math in LaTeX. The window draws each formula as an image with
# matplotlib's math renderer; without matplotlib it falls back to readable symbols.

MATH_RE = re.compile(r"\\\[(.+?)\\\]|\$\$(.+?)\$\$|\\\((.+?)\\\)", re.S)


def split_math(text):
    """Split text into ("text" | "inline" | "display", content) pieces."""
    pos = 0
    for m in MATH_RE.finditer(text):
        if m.start() > pos:
            yield "text", text[pos:m.start()]
        if m.group(3) is not None:
            yield "inline", m.group(3)
        else:
            yield "display", m.group(1) if m.group(1) is not None else m.group(2)
        pos = m.end()
    if pos < len(text):
        yield "text", text[pos:]


def tex_for_mathtext(tex):
    """Adapt common LaTeX to what matplotlib's math renderer understands."""
    for a, b in [(r"\\le(?![a-zA-Z])", r"\\leq"), (r"\\ge(?![a-zA-Z])", r"\\geq"),
                 (r"\\ne(?![a-zA-Z])", r"\\neq"), (r"\\[dt]frac", r"\\frac"),
                 (r"\\textbf\{", r"\\mathbf{"), (r"\\operatorname\{", r"\\mathrm{"),
                 (r"\\degree", r"^\\circ"), (r"\\left|\\right", ""), (r"\\displaystyle", "")]:
        tex = re.sub(a, b, tex)
    tex = re.sub(r"\\(?:text|mbox)\{([^}]*)\}",
                 lambda m: r"\mathrm{" + m.group(1).replace(" ", r"\ ") + "}", tex)
    return " ".join(tex.split())


SUPERSCRIPTS = str.maketrans("0123456789+-n", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿ")
UNICODE_MATH = {
    "leq": "≤", "le": "≤", "geq": "≥", "ge": "≥", "neq": "≠", "ne": "≠", "times": "×",
    "cdot": "·", "div": "÷", "pm": "±", "pi": "π", "theta": "θ", "alpha": "α", "beta": "β",
    "Delta": "Δ", "angle": "∠", "circ": "°", "degree": "°", "infty": "∞", "approx": "≈",
    "sqrt": "√", "triangle": "△", "parallel": "∥", "perp": "⊥", "mid": "|", "lt": "<", "gt": ">",
}


def latex_to_unicode(text):
    """Turn LaTeX math into readable plain text (used while streaming, or without matplotlib)."""
    def convert(tex):
        tex = re.sub(r"\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}", r"(\1)/(\2)", tex)
        tex = re.sub(r"\(([A-Za-z0-9.]+)\)/\(([A-Za-z0-9.]+)\)", r"\1/\2", tex)
        tex = re.sub(r"\\sqrt\{([^{}]*)\}", r"√(\1)", tex)
        tex = re.sub(r"\\overline\{([^{}]*)\}", lambda m: "".join(c + "\u0305" for c in m.group(1)), tex)
        tex = re.sub(r"\\(?:text|mathrm|mbox|mathbf)\{([^{}]*)\}", r"\1", tex)
        tex = re.sub(r"\^\{([0-9+\-n]+)\}|\^([0-9n])",
                     lambda m: (m.group(1) or m.group(2)).translate(SUPERSCRIPTS), tex)
        tex = re.sub(r"\\([A-Za-z]+)", lambda m: UNICODE_MATH.get(m.group(1), m.group(1)), tex)
        tex = tex.replace("\\,", " ").replace("\\;", " ").replace("\\ ", " ").replace("\\%", "%")
        tex = tex.replace("\\$", "$").replace("\\{", "{").replace("\\}", "}")
        return tex.replace("{", "").replace("}", "").replace("^", "^")
    return "".join(convert(c) if kind != "text" else c for kind, c in split_math(text))


_math_cache = {}


def render_tex_png(tex, dpi, display, color):
    """Draw one formula to PNG bytes (raises if matplotlib is missing or can't parse it)."""
    key = (tex, dpi, display, color)
    if key not in _math_cache:
        import io
        os.environ.setdefault("MPLBACKEND", "Agg")
        from matplotlib.mathtext import math_to_image
        from matplotlib.font_manager import FontProperties
        buf = io.BytesIO()
        math_to_image("$" + tex_for_mathtext(tex) + "$", buf, dpi=dpi, format="png", color=color,
                      prop=FontProperties(size=13 if display else 11, math_fontfamily="dejavuserif"))
        _math_cache[key] = buf.getvalue()
    return _math_cache[key]


# ------------------------------------------------------------------- GUI -----

def run_app():
    import tkinter as tk
    from tkinter import ttk, messagebox, filedialog, scrolledtext

    if os.name == "nt":
        try:    # sharp text on high-resolution screens instead of blurry scaling
            import ctypes
            ctypes.windll.shcore.SetProcessDpiAwareness(1)
        except (AttributeError, OSError):
            pass

    BG, CARD, ACCENT, TEXT, MUTED = "#f4f6fb", "#ffffff", "#3b5bdb", "#1f2430", "#667085"
    GOOD, BAD = "#2f9e44", "#e03131"

    class SettingsDialog(tk.Toplevel):
        def __init__(self, app, first_time=False):
            super().__init__(app)
            self.app, self.result = app, None
            self.title("API key setup")
            self.configure(bg=BG, padx=20, pady=16)
            self.resizable(False, False)
            self.transient(app)
            self.grab_set()

            heading = "Welcome! Let's connect an AI." if first_time else "API key settings"
            tk.Label(self, text=heading, font=("Segoe UI", 15, "bold"), bg=BG, fg=TEXT
                     ).grid(row=0, column=0, columnspan=3, sticky="w")
            tk.Label(self, text="This app uses an AI to write questions, so it needs an API key. "
                                "Groq and Gemini are free.", bg=BG, fg=MUTED, wraplength=520,
                     justify="left").grid(row=1, column=0, columnspan=3, sticky="w", pady=(2, 12))

            self.choices = ["Auto-detect from my key"] + [p["name"] for p in PROVIDERS.values()] \
                + ["Other (enter the API URL)"]
            self.ids = [None] + list(PROVIDERS) + ["other"]
            tk.Label(self, text="Provider", bg=BG, fg=TEXT).grid(row=2, column=0, sticky="w")
            self.provider = ttk.Combobox(self, values=self.choices, state="readonly", width=48)
            self.provider.current(0)
            self.provider.grid(row=2, column=1, columnspan=2, sticky="w", pady=4)
            self.provider.bind("<<ComboboxSelected>>", lambda e: self.refresh())

            self.steps = tk.Label(self, bg=BG, fg=TEXT, justify="left", wraplength=520)
            self.steps.grid(row=3, column=0, columnspan=3, sticky="w", pady=(6, 4))
            self.open_btn = ttk.Button(self, text="Open the key page", command=self.open_page)
            self.open_btn.grid(row=4, column=0, columnspan=3, sticky="w", pady=(0, 10))

            tk.Label(self, text="Paste your API key", bg=BG, fg=TEXT).grid(row=5, column=0, sticky="w")
            self.key = ttk.Entry(self, width=44, show="•")
            self.key.grid(row=5, column=1, sticky="w", pady=4)
            ttk.Button(self, text="Paste", command=self.paste, width=7).grid(row=5, column=2, padx=(6, 0))
            self.show = tk.BooleanVar()
            tk.Checkbutton(self, text="Show key", variable=self.show, bg=BG, activebackground=BG,
                           command=lambda: self.key.config(show="" if self.show.get() else "•")
                           ).grid(row=6, column=1, sticky="w")

            self.url_label = tk.Label(self, text="API URL", bg=BG, fg=TEXT)
            self.url = ttk.Entry(self, width=44)
            tk.Label(self, text="Model (optional)", bg=BG, fg=TEXT).grid(row=8, column=0, sticky="w")
            self.model = ttk.Entry(self, width=44)
            self.model.grid(row=8, column=1, sticky="w", pady=4)

            self.status = tk.Label(self, text="", bg=BG, fg=MUTED, wraplength=520, justify="left")
            self.status.grid(row=9, column=0, columnspan=3, sticky="w", pady=(8, 4))
            self.save_btn = ttk.Button(self, text="Save and test", command=self.save)
            self.save_btn.grid(row=10, column=0, columnspan=3, sticky="e")

            cfg = app.cfg
            if cfg and cfg.get("provider") in self.ids:
                self.provider.current(self.ids.index(cfg["provider"]))
                if cfg["provider"] == "other":
                    self.url.insert(0, cfg.get("base_url", ""))
            self.refresh()
            self.key.focus_set()
            self.bind("<Return>", lambda e: self.save())

        def pid(self):
            return self.ids[self.provider.current()]

        def refresh(self):
            pid = self.pid()
            if pid is None:
                text = ("Paste a key from any AI provider and the app works out which one it is.\n"
                        "Don't have one? Pick Groq or Gemini above for free-key instructions.")
            elif pid == "other":
                text = ("Enter the provider's OpenAI-compatible API URL "
                        "(it usually ends in /v1), your key, and a model name.")
            else:
                p = PROVIDERS[pid]
                text = "\n".join(f"{i}. {s}" for i, s in enumerate(
                    [f"Click \"Open the key page\" ({p['key_url']})."] + p["steps"]
                    + ([] if p.get("no_key") else ["Come back here, click \"Paste\", then \"Save and test\"."]), 1))
            self.steps.config(text=text)
            if pid in (None, "other"):
                self.open_btn.grid_remove()
            else:
                self.open_btn.grid()
            if pid == "other":
                self.url_label.grid(row=7, column=0, sticky="w")
                self.url.grid(row=7, column=1, sticky="w", pady=4)
            else:
                self.url_label.grid_remove()
                self.url.grid_remove()
            no_key = pid in PROVIDERS and PROVIDERS[pid].get("no_key")
            self.key.config(state="disabled" if no_key else "normal")

        def open_page(self):
            webbrowser.open(PROVIDERS[self.pid()]["key_url"])

        def paste(self):
            try:
                text = self.clipboard_get().strip()
            except tk.TclError:
                return
            self.key.delete(0, "end")
            self.key.insert(0, text)

        def save(self):
            pid, key = self.pid(), self.key.get().strip().strip('"').strip("'")
            model = self.model.get().strip() or None
            no_key = pid in PROVIDERS and PROVIDERS[pid].get("no_key")
            if not no_key and (len(key) < 20 or " " in key):
                self.status.config(text="That doesn't look like a full key. Copy it again and "
                                        "paste the whole thing.", fg=BAD)
                return
            if pid == "other" and not self.url.get().strip().startswith("http"):
                self.status.config(text="Enter the API URL, starting with https://", fg=BAD)
                return
            self.save_btn.config(state="disabled")
            self.status.config(text="Checking the key...", fg=MUTED)

            def work():
                if pid is None:
                    cfg = detect_provider(key, lambda s: self.app.call(self.status.config, text=s))
                    if model:
                        cfg["model"] = model
                elif pid == "other":
                    cfg = check_key({"provider": "other", "base_url": self.url.get().strip().rstrip("/"),
                                     "model": model, "api_key": key})
                else:
                    p = PROVIDERS[pid]
                    cfg = check_key({"provider": pid, "base_url": p["base_url"],
                                     "model": model or p["model"], "api_key": key if not no_key else "ollama"})
                return cfg

            def done(cfg, err):
                self.save_btn.config(state="normal")
                if err:
                    self.status.config(text=str(err), fg=BAD)
                    return
                save_config(cfg)
                self.result = cfg
                self.destroy()

            self.app.in_background(work, done)

    class ExamplesDialog(tk.Toplevel):
        def __init__(self, app):
            super().__init__(app)
            self.app = app
            self.title("My example problems")
            self.configure(bg=BG, padx=16, pady=14)
            self.transient(app)
            self.grab_set()
            scale = self.winfo_fpixels("1i") / 96
            w = min(int(760 * scale), int(self.winfo_screenwidth() * 0.85))
            h = min(int(560 * scale), int(self.winfo_screenheight() * 0.72))
            self.geometry(f"{w}x{h}+{app.winfo_rootx() + 40}+{app.winfo_rooty() + 40}")
            # buttons first, at the bottom, so they're always visible
            row = tk.Frame(self, bg=BG)
            row.pack(side="bottom", fill="x", pady=(10, 0))
            tk.Label(self, text="My example problems", font=("Segoe UI", 15, "bold"), bg=BG, fg=TEXT
                     ).pack(anchor="w")
            tk.Label(self, text="Paste SAT problems you already have, or load them from a text file. "
                                "New questions will copy their style, format and difficulty, with new "
                                "content. Put a line with --- between problems.",
                     bg=BG, fg=MUTED, wraplength=720, justify="left").pack(anchor="w", pady=(2, 8))
            self.box = scrolledtext.ScrolledText(self, wrap="word", font=("Segoe UI", 10),
                                                 relief="solid", borderwidth=1)
            self.box.pack(fill="both", expand=True)
            self.box.insert("1.0", load_examples())
            ttk.Button(row, text="Load from file...", command=self.load).pack(side="left")
            ttk.Button(row, text="Clear", command=lambda: self.box.delete("1.0", "end")).pack(side="left", padx=6)
            self.count = tk.Label(row, bg=BG, fg=MUTED)
            self.count.pack(side="left", padx=10)
            ttk.Button(row, text="Save", command=self.save).pack(side="right")
            self.box.bind("<KeyRelease>", lambda e: self.update_count())
            self.update_count()

        def update_count(self):
            n = len(split_examples(self.box.get("1.0", "end")))
            self.count.config(text=f"{n} problem{'s' if n != 1 else ''} found")

        def load(self):
            paths = filedialog.askopenfilenames(parent=self, title="Choose files with SAT problems",
                                                filetypes=[("Text files", "*.txt *.md"), ("All files", "*.*")])
            for path in paths:
                try:
                    text = Path(path).read_text(encoding="utf-8", errors="replace").strip()
                except OSError as e:
                    messagebox.showerror("Couldn't open file", str(e), parent=self)
                    continue
                current = self.box.get("1.0", "end").strip()
                self.box.insert("end", ("\n---\n" if current else "") + text)
            self.update_count()

        def save(self):
            EXAMPLES_FILE.write_text(self.box.get("1.0", "end").strip() + "\n", encoding="utf-8")
            self.app.refresh_examples()
            self.destroy()

    class App(tk.Tk):
        def __init__(self):
            super().__init__()
            self.title("SAT Practice Generator")
            # Size the window for the screen's scaling (e.g. 150% on laptops).
            scale = self.winfo_fpixels("1i") / 96
            sw, sh = self.winfo_screenwidth(), self.winfo_screenheight()
            w = min(int(960 * scale), int(sw * 0.9))
            h = min(int(760 * scale), int(sh * 0.78))   # leave room for the taskbar
            self.geometry(f"{w}x{h}+{(sw - w) // 2}+{max(0, (sh - h) // 3)}")
            self.minsize(int(720 * scale), int(520 * scale))
            self.configure(bg=BG)
            self.report_callback_exception = self.on_crash
            self.jobs = queue.Queue()
            self.after(40, self.pump)
            style = ttk.Style(self)
            if "vista" in style.theme_names():
                style.theme_use("vista")
            style.configure("Accent.TButton", font=("Segoe UI", 11, "bold"), padding=(14, 6))

            self.cfg = load_config()
            if self.cfg and os.environ.get("SAT_MODEL"):
                self.cfg["model"] = os.environ["SAT_MODEL"].strip()

            # --- header ---
            head = tk.Frame(self, bg=BG, padx=20, pady=14)
            head.pack(fill="x")
            tk.Label(head, text="SAT Practice Generator", font=("Segoe UI", 18, "bold"),
                     bg=BG, fg=TEXT).pack(side="left")
            ttk.Button(head, text="API key", command=self.open_settings).pack(side="right")
            ttk.Button(head, text="My example problems", command=self.open_examples
                       ).pack(side="right", padx=8)

            # --- controls ---
            ctl = tk.Frame(self, bg=CARD, padx=16, pady=12, highlightbackground="#dde3ee",
                           highlightthickness=1)
            ctl.pack(fill="x", padx=20)
            self.section = ttk.Combobox(ctl, values=list(SECTIONS), state="readonly", width=20)
            self.topic = ttk.Combobox(ctl, state="readonly", width=28)
            self.difficulty = ttk.Combobox(ctl, values=["Easy", "Medium", "Hard"], state="readonly", width=9)
            for col, (label, widget) in enumerate([("Section", self.section), ("Topic", self.topic),
                                                   ("Difficulty", self.difficulty)]):
                tk.Label(ctl, text=label, bg=CARD, fg=MUTED).grid(row=0, column=col, sticky="w", padx=(0, 12))
                widget.grid(row=1, column=col, sticky="w", padx=(0, 12))
            self.section.current(0)
            self.difficulty.current(1)
            self.section.bind("<<ComboboxSelected>>", lambda e: self.refresh_topics())
            self.use_examples = tk.BooleanVar(value=True)
            self.examples_check = tk.Checkbutton(ctl, variable=self.use_examples, bg=CARD,
                                                 activebackground=CARD, fg=TEXT,
                                                 command=self.refresh_topics)
            self.examples_check.grid(row=2, column=0, columnspan=3, sticky="w", pady=(8, 0))
            self.bank = load_bank()
            self.use_bank = tk.BooleanVar(value=bool(self.bank))
            self.bank_check = tk.Checkbutton(ctl, variable=self.use_bank, bg=CARD,
                                             activebackground=CARD, fg=TEXT)
            self.bank_check.grid(row=3, column=0, columnspan=3, sticky="w")
            self.topic.bind("<<ComboboxSelected>>", lambda e: self.refresh_bank_label())
            self.gen_btn = ttk.Button(ctl, text="New question", style="Accent.TButton",
                                      command=self.generate)
            self.gen_btn.grid(row=0, column=3, rowspan=2, sticky="e", padx=(10, 0))
            ctl.columnconfigure(3, weight=1)

            # --- answer row (packed at the bottom first so it never gets squeezed out) ---
            ans = tk.Frame(self, bg=BG, padx=20, pady=12)
            ans.pack(side="bottom", fill="x")
            tk.Label(ans, text="Your answer:", bg=BG, fg=TEXT, font=("Segoe UI", 11)).pack(side="left")
            self.choice = tk.StringVar()
            self.choice_btns = []
            for letter in "ABCD":
                b = tk.Radiobutton(ans, text=letter, value=letter, variable=self.choice, bg=BG,
                                   activebackground=BG, font=("Segoe UI", 11, "bold"),
                                   command=lambda: self.check_btn.config(state="normal"))
                b.pack(side="left", padx=6)
                self.choice_btns.append(b)
            self.check_btn = ttk.Button(ans, text="Check answer", command=self.check)
            self.check_btn.pack(side="left", padx=(14, 6))
            self.reveal_btn = ttk.Button(ans, text="Show answer", command=lambda: self.check(reveal=True))
            self.reveal_btn.pack(side="left")
            self.score = tk.Label(ans, text="", bg=BG, fg=MUTED, font=("Segoe UI", 10))
            self.score.pack(side="right")
            self.right = self.total = 0

            # --- question area ---
            self.status = tk.Label(self, text="", bg=BG, fg=MUTED, anchor="w")
            self.status.pack(fill="x", padx=22, pady=(10, 2))
            self.out = scrolledtext.ScrolledText(self, wrap="word", font=("Segoe UI", 11),
                                                 relief="flat", padx=16, pady=12, bg=CARD, fg=TEXT,
                                                 highlightbackground="#dde3ee", highlightthickness=1)
            self.out.pack(fill="both", expand=True, padx=20)
            self.out.tag_config("good", foreground=GOOD, font=("Segoe UI", 12, "bold"))
            self.out.tag_config("bad", foreground=BAD, font=("Segoe UI", 12, "bold"))
            self.out.tag_config("head", font=("Segoe UI", 11, "bold"))
            self.out.tag_config("display", justify="center", spacing1=6, spacing3=6)
            self.math_images = []
            # Load the math renderer in the background so the first question isn't slowed down.
            def warm_up():
                try:
                    render_tex_png("x^2", 96, False, TEXT)
                except Exception:
                    pass        # no matplotlib: math falls back to readable symbols
            threading.Thread(target=warm_up, daemon=True).start()
            self.out.config(state="disabled")

            self.current = None
            self.set_answer_controls(False)
            self.refresh_examples()
            self.write("Pick a section, topic and difficulty, then click \"New question\".\n\n"
                       "Tip: click \"My example problems\" to paste SAT problems you already have. "
                       "New questions will be written in the same style.")
            if self.cfg:
                self.set_status(f"Connected to {self.cfg['provider']} ({self.cfg['model']}).")
            else:
                self.after(300, lambda: self.open_settings(first_time=True))

        # --- helpers ---
        def call(self, fn, *args, **kwargs):
            """Run fn on the GUI thread (safe from background threads)."""
            self.jobs.put(lambda: fn(*args, **kwargs))

        def pump(self):
            try:
                while True:
                    self.jobs.get_nowait()()
            except queue.Empty:
                pass
            self.after(40, self.pump)

        def in_background(self, work, done):
            def runner():
                try:
                    result, err = work(), None
                except ApiError as e:
                    result, err = None, e
                except Exception as e:      # unexpected: log it and show something useful
                    log_error()
                    result, err = None, ApiError(f"Something went wrong: {e}")
                self.call(done, result, err)
            threading.Thread(target=runner, daemon=True).start()

        def on_crash(self, *exc):
            log_error(exc)
            messagebox.showerror("Something went wrong", f"{exc[1]}\n\nDetails saved to {LOG_FILE}")

        def set_status(self, text, color=MUTED):
            self.status.config(text=text, fg=color)

        def write(self, text, tag=None, clear=True):
            self.out.config(state="normal")
            if clear:
                self.out.delete("1.0", "end")
                self.math_images = []
            self.out.insert("end", text, tag)
            self.out.see("end") if not clear else self.out.see("1.0")
            self.out.config(state="disabled")

        def write_math(self, text, tag=None, clear=True):
            """Write text, drawing LaTeX math as formatted formulas."""
            import base64
            self.out.config(state="normal")
            if clear:
                self.out.delete("1.0", "end")
                self.math_images = []
            dpi = int(self.winfo_fpixels("1i"))
            after_display = False
            for kind, content in split_math(text):
                if kind == "text":
                    if after_display and content.startswith("\n"):
                        content = content[1:]       # the equation already ended its line
                    self.out.insert("end", content, tag)
                    after_display = False
                    continue
                after_display = kind == "display"
                try:
                    png = render_tex_png(content.strip(), dpi, kind == "display", TEXT)
                    img = tk.PhotoImage(data=base64.b64encode(png))
                except Exception:
                    self.out.insert("end", latex_to_unicode("\\(" + content + "\\)"), tag)
                    continue
                self.math_images.append(img)        # keep a reference or Tk drops it
                if kind == "display":
                    if self.out.get("end-2c") != "\n":
                        self.out.insert("end", "\n")
                    start = self.out.index("end-1c")
                    self.out.image_create("end", image=img, align="center")
                    self.out.tag_add("display", start)
                    self.out.insert("end", "\n", "display")
                else:
                    self.out.image_create("end", image=img, align="center")
            self.out.see("end") if not clear else self.out.see("1.0")
            self.out.config(state="disabled")

        def set_answer_controls(self, on):
            state = "normal" if on else "disabled"
            for b in self.choice_btns:
                b.config(state=state)
            self.reveal_btn.config(state=state)
            self.check_btn.config(state="disabled")
            if on:
                self.choice.set("")

        def refresh_examples(self):
            had_examples = bool(getattr(self, "examples", None))
            self.examples = split_examples(load_examples())
            n = len(self.examples)
            if n and not had_examples:
                self.use_examples.set(True)     # just added examples: use them
            if n:
                self.examples_check.config(text=f"Base new questions on my {n} example problem"
                                                f"{'s' if n != 1 else ''}", state="normal")
            else:
                self.use_examples.set(False)
                self.examples_check.config(text="Base new questions on my example problems "
                                                "(add some with \"My example problems\")", state="disabled")
            self.refresh_topics()
            if n and not had_examples:
                self.topic.set(LIKE_EXAMPLES)

        def refresh_topics(self):
            topics = [ANY_TOPIC] + SECTIONS[self.section.get()]
            if self.use_examples.get() and self.examples:
                topics.insert(0, LIKE_EXAMPLES)
            old = self.topic.get()
            self.topic.config(values=topics)
            self.topic.set(old if old in topics else topics[0])
            self.refresh_bank_label()

        def refresh_bank_label(self):
            if not hasattr(self, "bank_check"):
                return
            section, topic = self.section.get(), self.topic.get()
            cats = self.bank.get(section, {})
            n = len(cats.get(topic, [])) if topic in SECTIONS[section] else sum(map(len, cats.values()))
            if n:
                self.bank_check.config(state="normal", text=f"Use the SAT question bank "
                                       f"({n} real example{'s' if n != 1 else ''} for this "
                                       f"{'topic' if topic in SECTIONS[section] else 'section'})")
            else:
                self.bank_check.config(state="disabled", text="Use the SAT question bank "
                                       "(no examples saved for this topic)")

        def open_settings(self, first_time=False):
            dlg = SettingsDialog(self, first_time)
            self.wait_window(dlg)
            if dlg.result:
                self.cfg = dlg.result
                self.set_status(f"Connected to {self.cfg['provider']} ({self.cfg['model']}).", GOOD)

        def open_examples(self):
            self.wait_window(ExamplesDialog(self))

        # --- generating ---
        def generate(self):
            if not self.cfg:
                self.open_settings(first_time=True)
                if not self.cfg:
                    return
            section, topic, difficulty = self.section.get(), self.topic.get(), self.difficulty.get()
            examples = self.examples if self.use_examples.get() else []
            bank = []
            if self.use_bank.get() and topic != LIKE_EXAMPLES:
                if topic == ANY_TOPIC:   # pick a real category so the examples match it
                    import random
                    topic = random.choice([t for t in SECTIONS[section]
                                           if self.bank.get(section, {}).get(t)] or SECTIONS[section])
                bank = bank_examples(self.bank, section, topic, difficulty)
            prompt = build_prompt(section, topic, difficulty, examples, recent_questions(section), bank)

            self.gen_btn.config(state="disabled")
            self.set_answer_controls(False)
            self.current = None
            self.write("")
            about = topic if topic in SECTIONS[section] else section
            self.set_status(f"Writing a {difficulty.lower()} {about} question with {self.cfg['model']}"
                            + (f", based on {len(bank)} question-bank examples" if bank else "") + "...")
            started = time.time()
            shown = [0]          # how much of the question text is on screen
            buffer = []

            def on_text(piece):
                buffer.append(piece)
                full = "".join(buffer)
                q, letter, _ = split_answer(full)
                # Hide the answer while streaming; hold back a little text in case
                # the "ANSWER:" marker is split across pieces.
                visible = q if letter or ANSWER_RE.search("\n" + full) else q[:max(0, len(q) - 12)]
                if len(visible) > shown[0]:
                    # While streaming, show math as readable symbols; it's drawn properly at the end.
                    self.call(self.write, latex_to_unicode(visible))
                    shown[0] = len(visible)

            def reset():
                buffer.clear()
                shown[0] = 0
                self.call(self.write, "")

            def work():
                return generate_checked(self.cfg, section, prompt, on_text,
                                        lambda s: self.call(self.set_status, s), reset)

            def done(result, err):
                self.gen_btn.config(state="normal")
                if err:
                    self.set_status(str(err), BAD)
                    self.write("Couldn't write a question.\n\n" + str(err))
                    return
                question, letter, explanation = result
                self.write_math(question)
                remember_question(section, question)
                self.current = {"letter": letter, "explanation": explanation}
                self.set_answer_controls(True)
                note = " Answer double-checked." if section == "Math" else ""
                self.set_status(f"Done in {time.time() - started:.1f} seconds with "
                                f"{self.cfg['model']}.{note}", MUTED)

            self.in_background(work, done)

        def check(self, reveal=False):
            if not self.current:
                return
            letter, picked = self.current["letter"], self.choice.get()
            self.out.config(state="normal")
            self.out.insert("end", "\n\n" + "─" * 40 + "\n")
            if not reveal and letter:
                self.total += 1
                if picked == letter:
                    self.right += 1
                    self.out.insert("end", f"Correct! The answer is {letter}.\n", "good")
                else:
                    self.out.insert("end", f"Not quite. You picked {picked}, the answer is {letter}.\n", "bad")
                self.score.config(text=f"Score: {self.right}/{self.total}")
            else:
                self.out.insert("end", f"Answer: {letter or '(see explanation)'}\n", "head")
            self.out.insert("end", "\nExplanation\n", "head")
            self.out.config(state="disabled")
            self.write_math(self.current["explanation"] or "(no explanation given)", clear=False)
            self.current = None
            self.set_answer_controls(False)

    App().mainloop()


def log_error(exc=None):
    try:
        with LOG_FILE.open("a", encoding="utf-8") as f:
            f.write(time.strftime("\n[%Y-%m-%d %H:%M:%S]\n"))
            f.write("".join(traceback.format_exception(*exc)) if exc else traceback.format_exc())
    except OSError:
        pass


def main():
    if "--reset" in sys.argv and CONFIG_FILE.exists():
        CONFIG_FILE.unlink()

    # On Windows, reopen as a standalone window program (pythonw) so the app
    # doesn't live inside PowerShell, and the terminal is free straight away.
    exe = Path(sys.executable)
    if os.name == "nt" and "--here" not in sys.argv and exe.name.lower() == "python.exe":
        pythonw = exe.with_name("pythonw.exe")
        if pythonw.exists():
            args = [a for a in sys.argv[1:] if a != "--reset"]
            subprocess.Popen([str(pythonw), str(Path(__file__).resolve()), "--here", *args],
                             creationflags=0x00000008 | 0x00000200,  # detached, new group
                             close_fds=True)
            print("SAT Practice Generator opened in its own window.")
            return

    try:
        run_app()
    except Exception:
        log_error()
        raise


if __name__ == "__main__":
    main()

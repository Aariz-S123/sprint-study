"""
SAT practice question generator.

Works with almost any AI provider. Built in:
  - Groq       (free, fastest)        https://console.groq.com/keys
  - Gemini     (free tier)            https://aistudio.google.com/apikey
  - OpenAI     (paid)                 https://platform.openai.com/api-keys
  - Claude     (paid)                 https://console.anthropic.com/settings/keys
  - Mistral    (free tier)            https://console.mistral.ai/api-keys
  - DeepSeek   (paid, cheap)          https://platform.deepseek.com/api_keys
  - OpenRouter (many free models)     https://openrouter.ai/keys
  - Ollama     (free, runs on your own computer, no key)
  - Any other provider that uses the OpenAI "chat completions" format

The first time you run it, it walks you through getting a key and pasting it in.
The key is saved in your home folder (NOT in this repo), so it never gets uploaded
to GitHub.

Options:
  python "SAT Questions.py" --reset     forget the saved key and pick again
  set SAT_MODEL=<model name>            use a different model for one session
"""

import json
import os
import re
import sys
import time
from pathlib import Path

import requests

CONFIG_FILE = Path.home() / ".sat_questions_config.json"

PROVIDERS = {
    "groq": {
        "name": "Groq (free, fastest - recommended)",
        "base_url": "https://api.groq.com/openai/v1",
        "env_var": "GROQ_API_KEY",
        "model": "llama-3.3-70b-versatile",
        "steps": [
            "Go to https://console.groq.com/keys",
            "Sign in (a Google account works) - it's free, no credit card needed.",
            'Click "Create API Key", type any name (e.g. SAT), and click Submit.',
            'Click "Copy" next to the key. Groq only shows it once!',
        ],
    },
    "gemini": {
        "name": "Google Gemini (free tier)",
        "base_url": "https://generativelanguage.googleapis.com/v1beta/openai",
        "env_var": "GEMINI_API_KEY",
        # Flash-Lite writes a question in ~5 seconds; full Flash takes 20-35.
        "model": "gemini-3.1-flash-lite",
        "steps": [
            "Go to https://aistudio.google.com/apikey",
            "Sign in with your Google account and accept the terms.",
            'Click "Create API key" (pick or create any project if asked).',
            "Click the copy icon next to the key that appears.",
        ],
    },
    "openai": {
        "name": "OpenAI / ChatGPT (paid)",
        "base_url": "https://api.openai.com/v1",
        "env_var": "OPENAI_API_KEY",
        "model": "gpt-4.1-mini",
        "steps": [
            "Go to https://platform.openai.com/api-keys",
            "Sign in and add a payment method under Settings > Billing.",
            'Click "Create new secret key", give it a name, and click Create.',
            'Click "Copy". OpenAI only shows it once!',
        ],
    },
    "anthropic": {
        "name": "Anthropic Claude (paid)",
        "base_url": "https://api.anthropic.com/v1",
        "env_var": "ANTHROPIC_API_KEY",
        "model": "claude-haiku-5-5",
        "steps": [
            "Go to https://console.anthropic.com/settings/keys",
            "Sign in and add credits under Settings > Billing.",
            'Click "Create Key", give it a name, and click Add.',
            'Click "Copy". Anthropic only shows it once!',
        ],
    },
    "mistral": {
        "name": "Mistral (free tier)",
        "base_url": "https://api.mistral.ai/v1",
        "env_var": "MISTRAL_API_KEY",
        "model": "mistral-small-latest",
        "steps": [
            "Go to https://console.mistral.ai/api-keys",
            'Sign in, and choose the free "Experiment" plan if asked.',
            'Click "Create new key", give it a name, and click Create.',
            "Click the copy button next to the key.",
        ],
    },
    "deepseek": {
        "name": "DeepSeek (paid, very cheap)",
        "base_url": "https://api.deepseek.com/v1",
        "env_var": "DEEPSEEK_API_KEY",
        "model": "deepseek-chat",
        "steps": [
            "Go to https://platform.deepseek.com/api_keys",
            "Sign in and add a small balance under Top up.",
            'Click "Create new API key", give it a name, and click Create.',
            'Click "Copy". DeepSeek only shows it once!',
        ],
    },
    "openrouter": {
        "name": "OpenRouter (one key for many models, some free)",
        "base_url": "https://openrouter.ai/api/v1",
        "env_var": "OPENROUTER_API_KEY",
        "model": "google/gemma-4-31b-it:free",   # free models change; backups are automatic
        "steps": [
            "Go to https://openrouter.ai/keys",
            "Sign in (a Google account works).",
            'Click "Create Key", give it a name, and click Create.',
            "Copy the key that appears. OpenRouter only shows it once!",
        ],
    },
    "ollama": {
        "name": "Ollama (free, runs on your own computer, no key)",
        "base_url": "http://localhost:11434/v1",
        "env_var": None,
        "no_key": True,
        "model": "llama3.2",
        "steps": [
            "Install Ollama from https://ollama.com/download and open it.",
            "In a terminal, run:  ollama pull llama3.2",
            "Leave Ollama running, then come back here. No key needed!",
        ],
    },
}

# Codes that mean "busy / overloaded / server problem" - worth trying again.
BUSY_STATUSES = {429, 500, 502, 503, 504, 529}
RETRY_WAITS = [5, 15]   # seconds to wait before each last-resort retry


# ---------------------------------------------------------------- setup -----

def load_config():
    if CONFIG_FILE.exists():
        try:
            return json.loads(CONFIG_FILE.read_text())
        except (OSError, json.JSONDecodeError):
            pass
    return None


def save_config(config):
    CONFIG_FILE.write_text(json.dumps(config, indent=2))


def config_from_env():
    """Use a key that's already set as an environment variable, if any."""
    for provider_id, p in PROVIDERS.items():
        key = os.environ.get(p["env_var"]) if p["env_var"] else None
        if key:
            return {"provider": provider_id, "base_url": p["base_url"],
                    "model": p["model"], "api_key": key.strip()}
    return None


def choose(prompt, count):
    while True:
        pick = input(prompt).strip() or "1"
        if pick.isdigit() and 1 <= int(pick) <= count:
            return int(pick)
        print("Please type one of the numbers above.")


def setup():
    print("=" * 64)
    print(" SAT Question Generator - first-time setup")
    print("=" * 64)
    print("This program uses an AI to write questions, so it needs an API key.")
    print("Groq, Gemini, Mistral and OpenRouter have FREE options.\n")

    choices = list(PROVIDERS) + ["other"]
    for i, provider_id in enumerate(choices, 1):
        label = PROVIDERS[provider_id]["name"] if provider_id != "other" \
            else "Other (any OpenAI-compatible API)"
        print(f"  {i}. {label}")
    provider_id = choices[choose("\nType a number and press Enter [1]: ", len(choices)) - 1]

    if provider_id == "other":
        base_url = input("API base URL (e.g. https://api.example.com/v1): ").strip().rstrip("/")
        model = input("Model name: ").strip()
        needs_key = True
        print("\nGet an API key from that provider's website and copy it.")
    else:
        p = PROVIDERS[provider_id]
        base_url, model, needs_key = p["base_url"], p["model"], not p.get("no_key")
        print(f"\nHow to set up {p['name'].split(' (')[0]}:")
        for n, step in enumerate(p["steps"], 1):
            print(f"  {n}. {step}")

    if needs_key:
        print("\nNow paste the key below.")
        print("  (To paste in a terminal: right-click, or press Ctrl+V / Ctrl+Shift+V)")
        while True:
            api_key = input("API key: ").strip().strip('"').strip("'")
            if len(api_key) >= 20 and " " not in api_key:
                break
            print("That doesn't look like a full key - copy it again and paste the whole thing.")
    else:
        input("\nPress Enter once Ollama is running...")
        api_key = "ollama"

    config = {"provider": provider_id, "base_url": base_url,
              "model": model, "api_key": api_key}

    print("\nChecking the connection...")
    ok, message = check_key(config)
    if not ok:
        print(f"Problem: {message}")
        print("Run the program again to retry.")
        sys.exit(1)
    print("It works!")
    save_config(config)
    print(f"Saved in {CONFIG_FILE}")
    print("(That's outside the repo, so it won't be uploaded to GitHub.)\n")
    return config


# ------------------------------------------------------------ API calls -----

def headers(config):
    h = {"Content-Type": "application/json",
         "Authorization": "Bearer " + config["api_key"]}
    if config["provider"] == "anthropic":
        h["x-api-key"] = config["api_key"]
        h["anthropic-version"] = "2023-06-01"
    return h


def list_models(config):
    r = requests.get(config["base_url"] + "/models", headers=headers(config), timeout=30)
    r.raise_for_status()
    data = r.json()
    items = data.get("data", data.get("models", [])) if isinstance(data, dict) else data
    return [str(m.get("id", m.get("name", ""))).removeprefix("models/")
            for m in items if isinstance(m, dict)]


def rank_models(config, available):
    """Text models on this key, best match first (for fallbacks and backups)."""
    text = [m for m in available if m and not re.search(
        r"image|tts|audio|vision|embed|whisper|guard|live|veo|imagen|aqa|robotics|"
        r"computer|omni|moderation|transcribe|realtime|dall-e|search|ocr", m)]
    current = config["model"]
    if config["provider"] == "gemini":
        flash = [m for m in text if "flash" in m] or text
        want_lite = "lite" in current
        # same speed class as the current model first, newest first, stable first
        flash.sort(key=lambda m: (("lite" in m) == want_lite,
                                  [int(x) for x in re.findall(r"\d+", m)[:2]],
                                  "preview" not in m and "exp" not in m), reverse=True)
        return flash
    if config["provider"] == "groq":
        ranked = []
        for want in ("llama-3.3-70b", "gpt-oss-120b", "llama", "qwen"):
            ranked += [m for m in text if want in m and m not in ranked]
        return ranked + [m for m in text if m not in ranked]
    if config["provider"] == "openrouter":
        # Free models first, well-known model families first, tiny models last.
        families = ("gemma", "llama", "gpt-oss", "deepseek", "qwen", "mistral", "nemotron")
        def score(m):
            fam = next((i for i, f in enumerate(families) if f in m), len(families))
            tiny = bool(re.search(r"\b[0-3](\.\d)?b\b", m.replace("-", " ")))
            return (not m.endswith(":free"), tiny, fam)
        return sorted(text, key=score)
    return text


def check_key(config):
    """Make sure the key works, and swap out the model if it no longer exists."""
    try:
        available = list_models(config)
    except requests.HTTPError as e:
        code = e.response.status_code if e.response is not None else 0
        if code in (400, 401, 403):
            return False, "the API rejected that key. Make sure you copied the whole thing."
        if code in (404, 405, 501):
            return True, ""      # this provider has no model list - that's fine
        return False, f"the API returned error {code}."
    except requests.ConnectionError:
        if config["provider"] == "ollama":
            return False, "couldn't reach Ollama. Make sure the Ollama app is open."
        return False, "couldn't reach the API. Check your internet connection."
    except (requests.RequestException, ValueError) as e:
        return False, f"couldn't read the model list ({e})."

    if available and config["model"] not in available:
        ranked = rank_models(config, available)
        if ranked:
            print(f"(Model '{config['model']}' isn't available, using '{ranked[0]}' instead.)")
            config["model"] = ranked[0]
    return True, ""


def suggested_model(error_text):
    """Some APIs name a replacement in the error, e.g. 'use models/gemini-3.8-flash'."""
    m = re.search(r"\buse (?:models/)?([\w.\-/:]+\d[\w.\-/:]*)", error_text)
    return m.group(1).rstrip(".") if m else None


def adjust_for_error(data, error_text):
    """Fix request settings that a provider doesn't accept. True if something changed."""
    t = error_text.lower()
    if "reasoning_effort" in data and "reasoning" in t:
        del data["reasoning_effort"]
        return True
    if "max_tokens" in data and "max_tokens" in t and "max_completion_tokens" in t:
        data["max_completion_tokens"] = data.pop("max_tokens")   # newer OpenAI models
        return True
    if "temperature" in data and "temperature" in t:
        del data["temperature"]
        return True
    if "stream" in data and "stream" in t:
        data["stream"] = False
        return True
    return False


def request_data(config, model, prompt):
    data = {"model": model,
            "messages": [{"role": "user", "content": prompt}],
            "max_tokens": 4000,
            "temperature": 0.5,
            "stream": True}
    if config["provider"] == "gemini":
        data["reasoning_effort"] = "low"   # less "thinking" = faster answers
    return data


def send(config, model, prompt):
    """One attempt with one model. Returns (response, problem); response may be None."""
    data = request_data(config, model, prompt)
    for _ in range(4):
        try:
            r = requests.post(config["base_url"] + "/chat/completions", headers=headers(config),
                              json=data, stream=data.get("stream", False), timeout=(10, 90))
        except requests.Timeout:
            return None, "taking too long to answer"
        except requests.ConnectionError:
            return None, "unreachable (check your internet)"
        if r.status_code in (400, 422) and adjust_for_error(data, r.text):
            continue      # try again without the setting it didn't like
        return r, ""
    return r, ""


def read_answer(r):
    """Print the answer as it arrives (streaming) and return the full text."""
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
                continue
            piece = (choice.get("delta") or {}).get("content") or ""
            if piece:
                print(piece, end="", flush=True)
                parts.append(piece)
            finish = choice.get("finish_reason") or finish
    else:   # provider ignored streaming - just print the whole answer
        choice = r.json()["choices"][0]
        parts.append(choice["message"]["content"] or "")
        finish = choice.get("finish_reason")
        print(parts[0], end="")
    if finish == "length":
        print("\n\n[The answer was cut off because it hit the length limit.]", end="")
    print()
    return "".join(parts)


def ask_ai(config, prompt):
    model = config["model"]
    r, problem = send(config, model, prompt)

    # Model retired? Switch to the replacement and remember it.
    if r is not None and r.status_code == 404:
        replacement = suggested_model(r.text)
        if not replacement:
            try:
                replacement = next((m for m in rank_models(config, list_models(config))
                                    if m != model), None)
            except (requests.RequestException, ValueError):
                replacement = None
        if replacement:
            print(f"(Model '{model}' was retired, switching to '{replacement}'.)\n")
            config["model"] = model = replacement
            if load_config() is not None:
                save_config(config)
            r, problem = send(config, model, prompt)

    # Busy or overloaded? Try other models right away instead of waiting.
    if r is None or r.status_code in BUSY_STATUSES:
        reason = problem or ("over its usage limit" if r.status_code == 429 else "overloaded")
        try:
            backups = [m for m in rank_models(config, list_models(config)) if m != model][:4]
        except (requests.RequestException, ValueError):
            backups = []
        if backups:
            print(f"'{model}' is {reason} right now, trying backup models...")
        for backup in backups:
            print(f"  Trying '{backup}'...")
            b, _ = send(config, backup, prompt)
            if b is not None and b.ok:
                print()
                return read_answer(b)

        # Last resort: wait a bit and retry the main model.
        for wait in RETRY_WAITS:
            print(f"Still busy. Trying '{model}' again in {wait} seconds...")
            time.sleep(wait)
            r, problem = send(config, model, prompt)
            if r is not None and r.status_code not in BUSY_STATUSES:
                break
        if r is None:
            sys.exit(f"The AI server is still {problem}. Wait a few minutes and run the program again.")

    if r.status_code in (401, 403):
        sys.exit("Your API key was rejected. Run:  python \"SAT Questions.py\" --reset")
    if r.status_code == 429:
        sys.exit("You've hit this provider's usage limit for now. Wait a few minutes "
                 "(or until tomorrow for daily limits) and try again.")
    if r.status_code in BUSY_STATUSES:
        sys.exit("The AI service is overloaded right now. Wait a few minutes and try again.")
    if not r.ok:
        sys.exit(f"API error {r.status_code}: {r.text[:500]}")
    return read_answer(r)


# ------------------------------------------------------------- SAT part -----

def generate_SAT_question(config, section, topic, difficulty):
    prompt = f"""
    You are an SAT test writer. Create one original SAT-style question from the section "{section}"
    and the topic "{topic}".

    Difficulty level: {difficulty}

    Difficulty guidelines:
    - Easy: Straightforward wording, minimal traps, clear answer choice.
    - Medium: Moderate complexity, plausible distractors, some reasoning required.
    - Hard: Subtle distinctions, close answer choices, deeper reasoning required.

    Requirements:
    - The question should match official SAT style and tone.
    - Provide exactly 4 answer choices (A–D).
    - Clearly indicate the correct answer.
    - Include a step-by-step explanation justifying why the correct answer is correct
      and why the others are incorrect.
    - Use clear, concise language appropriate for high school students.
    - Write plain text only: no LaTeX or math markup like $...$.

    Output format:
    Question
    Answer Choices (A–D)
    Correct Answer
    Explanation
    """
    return ask_ai(config, prompt)


def main():
    if "--reset" in sys.argv:
        if CONFIG_FILE.exists():
            CONFIG_FILE.unlink()
        print("Saved key removed.\n")

    config = config_from_env() or load_config()
    if config is None:
        config = setup()
    else:
        if os.environ.get("SAT_MODEL"):
            config["model"] = os.environ["SAT_MODEL"].strip()
        # Make sure the key still works and the model hasn't been retired.
        old_model = config["model"]
        ok, message = check_key(config)
        if not ok:
            sys.exit(f"Problem: {message}\nRun:  python \"SAT Questions.py\" --reset")
        if config["model"] != old_model and load_config() is not None \
                and not os.environ.get("SAT_MODEL"):
            save_config(config)

    print(f"Using {config['provider']} ({config['model']}). Writing a question...\n")
    generate_SAT_question(config, "Reading and Writing", "Information and Ideas", "Hard")


if __name__ == "__main__":
    main()

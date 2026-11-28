"""
SAT practice question generator.

Works with any AI provider that speaks the OpenAI "chat completions" format:
  - Groq   (free, recommended)      https://console.groq.com/keys
  - Gemini (free tier)              https://aistudio.google.com/apikey
  - OpenAI (paid)                   https://platform.openai.com/api-keys
  - Any other OpenAI-compatible API (enter its URL yourself)

The first time you run it, it walks you through getting a key and pasting it in.
The key is saved in your home folder (NOT in this repo), so it never gets uploaded
to GitHub. Run with --reset to forget the saved key and pick a provider again.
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
        "name": "Groq (free, recommended)",
        "base_url": "https://api.groq.com/openai/v1",
        "env_var": "GROQ_API_KEY",
        "model": "llama-3.3-70b-versatile",
        "key_page": "https://console.groq.com/keys",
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
        "model": "gemini-3.8-flash",
        "key_page": "https://aistudio.google.com/apikey",
        "steps": [
            "Go to https://aistudio.google.com/apikey",
            "Sign in with your Google account and accept the terms.",
            'Click "Create API key" (pick or create any project if asked).',
            "Click the copy icon next to the key that appears.",
        ],
    },
    "openai": {
        "name": "OpenAI (paid - needs billing set up)",
        "base_url": "https://api.openai.com/v1",
        "env_var": "OPENAI_API_KEY",
        "model": "gpt-4.1-mini",
        "key_page": "https://platform.openai.com/api-keys",
        "steps": [
            "Go to https://platform.openai.com/api-keys",
            "Sign in and add a payment method under Settings > Billing.",
            'Click "Create new secret key", give it a name, and click Create.',
            'Click "Copy". OpenAI only shows it once!',
        ],
    },
}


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
    print(f"\nSaved! Your key is stored in {CONFIG_FILE}")
    print("(That's outside the repo, so it won't be uploaded to GitHub.)\n")


def config_from_env():
    """Use a key that's already set as an environment variable, if any."""
    for provider_id, p in PROVIDERS.items():
        key = os.environ.get(p["env_var"])
        if key:
            return {"provider": provider_id, "base_url": p["base_url"],
                    "model": p["model"], "api_key": key.strip()}
    return None


def setup():
    print("=" * 60)
    print(" SAT Question Generator - first-time setup")
    print("=" * 60)
    print("This program needs an AI API key to write questions.")
    print("Groq and Gemini are both FREE. Which one do you want to use?\n")

    choices = list(PROVIDERS) + ["other"]
    for i, provider_id in enumerate(choices, 1):
        label = PROVIDERS[provider_id]["name"] if provider_id != "other" \
            else "Other (any OpenAI-compatible API)"
        print(f"  {i}. {label}")

    while True:
        pick = input("\nType a number and press Enter [1]: ").strip() or "1"
        if pick.isdigit() and 1 <= int(pick) <= len(choices):
            provider_id = choices[int(pick) - 1]
            break
        print("Please type one of the numbers above.")

    if provider_id == "other":
        base_url = input("API base URL (e.g. https://api.example.com/v1): ").strip().rstrip("/")
        model = input("Model name: ").strip()
        print("\nGet an API key from that provider's website and copy it.")
    else:
        p = PROVIDERS[provider_id]
        base_url, model = p["base_url"], p["model"]
        print(f"\nHow to get your {p['name'].split(' (')[0]} API key:")
        for n, step in enumerate(p["steps"], 1):
            print(f"  {n}. {step}")

    print("\nNow paste the key below.")
    print("  (To paste in a terminal: right-click, or press Ctrl+V / Ctrl+Shift+V)")
    while True:
        api_key = input("API key: ").strip().strip('"').strip("'")
        if len(api_key) >= 20 and " " not in api_key:
            break
        print("That doesn't look like a full key - copy it again and paste the whole thing.")

    config = {"provider": provider_id, "base_url": base_url,
              "model": model, "api_key": api_key}

    # Check the key works before saving it.
    print("\nChecking your key...")
    ok, message = check_key(config)
    if not ok:
        print(f"Problem: {message}")
        print("Run the program again to retry.")
        sys.exit(1)
    print("Key works!")
    save_config(config)
    return config


# ------------------------------------------------------------ API calls -----

def headers(config):
    return {"Content-Type": "application/json",
            "Authorization": "Bearer " + config["api_key"]}


def list_models(config):
    r = requests.get(config["base_url"] + "/models", headers=headers(config), timeout=30)
    r.raise_for_status()
    return [m["id"].removeprefix("models/") for m in r.json().get("data", [])]


def pick_fallback_model(config, available):
    """If the default model was retired, choose a sensible replacement."""
    ranked = rank_models(config, available)
    return ranked[0] if ranked else None


def rank_models(config, available):
    """Text models on this key, best first (used for fallbacks and backups)."""
    text_models = [m for m in available if not re.search(
        r"image|tts|audio|vision|embed|whisper|guard|live|veo|imagen|aqa|robotics|computer|omni", m)]
    if config["provider"] == "gemini":
        flash = [m for m in text_models if "flash" in m] or text_models
        # full flash before lite, newest version first, stable before preview/exp
        flash.sort(key=lambda m: ("lite" not in m,
                                  [int(x) for x in re.findall(r"\d+", m)[:2]],
                                  "preview" not in m and "exp" not in m), reverse=True)
        return flash
    if config["provider"] == "groq":
        ranked = []
        for want in ("llama-3.3-70b", "gpt-oss-120b", "llama", "qwen"):
            ranked += [m for m in text_models if want in m and m not in ranked]
        return ranked + [m for m in text_models if m not in ranked]
    return text_models


def check_key(config):
    try:
        available = list_models(config)
    except requests.HTTPError as e:
        if e.response is not None and e.response.status_code in (400, 401, 403):
            return False, "the API rejected that key. Make sure you copied the whole thing."
        return False, f"the API returned an error: {e}"
    except requests.RequestException as e:
        return False, f"couldn't reach the API ({e}). Check your internet connection."

    if available and config["model"] not in available:
        replacement = pick_fallback_model(config, available)
        if replacement:
            print(f"(Model '{config['model']}' isn't available, using '{replacement}' instead.)")
            config["model"] = replacement
    return True, ""


def suggested_model(error_text):
    """Some APIs name a replacement in the error, e.g. 'use models/gemini-3.8-flash'."""
    m = re.search(r"use (?:models/)?([\w.\-]+)", error_text)
    return m.group(1) if m else None


RETRY_WAITS = [5, 15, 30]   # seconds to wait before each retry
RETRY_STATUSES = {429, 500, 502, 503, 504}   # "busy" / "server error" codes


def post_with_retry(url, waits=RETRY_WAITS, **kwargs):
    """POST, retrying a few times if the server is slow, busy or unreachable.

    Returns (response, problem). response is None if the server never answered.
    """
    attempts = len(waits) + 1
    r, problem = None, ""
    for attempt in range(1, attempts + 1):
        try:
            r = requests.post(url, timeout=90, **kwargs)
            if r.status_code not in RETRY_STATUSES:
                return r, ""
            problem = "busy" if r.status_code in (429, 503) else f"having trouble (error {r.status_code})"
        except requests.Timeout:
            r, problem = None, "taking too long to answer"
        except requests.ConnectionError:
            r, problem = None, "unreachable (check your internet)"

        if attempt == attempts:
            break
        wait = waits[attempt - 1]
        print(f"The AI server is {problem}. Trying again in {wait} seconds "
              f"(attempt {attempt + 1} of {attempts})...")
        time.sleep(wait)
    return r, problem


def request_data(config, model, prompt):
    data = {
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "max_tokens": 4000,
        "temperature": 0.5,
    }
    if config["provider"] == "gemini":
        # Newer Gemini models "think" first, which eats into max_tokens.
        data["reasoning_effort"] = "low"
    return data


def is_overloaded(r):
    return r is None or r.status_code in (500, 502, 503, 504)


def try_backup_models(config, prompt, max_backups=4):
    """The main model is overloaded: try other models once each."""
    try:
        backups = [m for m in rank_models(config, list_models(config)) if m != config["model"]]
    except requests.RequestException:
        return None
    print(f"'{config['model']}' is overloaded right now, so trying backup models.")
    for model in backups[:max_backups]:
        print(f"  Trying '{model}'...")
        r, _ = post_with_retry(config["base_url"] + "/chat/completions", waits=[],
                               headers=headers(config), json=request_data(config, model, prompt))
        if r is not None and r.ok:
            print()
            return r
    return None


def ask_ai(config, prompt, retried=False):
    r, problem = post_with_retry(config["base_url"] + "/chat/completions",
                                 headers=headers(config),
                                 json=request_data(config, config["model"], prompt))
    if is_overloaded(r):
        backup = try_backup_models(config, prompt)
        if backup is not None:
            r = backup
        elif r is None:
            sys.exit(f"The AI server is still {problem} after several tries, and no backup "
                     "model answered. Wait a few minutes and run the program again.")
        else:
            sys.exit("The AI service is overloaded right now (error "
                     f"{r.status_code}), and no backup model answered. "
                     "Wait a few minutes and run the program again.")
    if r.status_code == 404 and not retried:
        # The model was retired: switch to a current one and try once more.
        replacement = suggested_model(r.text)
        if not replacement:
            try:
                available = [m for m in list_models(config) if m != config["model"]]
                replacement = pick_fallback_model(config, available)
            except requests.RequestException:
                replacement = None
        if replacement:
            print(f"(Model '{config['model']}' was retired, switching to '{replacement}'.)\n")
            config["model"] = replacement
            if load_config() is not None:
                CONFIG_FILE.write_text(json.dumps(config, indent=2))
            return ask_ai(config, prompt, retried=True)
    if r.status_code in (401, 403):
        sys.exit("Your API key was rejected. Run:  python \"SAT Questions.py\" --reset")
    if r.status_code == 429:
        sys.exit("Rate limit hit (too many requests), even after retrying. "
                 "Wait a few minutes and try again.")
    if not r.ok:
        sys.exit(f"API error {r.status_code}: {r.text[:500]}")
    choice = r.json()["choices"][0]
    text = choice["message"]["content"] or ""
    if choice.get("finish_reason") == "length":
        text += "\n\n[The answer was cut off because it hit the length limit.]"
    return text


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
        # Make sure the key still works and the model hasn't been retired.
        old_model = config["model"]
        ok, message = check_key(config)
        if not ok:
            sys.exit(f"Problem: {message}\nRun:  python \"SAT Questions.py\" --reset")
        if config["model"] != old_model and load_config() is not None:
            CONFIG_FILE.write_text(json.dumps(config, indent=2))

    print(f"Using {config['provider']} ({config['model']}). Writing a question...\n")
    question = generate_SAT_question(config, "Reading and Writing", "Information and Ideas", "Hard")
    print(question)


if __name__ == "__main__":
    main()

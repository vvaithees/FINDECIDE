import os, json, time, collections, urllib.request, urllib.error
from flask import Flask, render_template, request, jsonify, abort
from calculations import CALC, PATTERNS


def _load_env(path=".env"):
    """Tiny .env reader (no extra package). Lines look like KEY=value."""
    try:
        for line in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), path), encoding="utf-8"):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    except OSError:
        pass


_load_env()

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 20000  # rejects huge requests

# Each module is described once here; one template (module.html) draws all four pages.
MODULES = {
    "purchase": dict(title="Smart Purchase Decision", line="See what a big purchase really costs.", bg="purchase",
        fields=[("income", "Monthly income (₹)", "60000"), ("expenses", "Monthly expenses (₹)", "30000"),
                ("savings", "Current savings (₹)", "200000"), ("price", "Product price (₹)", "90000"),
                ("down", "Down payment (₹)", "20000"), ("rate", "Interest rate (% per year)", "12"),
                ("months", "Loan duration (months)", "12")]),
    "loans": dict(title="Loan Risk Analyzer", line="Measure the weight of a new EMI.", bg="loans",
        fields=[("income", "Monthly income (₹)", "60000"), ("existing", "Existing monthly EMI (₹)", "8000"),
                ("amount", "Loan amount (₹)", "500000"), ("rate", "Interest rate (% per year)", "10"),
                ("months", "Loan tenure (months)", "60")]),
    "scam": dict(title="Financial Scam Detector", line="Paste a message. See what looks suspicious.", bg="scam",
        fields=[("message", "Message text", "Paste the SMS, email or WhatsApp message here", "area")]),
    "goals": dict(title="Financial Goal Planner", line="Plan savings against rising prices.", bg="goals",
        fields=[("name", "Goal name", "Buy a laptop", "text"), ("savings", "Current savings (₹)", "50000"),
                ("target", "Target amount (₹)", "500000"), ("years", "Time period (years)", "5"),
                ("inflation", "Expected inflation (% per year)", "6"), ("monthly", "Monthly contribution (₹)", "5000"),
                ("ret", "Expected annual return (%, optional)", "0", "opt")]),
}



EXTRA = {
    "purchase": dict(
        how=["EMI = loan x monthly rate x growth factor / (growth factor - 1). Loan = price - down payment.",
             "Free monthly income = income - expenses.",
             "AFFORDABLE needs an EMI of 20% of income or less and savings left that cover 3 months of expenses."],
        tips=["A bigger down payment lowers both the EMI and the total interest.",
              "A shorter duration raises the EMI but cuts the interest you pay.",
              "Keep an emergency fund before taking any loan."]),
    "loans": dict(
        how=["New EMI uses the standard bank loan formula.",
             "Burden = (existing EMI + new EMI) / monthly income.",
             "In this prototype LOW is up to 30%, MODERATE up to 50%, and HIGH above 50%."],
        tips=["Compare total repayment, not just the monthly EMI.",
              "Interest can add a large share on top of what you borrow.",
              "A missed EMI can hurt your credit score."]),
    "scam": dict(
        how=["The tool looks for 13 warning phrases such as OTP, urgent and processing fee.",
             "Every phrase adds points, and the total is capped at 100.",
             "The score is a simulated indicator, not a fraud probability. Your text is not stored."],
        tips=["Banks never ask for your OTP, PIN or password.",
              "Do not click links in unexpected messages.",
              "Report fraud at cybercrime.gov.in or call 1930."]),
    "goals": dict(
        how=["Future cost = target x (1 + inflation) ^ years.",
             "Projected value = savings and monthly contributions grown at the optional return.",
             "Required contribution is the monthly amount that would close the gap."],
        tips=["Inflation makes the same goal cost more later.",
              "Starting early helps more than saving a bit extra later.",
              "Investment returns are hypothetical and not guaranteed."]),
}
for _k, _v in EXTRA.items():
    MODULES[_k].update(_v)

GLOSSARY = [
    ("EMI", "The fixed monthly payment of a loan. It covers part of the amount borrowed and the interest."),
    ("Principal", "The amount you borrow, before any interest is added."),
    ("Down payment", "The part of the price you pay upfront, so you borrow less."),
    ("Tenure", "How long you take to repay a loan. Longer means smaller EMIs but more interest."),
    ("Free monthly income", "What is left of your income after monthly expenses."),
    ("Inflation", "The yearly rise in prices. A goal costs more in the future than it does today."),
]
ROUTES = ["/", "/dashboard"] + [f"/m/{s}" for s in MODULES]


@app.context_processor
def inject():
    return {"MODULES": MODULES, "GLOSSARY": GLOSSARY,
            "FD_DATA": {"mods": {s: m["title"] for s, m in MODULES.items()}, "routes": ROUTES}}


@app.route("/")
def index():
    return render_template("index.html", bg="home")


@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html", bg="home")


@app.route("/m/<slug>")
def module(slug):
    if slug not in MODULES:
        abort(404)
    return render_template("module.html", slug=slug, m=MODULES[slug], bg=MODULES[slug]["bg"])


@app.post("/api/<slug>")
def api(slug):
    if slug not in CALC:
        abort(404)
    result = CALC[slug](request.get_json(silent=True) or {})
    return jsonify(result), (400 if "errors" in result else 200)


# ---------------- AI assistant (secure backend endpoint) ----------------
# The API key is read from the environment on the server. It never reaches the browser.
_hits = collections.defaultdict(collections.deque)


def _knowledge():
    out = ["FINDECIDE is an educational prototype website with a dashboard and four tools. "
           "Results are simulated estimates, not professional financial advice."]
    for s, m in MODULES.items():
        out.append(f"TOOL: {m['title']} | page: /m/{s} | purpose: {m['line']} | inputs: "
                   + ", ".join(f[1] for f in m["fields"]) + "\n  How it works: " + " ".join(m["how"])
                   + "\n  Tips: " + " ".join(m["tips"]))
    out.append("Purchase result rules: NOT RECOMMENDED if savings do not cover the down payment, or the EMI is more than "
               "free monthly income, or the EMI is over 40% of income. AFFORDABLE if EMI is 20% of income or less and "
               "savings left cover 3 months of expenses. Otherwise THINK AGAIN.")
    out.append("Goal result rules: ON TRACK when projected value reaches the inflation-adjusted cost, NEARLY THERE at 75% "
               "or more of it, otherwise SHORTFALL. Returns are hypothetical.")
    out.append("Scam phrases and points: " + ", ".join(f"{p} ({w})" for p, w in PATTERNS.items())
               + ". Bands: LOW 0-30, MEDIUM 31-60, HIGH 61-100. The score is not a fraud probability.")
    out.append("Glossary: " + " ".join(f"{t}: {d}" for t, d in GLOSSARY))
    out.append("Dashboard (/dashboard): tool shortcuts, the visitor's own usage counts kept on their device, and financial basics.")
    return "\n".join(out)


def _system(page):
    return ("You are the FINDECIDE assistant, a friendly guide inside the FINDECIDE website. Explain the tools, topics, "
            "formulas and terms, and help people find the right page. Use ONLY the information below; if a question is "
            "outside it, say so briefly and point to the closest tool. Never give personal investment, tax or legal advice, "
            "and remind people results are simulated when relevant. Never ask for OTPs, PINs, passwords or bank details. "
            "You cannot see what the visitor typed into the tools or their results. Keep answers under about 110 words, "
            "in plain language. To send someone to a page, write a markdown link using only these paths: "
            + ", ".join(ROUTES) + ", for example [Loan Risk Analyzer](/m/loans). Use **bold** sparingly.\n\n"
            + f"The visitor is currently on: {page}\n\nWEBSITE INFORMATION\n" + _knowledge())


class AIError(Exception):
    def __init__(self, status, msg):
        super().__init__(msg)
        self.status, self.msg = status, msg


def _call_ai(system, messages):
    key = os.environ.get("ANTHROPIC_API_KEY", "").strip()
    if not key:
        raise AIError(503, "The AI assistant is not set up yet. The site owner needs to add ANTHROPIC_API_KEY (see README).")
    body = json.dumps({"model": os.environ.get("ANTHROPIC_MODEL", "claude-sonnet-5-5"), "max_tokens": 600,
                       "system": system, "messages": messages}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, method="POST",
                                 headers={"content-type": "application/json", "x-api-key": key,
                                          "anthropic-version": "2023-06-01"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        app.logger.warning("AI API returned HTTP %s", e.code)
        if e.code in (401, 403):
            raise AIError(502, "The AI service rejected the API key. Please check the key in the server settings.")
        if e.code == 429:
            raise AIError(429, "The AI service is busy right now. Please try again in a moment.")
        raise AIError(502, "The AI service could not answer. Please try again.")
    except (urllib.error.URLError, TimeoutError, OSError):
        raise AIError(502, "Could not reach the AI service. Please check the internet connection and try again.")
    text = "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text").strip()
    if not text:
        raise AIError(502, "The AI service sent an empty answer. Please try again.")
    return text


@app.post("/api/chat")
def chat():
    ip, now = request.remote_addr or "?", time.time()
    q = _hits[ip]
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= 15:
        return jsonify(error="You are sending messages very quickly. Please wait a minute."), 429
    q.append(now)
    data = request.get_json(silent=True) or {}
    msgs = []
    for m in (data.get("messages") or [])[-8:]:
        if isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str):
            text = m["content"].strip()[:1200]
            if text and (not msgs or msgs[-1]["role"] != m["role"]):
                msgs.append({"role": m["role"], "content": text})
    while msgs and msgs[0]["role"] != "user":
        msgs.pop(0)
    if not msgs or msgs[-1]["role"] != "user":
        return jsonify(error="Please type a question first."), 400
    page = data.get("page") if data.get("page") in ROUTES else "/"
    try:
        return jsonify(reply=_call_ai(_system(page), msgs))
    except AIError as e:
        return jsonify(error=e.msg), e.status


if __name__ == "__main__":
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")

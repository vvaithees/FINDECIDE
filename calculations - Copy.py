"""All money maths lives here. No Flask, no animation: easy to test and explain."""
import re


def emi(p, rate, n):
    r = rate / 1200
    return p / n if r == 0 else p * r * (1 + r) ** n / ((1 + r) ** n - 1)


def num(d, errs, key, lo=0, hi=1e10, opt=False, default=0.0):
    raw = str(d.get(key, "")).strip()
    if raw == "":
        if opt:
            return default
        errs[key] = "This field is required"
        return 0.0
    try:
        x = float(raw)
    except ValueError:
        errs[key] = "Enter a number"
        return 0.0
    if not lo <= x <= hi:
        errs[key] = f"Enter a value from {lo:g} to {hi:g}"
        return 0.0
    return x


def purchase(d):
    e = {}
    inc = num(d, e, "income", 1); exp = num(d, e, "expenses"); sav = num(d, e, "savings")
    price = num(d, e, "price", 1); down = num(d, e, "down"); rate = num(d, e, "rate", 0, 50)
    n = int(num(d, e, "months", 1, 360))
    if not e and down > price:
        e["down"] = "Down payment cannot exceed the price"
    if e:
        return {"errors": e}
    loan = price - down
    m = emi(loan, rate, n) if loan > 0 else 0
    total = m * n
    left, free, ratio = sav - down, inc - exp, m / inc * 100
    cover = left / exp if exp > 0 else 0
    notes = []
    if left < 0: notes.append(["red", "Your savings do not cover the down payment."])
    if m > free: notes.append(["red", "The EMI is higher than your monthly free income."])
    if ratio > 40: notes.append(["red", "The EMI takes more than 40% of your income."])
    elif ratio > 20: notes.append(["amber", "The EMI takes more than 20% of your income."])
    if 0 <= left and exp > 0 and cover < 3: notes.append(["amber", "Savings left cover under 3 months of expenses."])
    if not notes: notes.append(["green", "EMI is light and savings stay healthy."])
    if left < 0 or m > free or ratio > 40: lvl, lab = "red", "NOT RECOMMENDED"
    elif ratio <= 20 and cover >= 3: lvl, lab = "green", "AFFORDABLE"
    else: lvl, lab = "amber", "THINK AGAIN"
    return {"status": {"level": lvl, "label": lab}, "pct": min(ratio, 100), "pctlabel": "EMI share of income",
            "items": [["Loan amount", loan, "inr"], ["Monthly EMI", m, "inr"], ["Total repayment", total, "inr"],
                      ["Total interest", total - loan if loan > 0 else 0, "inr"], ["Savings left", left, "inr"],
                      ["Free monthly income", free, "inr"], ["EMI to income", ratio, "pct"],
                      ["Expenses covered by savings", cover, "mo"]], "notes": notes}


def loans(d):
    e = {}
    inc = num(d, e, "income", 1); old = num(d, e, "existing", 0); amt = num(d, e, "amount", 1)
    rate = num(d, e, "rate", 0, 50); n = int(num(d, e, "months", 1, 360))
    if e:
        return {"errors": e}
    m = emi(amt, rate, n); total = m * n; combined = m + old; burden = combined / inc * 100
    lvl, lab = ("green", "LOW BURDEN") if burden <= 30 else ("amber", "MODERATE BURDEN") if burden <= 50 else ("red", "HIGH BURDEN")
    notes = [[lvl, f"All EMIs together would use {burden:.1f}% of monthly income."],
             ["amber" if total - amt > amt * 0.3 else "green", f"Interest adds {(total - amt) / amt * 100:.0f}% on top of the loan."]]
    return {"status": {"level": lvl, "label": lab}, "pct": min(burden, 100), "pctlabel": "EMI burden",
            "items": [["New EMI", m, "inr"], ["Total repayment", total, "inr"], ["Total interest", total - amt, "inr"],
                      ["Combined monthly EMI", combined, "inr"], ["EMI burden", burden, "pct"]], "notes": notes,
            "split": [amt, total - amt]}


PATTERNS = {"urgent": 10, "immediately": 10, "processing fee": 15, "otp": 20, "password": 20, "pin": 20,
            "bank details": 15, "guaranteed return": 20, "double your money": 25, "prize": 12, "winner": 12,
            "click this link": 15, "verify account": 15}


def scam(d):
    text = str(d.get("message", ""))[:5000]
    if not text.strip():
        return {"errors": {"message": "Paste a message to analyse"}}
    hits = [(p, w) for p, w in PATTERNS.items() if re.search(r"\b" + re.escape(p) + r"\b", text, re.I)]
    score = min(100, sum(w for _, w in hits))
    lvl, lab = ("green", "LOW RISK") if score <= 30 else ("amber", "MEDIUM RISK") if score <= 60 else ("red", "HIGH RISK")
    notes = [[lvl, "Score = sum of the weights of matched phrases, capped at 100. It is a simulated indicator, not a fraud probability."]]
    notes += [["amber", f'"{p}" adds {w} points.'] for p, w in hits]
    tips = {"green": "No common warning phrases found, but still verify the sender.",
            "amber": "Do not click links. Contact the organisation using its official number.",
            "red": "Do not reply or pay anything. Never share OTP, PIN or password. Report it at cybercrime.gov.in."}
    notes.append(["green", tips[lvl]])
    return {"status": {"level": lvl, "label": lab}, "pct": score, "pctlabel": "Simulated risk score",
            "items": [["Risk score", score, "num"], ["Phrases found", len(hits), "num"]], "notes": notes,
            "words": [p for p, _ in hits]}


def goals(d):
    e = {}
    name = str(d.get("name", "")).strip()[:40] or "Your goal"
    sav = num(d, e, "savings"); tgt = num(d, e, "target", 1); yrs = int(num(d, e, "years", 1, 50))
    inf = num(d, e, "inflation", 0, 30); mon = num(d, e, "monthly"); ret = num(d, e, "ret", 0, 30, opt=True)
    if e:
        return {"errors": e}
    mr = ret / 1200
    def growth(k): return (1 + mr) ** k
    def annuity(k): return ((1 + mr) ** k - 1) / mr if mr else k
    n = yrs * 12
    future = tgt * (1 + inf / 100) ** yrs
    proj = sav * growth(n) + mon * annuity(n)
    need = max(future - sav * growth(n), 0)
    req = need / annuity(n)
    gap = future - proj; pct = min(proj / future * 100, 100)
    lvl, lab = ("green", "ON TRACK") if gap <= 0 else ("amber", "NEARLY THERE") if pct >= 75 else ("red", "SHORTFALL")
    notes = [[lvl, f"{name}: projected savings cover {pct:.0f}% of the inflation-adjusted cost."],
             ["amber", "Investment returns are hypothetical and not guaranteed."]]
    return {"status": {"level": lvl, "label": lab}, "pct": pct, "pctlabel": "Goal completion",
            "items": [["Estimated future cost", future, "inr"], ["Projected value", proj, "inr"],
                      ["Projected value in today's money", proj / (1 + inf / 100) ** yrs, "inr"],
                      ["Required monthly contribution", req, "inr"],
                      ["Shortfall" if gap > 0 else "Surplus", abs(gap), "inr"], ["Goal completion", pct, "pct"]],
            "notes": notes, "series": [sav * growth(y * 12) + mon * annuity(y * 12) for y in range(yrs + 1)], "target": future}


CALC = {"purchase": purchase, "loans": loans, "scam": scam, "goals": goals}

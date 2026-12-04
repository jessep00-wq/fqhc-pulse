"""Synthetic-only browser checks; never navigate to the application or sign in."""
import asyncio
import json
from pathlib import Path
from playwright.async_api import async_playwright

OUT = Path("/tmp/browser/specialists")
OUT.mkdir(parents=True, exist_ok=True)
receipts = []

def check(name, condition):
    assert condition, name
    receipts.append(name)

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        blocked = []
        errors = []
        async def local_only(route):
            if route.request.url.startswith("http://127.0.0.1:8092/"):
                await route.continue_()
            else:
                blocked.append(route.request.url)
                await route.abort()
        await context.route("**/*", local_only)
        await context.add_init_script("Object.defineProperty(navigator, 'clipboard', {value: {writeText: async text => {window.fixtureCopy = text;}}});")
        page = await context.new_page()
        page.on("pageerror", lambda err: errors.append(str(err)))
        for path, label, testid in [("pdsa", "PDSA Improvement Coach", "specialist-pdsa_coach"), ("binder", "HRSA Readiness Specialist", "specialist-hrsa_readiness")]:
            for gate in ["off", "other"]:
                await page.goto(f"http://127.0.0.1:8092/{path}?gate={gate}")
                await page.get_by_role("heading", name=f"Synthetic {'PDSA detail' if path == 'pdsa' else 'audit binder'} context").wait_for()
                await page.wait_for_timeout(150)
                check(f"{path}: {gate} pilot hidden", await page.get_by_test_id(testid).count() == 0)
            await page.goto(f"http://127.0.0.1:8092/{path}?gate=on")
            panel = page.get_by_test_id(testid)
            await panel.wait_for()
            check(f"{path}: correct specialist visible", label in await panel.inner_text())
            check(f"{path}: no draft before generation", await panel.get_by_role("button", name="Copy draft").count() == 0)
            await panel.get_by_role("textbox").fill("Aggregate completion is 52%")
            await panel.get_by_role("button", name="Draft suggestions").click()
            drafting = panel.get_by_role("button", name="Drafting…")
            await drafting.wait_for()
            check(f"{path}: pending button disabled", await drafting.is_disabled())
            await panel.get_by_role("button", name="Copy draft").wait_for()
            text = await panel.inner_text()
            check(f"{path}: unsupported metadata explicitly unverified", "Source text and sections have not been reviewed" in text and "unverified practice recommendation" in text)
            check(f"{path}: fake citations not rendered", "Source: " not in text and "S99" not in text)
            check(f"{path}: no domain write controls", await panel.get_by_role("button").all_text_contents() == ["Draft suggestions", "Copy draft"])
            if path == "pdsa":
                for field in ["SMART aim:", "Root-cause hypotheses (to test, not proven):", "Small-scale test:", "Outcome Measure:", "Process Measure:", "Balancing Measure:", "Owner role:", "Study on:", "Adopt:", "Adapt:", "Abandon:"]:
                    check(f"pdsa: {field} rendered", field in text)
                check("pdsa: three numerator and denominator pairs", text.count("Numerator:") == 3 and text.count("Denominator:") == 3)
            else:
                for state, number in [("present", 2), ("missing", 2), ("unverified", 1)]:
                    check(f"binder: deterministic {state} count {number}", await panel.get_by_text(state, exact=True).count() == number)
                check("binder: at most five prioritized actions", await panel.locator("ol > li").count() == 5)
                check("binder: proposed owners and dates", text.count("proposed owner: Quality director; target 2026-12-11") == 5)
                check("binder: five existing evidence links", await panel.locator('a[href="/dashboard/audit-binder"], a[href="/dashboard/pdsa-lab"]').count() == 5)
            await panel.get_by_role("button", name="Copy draft").click()
            copied = await page.evaluate("window.fixtureCopy")
            check(f"{path}: draft-only copy", "DRAFT" in copied and "not saved" in copied)
            if path == "pdsa":
                for field in ["SMART aim:", "Root-cause hypotheses (not proven):", "Small test:", "Outcome measure:", "Process measure:", "Balancing measure:", "Owner role:", "Study date:", "Adopt if:", "Adapt if:", "Abandon if:"]:
                    check(f"pdsa: copied {field}", field in copied)
            else:
                check("binder: copied deterministic states and five actions", all(f"[{s}]" in copied for s in ["present", "missing", "unverified"]) and copied.count("practice recommendation") == 5)
            await page.screenshot(path=str(OUT / f"{path}-draft.png"))
            for scenario, expected in [("failure", "Nothing was saved."), ("throw", "The request failed. Try again."), ("readonly", "Your role does not permit")]:
                await page.goto(f"http://127.0.0.1:8092/{path}?gate=on&scenario={scenario}")
                panel = page.get_by_test_id(testid)
                await panel.get_by_role("button", name="Draft suggestions").click()
                await panel.get_by_text(expected, exact=False).wait_for()
                check(f"{path}: {scenario} error visible and no draft", await panel.get_by_role("button", name="Copy draft").count() == 0)
                check(f"{path}: {scenario} retry available", await panel.get_by_role("button", name="Draft suggestions").is_enabled())
            await page.goto(f"http://127.0.0.1:8092/{path}?gate=on")
            panel = page.get_by_test_id(testid)
            await panel.get_by_role("textbox").fill("MRN: 12345678")
            await panel.get_by_role("button", name="Draft suggestions").click()
            await panel.get_by_role("alert").wait_for()
            check(f"{path}: identifier refusal", "patient-identifying information" in await panel.get_by_role("alert").inner_text())
            check(f"{path}: identifier has no output", await panel.get_by_role("button", name="Copy draft").count() == 0)
            await page.screenshot(path=str(OUT / f"{path}-refusal.png"))
        mobile = await browser.new_context(viewport={"width": 390, "height": 844})
        await mobile.route("**/*", local_only)
        mpage = await mobile.new_page()
        for path in ["pdsa", "binder"]:
            await mpage.goto(f"http://127.0.0.1:8092/{path}?gate=on")
            await mpage.get_by_role("button", name="Draft suggestions").click()
            await mpage.get_by_role("button", name="Copy draft").wait_for()
            check(f"{path}: mobile fits without horizontal overflow", await mpage.evaluate("document.documentElement.scrollWidth <= innerWidth"))
            await mpage.screenshot(path=str(OUT / f"{path}-mobile.png"))
        check("no external network requests attempted", not blocked)
        check("no browser runtime errors", not errors)
        report = {"passed": len(receipts), "failed": 0, "assertions": receipts, "external_requests": len(blocked), "runtime_errors": errors, "scope": "Isolated production SpecialistPanel and useFeatureFlags; synthetic contexts and mocked RPC. Not live end-to-end."}
        (OUT / "receipts.json").write_text(json.dumps(report, indent=2))
        print(json.dumps(report, indent=2))
        await browser.close()

asyncio.run(main())
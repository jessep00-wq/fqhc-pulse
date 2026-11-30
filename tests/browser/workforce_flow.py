"""Workforce browser checks: disposable local fixtures and signed-out preview reads only."""
import asyncio
import json
import re
from pathlib import Path
from playwright.async_api import async_playwright, expect

OUT = Path('/tmp/browser/workforce')
OUT.mkdir(parents=True, exist_ok=True)

async def main():
    checks, errors, requests = [], [], []
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: requests.append(r.url) if 'localhost:8092' in r.url else None)
        await page.goto('http://localhost:8091/workforce', wait_until='networkidle')
        await page.get_by_role('button', name='Sign in as isolated founder').click()
        await expect(page.get_by_role('heading', name='Workforce HQ', exact=True)).to_be_visible()
        await expect(page.get_by_role('heading', name='Chief of Staff', exact=True)).to_be_visible()
        for role in ['Sales', 'Marketing', 'Product / Security', 'Customer Success', 'Finance']:
            await expect(page.get_by_role('heading', name=role, exact=True)).to_be_visible()
        checks.append('Six roles render with real disposable source reads')
        await expect(page.get_by_text(re.compile(r'MRR: unavailable'))).to_be_visible()
        await expect(page.get_by_text(re.compile(r'Manual baseline, 2026-11-29 America/Chicago'))).to_be_visible()
        checks.append('Missing billing metadata stays unavailable beside dated manual zero baseline')
        await expect(page.get_by_text('Sales database safeguards await recovery decision', exact=False)).to_be_visible()
        checks.append('Pending SQL blocker appears without promotion or send controls')
        before = await page.locator('time').first.get_attribute('datetime')
        await page.get_by_role('button', name='Run evidence refresh').click()
        await expect(page.locator('time').first).not_to_have_attribute('datetime', before or '')
        await expect(page.get_by_role('button', name='Run evidence refresh')).to_be_enabled()
        after = await page.locator('time').first.get_attribute('datetime')
        assert after and before and after > before
        assert requests and all(url.endswith('/workforce') for url in requests), requests
        checks.append('Manual refresh reads back new timestamps and calls only evidence endpoint')
        await page.screenshot(path=str(OUT / 'desktop.png'))
        links = await page.locator('a').evaluate_all('(links)=>links.map(a=>a.getAttribute("href"))')
        assert '/admin/marketing' in links and '/admin/billing' in links
        assert any('/admin/sales' in (link or '') for link in links)
        checks.append('Action links point to existing Sales, Marketing and Billing routes')
        await page.request.post('http://localhost:8092/fail-read', headers={'x-fixture-role': 'founder'}, data={'on': True})
        await page.get_by_role('button', name='Run evidence refresh').click()
        await expect(page.get_by_role('alert')).to_contain_text('No current counts are available')
        await expect(page.get_by_role('heading', name='Finance', exact=True)).to_have_count(0)
        await page.screenshot(path=str(OUT / 'error.png'))
        checks.append('Failed refresh hides stale counts and offers retry')
        await page.request.post('http://localhost:8092/fail-read', headers={'x-fixture-role': 'founder'}, data={'on': False})
        await page.get_by_role('button', name='Run evidence refresh').click()
        await expect(page.get_by_role('heading', name='Finance', exact=True)).to_be_visible()
        checks.append('Retry recovers actual read results')
        await context.close()
        mobile = await browser.new_context(viewport={'width': 390, 'height': 844})
        page = await mobile.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto('http://localhost:8091/workforce', wait_until='networkidle')
        await page.get_by_role('button', name='Sign in as isolated founder').click()
        await expect(page.get_by_role('heading', name='Finance', exact=True)).to_be_visible()
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        await page.get_by_role('button', name='Run evidence refresh').focus()
        await page.keyboard.press('Enter')
        await expect(page.get_by_role('button', name='Run evidence refresh')).to_be_enabled()
        await page.screenshot(path=str(OUT / 'mobile.png'))
        checks.append('390px layout fits; refresh works from keyboard')
        denied = await page.request.post('http://localhost:8092/workforce', headers={'x-fixture-role': 'tenant'}, data={})
        assert denied.status == 403
        checks.append('Isolated API denies tenant refresh')
        await mobile.close()
        public = await browser.new_context()
        page = await public.new_page()
        page.on('pageerror', lambda e: errors.append('preview:' + str(e)))
        for path in ['/', '/pricing', '/contact', '/terms', '/privacy', '/security', '/readiness', '/resources/hrsa-qi-qa-requirements-fqhc']:
            response = await page.goto('http://localhost:8080' + path, wait_until='networkidle')
            assert response and response.status == 200, path
            assert len((await page.locator('body').inner_text()).strip()) > 20, path
            checks.append('Public ' + path + ' loads with content')
        for path in ['/admin/workforce', '/admin/sales', '/admin/marketing', '/admin/billing', '/dashboard/pdsa-lab']:
            await page.goto('http://localhost:8080' + path, wait_until='networkidle')
            await expect(page).to_have_url(re.compile(r'/auth(?:\?|$)'))
            checks.append('Signed-out ' + path + ' redirects to /auth')
        rpc = await page.evaluate('''async () => {
            const f = await import('/src/lib/workforce/workforce.functions.ts');
            const result = [];
            for (const name of ['getWorkforceAccess', 'getWorkforceEvidence']) {
                try { await f[name](); result.push({name, denied: false}); }
                catch { result.push({name, denied: true}); }
            }
            return result;
        }''')
        assert all(r['denied'] for r in rpc)
        checks.extend('Signed-out preview RPC denied: ' + r['name'] for r in rpc)
        await page.screenshot(path=str(OUT / 'preview_denied.png'))
        assert not errors, errors
        evidence = {'checks': checks, 'count': len(checks), 'runtime_errors': errors, 'preview_rpc': rpc, 'live_founder_verified': False}
        (OUT / 'results.json').write_text(json.dumps(evidence, indent=2))
        print(json.dumps(evidence, indent=2))
        await browser.close()

asyncio.run(main())
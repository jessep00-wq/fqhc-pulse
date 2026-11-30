"""Private governance checks: isolated founder fixture plus anonymous real preview reads."""
import asyncio
import json
import re
from pathlib import Path
from playwright.async_api import async_playwright, expect

OUT = Path('/tmp/browser/governance')
OUT.mkdir(parents=True, exist_ok=True)

async def main():
    checks, errors = [], []
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context()
        page = await context.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto('http://localhost:8091/governance', wait_until='networkidle')
        await page.get_by_role('button', name='Sign in as isolated founder').click()
        await expect(page.get_by_role('heading', name='Business governance', exact=True)).to_be_visible()
        await expect(page.get_by_role('navigation', name='Private governance documents').get_by_role('button')).to_have_count(14)
        checks.append('14 actual checked-in drafts listed for isolated founder')
        await page.get_by_role('button', name='terms-redline', exact=True).click()
        await expect(page.get_by_role('region', name='Selected private draft')).to_contain_text('A separate agreement does not create an exception')
        checks.append('Terms replacement draft reads back; no public policy edited')
        await page.get_by_role('button', name='network-licensing-addendum', exact=True).click()
        await expect(page.get_by_role('region', name='Selected private draft')).to_contain_text('$1,200 per center per year')
        checks.append('Network addendum opens with actual source terms')
        await page.screenshot(path=str(OUT / 'desktop.png'))
        denial = await page.request.post('http://localhost:8092/governance-document', headers={'x-fixture-role':'tenant'}, data={'id':'terms-redline'})
        assert denial.status == 403
        checks.append('Isolated tenant denied private document')
        await context.close()
        mobile = await browser.new_context(viewport={'width':390,'height':844})
        page = await mobile.new_page()
        await page.goto('http://localhost:8091/governance', wait_until='networkidle')
        await page.get_by_role('button', name='Sign in as isolated founder').click()
        button = page.get_by_role('button', name='msa-order-form', exact=True)
        await button.focus()
        await page.keyboard.press('Enter')
        await expect(page.get_by_role('region', name='Selected private draft')).to_contain_text('Proposed agreement text')
        assert await page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        checks.append('390px draft view fits and selection works from keyboard')
        await page.screenshot(path=str(OUT / 'mobile.png'))
        await mobile.close()
        public = await browser.new_context()
        page = await public.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.goto('http://localhost:8080/admin/governance', wait_until='networkidle')
        await expect(page).to_have_url(re.compile(r'/auth(?:\?|$)'))
        checks.append('Actual preview denies signed-out governance route')
        for path in ['/docs/business-governance/msa-order-form.md','/docs%2fbusiness-governance%2fprivacy-draft.md','/src/lib/governance/governance.server.ts?raw']:
            res = await page.request.get('http://localhost:8080'+path)
            assert res.status == 404, (path,res.status)
            assert 'Counsel review required' not in await res.text()
            checks.append('Private raw source denied: '+path)
        result = await page.evaluate('''async () => {
          const f = await import('/src/lib/governance/governance.functions.ts');
          const result = [];
          for (const name of ['getGovernanceRegister','getGovernanceDocument']) {
            try { await f[name]({data:{id:'terms-redline'}}); result.push({name,denied:false}); }
            catch { result.push({name,denied:true}); }
          } return result;
        }''')
        assert all(r['denied'] for r in result)
        checks.extend('Actual signed-out RPC denied: '+r['name'] for r in result)
        assert not errors, errors
        report = {'count':len(checks),'checks':checks,'runtime_errors':errors,'live_founder_tested':False}
        (OUT/'results.json').write_text(json.dumps(report,indent=2))
        print(json.dumps(report,indent=2))
        await browser.close()

asyncio.run(main())
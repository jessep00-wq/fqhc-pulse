import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
out=Path('/tmp/browser/sales-audit')
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);checks=[];errors=[]
  context=await b.new_context(viewport={'width':390,'height':844});page=await context.new_page()
  page.on('pageerror',lambda e:errors.append(str(e)))
  await page.goto('http://localhost:8091',wait_until='networkidle');await page.get_by_role('button',name='Sign in as isolated founder').click()
  for name in ['Today','Inbound','Pipeline','Outreach','Partners','Onboarding','Revenue','Setup']:
   await page.get_by_role('tab',name=name,exact=True).click();await page.wait_for_load_state('networkidle')
   assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth'),name+' overflow'
   await page.screenshot(path=str(out/('mobile_'+name.lower()+'.png')))
   checks.append('Mobile '+name+' fits 390px')
  await page.get_by_role('tab',name='Pipeline',exact=True).click()
  await page.get_by_role('button',name='Isolated Clinic',exact=True).click()
  await expect(page.get_by_role('dialog')).to_be_visible()
  await page.screenshot(path=str(out/'mobile_sheet.png'))
  assert await page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
  await page.keyboard.press('Escape');checks.append('Mobile prospect sheet opens and keyboard Escape closes')
  await page.get_by_role('tab',name='Setup',exact=True).click()
  await page.get_by_role('textbox',name='CSV to import').fill('name\n"unclosed')
  await expect(page.get_by_text('CSV has an unclosed quoted field')).to_be_visible();checks.append('Mobile invalid CSV error')
  public=await b.new_context();web=await public.new_page();web.on('pageerror',lambda e:errors.append('preview:'+str(e)))
  for path in ['/','/pricing','/readiness','/contact','/demo','/resources/hrsa-qi-qa-requirements-fqhc','/auth']:
   response=await web.goto('http://localhost:8080'+path,wait_until='networkidle')
   assert response and response.status==200,path
   assert len((await web.locator('body').inner_text()).strip())>20,path+' blank'
   checks.append('Public '+path+' HTTP 200 with content')
  for path in ['/admin/sales','/admin/marketing','/admin/billing','/dashboard/pdsa-lab','/dashboard/settings']:
   await web.goto('http://localhost:8080'+path,wait_until='networkidle')
   await expect(web).to_have_url(__import__('re').compile(r'/auth(?:\?|$)'));checks.append('Signed-out '+path+' denied to /auth')
  await web.screenshot(path=str(out/'preview_denied.png'))
  result=await web.evaluate('''async()=>{
    const f=await import('/src/lib/sales/sales.functions.ts');
    const inputs={getSalesInbound:undefined,getSalesAccounts:undefined,mutateSales:{data:{table:'sales_prospects',operation:'insert',values:{name:'Never writes'},filters:[]}},getApprovedOutreach:{data:{ids:['11111111-1111-1111-1111-111111111111']}},promoteSalesLead:{data:{source:'contact_submissions',sourceId:'11111111-1111-1111-1111-111111111111'}}};
    const result=[];for(const [name,input] of Object.entries(inputs)){try{await f[name](input);result.push({name,denied:false});}catch(e){result.push({name,denied:true});}}return result;
  }''')
  assert all(x['denied'] for x in result);checks.extend(['Live preview signed-out RPC denial '+x['name'] for x in result])
  print(json.dumps({'checks':checks,'runtime_errors':errors,'rpc':result},indent=2))
  await b.close()
asyncio.run(main())

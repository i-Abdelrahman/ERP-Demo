from playwright.sync_api import sync_playwright
import json, os
from pathlib import Path
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox'])
    errors=[]
    for width,height in [(375,812),(1440,900)]:
      for plan in ['asas','pro','premium']:
        ctx=browser.new_context(viewport={'width':width,'height':height},accept_downloads=True)
        page=ctx.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('dialog',lambda d:d.accept())
        page.goto('http://127.0.0.1:4173/'+plan)
        page.wait_for_selector('h1')
        assert page.locator('h1').inner_text()=='Crystal ERP'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,plan)
        def go(name):
          if width<850:
            if page.locator('#sidebar').is_visible()==False: page.locator('#more').click()
          page.locator('#sidebar [data-go="'+name+'"]').click()
        assert page.locator('#sidebar [data-go=documents]').count()==(1 if plan=='premium' else 0)
        assert page.locator('#sidebar [data-go=stock]').count()==(0 if plan=='asas' else 1)
        go('sale')
        page.locator('[name=party]').fill('اختبار عميل')
        page.locator('[name=qty]').first.fill('2')
        page.locator('#addline').click()
        page.locator('[name=id]').last.select_option('2')
        page.locator('[name=qty]').last.fill('3')
        assert '755' in page.locator('#invoice-total').inner_text()
        page.locator('[data-remove-line]').last.click()
        assert '290' in page.locator('#invoice-total').inner_text()
        page.locator('#addline').click()
        page.locator('[name=id]').last.select_option('2')
        page.locator('[name=qty]').last.fill('3')
        page.locator('[name=paid]').fill('100')
        page.locator('#trade button[type=submit], #trade button:not([type])').last.click()
        c=page.locator('.invoice-card').first
        c.get_by_text('اختبار عميل',exact=True).wait_for(); assert 'اختبار عميل' in c.inner_text() and '755' in c.inner_text()
        c.locator('summary').click()
        assert c.locator('details .line').count()==2
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,plan,'sale')
        page.reload();go('sale')
        assert 'اختبار عميل' in page.locator('.invoice-card').first.inner_text()
        if plan!='asas':
          assert page.locator('.invoice-card').first.locator('[data-print]').count()==1
          go('stock')
          assert page.locator('[data-count]').count()==3
        if plan=='premium':
          go('documents')
          page.locator('[name=party]').fill('عميل مستند')
          page.locator('#quote button:not([type])').click()
          page.locator('[data-advance]').click()
          page.locator('[data-advance]').click()
          assert page.locator('[data-advance]').count()==0
          go('advanced')
          with page.expect_download() as download:page.locator('#backup').click()
          downloaded=download.value.path()
          raw=Path(downloaded).read_text()
          assert json.loads(raw)['documents'][0]['status']=='converted'
          page.locator('#restore').set_input_files(str(downloaded))
          page.wait_for_timeout(200)
          assert 'معاينة التقرير البريدي' in page.locator('main').inner_text()
          page.locator('[name=date]').fill(page.locator('[name=date]').get_attribute('max'))
          page.locator('#close-period button').click()
          assert 'لا يوجد' not in page.locator('main').inner_text()
        ctx.close()
        print('PASS',plan,width)
    assert not errors,errors
    browser.close()

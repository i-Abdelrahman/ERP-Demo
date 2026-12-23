from playwright.sync_api import sync_playwright
import os,json
URL=os.getenv("BASE_URL","http://127.0.0.1:4173")
with sync_playwright() as p:
    args=dict(executable_path=os.getenv("CHROMIUM_PATH"),headless=True,args=["--no-sandbox"])
    if os.getenv("ERP_TEST_PROXY"): args["proxy"]={"server":os.environ["HTTPS_PROXY"]}
    browser=p.chromium.launch(**args)
    for width,height in [(393,852),(1440,900)]:
      for plan in ["asas","pro","premium"]:
        ctx=browser.new_context(viewport={"width":width,"height":height},accept_downloads=True,ignore_https_errors=bool(os.getenv("ERP_TEST_PROXY")))
        page=ctx.new_page();page.set_default_timeout(10000); errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(URL+"/"+plan)
        page.wait_for_selector("main h1")
        assert page.locator("main h1").inner_text()=="نظرة عامة"
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (plan,width)
        assert page.locator(".sidebar [data-page=sales]").count()==(plan!="asas")
        assert page.locator(".sidebar [data-page=documents]").count()==(plan=="premium")
        def go(name):
          if not page.locator(".sidebar").is_visible(): page.locator("header [data-action=menu]").click()
          page.locator(".sidebar [data-page="+name+"]").click()
        if os.getenv("ERP_CAPTURE"):page.screenshot(path=f"/tmp/v3-home-{plan}-{width}.png",full_page=True)
        go("sale")
        assert page.locator("[name=itemId]").first.input_value()==""
        page.locator("[name=partyId]").select_option(index=1)
        assert "الرصيد الحالي" in page.locator("#party-summary").inner_text()
        page.locator("[name=itemId]").first.select_option(index=1)
        page.locator("[name=qty]").first.fill("2")
        page.locator("[name=price]").first.fill("150")
        page.locator("[data-action=add-line]").click()
        page.locator("[name=itemId]").last.select_option(index=2)
        page.locator("[name=qty]").last.fill("3")
        page.locator("[name=price]").last.fill("100")
        page.locator("[name=paid]").fill("100")
        assert "600" in page.locator("#invoice-totals").inner_text()
        if os.getenv("ERP_CAPTURE"):page.screenshot(path=f"/tmp/v3-invoice-{plan}-{width}.png",full_page=True)
        page.locator("#invoice-form button[type=submit]").click()
        page.locator("#dialog").wait_for(state="visible")
        assert "600" in page.locator("#dialog").inner_text()
        assert "500" in page.locator("#dialog").inner_text()
        page.locator("#dialog [data-action=pay]").click()
        page.locator("#dialog [name=amount]").fill("50")
        page.locator("#dialog button[type=submit]").click()
        page.locator("#toast").wait_for(state="visible")
        assert "تم الحفظ" in page.locator("#toast").inner_text()
        state=page.evaluate(f"JSON.parse(localStorage.getItem('crystal-erp-v3-{plan}'))")
        assert state["invoices"][-1]["paid"]==150 and state["invoices"][-1]["total"]==600
        go("buy")
        page.locator("[name=partyId]").select_option(index=1)
        page.locator("[name=itemId]").first.select_option(index=1)
        page.locator("[name=qty]").first.fill("3")
        page.locator("[name=price]").first.fill("100")
        page.locator("[name=paid]").fill("100")
        page.locator("#invoice-form button[type=submit]").click()
        assert "300" in page.locator("#dialog").inner_text()
        page.locator("#dialog [data-action=close]").first.click()
        go("accounts")
        page.locator("main [data-action=statement]").first.click()
        assert "كشف حساب" in page.locator("#dialog").inner_text()
        page.locator("#dialog [data-action=close]").first.click()
        go("reports")
        page.locator("[data-action=report][data-id=profit]").click()
        assert "صافي الربح" in page.locator("main table").inner_text()
        if width>760:
          page.locator("[data-action=view][data-mode=mobile]").click()
          assert page.locator("#app").bounding_box()["width"]<=393
          assert page.locator(".mobile-nav").is_visible()
          page.locator("[data-action=view][data-mode=auto]").click()
          assert page.locator("#app").bounding_box()["width"]>393
        page.reload()
        state2=page.evaluate(f"JSON.parse(localStorage.getItem('crystal-erp-v3-{plan}'))")
        assert len(state2["invoices"])==26
        assert not errors,errors
        ctx.close();print("PASS",plan,width,flush=True)
    browser.close()

// Uses every feature the demo flow does not, plus the bugs fixed in the whole-site check.
// Usage: BASE_URL=http://localhost:8000 ADMIN_PASSWORD=... node e2e/features.cjs   (admin checks are skipped without the password)
const { chromium } = require('playwright')
const path = require('path')
const BASE = process.env.BASE_URL || 'http://localhost:8000', PUB = path.join(__dirname, '../frontend/public')
const ok = (c, m) => { if (!c) throw new Error(m) }
const tests = {
  async 'bill: photo upload, totals, edits, language switch'({ pg, wait }) {
    await pg.goto(BASE + '/bill')
    await pg.getByRole('button', { name: /Knee replacement/i }).first().click()
    await pg.getByRole('button', { name: 'Check against government rates' }).click()
    await pg.getByText('Polite questions to ask the hospital').waitFor()
    await pg.getByRole('button', { name: 'Switch language' }).click()
    await pg.getByText('नमस्ते, बिल समझने के लिए').first().waitFor()  // server-written text follows the language
    await pg.getByRole('button', { name: 'Switch language' }).click(); await pg.getByText('Namaste, I have a few').first().waitFor()
    const rate = pg.getByLabel('Rate ₹ 1', { exact: true })
    await rate.fill(''); await rate.pressSequentially('12.5'); ok((await rate.inputValue()) === '12.5', 'decimal typing gave ' + await rate.inputValue())
    ok(await pg.getByText('2. Result').count() === 0, 'old result still shown after an edit')
    await pg.setInputFiles('input[type=file]', path.join(PUB, 'samples/sample_bill_knee.png'))
    await pg.getByText('Text read by OCR').waitFor({ timeout: 60000 })
    ok((await pg.getByPlaceholder('Bill total ₹').inputValue()) === '', 'the sample total leaked into the uploaded bill')
    ok(await pg.getByLabel(/^Description \d+$/).count() >= 5, 'OCR rows missing')
    await pg.setInputFiles('input[type=file]', { name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 broken') })
    await pg.getByText('Could not open this PDF').waitFor()
  },
  async 'report: samples, incomplete row, language switch'({ pg }) {
    await pg.goto(BASE + '/report')
    await pg.locator('section button.btn-ghost').first().click()
    await pg.getByRole('button', { name: 'Explain my report' }).click()
    await pg.getByText('Questions to ask the doctor').waitFor()
    await pg.getByRole('button', { name: 'Switch language' }).click(); await pg.getByText(/जाँचें रिपोर्ट पर छपी रेंज/).first().waitFor()
    await pg.getByRole('button', { name: 'Switch language' }).click(); await pg.getByText('Questions to ask the doctor').waitFor()
    await pg.getByLabel('Value', { exact: true }).first().fill('abc')
    await pg.getByRole('button', { name: 'Explain my report' }).click(); await pg.getByText(/is incomplete/).waitFor()
    await pg.getByRole('button', { name: 'Or paste the report text' }).click()
    await pg.locator('textarea').fill('WBC Count 7.2 10^3/uL 4.0 - 11.0'); await pg.getByRole('button', { name: 'Read the text' }).click()
    await pg.waitForFunction(() => document.querySelector('input[aria-label="Test 1"]')?.value === 'WBC Count')
    ok((await pg.getByLabel('Value', { exact: true }).first().inputValue()) === '7.2', 'WBC value is wrong')
  },
  async 'prices: search, closest name, nothing found'({ pg }) {
    await pg.goto(BASE + '/prices'); await pg.getByRole('button', { name: 'CBC' }).click(); await pg.locator('article').first().waitFor()
    await pg.locator('form input').fill('zzqqxx'); await pg.keyboard.press('Enter'); await pg.getByText('No close name in the CGHS list').waitFor()
    await pg.goto(BASE + '/prices?q=MRI%20knee'); const card = pg.locator('article').first(); await card.waitFor()
    for (const x of ['Official rate', /Name match: (high|medium|low)/, 'Our estimate', 'Low confidence', 'No hospital gave us this price.']) ok(await card.getByText(x).first().isVisible(), 'price label missing: ' + x)
  },
  async 'plan: assumptions, budget, weights carry to compare, back'({ pg }) {
    await pg.goto(BASE + '/plan?treatment=cataract_surgery&home=vidisha')
    if (await pg.getByText('Unknown treatment').count()) await pg.goto(BASE + '/plan')
    const sel = pg.locator('select').first(), v = await sel.locator('option').nth(1).getAttribute('value')
    await sel.selectOption(v); await pg.locator('select').nth(1).selectOption('vidisha'); await pg.getByText('Hospitals, ranked').waitFor()
    await pg.getByRole('button', { name: /assumptions/i }).first().click()
    const trips = pg.getByLabel('Round trips'); await trips.fill(''); await trips.pressSequentially('3'); ok((await trips.inputValue()) === '3', 'round trips box: ' + await trips.inputValue())
    await trips.fill('0'); await trips.blur(); await pg.waitForTimeout(700); ok(await pg.getByText('Some details are not valid').count() === 0, '0 trips broke the page')
    await pg.getByPlaceholder('e.g. 200000').fill('1'); await pg.getByText('No hospital fits this budget').waitFor(); await pg.getByRole('button', { name: 'Remove budget' }).click()
    await pg.locator('ol li').first().waitFor()
    await pg.getByRole('radio', { name: 'Map' }).click(); await pg.locator('.leaflet-container').waitFor()
    await pg.evaluate(() => sessionStorage.setItem('bs_weights', JSON.stringify({ cost: 0, distance: 1, specialty: 0, emergency: 0 })))
    const req = pg.waitForRequest(r => r.url().includes('/rank') && r.postData().includes('"limit":50'))
    await pg.getByRole('button', { name: /^Compare/ }).last().click(); ok((await req).postDataJSON().weights.distance === 1, 'Compare ignored the chosen weights')
    await pg.locator('article').nth(1).waitFor(); await pg.goBack(); await pg.getByText('Hospitals, ranked').waitFor()
  },
  async 'broken links: friendly pages, no raw JSON'({ pg }) {
    for (const [u, text] of [['/compare', 'To compare, first choose'], ['/compare?treatment=x&home=y&ids=1', 'This link is old or not correct'], ['/nope', 'Page not found'], ['/doctor-guide?specialty=zzz', 'See a']]) {
      await pg.goto(BASE + u); await pg.getByText(text).first().waitFor(); ok(!/\{"|\[\{/.test(await pg.locator('main').innerText()), 'raw JSON on ' + u)
    }
  },
  async 'discover: filters, distance, location, emergency'({ pg }) {
    await pg.goto(BASE + '/discover'); await pg.locator('li a[href*="openstreetmap"]').first().waitFor()
    await pg.getByRole('radio', { name: 'Bhopal' }).click(); await pg.getByRole('radio', { name: 'Within 5 km' }).click(); await pg.getByText(/from Bhopal centre/).first().waitFor()
    await pg.getByRole('button', { name: 'Nearest to me' }).click(); await pg.getByText(/km from you/).first().waitFor()
    await pg.getByPlaceholder(/ICU, MRI/).fill('zzzz'); await pg.getByText('No hospitals match these filters').waitFor(); await pg.getByRole('button', { name: 'Clear filters' }).click()
    await pg.locator('li a[href*="openstreetmap"]').first().waitFor()
    await pg.getByRole('checkbox').last().click(); await pg.locator('a[href="tel:108"]').first().waitFor()
  },
  async 'assistant: follow-up, language, doctor guide, help-test'({ pg }) {
    await pg.goto(BASE + '/assistant'); await pg.fill('#sym', 'knee pain for many months'); await pg.getByRole('button', { name: 'Send' }).click(); await pg.getByText('Visit this department').waitFor()
    await pg.getByRole('button', { name: 'Switch language' }).click(); await pg.getByText('यह निदान नहीं है').first().waitFor(); await pg.getByRole('button', { name: 'Switch language' }).click()
    await pg.fill('#sym', 'मुझे साँस लेने में तकलीफ'); await pg.getByRole('button', { name: 'Send' }).click(); await pg.locator('main a[href="tel:108"]').waitFor()
    await pg.goto(BASE + '/doctor-guide?specialty=cardiology&city=indore'); await pg.getByText('Government benchmark for a consultation').waitFor()
    await pg.goto(BASE + '/transparency'); await pg.getByText('Data sources').waitFor()
  },
  async 'account: errors, planner items, unsaved draft, expired login'({ pg }) {
    const email = `f${Date.now()}@example.com`
    await pg.goto(BASE + '/login?next=//example.org/x'); await pg.fill('input[type=email]', email); await pg.fill('input[type=password]', 'abc'); await pg.locator('form .btn-primary').click(); await pg.getByText('Wrong email or password').waitFor()
    await pg.getByRole('tab', { name: 'Create account' }).click(); await pg.fill('input[type=password]', 'demo12345'); await pg.locator('form .btn-accent').click(); await pg.waitForURL(BASE + '/planner'); await pg.getByText('No plans yet').waitFor()
    await pg.evaluate(() => sessionStorage.setItem('bs_plan_draft', JSON.stringify({ title: 'Test plan', treatment_id: 'x', city: 'bhopal', hospital_label: 'h', budget: 1000, estimate: { travel: 10 } })))
    await pg.reload(); await pg.getByText('Your consent').waitFor()  // a draft without ?new=1 used to leave an empty page
    await pg.getByRole('checkbox').first().click(); await pg.getByRole('button', { name: /Give consent/ }).click()
    await pg.getByRole('button', { name: 'Save plan' }).click(); await pg.getByText('Checklist').waitFor()
    await pg.getByPlaceholder(/New expense/).fill('Medicines'); await pg.getByPlaceholder('Paid ₹').fill('1200'); await pg.getByRole('button', { name: 'Add expense' }).click(); await pg.getByText('over budget').waitFor()
    await pg.getByLabel('Edit budget').fill('5000'); await pg.getByLabel('Edit budget').blur(); await pg.getByText('₹3,800').first().waitFor()
    await pg.getByPlaceholder('New item').fill('Call doctor'); await pg.getByRole('button', { name: 'Add item' }).click(); await pg.getByText('Tasks done 0/8').waitFor()
    await pg.getByRole('checkbox', { name: 'Call doctor' }).click(); await pg.getByText('Tasks done 1/8').waitFor()
    await pg.getByPlaceholder(/Doctor visit/).fill('Visit'); await pg.getByRole('button', { name: 'Add appointment' }).click(); await pg.getByText('Fill in both the appointment').waitFor()
    await pg.reload(); await pg.getByText('Test plan').first().waitFor()
    await pg.goto(BASE + '/account'); const [d] = await Promise.all([pg.waitForEvent('download'), pg.getByRole('button', { name: 'Download my data' }).click()]); ok(d.suggestedFilename().endsWith('.json'), 'data download')
    await pg.evaluate(() => localStorage.setItem('bs_token', 'expired')); await pg.goto(BASE + '/planner'); await pg.getByRole('link', { name: /Login/ }).last().waitFor()
  },
  async 'admin: login, save assumptions, edit, wrong account'({ pg }) {
    if (!process.env.ADMIN_PASSWORD) return 'skipped (no ADMIN_PASSWORD)'
    await pg.goto(BASE + '/admin'); await pg.waitForURL('**/admin/login')
    await pg.fill('input[type=email]', process.env.ADMIN_EMAIL || 'admin@billsach.local'); await pg.fill('input[type=password]', process.env.ADMIN_PASSWORD); await pg.locator('form button.btn-primary').click(); await pg.getByRole('heading', { name: 'Data status' }).waitFor()
    await pg.getByRole('button', { name: 'Save assumptions' }).click(); await pg.getByText('Assumptions saved').waitFor()
    await pg.getByLabel('Assumptions JSON').fill('{bad'); await pg.getByRole('button', { name: 'Save assumptions' }).click(); await pg.getByText('Invalid JSON').waitFor()
    await pg.getByLabel('Search hospitals').fill('bhopal'); await pg.getByRole('button', { name: 'Edit' }).first().click(); await pg.getByRole('button', { name: 'Save hospital' }).click(); await pg.getByText('Hospital saved').waitFor()
  },
}
;(async () => {
  const b = await chromium.launch(); let bad = 0
  await Promise.all(Object.entries(tests).map(async ([name, run]) => {
    const c = await b.newContext({ viewport: { width: 360, height: 780 }, permissions: ['geolocation'], geolocation: { latitude: 23.26, longitude: 77.41 } })
    await c.addInitScript(() => { if (!localStorage.getItem('bs_lang')) localStorage.setItem('bs_lang', 'en') })
    const pg = await c.newPage(); pg.setDefaultTimeout(20000)
    const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('response', r => { if (r.status() >= 500) errs.push(r.status() + ' ' + r.url()) })
    try { const note = await run({ pg }); if (errs.length) throw new Error('page errors: ' + errs.join(' | ')); console.log('  ✓', name, note || '') }
    catch (e) { bad++; console.log('  ✗', name, '\n     ', e.message.split('\n').slice(0, 4).join(' ')); if (process.env.SHOTS_DIR) await pg.screenshot({ path: `${process.env.SHOTS_DIR}/${name.split(':')[0]}.png` }) }
    await c.close()
  }))
  await b.close(); console.log(bad ? `${bad} FAILED` : 'ALL FEATURES PASSED'); process.exitCode = bad ? 1 : 0
})()

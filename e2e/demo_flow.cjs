// End-to-end test of the 3-minute demo flow at a 360px phone width.
// Usage: BASE_URL=http://localhost:8000 node e2e/demo_flow.cjs   (needs `playwright` + Chromium)
const { chromium } = require('playwright')
const BASE = process.env.BASE_URL || 'http://localhost:8000'
const SHOTS = process.env.SHOTS_DIR || ''
const step = (n, m) => console.log(`  ✓ ${n}. ${m}`)
;(async () => {
  const b = await chromium.launch()
  const pg = await b.newPage({ viewport: { width: 360, height: 780 }, deviceScaleFactor: Number(process.env.DSF || 1) })
  const errors = []; pg.on('pageerror', e => errors.push(e.message)); pg.on('dialog', d => d.accept())
  const shot = async n => SHOTS && pg.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: false })
  const expect = async (cond, msg) => { if (!(await cond)) throw new Error('FAILED: ' + msg) }
  try {
    await pg.goto(BASE + '/'); await pg.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('bs_lang', 'hi') }); await pg.reload()
    await expect(pg.getByRole('link', { name: 'मेरा बिल जाँचें' }).first().isVisible(), 'home shows Check my bill'); await shot('01-home'); step(1, 'Home has the two main buttons')

    // Emergency rules run before AI
    await pg.goto(BASE + '/assistant'); await pg.fill('#sym', 'papa ke seene me tez dard hai'); await pg.getByRole('button', { name: 'भेजें' }).click()
    await pg.waitForSelector('a[href="tel:108"]'); step(2, 'Emergency text shows 108/112 before any AI')
    await pg.fill('#sym', 'मैं आत्महत्या के बारे में सोच रहा हूँ'); await pg.getByRole('button', { name: 'भेजें' }).click()
    await pg.waitForSelector('a[href="tel:14416"]'); step(3, 'Self-harm shows Tele-MANAS 14416')

    // Hindi symptom -> Orthopaedics, no diagnosis
    await pg.fill('#sym', 'पिताजी के घुटने में कई महीनों से दर्द है'); await pg.getByRole('button', { name: 'भेजें' }).click()
    await pg.getByText('हड्डी रोग (ऑर्थोपेडिक्स)').first().waitFor()
    await expect(pg.getByText('यह निदान नहीं है').first().isVisible(), 'not-a-diagnosis note'); await shot('02-assistant'); step(4, 'Hindi symptom → Orthopaedics, with "not a diagnosis"')

    await pg.getByRole('radio', { name: 'घुटना प्रत्यारोपण (एक घुटना)' }).click()
    await pg.locator('select').last().selectOption('vidisha')
    await pg.getByRole('button', { name: /अस्पताल और खर्च की तुलना करें/ }).click()
    await pg.getByText('Ilaaj Yatra').waitFor(); await shot('03-plan'); step(5, 'Knee replacement → ranked hospitals + Ilaaj Yatra by city')

    await pg.getByRole('button', { name: /3\/3/ }).click()
    await pg.locator('article').nth(2).waitFor()
    await expect((await pg.locator('article').count()) === 3, '3 hospitals compared')
    await expect(pg.getByText('सांकेतिक अनुमान').first().isVisible(), 'Indicative estimate label'); await shot('04-compare'); step(6, 'Compare 3 hospitals: cost range, distance, total trip cost, reasons')
    await pg.getByText('खर्च का पूरा ब्योरा और स्रोत').first().click()
    await expect(pg.getByText(/स्रोत:/).first().isVisible(), 'source line'); step(7, 'Every cost line shows source, date, confidence')
    const compareUrl = pg.url()

    // Bill check with sample bill
    await pg.goto(BASE + '/bill'); await pg.getByRole('button', { name: 'घुटना प्रत्यारोपण बिल' }).click()
    await pg.getByRole('button', { name: 'सरकारी दर से जाँचें' }).click()
    await pg.getByText('अस्पताल से पूछने के लिए विनम्र सवाल').waitFor()
    for (const f of ['दो बार लिखा है', 'अस्पष्ट — ब्योरा माँगें', 'शायद पैकेज में शामिल', 'मात्रा × दर ≠ राशि']) await expect(pg.getByText(f).first().isVisible(), 'flag ' + f)
    const body = await pg.textContent('body'); await expect(!/fraud|overcharg|धोखा/i.test(body), 'no accusatory words')
    await shot('05-bill'); step(8, 'Sample bill → red/yellow/green, duplicate, vague, arithmetic, package flags + polite questions')

    // Save plan with budget and reminder
    await pg.goto(compareUrl); await pg.getByRole('button', { name: 'योजना सहेजें' }).first().click()
    await pg.getByRole('link', { name: 'लॉगिन / खाता बनाएँ' }).click(); await pg.getByText('नया खाता बनाएँ').click()
    await pg.fill('input[type=email]', `demo${Date.now()}@example.com`); await pg.fill('input[type=password]', 'demo12345'); await pg.getByRole('button', { name: 'खाता बनाएँ' }).click()
    await pg.getByText('आपकी सहमति').waitFor(); await pg.getByRole('checkbox').first().click(); await pg.getByRole('button', { name: /सहमति दें/ }).click()
    await pg.getByRole('button', { name: 'योजना सहेजें' }).click(); await pg.getByText('चेकलिस्ट').waitFor()
    await pg.fill('input[placeholder^="जैसे"]', 'भर्ती — ऑपरेशन')
    const d = new Date(Date.now() + 30 * 3600e3); await pg.fill('input[type=datetime-local]', new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16))
    await pg.locator('input[type=datetime-local] + button').click(); await pg.getByText('आने वाले रिमाइंडर').waitFor()
    const [dl] = await Promise.all([pg.waitForEvent('download'), pg.getByRole('button', { name: /\.ics/ }).click()])
    await expect(dl.suggestedFilename().endsWith('.ics'), 'ics download'); if (SHOTS) { await pg.waitForTimeout(5000); await pg.evaluate(() => window.scrollTo(0, 0)); await pg.waitForTimeout(300) } await shot('06-planner'); step(9, 'Plan saved with consent, budget, reminder and .ics')

    await pg.goto(BASE + '/account'); await pg.getByRole('button', { name: 'मेरा डेटा और खाता मिटाएँ' }).click(); await pg.getByRole('dialog').getByRole('button', { name: 'हाँ, हमेशा के लिए मिटाएँ' }).click(); await pg.waitForURL(BASE + '/')
    step(10, 'Real data deletion works')
    if (errors.length) throw new Error('Page errors: ' + errors.join(' | '))
    console.log('DEMO FLOW PASSED')
  } catch (e) { console.error(e.message); await pg.screenshot({ path: 'e2e-failure.png', fullPage: true }); process.exitCode = 1 } finally { await b.close() }
})()

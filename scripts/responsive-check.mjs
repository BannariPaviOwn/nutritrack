import { chromium } from "playwright";

const base = process.env.BASE_URL || "http://localhost:3456";
const widths = [375, 1280];
const paths = [
  "/today",
  "/calendar",
  "/meal-plan",
  "/food",
  "/weight",
  "/history",
  "/profile",
  "/measures",
];

async function completeOnboarding(page) {
  await page.goto(`${base}/onboarding`, { waitUntil: "networkidle" });
  if (!page.url().includes("onboarding")) return page.url();

  const genderMale = page.locator('input[type="radio"][name="gender"][value="male"]');
  if ((await genderMale.count()) > 0) await genderMale.check();

  const heightCm = page.locator('input[name="height_cm"]');
  if ((await heightCm.count()) > 0) {
    await heightCm.fill("175");
  } else {
    const heightFt = page.locator('input[name="height_ft"]');
    if ((await heightFt.count()) > 0) {
      await heightFt.fill("5");
      await page.locator('input[name="height_in"]').fill("9");
    }
  }

  const startWeight = page.locator('input[name="starting_weight_value"]');
  if ((await startWeight.count()) > 0) await startWeight.fill("70");

  const foodLikes = page.locator('textarea[name="food_likes"]');
  if ((await foodLikes.count()) > 0) await foodLikes.fill("oats, dal, yogurt");

  await page.locator('form button[type="submit"]').first().click();
  await page.waitForTimeout(2500);
  // Optional body measures may remain; try skip by completing basics only.
  // If still on onboarding because measures optional card exists, basics form
  // success should flip status — reload once.
  await page.goto(`${base}/today`, { waitUntil: "networkidle" });
  return page.url();
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});
const page = await context.newPage();
const email = `responsive.qa+${Date.now()}@example.com`;
const password = "TestPass123!";
const results = [];

await page.goto(`${base}/signup`, { waitUntil: "networkidle" });
await page.locator('input[name="name"]').fill("Responsive QA");
await page.locator('input[name="email"]').fill(email);
await page.locator('input[name="password"]').fill(password);
const male = page.locator('input[name="gender"][value="male"]');
if ((await male.count()) > 0) await male.check();
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(2500);
results.push({ step: "after-signup", url: page.url() });

const afterOnboarding = await completeOnboarding(page);
results.push({ step: "after-onboarding", url: afterOnboarding });

for (const w of widths) {
  await page.setViewportSize({
    width: w,
    height: w === 375 ? 812 : 900,
  });
  for (const path of paths) {
    await page.goto(`${base}${path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    const slug = path.slice(1).replaceAll("/", "-") || "root";
    await page.screenshot({
      path: `responsive-check-${slug}-${w}.png`,
      fullPage: true,
    });
    results.push({
      path,
      w,
      url: page.url(),
      overflow,
      ok: overflow.scrollWidth <= overflow.clientWidth + 2,
    });
  }
}

console.log(JSON.stringify(results, null, 2));
await browser.close();

const puppeteer = require('puppeteer');

let browser = null;
let page = null;

const initBrowser = async () => {
  if (!browser) {
    browser = await puppeteer.launch({ 
      headless: false, 
      defaultViewport: null,
      args: ['--start-maximized'] 
    });
    page = (await browser.pages())[0];
  }
};

const openWebsite = async (url) => {
  await initBrowser();
  await page.goto(url, { waitUntil: 'networkidle2' });
  return `Successfully opened ${url}`;
};

const searchOnGoogle = async (query) => {
  await initBrowser();
  await page.goto('https://www.google.com');
  await page.type('textarea[name="q"]', query);
  await page.keyboard.press('Enter');
  await page.waitForNavigation({ waitUntil: 'networkidle2' });
  return `Searched Google for: ${query}`;
};

const typeText = async (selector, text) => {
  if (!page) throw new Error("Browser is not open.");
  await page.waitForSelector(selector, { timeout: 5000 });
  await page.type(selector, text);
  return `Typed text into ${selector}`;
};

const clickElement = async (selector) => {
  if (!page) throw new Error("Browser is not open.");
  await page.waitForSelector(selector, { timeout: 5000 });
  await page.click(selector);
  return `Clicked on element: ${selector}`;
};

const closeBrowser = async () => {
  if (browser) {
    await browser.close();
    browser = null;
    page = null;
  }
  return "Browser closed successfully.";
};

module.exports = {
  openWebsite,
  searchOnGoogle,
  typeText,
  clickElement,
  closeBrowser
};

const { _electron: electron } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  // Setup artifacts directory for screenshots
  const homeDir = process.env.USERPROFILE || process.env.HOME || 'C:\\Users\\Adam';
  const artifactsDir = path.join(homeDir, '.gemini/antigravity-ide/brain/7dcb1ce7-c0a9-46ed-8626-2fe95abde74b');
  if (!fs.existsSync(artifactsDir)) {
    fs.mkdirSync(artifactsDir, { recursive: true });
  }

  console.log('Launching Electron app...');
  const electronApp = await electron.launch({ 
    args: ['.'],
    cwd: __dirname 
  });

  console.log('Waiting for first window...');
  const window = await electronApp.firstWindow();
  
  // Wait for login screen
  await window.waitForSelector('#login-username');
  console.log('Test 1: Login');
  await window.fill('#login-username', 'admin');
  await window.fill('#login-password', 'admin');
  await window.click('#login-btn');
  await window.waitForTimeout(1500);
  await window.screenshot({ path: path.join(artifactsDir, '01_dashboard.png') });

  console.log('Test 2: Add a Book');
  await window.evaluate(() => location.hash = '#/books/new');
  await window.waitForSelector('#book-title');
  await window.fill('#book-title', "Harry Potter and the Sorcerer's Stone");
  await window.fill('#book-authors', 'J.K. Rowling');
  await window.fill('#book-publisher', 'Scholastic');
  await window.fill('#book-copies', '3');
  await window.click('button[type="submit"]');
  await window.waitForTimeout(1500);
  await window.screenshot({ path: path.join(artifactsDir, '02_books.png') });

  console.log('Test 3: Add a Member');
  await window.evaluate(() => location.hash = '#/members/new');
  await window.waitForSelector('#m-name');
  await window.fill('#m-name', 'John Doe');
  await window.click('button[type="submit"]');
  await window.waitForTimeout(1500);
  await window.screenshot({ path: path.join(artifactsDir, '03_members.png') });

  // Get the generated Member ID and Book Barcode directly from the DOM or DB
  const memberId = await window.evaluate(async () => {
    const result = await window.api.members.getAll({ limit: 50 });
    const sorted = result.members.sort((a, b) => b.id - a.id);
    return sorted[0].member_id;
  });
  
  const bookBarcode = await window.evaluate(async () => {
    const result = await window.api.books.getAll({ limit: 50 });
    const sorted = result.books.sort((a, b) => b.id - a.id);
    const book = await window.api.books.getById(sorted[0].id);
    return book.copies[0].barcode;
  });

  console.log(`Using Member ID: ${memberId}, Book Barcode: ${bookBarcode}`);

  console.log('Test 4: Issue a Book');
  await window.evaluate(() => location.hash = '#/circulation/issue');
  await window.waitForSelector('#member-scan');
  await window.fill('#member-scan', memberId);
  await window.press('#member-scan', 'Enter');
  await window.waitForTimeout(1000);
  await window.fill('#book-scan', bookBarcode);
  await window.press('#book-scan', 'Enter');
  await window.waitForTimeout(1000);
  await window.click('#confirm-issue-btn');
  await window.waitForTimeout(1500);
  await window.screenshot({ path: path.join(artifactsDir, '04_issue.png') });

  console.log('Test 5: Fast Search');
  // Click search icon or input
  await window.click('#global-search');
  await window.fill('#global-search', 'Harry Potter');
  await window.waitForTimeout(1500);
  await window.screenshot({ path: path.join(artifactsDir, '05_search.png') });

  console.log('Test 6: Return a Book');
  await window.evaluate(() => location.hash = '#/circulation/return');
  await window.waitForSelector('#return-scan');
  await window.fill('#return-scan', bookBarcode);
  await window.press('#return-scan', 'Enter');
  await window.waitForTimeout(1000);
  await window.click('#confirm-return-btn');
  await window.waitForTimeout(1500);
  await window.screenshot({ path: path.join(artifactsDir, '06_return.png') });

  console.log('Test 7: Dashboard Analytics');
  await window.evaluate(() => location.hash = '#/dashboard');
  await window.waitForTimeout(2500); // Wait for charts
  await window.screenshot({ path: path.join(artifactsDir, '07_dashboard_final.png') });

  console.log('Closing app...');
  await electronApp.close();
  console.log('All tests passed successfully!');
})().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});

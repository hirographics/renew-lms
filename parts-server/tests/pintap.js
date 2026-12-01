const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({...devices['iPad (gen 7)']});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file:///mnt/user-data/outputs/renew-parts.html');await p.waitForFunction(()=>window.renewCatalog);
await p.locator('[data-act="pin-open"]').first().tap();await p.waitForSelector('#pin-in');
await p.tap('#pin-in');await p.waitForTimeout(200);console.log('tap on the PIN box keeps the dialog:',!!(await p.$('#pin-in')),'| box has the cursor:',await p.evaluate(()=>document.activeElement&&document.activeElement.id==='pin-in'));
await p.tap('.drawer.pin h2');await p.waitForTimeout(200);console.log('tap on the dialog text keeps it:',!!(await p.$('#pin-in')));
await p.tap('#pin-in');await p.keyboard.type('4821');await p.locator('[data-act="pin-go"]').tap();await p.waitForTimeout(300);console.log('PIN typed and saved, admin view on:',await p.evaluate(()=>!!document.querySelector('[data-act="admin-off"]')));
await p.locator('[data-act="admin-off"]').first().tap();await p.waitForTimeout(200);await p.locator('[data-act="pin-open"]').first().tap();await p.waitForSelector('#pin-in');
await p.touchscreen.tap(20,500);await p.waitForTimeout(200);console.log('tap on the dark area closes it:',!(await p.$('#pin-in')));
await p.locator('[data-act="pin-open"]').first().tap();await p.waitForSelector('#pin-in');await p.locator('.drawer.pin [data-act="pin-close"]').tap();await p.waitForTimeout(200);console.log('Close button closes it:',!(await p.$('#pin-in')));
// the part card and the settings panel still behave
await p.evaluate(()=>window.renewGo('find'));await p.locator('[data-act="find-mode"][data-v="browse"]').first().tap();await p.waitForTimeout(300);const card=p.locator('[data-act="open"]').first();if(await card.count()){await card.tap();await p.waitForTimeout(300);const d=await p.$('.scrim .drawer');console.log('part card opens:',!!d);if(d){await p.tap('.scrim .drawer h2');await p.waitForTimeout(200);console.log('tap inside the part card keeps it:',!!(await p.$('.scrim .drawer')))}}
console.log('errors',errs.length);await b.close()})();

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const widths = [320, 360, 390, 414, 768, 999, 1280];
const baseURL = process.env.BASE_URL || "http://127.0.0.1:4173/";
const requiredLocalFiles = [
  "padel-regels.js",
  "stijl.css",
  "offline.js",
  "uitgelicht.js",
  "tabbalk.js",
  "manifest.json"
];

fs.mkdirSync("artifacts", { recursive: true });

const browser = await chromium.launch({ headless: true });
const results = [];
let failures = 0;

try {
  for (const width of widths) {
    const page = await browser.newPage({
      viewport: { width, height: 844 },
      deviceScaleFactor: 1,
      isMobile: width <= 414,
      hasTouch: width <= 414
    });

    const pageErrors = [];
    const failedRequests = [];
    const externalFirebaseRequests = [];
    const localResponses = new Map();

    page.on("pageerror", error => pageErrors.push(error.message));
    page.on("request", request => {
      const requestUrl = request.url();
      const parsedUrl = new URL(requestUrl);
      const isLocalEmulator =
        (parsedUrl.hostname === "127.0.0.1" || parsedUrl.hostname === "localhost") &&
        (parsedUrl.port === "9000" || parsedUrl.port === "9099");
      const isProductionFirebase =
        parsedUrl.hostname === "padel-app-b8362-default-rtdb.europe-west1.firebasedatabase.app" ||
        parsedUrl.hostname === "padel-app-b8362-default-rtdb.firebaseio.com" ||
        parsedUrl.hostname === "identitytoolkit.googleapis.com" ||
        parsedUrl.hostname === "securetoken.googleapis.com";
      if (isProductionFirebase && !isLocalEmulator) externalFirebaseRequests.push(requestUrl);
    });
    page.on("requestfailed", request => {
      failedRequests.push({
        url: request.url(),
        error: request.failure()?.errorText ?? "unknown"
      });
    });
    page.on("response", response => {
      try {
        const url = new URL(response.url());
        if (url.origin === new URL(baseURL).origin) {
          localResponses.set(url.pathname.startsWith("/") ? url.pathname.slice(1) : url.pathname, response.status());
        }
      } catch {
        // Ignore malformed/non-HTTP response URLs.
      }
    });

    let response = null;
    let navigationError = null;
    try {
      response = await page.goto(baseURL, {
        waitUntil: "domcontentloaded",
        timeout: 45000
      });
      await page.waitForTimeout(2500);
    } catch (error) {
      navigationError = error.message;
    }

    const metrics = await page.evaluate(() => ({
      title: document.title,
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body?.scrollWidth ?? 0,
      horizontalOverflow:
        document.documentElement.scrollWidth > window.innerWidth + 1,
      pinOverlayPresent: Boolean(document.querySelector("#pinOverlay")),
      pinInputPresent: Boolean(document.querySelector("#pinInput")),
      robertPinModalPresent: Boolean(document.querySelector("#pinModal")),
      appScriptPresent: Boolean(document.querySelector('script[src="padel-regels.js"]')),
      stylesheetPresent: Boolean(document.querySelector('link[href^="stijl.css"]'))
    }));

    const uiChecks = {
      pinEyeShowsPassword: false,
      pinEyeHidesPasswordAgain: false,
      robertSelectionOpensModal: false,
      robertCancelClosesModal: false,
      robertCancelRestoresPreviousSelection: false,
      robertPinInputIsCleared: false,
      localTestLoginSucceeds: false,
      localLoginClaimsAreCorrect: false,
      notificationsAreStubbed: false,
      chatMessageSavedInEmulator: false,
      chatMessageDeletedThroughApp: false
    };

    if (metrics.pinInputPresent) {
      const pinInput = page.locator("#pinInput");
      const eyeButton = page.locator('#pinOverlay .pin-oog');
      await eyeButton.click();
      uiChecks.pinEyeShowsPassword = await pinInput.getAttribute("type") === "text";
      await eyeButton.click();
      uiChecks.pinEyeHidesPasswordAgain = await pinInput.getAttribute("type") === "password";
    }

    // Echte PIN-login via uitsluitend de lokale test-API en Firebase Auth Emulator.
    // Deze vaste testcode is geen productie-pincode.
    if (width === 390 && metrics.pinInputPresent) {
      await page.locator("#pinInput").fill("246810");
      await page.locator("#pinOverlay .btn-primary").click();
      try {
        await page.locator("#pinOverlay").waitFor({ state: "hidden", timeout: 15000 });
        uiChecks.localTestLoginSucceeds = true;
        uiChecks.localLoginClaimsAreCorrect = await page.evaluate(async () => {
          const user = firebase.auth().currentUser;
          if (!user) return false;
          const result = await user.getIdTokenResult(true);
          return result.claims.lid === true && result.claims.robert !== true;
        });
        const notify = await page.evaluate(async () => {
          const user = firebase.auth().currentUser;
          const token = await user.getIdToken();
          const response = await fetch("/api/notify", {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
            body: JSON.stringify({ key: "browser-test-only" })
          });
          const data = await response.json();
          return response.ok && data.testMode === true;
        });
        uiChecks.notificationsAreStubbed = notify;

        // Doorloop een echte chat-schrijf- en verwijderactie met uitsluitend een emulatoraccount.
        // Het unieke bericht wordt via de app aangemaakt, teruggelezen en via de app verwijderd.
        try {
          const userSelect = page.locator("#userSelect");
          await userSelect.selectOption("Marcel");
          await page.waitForFunction(() => document.getElementById("userSelect")?.value === "Marcel");
          // Op mobiel en tablet zit Team Chat achter de onderste navigatiebalk.
          // Open het paneel via de echte knop voordat de zichtbaarheid van het invoerveld wordt getest.
          await page.locator('#tabBalk .tb-knop[data-paneel="chatCardSection"]').click();
          await page.locator("#chatCardSection").waitFor({ state: "visible", timeout: 10000 });
          const testText = "Browser-emulatortest " + Date.now();
          await page.locator("#chatInput").fill(testText);
          await page.locator('#chatCardSection button[onclick="sendMessage()"]').click();
          await page.getByText(testText, { exact: false }).waitFor({ state: "visible", timeout: 10000 });
          const savedMessage = await page.evaluate(async (needle) => {
            const snap = await firebase.database().ref("padelData/messages").once("value");
            let found = null;
            snap.forEach(child => {
              if (child.val()?.text === needle) found = { key: child.key, author: child.val()?.author };
            });
            return found;
          }, testText);
          uiChecks.chatMessageSavedInEmulator = Boolean(savedMessage && savedMessage.author === "Marcel");
          if (savedMessage) {
            const message = page.locator("#chatWindow .message").filter({ hasText: testText });
            await message.locator(".delete-msg-btn").click();
            await page.locator("#bevestigJa").click();
            await page.waitForFunction(async (key) =>
              !(await firebase.database().ref("padelData/messages/" + key).once("value")).exists(),
              savedMessage.key
            );
            uiChecks.chatMessageDeletedThroughApp = true;
          }
        } catch (error) {
          console.error("Lokale chat-emulatorflow mislukt:", error.message);
        }
      } catch (error) {
        console.error("Lokale PIN-logincontrole mislukt:", error.message);
      }
    }

    if (metrics.robertPinModalPresent) {
      // Doorloop de echte naamkeuze-handler. Deze opent alleen het Robert-pincodevenster
      // en roept geen Firebase-login aan zolang de gebruiker annuleert.
      const userSelect = page.locator("#userSelect");
      if (await userSelect.count()) {
        // De gewone app vult deze keuzelijst pas na een echte PIN-login.
        // Voeg daarom alleen de benodigde optie in de testpagina toe; geen login of databaseverbinding.
        await page.evaluate(() => {
          const select = document.getElementById("userSelect");
          select.replaceChildren(new Option("-- Kies je naam --", ""), new Option("Robert", "Robert"));
          select.value = "Robert";
          window.changeUser();
        });
        uiChecks.robertSelectionOpensModal =
          await page.locator("#pinModal").evaluate(element =>
            getComputedStyle(element).display !== "none"
          );
        uiChecks.robertPinInputIsCleared =
          await page.locator("#robertPinInput").inputValue() === "";
        await page.locator("#robertPinInput").fill("alleen-testwaarde");
        await page.locator('#pinModal button[onclick="cancelRobertSelect()"]').click();
        uiChecks.robertCancelClosesModal =
          await page.locator("#pinModal").evaluate(element =>
            getComputedStyle(element).display === "none"
          );
        uiChecks.robertCancelRestoresPreviousSelection =
          await userSelect.inputValue() !== "Robert";
      }
    }

    // A browser does not necessarily request a linked web app manifest in headless mode.
    // Probe every required local asset explicitly so the check tests availability, not browser behavior.
    const localFileStatuses = {};
    for (const file of requiredLocalFiles) {
      const observedStatus = localResponses.get(file);
      if (observedStatus !== undefined) {
        localFileStatuses[file] = observedStatus;
      } else {
        try {
          const assetResponse = await page.request.get(new URL(file, baseURL).toString());
          localFileStatuses[file] = assetResponse.status();
        } catch {
          localFileStatuses[file] = null;
        }
      }
    }
    const missingLocalFiles = requiredLocalFiles.filter(file =>
      localFileStatuses[file] === null || localFileStatuses[file] >= 400
    );

    if ([390, 1280].includes(width)) {
      const safeTitle = (metrics.title || "app")
        .replace(/[^a-z0-9_-]+/gi, "-")
        .slice(0, 40);
      await page.screenshot({
        path: path.join("artifacts", `${safeTitle}-${width}px.png`),
        fullPage: true
      });
    }

    const result = {
      width,
      status: response?.status() ?? null,
      navigationError,
      ...metrics,
      uiChecks,
      localFileStatuses,
      missingLocalFiles,
      pageErrors,
      failedRequests,
      externalFirebaseRequests
    };
    results.push(result);

    if (!response || !response.ok() || navigationError) {
      failures++;
      console.error(`HTTP navigation failed at ${width}px:`, navigationError ?? result.status);
    }
    if (metrics.horizontalOverflow) {
      failures++;
      console.error(`Horizontal overflow at ${width}px: document is ${metrics.documentWidth}px wide`);
    }
    if (externalFirebaseRequests.length) {
      failures++;
      console.error(`Firebase productie-aanvraag gevonden op ${width}px:`, externalFirebaseRequests);
    }
    if (pageErrors.length) {
      failures++;
      console.error(`JavaScript page errors at ${width}px:`, pageErrors);
    }
    if (missingLocalFiles.length) {
      failures++;
      console.error(`Missing/failed local files at ${width}px:`, missingLocalFiles);
    }
    for (const [check, passed] of Object.entries(uiChecks)) {
      if (width !== 390 && ["localTestLoginSucceeds", "localLoginClaimsAreCorrect", "notificationsAreStubbed", "chatMessageSavedInEmulator", "chatMessageDeletedThroughApp"].includes(check)) continue;
      if (!passed) {
        failures++;
        console.error(`UI check failed at ${width}px: ${check}`);
      }
    }

    await page.close();
  }
} finally {
  await browser.close();
}

fs.writeFileSync("artifacts/report.json", JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
if (failures) process.exit(1);

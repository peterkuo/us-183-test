'use strict';

// US-only Beta (category A): en-US interface only; public directory uses tools/directory-names.json.
const messages = {
  "en": {
    "name": "English (US)",
    "appTitle": "IRS 183-Day & Visa Clock",
    "regionTag": "US Tax & Visa · 100% Local · Zero Upload",
    "pastTitle": "Version history",
    "pastCurrent": "Current version",
    "pastHint": "Open a fixed version in a new tab with separate settings, or download its HTML file. Your current app stays unchanged.",
    "openPast": "Open",
    "savePast": "Download",
    "pastAll": "Show all versions",
    "pastLoading": "Loading…",
    "pastEmpty": "No earlier versions available.",
    "pastUnavailable": "Connect to the internet and reopen version history to retry.",
    "help": "Help & Legal Sources",
    "close": "Close",
    "shareTool": "Share tool link",
    "shareCopied": "Tool link copied (no dates included).",
    "installApple": "In Safari, tap Share → Add to Home Screen → Add.",
    "installAndroid": "In Chrome, open the ⋮ menu and choose Install or Add to Home screen. Follow the prompts.",
    "download": "Download offline HTML",
    "browserUpdates": "Your browser checks for updates when you open this page.",
    "updates": "To update this installed app, select “Check for updates and install”. The new version takes effect next time you open it.",
    "downloadHelp": "Save the current version as an offline HTML file. This does not update the installed app. Download again for a newer version.",
    "fixedVersion": "This standalone HTML file runs completely offline and never updates itself. Download it again for a newer version.",
    "author": "TaiOne sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.",
    "moreApps": "More apps by TaiOne",
    "feedback": "Report issue / suggestion / wish",
    "clear": "Reset Data",
    "checkUpdate": "Check for updates and install",
    "checking": "Checking…",
    "latest": "Already up to date.",
    "updated": "Update saved. It will apply next time you open the app.",
    "updateFailed": "Update failed. Try again when online."
  }
};

function matchLanguage(tag) {
  return tag ? 'en' : undefined;
}

function detectLanguage() {
  return 'en';
}

if (typeof module !== 'undefined') module.exports = { messages, matchLanguage, detectLanguage };

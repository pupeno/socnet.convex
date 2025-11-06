/// <reference types="chrome" />

// Background service worker for Chrome Extension
// Runs in the background and handles extension lifecycle events

chrome.runtime.onInstalled.addListener(() => {
  // Extension installed
});

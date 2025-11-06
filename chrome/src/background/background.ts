/// <reference types="chrome" />

// Background service worker for Chrome Extension
// Runs in the background and handles extension lifecycle events

chrome.runtime.onInstalled.addListener(() => {
  console.log('Extension installed');
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'FETCH_AUTH_STATUS') {
    (async () => {
      try {
        // Check if cookies API is available
        if (!chrome.cookies || !chrome.cookies.getAll) {
          console.error('Cookies API not available. Make sure "cookies" permission is in manifest.');
          sendResponse({ 
            success: false, 
            error: 'Cookies API not available. Check manifest permissions.' 
          });
          return;
        }

        // Get cookies from the web app domain
        // In Manifest V3, we need to use url instead of domain for cookies API
        const url = new URL(message.url);
        const cookieUrl = `${url.protocol}//${url.hostname}${url.port ? `:${url.port}` : ''}`;
        const cookies = await chrome.cookies.getAll({ url: cookieUrl });
        
        // Create cookie header
        const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ');

        // Make fetch request with cookies
        const response = await fetch(message.url, {
          method: 'GET',
          headers: {
            Cookie: cookieHeader,
          },
        });

        if (response.ok) {
          const data = await response.json();
          sendResponse({ success: true, data });
        } else {
          sendResponse({ success: false, error: `HTTP ${response.status}` });
        }
      } catch (error) {
        console.error('Failed to fetch auth status:', error);
        sendResponse({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
      }
    })();
    return true; // Indicates we will send a response asynchronously
  }
  
  console.log('Message received:', message);
  sendResponse({ success: true });
});

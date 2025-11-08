/// <reference types="chrome" />
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../../../convex/_generated/api';

let isRunning = false;


interface AuthStatus {
  isAuthenticated: boolean;
  user: { id: string; email: string } | null;
  accessToken: string | null;
}

interface Channel {
  _id: string;
  platform: 'threads';
  handle: string;
}

async function fetchAuthStatus(): Promise<AuthStatus> {
  if (!import.meta.env.VITE_WEB_APP_URL) {
    throw new Error('VITE_WEB_APP_URL is not set');
  }

  const response = await fetch(`${import.meta.env.VITE_WEB_APP_URL}/api/auth-status`, {
    method: 'GET',
    credentials: 'include',
  });

  if (response.ok) {
    const data = await response.json();
    return {
      isAuthenticated: data.isAuthenticated ?? false,
      user: data.user ?? null,
      accessToken: data.accessToken ?? null,
    };
  } else {
    return {
      isAuthenticated: false,
      user: null,
      accessToken: null,
    };
  }
}

async function fetchChannels(): Promise<Channel[]> {
  if (!import.meta.env.VITE_CONVEX_URL) {
    throw new Error('VITE_CONVEX_URL is not set');
  }

  const authStatus = await fetchAuthStatus();
  if (!authStatus.isAuthenticated || !authStatus.accessToken) {
    return [];
  }

  const client = new ConvexHttpClient(import.meta.env.VITE_CONVEX_URL);
  client.setAuth(authStatus.accessToken);
  const channels = await client.query(api.channels.list, {});
  return channels as Channel[];
}



async function detectUsernameFromThreadsTab(tabId: number): Promise<string | null> {
  try {
    // Inject detection script into the Threads.com tab
    const results = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        // Inline detection function
        try {
          // First check if user is logged in - look for login button
          const loginButtons = Array.from(document.querySelectorAll('a, button')).filter(
            el => el.textContent?.toLowerCase().includes('log in') ||
              el.getAttribute('href')?.includes('/login')
          );
          if (loginButtons.length > 0) {
            return null; // User is not logged in
          }

          // Only look for profile links in navigation/sidebar, NOT in post content
          // The logged-in user's profile is typically in nav, aside, or header elements
          const navSelectors = [
            'nav a[href*="/@"]',
            'aside a[href*="/@"]',
            'header a[href*="/@"]',
            '[role="navigation"] a[href*="/@"]'
          ];

          for (const selector of navSelectors) {
            const links = document.querySelectorAll(selector);
            for (const link of links) {
              // Skip if this link is inside a post/article/feed content area
              const isInPost = link.closest('article, [role="article"], [data-testid*="post"], [class*="post"]');
              if (isInPost) continue;

              const href = link.getAttribute('href');
              if (href) {
                const match = href.match(/\/@([^/?]+)/);
                if (match && match[1]) {
                  // Verify this looks like a profile link (not a post link)
                  // Profile links typically don't have /post/ in them
                  if (!href.includes('/post/')) {
                    return match[1];
                  }
                }
              }
            }
          }

          // Try to find username in page URL if on own profile page
          // But only if we're on a profile page (not feed or post)
          const urlMatch = window.location.pathname.match(/\/@([^/?]+)/);
          if (urlMatch && urlMatch[1] &&
            !window.location.pathname.includes('/post/') &&
            window.location.pathname.split('/').length <= 3) {
            // Check if this profile page shows "Edit profile" or similar logged-in indicators
            const editProfileButton = Array.from(document.querySelectorAll('button, a')).find(
              el => el.textContent?.toLowerCase().includes('edit profile') ||
                el.getAttribute('href')?.includes('/edit')
            );
            if (editProfileButton) {
              return urlMatch[1];
            }
          }

          return null;
        } catch (error) {
          console.error('[Threads Detector] Error detecting username:', error);
          return null;
        }
      },
    });

    if (results && results[0]?.result) {
      return results[0].result as string;
    }
    return null;
  } catch (error) {
    console.error('[Background] Error injecting detection script:', error);
    return null;
  }
}

async function startDetectionProcess() {
  if (isRunning) return;

  isRunning = true;

  // Fetch channels from server
  const channels = await fetchChannels();

  if (channels.length === 0) {
    console.log('[Background] No channels found');
    isRunning = false;
    return;
  }

  // Get the current active tab
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab?.id) {
    console.error('[Background] No active tab found');
    isRunning = false;
    return;
  }

  // Navigate current tab to Threads.com homepage
  await chrome.tabs.update(activeTab.id, { url: 'https://www.threads.com' });

  // Wait for page to load (including any redirects)
  await new Promise<void>((resolve) => {
    let resolved = false;
    const listener = (tabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (tabId === activeTab.id && changeInfo.status === 'complete' && !resolved) {
        resolved = true;
        chrome.tabs.onUpdated.removeListener(listener);
        // Give a small delay after page load to ensure redirects complete
        setTimeout(() => resolve(), 1000);
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    // Timeout after 10 seconds
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }, 10000);
  });

  // Detect username from the current tab
  const detectedUsername = await detectUsernameFromThreadsTab(activeTab.id);

  if (detectedUsername) {
    // Match against channels
    const matchedChannel = channels.find(
      (channel) => channel.handle.toLowerCase() === detectedUsername.toLowerCase()
    );

    if (matchedChannel) {
      console.log(`[Background] SUCCESS: Detected username "${detectedUsername}" matches channel "${matchedChannel.handle}"`);
    } else {
      console.log(`[Background] Detected username "${detectedUsername}" but no matching channel found`);
    }
  } else {
    console.log('[Background] Could not detect Threads username (user may not be logged in)');
  }

  isRunning = false;
}

function stopDetectionProcess() {
  isRunning = false;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'start') {
    startDetectionProcess();
    sendResponse({ success: true, running: true });
  } else if (message.action === 'stop') {
    stopDetectionProcess();
    sendResponse({ success: true, running: false });
  } else if (message.action === 'getStatus') {
    sendResponse({ running: isRunning });
  }
  return true; // Keep the message channel open for async response
});

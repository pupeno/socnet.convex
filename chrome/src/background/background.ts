/// <reference types="chrome" />
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../../../convex/_generated/api';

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

let isRunning = false;
let tickTimeoutId: number | null = null;
let matchedChannel: Channel | null = null;
let nextTickTimestamp: number | null = null;
let attachedTabId: number | null = null;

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

/**
 * Waits for a tab to finish loading
 */
async function waitForTabLoad(tabId: number, timeout: number = 10000): Promise<void> {
  return new Promise<void>((resolve) => {
    let resolved = false;
    const listener = (id: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (id === tabId && changeInfo.status === 'complete' && !resolved) {
        resolved = true;
        chrome.tabs.onUpdated.removeListener(listener);
        // Give a small delay after page load to ensure redirects complete
        setTimeout(() => resolve(), 1000);
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
    // Timeout after specified seconds
    setTimeout(() => {
      if (!resolved) {
        resolved = true;
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }, timeout);
  });
}

/**
 * Gets the profile URL for a channel
 */
function getProfileUrl(channel: Channel): string {
  if (channel.platform === 'threads') {
    return `https://www.threads.com/@${channel.handle}`;
  }
  throw new Error(`Unsupported platform: ${channel.platform}`);
}

/**
 * Checks if the attached tab still exists
 */
async function checkTabExists(tabId: number): Promise<boolean> {
  try {
    await chrome.tabs.get(tabId);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Performs one tick of work: checks for channel match and reloads accordingly
 */
async function performTick() {
  if (!isRunning || !attachedTabId) return;

  try {
    // Check if the attached tab still exists
    const tabExists = await checkTabExists(attachedTabId);
    if (!tabExists) {
      console.error('[Background] Attached tab no longer exists, stopping process');
      stopDetectionProcess();
      return;
    }

    // Fetch channels from server
    const channels = await fetchChannels();

    if (channels.length === 0) {
      console.log('[Background] No channels found, skipping tick');
      scheduleNextTick();
      return;
    }

    // If we have a matched channel, reload its profile
    if (matchedChannel) {
      const profileUrl = getProfileUrl(matchedChannel);
      console.log(`[Background] Reloading profile: ${profileUrl}`);
      await chrome.tabs.update(attachedTabId, { url: profileUrl });
      await waitForTabLoad(attachedTabId);
      updateStatusStorage();
      scheduleNextTick();
      return;
    }

    // No match yet - check if we're on threads.com, if not navigate there
    const tab = await chrome.tabs.get(attachedTabId);
    const currentUrl = tab.url;
    if (!currentUrl || !currentUrl.includes('threads.com')) {
      console.log('[Background] Navigating to Threads.com homepage');
      await chrome.tabs.update(attachedTabId, { url: 'https://www.threads.com' });
      await waitForTabLoad(attachedTabId);
    } else {
      // Already on threads.com, reload the page
      console.log('[Background] Reloading Threads.com page to check for channel match');
      await chrome.tabs.reload(attachedTabId);
      await waitForTabLoad(attachedTabId);
    }

    // Detect username from the attached tab
    const detectedUsername = await detectUsernameFromThreadsTab(attachedTabId);

    if (detectedUsername) {
      // Match against channels
      const foundChannel = channels.find(
        (channel) => channel.handle.toLowerCase() === detectedUsername.toLowerCase()
      );

      if (foundChannel) {
        matchedChannel = foundChannel;
        updateStatusStorage();
        console.log(`[Background] SUCCESS: Detected username "${detectedUsername}" matches channel "${foundChannel.handle}"`);
      } else {
        console.log(`[Background] Detected username "${detectedUsername}" but no matching channel found`);
      }
    } else {
      console.log('[Background] Could not detect Threads username (user may not be logged in)');
    }

    scheduleNextTick();
  } catch (error) {
    console.error('[Background] Error during tick:', error);
    scheduleNextTick();
  }
}

/**
 * Generates a random interval between 55 and 135 seconds (in milliseconds)
 */
function getRandomTickInterval(): number {
  const minSeconds = 5 //55;
  const maxSeconds = 20 //135;
  const randomSeconds = Math.floor(Math.random() * (maxSeconds - minSeconds + 1)) + minSeconds;
  return randomSeconds * 1000;
}

/**
 * Updates the storage with current status for popup display
 */
function updateStatusStorage() {
  const nextAction = matchedChannel
    ? `Reload profile: @${matchedChannel.handle}`
    : 'Check for channel match';

  chrome.storage.local.set({
    navigationState: {
      isRunning,
      nextAction,
      nextTickTimestamp,
      matchedChannel: matchedChannel ? {
        _id: matchedChannel._id,
        platform: matchedChannel.platform,
        handle: matchedChannel.handle,
      } : null,
    },
  });
}

/**
 * Schedules the next tick
 */
function scheduleNextTick() {
  if (!isRunning) return;

  const interval = getRandomTickInterval();
  nextTickTimestamp = Date.now() + interval;
  console.log(`[Background] Scheduling next tick in ${interval / 1000} seconds`);

  updateStatusStorage();

  tickTimeoutId = setTimeout(() => {
    performTick();
  }, interval) as unknown as number;
}

async function startDetectionProcess(tabId?: number) {
  if (isRunning) return;

  // Get the tab ID - either from parameter or from current active tab
  let targetTabId = tabId;
  if (!targetTabId) {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab?.id) {
      console.error('[Background] No active tab found, cannot start process');
      return;
    }
    targetTabId = activeTab.id;
  }

  // Verify the tab exists
  const tabExists = await checkTabExists(targetTabId);
  if (!tabExists) {
    console.error('[Background] Tab does not exist, cannot start process');
    return;
  }

  isRunning = true;
  attachedTabId = targetTabId;
  matchedChannel = null; // Reset matched channel when starting
  nextTickTimestamp = null;

  console.log(`[Background] Starting detection process with tick system on tab ${targetTabId}`);

  updateStatusStorage();

  // Start the first tick immediately
  performTick();
}

function stopDetectionProcess() {
  isRunning = false;
  attachedTabId = null;
  matchedChannel = null;
  nextTickTimestamp = null;

  if (tickTimeoutId !== null) {
    clearTimeout(tickTimeoutId);
    tickTimeoutId = null;
  }

  // Clear storage
  chrome.storage.local.remove('navigationState');

  console.log('[Background] Stopped detection process');
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'start') {
    // Always get the active tab when starting - this is the tab the process will be attached to
    startDetectionProcess().then(() => {
      sendResponse({ success: true, running: true });
    }).catch((error) => {
      console.error('[Background] Error starting process:', error);
      sendResponse({ success: false, running: false, error: error.message });
    });
    return true; // Keep the message channel open for async response
  } else if (message.action === 'stop') {
    stopDetectionProcess();
    sendResponse({ success: true, running: false });
  } else if (message.action === 'getStatus') {
    sendResponse({
      running: isRunning,
      nextTickTimestamp,
      attachedTabId,
      matchedChannel: matchedChannel ? {
        _id: matchedChannel._id,
        platform: matchedChannel.platform,
        handle: matchedChannel.handle,
      } : null,
    });
  }
  return true; // Keep the message channel open for async response
});

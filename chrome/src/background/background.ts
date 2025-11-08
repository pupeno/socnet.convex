/// <reference types="chrome" />
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../../../convex/_generated/api';

let navigationInterval: number | null = null;
let countdownInterval: number | null = null;
let isRunning = false;
let nextNavigationTime: number | null = null;
let nextSiteIndex: number = 0;
let trackedTabId: number | null = null;
let channelUrls: string[] = [];
let channelNames: Map<string, string> = new Map(); // Map URL to display name

const DELAY_MS = 10000; // 10 seconds


interface AuthStatus {
  isAuthenticated: boolean;
  user: { id: string; email: string } | null;
  accessToken: string | null;
}

interface Channel {
  _id: string;
  platform: 'threads' | 'bluesky';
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

function getProfileUrl(platform: 'threads' | 'bluesky', handle: string): string {
  if (platform === 'threads') {
    return `https://www.threads.net/@${handle}`;
  } else {
    throw new Error(`Unsupported platform: ${platform} for ${handle}`);
  }
}

function getSiteName(url: string): string {
  const name = channelNames.get(url);
  if (name) return name;

  // Fallback parsing
  if (url.includes('threads.net')) {
    const match = url.match(/@([^/]+)/);
    return match ? `threads.net/@${match[1]}` : 'threads.net';
  }
  if (url.includes('bsky.app')) {
    const match = url.match(/profile\/([^/]+)/);
    return match ? `bsky.app/${match[1]}` : 'bsky.app';
  }
  return url;
}

async function loadChannels(): Promise<boolean> {
  const channels = await fetchChannels();

  if (channels.length === 0) {
    if (channelUrls.length > 0) {
      console.warn('[Background] All channels were removed, stopping navigation');
      if (isRunning) {
        stopNavigationProcess();
      }
    }
    channelUrls = [];
    channelNames.clear();
    return false;
  }

  const newChannelUrls = channels.map(channel => getProfileUrl(channel.platform, channel.handle));
  const newChannelNames = new Map<string, string>();
  channels.forEach(channel => {
    const url = getProfileUrl(channel.platform, channel.handle);
    const platformName = channel.platform === 'threads' ? 'Threads' : 'Bluesky';
    newChannelNames.set(url, `${platformName} @${channel.handle}`);
  });

  channelUrls = newChannelUrls;
  channelNames = newChannelNames;

  return true;
}

async function updateNavigationState() {
  if (!isRunning || nextNavigationTime === null || channelUrls.length === 0) return;

  const now = Date.now();
  const timeRemaining = Math.max(0, nextNavigationTime - now);
  const nextUrl = channelUrls[nextSiteIndex];

  await chrome.storage.local.set({
    navigationState: {
      nextAction: `Visit ${getSiteName(nextUrl)}`,
      countdown: Math.ceil(timeRemaining / 1000),
      isRunning: true,
    },
  });
}

async function clearNavigationState() {
  await chrome.storage.local.set({
    navigationState: {
      nextAction: null,
      countdown: 0,
      isRunning: false,
    },
  });
}

async function navigateToSite(url: string) {
  if (trackedTabId === null) {
    throw new Error(`No tracked tab to navigate to ${url}`);
    stopNavigationProcess();
    return;
  }

  // Check if tab still exists
  const tab = await chrome.tabs.get(trackedTabId);
  if (!tab) {
    throw new Error(`Tracked tab ${trackedTabId} no longer exists`);
    stopNavigationProcess();
    return;
  }

  // Navigate the tracked tab without making it active
  await chrome.tabs.update(trackedTabId, { url, active: false });
}

function startCountdownInterval() {
  // Clear any existing countdown interval
  if (countdownInterval !== null) {
    clearInterval(countdownInterval);
  }

  // Start a single interval that updates based on wall clock time
  countdownInterval = setInterval(async () => {
    if (!isRunning || nextNavigationTime === null) {
      if (countdownInterval !== null) {
        clearInterval(countdownInterval as unknown as number);
        countdownInterval = null;
      }
      return;
    }
    await updateNavigationState();
  }, 1000) as unknown as number;
}


async function startNavigationProcess() {
  if (isRunning) return;

  await loadChannels();

  // Get the current active tab and store its ID
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab?.id) {
    throw new Error('No active tab found to track');
  }
  trackedTabId = activeTab.id;

  isRunning = true;
  nextSiteIndex = 0;

  const navigateNext = async () => {
    if (!isRunning || trackedTabId === null) return;

    await loadChannels(); // true = show changes

    // Ensure nextSiteIndex is valid
    if (nextSiteIndex >= channelUrls.length) {
      nextSiteIndex = 0;
    }

    const url = channelUrls[nextSiteIndex];
    await navigateToSite(url);

    // Check if process was stopped (e.g., tab was closed)
    if (!isRunning || trackedTabId === null) return;

    // Move to next site
    nextSiteIndex = (nextSiteIndex + 1) % channelUrls.length;

    // Set the wall clock time for the next navigation
    nextNavigationTime = Date.now() + DELAY_MS;

    // Update state immediately
    await updateNavigationState();

    // Start countdown interval if not already running
    if (countdownInterval === null) {
      startCountdownInterval();
    }

    if (isRunning && trackedTabId !== null) {
      navigationInterval = setTimeout(navigateNext, DELAY_MS) as unknown as number;
    }
  };

  // Start immediately
  await navigateNext();
}

function stopNavigationProcess() {
  isRunning = false;
  trackedTabId = null;
  nextNavigationTime = null;
  if (navigationInterval !== null) {
    clearTimeout(navigationInterval);
    navigationInterval = null;
  }
  if (countdownInterval !== null) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  clearNavigationState();
}

// Listen for tab close events
chrome.tabs.onRemoved.addListener((tabId) => {
  if (trackedTabId === tabId && isRunning) {
    stopNavigationProcess();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'start') {
    startNavigationProcess();
    sendResponse({ success: true, running: true });
  } else if (message.action === 'stop') {
    stopNavigationProcess();
    sendResponse({ success: true, running: false });
  } else if (message.action === 'getStatus') {
    sendResponse({ running: isRunning });
  }
  return true; // Keep the message channel open for async response
});

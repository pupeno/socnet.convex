/**
 * Detects the logged-in username on Threads.com pages.
 * This script is injected programmatically into Threads.com tabs.
 * 
 * @returns The username (without @) if logged in, null otherwise
 */
export function detectThreadsUsername(): string | null {
  try {
    // Hardcoded selectors for now - will be refined later
    // Common patterns for Threads username detection:
    // 1. Profile link in navigation
    // 2. Username in page metadata
    // 3. Profile header username
    
    // Try to find username in navigation/profile area
    // Look for links containing /@username pattern
    const profileLinks = document.querySelectorAll('a[href*="/@"]');
    for (const link of profileLinks) {
      const href = link.getAttribute('href');
      if (href) {
        const match = href.match(/\/@([^/?]+)/);
        if (match && match[1]) {
          return match[1];
        }
      }
    }
    
    // Try to find username in meta tags or page data
    const metaTags = document.querySelectorAll('meta[property*="profile"], meta[name*="username"]');
    for (const meta of metaTags) {
      const content = meta.getAttribute('content');
      if (content) {
        const match = content.match(/@?([a-zA-Z0-9._]+)/);
        if (match && match[1]) {
          return match[1];
        }
      }
    }
    
    // Try to find username in page URL if on profile page
    const urlMatch = window.location.pathname.match(/\/@([^/?]+)/);
    if (urlMatch && urlMatch[1]) {
      return urlMatch[1];
    }
    
    return null;
  } catch (error) {
    console.error('[Threads Detector] Error detecting username:', error);
    return null;
  }
}


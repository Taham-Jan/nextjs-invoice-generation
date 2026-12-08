/**
 * Accessibility utilities
 */

/**
 * Generate a unique ID for form elements
 * Useful for associating labels with inputs via htmlFor/id
 * 
 * @param prefix - Prefix for the generated ID
 * @returns Unique ID string in format: prefix-randomstring
 */
export function generateId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get ARIA label for loading state
 * Provides appropriate label text based on loading state
 * 
 * @param isLoading - Whether the element is in loading state
 * @param label - Base label text
 * @returns Appropriate ARIA label with "Loading..." prefix if loading
 */
export function getLoadingAriaLabel(isLoading: boolean, label: string): string {
  return isLoading ? `Loading ${label}...` : label;
}

/**
 * Announce a message to screen readers using ARIA live region
 * Creates a temporary element that screen readers will announce
 * 
 * @param message - Message to announce to screen reader users
 */
export function announceToScreenReader(message: string): void {
  if (typeof window === "undefined") return;

  const announcement = document.createElement("div");
  announcement.setAttribute("role", "status");
  announcement.setAttribute("aria-live", "polite");
  announcement.setAttribute("aria-atomic", "true");
  announcement.className = "sr-only";
  announcement.textContent = message;

  document.body.appendChild(announcement);

  setTimeout(() => {
    document.body.removeChild(announcement);
  }, 1000);
}

/**
 * Trap focus within a modal/dialog for keyboard navigation
 * Ensures Tab key cycles through focusable elements within the container
 * 
 * @param element - Container element to trap focus within
 * @returns Cleanup function to remove event listeners
 */
export function trapFocus(element: HTMLElement): () => void {
  const focusableElements = element.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );

  const firstFocusable = focusableElements[0];
  const lastFocusable = focusableElements[focusableElements.length - 1];

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;

    if (e.shiftKey) {
      if (document.activeElement === firstFocusable) {
        e.preventDefault();
        lastFocusable.focus();
      }
    } else {
      if (document.activeElement === lastFocusable) {
        e.preventDefault();
        firstFocusable.focus();
      }
    }
  };

  element.addEventListener("keydown", handleKeyDown);

  // Focus first element
  firstFocusable?.focus();

  // Return cleanup function
  return () => {
    element.removeEventListener("keydown", handleKeyDown);
  };
}

/**
 * Check if user prefers reduced motion via system settings
 * Use this to disable or reduce animations for accessibility
 * 
 * @returns True if user prefers reduced motion, false otherwise
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Get appropriate ARIA attributes for a button element
 * Provides consistent ARIA attributes for button states
 * 
 * @param isLoading - Whether the button is in loading state
 * @param isDisabled - Whether the button is disabled
 * @param ariaLabel - Optional custom ARIA label
 * @returns Object with ARIA attributes to spread on button element
 */
export function getButtonAriaAttributes(
  isLoading?: boolean,
  isDisabled?: boolean,
  ariaLabel?: string
): Record<string, string | boolean> {
  return {
    "aria-busy": isLoading || false,
    "aria-disabled": isDisabled || false,
    ...(ariaLabel && { "aria-label": ariaLabel }),
  };
}

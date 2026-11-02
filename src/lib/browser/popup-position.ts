export interface PopupGeometryRect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface PopupSize {
  width: number;
  height: number;
}

export interface PopupPositionResult {
  top: number;
  left: number;
  width?: number;
  maxHeight: number;
  placement: 'below' | 'above' | 'clamped';
}

export interface PopupPositionParams {
  triggerRect: PopupGeometryRect;
  popupSize: PopupSize;
  viewportWidth: number;
  viewportHeight: number;
  offset?: number;
  padding?: number;
}

/**
 * Calculates optimal viewport-bounded coordinates for floating popups/pickers.
 * Guarantees the popup is never cut off off the top or bottom of the screen.
 */
export function calculatePopupPosition({
  triggerRect,
  popupSize,
  viewportWidth,
  viewportHeight,
  offset = 6,
  padding = 12,
}: PopupPositionParams): PopupPositionResult {
  const maxAvailableHeight = Math.max(180, viewportHeight - 2 * padding);
  const effectiveHeight = Math.min(popupSize.height, maxAvailableHeight);

  // Available room above and below the trigger
  const spaceBelow = viewportHeight - triggerRect.bottom - offset - padding;
  const spaceAbove = triggerRect.top - offset - padding;

  let top: number;
  let placement: 'below' | 'above' | 'clamped';

  if (spaceBelow >= effectiveHeight) {
    // Fits cleanly below
    top = triggerRect.bottom + offset;
    placement = 'below';
  } else if (spaceAbove >= effectiveHeight) {
    // Fits cleanly above
    top = triggerRect.top - effectiveHeight - offset;
    placement = 'above';
  } else {
    // Neither fits cleanly: clamp within viewport boundaries so the top is never cut off
    const preferredBelow = triggerRect.bottom + offset;
    const maxTop = viewportHeight - effectiveHeight - padding;
    top = Math.max(padding, Math.min(preferredBelow, maxTop));
    placement = 'clamped';
  }

  // Horizontal positioning with bounds clamping
  const maxAvailableWidth = Math.max(240, viewportWidth - 2 * padding);
  const effectiveWidth = Math.min(popupSize.width || 316, maxAvailableWidth);

  let left = triggerRect.left;
  const maxLeft = viewportWidth - effectiveWidth - padding;
  if (left > maxLeft) {
    left = maxLeft;
  }
  left = Math.max(padding, left);

  return {
    top: Math.round(top),
    left: Math.round(left),
    width: effectiveWidth < popupSize.width ? Math.round(effectiveWidth) : undefined,
    maxHeight: Math.round(maxAvailableHeight),
    placement,
  };
}

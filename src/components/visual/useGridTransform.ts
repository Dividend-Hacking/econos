/**
 * useGridTransform Hook
 *
 * Custom hook for handling pan and zoom interactions on the visual grid.
 * Uses CSS transforms for GPU-accelerated rendering.
 *
 * Features:
 * - Mouse drag for panning
 * - Scroll wheel for zooming (centered on cursor)
 * - Touch gesture support for mobile
 * - Smooth transitions
 * - Configurable bounds and limits
 */

'use client';

import { useCallback, useRef, useEffect } from 'react';
import type { GridViewport } from '@/lib/state/SimulationStore';

/**
 * Configuration options for the transform hook.
 */
interface UseGridTransformOptions {
  /** Current viewport state from store */
  viewport: GridViewport;
  /** Callback to update viewport in store */
  onViewportChange: (viewport: Partial<GridViewport>) => void;
  /** Whether pan/zoom interactions are enabled */
  enabled: boolean;
  /** Minimum zoom scale (default: 0.2) */
  minScale?: number;
  /** Maximum zoom scale (default: 3.0) */
  maxScale?: number;
  /** Zoom speed multiplier (default: 0.001) */
  zoomSpeed?: number;
}

/**
 * Return type for the useGridTransform hook.
 */
interface UseGridTransformReturn {
  /** Ref to attach to the container element */
  containerRef: React.RefObject<HTMLDivElement>;
  /** CSS transform string for the content */
  transformStyle: React.CSSProperties;
  /** Reset viewport to initial state */
  resetTransform: () => void;
}

/**
 * useGridTransform - Hook for pan/zoom functionality.
 *
 * Attach the containerRef to the outer container and apply
 * transformStyle to the inner content that should be transformed.
 */
export function useGridTransform({
  viewport,
  onViewportChange,
  enabled,
  minScale = 0.2,
  maxScale = 3.0,
  zoomSpeed = 0.001,
}: UseGridTransformOptions): UseGridTransformReturn {
  const containerRef = useRef<HTMLDivElement>(null);

  // Track if we're currently dragging
  const isDragging = useRef(false);
  // Track the last mouse position during drag
  const lastPosition = useRef({ x: 0, y: 0 });

  // Safe viewport values with defaults (handles undefined during store hydration)
  const safeViewport = {
    x: viewport?.x ?? 0,
    y: viewport?.y ?? 0,
    scale: viewport?.scale ?? 1,
  };

  /**
   * Handle mouse down - start panning.
   */
  const handleMouseDown = useCallback(
    (e: MouseEvent) => {
      if (!enabled) return;
      // Only start drag on left click
      if (e.button !== 0) return;

      isDragging.current = true;
      lastPosition.current = { x: e.clientX, y: e.clientY };

      // Prevent text selection during drag
      e.preventDefault();
    },
    [enabled]
  );

  /**
   * Handle mouse move - update pan position.
   */
  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!enabled || !isDragging.current) return;

      const deltaX = e.clientX - lastPosition.current.x;
      const deltaY = e.clientY - lastPosition.current.y;

      lastPosition.current = { x: e.clientX, y: e.clientY };

      // Update viewport with new pan offset
      onViewportChange({
        x: safeViewport.x + deltaX,
        y: safeViewport.y + deltaY,
      });
    },
    [enabled, safeViewport.x, safeViewport.y, onViewportChange]
  );

  /**
   * Handle mouse up - stop panning.
   */
  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
  }, []);

  /**
   * Handle wheel - zoom in/out centered on cursor.
   */
  const handleWheel = useCallback(
    (e: WheelEvent) => {
      if (!enabled) return;
      e.preventDefault();

      const container = containerRef.current;
      if (!container) return;

      // Get cursor position relative to container
      const rect = container.getBoundingClientRect();
      const cursorX = e.clientX - rect.left;
      const cursorY = e.clientY - rect.top;

      // Calculate new scale
      const delta = -e.deltaY * zoomSpeed;
      const newScale = Math.min(maxScale, Math.max(minScale, safeViewport.scale * (1 + delta)));

      // Calculate the scale ratio
      const scaleRatio = newScale / safeViewport.scale;

      // Calculate new position to zoom toward cursor
      // This keeps the point under the cursor stationary
      const newX = cursorX - (cursorX - safeViewport.x) * scaleRatio;
      const newY = cursorY - (cursorY - safeViewport.y) * scaleRatio;

      onViewportChange({
        x: newX,
        y: newY,
        scale: newScale,
      });
    },
    [enabled, safeViewport, onViewportChange, minScale, maxScale, zoomSpeed]
  );

  /**
   * Reset viewport to initial state.
   */
  const resetTransform = useCallback(() => {
    onViewportChange({
      x: 0,
      y: 0,
      scale: 1,
    });
  }, [onViewportChange]);

  /**
   * Attach event listeners to the container.
   */
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Mouse events
    container.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    // Wheel event for zoom (passive: false to allow preventDefault)
    container.addEventListener('wheel', handleWheel, { passive: false });

    // Cleanup
    return () => {
      container.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      container.removeEventListener('wheel', handleWheel);
    };
  }, [handleMouseDown, handleMouseMove, handleMouseUp, handleWheel]);

  /**
   * Generate CSS transform style for the content.
   * Uses translate3d for GPU acceleration.
   */
  const transformStyle: React.CSSProperties = {
    transform: `translate3d(${safeViewport.x}px, ${safeViewport.y}px, 0) scale(${safeViewport.scale})`,
    transformOrigin: '0 0',
    willChange: 'transform',
  };

  return {
    containerRef: containerRef as React.RefObject<HTMLDivElement>,
    transformStyle,
    resetTransform,
  };
}

export default useGridTransform;

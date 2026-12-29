/**
 * GameCanvas Component
 * Mounts the HTML5 Canvas 2D element, binds it to the GameEngine,
 * and observes container resizing for crisp multi-device responsiveness.
 */

import React, { useRef, useEffect } from 'react';
import { GameEnvironmentRenderer } from '../game/renderer/GameEnvironmentRenderer';

export function GameCanvas({ engine, environmentActive }) {
  const canvasRef = useRef(null);
  const environmentCanvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !engine) return;

    let resizeObserver = null;

    // Initialize Game Engine on Canvas
    engine.init(canvas).then(() => {
      // Setup ResizeObserver on parent container
      const container = canvas.parentElement;
      if (container && window.ResizeObserver) {
        resizeObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const { width, height } = entry.contentRect;
            engine.resize(width, height);
          }
        });
        resizeObserver.observe(container);
      }
    });

    // Window fallback resize
    const handleResize = () => {
      const container = canvas.parentElement || document.body;
      engine.resize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (engine.detachCanvas) {
        engine.detachCanvas();
      }
    };
  }, [engine]);

  useEffect(() => {
    const canvas = environmentCanvasRef.current;
    if (!canvas || !engine || !environmentActive) {
      if (engine) {
        engine.setEnvironmentRenderer(null);
        engine.setExternalSkyEnabled(false);
      }
      return undefined;
    }

    let environmentRenderer;
    try {
      environmentRenderer = new GameEnvironmentRenderer(canvas, {
        exposure: engine.getEnvironmentExposure(),
        onReady: () => engine.setExternalSkyEnabled(true),
        onError: (error) => {
          console.error('Unable to load the Poly Haven gameplay HDRI.', error);
          engine.setExternalSkyEnabled(false);
        },
      });
      engine.setEnvironmentRenderer(environmentRenderer);
    } catch (error) {
      console.error('Unable to initialize the 3D gameplay environment.', error);
      engine.setExternalSkyEnabled(false);
      return undefined;
    }

    const container = canvas.parentElement || document.body;
    environmentRenderer.resize(container.clientWidth, container.clientHeight);
    let resizeObserver = null;
    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          environmentRenderer.resize(width, height);
        }
      });
      resizeObserver.observe(container);
    }

    const handleResize = () => {
      const currentContainer = canvas.parentElement || document.body;
      environmentRenderer.resize(currentContainer.clientWidth, currentContainer.clientHeight);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (resizeObserver) resizeObserver.disconnect();
      engine.setEnvironmentRenderer(null);
      engine.setExternalSkyEnabled(false);
      environmentRenderer.dispose();
    };
  }, [engine, environmentActive]);

  return (
    <>
      <canvas
        ref={environmentCanvasRef}
        className="game-environment-canvas"
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        className="game-canvas"
        id="game-canvas"
      />
    </>
  );
}

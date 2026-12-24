/**
 * Main Menu Screen
 * Displayed on launch (after loading screen) and after returning from game over.
 * Features bird avatar preview, best score, audio controls,
 * modes selection, soundtrack shop, and lucky wheel.
 */

import React, { useState, useEffect, useRef } from 'react';
import { useAudio } from '../hooks/useAudio';
import { GAMEPLAY_MUSIC_MODES } from '../config/audioConfig';
import { MAP_LIST } from '../config/mapConfig';
import { GAME_MODES } from '../config/gameModeConfig';
import birdImage from '../../image/bird-transparent.png';
import { WalletDisplay } from './WalletDisplay';
import { ModesModal } from './ModesModal';
import { SongSelectionModal } from './SongSelectionModal';
import {
  LuckyWheelModal,
  LUCKY_WHEEL_COOLDOWN_MS,
  LUCKY_WHEEL_STORAGE_KEY,
  formatCooldown,
} from './LuckyWheelModal';
import { safeStorage } from '../utils/storage';
import { isMobileDevice, isFullscreen, requestFullscreen, toggleFullscreen } from '../utils/device';
import { vibrate } from '../utils/haptics';
import { LocalProgressModal } from './LocalProgressModal';
import { getSelectedSkin, SKINS } from '../services/localProgressService';
import { ClayIcon } from './ClayIcon';

function useAnimatedNumber(value) {
  const safeValue = Number.isFinite(Number(value)) ? Math.max(0, Math.floor(Number(value))) : 0;
  const [display, setDisplay] = useState(safeValue);
  const frameRef = useRef(null);
  const previousRef = useRef(safeValue);

  useEffect(() => {
    const from = previousRef.current;
    previousRef.current = safeValue;
    if (from === safeValue) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(safeValue);
      return;
    }
    const started = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, (now - started) / 600);
      setDisplay(Math.round(from + (safeValue - from) * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };
    frameRef.current = requestAnimationFrame(tick);
  }, [safeValue]);

  useEffect(() => () => {
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
  }, []);

  return display;
}

function formatWheelTimer(ms) {
  if (ms <= 0) return 'FREE';
  const hours = Math.floor(ms / (1000 * 60 * 60));
  const mins = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
  const secs = Math.floor((ms % (1000 * 60)) / 1000);

  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function getMenuSkyTime() {
  const hour = new Date().getHours();
  return hour >= 6 && hour < 18 ? 'day' : 'night';
}

export function MainMenu({
  bestScore,
  coins,
  keys,
  isStarting = false,
  selectedMapId,
  selectedGameModeId,
  onSelectMap,
  onSelectGameMode,
  onStart,
  onOpenSettings,
  onClaimReward,
  onSpendCoins,
  onSpendKeys,
}) {
  const animatedBestScore = useAnimatedNumber(bestScore);
  const [skyTime, setSkyTime] = useState(getMenuSkyTime);
  const selectedSkinId = getSelectedSkin();
  const selectedSkin = SKINS.find((skin) => skin.id === selectedSkinId) || SKINS[0];
  const selectedSkinFilter = selectedSkin.src ? 'none' : selectedSkin.filter;
  const [showModes, setShowModes] = useState(false);
  const [showLuckyWheel, setShowLuckyWheel] = useState(false);
  const [showSongSelection, setShowSongSelection] = useState(false);
  const [showLocalProgress, setShowLocalProgress] = useState(null);
  const [faceTapped, setFaceTapped] = useState(false);
  const [faceParticles, setFaceParticles] = useState([]);
  const faceTimerRef = useRef(null);
  const faceWiggleTimerRef = useRef(null);
  const [faceWiggling, setFaceWiggling] = useState(false);

  const [wheelCooldownRemaining, setWheelCooldownRemaining] = useState(() => {
    const last = safeStorage.getNumber(LUCKY_WHEEL_STORAGE_KEY, 0);
    return Math.max(0, LUCKY_WHEEL_COOLDOWN_MS - (Date.now() - last));
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const last = safeStorage.getNumber(LUCKY_WHEEL_STORAGE_KEY, 0);
      setWheelCooldownRemaining(Math.max(0, LUCKY_WHEEL_COOLDOWN_MS - (Date.now() - last)));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let timer;
    const updateAtNextMinute = () => {
      setSkyTime(getMenuSkyTime());

      const now = new Date();
      const nextMinute = new Date(now);
      nextMinute.setSeconds(0, 0);
      nextMinute.setMinutes(nextMinute.getMinutes() + 1);
      timer = window.setTimeout(updateAtNextMinute, nextMinute.getTime() - now.getTime());
    };

    const now = new Date();
    const nextMinute = new Date(now);
    nextMinute.setSeconds(0, 0);
    nextMinute.setMinutes(nextMinute.getMinutes() + 1);
    timer = window.setTimeout(updateAtNextMinute, nextMinute.getTime() - now.getTime());

    return () => window.clearTimeout(timer);
  }, []);

  const isWheelReady = wheelCooldownRemaining <= 0;
  const faceRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const scheduleFaceWiggle = () => {
      const delay = 4000 + Math.floor(Math.random() * 4000);
      faceWiggleTimerRef.current = window.setTimeout(() => {
        setFaceWiggling(true);
        window.setTimeout(() => setFaceWiggling(false), 500);
        scheduleFaceWiggle();
      }, delay);
    };
    scheduleFaceWiggle();

    return () => {
      if (faceWiggleTimerRef.current) window.clearTimeout(faceWiggleTimerRef.current);
      if (faceTimerRef.current) window.clearTimeout(faceTimerRef.current);
    };
  }, []);

  const [isFullscreenActive, setIsFullscreenActive] = useState(() => isFullscreen());

  useEffect(() => {
    const handleFSChange = () => {
      setIsFullscreenActive(isFullscreen());
    };
    document.addEventListener('fullscreenchange', handleFSChange);
    document.addEventListener('webkitfullscreenchange', handleFSChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFSChange);
      document.removeEventListener('webkitfullscreenchange', handleFSChange);
    };
  }, []);

  const handleToggleFullscreen = (e) => {
    e.stopPropagation();
    playClick();
    toggleFullscreen();
  };

  const {
    gameplayMode,
    favoriteTrack,
    playClick,
    playMusic,
    vibrationEnabled,
  } = useAudio();

  const handleFaceTap = (event) => {
    event.stopPropagation();
    playClick();
    setFaceTapped(true);
    setFaceParticles(Array.from({ length: 6 }, (_, index) => ({
      id: `${Date.now()}-${index}`,
      angle: (360 / 6) * index + (Math.random() * 24 - 12),
      distance: 35 + Math.random() * 28,
      size: 5 + Math.random() * 5,
    })));


    if (faceTimerRef.current) window.clearTimeout(faceTimerRef.current);
    faceTimerRef.current = window.setTimeout(() => {
      setFaceTapped(false);
      setFaceParticles([]);
    }, 500);
  };

  const handleStart = (e) => {
    e.stopPropagation();
    playClick();
    playMusic();
    if (isMobileDevice() && !isFullscreen()) {
      requestFullscreen();
    }
    onStart();
  };

  const handleSettings = (e) => {
    e.stopPropagation();
    playClick();
    onOpenSettings();
  };

  const handleOpenModes = (e) => {
    e.stopPropagation();
    playClick();
    setShowModes(true);
  };

  const handleCloseModes = () => setShowModes(false);

  const handleOpenLuckyWheel = (e) => {
    e.stopPropagation();
    playClick();
    setShowLuckyWheel(true);
  };

  const handleCloseLuckyWheel = () => setShowLuckyWheel(false);

  const handleOpenSongSelection = (e) => {
    e.stopPropagation();
    playClick();
    setShowSongSelection(true);
  };

  const handleCloseSongSelection = () => setShowSongSelection(false);

  const currentMap = MAP_LIST.find((map) => map.id === selectedMapId) || MAP_LIST[0];
  const handleSelectDifficulty = (modeId) => {
    playClick();
    onSelectGameMode(modeId);
  };

  return (
    <div className={`main-menu-screen menu-active${isStarting ? ' is-starting' : ''}`} id="main-menu-overlay" data-sky-time={skyTime}>
      <div className="menu-sky-decoration" aria-hidden="true">
        {skyTime === 'day' ? (
          <span className="menu-sun">
            <span className="menu-sun-disc" />
          </span>
        ) : (
          <>
            <span className="menu-moon">
              <span className="menu-moon-disc">
                <span className="menu-moon-crater menu-moon-crater-one" />
                <span className="menu-moon-crater menu-moon-crater-two" />
                <span className="menu-moon-crater menu-moon-crater-three" />
              </span>
            </span>
            <span className="menu-star menu-star-one" />
            <span className="menu-star menu-star-two" />
            <span className="menu-star menu-star-three" />
            <span className="menu-star menu-star-four" />
            <span className="menu-star menu-star-five" />
            <span className="menu-star menu-star-six" />
            <span className="menu-star menu-star-seven" />
            <span className="menu-star menu-star-eight" />
          </>
        )}
        <span className="menu-cloud menu-cloud-one" />
        <span className="menu-cloud menu-cloud-two" />
        <span className="menu-cloud menu-cloud-three" />
        <span className="menu-bird-silhouette menu-bird-one" />
        <span className="menu-bird-silhouette menu-bird-two" />
        <span className="menu-far-hills" />
        <span className="menu-near-hills" />
        <span className="menu-grass-edge" />
      </div>
      <header className="main-menu-topbar">
        <div className="main-menu-topbar-left">
          <div className="main-menu-mobile-hud">
            <WalletDisplay coins={coins} keys={keys} className="main-menu-wallet" />
            <div className="main-menu-lucky-wheel-wrapper">
              <button
                className={`main-menu-lucky-wheel-btn${isWheelReady ? ' is-ready' : ''}`}
                onClick={handleOpenLuckyWheel}
                id="main-menu-lucky-wheel-btn"
                type="button"
                aria-label={isWheelReady ? 'Lucky Wheel - Free Spin Ready!' : `Lucky Wheel - Next spin in ${formatCooldown(wheelCooldownRemaining)}`}
                title={isWheelReady ? 'Lucky Wheel - Free Spin Ready!' : `Lucky Wheel (${formatCooldown(wheelCooldownRemaining)})`}
              >
                <span className="lucky-wheel-btn-icon-wrap" aria-hidden="true">
                  <svg viewBox="0 0 32 32" className="lucky-wheel-btn-svg">
                    <g className="lucky-wheel-spinner">
                      <path d="M16 16 L16 3 A13 13 0 0 1 25.19 6.81 Z" fill="#f59e0b" />
                      <path d="M16 16 L25.19 6.81 A13 13 0 0 1 29 16 Z" fill="#38bdf8" />
                      <path d="M16 16 L29 16 A13 13 0 0 1 25.19 25.19 Z" fill="#ec4899" />
                      <path d="M16 16 L25.19 25.19 A13 13 0 0 1 16 29 Z" fill="#22c55e" />
                      <path d="M16 16 L16 29 A13 13 0 0 1 6.81 25.19 Z" fill="#a855f7" />
                      <path d="M16 16 L6.81 25.19 A13 13 0 0 1 3 16 Z" fill="#facc15" />
                      <path d="M16 16 L3 16 A13 13 0 0 1 6.81 6.81 Z" fill="#06b6d4" />
                      <path d="M16 16 L6.81 6.81 A13 13 0 0 1 16 3 Z" fill="#ef4444" />
                      <circle cx="16" cy="16" r="13" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
                      <path d="M16 3v26M3 16h26M6.81 6.81l18.38 18.38M6.81 25.19L25.19 6.81" stroke="rgba(15,23,42,0.6)" strokeWidth="0.8" />
                      <circle cx="16" cy="16" r="13.2" fill="none" stroke="#facc15" strokeWidth="1.6" />
                      <circle cx="16" cy="16" r="4.2" fill="#0f172a" stroke="#facc15" strokeWidth="1.4" />
                      <circle cx="16" cy="16" r="1.8" fill="#facc15" />
                    </g>
                    <polygon points="16,1 13.6,5.2 18.4,5.2" fill="#facc15" stroke="#78350f" strokeWidth="0.6" />
                  </svg>
                  {isWheelReady && <span className="lucky-wheel-pulse-dot" />}
                </span>
              </button>
              <span className={`lucky-wheel-sub-timer${isWheelReady ? ' is-ready' : ''}`} id="lucky-wheel-timer-badge">
                {isWheelReady ? 'SPIN!' : formatWheelTimer(wheelCooldownRemaining)}
              </span>
            </div>
          </div>
        </div>

        <div className="main-menu-topbar-right">
          <button
            className="main-menu-icon-btn main-menu-fullscreen-btn"
            onClick={handleToggleFullscreen}
            id="main-menu-fullscreen-btn"
            type="button"
            aria-label={isFullscreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            title={isFullscreenActive ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          >
            {isFullscreenActive ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z" fill="currentColor"/>
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z" fill="currentColor"/>
              </svg>
            )}
          </button>

          <button className="main-menu-settings" onClick={handleSettings} id="main-menu-settings-btn" aria-label="Open audio settings">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M19.14 12.94a7.9 7.9 0 0 0 0-1.88l2.03-1.58-2-3.46-2.39.96a7.3 7.3 0 0 0-1.63-.94L14.8 3.5h-4l-.36 2.54a7.3 7.3 0 0 0-1.63.94l-2.39-.96-2 3.46 2.03 1.58a7.9 7.9 0 0 0 0 1.88l-2.03 1.58 2 3.46 2.39-.96c.5.4 1.05.72 1.63.94l.36 2.54h4l.36-2.54c.58-.22 1.13-.54 1.63-.94l2.39.96 2-3.46-2.04-1.58ZM12.8 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" /></svg>
            <span>Settings</span>
          </button>
        </div>
      </header>

      <main className="main-menu-hero">
        <section className="main-menu-copy">
          <h1 className="main-menu-title" aria-label="HARI.FLY">
            <span className="title-text-hari" aria-hidden="true">
              <span>H</span><span>A</span><span>R</span><span>I</span>
            </span>
            <span className="title-dot">.</span>
            <span className="title-text-fly" aria-hidden="true">
              <span>F</span><span>L</span><span>Y</span>
            </span>
          </h1>

          <div className="main-menu-best">
            <span className="best-label">
              <span className="best-trophy-icon" aria-hidden="true"><ClayIcon name="trophy" size={18} /></span>
              PERSONAL BEST
            </span>
            <strong id="main-menu-best-score" className="counter-value">{animatedBestScore}</strong>
          </div>

          <div className="main-menu-actions">
            {/* Primary Action: Start Flying with Ultra-Fluid Gaming Animation */}
            <button
              className="main-menu-start animated-hero-start"
              onClick={handleStart}
              id="start-game-btn"
              type="button"
              aria-label="Start Flying"
            >
              <span className="start-btn-halo" aria-hidden="true" />
              <span className="start-btn-beam" aria-hidden="true" />
              <span className="start-btn-shimmer" aria-hidden="true" />
              <span className="start-btn-content">
                <span className="start-btn-icon-flight" aria-hidden="true">
                  <svg viewBox="0 0 24 24" className="start-btn-svg">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                  <span className="start-btn-flare" />
                </span>
                <span className="start-btn-text">START FLYING</span>
                <span className="start-btn-chevron-trail" aria-hidden="true"><ClayIcon name="arrow" size={18} /></span>
              </span>
            </button>

            <div
              className="main-menu-difficulty"
              role="group"
              aria-label="Game difficulty"
              data-selected={
                selectedGameModeId === 'normal'
                  ? 'normal'
                  : selectedGameModeId === 'hard'
                    ? 'hard'
                    : 'extreme'
              }
            >
              <span className="main-menu-difficulty-indicator" aria-hidden="true" />
              {GAME_MODES.map((mode) => {
                const isSelected = mode.id === selectedGameModeId;
                const label = mode.id === 'hari-special' ? 'EXTREME' : mode.name.toUpperCase();
                return (
                  <button
                    key={mode.id}
                    type="button"
                    className={`main-menu-difficulty-btn${isSelected ? ' is-active' : ''}`}
                    onClick={() => handleSelectDifficulty(mode.id)}
                    aria-pressed={isSelected}
                    aria-label={`Select ${label.toLowerCase()} difficulty`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="main-menu-card-grid" aria-label="Game features">
              {/* Modes */}
              <button
                className="main-menu-modes-btn"
                onClick={handleOpenModes}
                id="main-menu-modes-btn"
                type="button"
                aria-label={`Open maps. Currently selected: ${currentMap.name}`}
              >
                <span className="main-menu-modes-icon" aria-hidden="true">
                  <ClayIcon name="globe" size={20} />
                </span>
                <span className="main-menu-modes-label-group">
                  <span className="main-menu-modes-title">MODES</span>
                  <span className="main-menu-modes-current">{currentMap.name}</span>
                </span>
                <span className="main-menu-modes-arrow" aria-hidden="true"><ClayIcon name="arrow" size={16} /></span>
              </button>

              {/* Soundtrack */}
              <button
                className="main-menu-modes-btn main-menu-music-btn"
                onClick={handleOpenSongSelection}
                id="main-menu-song-select-btn"
                type="button"
                aria-label="Open Soundtrack and Song Selection Menu"
              >
                <span className="main-menu-modes-icon main-menu-music-icon" aria-hidden="true">
                  <ClayIcon name="music" size={20} />
                </span>
                <span className="main-menu-modes-label-group">
                  <span className="main-menu-modes-title">SOUNDTRACK</span>
                  <span className="main-menu-modes-current">
                    {gameplayMode === GAMEPLAY_MUSIC_MODES.PLAY_ALL ? 'Play All Songs' : (favoriteTrack?.name || 'Blue Eyes')}
                  </span>
                </span>
                <span className="main-menu-modes-arrow" aria-hidden="true"><ClayIcon name="arrow" size={16} /></span>
              </button>

              <button
                className="main-menu-modes-btn"
                type="button"
                onClick={() => setShowLocalProgress('skins')}
                aria-label="Open skins"
              >
                <span className="main-menu-modes-icon main-menu-skins-icon" aria-hidden="true"><ClayIcon name="star" size={20} /></span>
                <span className="main-menu-modes-label-group">
                  <span className="main-menu-modes-title">SKINS</span>
                  <span className="main-menu-modes-current">LOCAL SKINS</span>
                </span>
                <span className="main-menu-modes-arrow" aria-hidden="true"><ClayIcon name="arrow" size={16} /></span>
              </button>

              <button
                className="main-menu-modes-btn"
                type="button"
                onClick={() => setShowLocalProgress('missions')}
                aria-label="Open daily missions"
              >
                <span className="main-menu-modes-icon main-menu-missions-icon" aria-hidden="true"><ClayIcon name="check" size={20} /></span>
                <span className="main-menu-modes-label-group">
                  <span className="main-menu-modes-title">MISSIONS</span>
                  <span className="main-menu-modes-current">DAILY SET</span>
                </span>
                <span className="main-menu-modes-arrow" aria-hidden="true"><ClayIcon name="arrow" size={16} /></span>
              </button>
            </div>
          </div>

        </section>

        <section className="main-menu-art" aria-label="Your bird pilot">
          <div className="main-menu-bird-podium" aria-hidden="true" />
          <button
            ref={faceRef}
            type="button"
            className={`main-menu-face-button${faceTapped ? ' is-tapped' : ''}${faceWiggling ? ' is-wiggling' : ''}`}
            onClick={handleFaceTap}
            aria-label="Tap your bird pilot"
          >
            <img className="main-menu-bird" src={selectedSkin.src || birdImage} alt="" aria-hidden="true" style={{ filter: `${selectedSkinFilter === 'none' ? 'drop-shadow(0 25px 35px rgba(0, 0, 0, 0.38))' : `${selectedSkinFilter} drop-shadow(0 25px 35px rgba(0, 0, 0, 0.38))`}` }} />
            {faceParticles.map((particle) => (
              <span
                key={particle.id}
                className="main-menu-face-particle"
                style={{
                  '--particle-angle': `${particle.angle}deg`,
                  '--particle-distance': `${particle.distance}px`,
                  '--particle-size': `${particle.size}px`,
                }}
                aria-hidden="true"
              />
            ))}
          </button>
        </section>
      </main>

      <footer className="main-menu-footer">
        <a
          href="https://www.instagram.com/kartxik.exe"
          target="_blank"
          rel="noopener noreferrer"
          className="main-menu-dev-credit"
          id="dev-credit-link"
          aria-label="Developed by Karthik (Instagram: @kartxik.exe)"
          title="Follow @kartxik.exe on Instagram"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="dev-credit-prefix">developed by</span>
          <span className="dev-credit-name">Karthik</span>
          <svg className="dev-credit-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
          </svg>
        </a>
      </footer>

      {showModes && (
        <ModesModal
          selectedMapId={selectedMapId}
          onSelectMap={onSelectMap}
          onStart={onStart}
          onClose={handleCloseModes}
          coins={coins}
          keys={keys}
        />
      )}

      {showSongSelection && (
        <SongSelectionModal
          onClose={handleCloseSongSelection}
          coins={coins}
          onSpendCoins={onSpendCoins}
        />
      )}

      {showLuckyWheel && (
        <LuckyWheelModal
          onClose={handleCloseLuckyWheel}
          onClaimReward={onClaimReward}
          coins={coins}
          keys={keys}
        />
      )}
      {showLocalProgress && (
        <LocalProgressModal
          mode={showLocalProgress}
          keys={keys}
          onSpendKeys={onSpendKeys}
          onClose={() => setShowLocalProgress(null)}
        />
      )}
    </div>
  );
}

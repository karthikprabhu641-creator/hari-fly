import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { registerSW } from 'virtual:pwa-register';

if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
    onRegisterError(error) {
      console.error('Unable to register the service worker.', error);
    },
    onRegisteredSW(_swUrl, registration) {
      registration?.update().catch((error) => {
        console.error('Unable to check for app updates.', error);
      });
    },
  });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
);

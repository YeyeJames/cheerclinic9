
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

window.onerror = function(message, source, lineno, colno, error) {
  const root = document.getElementById('root');
  if (root && root.innerHTML === "") {
    root.innerHTML = `<div style="padding: 40px; color: #444; font-family: sans-serif; text-align: center;">
      <h2 style="color: #ef4444;">系統載入失敗</h2>
      <p style="background: #f8f8f8; padding: 15px; border-radius: 8px; font-family: monospace;">${message}</p>
      <p style="font-size: 14px; color: #888;">這通常是模組路徑或網路問題，請嘗試重新整理。若是 GitHub Pages 部署，請確保 importmap 設定正確。</p>
    </div>`;
  }
};

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

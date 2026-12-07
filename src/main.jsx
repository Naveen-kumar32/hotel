import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Global design system first, so component styles can override it
import './styles/global.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

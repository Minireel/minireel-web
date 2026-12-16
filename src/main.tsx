import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { MobileNotice, isPhone } from './MobileNotice';

const root = createRoot(document.getElementById('root')!);
if (isPhone(navigator)) {
  root.render(<MobileNotice />);
} else {
  void import('./App').then(({ default: App }) => root.render(<StrictMode><App /></StrictMode>));
}

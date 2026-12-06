import { render } from 'preact';
import { App } from './ui/App';
import './style.css';

const root = document.getElementById('app');
if (root) {
  root.textContent = '';
  render(<App />, root);
}

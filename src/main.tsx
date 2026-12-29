import { render } from 'preact';
import { App } from './ui/App.tsx';
import './style.css';
import './entry.css';
import './desk.css';

render(<App />, document.getElementById('app')!);

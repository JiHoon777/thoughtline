// Puts the app on the page. It runs the same in the browser and in the desktop app; only src/platform differs.

import { mount } from 'svelte';
import 'pretendard/dist/web/variable/pretendardvariable.css';
import './app/style.css';
import App from './app/App.svelte';
import * as platform from './platform';

mount(App, { target: document.body, props: { platform } });

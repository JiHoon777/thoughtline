import { mount } from 'svelte';
import 'pretendard/dist/web/variable/pretendardvariable.css';
import './app/style.css';
import App from './app/App.svelte';
import * as platform from './platform';

mount(App, { target: document.body, props: { platform } });

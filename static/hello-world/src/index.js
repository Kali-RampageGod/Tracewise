import React from 'react';
import ReactDOM from 'react-dom';
import { view } from '@forge/bridge';
import App from './App';

import '@atlaskit/css-reset';
import './theme.css';

// Turns on Atlassian design tokens (light/dark follows the user's Jira theme).
view.theme.enable().then(() => {
    ReactDOM.render(
        <React.StrictMode>
            <App />
        </React.StrictMode>,
        document.getElementById('root')
    );
});